export function extractCoreScenePrompt(rawPrompt) {
  const text = String(rawPrompt || '').trim();
  if (!text) return '';

  const sceneMatch = text.match(/\[SCENE[^\]]*\]\s*\r?\n([\s\S]*?)(?:\r?\n\r?\n\[CONSISTENCY|$)/i);
  if (sceneMatch) {
    return sceneMatch[1].trim();
  }

  return text
    .replace(/^\[VIDEO STYLE:[\s\S]*?\r?\n\r?\n/i, '')
    .replace(/\r?\n\r?\n\[CONSISTENCY[\s\S]*$/i, '')
    .trim();
}

export function hasFormattedThemePrompt(rawPrompt) {
  return /\[VIDEO STYLE:/i.test(String(rawPrompt || ''));
}

export function formatThemedVisualPrompt({
  rawPrompt,
  theme,
  themeId,
  sceneId = 1,
  sceneIndex = 0,
  totalScenes = 0,
  stylePreset = '',
}) {
  const effectiveId = theme?.theme_id || themeId || 'mystery_25d';
  const themeName = theme?.name || effectiveId;
  const isAiVideo = Boolean(theme?.supports_ai_video) || effectiveId === 'realistic_ai_video';
  const mediaLabel = isAiVideo
    ? 'cinematic AI motion video clip'
    : '2D/illustrated scene visual for a cohesive motion video';

  const presetBlock =
    stylePreset && theme?.style_presets?.[stylePreset]?.style_block
      ? theme.style_presets[stylePreset].style_block
      : '';

  const styleDetail =
    presetBlock ||
    theme?.detailed_style_prompt ||
    theme?.prompt_prefix ||
    theme?.description ||
    `Consistent ${themeName} visual style, no embedded text or watermarks.`;

  const defaultContinuity =
    'Keep the EXACT same character design, proportions, line thickness, color palette, lighting, and visual aesthetic as the MOST RECENTLY GENERATED scene/image above (คุมดีไซน์ โทนสี และสไตล์ภาพให้เหมือนอันที่เจนล่าสุดทุกประการ).';

  const continuityRule = theme?.continuity_rule || defaultContinuity;
  const coreScene = extractCoreScenePrompt(rawPrompt) || 'Atmospheric scene visual matching the narration.';

  const sceneNum = Number(sceneId) || sceneIndex + 1;
  const sceneTag = totalScenes > 0 ? `[SCENE ${sceneNum}/${totalScenes}]` : `[SCENE ${sceneNum}]`;

  const consistencyHeader =
    sceneIndex === 0
      ? '[CONSISTENCY — MASTER STYLE & LATEST DESIGN]'
      : '[CONSISTENCY — MATCH LATEST GENERATED DESIGN]';

  const anchorNote =
    sceneIndex === 0
      ? ' (Scene 1 sets the master look for all remaining scenes; if continuing in the same Gemini chat, match the most recently generated image.)'
      : ' Ensure seamless visual continuity from the previous scene so every clip belongs to the same video.';

  return [
    `[VIDEO STYLE: ${themeName} (${effectiveId})]`,
    `We are creating a video in the "${themeName}" style (${mediaLabel}). Follow this exact visual direction: ${styleDetail}`,
    '',
    sceneTag,
    coreScene,
    '',
    consistencyHeader,
    `${continuityRule}${anchorNote}`,
  ].join('\n');
}

export function applyThemePromptsToScript(script, themesList, overrideThemeId) {
  if (!script || !Array.isArray(script.scenes)) return script;
  const fallbackThemeId = overrideThemeId || script.theme_id || 'mystery_25d';
  const total = script.scenes.length;

  const nextScenes = script.scenes.map((sc, idx) => {
    const effThemeId = sc.scene_type || fallbackThemeId;
    const themeObj = (themesList || []).find((t) => t.theme_id === effThemeId);
    return {
      ...sc,
      visual_prompt: formatThemedVisualPrompt({
        rawPrompt: sc.visual_prompt,
        theme: themeObj,
        themeId: effThemeId,
        sceneId: sc.id ?? idx + 1,
        sceneIndex: idx,
        totalScenes: total,
        stylePreset: sc.style_preset || '',
      }),
    };
  });

  return {
    ...script,
    theme_id: fallbackThemeId,
    scenes: nextScenes,
  };
}
