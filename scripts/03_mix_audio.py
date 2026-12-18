"""Phase 3 Step 2: Mix voiceover, SFX cues, and auto-ducking BGM via FFmpeg."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
from pathlib import Path
from typing import Any


def load_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def mix_episode_audio(ep_dir: Path, lang: str, root_dir: Path) -> Path:
    brand_kit = load_json(root_dir / "brand-kit" / "brand_kit.json")
    props_path = ep_dir / f"props_{lang}.json"
    voice_path = ep_dir / f"voice_{lang}.mp3"

    if not props_path.exists():
        raise FileNotFoundError(f"Missing props file: {props_path}")
    if not voice_path.exists():
        raise FileNotFoundError(f"Missing voice file: {voice_path}")

    props = load_json(props_path)
    total_sec = max(1.0, float(props.get("total_duration_ms", 10000)) / 1000.0)
    audio_lib = brand_kit.get("audio_library", {})
    bgm_map = audio_lib.get("bgm", {})
    sfx_map = audio_lib.get("sfx", {})

    bgm_key = props.get("bgm", "investigation_loop")
    custom_ep_bgm = (ep_dir / str(bgm_key)).resolve() if bgm_key else None
    if custom_ep_bgm and custom_ep_bgm.exists() and custom_ep_bgm.is_file():
        bgm_path = custom_ep_bgm
    elif bgm_key in bgm_map:
        bgm_path = (root_dir / bgm_map[bgm_key]).resolve()
    elif bgm_key and (root_dir / str(bgm_key)).exists():
        bgm_path = (root_dir / str(bgm_key)).resolve()
    else:
        bgm_path = (root_dir / next(iter(bgm_map.values()))).resolve()
    if not bgm_path.exists():
        raise FileNotFoundError(f"Missing BGM asset: {bgm_path}")

    # Collect valid SFX events from scenes
    sfx_events: list[tuple[int, Path]] = []
    for scene in props.get("scenes", []):
        cue = scene.get("sfx_cue")
        if cue and cue in sfx_map:
            sfx_path = (root_dir / sfx_map[cue]).resolve()
            if sfx_path.exists():
                sfx_events.append((int(scene.get("start_ms", 0)), sfx_path))

    master_out = ep_dir / f"master_audio_{lang}.wav"

    # Build FFmpeg filter_complex
    cmd: list[str] = [
        "ffmpeg",
        "-y",
        "-i",
        str(voice_path),
        "-stream_loop",
        "-1",
        "-t",
        f"{total_sec:.3f}",
        "-i",
        str(bgm_path),
    ]

    for _, sfx_path in sfx_events:
        cmd.extend(["-i", str(sfx_path)])

    fade_out_start = max(0.0, total_sec - 1.6)
    filter_parts: list[str] = [
        "[0:a]aformat=sample_rates=44100:channel_layouts=stereo,asplit=2[voice_sc][voice_main]",
        f"[1:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=0.34,afade=t=in:st=0:d=0.8,afade=t=out:st={fade_out_start:.3f}:d=1.5[bgm_raw]",
        "[bgm_raw][voice_sc]sidechaincompress=threshold=0.025:ratio=6:attack=35:release=380:makeup=1[bgm_ducked]",
    ]

    mix_inputs = ["[voice_main]", "[bgm_ducked]"]
    for idx, (start_ms, _) in enumerate(sfx_events, start=2):
        delay_ms = max(0, start_ms)
        label = f"[sfx_{idx}]"
        filter_parts.append(
            f"[{idx}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=0.38,adelay={delay_ms}|{delay_ms}{label}"
        )
        mix_inputs.append(label)

    n_inputs = len(mix_inputs)
    filter_parts.append(
        f"{''.join(mix_inputs)}amix=inputs={n_inputs}:duration=first:normalize=0,alimiter=limit=0.95,loudnorm=I=-14:TP=-1.0:LRA=11[out]"
    )

    cmd.extend(
        [
            "-filter_complex",
            ";".join(filter_parts),
            "-map",
            "[out]",
            "-c:a",
            "pcm_s16le",
            "-ar",
            "44100",
            "-ac",
            "2",
            str(master_out),
        ]
    )

    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"FFmpeg mixing failed:\n{result.stderr}")

    # Copy into studio/public/renders/<ep_id>/ so Remotion staticFile() can load it directly
    episode_id = props.get("episode_id") or ep_dir.name
    studio_audio_dir = root_dir / "studio" / "public" / "renders" / episode_id
    studio_audio_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(master_out, studio_audio_dir / f"master_audio_{lang}.wav")

    print(f"Mixed master audio: {master_out}")
    print(f"Synced to studio public: {studio_audio_dir / f'master_audio_{lang}.wav'}")
    return master_out


def main() -> None:
    parser = argparse.ArgumentParser(description="Mix voiceover, SFX, and ducked BGM via FFmpeg.")
    parser.add_argument("--dir", required=True, help="Episode output directory (e.g. output/ep_001)")
    parser.add_argument("--lang", required=True, choices=["th", "en"], help="Language code")
    args = parser.parse_args()

    root_dir = Path(__file__).resolve().parent.parent
    mix_episode_audio(Path(args.dir).resolve(), args.lang, root_dir)


if __name__ == "__main__":
    main()
