"""Capture a clean screenshot frame from the episode's rendered video or clip for CoverStill.

Usage:
    python scripts/04b_capture_cover_shot.py --dir output/ep_xxx --lang th --ratio 9x16
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, Optional, Tuple


PROJECT_ROOT = Path(__file__).resolve().parent.parent
STUDIO_DIR = PROJECT_ROOT / "studio"

RATIO_DIMENSIONS: Dict[str, Tuple[int, int]] = {
    "16x9": (1920, 1080),
    "9x16": (1080, 1920),
}


def pick_cover_target_scene(props: Dict[str, Any]) -> Tuple[int, Dict[str, Any], float, int]:
    """Select the best scene and timestamp (seconds, frame) for a clean cover screenshot."""
    scenes = props.get("scenes") or []
    fps = float(props.get("fps") or 30)
    if not scenes:
        return 0, {}, 0.5, max(1, int(round(0.5 * fps)))

    target_idx = 0
    for idx, sc in enumerate(scenes):
        if sc.get("video_src") or sc.get("scene_type") == "realistic_ai_video":
            target_idx = idx
            break

    sc = scenes[target_idx]
    start_ms = float(sc.get("start_ms") or 0)
    duration_ms = float(sc.get("duration_ms") or 3500)
    # Aim ~42% into the scene so fade-ins are done and fade-outs (last 10 frames) haven't started.
    offset_ms = max(250.0, min(duration_ms * 0.42, max(250.0, duration_ms - 500.0)))
    target_sec = (start_ms + offset_ms) / 1000.0
    target_frame = max(1, int(round(target_sec * fps)))
    return target_idx, sc, target_sec, target_frame


def resolve_scene_clip_path(scene: Dict[str, Any], ep_dir: Path) -> Optional[Path]:
    """Resolve an existing local .mp4/.mov/.webm clip for a scene if available."""
    video_src = str(scene.get("video_src") or "").strip()
    if video_src:
        candidate = STUDIO_DIR / "public" / video_src.lstrip("/")
        if candidate.is_file():
            return candidate
    scene_id = scene.get("id")
    if scene_id is not None:
        try:
            idx = int(scene_id)
            for ext in (".mp4", ".mov", ".webm"):
                cand = ep_dir / "clips" / f"scene_{idx:02d}{ext}"
                if cand.is_file():
                    return cand
        except (TypeError, ValueError):
            pass
    return None


def _run_ffmpeg_frame(
    input_video: Path,
    output_png: Path,
    seek_sec: float,
    width: int,
    height: int,
    crop_fill: bool = False,
) -> bool:
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin or not input_video.is_file():
        return False

    output_png.parent.mkdir(parents=True, exist_ok=True)
    cmd = [ffmpeg_bin, "-y", "-ss", f"{max(0.0, seek_sec):.3f}", "-i", str(input_video)]
    if crop_fill:
        vf = (
            f"scale={width}:{height}:force_original_aspect_ratio=increase,"
            f"crop={width}:{height}"
        )
        cmd.extend(["-vf", vf])
    cmd.extend(["-frames:v", "1", "-q:v", "2", str(output_png)])
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode == 0 and output_png.is_file() and output_png.stat().st_size > 0:
        return True

    # Retry at 0.1s if seek landed past the clip end.
    if seek_sec > 0.2:
        cmd[4] = "0.100"
        res2 = subprocess.run(cmd, capture_output=True, text=True)
        return res2.returncode == 0 and output_png.is_file() and output_png.stat().st_size > 0
    return False


def _run_remotion_still_frame(
    props: Dict[str, Any],
    ratio: str,
    frame: int,
    output_png: Path,
) -> bool:
    npx_bin = shutil.which("npx")
    if not npx_bin or not STUDIO_DIR.is_dir():
        return False

    clean_props = dict(props)
    clean_props["show_subtitles"] = False
    output_png.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.NamedTemporaryFile(
        mode="w",
        suffix=".json",
        encoding="utf-8",
        dir=str(output_png.parent),
        delete=False,
    ) as tmp:
        json.dump(clean_props, tmp, ensure_ascii=False)
        tmp_path = Path(tmp.name)

    try:
        comp_id = f"StoryVideo-{ratio}"
        cmd = [
            npx_bin,
            "remotion",
            "still",
            comp_id,
            str(output_png),
            f"--props={tmp_path}",
            f"--frame={frame}",
        ]
        res = subprocess.run(cmd, cwd=str(STUDIO_DIR), capture_output=True, text=True)
        return res.returncode == 0 and output_png.is_file() and output_png.stat().st_size > 0
    finally:
        tmp_path.unlink(missing_ok=True)


def _write_cover_props(
    source_props: Dict[str, Any],
    dest_path: Path,
    rel_bg_path: str,
) -> None:
    updated = dict(source_props)
    cover = dict(updated.get("cover") or {})
    cover["background_image"] = rel_bg_path
    updated["cover"] = cover
    dest_path.write_text(json.dumps(updated, indent=2, ensure_ascii=False), encoding="utf-8")


def capture_cover_shot(ep_dir: Path, lang: str, ratio: str) -> Optional[Path]:
    """Capture a cover screenshot and emit ratio-specific cover props JSON files."""
    if ratio not in RATIO_DIMENSIONS:
        raise ValueError(f"Unsupported ratio '{ratio}'. Expected 16x9 or 9x16.")

    props_path = ep_dir / f"props_{lang}.json"
    if not props_path.is_file():
        raise FileNotFoundError(f"Missing props file: {props_path}")

    props = json.loads(props_path.read_text(encoding="utf-8"))
    episode_id = str(props.get("episode_id") or ep_dir.name)
    width, height = RATIO_DIMENSIONS[ratio]
    _, target_scene, target_sec, target_frame = pick_cover_target_scene(props)

    shot_filename = f"cover_shot_{lang}_{ratio}.png"
    rel_shot = f"renders/{episode_id}/{shot_filename}"
    studio_shot = STUDIO_DIR / "public" / "renders" / episode_id / shot_filename
    ep_shot = ep_dir / shot_filename

    rendered_mp4 = ep_dir / f"video_{lang}_{ratio}.mp4"
    has_subtitles = bool(props.get("show_subtitles", False))
    captured = False

    # 1. If the rendered MP4 has no burned-in subtitles, extract directly via FFmpeg (~0.1s).
    if rendered_mp4.is_file() and not has_subtitles:
        captured = _run_ffmpeg_frame(rendered_mp4, studio_shot, target_sec, width, height)

    # 2. When subtitles are burned into the MP4, capture the exact composition without subtitles.
    if not captured and has_subtitles:
        captured = _run_remotion_still_frame(props, ratio, target_frame, studio_shot)

    # 3. Fallback: extract from the scene's source video clip if available.
    if not captured:
        clip_path = resolve_scene_clip_path(target_scene, ep_dir)
        if clip_path is not None:
            scene_dur_sec = float(target_scene.get("duration_ms") or 3000) / 1000.0
            captured = _run_ffmpeg_frame(
                clip_path,
                studio_shot,
                max(0.25, scene_dur_sec * 0.4),
                width,
                height,
                crop_fill=True,
            )

    # 4. Last fallback: extract from rendered MP4 even if subtitles were enabled.
    if not captured and rendered_mp4.is_file():
        captured = _run_ffmpeg_frame(rendered_mp4, studio_shot, target_sec, width, height)

    if not captured:
        print(f"[cover-shot] WARNING: could not capture screenshot for {episode_id} ({lang}/{ratio})", file=sys.stderr)
        return None

    shutil.copy2(studio_shot, ep_shot)
    _write_cover_props(props, ep_dir / f"props_{lang}_cover_{ratio}.json", rel_shot)

    props_b_path = ep_dir / f"props_{lang}_cover_b.json"
    if props_b_path.is_file():
        props_b = json.loads(props_b_path.read_text(encoding="utf-8"))
        _write_cover_props(props_b, ep_dir / f"props_{lang}_cover_b_{ratio}.json", rel_shot)

    print(f"[cover-shot] Captured {rel_shot} (frame {target_frame}, {target_sec:.2f}s)")
    return ep_shot


def main() -> int:
    parser = argparse.ArgumentParser(description="Capture video screenshot for episode cover thumbnail")
    parser.add_argument("--dir", required=True, help="Episode output directory (e.g. output/ep_xxx)")
    parser.add_argument("--lang", required=True, choices=["th", "en"], help="Language code")
    parser.add_argument("--ratio", required=True, choices=["16x9", "9x16"], help="Aspect ratio")
    args = parser.parse_args()

    ep_dir = Path(args.dir).resolve()
    result = capture_cover_shot(ep_dir, args.lang, args.ratio)
    return 0 if result is not None else 0


if __name__ == "__main__":
    raise SystemExit(main())
