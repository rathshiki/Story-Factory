import {extractCoreScenePrompt} from './promptFormatter.js';

const CAM_HINTS = {
  zoom_slow_in: 'smooth slow push-in camera',
  pan_right_tilt: 'subtle smooth lateral camera pan',
  zoom_out_reveal: 'slow atmospheric pull-back reveal',
};

const THAI_CHAR_RE = /[\u0E00-\u0E7F]/;
const MOTION_CUE_RE = /(ghost|shadow|appear|flicker|creak|open|run|chase|turn|flash|explode|crash|ผี|เงา|ปรากฏ|กระพริบ|เปิดประตู|วิ่ง|หัน|สะดุ้ง|โผล่|พุ่ง|เคลื่อน)/i;
const STATIC_CUE_RE = /(clock|letter|paper|notice|sign|photo|document|logbook|diagram|compare|chart|map|bottle|table|close-up of|นาฬิกา|จดหมาย|กระดาษ|ป้าย|เอกสาร|แผนที่|กราฟ|เปรียบเทียบ|รูปถ่าย)/i;

function classifyEconomyShot(sc, idx, totalScenes, currentVideoCount, maxVideos) {
  if (idx === 0) {
    return {mediaType: 'video', reasonTh: 'ฉากเปิด (Hook) ดึงคนดู 3 วินาทีแรก'};
  }
  if (idx === totalScenes - 1) {
    return {mediaType: 'video', reasonTh: 'ฉากปิดตอน / ทิ้งท้ายให้คนจำและกดติดตาม'};
  }
  if (totalScenes >= 4 && idx === totalScenes - 2) {
    return {mediaType: 'video', reasonTh: 'ฉากไคลแมกซ์ / จุดพีคของเรื่อง'};
  }
  if (sc.scene_type === 'realistic_ai_video') {
    return {mediaType: 'video', reasonTh: 'ตั้งค่า Override เป็นฉากวิดีโอสมจริง'};
  }

  const combinedText = `${sc.visual_prompt || ''} ${sc.narration || ''}`;
  const isActionPose = sc.character_pose === 'run' || sc.character_pose === 'shocked';
  const hasMotionCue = MOTION_CUE_RE.test(combinedText);
  const hasStaticCue = STATIC_CUE_RE.test(sc.visual_prompt || '');

  if (currentVideoCount < maxVideos && (isActionPose || (hasMotionCue && !hasStaticCue))) {
    return {mediaType: 'video', reasonTh: 'ซีนมีความเคลื่อนไหว/จุดหักมุมสำคัญ'};
  }

  if (hasStaticCue) {
    return {mediaType: 'image', reasonTh: 'ซีนวัตถุ/เอกสาร/ข้อมูล ใช้ภาพนิ่ง + ซูม 105%->115% เนียนและประหยัดกว่า'};
  }
  return {mediaType: 'image', reasonTh: 'ฉากอธิบายช่วงกลาง ใช้ภาพนิ่ง + ซูม 105%->115% ให้อัตโนมัติ'};
}

function getAllVideoReason(sc, idx, totalScenes) {
  if (idx === 0) return 'ฉากเปิด (Hook) ดึงคนดู 3 วินาทีแรก';
  if (idx === totalScenes - 1) return 'ฉากปิดตอน / ทิ้งท้ายให้คนจำและกดติดตาม';
  if (totalScenes >= 4 && idx === totalScenes - 2) return 'ฉากไคลแมกซ์ / จุดพีคของเรื่อง';
  if (sc.character_pose === 'run' || sc.character_pose === 'shocked') {
    return 'ฉากแอ็กชัน/แสดงอารมณ์เคลื่อนไหวสำคัญ';
  }
  return 'ฉากเล่าเรื่องต่อเนื่อง (สร้างคลิปวิดีโอเต็มตอน)';
}

function formatFlowBlockList(headerLines, items) {
  const blocks = items.map((item) =>
    [
      `[SCENE ${String(item.scene_id).padStart(2, '0')}] ${item.tag} | เหตุผล: ${item.reason} | ตั้งชื่อไฟล์: ${item.file}`,
      item.prompt,
      '',
    ].join('\n'),
  );
  return [...headerLines, ...blocks].join('\n');
}

export function buildGoogleFlowPack({
  epId,
  primaryEp,
  enEp = null,
  themesList = [],
  aspect = '16x9',
  flowMode = 'all_video',
}) {
  const themeId = primaryEp?.theme_id || 'mystery_25d';
  const themeCfg = themesList.find((t) => t.theme_id === themeId) || {};
  const aspectLabel = aspect === '9x16' ? '9:16' : '16:9';
  const enById = new Map((enEp?.scenes || []).map((sc, i) => [Number(sc.id || i + 1), sc]));

  const scenes = Array.isArray(primaryEp?.scenes) ? primaryEp.scenes : [];
  const totalScenes = scenes.length;
  const maxVideos = Math.max(3, Math.min(5, Math.ceil(totalScenes * 0.45)));

  const shots = [];
  const queueLines = [];
  let videoCount = 0;
  let imageCount = 0;
  let linkedCount = 0;

  for (let i = 0; i < totalScenes; i += 1) {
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
    const videoPrompt = `${rawPrefix} ${core}, ${camNote}, no embedded text, no subtitles, no watermark, ${framing}`
      .replace(/\s{2,}/g, ' ')
      .trim();
    const imagePrompt = `${rawPrefix} ${core}, crisp high-detail still keyframe composition, no embedded text, no subtitles, no watermark, ${framing}`
      .replace(/\s{2,}/g, ' ')
      .trim();

    const {mediaType, reasonTh} = classifyEconomyShot(sc, i, totalScenes, videoCount, maxVideos);
    const allVideoReason = getAllVideoReason(sc, i, totalScenes);
    if (mediaType === 'video') videoCount += 1;
    else imageCount += 1;

    const isLinked = Boolean(sc.video_src || sc.image_src);
    if (isLinked) linkedCount += 1;

    queueLines.push(videoPrompt);
    shots.push({
      scene_id: sid,
      media_type: mediaType,
      reason_th: reasonTh,
      all_video_reason_th: allVideoReason,
      target_clip: mediaType === 'video' ? `clips/scene_${String(sid).padStart(2, '0')}.mp4` : `images/scene_${String(sid).padStart(2, '0')}.png`,
      target_file: mediaType === 'video' ? `scene_${String(sid).padStart(2, '0')}.mp4` : `scene_${String(sid).padStart(2, '0')}.png`,
      target_video_file: `scene_${String(sid).padStart(2, '0')}.mp4`,
      flow_prompt: mediaType === 'video' ? videoPrompt : imagePrompt,
      video_prompt: videoPrompt,
      image_prompt: imagePrompt,
      negative_prompt: sc.negative_prompt || effTheme?.negative_prompt || '',
      aspect: aspectLabel,
      style_preset: sc.style_preset || 'default',
      linked: isLinked,
      linked_src: sc.video_src || sc.image_src || '',
    });
  }

  const savingsPct = totalScenes > 0 ? Math.round((imageCount / totalScenes) * 100) : 0;
  const economyText = formatFlowBlockList(
    [
      `# Google Flow — โหมดประหยัดเครดิต (${epId} • ${aspectLabel})`,
      `# สรุปแผนที่แนะนำ: เจนวิดีโอ (Veo / Omni) ${videoCount} ช็อต + ภาพนิ่ง (.PNG) ${imageCount} ภาพ (ประหยัดเครดิตวิดีโอลง ~${savingsPct}%)`,
      '',
    ],
    shots.map((sh) => ({
      scene_id: sh.scene_id,
      tag: sh.media_type === 'video' ? '🎬 VIDEO (เจนวิดีโอ Veo / Omni)' : '🖼 IMAGE (เจนภาพนิ่ง — ระบบซูม 105%->115% ให้อัตโนมัติ)',
      reason: sh.reason_th,
      file: sh.target_file,
      prompt: sh.flow_prompt,
    })),
  );

  const allVideoText = formatFlowBlockList(
    [
      `# Google Flow — โหมดวิดีโอทุกฉาก (${epId} • ${aspectLabel})`,
      `# สรุปแผน: เจนวิดีโอ (Veo / Omni) ครบทั้ง ${totalScenes} ฉาก`,
      '',
    ],
    shots.map((sh) => ({
      scene_id: sh.scene_id,
      tag: '🎬 VIDEO (เจนวิดีโอ Veo / Omni)',
      reason: sh.all_video_reason_th,
      file: sh.target_video_file,
      prompt: sh.video_prompt,
    })),
  );

  const queueText = flowMode === 'economy' ? economyText : allVideoText;

  return {
    episode_id: epId,
    theme_id: themeId,
    aspect: aspectLabel,
    flowMode,
    flow_url: 'https://flow.google.com',
    character_sheet_prompt: String(primaryEp?.character_sheet_prompt || themeCfg?.character_ref_template || '').trim(),
    queueText,
    economyText,
    allVideoText,
    prompts: queueLines,
    shots,
    videoCount,
    imageCount,
    savingsPct,
    linkedCount,
    totalScenes,
  };
}
