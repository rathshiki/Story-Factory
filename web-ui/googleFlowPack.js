import {extractCoreScenePrompt} from './promptFormatter.js';

const CAM_HINTS = {
  zoom_slow_in: 'smooth slow push-in camera',
  pan_right_tilt: 'subtle smooth lateral camera pan',
  zoom_out_reveal: 'slow atmospheric pull-back reveal',
};

const THAI_CHAR_RE = /[\u0E00-\u0E7F]/;

export function buildGoogleFlowPack({
  epId,
  primaryEp,
  enEp = null,
  themesList = [],
  aspect = '16x9',
}) {
  const themeId = primaryEp?.theme_id || 'mystery_25d';
  const themeCfg = themesList.find((t) => t.theme_id === themeId) || {};
  const aspectLabel = aspect === '9x16' ? '9:16' : '16:9';
  const enById = new Map((enEp?.scenes || []).map((sc, i) => [Number(sc.id || i + 1), sc]));

  const shots = [];
  const queueLines = [];
  let linkedCount = 0;

  const scenes = Array.isArray(primaryEp?.scenes) ? primaryEp.scenes : [];
  for (let i = 0; i < scenes.length; i += 1) {
    const sc = scenes[i];
    const sid = Number(sc.id || i + 1);
    const effThemeId = sc.scene_type || themeId;
    const effTheme = themesList.find((t) => t.theme_id === effThemeId) || themeCfg;
    const presetBlock =
      sc.style_preset && effTheme?.style_presets?.[sc.style_preset]?.style_block
        ? effTheme.style_presets[sc.style_preset].style_block
        : '';
    const rawPrefix = String(presetBlock || effTheme?.prompt_prefix || '')
      .replace(/[\u0E00-\u0E7F]+/g, '')
      .trim();

    let core = extractCoreScenePrompt(sc.visual_prompt || '')
      .replace(/\([^)]*[\u0E00-\u0E7F][^)]*\)/g, '')
      .trim();
    if (!core || THAI_CHAR_RE.test(core)) {
      const enScene = enById.get(sid);
      const enCore = extractCoreScenePrompt(enScene?.visual_prompt || '')
        .replace(/\([^)]*[\u0E00-\u0E7F][^)]*\)/g, '')
        .trim();
      if (enCore && !THAI_CHAR_RE.test(enCore)) {
        core = enCore;
      } else {
        core = core.replace(/[\u0E00-\u0E7F]+/g, '').replace(/\s{2,}/g, ' ').trim() || 'Atmospheric storytelling scene';
      }
    }

    const camNote = CAM_HINTS[sc.camera_movement] || 'steady cinematic camera';
    const framing = aspect === '9x16' ? 'vertical 9:16 framing' : 'widescreen 16:9 framing';
    const flowPrompt = `${rawPrefix} ${core}, ${camNote}, no embedded text, no subtitles, no watermark, ${framing}`
      .replace(/\s{2,}/g, ' ')
      .trim();

    const isLinked = Boolean(sc.video_src || sc.image_src);
    if (isLinked) linkedCount += 1;

    queueLines.push(flowPrompt);
    shots.push({
      scene_id: sid,
      target_clip: `clips/scene_${String(sid).padStart(2, '0')}.mp4`,
      flow_prompt: flowPrompt,
      negative_prompt: sc.negative_prompt || effTheme?.negative_prompt || '',
      aspect: aspectLabel,
      style_preset: sc.style_preset || 'default',
      linked: isLinked,
      linked_src: sc.video_src || sc.image_src || '',
    });
  }

  return {
    episode_id: epId,
    theme_id: themeId,
    aspect: aspectLabel,
    flow_url: 'https://flow.google.com',
    character_sheet_prompt: String(primaryEp?.character_sheet_prompt || themeCfg?.character_ref_template || '').trim(),
    queueText: `${queueLines.join('\n')}\n`,
    prompts: queueLines,
    shots,
    linkedCount,
    totalScenes: scenes.length,
  };
}
