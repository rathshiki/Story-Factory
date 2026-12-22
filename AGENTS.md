# AGENTS.md — Production Rules & Learned Fixes

Read this file together with `.agent/skills/story-video-factory/SKILL.md` before creating scripts, assets, or renders.

---

## 1. Script & Humanizer Rules (Thai & English)
- **Write for spoken voiceover, not an essay:** Keep each scene crisp (~10–18 words, ~5–8 seconds, or ~3–5s on 12–15 scene fast-cut stories) using natural conversational rhythm.
- **Thai TTS Pronunciation & Ending Rules:** Write numbers and room numbers in narration as Thai spoken words (e.g., *"สามศูนย์สี่"* instead of *"304"*) so `edge-tts` / Gemini TTS pronounce them cleanly. Use `...` for eerie/dramatic pauses, end every sentence cleanly with `.`, and avoid clipped high-tone particles (*"ครับ"*, *"รับ"*) on serious horror lines.
- **Non-Gore & Folklore Safety:** Never depict blood or graphic gore—convey suspense via shadows, flickering light, silhouettes, and scene cuts (`no blood, no gore`). When a ghost/legend story is based on folklore, frame honestly with *"อ้างอิงจากตำนานที่เล่าขาน…"* and avoid naming real private haunted addresses.
- **Avoid robotic AI clichés:**
  - Thai clichés to avoid: *"ในค่ำคืนอันเงียบสงบ..."*, *"ยังคงเป็นปริศนาที่ไม่มีใครไขได้จนถึงทุกวันนี้..."*, *"ท่ามกลางความมืดมิด..."*, *"คุณเคยสงสัยหรือไม่ว่า..."*.
  - Instead use punchy spoken hooks: *"รู้ไหมว่า..."*, *"แปลกตรงที่..."*, *"แต่พอเปิดดูข้างในเท่านั้นแหละ..."*, *"ลองสังเกตดีๆ นะครับ..."*.
- **Fact-Check Integrity:** Never present urban legends, disputed myths, or unverified theories as confirmed historical/scientific fact. When a researched topic is `mixed_unproven` or `urban_legend_false`, explicitly frame it honestly (e.g., *"ตามคำเล่าลือ..."* / *"แต่หลักฐานจริงชี้ว่า..."*).
- **A/B Testing Metadata:** Always prepare 3 distinct `ab_titles` (Curiosity / Number-Fact / Story Twist) and optional `cover_b` for YouTube Test & Compare.

---

## 2. Visual Prompt Continuity & Safe Zones
- **Consistent Prompt Format:** Keep `visual_prompt` clean in its 3-block format (`[VIDEO STYLE]` / `[SCENE X/Y]` / `[CONSISTENCY]`) via `web-ui/promptFormatter.js`, and strip meta-headers via `extract_core_scene_prompt()` + `ensure_english_generation_prompt()` before sending to stateless APIs (ComfyUI / FLUX / Imagen / Kling) so CLIP encoders receive pure English with zero Thai tokens.
- **Zero Embedded Text:** Instruct image/video generators `"no embedded text, no subtitles, no watermarks"` so Remotion's Word-Pop `SubtitleBar` stays readable and clean.
- **Negative Prompts & Master Ref Sheets:** `scripts/01b_generate_visuals.py` merges `theme_cfg.negative_prompt` + scene-level `negative_prompt` (plus anti-morph tokens for video) into ComfyUI `CLIPTextEncode`, and `visual_prompts.md` includes a Master Character Reference Sheet (`Prompt 3`) + `Ref 1 / Ref 2 / Ref 3` attachment table per scene.
- **No Unwanted Cover Leakage:** Only attach `cover.background_image = 'assets/ep_001/bg_lighthouse.png'` for `mystery_25d` and `realistic_ai_video`, never onto unrelated light/diagram themes.

---

## 3. Audio & Loudness Rules
- **TTS Resilience (`scripts/02_generate_audio.py`):**
  - Default `edge-tts` (`0 THB`) retries transient `1006 ConnectionClosedBeforeAudio` disconnects automatically and falls back to `+0Hz` pitch when a neural voice rejects custom pitch shifts (e.g., `th-TH-PremwadeeNeural`).
  - Optional `TTS_PROVIDER=gemini` (`GEMINI_TTS_MODEL=gemini-3.8-flash-tts`, with automatic fallback to `gemini-3.8-flash-lite-tts` / `gemini-2.5-flash-preview-tts` and `edge-tts`) handles `audio/wav` or raw 24kHz `audio/L16` PCM before MP3 export.
  - Apply a `120ms` fade-out at the end of every scene's voice segment (avoid abrupt/high-pitch cutoff) and keep `1000ms` (1s) trailing silence after the final scene.
- **Video/Still Timing (`studio/`):** Use smooth `105% -> 115%` slow zoom on still scenes (`StickHorrorScene.tsx`) and clamp slowed `<OffthreadVideo>` playback rates to `>= 0.8x` (`RealisticVideoScene.tsx`) before looping.
- **YouTube Broadcast Loudness (`scripts/03_mix_audio.py`):**
  - Mix voiceover + sidechain-ducked BGM + SFX, then normalize final `master_audio_<lang>.wav` with FFmpeg `loudnorm=I=-14:TP=-1.0:LRA=11` so every episode hits consistent YouTube loudness without clipping.

---

## 4. Storage, Cross-OS Sync & Launcher Rules
- **Code on GitHub (`Story-Factory.git`), Media on Google Drive (`K:\My Drive\Story-video-factory`):**
  - Never sync `node_modules/`, `studio/build/`, `web-ui/dist/`, `.venv/`, or `.env` to GitHub or Google Drive.
  - Never run `npm install` or `remotion render` directly inside `K:\My Drive\...` or macOS `CloudStorage/GoogleDrive-*` (virtual cloud mounts fail with `TAR_ENTRY_ERROR` / file locks). Both `start_dashboard.bat` and `start_dashboard.command` enforce this guard.
- **Windows vs macOS Python Resolution:** `web-ui/server.js` uses `resolvePythonCmd()` (`.venv` -> `python` on Windows / `python3` on macOS). Never hardcode `'python'` for macOS compatibility.
