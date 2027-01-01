"""Phase 2.5: Generate or sync AI images and video clips (API Auto Mode & Hybrid Drop-in Mode)."""

from __future__ import annotations

import argparse
import base64
import json
import os
import random
import re
import shutil
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from typing import Any


def load_env_file(env_path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not env_path.exists():
        return values
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if val:
            values[key] = val
    return values


def get_config_value(key: str, env_map: dict[str, str]) -> str:
    return os.environ.get(key) or env_map.get(key, "")


def load_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: Path, data: dict[str, Any]) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def probe_video_duration_ms(video_path: Path) -> int | None:
    try:
        res = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(video_path),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if res.returncode == 0 and res.stdout.strip():
            return int(round(float(res.stdout.strip()) * 1000))
    except Exception:
        pass
    return None


def generate_google_image(prompt: str, aspect: str, out_path: Path, api_key: str) -> bool:
    """Generate an image via Google Gemini/Imagen API."""
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"imagen-3.0-generate-002:predict?key={api_key}"
    )
    payload = {
        "instances": [{"prompt": prompt}],
        "parameters": {
            "sampleCount": 1,
            "aspectRatio": "9:16" if aspect == "9x16" else "16:9",
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        preds = data.get("predictions", [])
        if preds and preds[0].get("bytesBase64Encoded"):
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_bytes(base64.b64decode(preds[0]["bytesBase64Encoded"]))
            return True
    except urllib.error.URLError as exc:
        print(f"[Google Imagen] Request failed: {exc}")
    return False


def generate_google_veo_video(prompt: str, aspect: str, out_path: Path, api_key: str) -> bool:
    """Trigger Google Veo 2 video generation via Gemini API and poll operation."""
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"veo-2.0-generate-001:predictLongRunning?key={api_key}"
    )
    payload = {
        "instances": [{"prompt": prompt}],
        "parameters": {
            "aspectRatio": "9:16" if aspect == "9x16" else "16:9",
            "durationSeconds": 6,
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            op = json.loads(resp.read().decode("utf-8"))
        op_name = op.get("name")
        if not op_name:
            return False
        poll_url = f"https://generativelanguage.googleapis.com/v1beta/{op_name}?key={api_key}"
        for _ in range(45):
            time.sleep(5)
            with urllib.request.urlopen(poll_url, timeout=30) as p_resp:
                status = json.loads(p_resp.read().decode("utf-8"))
            if status.get("done"):
                samples = (
                    status.get("response", {})
                    .get("generateVideoResponse", {})
                    .get("generatedSamples", [])
                )
                if samples:
                    video_uri = samples[0].get("video", {}).get("uri")
                    if video_uri:
                        dl_url = f"{video_uri}&key={api_key}" if "?" in video_uri else f"{video_uri}?key={api_key}"
                        with urllib.request.urlopen(dl_url, timeout=120) as v_resp:
                            out_path.parent.mkdir(parents=True, exist_ok=True)
                            out_path.write_bytes(v_resp.read())
                        return True
                return False
    except urllib.error.URLError as exc:
        print(f"[Google Veo] Request failed: {exc}")
    return False


def generate_fal_media(
    prompt: str,
    is_video: bool,
    aspect: str,
    out_path: Path,
    fal_key: str,
) -> bool:
    """Generate image (Flux) or video (Kling/Veo) via fal.ai queue REST API."""
    endpoint = "fal-ai/kling-video/v1.6/standard/text-to-video" if is_video else "fal-ai/flux/schnell"
    submit_url = f"https://queue.fal.run/{endpoint}"
    payload: dict[str, Any] = {
        "prompt": prompt,
        "aspect_ratio": "9:16" if aspect == "9x16" else "16:9",
    }
    if is_video:
        payload["duration"] = "5"
    else:
        payload["image_size"] = "portrait_16_9" if aspect == "9x16" else "landscape_16_9"

    req = urllib.request.Request(
        submit_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Key {fal_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            queued = json.loads(resp.read().decode("utf-8"))
        status_url = queued.get("status_url")
        response_url = queued.get("response_url")
        if not status_url or not response_url:
            return False
        for _ in range(60):
            time.sleep(3 if not is_video else 6)
            s_req = urllib.request.Request(status_url, headers={"Authorization": f"Key {fal_key}"})
            with urllib.request.urlopen(s_req, timeout=30) as s_resp:
                st = json.loads(s_resp.read().decode("utf-8"))
            if st.get("status") == "COMPLETED":
                r_req = urllib.request.Request(response_url, headers={"Authorization": f"Key {fal_key}"})
                with urllib.request.urlopen(r_req, timeout=60) as r_resp:
                    result = json.loads(r_resp.read().decode("utf-8"))
                media_url = (
                    result.get("video", {}).get("url")
                    if is_video
                    else (result.get("images") or [{}])[0].get("url")
                )
                if media_url:
                    with urllib.request.urlopen(media_url, timeout=120) as dl:
                        out_path.parent.mkdir(parents=True, exist_ok=True)
                        out_path.write_bytes(dl.read())
                    return True
                return False
    except urllib.error.URLError as exc:
        print(f"[fal.ai] Request failed: {exc}")
    return False


def comfyui_request_json(
    base_url: str,
    endpoint: str,
    payload: dict[str, Any] | None = None,
    timeout: int = 20,
) -> dict[str, Any]:
    url = f"{base_url.rstrip('/')}{endpoint}"
    if payload is not None:
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
    else:
        req = urllib.request.Request(url, method="GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def probe_comfyui_capabilities(base_url: str) -> dict[str, Any]:
    info: dict[str, Any] = {
        "online": False,
        "checkpoints": [],
        "motion_models": [],
        "has_vhs": False,
    }
    try:
        comfyui_request_json(base_url, "/system_stats", timeout=4)
        info["online"] = True
    except Exception:
        return info

    try:
        ckpt_obj = comfyui_request_json(base_url, "/object_info/CheckpointLoaderSimple", timeout=6)
        ckpts = (
            ckpt_obj.get("CheckpointLoaderSimple", {})
            .get("input", {})
            .get("required", {})
            .get("ckpt_name", [[]])[0]
        )
        if isinstance(ckpts, list):
            info["checkpoints"] = ckpts
    except Exception:
        pass

    try:
        vhs_obj = comfyui_request_json(base_url, "/object_info/VHS_VideoCombine", timeout=4)
        if "VHS_VideoCombine" in vhs_obj:
            info["has_vhs"] = True
    except Exception:
        pass

    try:
        ade_obj = comfyui_request_json(base_url, "/object_info/ADE_AnimateDiffLoaderGen1", timeout=4)
        models = (
            ade_obj.get("ADE_AnimateDiffLoaderGen1", {})
            .get("input", {})
            .get("required", {})
            .get("model_name", [[]])[0]
        )
        if isinstance(models, list):
            info["motion_models"] = models
    except Exception:
        pass

    return info


def build_default_comfyui_image_workflow(
    prompt: str,
    negative_prompt: str,
    width: int,
    height: int,
    seed: int,
    checkpoint: str,
) -> dict[str, Any]:
    return {
        "3": {
            "class_type": "KSampler",
            "inputs": {
                "seed": seed,
                "steps": 22,
                "cfg": 7.0,
                "sampler_name": "euler",
                "scheduler": "normal",
                "denoise": 1.0,
                "model": ["4", 0],
                "positive": ["6", 0],
                "negative": ["7", 0],
                "latent_image": ["5", 0],
            },
        },
        "4": {
            "class_type": "CheckpointLoaderSimple",
            "inputs": {"ckpt_name": checkpoint},
        },
        "5": {
            "class_type": "EmptyLatentImage",
            "inputs": {"width": width, "height": height, "batch_size": 1},
        },
        "6": {
            "class_type": "CLIPTextEncode",
            "inputs": {"text": prompt, "clip": ["4", 1]},
        },
        "7": {
            "class_type": "CLIPTextEncode",
            "inputs": {"text": negative_prompt, "clip": ["4", 1]},
        },
        "8": {
            "class_type": "VAEDecode",
            "inputs": {"samples": ["3", 0], "vae": ["4", 2]},
        },
        "9": {
            "class_type": "SaveImage",
            "inputs": {"filename_prefix": "StoryFactory_Scene", "images": ["8", 0]},
        },
    }


def build_default_comfyui_animatediff_workflow(
    prompt: str,
    negative_prompt: str,
    width: int,
    height: int,
    seed: int,
    checkpoint: str,
    motion_model: str,
) -> dict[str, Any]:
    return {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": checkpoint}},
        "2": {
            "class_type": "ADE_AnimateDiffLoaderGen1",
            "inputs": {
                "model": ["1", 0],
                "model_name": motion_model,
                "beta_schedule": "autoselect",
            },
        },
        "3": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["1", 1]}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": negative_prompt, "clip": ["1", 1]}},
        "5": {
            "class_type": "EmptyLatentImage",
            "inputs": {"width": width, "height": height, "batch_size": 24},
        },
        "6": {
            "class_type": "KSampler",
            "inputs": {
                "seed": seed,
                "steps": 20,
                "cfg": 7.0,
                "sampler_name": "euler_ancestral",
                "scheduler": "karras",
                "denoise": 1.0,
                "model": ["2", 0],
                "positive": ["3", 0],
                "negative": ["4", 0],
                "latent_image": ["5", 0],
            },
        },
        "7": {"class_type": "VAEDecode", "inputs": {"samples": ["6", 0], "vae": ["1", 2]}},
        "8": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["7", 0],
                "frame_rate": 8,
                "loop_count": 0,
                "filename_prefix": "StoryFactory_Vid",
                "format": "video/h264-mp4",
                "pingpong": False,
                "save_output": True,
            },
        },
    }


def prepare_comfyui_custom_workflow(
    workflow_path: Path,
    prompt: str,
    negative_prompt: str,
    width: int,
    height: int,
    seed: int,
    checkpoint: str = "",
) -> dict[str, Any]:
    raw_text = workflow_path.read_text(encoding="utf-8")
    used_placeholders = "{{PROMPT}}" in raw_text
    if used_placeholders:
        repl = {
            "{{PROMPT}}": json.dumps(prompt)[1:-1],
            "{{NEGATIVE_PROMPT}}": json.dumps(negative_prompt)[1:-1],
            "{{WIDTH}}": str(width),
            "{{HEIGHT}}": str(height),
            "{{SEED}}": str(seed),
            "{{CHECKPOINT}}": json.dumps(checkpoint)[1:-1],
        }
        for k, v in repl.items():
            raw_text = raw_text.replace(k, v)
    wf = json.loads(raw_text)
    if not isinstance(wf, dict):
        raise ValueError("ComfyUI workflow must be an API-format JSON object (Export > API Format).")

    # Smart auto-injection when user exports a raw API workflow without {{PROMPT}} tokens
    for _nid, node in wf.items():
        if not isinstance(node, dict):
            continue
        cls_type = str(node.get("class_type", ""))
        title = str(node.get("_meta", {}).get("title", "")).lower()
        inputs = node.get("inputs")
        if not isinstance(inputs, dict):
            continue

        if not used_placeholders:
            if "positive_prompt" in inputs and isinstance(inputs["positive_prompt"], str):
                inputs["positive_prompt"] = prompt
            if "negative_prompt" in inputs and isinstance(inputs["negative_prompt"], str):
                inputs["negative_prompt"] = negative_prompt

            if any(k in cls_type for k in ("TextEncode", "CLIPTextEncode", "Prompt")) and isinstance(inputs.get("text"), str):
                cur_txt = inputs["text"].lower()
                is_neg = "neg" in title or any(w in cur_txt for w in ("ugly", "bad quality", "worst quality", "blurry", "watermark", "lowres", "nsfw"))
                if is_neg:
                    if not cur_txt.strip():
                        inputs["text"] = negative_prompt
                else:
                    inputs["text"] = prompt

        if "seed" in inputs and isinstance(inputs["seed"], (int, float)):
            inputs["seed"] = seed
        if "noise_seed" in inputs and isinstance(inputs["noise_seed"], (int, float)):
            inputs["noise_seed"] = seed
        if checkpoint and cls_type == "CheckpointLoaderSimple" and "ckpt_name" in inputs:
            inputs["ckpt_name"] = checkpoint
        if "Latent" in cls_type and "width" in inputs and "height" in inputs:
            if isinstance(inputs["width"], (int, float)) and isinstance(inputs["height"], (int, float)):
                inputs["width"] = width
                inputs["height"] = height

    return wf


def build_scene_negative_prompt(
    theme_cfg: dict[str, Any],
    scene: dict[str, Any],
    is_video: bool = False,
) -> str:
    """Merge base quality negatives, theme negatives, scene-level exclusions, and video anti-morphing."""
    parts = [
        "text, watermark, signature, blurry, low quality, distorted, deformed, ugly",
        str(theme_cfg.get("negative_prompt") or "").strip(),
        str(scene.get("negative_prompt") or "").strip(),
    ]
    if is_video:
        parts.append("camera shake, fast motion, face change, extra limbs, distorted text")
    seen: list[str] = []
    for chunk in parts:
        for token in chunk.split(","):
            t = token.strip()
            if t and t.lower() not in {x.lower() for x in seen}:
                seen.append(t)
    return ", ".join(seen)


def resolve_scene_style_prefix(theme_cfg: dict[str, Any], scene: dict[str, Any], fallback_prefix: str = "") -> str:
    preset_key = str(scene.get("style_preset") or "").strip()
    presets = theme_cfg.get("style_presets") or {}
    if preset_key and isinstance(presets, dict) and isinstance(presets.get(preset_key), dict):
        block = str(presets[preset_key].get("style_block") or "").strip()
        if block:
            return re.sub(r"[\u0E00-\u0E7F]+", "", block).strip()
    raw = str(theme_cfg.get("prompt_prefix") or fallback_prefix or "").strip()
    return re.sub(r"[\u0E00-\u0E7F]+", "", raw).strip()


def generate_comfyui_media(
    prompt: str,
    is_video: bool,
    aspect: str,
    out_path: Path,
    comfy_url: str,
    comfy_caps: dict[str, Any],
    checkpoint: str = "",
    custom_workflow_path: Path | None = None,
    negative_prompt_override: str = "",
) -> bool:
    """Queue a prompt on Pinokio > ComfyUI and download the resulting image or video."""
    if not comfy_caps.get("online"):
        print(f"[ComfyUI] Server not reachable at {comfy_url} (start ComfyUI in Pinokio first).")
        return False

    ckpts = comfy_caps.get("checkpoints") or []
    selected_ckpt = checkpoint or (ckpts[0] if ckpts else "")
    is_sdxl = any(tok in selected_ckpt.lower() for tok in ("xl", "flux", "sd3", "pony"))
    if is_video and not custom_workflow_path:
        width, height = (512, 896) if aspect == "9x16" else (896, 512)
    elif is_sdxl:
        width, height = (768, 1344) if aspect == "9x16" else (1344, 768)
    else:
        width, height = (512, 896) if aspect == "9x16" else (896, 512)

    negative_prompt = negative_prompt_override.strip() or (
        "text, watermark, signature, blurry, low quality, distorted, deformed, ugly"
    )
    seed = random.randint(1, 2_147_483_647)

    try:
        if custom_workflow_path and custom_workflow_path.exists():
            workflow = prepare_comfyui_custom_workflow(
                custom_workflow_path,
                prompt,
                negative_prompt,
                width,
                height,
                seed,
                selected_ckpt,
            )
        elif is_video and comfy_caps.get("motion_models") and comfy_caps.get("has_vhs") and selected_ckpt:
            workflow = build_default_comfyui_animatediff_workflow(
                prompt,
                negative_prompt,
                width,
                height,
                seed,
                selected_ckpt,
                comfy_caps["motion_models"][0],
            )
        else:
            if not selected_ckpt:
                print("[ComfyUI] No checkpoint found in ComfyUI and no custom workflow uploaded.")
                return False
            workflow = build_default_comfyui_image_workflow(
                prompt,
                negative_prompt,
                width,
                height,
                seed,
                selected_ckpt,
            )

        queued = comfyui_request_json(
            comfy_url,
            "/prompt",
            {"prompt": workflow, "client_id": str(uuid.uuid4())},
            timeout=30,
        )
        prompt_id = queued.get("prompt_id")
        if not prompt_id:
            print(f"[ComfyUI] Failed to queue prompt: {queued}")
            return False

        print(f"[ComfyUI] Queued job {prompt_id} ({'video' if is_video else 'image'})...", flush=True)
        for _ in range(300):
            time.sleep(2)
            hist = comfyui_request_json(comfy_url, f"/history/{prompt_id}", timeout=15)
            item = hist.get(prompt_id)
            if not item:
                continue
            status = item.get("status", {})
            if status.get("status_str") == "error":
                print(f"[ComfyUI] Execution error: {status}")
                return False
            outputs = item.get("outputs", {})
            media_entries: list[dict[str, Any]] = []
            for node_out in outputs.values():
                if not isinstance(node_out, dict):
                    continue
                for key in ("videos", "gifs", "images"):
                    vals = node_out.get(key)
                    if isinstance(vals, list) and vals:
                        for entry in vals:
                            if isinstance(entry, dict) and entry.get("filename"):
                                media_entries.append({**entry, "_bucket": key})
            if media_entries:
                chosen = next(
                    (m for m in media_entries if str(m["filename"]).lower().endswith((".mp4", ".webm", ".mov"))),
                    media_entries[0],
                )
                qs = urllib.parse.urlencode(
                    {
                        "filename": chosen["filename"],
                        "subfolder": chosen.get("subfolder", ""),
                        "type": chosen.get("type", "output"),
                    }
                )
                view_url = f"{comfy_url.rstrip('/')}/view?{qs}"
                with urllib.request.urlopen(view_url, timeout=120) as dl:
                    raw_bytes = dl.read()
                src_ext = Path(chosen["filename"]).suffix.lower() or (".mp4" if is_video else ".png")
                out_path.parent.mkdir(parents=True, exist_ok=True)
                if out_path.suffix.lower() == ".mp4" and src_ext in (".webp", ".gif"):
                    tmp_anim = out_path.with_suffix(src_ext)
                    tmp_anim.write_bytes(raw_bytes)
                    subprocess.run(
                        [
                            "ffmpeg",
                            "-y",
                            "-i",
                            str(tmp_anim),
                            "-movflags",
                            "+faststart",
                            "-pix_fmt",
                            "yuv420p",
                            str(out_path),
                        ],
                        capture_output=True,
                        check=True,
                    )
                    tmp_anim.unlink(missing_ok=True)
                elif out_path.suffix.lower() == ".mp4" and src_ext not in (".mp4", ".mov", ".webm"):
                    # Workflow produced a still PNG instead of video -> save PNG alongside instead
                    png_fallback = out_path.parent.parent / "images" / f"{out_path.stem}{src_ext}"
                    png_fallback.parent.mkdir(parents=True, exist_ok=True)
                    png_fallback.write_bytes(raw_bytes)
                    print(f"[ComfyUI] Saved still output to {png_fallback}")
                    return False
                else:
                    out_path.write_bytes(raw_bytes)
                return True
        print(f"[ComfyUI] Timed out waiting for {prompt_id}")
    except Exception as exc:
        print(f"[ComfyUI] Request failed: {exc}")
    return False


def find_existing_dropin(folder: Path, scene_id: int, exts: tuple[str, ...]) -> Path | None:
    candidates = [
        f"scene_{scene_id:02d}",
        f"scene_{scene_id}",
    ]
    for stem in candidates:
        for ext in exts:
            p = folder / f"{stem}{ext}"
            if p.exists():
                return p
    return None


def has_thai(text: str) -> bool:
    return bool(re.search(r"[\u0E00-\u0E7F]", str(text or "")))


def translate_prompt_to_english_gemini(prompt: str, narration: str, api_key: str) -> str:
    """Translate Thai visual prompt/narration into concise English visual tags for ComfyUI CLIP."""
    if not api_key:
        return ""
    ask = (
        "Convert this scene description into ONE concise descriptive English prompt (15-30 words) "
        "for an AI image/video generator (ComfyUI/SDXL/Flux). Focus on concrete subject, action, setting, and camera framing. "
        "Return ONLY the English prompt text with zero quotes, zero Thai, and zero commentary.\n"
        f"Visual text: {prompt}\n"
        f"Narration context: {narration}"
    )
    payload = {
        "contents": [{"parts": [{"text": ask}]}],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 90},
    }
    for model in ("gemini-3.5-flash-lite", "gemini-3.1-flash-lite"):
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent?key={api_key}"
        )
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
            out = " ".join(str(p.get("text", "")).strip() for p in parts).strip()
            out = re.sub(r"[\u0E00-\u0E7F]+", "", out).strip(" \"'")
            if out:
                return out
        except Exception:
            continue
    return ""


def ensure_english_generation_prompt(
    core_prompt: str,
    en_scene_prompt: str,
    narration: str,
    gemini_key: str,
) -> str:
    """Guarantee an English-only scene prompt for ComfyUI/Flux/SDXL CLIP encoders."""
    cleaned = re.sub(r"\([^)]*[\u0E00-\u0E7F][^)]*\)", "", str(core_prompt or "")).strip()
    if cleaned and not has_thai(cleaned):
        return cleaned
    en_clean = re.sub(r"\([^)]*[\u0E00-\u0E7F][^)]*\)", "", str(en_scene_prompt or "")).strip()
    if en_clean and not has_thai(en_clean):
        return en_clean
    if gemini_key:
        translated = translate_prompt_to_english_gemini(cleaned or core_prompt, narration, gemini_key)
        if translated:
            return translated
    ascii_only = re.sub(r"[\u0E00-\u0E7F]+", "", cleaned or core_prompt)
    ascii_only = re.sub(r"\s{2,}", " ", ascii_only).strip(" ,:;-")
    return ascii_only or "Atmospheric cinematic storytelling scene, dramatic lighting"


def extract_core_scene_prompt(raw_prompt: str) -> str:
    """Strip formatted [VIDEO STYLE: ...] / [CONSISTENCY ...] blocks for stateless APIs or re-theming."""
    text = str(raw_prompt or "").strip()
    if not text:
        return ""
    match = re.search(
        r"\[SCENE[^\]]*\]\s*\r?\n([\s\S]*?)(?:\r?\n\r?\n\[CONSISTENCY|$)",
        text,
        flags=re.IGNORECASE,
    )
    if match:
        return match.group(1).strip()
    text = re.sub(r"^\[VIDEO STYLE:[\s\S]*?\r?\n\r?\n", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\r?\n\r?\n\[CONSISTENCY[\s\S]*$", "", text, flags=re.IGNORECASE)
    return text.strip()


def load_theme_config(root_dir: Path, theme_id: str) -> dict[str, Any]:
    theme_path = root_dir / "brand-kit" / "themes" / f"{theme_id}.json"
    return load_json(theme_path) if theme_path.exists() else {}


def format_detailed_guide_prompt(
    raw_prompt: str,
    theme_cfg: dict[str, Any],
    theme_id: str,
    scene_id: int,
    scene_index: int,
    total_scenes: int,
) -> str:
    """Build full detailed theme + latest-design continuity prompt for Gemini/manual copy."""
    text = str(raw_prompt or "").strip()
    if "[VIDEO STYLE:" in text:
        return text
    theme_name = theme_cfg.get("name", theme_id)
    is_ai_video = bool(theme_cfg.get("supports_ai_video")) or theme_id == "realistic_ai_video"
    media_label = (
        "cinematic AI motion video clip"
        if is_ai_video
        else "2D/illustrated scene visual for a cohesive motion video"
    )
    style_detail = (
        theme_cfg.get("detailed_style_prompt")
        or theme_cfg.get("prompt_prefix")
        or theme_cfg.get("description")
        or theme_name
    )
    continuity_rule = theme_cfg.get("continuity_rule") or (
        "Keep the EXACT same character design, proportions, line thickness, color palette, lighting, and visual aesthetic as the MOST RECENTLY GENERATED scene/image above (คุมดีไซน์ โทนสี และสไตล์ภาพให้เหมือนอันที่เจนล่าสุดทุกประการ)."
    )
    core_scene = extract_core_scene_prompt(text) or "Atmospheric scene visual matching the narration."
    scene_tag = f"[SCENE {scene_id}/{total_scenes}]" if total_scenes > 0 else f"[SCENE {scene_id}]"
    consistency_header = (
        "[CONSISTENCY — MASTER STYLE & LATEST DESIGN]"
        if scene_index == 0
        else "[CONSISTENCY — MATCH LATEST GENERATED DESIGN]"
    )
    return "\n".join(
        [
            f"[VIDEO STYLE: {theme_name} ({theme_id})]",
            f'We are creating a video in the "{theme_name}" style ({media_label}). Follow this exact visual direction: {style_detail}',
            "",
            scene_tag,
            core_scene,
            "",
            consistency_header,
            continuity_rule,
        ]
    )


def _classify_economy_shot(
    sc: dict[str, Any],
    idx: int,
    total_scenes: int,
    video_count: int,
    max_videos: int,
) -> tuple[str, str]:
    if idx == 0:
        return "video", "ฉากเปิด (Hook) ดึงคนดู 3 วินาทีแรก"
    if idx == total_scenes - 1:
        return "video", "ฉากปิดตอน / ทิ้งท้ายให้คนจำและกดติดตาม"
    if total_scenes >= 4 and idx == total_scenes - 2:
        return "video", "ฉากไคลแมกซ์ / จุดพีคของเรื่อง"
    if sc.get("scene_type") == "realistic_ai_video":
        return "video", "ตั้งค่า Override เป็นฉากวิดีโอสมจริง"

    combined = f"{sc.get('visual_prompt', '')} {sc.get('narration', '')}".lower()
    pose = str(sc.get("character_pose") or "")
    has_motion = bool(re.search(r"(ghost|shadow|appear|flicker|creak|open|run|chase|turn|flash|explode|ผี|เงา|ปรากฏ|กระพริบ|เปิดประตู|วิ่ง|หัน|สะดุ้ง|โผล่|พุ่ง)", combined))
    has_static = bool(re.search(r"(clock|letter|paper|notice|sign|photo|document|logbook|diagram|compare|chart|map|bottle|table|close-up of|นาฬิกา|จดหมาย|กระดาษ|ป้าย|เอกสาร|แผนที่|กราฟ|เปรียบเทียบ|รูปถ่าย)", str(sc.get("visual_prompt", "")).lower()))
    if video_count < max_videos and (pose in ("run", "shocked") or (has_motion and not has_static)):
        return "video", "ซีนมีความเคลื่อนไหว/จุดหักมุมสำคัญ"
    return "image", "ฉากอธิบาย/รายละเอียด ใช้ภาพนิ่ง + ซูม 105%->115% ให้อัตโนมัติ"


def write_google_flow_handoff(
    ep_dir: Path,
    ep_id: str,
    theme_id: str,
    theme_cfg: dict[str, Any],
    scenes: list[dict[str, Any]],
    en_scenes_by_id: dict[int, dict[str, Any]],
    root_dir: Path,
    aspect: str,
    gemini_key: str,
    primary_ep: dict[str, Any] | None = None,
) -> tuple[Path, Path]:
    """Export pure-English Google Flow queue (all video + smart credit-saving economy mix)."""
    aspect_label = "9:16" if aspect == "9x16" else "16:9"
    cam_hints = {
        "zoom_slow_in": "smooth slow push-in camera",
        "pan_right_tilt": "subtle smooth lateral camera pan",
        "zoom_out_reveal": "slow atmospheric pull-back reveal",
    }
    prefix = str(theme_cfg.get("prompt_prefix") or "").strip()
    queue_lines: list[str] = []
    pack_shots: list[dict[str, Any]] = []
    total_scenes = len(scenes)
    max_videos = max(3, min(5, (total_scenes * 45 + 99) // 100)) if total_scenes else 0
    video_count = 0
    image_count = 0

    for idx, sc in enumerate(scenes, start=1):
        sid = int(sc.get("id", idx))
        eff_type = sc.get("scene_type") or theme_id
        eff_cfg = theme_cfg if eff_type == theme_id else (load_theme_config(root_dir, eff_type) or theme_cfg)
        eff_prefix = resolve_scene_style_prefix(eff_cfg, sc, prefix)
        raw_core = extract_core_scene_prompt(sc.get("visual_prompt", ""))
        en_core = extract_core_scene_prompt(en_scenes_by_id.get(sid, {}).get("visual_prompt", ""))
        core_en = ensure_english_generation_prompt(raw_core, en_core, str(sc.get("narration", "")), gemini_key)
        cam_note = cam_hints.get(str(sc.get("camera_movement") or ""), "steady cinematic camera")
        neg = build_scene_negative_prompt(eff_cfg, sc, is_video=True)
        framing = f"vertical {aspect_label} framing" if aspect == "9x16" else "widescreen 16:9 framing"
        flow_prompt = re.sub(
            r"\s{2,}",
            " ",
            f"{eff_prefix} {core_en}, {cam_note}, no embedded text, no subtitles, no watermark, {framing}".strip(),
        )
        img_prompt = re.sub(
            r"\s{2,}",
            " ",
            f"{eff_prefix} {core_en}, crisp high-detail still keyframe composition, no embedded text, no subtitles, no watermark, {framing}".strip(),
        )

        media_type, reason_th = _classify_economy_shot(sc, idx - 1, total_scenes, video_count, max_videos)
        if media_type == "video":
            video_count += 1
        else:
            image_count += 1

        target_rel = f"clips/scene_{sid:02d}.mp4" if media_type == "video" else f"images/scene_{sid:02d}.png"
        target_name = f"scene_{sid:02d}.mp4" if media_type == "video" else f"scene_{sid:02d}.png"
        if idx - 1 == 0:
            all_video_reason = "ฉากเปิด (Hook) ดึงคนดู 3 วินาทีแรก"
        elif idx - 1 == total_scenes - 1:
            all_video_reason = "ฉากปิดตอน / ทิ้งท้ายให้คนจำและกดติดตาม"
        elif total_scenes >= 4 and idx - 1 == total_scenes - 2:
            all_video_reason = "ฉากไคลแมกซ์ / จุดพีคของเรื่อง"
        else:
            all_video_reason = "ฉากเล่าเรื่องต่อเนื่อง (สร้างคลิปวิดีโอเต็มตอน)"

        queue_lines.append(
            f"[SCENE {sid:02d}] 🎬 VIDEO (เจนวิดีโอ Veo / Omni) | เหตุผล: {all_video_reason} | ตั้งชื่อไฟล์: scene_{sid:02d}.mp4\n{flow_prompt}\n"
        )
        pack_shots.append(
            {
                "scene_id": sid,
                "media_type": media_type,
                "reason_th": reason_th,
                "all_video_reason_th": all_video_reason,
                "target_clip": target_rel,
                "target_file": target_name,
                "flow_prompt": flow_prompt if media_type == "video" else img_prompt,
                "video_prompt": flow_prompt,
                "image_prompt": img_prompt,
                "negative_prompt": neg,
                "aspect": aspect_label,
                "style_preset": sc.get("style_preset") or "default",
                "narration": sc.get("narration", ""),
            }
        )

    all_video_header = [
        f"# Google Flow — โหมดวิดีโอทุกฉาก ({ep_id} • {aspect_label})",
        f"# สรุปแผน: เจนวิดีโอ (Veo / Omni) ครบทั้ง {total_scenes} ฉาก",
        "",
    ]
    queue_path = ep_dir / "google_flow_queue.txt"
    queue_path.write_text("\n".join(all_video_header + queue_lines), encoding="utf-8")

    savings_pct = round((image_count / total_scenes) * 100) if total_scenes else 0
    econ_lines = [
        f"# Google Flow — โหมดประหยัดเครดิต ({ep_id} • {aspect_label})",
        f"# สรุปแผนที่แนะนำ: เจนวิดีโอ (Veo / Omni) {video_count} ช็อต + ภาพนิ่ง (.PNG) {image_count} ภาพ (ประหยัดเครดิตวิดีโอลง ~{savings_pct}%)",
        "",
    ]
    for sh in pack_shots:
        tag = "🎬 VIDEO (เจนวิดีโอ Veo / Omni)" if sh["media_type"] == "video" else "🖼 IMAGE (เจนภาพนิ่ง — ระบบซูม 105%->115% ให้อัตโนมัติ)"
        econ_lines.append(f"[SCENE {sh['scene_id']:02d}] {tag} | เหตุผล: {sh['reason_th']} | ตั้งชื่อไฟล์: {sh['target_file']}")
        econ_lines.append(sh["flow_prompt"])
        econ_lines.append("")
    econ_path = ep_dir / "google_flow_economy.txt"
    econ_path.write_text("\n".join(econ_lines), encoding="utf-8")

    pack_path = ep_dir / "google_flow_pack.json"
    pack_obj = {
        "episode_id": ep_id,
        "theme_id": theme_id,
        "aspect": aspect_label,
        "flow_url": "https://flow.google.com",
        "video_count": video_count,
        "image_count": image_count,
        "savings_pct": savings_pct,
        "character_sheet_prompt": str(
            (primary_ep or {}).get("character_sheet_prompt")
            or theme_cfg.get("character_ref_template")
            or ""
        ).strip(),
        "shots": pack_shots,
    }
    save_json(pack_path, pack_obj)
    return queue_path, pack_path


def write_visual_prompts_md(
    ep_dir: Path,
    ep_id: str,
    theme_id: str,
    theme_cfg: dict[str, Any],
    scenes: list[dict[str, Any]],
    root_dir: Path,
    primary_ep: dict[str, Any] | None = None,
) -> Path:
    char_ref_prompt = str(
        (primary_ep or {}).get("character_sheet_prompt")
        or theme_cfg.get("character_ref_template")
        or f"Character reference sheet of main character in {theme_cfg.get('name', theme_id)} style, front/side/back views + 4 facial expressions, textured moody backdrop (NO flat grey background), consistent proportions, no text, no labels"
    ).strip()

    lines = [
        f"# Visual Prompts, Character Ref & Hybrid Drop-In Guide — `{ep_id}`",
        "",
        f"- **Episode Theme:** `{theme_id}` ({theme_cfg.get('name', theme_id)})",
        f"- **Clips Drop-In Folder:** `output/{ep_id}/clips/scene_XX.mp4`",
        f"- **Images Drop-In Folder:** `output/{ep_id}/images/scene_XX.png`",
        f"- **Character Ref Image (Optional):** `output/{ep_id}/images/char_ref.png`",
        "",
        "> Place custom `.mp4` clips or `.png` images in the folders above and re-run `python scripts/01b_generate_visuals.py --dir output/{ep_id} --mode hybrid` (existing files are never overwritten).",
        "",
        "## Master Character Reference Sheet (Prompt 3)",
        "- สร้างภาพตัวละครต้นแบบก่อน 1 ภาพต่อตัว เพื่อคุมหน้าตาและชุดให้ตรงกันทั้งเรื่อง (**ห้ามใช้พื้นหลังเทาเรียบ**):",
        f"```text\n{char_ref_prompt}\n```",
        "",
        "## Reference Attachment Table (Ref 1 สไตล์ • Ref 2 สถานที่ • Ref 3 ตัวละคร)",
        "| Scene | File | Ref 1 (Style) | Ref 2 (Location) | Ref 3 (Character) | Style Preset |",
        "| --- | --- | --- | --- | --- | --- |",
    ]

    total_scenes = len(scenes)
    no_char_kw = ("clock", "door", "sign", "paper", "notice", "logbook", "close-up of", "wall", "letter", "key", "building", "นาฬิกา", "ประตู", "ป้าย", "กระดาษ")
    for idx, sc in enumerate(scenes, start=1):
        sid = int(sc.get("id", idx))
        effective_type = sc.get("scene_type") or theme_id
        needs_video = effective_type == "realistic_ai_video"
        target_file = f"clips/scene_{sid:02d}.mp4" if needs_video else f"images/scene_{sid:02d}.png"
        prompt_lower = str(sc.get("visual_prompt", "")).lower()
        has_character = not any(tok in prompt_lower for tok in no_char_kw if tok in prompt_lower) or any(
            tok in prompt_lower for tok in ("character", "man", "woman", "guard", "ghost", "figure", "person", "kid", "villain", "monk")
        )
        ref1 = "S01 (Master Style)" if idx > 1 else "Style Choice"
        ref2 = "S01 / Same Location" if idx > 1 else "None (Anchor)"
        ref3 = "char_ref.png" if has_character else "None (Prop/Env)"
        preset_lbl = sc.get("style_preset") or "default"
        lines.append(f"| S{sid:02d} | `{target_file}` | {ref1} | {ref2} | {ref3} | `{preset_lbl}` |")

    lines.append("")

    for idx, sc in enumerate(scenes, start=1):
        sid = int(sc.get("id", idx))
        effective_type = sc.get("scene_type") or theme_id
        eff_cfg = theme_cfg if effective_type == theme_id else (load_theme_config(root_dir, effective_type) or theme_cfg)
        needs_video = effective_type == "realistic_ai_video"
        raw_prompt = str(sc.get("visual_prompt", "")).strip()
        full_prompt = format_detailed_guide_prompt(
            raw_prompt,
            eff_cfg,
            effective_type,
            sid,
            idx - 1,
            total_scenes,
        )
        neg_prompt = build_scene_negative_prompt(eff_cfg, sc, is_video=needs_video)
        motion_hint = (
            f"3-second video. Subtle ambient atmospheric motion matching S{sid:02d}, "
            "character face and proportions stay consistent, slow steady push-in camera, same art style, no morphing."
        )
        target_file = f"clips/scene_{sid:02d}.mp4" if needs_video else f"images/scene_{sid:02d}.png"
        lines.extend(
            [
                f"## Scene {sid:02d} (`{effective_type}`)",
                f"- **Target Drop-in File:** `{target_file}`",
                f"- **Narration:** {sc.get('narration', '')}",
                f"- **Character Pose:** `{sc.get('character_pose', 'explain')}` | **Style Preset:** `{sc.get('style_preset', 'default')}`",
                f"- **Prompt (Ready for Gemini / Manual Gen):**",
                f"```text\n{full_prompt}\n```",
                f"- **Negative Prompt:** `{neg_prompt}`",
                f"- **Image-to-Video Motion Prompt (Prompt 7):** `{motion_hint}`",
                "",
            ]
        )

    out_md = ep_dir / "visual_prompts.md"
    out_md.write_text("\n".join(lines), encoding="utf-8")
    return out_md


def process_episode(
    ep_dir: Path,
    root_dir: Path,
    mode: str,
    aspect: str,
    budget_tier: str | None = None,
) -> None:
    env_map = load_env_file(root_dir / ".env")
    gemini_key = get_config_value("GEMINI_API_KEY", env_map)
    fal_key = get_config_value("FAL_KEY", env_map)
    provider = get_config_value("AI_VISUAL_PROVIDER", env_map) or "auto"
    comfyui_url = get_config_value("COMFYUI_URL", env_map) or "http://127.0.0.1:8188"
    comfyui_mode = (get_config_value("COMFYUI_MODE", env_map) or "video").lower()
    comfyui_checkpoint = get_config_value("COMFYUI_CHECKPOINT", env_map)
    comfyui_wf_raw = get_config_value("COMFYUI_WORKFLOW_PATH", env_map)
    comfyui_wf_path = (root_dir / comfyui_wf_raw).resolve() if comfyui_wf_raw else None
    if comfyui_wf_path is None or not comfyui_wf_path.exists():
        default_custom_wf = root_dir / "brand-kit" / "comfyui_workflow_custom.json"
        if default_custom_wf.exists():
            comfyui_wf_path = default_custom_wf

    ep_files = [ep_dir / "episode_th.json", ep_dir / "episode_en.json"]
    existing_eps = [p for p in ep_files if p.exists()]
    if not existing_eps:
        raise FileNotFoundError(f"No episode_th.json or episode_en.json found in {ep_dir}")

    primary_ep = load_json(existing_eps[0])
    en_ep_path = ep_dir / "episode_en.json"
    en_scenes_by_id: dict[int, dict[str, Any]] = {}
    if en_ep_path.exists():
        try:
            for idx_e, esc in enumerate(load_json(en_ep_path).get("scenes", []), start=1):
                en_scenes_by_id[int(esc.get("id", idx_e))] = esc
        except Exception:
            pass
    ep_id = primary_ep.get("episode_id") or ep_dir.name
    theme_id = primary_ep.get("theme_id") or "mystery_25d"
    effective_tier = budget_tier or primary_ep.get("budget_tier") or ""

    if effective_tier in ("free_motion", "google_flow"):
        mode = "hybrid"
    elif effective_tier in ("smart_ai_images", "hybrid_ai_video", "full_ai_cinema", "comfyui_pinokio"):
        mode = "auto"

    if effective_tier == "comfyui_pinokio":
        provider = "comfyui"

    use_comfyui = provider == "comfyui" or effective_tier == "comfyui_pinokio"
    allow_paid_apis = effective_tier not in ("comfyui_pinokio", "google_flow") and provider != "comfyui"
    comfy_caps: dict[str, Any] = {}
    if mode == "auto" and use_comfyui:
        comfy_caps = probe_comfyui_capabilities(comfyui_url)
        if comfy_caps.get("online"):
            print(
                f"[ComfyUI] Connected at {comfyui_url} | checkpoints={len(comfy_caps.get('checkpoints', []))} | vhs={comfy_caps.get('has_vhs')}"
            )
        else:
            print(f"[ComfyUI] Not reachable at {comfyui_url}. Start ComfyUI inside Pinokio to enable auto generation.")

    theme_cfg = load_theme_config(root_dir, theme_id)

    clips_dir = ep_dir / "clips"
    images_dir = ep_dir / "images"
    clips_dir.mkdir(parents=True, exist_ok=True)
    images_dir.mkdir(parents=True, exist_ok=True)

    studio_assets_dir = root_dir / "studio" / "public" / "assets" / ep_id
    studio_assets_dir.mkdir(parents=True, exist_ok=True)

    scenes = primary_ep.get("scenes", [])
    prompts_md = write_visual_prompts_md(ep_dir, ep_id, theme_id, theme_cfg, scenes, root_dir, primary_ep=primary_ep)
    print(f"Wrote visual prompt guide: {prompts_md} (tier={effective_tier or mode})")
    flow_queue_path, _ = write_google_flow_handoff(
        ep_dir,
        ep_id,
        theme_id,
        theme_cfg,
        scenes,
        en_scenes_by_id,
        root_dir,
        aspect,
        gemini_key,
        primary_ep=primary_ep,
    )
    if effective_tier == "google_flow":
        print(f"[Google Flow] Queue ready: {flow_queue_path} -> Paste lines into https://flow.google.com, then drop downloaded .mp4 into {clips_dir}")

    prefix = theme_cfg.get("prompt_prefix", "").strip()
    has_api = bool(gemini_key or fal_key or (use_comfyui and comfy_caps.get("online")))
    if mode == "auto" and not has_api:
        print("No active API key or running ComfyUI server found — running Hybrid / Drop-in sync only.")

    total_scenes = len(scenes)
    climax_idx = total_scenes - 1 if total_scenes >= 3 else total_scenes
    scene_updates: dict[int, dict[str, Any]] = {}

    for idx, sc in enumerate(scenes, start=1):
        sid = int(sc.get("id", idx))
        effective_type = sc.get("scene_type") or theme_id
        eff_cfg = theme_cfg if effective_type == theme_id else (load_theme_config(root_dir, effective_type) or theme_cfg)
        eff_prefix = resolve_scene_style_prefix(eff_cfg, sc, prefix)
        neg_prompt_vid = build_scene_negative_prompt(eff_cfg, sc, is_video=True)
        neg_prompt_img = build_scene_negative_prompt(eff_cfg, sc, is_video=False)
        raw_core = extract_core_scene_prompt(sc.get("visual_prompt", ""))
        en_core = extract_core_scene_prompt(en_scenes_by_id.get(sid, {}).get("visual_prompt", ""))
        core_visual_prompt = ensure_english_generation_prompt(
            raw_core,
            en_core,
            str(sc.get("narration", "")),
            gemini_key,
        )
        if raw_core != core_visual_prompt:
            print(f"[Visuals] Scene {sid:02d} normalized Thai->EN prompt: {core_visual_prompt}")

        if effective_tier == "comfyui_pinokio":
            has_video_wf = bool(
                (comfyui_wf_path and comfyui_wf_path.exists())
                or (comfy_caps.get("motion_models") and comfy_caps.get("has_vhs"))
            )
            wants_video = comfyui_mode == "video" and has_video_wf
            wants_image = not wants_video
        elif effective_tier == "full_ai_cinema":
            wants_video = True
            wants_image = False
        elif effective_tier == "hybrid_ai_video":
            wants_video = idx == 1 or idx == climax_idx or idx == total_scenes or effective_type == "realistic_ai_video"
            wants_image = not wants_video
        elif effective_tier == "smart_ai_images":
            wants_video = False
            wants_image = True
        else:
            wants_video = effective_type == "realistic_ai_video"
            wants_image = effective_type in (
                "mystery_25d",
                "kid_doodle",
                "stick_horror",
                "realistic_ai_video",
                "manga_bw",
                "motion_explainer",
                "comic_meme",
                "history_map",
                "blocky_3d",
                "claymation_3d",
                "pixel_retro",
                "vhs_analog",
            )

        update: dict[str, Any] = {}

        # 1) Check Drop-In clips/scene_XX.mp4 first (never overwrite existing!)
        existing_clip = find_existing_dropin(clips_dir, sid, (".mp4", ".mov", ".webm"))
        if existing_clip is None and wants_video and mode == "auto" and has_api:
            target_clip = clips_dir / f"scene_{sid:02d}.mp4"
            prompt = f"{eff_prefix} {core_visual_prompt}".strip()
            ok = False
            if use_comfyui and comfy_caps.get("online"):
                print(f"[ComfyUI] Scene {sid:02d} English prompt -> {prompt}")
                ok = generate_comfyui_media(
                    prompt,
                    True,
                    aspect,
                    target_clip,
                    comfyui_url,
                    comfy_caps,
                    comfyui_checkpoint,
                    comfyui_wf_path,
                    negative_prompt_override=neg_prompt_vid,
                )
            # Cost-aware order when paid provider is allowed: fal.ai Kling (~$0.056/s) before Veo 2 (~$0.35-0.50/s)
            if not ok and allow_paid_apis and (provider in ("auto", "fal")) and fal_key:
                ok = generate_fal_media(prompt, True, aspect, target_clip, fal_key)
            if not ok and allow_paid_apis and (provider in ("auto", "google")) and gemini_key:
                ok = generate_google_veo_video(prompt, aspect, target_clip, gemini_key)
            if ok:
                existing_clip = target_clip
                print(f"[API] Generated AI video: {target_clip}")

        if existing_clip is not None:
            dest_clip = studio_assets_dir / existing_clip.name
            if existing_clip.resolve() != dest_clip.resolve():
                shutil.copy2(existing_clip, dest_clip)
            rel_src = f"assets/{ep_id}/{existing_clip.name}"
            update["video_src"] = rel_src
            if effective_tier in ("hybrid_ai_video", "full_ai_cinema", "comfyui_pinokio") and not sc.get("scene_type"):
                update["scene_type"] = "realistic_ai_video"
            dur_ms = probe_video_duration_ms(existing_clip)
            if dur_ms:
                update["video_duration_ms"] = dur_ms
            print(f"[Drop-In] Linked video for scene {sid:02d}: {rel_src}")

        # 2) Check Drop-In images/scene_XX.png (never overwrite existing!)
        existing_img = find_existing_dropin(images_dir, sid, (".png", ".jpg", ".jpeg", ".webp"))
        if existing_img is None and wants_image and not existing_clip and mode == "auto" and has_api:
            current_bg = sc.get("background_image") or sc.get("image_src")
            already_present = bool(current_bg and (root_dir / "studio" / "public" / current_bg).exists())
            skip_svg_theme = effective_type == "stick_figure" and effective_tier not in ("smart_ai_images", "comfyui_pinokio")
            if not already_present and not skip_svg_theme:
                target_img = images_dir / f"scene_{sid:02d}.png"
                prompt = f"{eff_prefix} {core_visual_prompt}".strip()
                ok = False
                if use_comfyui and comfy_caps.get("online"):
                    print(f"[ComfyUI] Scene {sid:02d} English prompt -> {prompt}")
                    ok = generate_comfyui_media(
                        prompt,
                        False,
                        aspect,
                        target_img,
                        comfyui_url,
                        comfy_caps,
                        comfyui_checkpoint,
                        comfyui_wf_path,
                        negative_prompt_override=neg_prompt_img,
                    )
                if not ok and allow_paid_apis and (provider in ("auto", "fal")) and fal_key:
                    ok = generate_fal_media(prompt, False, aspect, target_img, fal_key)
                if not ok and allow_paid_apis and (provider in ("auto", "google")) and gemini_key:
                    ok = generate_google_image(prompt, aspect, target_img, gemini_key)
                if ok:
                    existing_img = target_img
                    print(f"[API] Generated AI image: {target_img}")

        if existing_img is not None:
            dest_img = studio_assets_dir / existing_img.name
            if existing_img.resolve() != dest_img.resolve():
                shutil.copy2(existing_img, dest_img)
            rel_img = f"assets/{ep_id}/{existing_img.name}"
            update["image_src"] = rel_img
            update["background_image"] = rel_img
            print(f"[Drop-In] Linked image for scene {sid:02d}: {rel_img}")

        if update:
            scene_updates[sid] = update

    # Apply linked drop-in/generated assets back into episode_th.json and episode_en.json
    if scene_updates:
        for ep_file in existing_eps:
            ep_data = load_json(ep_file)
            for idx, sc in enumerate(ep_data.get("scenes", []), start=1):
                sid = int(sc.get("id", idx))
                if sid in scene_updates:
                    sc.update(scene_updates[sid])
            save_json(ep_file, ep_data)
            print(f"Updated episode manifest: {ep_file}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate or link AI visuals and video clips.")
    parser.add_argument("--dir", required=True, help="Episode output directory (e.g. output/ep_001)")
    parser.add_argument(
        "--mode",
        default="hybrid",
        choices=["hybrid", "auto"],
        help="hybrid = generate visual_prompts.md + sync drop-ins; auto = call .env APIs if configured",
    )
    parser.add_argument(
        "--budget-tier",
        default=None,
        choices=["free_motion", "smart_ai_images", "hybrid_ai_video", "full_ai_cinema", "comfyui_pinokio", "google_flow"],
        help="Optional budget tier controlling image vs video API calls across any theme",
    )
    parser.add_argument("--aspect", default="16x9", choices=["16x9", "9x16"], help="Target aspect for API calls")
    args = parser.parse_args()

    root_dir = Path(__file__).resolve().parent.parent
    process_episode(Path(args.dir).resolve(), root_dir, args.mode, args.aspect, args.budget_tier)


if __name__ == "__main__":
    main()
