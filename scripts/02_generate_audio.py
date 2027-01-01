"""Phase 3 Step 1: Generate bilingual voiceover (edge-tts), SRT subtitles, and Remotion props JSON."""

from __future__ import annotations

import argparse
import asyncio
import base64
import io
import json
import os
import re
import tempfile
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

import edge_tts
from pydub import AudioSegment


def load_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def load_env_file(env_path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not env_path.exists():
        return values
    for raw_line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        val = v.strip().strip('"').strip("'")
        if val:
            values[k.strip()] = val
    return values


def get_config_value(key: str, env_map: dict[str, str]) -> str:
    return os.environ.get(key) or env_map.get(key, "")


def resolve_theme_config(brand_kit: dict[str, Any], brand_kit_path: Path, theme_id: str) -> dict[str, Any]:
    root_dir = brand_kit_path.parent.parent
    theme_rel = brand_kit.get("themes", {}).get(theme_id)
    if theme_rel:
        candidate = (root_dir / theme_rel).resolve()
        if candidate.exists():
            return load_json(candidate)
    direct = brand_kit_path.parent / "themes" / f"{theme_id}.json"
    if direct.exists():
        return load_json(direct)
    return {}


def split_caption_chunks(text: str, lang: str) -> list[str]:
    """Split narration into readable subtitle segments."""
    clean = re.sub(r"\s+", " ", text).strip()
    if not clean:
        return []

    max_len = 38 if lang == "th" else 46
    raw_clauses = re.split(r"(?<=[.!?…])\s+|(?<=[,;:])\s+", clean)
    if lang == "th" and len(raw_clauses) == 1:
        raw_clauses = [part for part in clean.split(" ") if part]

    chunks: list[str] = []
    current = ""
    for clause in raw_clauses:
        sep = " " if current else ""
        if len(current) + len(sep) + len(clause) <= max_len:
            current = f"{current}{sep}{clause}".strip()
        else:
            if current:
                chunks.append(current)
            if len(clause) <= max_len:
                current = clause
            else:
                words = clause.split(" ")
                buf = ""
                for w in words:
                    w_sep = " " if buf else ""
                    if len(buf) + len(w_sep) + len(w) <= max_len:
                        buf = f"{buf}{w_sep}{w}".strip()
                    else:
                        if buf:
                            chunks.append(buf)
                        buf = w
                current = buf
    if current:
        chunks.append(current)
    return chunks or [clean]


def format_srt_time(ms: int) -> str:
    ms = max(0, int(ms))
    hours = ms // 3_600_000
    minutes = (ms % 3_600_000) // 60_000
    seconds = (ms % 60_000) // 1_000
    millis = ms % 1_000
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{millis:03d}"


async def synthesize_scene(
    text: str,
    voice: str,
    rate: str,
    pitch: str,
    out_mp3: Path,
) -> list[dict[str, int]]:
    """Synthesize a single scene using edge-tts with automatic retry/fallback."""
    attempts = [
        (voice, rate, pitch),
        (voice, rate, pitch),
        (voice, rate, "+0Hz"),
        (voice, "+0%", "+0Hz"),
    ]
    last_exc: Exception | None = None
    for idx, (v, r, p) in enumerate(attempts):
        try:
            communicate = edge_tts.Communicate(text, voice=v, rate=r, pitch=p)
            boundaries: list[dict[str, int]] = []
            audio_bytes = bytearray()

            async for chunk in communicate.stream():
                ctype = chunk.get("type")
                if ctype == "audio":
                    audio_bytes.extend(chunk["data"])
                elif ctype in ("WordBoundary", "SentenceBoundary"):
                    offset_ms = int(chunk.get("offset", 0) // 10_000)
                    dur_ms = int(chunk.get("duration", 0) // 10_000)
                    boundaries.append(
                        {
                            "offset_ms": offset_ms,
                            "duration_ms": dur_ms,
                            "text": str(chunk.get("text", "")),
                        }
                    )

            if not audio_bytes:
                raise RuntimeError("edge-tts returned 0 audio bytes")
            out_mp3.write_bytes(bytes(audio_bytes))
            return boundaries
        except Exception as exc:
            last_exc = exc
            if idx < len(attempts) - 1:
                await asyncio.sleep(1.5)
    assert last_exc is not None
    raise last_exc


DEFAULT_GEMINI_TTS_MODEL = "gemini-3.8-flash-tts"
GEMINI_TTS_FALLBACKS = ("gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-2.5-flash-preview-tts")


def synthesize_scene_gemini_tts(
    text: str,
    voice_name: str,
    out_mp3: Path,
    api_key: str,
    tts_model: str = DEFAULT_GEMINI_TTS_MODEL,
    used_models_out: list[str] | None = None,
) -> bool:
    """Generate natural storytelling voiceover via Gemini TTS (latest gemini-3.8-flash-tts)."""
    candidates = [tts_model.strip() or DEFAULT_GEMINI_TTS_MODEL]
    for fb in GEMINI_TTS_FALLBACKS:
        if fb not in candidates:
            candidates.append(fb)

    payload = {
        "contents": [{"parts": [{"text": text}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {
                    "prebuiltVoiceConfig": {
                        "voiceName": voice_name or "Charon",
                    }
                }
            },
        },
    }
    raw_body = json.dumps(payload).encode("utf-8")

    for model_name in candidates:
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model_name}:generateContent?key={api_key}"
        )
        req = urllib.request.Request(
            url,
            data=raw_body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
            inline = next((p.get("inlineData") for p in parts if p.get("inlineData")), None)
            if not inline or not inline.get("data"):
                continue
            raw_audio = base64.b64decode(inline["data"])
            mime = str(inline.get("mimeType", "")).lower()
            if "wav" in mime:
                seg = AudioSegment.from_file(io.BytesIO(raw_audio), format="wav")
            elif "mpeg" in mime or "mp3" in mime:
                seg = AudioSegment.from_file(io.BytesIO(raw_audio), format="mp3")
            else:
                # Default raw PCM fallback: audio/L16;codec=pcm;rate=24000
                rate_match = re.search(r"rate=(\d+)", mime)
                sample_rate = int(rate_match.group(1)) if rate_match else 24000
                seg = AudioSegment(
                    data=raw_audio,
                    sample_width=2,
                    frame_rate=sample_rate,
                    channels=1,
                )
            seg.export(out_mp3, format="mp3", bitrate="192k")
            if used_models_out is not None:
                used_models_out.append(model_name)
            return True
        except urllib.error.HTTPError as exc:
            if exc.code in (404, 429, 503):
                print(f"[Gemini TTS] {model_name} returned HTTP {exc.code} — trying next fallback...")
                continue
            print(f"[Gemini TTS] {model_name} HTTP error ({exc}) — falling back to free edge-tts.")
            return False
        except Exception as exc:
            print(f"[Gemini TTS] {model_name} failed ({exc}) — trying next fallback...")
            continue

    print("[Gemini TTS] All Gemini TTS models unavailable — falling back to free edge-tts.")
    return False


def build_scene_subtitles(
    narration: str,
    lang: str,
    scene_start_ms: int,
    speech_ms: int,
    boundaries: list[dict[str, int]] | None = None,
) -> list[dict[str, Any]]:
    chunks = split_caption_chunks(narration, lang)
    if not chunks:
        return []

    effective_ms = max(400, speech_ms)
    subtitles: list[dict[str, Any]] = []

    # Use real WordBoundary timings when available for tighter word-pop synchronization
    if boundaries and len(boundaries) >= len(chunks):
        char_counts = [max(1, len(c.replace(" ", ""))) for c in chunks]
        total_chunk_chars = sum(char_counts)
        total_words = len(boundaries)
        word_idx = 0
        cursor = scene_start_ms

        for idx, chunk in enumerate(chunks):
            is_last = idx == len(chunks) - 1
            if is_last:
                start_offset = boundaries[min(word_idx, total_words - 1)]["offset_ms"]
                start_ms = max(cursor, scene_start_ms + start_offset)
                end_ms = max(start_ms + 300, scene_start_ms + effective_ms)
            else:
                share = char_counts[idx] / total_chunk_chars
                span_words = max(1, int(round(share * total_words)))
                next_word_idx = min(total_words - 1, word_idx + span_words)
                start_offset = boundaries[min(word_idx, total_words - 1)]["offset_ms"]
                next_offset = boundaries[next_word_idx]["offset_ms"]
                start_ms = max(cursor, scene_start_ms + start_offset)
                end_ms = min(scene_start_ms + effective_ms - 100, max(start_ms + 350, scene_start_ms + next_offset))
                word_idx = next_word_idx
            subtitles.append({"start_ms": start_ms, "end_ms": end_ms, "text": chunk})
            cursor = end_ms
        return subtitles

    total_chars = sum(max(1, len(c.replace(" ", ""))) for c in chunks)
    cursor = scene_start_ms

    for idx, chunk in enumerate(chunks):
        weight = max(1, len(chunk.replace(" ", ""))) / total_chars
        if idx == len(chunks) - 1:
            end_ms = scene_start_ms + effective_ms
        else:
            dur = max(450, int(round(effective_ms * weight)))
            end_ms = min(scene_start_ms + effective_ms - 100, cursor + dur)
        if end_ms <= cursor:
            end_ms = cursor + 250
        subtitles.append(
            {
                "start_ms": cursor,
                "end_ms": end_ms,
                "text": chunk,
            }
        )
        cursor = end_ms
    return subtitles


async def run_pipeline(
    episode_path: Path,
    lang: str,
    brand_kit_path: Path,
    show_subtitles: bool = True,
) -> None:
    root_dir = brand_kit_path.parent.parent
    env_map = load_env_file(root_dir / ".env")
    tts_provider = (get_config_value("TTS_PROVIDER", env_map) or "edge").lower()
    gemini_key = get_config_value("GEMINI_API_KEY", env_map)
    gemini_tts_model = get_config_value("GEMINI_TTS_MODEL", env_map) or DEFAULT_GEMINI_TTS_MODEL
    gemini_tts_voice = get_config_value("GEMINI_TTS_VOICE", env_map) or "Charon"
    if tts_provider == "gemini" and gemini_key:
        print(f"[TTS] Provider=gemini | model={gemini_tts_model} | voice={gemini_tts_voice}")

    brand_kit = load_json(brand_kit_path)
    episode = load_json(episode_path)
    if str(episode.get("tts_provider", "")).lower() in ("edge", "gemini"):
        tts_provider = str(episode["tts_provider"]).lower()
    out_dir = episode_path.parent
    out_dir.mkdir(parents=True, exist_ok=True)

    theme_id = episode.get("theme_id") or brand_kit.get("default_theme", "mystery_25d")
    theme_cfg = resolve_theme_config(brand_kit, brand_kit_path, theme_id)

    tts_cfg = theme_cfg.get("tts", {}).get(lang) or brand_kit.get("tts", {}).get(lang)
    if not tts_cfg:
        raise ValueError(f"Unsupported language '{lang}' in brand_kit.json")

    voice = tts_cfg["voice"]
    rate = tts_cfg.get("rate", "+0%")
    pitch = tts_cfg.get("pitch", "+0Hz")
    fps = int(
        theme_cfg.get("motion", {}).get("fps")
        or brand_kit.get("layouts", {}).get("landscape", {}).get("fps", 30)
    )

    scenes = episode.get("scenes", [])
    if not scenes:
        raise ValueError(f"No scenes found in {episode_path}")

    combined_audio = AudioSegment.silent(duration=250, frame_rate=24000)
    cursor_ms = 250
    enriched_scenes: list[dict[str, Any]] = []
    all_subtitles: list[dict[str, Any]] = []
    used_gemini_models: list[str] = []

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_path = Path(tmp_dir)
        for idx, scene in enumerate(scenes):
            scene_id = scene.get("id", idx + 1)
            narration = str(scene.get("narration", "")).strip()
            scene_mp3 = tmp_path / f"scene_{scene_id}.mp3"

            boundaries: list[dict[str, int]] = []
            used_gemini = False
            if tts_provider == "gemini" and gemini_key:
                used_gemini = synthesize_scene_gemini_tts(
                    narration,
                    gemini_tts_voice,
                    scene_mp3,
                    gemini_key,
                    tts_model=gemini_tts_model,
                    used_models_out=used_gemini_models,
                )
            if not used_gemini:
                boundaries = await synthesize_scene(narration, voice, rate, pitch, scene_mp3)
            seg = AudioSegment.from_file(scene_mp3, format="mp3")
            if len(seg) > 250:
                seg = seg.fade_out(120)
            speech_ms = len(seg)

            is_last = idx == len(scenes) - 1
            pause_ms = int(scene.get("pause_after_ms", 1000 if is_last else 360))
            scene_start_ms = cursor_ms
            scene_duration_ms = speech_ms + pause_ms

            combined_audio += seg + AudioSegment.silent(duration=pause_ms, frame_rate=seg.frame_rate)
            cursor_ms += scene_duration_ms

            scene_subs = build_scene_subtitles(
                narration=narration,
                lang=lang,
                scene_start_ms=scene_start_ms,
                speech_ms=speech_ms,
                boundaries=boundaries,
            )
            all_subtitles.extend(scene_subs)

            enriched = dict(scene)
            enriched["start_ms"] = scene_start_ms
            enriched["speech_duration_ms"] = speech_ms
            enriched["duration_ms"] = scene_duration_ms
            enriched_scenes.append(enriched)

    voice_out = out_dir / f"voice_{lang}.mp3"
    combined_audio.export(voice_out, format="mp3", bitrate="192k")

    srt_lines: list[str] = []
    indexed_subs: list[dict[str, Any]] = []
    for i, sub in enumerate(all_subtitles, start=1):
        indexed = {
            "index": i,
            "start_ms": sub["start_ms"],
            "end_ms": sub["end_ms"],
            "text": sub["text"],
        }
        indexed_subs.append(indexed)
        srt_lines.append(
            f"{i}\n{format_srt_time(sub['start_ms'])} --> {format_srt_time(sub['end_ms'])}\n{sub['text']}\n"
        )

    srt_out = out_dir / f"subtitles_{lang}.srt"
    srt_out.write_text("\n".join(srt_lines), encoding="utf-8")

    episode_id = episode.get("episode_id") or out_dir.name
    total_duration_ms = len(combined_audio)

    if used_gemini_models:
        actual_tts_provider = "gemini"
        actual_tts_model = used_gemini_models[0]
        actual_tts_voice = gemini_tts_voice
        pretty_model = (
            "Gemini 3.8 Flash TTS"
            if actual_tts_model == "gemini-3.8-flash-tts"
            else "Gemini 3.8 Flash-Lite TTS"
            if actual_tts_model == "gemini-3.8-flash-lite-tts"
            else actual_tts_model
        )
        tts_label = f"{pretty_model} ({actual_tts_voice})"
    else:
        actual_tts_provider = "edge"
        actual_tts_model = "edge-tts"
        actual_tts_voice = voice
        tts_label = f"Edge-TTS ({voice})"

    props = {
        "episode_id": episode_id,
        "theme_id": theme_id,
        "lang": lang,
        "title": episode.get("title", episode.get("cover", {}).get("title", episode_id)),
        "tts_provider": actual_tts_provider,
        "tts_model": actual_tts_model,
        "tts_voice": actual_tts_voice,
        "tts_label": tts_label,
        "bgm": episode.get("bgm") or theme_cfg.get("default_bgm", "investigation_loop"),
        "fps": fps,
        "total_duration_ms": total_duration_ms,
        "show_subtitles": bool(show_subtitles),
        "audio_file": f"voice_{lang}.mp3",
        "master_audio_file": f"master_audio_{lang}.wav",
        "audioSrc": f"renders/{episode_id}/master_audio_{lang}.wav",
        **({"text_style": episode["text_style"]} if isinstance(episode.get("text_style"), dict) else {}),
        "cover": episode.get("cover", {}),
        "scenes": enriched_scenes,
        "subtitles": indexed_subs,
    }
    props_out = out_dir / f"props_{lang}.json"
    props_out.write_text(json.dumps(props, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Generated voice ({theme_id}): {voice_out} ({total_duration_ms / 1000:.2f}s)")
    print(f"Generated subtitles: {srt_out} ({len(indexed_subs)} cues)")
    print(f"Generated props: {props_out}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate voiceover, SRT, and props JSON.")
    parser.add_argument("--episode", required=True, help="Path to episode_<lang>.json")
    parser.add_argument("--lang", required=True, choices=["th", "en"], help="Language code")
    parser.add_argument(
        "--brand-kit",
        default=str(Path(__file__).resolve().parent.parent / "brand-kit" / "brand_kit.json"),
        help="Path to brand_kit.json",
    )
    parser.add_argument(
        "--no-subtitles",
        action="store_true",
        help="Disable burned-in subtitles in rendered video (still generates subtitles_<lang>.srt)",
    )
    args = parser.parse_args()
    asyncio.run(
        run_pipeline(
            Path(args.episode).resolve(),
            args.lang,
            Path(args.brand_kit).resolve(),
            show_subtitles=not args.no_subtitles,
        )
    )


if __name__ == "__main__":
    main()
