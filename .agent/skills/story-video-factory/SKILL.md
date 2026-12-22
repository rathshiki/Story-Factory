---
name: story-video-factory
description: Automated Multi-Theme & AI Video storytelling production pipeline (2.5D Dark Mystery, Kid Doodle, Stick Figure, and Realistic AI Cinema). Use when the user asks to set up the video factory, pick a visual theme, find topics, write bilingual scripts (TH/EN), generate voiceovers with SRT subtitles, mix BGM/SFX, generate or drop in AI images/video clips, render 16:9 and 9:16 Remotion videos, or generate vertical/horizontal covers.
---

# Story Video Factory (Multi-Theme & AI Video Edition)

You are an automated end-to-end video production engineer. Read `AGENTS.md` at the project root for production rules & learned fixes, then follow these phases strictly.

---

## Available Visual Themes (`brand-kit/themes/`)

Read `brand-kit/brand_kit.json` and the selected theme JSON in `brand-kit/themes/` before writing scripts:

1. **`mystery_25d` (`brand-kit/themes/mystery_25d.json`)**
   - **Style:** 2.5D Dark Mystery Investigator Board & Layered Parallax (`#0A0D14`, `#C8BFA7`, `#C92A2A`, `#D49E35`).
   - **Visuals:** Vintage polaroid cutouts with red push-pins, animated SVG red strings, drifting fog, and CSS 3D camera pan/zoom (`EvidenceBoardScene.tsx`).
2. **`kid_doodle` (`brand-kit/themes/kid_doodle.json`)**
   - **Style:** Elementary-school messy/charming doodle on ruled notebook paper (`#FBF8EE`, `#B8D0E8` lines, `#E57373` margin, `#FFE066` marker highlight).
   - **Visuals:** SVG Line Boil / Wiggle stepped every 4 frames (~7.5 fps hand-drawn look), marker-highlighted keywords, supports custom doodle images or procedural kid doodles (`KidDoodleScene.tsx`).
3. **`stick_figure` (`brand-kit/themes/stick_figure.json`)**
   - **Style:** Clean minimalist Stick Figure explainer (`#FAF7F0` cream background, crisp `#141414` black ink, `#E63946` & `#2563EB` accents).
   - **Visuals:** Modular SVG Stickman with 6 spring-animated poses (`idle`, `explain`, `think`, `shocked`, `happy`, `run`) and props (`lightbulb`, `money`, `question`, `chart`) controlled per scene via `character_pose` and `prop_icon` (`StickFigureScene.tsx`).
4. **`realistic_ai_video` (`brand-kit/themes/realistic_ai_video.json`)**
   - **Style:** Full-screen cinematic AI live-action / documentary footage (`<OffthreadVideo>`), subtle film grading, crossfades, auto playbackRate/loop matching narration duration, and Ken Burns image fallback when `.mp4` is missing (`RealisticVideoScene.tsx`).
5. **`manga_bw` (`brand-kit/themes/manga_bw.json`)**
   - **Style:** High-contrast Japanese monochrome manga panels (`#F7F6F2` paper, `#0D0D0D` ink, `#DC2626` crimson accent) with halftone screentone dots, radiating speed lines, skewed speech/SFX callouts, and monochrome ink image filtering (`MangaBWScene.tsx`).
6. **`motion_explainer` (`brand-kit/themes/motion_explainer.json`)**
   - **Style:** Fast-paced animated vector infographic (`#12161E` slate, `#FACC15` yellow, `#F97316` orange, `#22C55E` green, `#EF4444` red) with top progress bar, A/B comparison cards (`diagram_type`: `comparison` | `flow` | `spotlight`, `diagram_items`), animated marching dashed borders, and flowing signal dots (`MotionExplainerScene.tsx`).
7. **`comic_meme` (`brand-kit/themes/comic_meme.json`)**
   - **Style:** Expressive 2D cartoon meme sketch with big-eyed reactions, jump-cut punch-ins, squash-and-stretch bounce, chaotic pastel-red mood shifts, and white-outlined pop captions (`ComicMemeScene.tsx`).
8. **`history_map` (`brand-kit/themes/history_map.json`)**
   - **Style:** Vintage parchment & muted-blue historical cartography (`#DFD3B6`, `#9BB3BF`, `#F4EFE2`, `#C93B2B`) with year/month HUD card (`map_year`, `map_month`, `map_badge`), top-right mini-map inset, animated troop movement arrows (`map_mode`: `siege` | `route` | `comparison` | `cta`), and city pins (`HistoryMapScene.tsx`).
9. **`stick_horror` (`brand-kit/themes/stick_horror.json`)**
   - **Style:** Dark eerie gritty cartoon stick-figure ghost storytelling (`#0B1418` teal darkness, `#B91C1C` deep red, `#D9F99D` sickly glow) with round white head + black dot eyes, non-gore shadow suspense, 3 selectable `style_presets` (`modern_haunting`, `thai_mural`, `warm_memory`), scene `negative_prompt` support, and `105% -> 115%` eerie zoom (`StickHorrorScene.tsx`).

### Mixing Realistic AI Video Into Any Theme
You can set an episode-wide `theme_id` (e.g., `"mystery_25d"`) and override individual scenes using `"scene_type": "realistic_ai_video"` with `"video_src": "assets/<ep_id>/scene_XX.mp4"` (or drop `scene_XX.mp4` into `output/<ep_id>/clips/`). Remotion's `StoryVideo` router switches scene components per sequence automatically.

---

## Phase 1: Topic & Theme Selection
- Confirm the target `theme_id` (`mystery_25d`, `kid_doodle`, `stick_figure`, `stick_horror`, `realistic_ai_video`, `manga_bw`, `motion_explainer`, `comic_meme`, or `history_map`) and whether any scenes should mix `scene_type: "realistic_ai_video"`.
- If the user did not provide a topic, search the web for **5 intriguing topics** tailored to the chosen theme, present each with a catchy Hook (TH & EN), and ask the user to pick one.

---

## Phase 2: Bilingual Script & Storyboard
- Create `output/<ep_id>/episode_th.json` and `output/<ep_id>/episode_en.json`.
- Include `"theme_id": "<selected_theme>"` at the top level.
- Each scene must include:
  - `id`: integer
  - `narration`: gripping voiceover matching the theme tone
  - `visual_prompt`: descriptive prompt for AI image/video generation or illustration
  - `scene_type` (optional): override theme for this specific scene (e.g. `"realistic_ai_video"`)
  - `character_pose` (for `stick_figure`): `idle` | `explain` | `think` | `shocked` | `happy` | `run`
  - `prop_icon` (optional, for `stick_figure`): `lightbulb` | `money` | `question` | `chart`
  - `evidence_cutouts` (for `mystery_25d`): array of 1–2 cutouts with `image_id`, `image_src`, and `caption`
  - `camera_movement`: `zoom_slow_in`, `pan_right_tilt`, or `zoom_out_reveal`
  - `sfx_cue`: valid key from `brand-kit/brand_kit.json`
  - `on_screen_keyword`: short 2–4 word highlight
- Include a `cover` object with `title`, `subtitle`, and `topic_badge`.

---

## Phase 2.5: Visual & AI Video Assets (`scripts/01b_generate_visuals.py`)
Run the visual manager with a **Budget Tier** (`--budget-tier`) matching the user's budget across any of the 7 themes:
- **`free_motion` (~0–0.20 THB/clip):** Uses built-in SVG motion graphics, Word-Pop subtitles, micro-beats, and local drop-in files (`clips/scene_XX.mp4`, `images/scene_XX.png`) without calling paid image/video APIs.
- **`smart_ai_images` (~1–10 THB/clip):** Generates styled AI still images for each scene via FLUX/Imagen (`prompt_prefix` from theme) + Remotion motion overlays.
- **`hybrid_ai_video` (~18–25 THB/clip):** Generates live AI video `.mp4` ONLY for Scene 1 (Hook) and Climax (`scene_type: realistic_ai_video`) and uses still images/SVG motion for the remaining scenes.
- **`full_ai_cinema` (~67–500+ THB/clip):** Generates live AI video `.mp4` for every scene.

CLI usage:
- **Hybrid / Drop-in (`free_motion`):**
  `python scripts/01b_generate_visuals.py --dir output/<ep_id> --budget-tier free_motion`
- **API Auto with Budget Tier (uses `.env` keys `FAL_KEY` / `GEMINI_API_KEY`):**
  `python scripts/01b_generate_visuals.py --dir output/<ep_id> --budget-tier hybrid_ai_video --aspect 16x9`

---

## Phase 3: Voiceover, Subtitles & Audio Mixing (TH + EN)
For each requested language (`th`, `en`):
1. Run: `python scripts/02_generate_audio.py --episode output/<ep_id>/episode_<lang>.json --lang <lang>`
2. Run: `python scripts/03_mix_audio.py --dir output/<ep_id> --lang <lang>`
3. Verify `subtitles_<lang>.srt`, `props_<lang>.json`, and `master_audio_<lang>.wav` exist.

---

## Phase 4: Render Videos & Covers via Remotion
Inside `studio/`, render all requested formats:
- **Landscape Video (16:9):**
  `npx remotion render StoryVideo-16x9 ../output/<ep_id>/video_<lang>_16x9.mp4 --props=../output/<ep_id>/props_<lang>.json`
- **Vertical Video (9:16):**
  `npx remotion render StoryVideo-9x16 ../output/<ep_id>/video_<lang>_9x16.mp4 --props=../output/<ep_id>/props_<lang>.json`
- **Landscape Cover (16:9):**
  `npx remotion still Cover-16x9 ../output/<ep_id>/cover_<lang>_16x9.png --props=../output/<ep_id>/props_<lang>.json`
- **Vertical Cover (9:16):**
  `npx remotion still Cover-9x16 ../output/<ep_id>/cover_<lang>_9x16.png --props=../output/<ep_id>/props_<lang>.json`

---

## Phase 5: Delivery & Publish Pack
- Create `output/<ep_id>/publish_pack.md` with 3 clickable titles, descriptions, and hashtags in both Thai and English.
- Present a clean summary table of all generated MP4 videos, SRT subtitle files, and PNG covers.
