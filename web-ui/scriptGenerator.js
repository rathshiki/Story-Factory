import fs from 'node:fs/promises';
import path from 'node:path';

import {applyThemePromptsToScript} from './promptFormatter.js';

export function maskSecret(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

export async function loadEnvConfig(rootDir) {
  const envMap = {};
  const envPath = path.join(rootDir, '.env');
  try {
    const raw = await fs.readFile(envPath, 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const idx = trimmed.indexOf('=');
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
      envMap[k] = v;
    }
  } catch {
    // .env is optional
  }

  return {
    geminiApiKey: envMap.GEMINI_API_KEY ?? process.env.GEMINI_API_KEY ?? '',
    geminiModel: envMap.GEMINI_MODEL || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    falKey: envMap.FAL_KEY ?? process.env.FAL_KEY ?? '',
    aiVisualProvider: envMap.AI_VISUAL_PROVIDER || process.env.AI_VISUAL_PROVIDER || 'auto',
    comfyuiUrl: envMap.COMFYUI_URL || process.env.COMFYUI_URL || 'http://127.0.0.1:8188',
    comfyuiMode: envMap.COMFYUI_MODE || process.env.COMFYUI_MODE || 'video',
    comfyuiCheckpoint: envMap.COMFYUI_CHECKPOINT ?? process.env.COMFYUI_CHECKPOINT ?? '',
    comfyuiWorkflowPath: envMap.COMFYUI_WORKFLOW_PATH ?? process.env.COMFYUI_WORKFLOW_PATH ?? '',
    autoSyncGdrive: (envMap.AUTO_SYNC_GDRIVE ?? process.env.AUTO_SYNC_GDRIVE ?? 'true') !== 'false',
  };
}

export async function saveEnvConfig(rootDir, updates) {
  const envPath = path.join(rootDir, '.env');
  let lines = [];
  try {
    const existing = await fs.readFile(envPath, 'utf-8');
    lines = existing.split(/\r?\n/);
  } catch {
    lines = [
      '# Story Video Factory API Keys',
      '',
    ];
  }

  const keysToSet = {};
  if (updates.geminiApiKey !== undefined) keysToSet.GEMINI_API_KEY = String(updates.geminiApiKey).trim();
  if (updates.geminiModel !== undefined) keysToSet.GEMINI_MODEL = String(updates.geminiModel).trim();
  if (updates.falKey !== undefined) keysToSet.FAL_KEY = String(updates.falKey).trim();
  if (updates.aiVisualProvider !== undefined) keysToSet.AI_VISUAL_PROVIDER = String(updates.aiVisualProvider).trim();
  if (updates.comfyuiUrl !== undefined) keysToSet.COMFYUI_URL = String(updates.comfyuiUrl).trim();
  if (updates.comfyuiMode !== undefined) keysToSet.COMFYUI_MODE = String(updates.comfyuiMode).trim();
  if (updates.comfyuiCheckpoint !== undefined) keysToSet.COMFYUI_CHECKPOINT = String(updates.comfyuiCheckpoint).trim();
  if (updates.comfyuiWorkflowPath !== undefined) keysToSet.COMFYUI_WORKFLOW_PATH = String(updates.comfyuiWorkflowPath).trim();
  if (updates.autoSyncGdrive !== undefined) keysToSet.AUTO_SYNC_GDRIVE = updates.autoSyncGdrive ? 'true' : 'false';

  const seen = new Set();
  const nextLines = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) return line;
    const key = trimmed.slice(0, trimmed.indexOf('=')).trim();
    if (key in keysToSet) {
      seen.add(key);
      return `${key}=${keysToSet[key]}`;
    }
    return line;
  });

  for (const [key, val] of Object.entries(keysToSet)) {
    if (!seen.has(key)) {
      nextLines.push(`${key}=${val}`);
    }
    process.env[key] = val;
  }

  await fs.writeFile(envPath, `${nextLines.join('\n').replace(/\n+$/, '')}\n`, 'utf-8');
  return loadEnvConfig(rootDir);
}

export function buildScriptPrompt({topic, themeId = 'mystery_25d', sceneCount = 7, themeCfg = null}) {
  const themeName = themeCfg?.name || themeId;
  const styleDesc = themeCfg?.detailed_style_prompt || themeCfg?.description || themeId;
  return `You are a professional bilingual (Thai & English) documentary & storytelling scriptwriter for a ${themeName} (${themeId}) video channel.

Topic: "${topic}"
Target Visual Theme: "${themeName}" (${themeId})
Target Visual Style Rules: ${styleDesc}
Number of Scenes: ${sceneCount} (total spoken duration ~45-60 seconds, ~12-18 Thai/English words per scene)

Story Structure Requirements:
- Scene 1: Strong 3-second opening hook that grabs attention immediately.
- Scenes 2-${Math.max(3, sceneCount - 2)}: Escalating clues, facts, or tension.
- Scene ${Math.max(4, sceneCount - 1)}: Surprising twist or contradiction.
- Scene ${sceneCount}: Lingering cliffhanger question that makes viewers want to comment.
- Visual Continuity: Keep recurring characters, outfits, props, and environment details consistent across all scenes' "visual_prompt" fields so they look like one continuous video.

Return ONLY valid JSON matching this exact structure (no extra commentary):
{
  "th": {
    "title": "Thai episode title",
    "cover": {
      "title": "Short punchy Thai thumbnail headline (4-8 words)",
      "subtitle": "Short intriguing Thai subtitle",
      "topic_badge": "SHORT THAI BADGE"
    },
    "scenes": [
      {
        "id": 1,
        "narration": "Gripping Thai voiceover for scene 1",
        "visual_prompt": "Detailed English visual prompt suitable for ${themeId}",
        "character_pose": "explain",
        "prop_icon": "question",
        "camera_movement": "zoom_slow_in",
        "sfx_cue": "impact_sub",
        "on_screen_keyword": "คำสำคัญ 2-4 คำ"
      }
    ]
  },
  "en": {
    "title": "English episode title",
    "cover": {
      "title": "SHORT PUNCHY THUMBNAIL TITLE",
      "subtitle": "Short intriguing English subtitle",
      "topic_badge": "ARCHIVE FILE"
    },
    "scenes": [
      {
        "id": 1,
        "narration": "Gripping English voiceover for scene 1",
        "visual_prompt": "Detailed English visual prompt suitable for ${themeId}",
        "character_pose": "explain",
        "prop_icon": "question",
        "camera_movement": "zoom_slow_in",
        "sfx_cue": "impact_sub",
        "on_screen_keyword": "2-4 WORD KEYWORD"
      }
    ]
  }
}

Allowed enum values:
- character_pose: "idle" | "explain" | "think" | "shocked" | "happy" | "run"
- prop_icon: "lightbulb" | "money" | "question" | "chart"
- camera_movement: "zoom_slow_in" | "pan_right_tilt" | "zoom_out_reveal"
- sfx_cue: "impact_sub" | "pin_drop" | "paper_rustle" | "camera_flash" | "clock_tick" | "whoosh_dark"`;
}

function stripCodeFences(raw) {
  const trimmed = String(raw || '').trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) return fenceMatch[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

const VALID_POSES = new Set(['idle', 'explain', 'think', 'shocked', 'happy', 'run']);
const VALID_PROPS = new Set(['lightbulb', 'money', 'question', 'chart']);
const VALID_CAMS = new Set(['zoom_slow_in', 'pan_right_tilt', 'zoom_out_reveal']);
const VALID_SFX = new Set(['impact_sub', 'pin_drop', 'paper_rustle', 'camera_flash', 'clock_tick', 'whoosh_dark']);

function normalizeEpisodeLang(rawEp, {episodeId, themeId, lang, fallbackTitle}) {
  const defaultBgs = [
    'assets/ep_001/bg_lighthouse.png',
    'assets/ep_001/bg_kitchen.png',
    'assets/ep_001/bg_logbook.png',
    'assets/ep_001/bg_cliff.png',
  ];
  const defaultEvs = [
    'assets/ep_001/ev_1_ship.png',
    'assets/ep_001/ev_2_clock.png',
    'assets/ep_001/ev_3_coat.png',
    'assets/ep_001/ev_4_logbook.png',
    'assets/ep_001/ev_5_sky.png',
    'assets/ep_001/ev_6_gate.png',
    'assets/ep_001/ev_7_beacon.png',
  ];

  const scenesIn = Array.isArray(rawEp?.scenes) ? rawEp.scenes : [];
  if (scenesIn.length === 0) {
    throw new Error(`Missing "scenes" array in ${lang.toUpperCase()} script JSON.`);
  }

  const normalizedScenes = scenesIn.map((sc, idx) => {
    const id = Number(sc.id) || idx + 1;
    const pose = VALID_POSES.has(sc.character_pose) ? sc.character_pose : 'explain';
    const prop = VALID_PROPS.has(sc.prop_icon) ? sc.prop_icon : 'question';
    const cam = VALID_CAMS.has(sc.camera_movement) ? sc.camera_movement : 'zoom_slow_in';
    const sfx = VALID_SFX.has(sc.sfx_cue) ? sc.sfx_cue : 'pin_drop';
    const bg = sc.background_image || (themeId === 'mystery_25d' ? defaultBgs[idx % defaultBgs.length] : undefined);
    const cutouts =
      Array.isArray(sc.evidence_cutouts) && sc.evidence_cutouts.length > 0
        ? sc.evidence_cutouts
        : themeId === 'mystery_25d'
          ? [
              {
                image_id: `ev_${id}`,
                image_src: defaultEvs[idx % defaultEvs.length],
                caption: sc.on_screen_keyword || `EXHIBIT #${id}`,
              },
            ]
          : undefined;

    return {
      id,
      narration: String(sc.narration || '').trim(),
      visual_prompt: String(sc.visual_prompt || '').trim(),
      ...(sc.scene_type ? {scene_type: sc.scene_type} : {}),
      character_pose: pose,
      prop_icon: prop,
      camera_movement: cam,
      sfx_cue: sfx,
      on_screen_keyword: String(sc.on_screen_keyword || '').trim(),
      ...(bg ? {background_image: bg} : {}),
      ...(sc.image_src ? {image_src: sc.image_src} : {}),
      ...(sc.video_src ? {video_src: sc.video_src} : {}),
      ...(cutouts ? {evidence_cutouts: cutouts} : {}),
    };
  });

  const title = rawEp?.title || rawEp?.cover?.title || fallbackTitle || episodeId;
  return {
    episode_id: episodeId,
    theme_id: rawEp?.theme_id || themeId,
    title,
    bgm: rawEp?.bgm || (themeId === 'realistic_ai_video' || themeId === 'manga_bw' ? 'dramatic_climax' : 'investigation_loop'),
    cover: {
      title: rawEp?.cover?.title || title,
      subtitle: rawEp?.cover?.subtitle || '',
      topic_badge: rawEp?.cover?.topic_badge || themeId.toUpperCase(),
      background_image: rawEp?.cover?.background_image || 'assets/ep_001/bg_lighthouse.png',
    },
    scenes: normalizedScenes,
  };
}

export function normalizeImportedPayload(rawInput, {episodeId, themeId = 'mystery_25d', fallbackTitle = 'Imported Story', themesList = []}) {
  let parsed;
  if (typeof rawInput === 'string') {
    const cleaned = stripCodeFences(rawInput);
    try {
      parsed = JSON.parse(cleaned);
    } catch (err) {
      throw new Error(`Invalid JSON format: ${err.message}`);
    }
  } else if (rawInput && typeof rawInput === 'object') {
    parsed = rawInput;
  } else {
    throw new Error('Empty JSON input.');
  }

  let rawTh = parsed.th;
  let rawEn = parsed.en;

  // Also support flat { title_th, cover_th, scenes_th, ... } or single-language { cover, scenes }
  if (!rawTh && Array.isArray(parsed.scenes_th)) {
    rawTh = {title: parsed.title_th, cover: parsed.cover_th, scenes: parsed.scenes_th};
  }
  if (!rawEn && Array.isArray(parsed.scenes_en)) {
    rawEn = {title: parsed.title_en, cover: parsed.cover_en, scenes: parsed.scenes_en};
  }
  if (!rawTh && !rawEn && Array.isArray(parsed.scenes)) {
    rawTh = parsed;
    rawEn = parsed;
  }

  if (!rawTh && !rawEn) {
    throw new Error('JSON must contain "th" / "en" objects or a "scenes" array.');
  }

  const th = applyThemePromptsToScript(
    normalizeEpisodeLang(rawTh || rawEn, {episodeId, themeId, lang: 'th', fallbackTitle}),
    themesList,
    themeId,
  );
  const en = applyThemePromptsToScript(
    normalizeEpisodeLang(rawEn || rawTh, {episodeId, themeId, lang: 'en', fallbackTitle}),
    themesList,
    themeId,
  );
  return {th, en};
}

export async function generateScriptWithGemini({topic, themeId, sceneCount, apiKey, model, episodeId, themesList = []}) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in .env.');
  }

  const themeCfg = themesList.find((t) => t.theme_id === themeId) || null;
  const prompt = buildScriptPrompt({topic, themeId, sceneCount, themeCfg});
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const resp = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      contents: [{parts: [{text: prompt}]}],
      generationConfig: {
        temperature: 0.8,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Gemini API error (${resp.status}): ${errText}`);
  }

  const data = await resp.json();
  const textOut = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textOut) {
    throw new Error('Gemini API returned an empty response.');
  }

  return normalizeImportedPayload(textOut, {episodeId, themeId, fallbackTitle: topic, themesList});
}
