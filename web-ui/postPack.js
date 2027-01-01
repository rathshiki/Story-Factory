/**
 * Shared free (0 THB) Title & Social Post Caption builder for YouTube, TikTok, Reels & Shorts.
 */

const THEME_TAGS = {
  mystery_25d: {
    th: ['#เรื่องลึกลับ', '#ปริศนา', '#คดีปริศนา', '#เล่าเรื่อง'],
    en: ['#mystery', '#unsolved', '#truecrime', '#storytelling'],
  },
  stick_horror: {
    th: ['#เรื่องผี', '#เรื่องหลอน', '#เล่าเรื่องผี', '#ตำนานหลอน'],
    en: ['#ghoststory', '#horrorstory', '#creepy', '#folklore'],
  },
  kid_doodle: {
    th: ['#เล่าเรื่อง', '#การ์ตูนวาดมือ', '#เรื่องเล่า', '#รู้หรือไม่'],
    en: ['#storytime', '#doodle', '#animation', '#didyouknow'],
  },
  stick_figure: {
    th: ['#ความรู้รอบตัว', '#เล่าเรื่อง', '#อธิบายให้เข้าใจง่าย', '#สาระน่ารู้'],
    en: ['#explainer', '#facts', '#didyouknow', '#learning'],
  },
  realistic_ai_video: {
    th: ['#สารคดีสั้น', '#เรื่องจริง', '#เล่าเรื่อง', '#ภาพยนตร์สั้น'],
    en: ['#documentary', '#cinematic', '#truestory', '#filmmaking'],
  },
  manga_bw: {
    th: ['#มังงะ', '#เล่าเรื่องมังงะ', '#อนิเมะ', '#เรื่องลึกลับ'],
    en: ['#manga', '#anime', '#darkfantasy', '#storytelling'],
  },
  motion_explainer: {
    th: ['#สาระน่ารู้', '#ความรู้รอบตัว', '#เทคนิค', '#ความรู้'],
    en: ['#explainer', '#science', '#tech', '#knowledge'],
  },
  comic_meme: {
    th: ['#การ์ตูนตลก', '#มีม', '#ฮาๆ', '#อนิเมชั่น'],
    en: ['#comedy', '#meme', '#funnyanimation', '#relatable'],
  },
  history_map: {
    th: ['#ประวัติศาสตร์', '#เล่าเรื่องประวัติศาสตร์', '#สงครามโลก', '#สารคดี'],
    en: ['#history', '#historical', '#worldhistory', '#mapanimation'],
  },
  blocky_3d: {
    th: ['#Roblox', '#Minecraft', '#3Dการ์ตูน', '#เล่าเรื่อง'],
    en: ['#Roblox', '#Minecraft', '#blocky3d', '#lowpoly'],
  },
  claymation_3d: {
    th: ['#ดินน้ำมัน', '#สต็อปโมชัน', '#3Dปั้นมือ', '#เล่าเรื่อง'],
    en: ['#claymation', '#stopmotion', '#plasticine', '#3danimation'],
  },
  pixel_retro: {
    th: ['#PixelArt', '#เกมเก่า', '#8Bit', '#เล่าเรื่อง'],
    en: ['#pixelart', '#8bit', '#retrogaming', '#pixelanimation'],
  },
  vhs_analog: {
    th: ['#AnalogHorror', '#VHS90s', '#เรื่องหลอน', '#เรื่องลึกลับ'],
    en: ['#analoghorror', '#vhs', '#foundfootage', '#90s'],
  },
};

const PLATFORM_TAGS = {
  th: ['#Shorts', '#TikTok', '#YouTubeShorts', '#คลิปสั้น'],
  en: ['#Shorts', '#TikTok', '#Reels', '#YouTubeShorts'],
};

function sanitizeTag(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}_]/gu, '');
  return cleaned ? `#${cleaned}` : '';
}

function trimSentence(text, maxLen = 140) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trim()}…`;
}

export function normalizeAbTitles(ep, lang = 'th') {
  const existing = Array.isArray(ep?.ab_titles)
    ? ep.ab_titles.map((t) => String(t || '').trim()).filter(Boolean)
    : [];
  const baseTitle = String(ep?.title || ep?.cover?.title || ep?.episode_id || 'Story').trim();
  const subtitle = String(ep?.cover?.subtitle || '').trim();
  const kw = String(ep?.scenes?.[0]?.on_screen_keyword || '').trim();

  const candidates =
    lang === 'th'
      ? [
          baseTitle,
          subtitle ? `${baseTitle} (${subtitle})` : `ความจริงเบื้องหลัง: ${baseTitle}`,
          kw ? `${kw}: ทำไม '${baseTitle}' ถึงเป็นเรื่องที่คนยังพูดถึง?` : `เบื้องลึกที่คุณอาจไม่เคยรู้เกี่ยวกับ ${baseTitle}`,
        ]
      : [
          baseTitle,
          `The Untold Truth Behind ${baseTitle}`,
          kw ? `${kw}: What Really Happened in ${baseTitle}?` : `Why ${baseTitle} Still Baffles Everyone`,
        ];

  const merged = [...existing];
  for (const c of candidates) {
    if (c && !merged.includes(c)) merged.push(c);
  }
  return merged.slice(0, 3);
}

export function buildHashtagsString(ep, lang = 'th') {
  const themeId = ep?.theme_id || 'mystery_25d';
  const themeSet = THEME_TAGS[themeId]?.[lang] || THEME_TAGS.mystery_25d[lang];
  const baseTags = PLATFORM_TAGS[lang] || PLATFORM_TAGS.th;
  const kwTag = sanitizeTag(ep?.scenes?.[0]?.on_screen_keyword);
  const all = [...themeSet, ...(kwTag ? [kwTag] : []), ...baseTags];
  return [...new Set(all)].join(' ');
}

export function buildYoutubeDescription(ep, lang = 'th', hashtagsStr = '') {
  const scenes = Array.isArray(ep?.scenes) ? ep.scenes : [];
  const abTitles = normalizeAbTitles(ep, lang);
  const hook = trimSentence(scenes[0]?.narration || '', 200);
  const outro = scenes.length > 1 ? trimSentence(scenes[scenes.length - 1]?.narration || '', 160) : '';
  const tags = hashtagsStr || buildHashtagsString(ep, lang);
  const sources = Array.isArray(ep?.sources) ? ep.sources.filter((s) => s && (s.title || s.url)) : [];

  const parts = [];
  if (hook) parts.push(hook);
  if (outro && outro !== hook) parts.push(outro);

  parts.push(
    lang === 'th'
      ? `📌 ชื่อเรื่อง: ${abTitles[0]}\n💬 คิดเห็นยังไงกับเรื่องนี้ คอมเมนต์พูดคุยกันด้านล่างได้เลยครับ/ค่ะ!`
      : `📌 Episode: ${abTitles[0]}\n💬 What do you think really happened? Share your thoughts in the comments!`,
  );

  if (sources.length > 0) {
    const srcHeader = lang === 'th' ? '📚 แหล่งข้อมูลอ้างอิง:' : '📚 Sources & References:';
    const srcLines = sources.slice(0, 5).map((s) => `- ${s.title || s.url}${s.url ? ` (${s.url})` : ''}`);
    parts.push(`${srcHeader}\n${srcLines.join('\n')}`);
  }

  parts.push(tags);
  return parts.join('\n\n').trim();
}

export function buildDefaultPostPack(ep, lang = 'th') {
  const scenes = Array.isArray(ep?.scenes) ? ep.scenes : [];
  const ab_titles = normalizeAbTitles(ep, lang);
  const post_title = String(ep?.post_title || '').trim() || ab_titles[0] || String(ep?.title || 'Story');
  const post_hashtags = String(ep?.post_hashtags || '').trim() || buildHashtagsString(ep, lang);

  const hook = trimSentence(scenes[0]?.narration || ep?.cover?.subtitle || post_title, 150);
  const lastLine = scenes.length > 1 ? trimSentence(scenes[scenes.length - 1]?.narration || '', 120) : '';
  const cta =
    lang === 'th'
      ? '👇 คอมเมนต์บอกหน่อยว่าคุณคิดยังไงกับเรื่องนี้! กดติดตามไว้จะได้ไม่พลาดตอนหน้า'
      : '👇 Drop your thoughts in the comments & follow for the next story!';

  const generatedShortCaption = [hook, lastLine && lastLine !== hook ? lastLine : '', cta]
    .filter(Boolean)
    .join('\n\n')
    .trim();

  const post_caption = String(ep?.post_caption || '').trim() || generatedShortCaption;
  const youtube_description = buildYoutubeDescription(ep, lang, post_hashtags);

  return {
    ab_titles,
    post_title,
    post_caption,
    youtube_description,
    post_hashtags,
  };
}
