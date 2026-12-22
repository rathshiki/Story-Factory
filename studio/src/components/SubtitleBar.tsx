import React, {useMemo} from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from '../fonts';
import {BRAND_PALETTE, SubtitleCue, THEME_PALETTES, ThemeId} from '../types';

interface SubtitleBarProps {
  subtitles: SubtitleCue[];
  lang: 'th' | 'en';
  isVertical: boolean;
  showSubtitles: boolean;
  themeId?: ThemeId;
}

interface WordToken {
  text: string;
  weight: number;
}

function tokenizeCue(text: string, lang: 'th' | 'en'): WordToken[] {
  const clean = text.trim();
  if (!clean) return [];

  if (lang === 'en') {
    const words = clean.split(/\s+/).filter(Boolean);
    return words.map((w) => ({text: `${w} `, weight: Math.max(1, w.length)}));
  }

  // Use Intl.Segmenter for Thai word segmentation when available
  try {
    const SegmenterCtor = (Intl as unknown as {Segmenter?: new (l: string, o: {granularity: string}) => {segment: (s: string) => Iterable<{segment: string}>}}).Segmenter;
    if (SegmenterCtor) {
      const seg = new SegmenterCtor('th', {granularity: 'word'});
      const tokens: WordToken[] = [];
      for (const part of seg.segment(clean)) {
        const s = part.segment;
        if (!s) continue;
        // Merge tiny punctuation/spaces into previous token
        if (/^[\s.,!?…:;]+$/.test(s) && tokens.length > 0) {
          tokens[tokens.length - 1].text += s;
        } else {
          tokens.push({text: s, weight: Math.max(1, s.trim().length)});
        }
      }
      if (tokens.length > 0) return tokens;
    }
  } catch {
    // Fallback below
  }

  return clean.split(/\s+/).filter(Boolean).map((w) => ({text: `${w} `, weight: Math.max(1, w.length)}));
}

export const SubtitleBar: React.FC<SubtitleBarProps> = ({
  subtitles,
  lang,
  isVertical,
  showSubtitles,
  themeId = 'mystery_25d',
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const currentMs = (frame / fps) * 1000;
  const active = showSubtitles && subtitles?.length
    ? subtitles.find((s) => currentMs >= s.start_ms && currentMs <= s.end_ms)
    : undefined;

  const tokens = useMemo(
    () => (active ? tokenizeCue(active.text, lang) : []),
    [active?.text, lang],
  );

  if (!active || tokens.length === 0) {
    return null;
  }

  const cueStartMs = active.start_ms;
  const cueDurMs = Math.max(250, active.end_ms - active.start_ms);
  const progress = Math.min(0.999, Math.max(0, (currentMs - cueStartMs) / cueDurMs));

  // Determine active word index proportional to character weights
  const totalWeight = tokens.reduce((acc, t) => acc + t.weight, 0);
  const targetWeight = progress * totalWeight;
  let accum = 0;
  let activeWordIdx = 0;
  for (let i = 0; i < tokens.length; i++) {
    accum += tokens[i].weight;
    if (targetWeight <= accum) {
      activeWordIdx = i;
      break;
    }
  }

  const cueFrameStart = (cueStartMs / 1000) * fps;
  const cuePop = spring({
    frame: Math.max(0, frame - cueFrameStart),
    fps,
    config: {damping: 13, stiffness: 210, mass: 0.55},
  });
  const containerScale = interpolate(cuePop, [0, 1], [0.92, 1]);
  const translateY = interpolate(cuePop, [0, 1], [10, 0]);

  const isLightTheme =
    themeId === 'kid_doodle' ||
    themeId === 'stick_figure' ||
    themeId === 'manga_bw' ||
    themeId === 'history_map';
  const isMemeTheme = themeId === 'comic_meme';

  const boxStyle: React.CSSProperties =
    themeId === 'kid_doodle'
      ? {
          background: '#FFFFFF',
          border: `3.5px solid ${THEME_PALETTES.kid_doodle.ink}`,
          borderRadius: 14,
          boxShadow: `6px 6px 0px ${THEME_PALETTES.kid_doodle.yellow}`,
        }
      : themeId === 'stick_figure'
        ? {
            background: '#FFFFFF',
            border: `3.5px solid ${THEME_PALETTES.stick_figure.ink}`,
            borderRadius: 12,
            boxShadow: `6px 6px 0px ${THEME_PALETTES.stick_figure.accentSecondary}`,
          }
        : themeId === 'manga_bw'
          ? {
              background: '#FFFFFF',
              border: `4px solid ${THEME_PALETTES.manga_bw.ink}`,
              borderRadius: 2,
              boxShadow: `7px 7px 0px ${THEME_PALETTES.manga_bw.ink}`,
            }
          : themeId === 'stick_horror'
            ? {
                background: 'rgba(11, 20, 24, 0.92)',
                border: `1.5px solid ${THEME_PALETTES.stick_horror.accentSecondary}`,
                borderLeft: `6px solid ${THEME_PALETTES.stick_horror.accentPrimary}`,
                borderRadius: 10,
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.8)',
              }
            : themeId === 'motion_explainer'
              ? {
                background: 'rgba(18, 22, 30, 0.94)',
                border: `2px solid ${THEME_PALETTES.motion_explainer.yellow}`,
                borderRadius: 12,
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.75)',
              }
            : isMemeTheme
              ? {
                  background: 'transparent',
                  border: 'none',
                  boxShadow: 'none',
                }
              : themeId === 'history_map'
                ? {
                    background: THEME_PALETTES.history_map.card,
                    border: `3.5px solid ${THEME_PALETTES.history_map.ink}`,
                    borderLeft: `8px solid ${THEME_PALETTES.history_map.crimson}`,
                    borderRadius: 12,
                    boxShadow: '0 12px 30px rgba(47, 38, 29, 0.28)',
                  }
                : {
                  background: 'rgba(10, 13, 20, 0.92)',
                  border: `1px solid rgba(212, 158, 53, 0.45)`,
                  borderLeft: `5px solid ${BRAND_PALETTE.redString}`,
                  borderRadius: 10,
                  boxShadow: '0 14px 38px rgba(0, 0, 0, 0.72)',
                };

  const baseColor = isMemeTheme
    ? '#FFFFFF'
    : isLightTheme
      ? '#141414'
      : BRAND_PALETTE.mainText;

  const activeWordColor =
    themeId === 'stick_horror'
      ? THEME_PALETTES.stick_horror.highlight
      : themeId === 'motion_explainer'
          ? THEME_PALETTES.motion_explainer.yellow
      : themeId === 'comic_meme'
        ? THEME_PALETTES.comic_meme.yellow
        : themeId === 'kid_doodle'
          ? THEME_PALETTES.kid_doodle.red
          : themeId === 'stick_figure'
            ? THEME_PALETTES.stick_figure.accentPrimary
            : themeId === 'manga_bw'
              ? THEME_PALETTES.manga_bw.accentCrimson
              : themeId === 'history_map'
                ? THEME_PALETTES.history_map.crimson
                : BRAND_PALETTE.amberGlow;

  return (
    <div
      style={{
        position: 'absolute',
        left: isVertical ? 56 : 140,
        right: isVertical ? 56 : 140,
        bottom: isVertical ? 225 : 58,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 40,
        opacity: cuePop,
        transform: `translateY(${translateY}px) scale(${containerScale})`,
      }}
    >
      <div
        style={{
          ...boxStyle,
          padding: isMemeTheme ? '6px 14px' : isVertical ? '16px 26px' : '14px 30px',
          maxWidth: isVertical ? '100%' : 1280,
        }}
      >
        <div
          style={{
            fontFamily: lang === 'th' ? FONTS.th : FONTS.en,
            fontSize: isMemeTheme ? (isVertical ? 50 : 46) : isVertical ? 40 : 38,
            fontWeight: 800,
            lineHeight: 1.38,
            textAlign: 'center',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            WebkitTextStroke: isMemeTheme ? '3px #111111' : undefined,
            textShadow: isMemeTheme
              ? '0 4px 0 #111111, 0 8px 16px rgba(0,0,0,0.45)'
              : isLightTheme
                ? 'none'
                : '0 2px 10px rgba(0,0,0,0.9)',
            letterSpacing: lang === 'en' ? '0.01em' : '0em',
          }}
        >
          {tokens.map((tok, i) => {
            const isCurrent = i === activeWordIdx;
            const isSpoken = i < activeWordIdx;
            return (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  whiteSpace: 'pre',
                  color: isCurrent ? activeWordColor : baseColor,
                  opacity: isCurrent || isSpoken ? 1 : 0.72,
                  transform: isCurrent ? 'scale(1.08) translateY(-2px)' : 'scale(1)',
                  backgroundColor:
                    isCurrent && themeId === 'kid_doodle'
                      ? 'rgba(255, 224, 102, 0.75)'
                      : 'transparent',
                  borderRadius: 6,
                }}
              >
                {tok.text}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};
