import fs from 'node:fs/promises';
import path from 'node:path';

import {applyThemePromptsToScript} from './promptFormatter.js';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

const DEPRECATED_GEMINI_MODEL_MAP = {
  'gemini-2.5-flash': 'gemini-3.5-flash-lite',
  'gemini-2.5-pro': 'gemini-3.1-pro-preview',
  'gemini-2.0-flash': 'gemini-3.5-flash-lite',
  'gemini-2.0-flash-exp': 'gemini-3.5-flash-lite',
};

export function resolveGeminiModel(rawModel) {
  const m = String(rawModel || '').trim();
  if (!m) return DEFAULT_GEMINI_MODEL;
  return DEPRECATED_GEMINI_MODEL_MAP[m] || m;
}

async function callGeminiGenerateContent({apiKey, model, payload}) {
  const primary = resolveGeminiModel(model);
  const candidates = [primary, ...FALLBACK_GEMINI_MODELS.filter((m) => m !== primary)];

  let lastResp = null;
  for (let i = 0; i < candidates.length; i += 1) {
    const activeModel = candidates[i];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      return {ok: true, status: resp.status, data: await resp.json(), model: activeModel};
    }
    lastResp = resp;
    // Automatically try fallback models if primary is retired (404), overloaded (503), or rate-limited (429)
    if ((resp.status === 404 || resp.status === 503 || resp.status === 429) && i < candidates.length - 1) {
      continue;
    }
    break;
  }

  const errText = lastResp ? await lastResp.text() : 'Unknown Gemini API error';
  return {ok: false, status: lastResp?.status || 500, errText};
}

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
    geminiModel: resolveGeminiModel(envMap.GEMINI_MODEL || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL),
    falKey: envMap.FAL_KEY ?? process.env.FAL_KEY ?? '',
    aiVisualProvider: envMap.AI_VISUAL_PROVIDER || process.env.AI_VISUAL_PROVIDER || 'auto',
    comfyuiUrl: envMap.COMFYUI_URL || process.env.COMFYUI_URL || 'http://127.0.0.1:8188',
    comfyuiMode: envMap.COMFYUI_MODE || process.env.COMFYUI_MODE || 'video',
    comfyuiCheckpoint: envMap.COMFYUI_CHECKPOINT ?? process.env.COMFYUI_CHECKPOINT ?? '',
    comfyuiWorkflowPath: envMap.COMFYUI_WORKFLOW_PATH ?? process.env.COMFYUI_WORKFLOW_PATH ?? '',
    autoSyncGdrive: (envMap.AUTO_SYNC_GDRIVE ?? process.env.AUTO_SYNC_GDRIVE ?? 'true') !== 'false',
    ttsProvider: envMap.TTS_PROVIDER || process.env.TTS_PROVIDER || 'edge',
    geminiTtsModel: envMap.GEMINI_TTS_MODEL || process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts',
    geminiTtsVoice: envMap.GEMINI_TTS_VOICE || process.env.GEMINI_TTS_VOICE || 'Charon',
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
  if (updates.ttsProvider !== undefined) keysToSet.TTS_PROVIDER = String(updates.ttsProvider).trim();
  if (updates.geminiTtsModel !== undefined) keysToSet.GEMINI_TTS_MODEL = String(updates.geminiTtsModel).trim();
  if (updates.geminiTtsVoice !== undefined) keysToSet.GEMINI_TTS_VOICE = String(updates.geminiTtsVoice).trim();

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

export function buildScriptPrompt({
  topic,
  themeId = 'mystery_25d',
  sceneCount = 7,
  themeCfg = null,
  factCheckContext = '',
}) {
  const themeName = themeCfg?.name || themeId;
  const styleDesc = themeCfg?.detailed_style_prompt || themeCfg?.description || themeId;
  const factBlock = factCheckContext
    ? `\nFact-Check & Credibility Research Notes (MUST RESPECT — highlight verified facts accurately and explicitly clarify myths/uncertainties instead of repeating false claims as fact):\n${factCheckContext}\n`
    : '';
  return `You are a professional bilingual (Thai & English) documentary & storytelling scriptwriter for a ${themeName} (${themeId}) video channel.

Topic: "${topic}"
Target Visual Theme: "${themeName}" (${themeId})
Target Visual Style Rules: ${styleDesc}
Number of Scenes: ${sceneCount} (total spoken duration ~45-60 seconds, ~12-18 Thai/English words per scene)
${factBlock}
Story Structure & Humanizer Rules:
- Scene 1: Strong 3-second spoken opening hook that grabs attention immediately.
- Scenes 2-${Math.max(3, sceneCount - 2)}: Escalating clues, facts, or tension.
- Scene ${Math.max(4, sceneCount - 1)}: Surprising twist or contradiction.
- Scene ${sceneCount}: Lingering cliffhanger question that makes viewers want to comment.
- Humanizer Narration Tone (VERY IMPORTANT): Write like a real charismatic Thai/English YouTube storyteller speaking out loud—short, natural conversational clauses, zero robotic AI clichés ("ในค่ำคืนอันเงียบสงบ", "ยังคงเป็นปริศนาจนถึงทุกวันนี้", "ท่ามกลางความมืดมิด").
- Thai TTS Pronunciation & Pacing Rules: Write numbers/room numbers in narration as Thai spoken words (e.g. "สามศูนย์สี่" instead of "304") so TTS reads them naturally; use "..." where a beat/pause is needed; end sentences cleanly with "." and avoid clipped high-tone endings ("ครับ"/"รับ") on eerie/suspenseful lines.
- Visual Safety & Horror Storytelling Rules: Zero blood or gore—convey suspense via shadows, flickering light, silhouettes, and framing cuts. When inspired by folk legends/ghost stories, include framing like "อ้างอิงจากตำนานที่เล่าขาน…" and avoid naming real private haunted addresses.
- Also provide 3 clickable A/B test titles ("ab_titles"), an alternative B-variant cover ("cover_b"), and a reusable "character_sheet_prompt" (English reference sheet description for the main character on a non-flat moody backdrop).
- Visual Continuity & Negative Prompt: Keep recurring character appearance, outfits, props, and environment consistent across all scenes' "visual_prompt" fields (pure English visual description). When a scene depicts a headless figure, back view, or specific exclusion, fill optional "negative_prompt" (e.g. "face, reflection, turning head" or "head, face, hat").${themeId === 'stick_horror' ? '\n- For stick_horror flashbacks, you may set "style_preset" per scene to "modern_haunting" (default), "thai_mural" (ancient Thai temple mural sepia/ochre), or "warm_memory" (warm golden flashback).' : ''}

Return ONLY valid JSON matching this exact structure (no extra commentary):
{
  "th": {
    "title": "Thai episode title",
    "character_sheet_prompt": "English Character Reference Sheet prompt (round white head / consistent design on textured moody backdrop, no flat grey background, front/side/back views + 4 expressions, vertical 9:16)",
    "ab_titles": [
      "Title Option A (Main)",
      "Title Option B (Curiosity / Number)",
      "Title Option C (Plot Twist)"
    ],
    "post_caption": "Ready-to-post Thai social caption (2 short gripping lines + comment-driving CTA question)",
    "post_hashtags": "#เรื่องลึกลับ #เล่าเรื่อง #Shorts #TikTok",
    "cover": {
      "title": "Short punchy Thai thumbnail headline (4-8 words)",
      "subtitle": "Short intriguing Thai subtitle",
      "topic_badge": "SHORT THAI BADGE"
    },
    "cover_b": {
      "title": "Alternative A/B Test Thai headline (curiosity angle)",
      "subtitle": "Alternative punchy subtitle"
    },
    "scenes": [
      {
        "id": 1,
        "narration": "Gripping Thai voiceover for scene 1",
        "visual_prompt": "Detailed English visual prompt suitable for ${themeId}",
        "negative_prompt": "Optional things to exclude in this shot, e.g. blood, gore, face, turning head",${themeId === 'stick_horror' ? '\n        "style_preset": "modern_haunting",' : ''}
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
    "ab_titles": [
      "Title Option A (Main)",
      "Title Option B (Curiosity / Number)",
      "Title Option C (Plot Twist)"
    ],
    "post_caption": "Ready-to-post English social caption (2 short gripping lines + comment-driving CTA question)",
    "post_hashtags": "#mystery #storytelling #Shorts #TikTok",
    "cover": {
      "title": "SHORT PUNCHY THUMBNAIL TITLE",
      "subtitle": "Short intriguing English subtitle",
      "topic_badge": "ARCHIVE FILE"
    },
    "cover_b": {
      "title": "ALTERNATIVE A/B TEST HEADLINE",
      "subtitle": "Alternative curiosity subtitle"
    },
    "scenes": [
      {
        "id": 1,
        "narration": "Gripping English voiceover for scene 1",
        "visual_prompt": "Detailed English visual prompt suitable for ${themeId}",
        "negative_prompt": "Optional exclusion tags, e.g. blood, gore, face, turning head",${themeId === 'stick_horror' ? '\n        "style_preset": "modern_haunting",' : ''}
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

    const effSceneTheme = sc.scene_type || rawEp?.theme_id || themeId;
    return {
      id,
      narration: String(sc.narration || '').trim(),
      visual_prompt: String(sc.visual_prompt || '').trim(),
      ...(sc.negative_prompt ? {negative_prompt: String(sc.negative_prompt).trim()} : {}),
      ...(effSceneTheme === 'stick_horror' && sc.style_preset
        ? {style_preset: String(sc.style_preset).trim()}
        : {}),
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
    ...(rawEp?.character_sheet_prompt ? {character_sheet_prompt: String(rawEp.character_sheet_prompt).trim()} : {}),
    ...(Array.isArray(rawEp?.ab_titles) && rawEp.ab_titles.length > 0 ? {ab_titles: rawEp.ab_titles} : {}),
    ...(rawEp?.post_title ? {post_title: String(rawEp.post_title).trim()} : {}),
    ...(rawEp?.post_caption ? {post_caption: String(rawEp.post_caption).trim()} : {}),
    ...(rawEp?.youtube_description ? {youtube_description: String(rawEp.youtube_description).trim()} : {}),
    ...(rawEp?.post_hashtags ? {post_hashtags: String(rawEp.post_hashtags).trim()} : {}),
    ...(rawEp?.text_style && typeof rawEp.text_style === 'object' ? {text_style: rawEp.text_style} : {}),
    ...(rawEp?.cover_b && typeof rawEp.cover_b === 'object' ? {cover_b: rawEp.cover_b} : {}),
    bgm:
      rawEp?.bgm ||
      (themeId === 'stick_horror'
        ? 'creepy_ambient'
        : themeId === 'realistic_ai_video' || themeId === 'manga_bw'
          ? 'dramatic_climax'
          : 'investigation_loop'),
    cover: {
      title: rawEp?.cover?.title || title,
      subtitle: rawEp?.cover?.subtitle || '',
      topic_badge: rawEp?.cover?.topic_badge || themeId.toUpperCase(),
      ...(themeId === 'mystery_25d' || themeId === 'realistic_ai_video'
        ? {background_image: rawEp?.cover?.background_image || 'assets/ep_001/bg_lighthouse.png'}
        : rawEp?.cover?.background_image
          ? {background_image: rawEp.cover.background_image}
          : {}),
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

export async function generateScriptWithGemini({
  topic,
  themeId,
  sceneCount,
  apiKey,
  model,
  episodeId,
  themesList = [],
  factCheckContext = '',
}) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in .env.');
  }

  const themeCfg = themesList.find((t) => t.theme_id === themeId) || null;
  const prompt = buildScriptPrompt({topic, themeId, sceneCount, themeCfg, factCheckContext});
  const res = await callGeminiGenerateContent({
    apiKey,
    model,
    payload: {
      contents: [{parts: [{text: prompt}]}],
      generationConfig: {
        temperature: 0.8,
        responseMimeType: 'application/json',
      },
    },
  });

  if (!res.ok) {
    throw new Error(`Gemini API error (${res.status}): ${res.errText}`);
  }

  const data = res.data;
  const textOut = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textOut) {
    throw new Error('Gemini API returned an empty response.');
  }

  return normalizeImportedPayload(textOut, {episodeId, themeId, fallbackTitle: topic, themesList});
}

export async function humanizeScriptWithGemini({script, lang = 'th', apiKey, model = DEFAULT_GEMINI_MODEL}) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in .env.');
  }
  if (!script || !Array.isArray(script.scenes) || script.scenes.length === 0) {
    throw new Error('No scenes found to humanize.');
  }

  const sceneInput = script.scenes.map((sc) => ({
    id: sc.id,
    narration: sc.narration,
    on_screen_keyword: sc.on_screen_keyword || '',
  }));

  const prompt =
    lang === 'th'
      ? `คุณคือนักเล่าเรื่อง YouTube มืออาชีพ (Humanizer) ช่วยปรับบทพากย์ภาษาไทยต่อไปนี้ให้ฟังเหมือนคนพูดเล่าจริงๆ ลื่นหู น่าติดตาม ไม่แข็งเป็นภาษาเขียนหรือภาษาแปลจาก AI:
กฎ:
- ห้ามใช้สำนวน AI ซ้ำซาก เช่น "ในค่ำคืนอัน...", "ยังคงเป็นปริศนาจนถึงทุกวันนี้", "ท่ามกลางความมืดมิด"
- ใช้จังหวะประโยคพูดกระชับ อ่านพากย์ง่าย คงข้อเท็จจริงเดิมครบถ้วน (ห้ามแต่งเรื่องมั่วเพิ่ม)
- คงจำนวนฉากและ "id" เดิมทุกฉาก และปรับ "on_screen_keyword" (2-4 คำ) ให้คมขึ้น

อินพุต JSON:
${JSON.stringify(sceneInput, null, 2)}

ส่งคืนเป็น JSON object {"scenes": [{"id": 1, "narration": "...", "on_screen_keyword": "..."}]} เท่านั้น`
      : `You are a veteran YouTube documentary narrator (Humanizer). Rewrite each English voiceover line so it sounds natural, conversational, vivid, and spoken aloud—removing stiff essay phrasing or AI clichés while preserving every fact and keeping the exact same scene count and "id"s.

Input JSON:
${JSON.stringify(sceneInput, null, 2)}

Return ONLY valid JSON: {"scenes": [{"id": 1, "narration": "...", "on_screen_keyword": "..."}]}`;

  const res = await callGeminiGenerateContent({
    apiKey,
    model,
    payload: {
      contents: [{parts: [{text: prompt}]}],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json',
      },
    },
  });
  if (!res.ok) {
    throw new Error(`Gemini API error (${res.status}): ${res.errText}`);
  }
  const data = res.data;
  const rawOut = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawOut) throw new Error('Gemini returned empty humanizer output.');

  const parsed = JSON.parse(stripCodeFences(rawOut));
  const rewrittenList = Array.isArray(parsed?.scenes) ? parsed.scenes : Array.isArray(parsed) ? parsed : [];
  const byId = new Map(rewrittenList.map((item) => [Number(item.id), item]));

  const nextScenes = script.scenes.map((sc, idx) => {
    const hit = byId.get(Number(sc.id)) || rewrittenList[idx];
    if (!hit) return sc;
    return {
      ...sc,
      narration: String(hit.narration || sc.narration).trim(),
      ...(hit.on_screen_keyword ? {on_screen_keyword: String(hit.on_screen_keyword).trim()} : {}),
    };
  });

  return {...script, scenes: nextScenes};
}

function normalizeCredibilityVerdict(rawVerdict, score) {
  const v = String(rawVerdict || '').toLowerCase();
  if (['verified_true', 'mostly_true', 'mixed_unproven', 'urban_legend_false'].includes(v)) {
    return v;
  }
  if (score >= 80) return 'verified_true';
  if (score >= 60) return 'mostly_true';
  if (score >= 35) return 'mixed_unproven';
  return 'urban_legend_false';
}

export async function researchTopicsWithGemini({
  category = 'all',
  query = '',
  count = 4,
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  themesList = [],
  includeLiveSignals = true,
}) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in .env. Please save your Gemini API key first.');
  }

  const validThemes = new Set(
    (themesList || []).map((t) => t.theme_id).filter(Boolean),
  );
  const themeChoices = validThemes.size > 0
    ? [...validThemes].join(' | ')
    : 'mystery_25d | history_map | motion_explainer | stick_figure | stick_horror | comic_meme | blocky_3d | claymation_3d | pixel_retro | vhs_analog | manga_bw | kid_doodle | realistic_ai_video';

  const cleanCount = Math.max(2, Math.min(6, Number(count) || 4));
  const categoryMap = {
    all: 'All engaging genres (mysteries, history, science/tech facts, psychology/finance, viral myths)',
    mystery: 'Unsolved Mysteries, Historical Enigmas & Strange True Cases',
    history: 'Dramatic World & Asian History, Battles & Turning Points',
    knowledge: 'Science, Tech, Everyday Physics & Mind-Blowing Facts',
    finance_life: 'Psychology Biases, Behavioral Economics & Money Traps',
    comedy_meme: 'Weird True Stories, Language Oddities & Funny Historical Blunders',
  };
  const categoryDesc = categoryMap[category] || categoryMap.all;

  const liveSignals = includeLiveSignals
    ? await fetchLiveTrendAndNewsSignals({category, query})
    : {trends: [], news: [], seoSuggestions: [], fetchedAt: null};
  const liveContextBlock = formatLiveSignalsForPrompt(liveSignals);

  const focusDirective = String(query || '').trim()
    ? `User's Research Query / Claim to Investigate: "${String(query).trim()}"\nFind ${cleanCount} strong video topic angles or closely related cases around this query using the live search trends, news headlines, and SEO queries below when relevant, AND rigorously fact-check whether the claim/story is factually accurate, exaggerated, partially true, or a myth/hoax.`
    : `Discover ${cleanCount} fresh, high-retention 45-60s documentary/storytelling video topics in category: ${categoryDesc}. Prioritize topics connected to today's LIVE Google Trends, current Google News headlines, and YouTube SEO searches provided below so the video catches real search/news interest—mixing verified true stories with intriguing mysteries/viral claims and rigorously fact-checking each one.`;

  const prompt = `You are a veteran investigative documentary researcher, YouTube SEO strategist, and fact-checker (Thai & English).

${focusDirective}

${liveContextBlock}

Available visual themes to recommend from: ${themeChoices}

For EVERY topic you return, carefully evaluate factual reliability and SEO/trend angle:
1. Give an honest credibility score from 0 to 100 (90-100 = well-documented fact; 65-89 = mostly true with minor exaggeration/missing context; 35-64 = unsolved mystery or mixed/disputed evidence; 0-34 = urban legend, hoax, or debunked false claim).
2. Classify verdict strictly as one of: "verified_true", "mostly_true", "mixed_unproven", "urban_legend_false".
3. Clearly list what parts are VERIFIED TRUE vs what parts are FALSE, EXAGGERATED, OR UNPROVEN, plus storytelling guidance so the creator does not spread misinformation.
4. Include "signal_source" (e.g. "Google Trends + News", "Google News", "YouTube SEO", or "Evergreen Research"), "trend_reason_th" (why people are searching/watching this right now), and 3-5 Thai/EN "seo_keywords", citing real URLs from the live news feeds above when applicable.

Return ONLY valid JSON matching this exact schema (no markdown commentary outside JSON):
{
  "topics": [
    {
      "id": "kebab-case-slug",
      "category": "mystery | history | knowledge | finance_life | comedy_meme",
      "category_label_th": "หมวดหมู่ภาษาไทยสั้นๆ",
      "recommended_theme": "one of the valid theme IDs",
      "signal_source": "Google Trends + News",
      "trend_reason_th": "เหตุผลที่ประเด็นนี้น่าทำคลิปตอนนี้ อิงจากเทรนด์ค้นหา/ข่าว/SEO",
      "seo_keywords": ["คำค้น SEO 1", "คำค้น SEO 2", "คำค้น SEO 3"],
      "title_th": "ชื่อเรื่องภาษาไทยน่าคลิกแต่ซื่อสัตย์ต่อข้อเท็จจริง",
      "title_en": "Compelling accurate English title",
      "hook_th": "ประโยคเปิด Hook ภาษาไทย 1-2 ประโยค",
      "hook_en": "Opening hook in English (1-2 sentences)",
      "credibility": {
        "score": 85,
        "verdict": "mostly_true",
        "verdict_label_th": "ส่วนใหญ่จริง (มีจุดเติมแต่ง)",
        "summary_th": "สรุปผลวิจัยความน่าเชื่อถือภาษาไทย 2-3 ประโยค ระบุชัดว่าเรื่องนี้ถูกหรือผิดตรงไหน",
        "verified_facts_th": ["ข้อเท็จจริงที่มีหลักฐานยืนยัน 1", "ข้อเท็จจริงที่มีหลักฐานยืนยัน 2"],
        "myths_or_errors_th": ["จุดที่มักเข้าใจผิดหรือแต่งเกินจริง (ถ้ามี)"],
        "storytelling_advice_th": "คำแนะนำวิธีเล่าบทให้สนุกและถูกต้องตามข้อเท็จจริง",
        "sources": [
          {"title": "Source name or archive", "url": "https://..."}
        ]
      }
    }
  ]
}`;

  let data = null;
  let grounded = false;
  let usedModel = resolveGeminiModel(model);
  const totalLiveSignals =
    liveSignals.trends.length + liveSignals.news.length + liveSignals.seoSuggestions.length;

  // Attempt 1: Live Google Search Grounding (skip straight to JSON mode if RSS/SEO live feeds already succeeded to save quota & latency)
  if (totalLiveSignals === 0) {
    try {
      const groundedRes = await callGeminiGenerateContent({
        apiKey,
        model,
        payload: {
          contents: [{parts: [{text: prompt}]}],
          tools: [{google_search: {}}],
          generationConfig: {temperature: 0.4},
        },
      });
      if (groundedRes.ok) {
        data = groundedRes.data;
        usedModel = groundedRes.model;
        grounded = Boolean(data?.candidates?.[0]?.groundingMetadata?.webSearchQueries?.length || data?.candidates?.[0]?.groundingMetadata?.groundingChunks?.length);
      }
    } catch {
      // Fall back below
    }
  }

  // Attempt 2: Standard JSON generation (fed with live Google Trends / News / YouTube SEO signals)
  if (!data) {
    const fallbackRes = await callGeminiGenerateContent({
      apiKey,
      model,
      payload: {
        contents: [{parts: [{text: prompt}]}],
        generationConfig: {
          temperature: 0.5,
          responseMimeType: 'application/json',
        },
      },
    });
    if (!fallbackRes.ok) {
      throw new Error(`Gemini API error (${fallbackRes.status}): ${fallbackRes.errText}`);
    }
    data = fallbackRes.data;
    usedModel = fallbackRes.model;
  }

  const candidate = data?.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  const rawText = parts.map((p) => p.text || '').join('\n').trim();
  if (!rawText) {
    throw new Error('Gemini API returned an empty research response.');
  }

  // Parse JSON array or { topics: [...] }
  let parsed;
  const cleaned = stripCodeFences(rawText);
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const arrStart = rawText.indexOf('[');
    const arrEnd = rawText.lastIndexOf(']');
    if (arrStart !== -1 && arrEnd > arrStart) {
      parsed = JSON.parse(rawText.slice(arrStart, arrEnd + 1));
    } else {
      throw new Error(`Failed to parse Gemini research JSON: ${err.message}`);
    }
  }

  const rawList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.topics) ? parsed.topics : [];
  if (rawList.length === 0) {
    throw new Error('Gemini returned 0 topics. Try a broader keyword or genre.');
  }

  const groundingSources = (candidate?.groundingMetadata?.groundingChunks || [])
    .map((ch) => ch?.web)
    .filter((w) => w && w.uri)
    .map((w) => ({title: String(w.title || w.uri), url: String(w.uri)}));

  const topics = rawList.map((item, idx) => {
    const rawCred = item?.credibility || {};
    const score = Math.max(0, Math.min(100, Math.round(Number(rawCred.score ?? 50))));
    const verdict = normalizeCredibilityVerdict(rawCred.verdict, score);
    const verdictDefaultLabels = {
      verified_true: 'เรื่องจริงมีหลักฐานยืนยัน',
      mostly_true: 'ส่วนใหญ่จริง (มีจุดเติมแต่ง)',
      mixed_unproven: 'กึ่งจริงกึ่งปริศนา / ยังพิสูจน์ไม่ได้',
      urban_legend_false: 'ตำนานเมือง / ข่าวลือ / ไม่จริง',
    };
    const recTheme = validThemes.size === 0 || validThemes.has(item?.recommended_theme)
      ? item?.recommended_theme || 'mystery_25d'
      : 'mystery_25d';

    const itemSources = Array.isArray(rawCred.sources)
      ? rawCred.sources
          .filter((s) => s && (s.title || s.url))
          .map((s) => ({
            title: String(s.title || s.url),
            url: typeof s.url === 'string' && /^https?:\/\//i.test(s.url) ? s.url : '',
          }))
      : [];

    return {
      id: String(item?.id || `ai_topic_${Date.now()}_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-'),
      category: String(item?.category || (category === 'all' ? 'mystery' : category)),
      category_label_th: String(item?.category_label_th || 'AI ค้นคว้า'),
      recommended_theme: recTheme,
      signal_source: String(item?.signal_source || (totalLiveSignals > 0 ? 'Google Trends / News / SEO' : 'Gemini Research')),
      trend_reason_th: String(item?.trend_reason_th || ''),
      seo_keywords: Array.isArray(item?.seo_keywords)
        ? item.seo_keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 6)
        : [],
      title_th: String(item?.title_th || item?.title_en || `Topic ${idx + 1}`),
      title_en: String(item?.title_en || item?.title_th || `Topic ${idx + 1}`),
      hook_th: String(item?.hook_th || ''),
      hook_en: String(item?.hook_en || ''),
      is_ai_researched: true,
      credibility: {
        score,
        verdict,
        verdict_label_th: String(rawCred.verdict_label_th || verdictDefaultLabels[verdict]),
        summary_th: String(rawCred.summary_th || ''),
        verified_facts_th: Array.isArray(rawCred.verified_facts_th)
          ? rawCred.verified_facts_th.map((x) => String(x)).filter(Boolean)
          : [],
        myths_or_errors_th: Array.isArray(rawCred.myths_or_errors_th)
          ? rawCred.myths_or_errors_th.map((x) => String(x)).filter(Boolean)
          : [],
        storytelling_advice_th: String(rawCred.storytelling_advice_th || ''),
        sources: itemSources.length > 0 ? itemSources : groundingSources.slice(0, 3),
      },
    };
  });

  const liveNewsSources = liveSignals.news.slice(0, 4).map((n) => ({title: n.title, url: n.url}));

  return {
    topics,
    grounded: Boolean(grounded || totalLiveSignals > 0),
    model: usedModel,
    groundingSources: groundingSources.length > 0 ? groundingSources.slice(0, 6) : liveNewsSources,
    liveSignals,
    signalSummary: {
      trendsCount: liveSignals.trends.length,
      newsCount: liveSignals.news.length,
      seoCount: liveSignals.seoSuggestions.length,
      total: totalLiveSignals,
    },
  };
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractXmlTag(block, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = re.exec(block);
  return m ? decodeXmlEntities(m[1]) : '';
}

function extractXmlItems(xmlText, limit = 10) {
  const items = [];
  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = itemRe.exec(xmlText)) !== null && items.length < limit) {
    items.push(m[1]);
  }
  return items;
}

async function fetchTextWithTimeout(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {'User-Agent': 'Mozilla/5.0 (compatible; StoryVideoFactory/1.0)'},
    });
    if (!resp.ok) return '';
    return await resp.text();
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLiveTrendAndNewsSignals({category = 'all', query = ''} = {}) {
  const cleanQuery = String(query || '').trim();
  const newsQueriesByCategory = {
    all: '',
    mystery: 'เรื่องลึกลับ OR ปริศนา OR ค้นพบ OR โบราณคดี',
    history: 'ประวัติศาสตร์ OR โบราณ OR สงครามโลก OR อารยธรรม',
    knowledge: 'วิทยาศาสตร์ OR อวกาศ OR เทคโนโลยี OR AI OR งานวิจัย',
    finance_life: 'การเงิน OR เศรษฐกิจ OR จิตวิทยา OR เตือนภัย',
    comedy_meme: 'ไวรัล OR เรื่องแปลก OR สัตว์โลก',
  };
  const seoSeedsByCategory = {
    all: 'ทำไม ',
    mystery: 'ปริศนา ',
    history: 'ประวัติศาสตร์ ',
    knowledge: 'ความลับของ ',
    finance_life: 'จิตวิทยา การเงิน ',
    comedy_meme: 'เรื่องแปลก ',
  };

  const newsQuery = cleanQuery || newsQueriesByCategory[category] || '';
  const newsUrl = newsQuery
    ? `https://news.google.com/rss/search?q=${encodeURIComponent(newsQuery)}&hl=th&gl=TH&ceid=TH:th`
    : 'https://news.google.com/rss?hl=th&gl=TH&ceid=TH:th';
  const seoSeed = cleanQuery || seoSeedsByCategory[category] || 'ทำไม ';
  const ytSeoUrl = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=th&q=${encodeURIComponent(seoSeed)}`;
  const trendsThUrl = 'https://trends.google.com/trending/rss?geo=TH';
  const trendsUsUrl = 'https://trends.google.com/trending/rss?geo=US';

  const [trendsThXml, trendsUsXml, newsXml, seoJsonText] = await Promise.all([
    fetchTextWithTimeout(trendsThUrl),
    fetchTextWithTimeout(trendsUsUrl),
    fetchTextWithTimeout(newsUrl),
    fetchTextWithTimeout(ytSeoUrl),
  ]);

  const trends = [];
  for (const [region, xml] of [['TH', trendsThXml], ['US', trendsUsXml]]) {
    for (const rawItem of extractXmlItems(xml, 5)) {
      const title = extractXmlTag(rawItem, 'title');
      if (!title) continue;
      trends.push({
        region,
        title,
        traffic: extractXmlTag(rawItem, 'ht:approx_traffic'),
        newsTitle: extractXmlTag(rawItem, 'ht:news_item_title'),
        url: extractXmlTag(rawItem, 'ht:news_item_url') || extractXmlTag(rawItem, 'link'),
      });
    }
  }

  const news = [];
  for (const rawItem of extractXmlItems(newsXml, 10)) {
    const title = extractXmlTag(rawItem, 'title');
    if (!title) continue;
    news.push({
      title,
      source: extractXmlTag(rawItem, 'source'),
      pubDate: extractXmlTag(rawItem, 'pubDate'),
      url: extractXmlTag(rawItem, 'link'),
    });
  }

  let seoSuggestions = [];
  if (seoJsonText) {
    try {
      const parsedSeo = JSON.parse(seoJsonText);
      if (Array.isArray(parsedSeo?.[1])) {
        seoSuggestions = parsedSeo[1].map((s) => String(s).trim()).filter(Boolean).slice(0, 12);
      }
    } catch {
      // ignore malformed suggest JSON
    }
  }

  return {
    trends: trends.slice(0, 8),
    news: news.slice(0, 10),
    seoSuggestions,
    fetchedAt: new Date().toISOString(),
  };
}

function formatLiveSignalsForPrompt(liveSignals) {
  if (!liveSignals) return '';
  const blocks = [];
  if (liveSignals.trends?.length > 0) {
    const lines = liveSignals.trends.map(
      (t, i) => `${i + 1}. [${t.region}] ${t.title}${t.traffic ? ` (${t.traffic})` : ''}${t.newsTitle ? ` — ${t.newsTitle}` : ''}${t.url ? ` [${t.url}]` : ''}`,
    );
    blocks.push(`[LIVE GOOGLE TRENDS TODAY]\n${lines.join('\n')}`);
  }
  if (liveSignals.news?.length > 0) {
    const lines = liveSignals.news.map(
      (n, i) => `${i + 1}. ${n.title}${n.source ? ` (${n.source})` : ''}${n.url ? ` — ${n.url}` : ''}`,
    );
    blocks.push(`[CURRENT GOOGLE NEWS HEADLINES]\n${lines.join('\n')}`);
  }
  if (liveSignals.seoSuggestions?.length > 0) {
    blocks.push(`[YOUTUBE / GOOGLE SEO SEARCH QUERIES]\n${liveSignals.seoSuggestions.join(' | ')}`);
  }
  return blocks.join('\n\n');
}

export async function autoDiscoverAndCreateScript({
  category = 'all',
  query = '',
  sceneCount = 7,
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  episodeId,
  themesList = [],
  selectedThemeId = 'mystery_25d',
  autoSwitchTheme = true,
}) {
  const research = await researchTopicsWithGemini({
    category,
    query,
    count: 4,
    apiKey,
    model,
    themesList,
    includeLiveSignals: true,
  });

  const ranked = [...research.topics].sort((a, b) => {
    const verdictWeight = {verified_true: 30, mostly_true: 20, mixed_unproven: 5, urban_legend_false: 0};
    const scoreA = (a.credibility?.score ?? 50) + (verdictWeight[a.credibility?.verdict] ?? 0);
    const scoreB = (b.credibility?.score ?? 50) + (verdictWeight[b.credibility?.verdict] ?? 0);
    return scoreB - scoreA;
  });

  const chosenTopic = ranked[0];
  const validThemeSet = new Set((themesList || []).map((t) => t.theme_id).filter(Boolean));
  const usedThemeId =
    autoSwitchTheme && chosenTopic.recommended_theme && (validThemeSet.size === 0 || validThemeSet.has(chosenTopic.recommended_theme))
      ? chosenTopic.recommended_theme
      : selectedThemeId;

  const cred = chosenTopic.credibility;
  const factCheckContext = [
    chosenTopic.trend_reason_th ? `Trend/SEO Angle: ${chosenTopic.trend_reason_th}` : '',
    chosenTopic.seo_keywords?.length ? `Target SEO Keywords: ${chosenTopic.seo_keywords.join(', ')}` : '',
    cred?.verdict_label_th ? `Verdict: ${cred.verdict_label_th} (${cred.score}%)` : '',
    cred?.summary_th ? `Fact-check summary: ${cred.summary_th}` : '',
    cred?.verified_facts_th?.length ? `Verified facts: ${cred.verified_facts_th.join('; ')}` : '',
    cred?.myths_or_errors_th?.length ? `Myths/Unproven points (DO NOT state as confirmed fact): ${cred.myths_or_errors_th.join('; ')}` : '',
    cred?.storytelling_advice_th ? `Storytelling guidance: ${cred.storytelling_advice_th}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const fullTitle = `${chosenTopic.title_th} (${chosenTopic.title_en})`;
  const {th, en} = await generateScriptWithGemini({
    topic: fullTitle,
    themeId: usedThemeId,
    sceneCount,
    apiKey,
    model: research.model || model,
    episodeId,
    themesList,
    factCheckContext,
  });

  return {
    chosenTopic,
    usedThemeId,
    liveSignals: research.liveSignals,
    signalSummary: research.signalSummary,
    modelUsed: research.model,
    th,
    en,
  };
}

export async function generatePostPackWithGemini({
  script,
  lang = 'th',
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
}) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in .env.');
  }
  if (!script || !Array.isArray(script.scenes) || script.scenes.length === 0) {
    throw new Error('No episode scenes found to generate Title & Caption.');
  }

  const storySummary = script.scenes
    .map((sc) => `Scene ${sc.id}: ${sc.narration}`)
    .join('\n');

  const prompt =
    lang === 'th'
      ? `คุณคือนักคิดคอนเทนต์ YouTube / TikTok / Reels มืออาชีพ ช่วยคิด "Title สำหรับตั้งชื่อคลิป" และ "Caption + Hashtags สำหรับโพสต์ลงโซเชียล" ให้ดึงดูดคนกดดูและคอมเมนต์ที่สุด

ชื่อเรื่องเดิม: ${script.title || ''}
ธีมภาพ: ${script.theme_id || 'mystery_25d'}
เนื้อหาบทพากย์:
${storySummary}

เงื่อนไข:
- ab_titles: ขอ 3 ชื่อคลิปภาษาไทยต่างมุมกัน (1. ชื่อหลักอ่านปุ๊บรู้เลย, 2. มุมชวนสงสัย/ตัวเลข, 3. มุมหักมุม/ตั้งคำถาม) ห้ามสปอยล์ตอนจบจนหมดลุ้น และไม่ยาวเกิน ~70 ตัวอักษร
- post_caption: แคปชันสำหรับโพสต์ TikTok / Reels / YouTube Shorts ภาษาไทย 2-3 บรรทัดกระชับ อ่านจบแล้วอยากหยุดดูและคอมเมนต์ตอบคำถามท้ายคลิป (ห้ามใช้สำนวนแข็งๆ แบบหุ่นยนต์)
- youtube_description: คำอธิบายคลิปสำหรับ YouTube (สรุปเรื่องสั้นๆ ชวนติดตาม + คำถามชวนคุยในคอมเมนต์)
- post_hashtags: แฮชแท็กภาษาไทย+อังกฤษ 6-8 แท็กที่ตรงหมวดเรื่องและแพลตฟอร์ม (คั่นด้วยช่องว่าง)

ส่งคืนเป็น JSON object เท่านั้น:
{
  "ab_titles": ["...", "...", "..."],
  "post_caption": "...",
  "youtube_description": "...",
  "post_hashtags": "#... #..."
}`
      : `You are a viral YouTube / TikTok / Reels growth strategist. Create clickable Titles and engaging Post Captions for this short story video.

Original Title: ${script.title || ''}
Theme: ${script.theme_id || 'mystery_25d'}
Script:
${storySummary}

Rules:
- ab_titles: 3 distinct English titles under 70 chars (1. Clear main hook, 2. Curiosity/Fact, 3. Plot twist/Question)
- post_caption: Punchy 2-3 line TikTok/Reels/Shorts caption with a comment-triggering CTA question
- youtube_description: Engaging short YouTube description + comment prompt
- post_hashtags: 6-8 relevant hashtags separated by spaces

Return ONLY valid JSON:
{
  "ab_titles": ["...", "...", "..."],
  "post_caption": "...",
  "youtube_description": "...",
  "post_hashtags": "#... #..."
}`;

  const res = await callGeminiGenerateContent({
    apiKey,
    model,
    payload: {
      contents: [{parts: [{text: prompt}]}],
      generationConfig: {
        temperature: 0.75,
        responseMimeType: 'application/json',
      },
    },
  });
  if (!res.ok) {
    throw new Error(`Gemini API error (${res.status}): ${res.errText}`);
  }
  const rawOut = res.data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawOut) {
    throw new Error('Gemini returned empty Title & Caption output.');
  }
  const parsed = JSON.parse(stripCodeFences(rawOut));
  const ab_titles = Array.isArray(parsed?.ab_titles)
    ? parsed.ab_titles.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 3)
    : [];
  const post_title = ab_titles[0] || String(script.title || '').trim();
  const post_caption = String(parsed?.post_caption || '').trim();
  const youtube_description = String(parsed?.youtube_description || post_caption).trim();
  const post_hashtags = String(parsed?.post_hashtags || '').trim();

  return {
    ab_titles,
    post_title,
    post_caption,
    youtube_description,
    post_hashtags,
  };
}
