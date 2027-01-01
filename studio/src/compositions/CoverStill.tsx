import React from 'react';
import {Img, staticFile, useVideoConfig} from 'remotion';
import {RedStringOverlay} from '../components/RedStringOverlay';
import {FONTS, resolveFontFamily} from '../fonts';
import {BRAND_PALETTE, EpisodeProps, THEME_PALETTES, ThemeId} from '../types';

const resolveImg = (src?: string): string | null => {
  if (!src) return null;
  if (src.startsWith('http://') || src.startsWith('https://')) return src;
  return staticFile(src.replace(/^\/+/, ''));
};

export const CoverStill: React.FC<EpisodeProps> = (props) => {
  const {width, height} = useVideoConfig();
  const isVertical = height > width;
  const themeId: ThemeId = props.theme_id || 'mystery_25d';
  const headlineFont = resolveFontFamily(props.text_style?.headline_font, props.lang || 'th');
  const headlineScale =
    props.text_style?.headline_size === 'sm'
      ? 0.85
      : props.text_style?.headline_size === 'lg'
        ? 1.18
        : props.text_style?.headline_size === 'xl'
          ? 1.3
          : 1;
  const customHeadlineColor = String(props.text_style?.headline_color || '').trim();
  const customHeadlineBg = String(props.text_style?.headline_bg_color || '').trim();
  const cover = props.cover || {
    title: props.title || 'CASE FILE',
    subtitle: '',
    topic_badge: 'STORY VIDEO FACTORY',
  };

  // Use real captured video/clip screenshot for all themes when cover.background_image is supplied.
  const shotBgSrc = resolveImg(cover.background_image);
  if (shotBgSrc && themeId !== 'mystery_25d' && themeId !== 'realistic_ai_video') {
    const themeAccentMap: Record<ThemeId, {accent: string; badgeText: string; surface: string}> = {
      mystery_25d: {accent: BRAND_PALETTE.redString, badgeText: '#FFFFFF', surface: '#0E121A'},
      realistic_ai_video: {accent: THEME_PALETTES.realistic_ai_video.accentPrimary, badgeText: '#111827', surface: '#0B0F19'},
      kid_doodle: {accent: THEME_PALETTES.kid_doodle.yellow, badgeText: '#1E293B', surface: '#1E293B'},
      stick_figure: {accent: THEME_PALETTES.stick_figure.accentPrimary, badgeText: '#FFFFFF', surface: '#18181B'},
      stick_horror: {accent: THEME_PALETTES.stick_horror.accentPrimary, badgeText: '#FFFFFF', surface: '#07090D'},
      manga_bw: {accent: THEME_PALETTES.manga_bw.accentCrimson, badgeText: '#FFFFFF', surface: '#111111'},
      motion_explainer: {accent: THEME_PALETTES.motion_explainer.yellow, badgeText: '#0F172A', surface: '#0B1120'},
      comic_meme: {accent: THEME_PALETTES.comic_meme.yellow, badgeText: '#111111', surface: '#18181B'},
      history_map: {accent: THEME_PALETTES.history_map.crimson, badgeText: '#FFF8EB', surface: '#1E1912'},
      blocky_3d: {accent: THEME_PALETTES.blocky_3d.yellow, badgeText: '#0F172A', surface: '#0F172A'},
      claymation_3d: {accent: THEME_PALETTES.claymation_3d.coral, badgeText: '#FFFFFF', surface: '#292524'},
      pixel_retro: {accent: THEME_PALETTES.pixel_retro.gold, badgeText: '#020617', surface: '#0F172A'},
      vhs_analog: {accent: THEME_PALETTES.vhs_analog.red, badgeText: '#FFFFFF', surface: '#050709'},
    };
    const styleCfg = themeAccentMap[themeId] || themeAccentMap.motion_explainer;
    return (
      <div
        style={{
          width,
          height,
          position: 'relative',
          backgroundColor: styleCfg.surface,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          padding: isVertical ? '76px 56px 96px' : '52px 72px',
          fontFamily: headlineFont,
        }}
      >
        <Img
          src={shotBgSrc}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(8,10,16,0.48) 0%, rgba(8,10,16,0.08) 38%, rgba(8,10,16,0.72) 72%, rgba(8,10,16,0.94) 100%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: isVertical ? 20 : 18,
            border: `3px solid ${styleCfg.accent}`,
            borderRadius: 16,
            opacity: 0.72,
            pointerEvents: 'none',
          }}
        />
        {cover.topic_badge && (
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              alignSelf: 'flex-start',
              backgroundColor: customHeadlineBg || styleCfg.accent,
              color: styleCfg.badgeText,
              padding: isVertical ? '10px 24px' : '8px 20px',
              borderRadius: 999,
              fontFamily: FONTS.evidence,
              fontSize: isVertical ? 26 : 22,
              fontWeight: 800,
              letterSpacing: '0.08em',
              marginBottom: 18,
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            }}
          >
            {cover.topic_badge}
          </div>
        )}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            color: customHeadlineColor || '#FFFFFF',
            fontFamily: headlineFont,
            fontSize: Math.round((isVertical ? 68 : 64) * headlineScale),
            fontWeight: 800,
            lineHeight: 1.18,
            textShadow: '0 6px 26px rgba(0,0,0,0.92), 0 2px 6px rgba(0,0,0,0.95)',
            maxWidth: '94%',
          }}
        >
          {cover.title}
        </div>
        {cover.subtitle && (
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              marginTop: 14,
              color: '#F1F5F9',
              fontFamily: headlineFont,
              fontSize: Math.round((isVertical ? 32 : 28) * headlineScale),
              fontWeight: 600,
              lineHeight: 1.32,
              borderLeft: `6px solid ${customHeadlineBg || styleCfg.accent}`,
              paddingLeft: 18,
              textShadow: '0 3px 14px rgba(0,0,0,0.9)',
              maxWidth: '90%',
            }}
          >
            {cover.subtitle}
          </div>
        )}
      </div>
    );
  }

  // --- Theme 2: Kid Doodle Cover ---
  if (themeId === 'kid_doodle') {
    const P = THEME_PALETTES.kid_doodle;
    const lineSpacing = isVertical ? 72 : 64;
    const lineCount = Math.ceil(height / lineSpacing);
    const marginX = isVertical ? 105 : 145;
    return (
      <div style={{width, height, backgroundColor: P.background, position: 'relative', overflow: 'hidden'}}>
        <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
          {Array.from({length: lineCount}).map((_, i) => (
            <line key={i} x1={0} y1={(i + 1) * lineSpacing} x2={width} y2={(i + 1) * lineSpacing} stroke={P.paperLine} strokeWidth={2} />
          ))}
          <line x1={marginX} y1={0} x2={marginX} y2={height} stroke={P.marginLine} strokeWidth={4} />
          {/* Playful Doodle Star & Question Mark */}
          <circle cx={isVertical ? 820 : 1620} cy={isVertical ? 320 : 280} r={105} fill={P.yellow} stroke={P.ink} strokeWidth={7} />
          <text x={isVertical ? 820 : 1620} y={isVertical ? 360 : 320} textAnchor="middle" fontSize="130" fontWeight="800" fill={P.red} fontFamily={FONTS.en}>!</text>
          <path d={isVertical ? 'M 180 420 Q 260 320 350 410 T 520 400' : 'M 1180 680 Q 1340 580 1510 690 T 1790 660'} fill="none" stroke={P.teal} strokeWidth={12} strokeLinecap="round" />
        </svg>

        <div
          style={{
            position: 'absolute',
            left: marginX + 50,
            right: isVertical ? 80 : 520,
            top: isVertical ? '48%' : '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 26,
          }}
        >
          <div style={{backgroundColor: P.red, color: '#FFF', fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontWeight: 800, fontSize: isVertical ? 30 : 26, padding: '10px 24px', borderRadius: 14, border: `4px solid ${P.ink}`, boxShadow: `6px 6px 0px ${P.ink}`}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 82 : 84, fontWeight: 800, lineHeight: 1.18, color: P.ink, backgroundColor: P.yellow, padding: '12px 22px', borderRadius: 16, border: `5px solid ${P.ink}`, boxShadow: `10px 10px 0px ${P.teal}`}}>
            {cover.title}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 36 : 34, fontWeight: 700, color: P.ink}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 3b: Gritty Stick Horror Cover ---
  if (themeId === 'stick_horror') {
    const P = THEME_PALETTES.stick_horror;
    return (
      <div style={{width, height, backgroundColor: P.background, position: 'relative', overflow: 'hidden'}}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(circle at 68% 45%, #1A3A3A 0%, #0B1418 60%, #05080A 100%)',
          }}
        />
        <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
          <g transform={`translate(${isVertical ? 540 : 1460}, ${isVertical ? 500 : 540}) scale(${isVertical ? 1.85 : 1.9})`}>
            <line x1={0} y1={-105} x2={0} y2={15} stroke="#070B0E" strokeWidth={13} strokeLinecap="round" />
            <path d="M 0 -82 Q -36 -40 -52 12" fill="none" stroke="#070B0E" strokeWidth={11} strokeLinecap="round" />
            <path d="M 0 -82 Q 36 -40 52 12" fill="none" stroke="#070B0E" strokeWidth={11} strokeLinecap="round" />
            <line x1={0} y1={15} x2={-28} y2={125} stroke="#070B0E" strokeWidth={12} strokeLinecap="round" />
            <line x1={0} y1={15} x2={28} y2={125} stroke="#070B0E" strokeWidth={12} strokeLinecap="round" />
            <circle cx={0} cy={-148} r={42} fill="#E2E8F0" stroke="#070B0E" strokeWidth={9} />
            <circle cx={-13} cy={-152} r={5} fill="#070B0E" />
            <circle cx={13} cy={-152} r={5} fill="#070B0E" />
            <circle cx={0} cy={-148} r={66} fill="none" stroke={P.accentPrimary} strokeWidth={4} strokeDasharray="10 8" opacity={0.75} />
          </g>
        </svg>

        <div
          style={{
            position: 'absolute',
            left: isVertical ? 72 : 94,
            right: isVertical ? 72 : 760,
            bottom: isVertical ? 135 : undefined,
            top: isVertical ? undefined : '50%',
            transform: isVertical ? undefined : 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 22,
          }}
        >
          <div style={{backgroundColor: P.accentPrimary, color: '#FFF', fontFamily: FONTS.label, fontWeight: 700, fontSize: isVertical ? 28 : 24, padding: '10px 22px', borderRadius: 6}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 78 : 78, fontWeight: 800, lineHeight: 1.18, color: P.mainText}}>
            {cover.title}
          </div>
          <div style={{width: 150, height: 6, backgroundColor: P.highlight}} />
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 36 : 32, fontWeight: 600, color: P.accentSecondary}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 3: Stick Figure Cover ---
  if (themeId === 'stick_figure') {
    const P = THEME_PALETTES.stick_figure;
    return (
      <div style={{width, height, backgroundColor: P.background, position: 'relative', overflow: 'hidden'}}>
        <div style={{position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(20,20,20,0.12) 2px, transparent 2px)', backgroundSize: '42px 42px'}} />
        {/* Clean Stickman Graphic on Right / Top */}
        <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
          <g transform={`translate(${isVertical ? 540 : 1480}, ${isVertical ? 580 : 580}) scale(${isVertical ? 1.85 : 1.85})`}>
            <ellipse cx={0} cy={130} rx={65} ry={12} fill="rgba(20,20,20,0.12)" />
            <line x1={0} y1={-105} x2={0} y2={0} stroke={P.ink} strokeWidth={10} strokeLinecap="round" />
            <polyline points="0,-90 -48,-62 -74,-115" fill="none" stroke={P.ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="0,-90 48,-62 84,-104" fill="none" stroke={P.ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="0,0 -24,62 -32,124" fill="none" stroke={P.ink} strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="0,0 24,62 32,124" fill="none" stroke={P.ink} strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={0} cy={-150} r={42} fill={P.surface} stroke={P.ink} strokeWidth={9.5} />
            <circle cx={-12} cy={-156} r={5} fill={P.ink} />
            <circle cx={12} cy={-156} r={5} fill={P.ink} />
            <path d="M -12 -138 Q 0 -128 12 -138" fill="none" stroke={P.accentPrimary} strokeWidth={5} strokeLinecap="round" />
            {/* Lightbulb */}
            <circle cx={105} cy={-150} r={40} fill={P.highlight} stroke={P.ink} strokeWidth={5} />
            <text x={105} y={-136} textAnchor="middle" fontSize="40" fontWeight="800" fill={P.ink} fontFamily={FONTS.en}>!</text>
          </g>
        </svg>

        <div
          style={{
            position: 'absolute',
            left: isVertical ? 74 : 96,
            right: isVertical ? 74 : 760,
            bottom: isVertical ? 150 : undefined,
            top: isVertical ? undefined : '50%',
            transform: isVertical ? undefined : 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 24,
          }}
        >
          <div style={{backgroundColor: P.accentSecondary, color: '#FFF', fontFamily: FONTS.label, fontWeight: 700, fontSize: isVertical ? 28 : 24, padding: '10px 22px', borderRadius: 8, border: `3px solid ${P.ink}`}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 78 : 80, fontWeight: 800, lineHeight: 1.18, color: P.ink}}>
            {cover.title}
          </div>
          <div style={{width: 140, height: 8, backgroundColor: P.accentPrimary}} />
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 36 : 32, fontWeight: 600, color: P.muted}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 5: Manga Black & White Cover ---
  if (themeId === 'manga_bw') {
    const P = THEME_PALETTES.manga_bw;
    const cx = isVertical ? 540 : 1420;
    const cy = isVertical ? 520 : 540;
    return (
      <div style={{width, height, backgroundColor: P.background, position: 'relative', overflow: 'hidden'}}>
        {/* Halftone Screentone Grid */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `radial-gradient(${P.ink} 1.5px, transparent 1.5px)`,
            backgroundSize: '14px 14px',
            opacity: 0.14,
          }}
        />
        {/* Speed Lines & Manga Silhouette Panel */}
        <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
          {Array.from({length: 40}).map((_, i) => {
            const angle = (i / 40) * Math.PI * 2;
            return (
              <line
                key={i}
                x1={cx + Math.cos(angle) * 260}
                y1={cy + Math.sin(angle) * 260}
                x2={cx + Math.cos(angle) * Math.max(width, height)}
                y2={cy + Math.sin(angle) * Math.max(width, height)}
                stroke={P.ink}
                strokeWidth={i % 3 === 0 ? 5 : 2}
                opacity={0.35}
              />
            );
          })}
          <g transform={`translate(${cx}, ${cy}) scale(${isVertical ? 1.45 : 1.55})`}>
            <rect x={-190} y={-210} width={380} height={420} fill={P.surface} stroke={P.ink} strokeWidth={10} />
            <polygon points="-190,100 190,-60 190,210 -190,210" fill={P.ink} />
            <circle cx={0} cy={-40} r={54} fill={P.ink} />
            <path d="M -95 160 L -70 25 Q 0 -10 70 25 L 95 160 Z" fill={P.ink} />
            <polygon points="-26,-46 -8,-38 -22,-32" fill="#FFFFFF" />
            <polygon points="26,-46 8,-38 22,-32" fill="#FFFFFF" />
          </g>
        </svg>

        <div
          style={{
            position: 'absolute',
            left: isVertical ? 72 : 92,
            right: isVertical ? 72 : 800,
            bottom: isVertical ? 130 : undefined,
            top: isVertical ? undefined : '50%',
            transform: isVertical ? undefined : 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 24,
          }}
        >
          <div style={{backgroundColor: P.ink, color: P.surface, fontFamily: FONTS.sfx, fontWeight: 700, fontSize: isVertical ? 28 : 24, padding: '10px 22px', border: `4px solid ${P.surface}`, boxShadow: `6px 6px 0px ${P.accentCrimson}`}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 80 : 80, fontWeight: 800, lineHeight: 1.15, color: P.ink, backgroundColor: P.surface, padding: '14px 24px', border: `6px solid ${P.ink}`, boxShadow: `12px 12px 0px ${P.ink}`}}>
            {cover.title}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 36 : 32, fontWeight: 700, color: P.ink, backgroundColor: 'rgba(255,255,255,0.9)', padding: '6px 14px'}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 6: Motion Explainer Cover (Ref 5) ---
  if (themeId === 'motion_explainer') {
    const P = THEME_PALETTES.motion_explainer;
    return (
      <div style={{width, height, backgroundColor: P.background, position: 'relative', overflow: 'hidden'}}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `linear-gradient(rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.08) 1px, transparent 1px)`,
            backgroundSize: '56px 56px',
          }}
        />
        <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
          <rect
            x={isVertical ? 140 : 1040}
            y={isVertical ? 260 : 210}
            width={isVertical ? 800 : 760}
            height={isVertical ? 540 : 660}
            rx={28}
            fill={P.surface}
            stroke={P.orange}
            strokeWidth={8}
            strokeDasharray="24 14"
          />
          <circle cx={isVertical ? 380 : 1260} cy={isVertical ? 520 : 540} r={95} fill="rgba(34,197,94,0.2)" stroke={P.green} strokeWidth={8} />
          <text x={isVertical ? 380 : 1260} y={isVertical ? 550 : 570} textAnchor="middle" fontSize="92" fontWeight="800" fill={P.green} fontFamily={FONTS.en}>✓</text>
          <circle cx={isVertical ? 700 : 1580} cy={isVertical ? 520 : 540} r={95} fill="rgba(239,68,68,0.2)" stroke={P.red} strokeWidth={8} />
          <text x={isVertical ? 700 : 1580} y={isVertical ? 550 : 570} textAnchor="middle" fontSize="92" fontWeight="800" fill={P.red} fontFamily={FONTS.en}>✕</text>
        </svg>

        <div
          style={{
            position: 'absolute',
            left: isVertical ? 72 : 92,
            right: isVertical ? 72 : 940,
            bottom: isVertical ? 150 : undefined,
            top: isVertical ? undefined : '50%',
            transform: isVertical ? undefined : 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 24,
          }}
        >
          <div style={{backgroundColor: P.yellow, color: P.background, fontFamily: FONTS.label, fontWeight: 800, fontSize: isVertical ? 28 : 24, padding: '10px 22px', borderRadius: 10}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 80 : 78, fontWeight: 800, lineHeight: 1.15, color: P.mainText}}>
            {cover.title}
          </div>
          <div style={{width: 140, height: 8, backgroundColor: P.orange}} />
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 36 : 32, fontWeight: 600, color: P.mutedText}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 7: Comic Meme Cover (Ref 3 & 4) ---
  if (themeId === 'comic_meme') {
    const P = THEME_PALETTES.comic_meme;
    const cx = isVertical ? 540 : 1420;
    const cy = isVertical ? 560 : 560;
    return (
      <div style={{width, height, backgroundColor: P.chaosBg, position: 'relative', overflow: 'hidden'}}>
        <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
          <g transform={`translate(${cx}, ${cy}) scale(${isVertical ? 1.75 : 1.75})`}>
            <ellipse cx={0} cy={-40} rx={100} ry={82} fill="#FFFFFF" stroke={P.ink} strokeWidth={10} />
            <ellipse cx={-28} cy={-50} rx={28} ry={32} fill="#FFFFFF" stroke={P.ink} strokeWidth={7} />
            <ellipse cx={28} cy={-50} rx={28} ry={32} fill="#FFFFFF" stroke={P.ink} strokeWidth={7} />
            <circle cx={-24} cy={-48} r={6} fill={P.ink} />
            <circle cx={24} cy={-48} r={6} fill={P.ink} />
            <ellipse cx={0} cy={4} rx={22} ry={24} fill={P.red} stroke={P.ink} strokeWidth={7} />
            <path d="M -54 52 L 54 52 L 62 140 L -62 140 Z" fill="#FFFFFF" stroke={P.ink} strokeWidth={10} />
            <polygon points="0,56 -12,80 0,130 12,80" fill={P.ink} />
          </g>
        </svg>

        <div
          style={{
            position: 'absolute',
            left: isVertical ? 72 : 92,
            right: isVertical ? 72 : 820,
            bottom: isVertical ? 140 : undefined,
            top: isVertical ? undefined : '50%',
            transform: isVertical ? undefined : 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 24,
          }}
        >
          <div style={{backgroundColor: P.red, color: '#FFF', fontFamily: FONTS.caption, fontWeight: 800, fontSize: isVertical ? 28 : 24, padding: '10px 22px', border: `4px solid ${P.ink}`, boxShadow: `6px 6px 0px ${P.ink}`}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 82 : 80, fontWeight: 800, lineHeight: 1.14, color: P.ink, backgroundColor: '#FFFFFF', padding: '14px 24px', border: `6px solid ${P.ink}`, boxShadow: `12px 12px 0px ${P.ink}`}}>
            {cover.title}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 36 : 32, fontWeight: 800, color: P.red}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 8: Historical Strategy Map Cover ---
  if (themeId === 'history_map') {
    const P = THEME_PALETTES.history_map;
    return (
      <div style={{width, height, backgroundColor: P.background, position: 'relative', overflow: 'hidden'}}>
        <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
          <rect x={0} y={0} width={width} height={height} fill={P.land} />
          <path d={`M ${width * 0.58} 0 Q ${width * 0.64} ${height * 0.5} ${width * 0.54} ${height}`} fill="none" stroke={P.water} strokeWidth={70} />
          <rect
            x={isVertical ? 240 : 1140}
            y={isVertical ? 250 : 250}
            width={isVertical ? 600 : 540}
            height={isVertical ? 400 : 420}
            rx={60}
            fill="#D49A7A"
            stroke={P.ink}
            strokeWidth={8}
          />
          <ellipse
            cx={isVertical ? 540 : 1410}
            cy={isVertical ? 450 : 460}
            rx={isVertical ? 360 : 350}
            ry={isVertical ? 260 : 280}
            fill="none"
            stroke={P.crimson}
            strokeWidth={9}
            strokeDasharray="24 14"
          />
          <path
            d={isVertical ? 'M 180 210 Q 340 280 460 350' : 'M 980 210 Q 1160 290 1280 380'}
            fill="none"
            stroke={P.crimson}
            strokeWidth={12}
            strokeLinecap="round"
          />
        </svg>

        <div
          style={{
            position: 'absolute',
            left: isVertical ? 72 : 92,
            right: isVertical ? 72 : 860,
            bottom: isVertical ? 140 : undefined,
            top: isVertical ? undefined : '50%',
            transform: isVertical ? undefined : 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 24,
          }}
        >
          <div style={{backgroundColor: P.crimson, color: '#FFF', fontFamily: FONTS.label, fontWeight: 800, fontSize: isVertical ? 28 : 24, padding: '10px 22px', border: `3.5px solid ${P.ink}`, borderRadius: 8}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 78 : 76, fontWeight: 800, lineHeight: 1.15, color: P.ink, backgroundColor: P.card, padding: '16px 26px', border: `5px solid ${P.ink}`, borderRadius: 16, boxShadow: '0 14px 32px rgba(47,38,29,0.28)'}}>
            {cover.title}
          </div>
          <div style={{fontFamily: props.lang === 'th' ? FONTS.th : FONTS.en, fontSize: isVertical ? 34 : 30, fontWeight: 700, color: P.ink, backgroundColor: 'rgba(244,239,226,0.9)', padding: '6px 14px', borderRadius: 8}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 9: Blocky 3D (Roblox / Minecraft Vibes) Cover ---
  if (themeId === 'blocky_3d') {
    const P = THEME_PALETTES.blocky_3d;
    return (
      <div
        style={{
          width,
          height,
          position: 'relative',
          overflow: 'hidden',
          background: `linear-gradient(180deg, ${P.background} 0%, ${P.skyBottom} 68%, ${P.ground} 68%, #16A34A 100%)`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: isVertical ? 64 : 92,
            right: isVertical ? 64 : 180,
            top: isVertical ? '48%' : '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 22,
          }}
        >
          <div style={{backgroundColor: customHeadlineBg || P.yellow, color: P.ink, fontFamily: FONTS.label, fontWeight: 900, fontSize: isVertical ? 28 : 24, padding: '10px 22px', border: `4px solid ${P.ink}`, boxShadow: `6px 6px 0px ${P.ink}`}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 78 : 76) * headlineScale), fontWeight: 800, lineHeight: 1.15, color: customHeadlineColor || '#FFFFFF', backgroundColor: P.surface, padding: '18px 28px', border: `5px solid ${P.ink}`, boxShadow: `12px 12px 0px ${P.yellow}`}}>
            {cover.title}
          </div>
          <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 36 : 32) * headlineScale), fontWeight: 700, color: P.ink, backgroundColor: P.yellow, padding: '8px 18px', border: `3.5px solid ${P.ink}`}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 10: Claymation 3D Cover ---
  if (themeId === 'claymation_3d') {
    const P = THEME_PALETTES.claymation_3d;
    return (
      <div
        style={{
          width,
          height,
          position: 'relative',
          overflow: 'hidden',
          background: `radial-gradient(circle at 50% 35%, ${P.wall} 0%, ${P.background} 72%, ${P.table} 100%)`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: isVertical ? 64 : 92,
            right: isVertical ? 64 : 180,
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 22,
          }}
        >
          <div style={{backgroundColor: customHeadlineBg || P.coral, color: '#FFF', fontFamily: FONTS.label, fontWeight: 800, fontSize: isVertical ? 28 : 24, padding: '10px 24px', border: `4px solid ${P.ink}`, borderRadius: 24, boxShadow: `0 6px 0 ${P.ink}`}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 76 : 74) * headlineScale), fontWeight: 800, lineHeight: 1.15, color: customHeadlineColor || P.ink, backgroundColor: '#FFFFFF', padding: '18px 28px', border: `5px solid ${P.ink}`, borderRadius: 32, boxShadow: `0 12px 0 ${P.teal}`}}>
            {cover.title}
          </div>
          <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 34 : 30) * headlineScale), fontWeight: 700, color: '#FFF', backgroundColor: P.teal, padding: '8px 18px', borderRadius: 18, border: `3.5px solid ${P.ink}`}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 11: 8-Bit Pixel Retro Cover ---
  if (themeId === 'pixel_retro') {
    const P = THEME_PALETTES.pixel_retro;
    return (
      <div
        style={{
          width,
          height,
          position: 'relative',
          overflow: 'hidden',
          background: `linear-gradient(180deg, ${P.ink} 0%, ${P.background} 55%, ${P.dirt} 100%)`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: isVertical ? 64 : 92,
            right: isVertical ? 64 : 180,
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 22,
          }}
        >
          <div style={{backgroundColor: customHeadlineBg || P.pink, color: '#FFF', fontFamily: FONTS.label, fontWeight: 900, fontSize: isVertical ? 28 : 24, padding: '10px 22px', border: `4px solid ${P.gold}`, boxShadow: `6px 6px 0 ${P.ink}`}}>
            {cover.topic_badge}
          </div>
          <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 76 : 74) * headlineScale), fontWeight: 800, lineHeight: 1.15, color: customHeadlineColor || P.gold, backgroundColor: P.surface, padding: '18px 28px', border: `6px solid ${P.gold}`, boxShadow: `12px 12px 0 ${P.cyan}`}}>
            {cover.title}
          </div>
          <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 34 : 30) * headlineScale), fontWeight: 700, color: '#FFF', backgroundColor: P.surface, padding: '8px 18px', border: `4px solid ${P.cyan}`}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 12: VHS 90s / Analog Horror Cover ---
  if (themeId === 'vhs_analog') {
    const P = THEME_PALETTES.vhs_analog;
    return (
      <div
        style={{
          width,
          height,
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: P.background,
          backgroundImage: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 4px)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: isVertical ? 64 : 92,
            right: isVertical ? 64 : 180,
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 22,
          }}
        >
          <div style={{backgroundColor: customHeadlineBg || P.red, color: '#FFF', fontFamily: FONTS.caption, fontWeight: 800, fontSize: isVertical ? 28 : 24, padding: '10px 22px', border: `2px solid ${P.green}`}}>
            ▶ REC // {cover.topic_badge}
          </div>
          <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 76 : 74) * headlineScale), fontWeight: 800, lineHeight: 1.15, color: customHeadlineColor || P.mainText, backgroundColor: 'rgba(11,17,24,0.9)', padding: '18px 28px', borderLeft: `8px solid ${P.red}`, boxShadow: '4px 0 0 rgba(239,68,68,0.5), -4px 0 0 rgba(56,189,248,0.5)'}}>
            {cover.title}
          </div>
          <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 34 : 30) * headlineScale), fontWeight: 600, color: P.green, textShadow: '0 2px 10px rgba(0,0,0,0.9)'}}>
            {cover.subtitle}
          </div>
        </div>
      </div>
    );
  }

  // --- Theme 1 (mystery_25d) & Theme 4 (realistic_ai_video) ---
  const bgSrc = resolveImg(cover.background_image || props.scenes?.[0]?.background_image || props.scenes?.[0]?.image_src);
  const featured =
    cover.featured_evidence && cover.featured_evidence.length > 0
      ? cover.featured_evidence.slice(0, 2)
      : (props.scenes?.[0]?.evidence_cutouts || []).slice(0, 2);

  const card1Src = resolveImg(featured[0]?.image_src || (featured[0] ? `assets/${featured[0].image_id}.png` : undefined));
  const card2Src = resolveImg(featured[1]?.image_src || (featured[1] ? `assets/${featured[1].image_id}.png` : undefined));

  const stringPts = isVertical
    ? [{x: 110, y: 160}, {x: 345, y: 315}, {x: 755, y: 545}, {x: 970, y: 840}]
    : [{x: 140, y: 120}, {x: 1245, y: 175}, {x: 1585, y: 535}, {x: 1820, y: 920}];

  return (
    <div style={{width, height, backgroundColor: BRAND_PALETTE.background, position: 'relative', overflow: 'hidden'}}>
      {bgSrc ? (
        <Img
          src={bgSrc}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: themeId === 'realistic_ai_video' ? 'brightness(0.6) contrast(1.12)' : 'brightness(0.36) contrast(1.2) saturate(0.7)',
          }}
        />
      ) : null}

      {themeId === 'mystery_25d' ? (
        <>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `
                linear-gradient(rgba(200, 191, 167, 0.055) 1px, transparent 1px),
                linear-gradient(90deg, rgba(200, 191, 167, 0.055) 1px, transparent 1px)
              `,
              backgroundSize: '72px 72px',
            }}
          />
          {card1Src ? (
            <div style={{position: 'absolute', left: isVertical ? 130 : 1030, top: isVertical ? 295 : 155, width: 430, height: isVertical ? 430 : 420, transform: 'rotate(-6deg)', backgroundColor: BRAND_PALETTE.vintagePaper, padding: '18px 18px 56px 18px', boxShadow: '0 30px 65px rgba(0,0,0,0.88)', borderRadius: 4}}>
              <Img src={card1Src} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'contrast(1.15) sepia(0.2)'}} />
              <div style={{marginTop: 10, fontFamily: props.lang === 'th' ? FONTS.th : FONTS.evidence, fontSize: 19, fontWeight: 700, color: '#191D24'}}>
                {featured[0]?.caption || 'EXHIBIT A'}
              </div>
            </div>
          ) : null}
          {card2Src ? (
            <div style={{position: 'absolute', left: isVertical ? 520 : 1365, top: isVertical ? 525 : 515, width: 440, height: isVertical ? 430 : 420, transform: 'rotate(5.5deg)', backgroundColor: BRAND_PALETTE.vintagePaper, padding: '18px 18px 56px 18px', boxShadow: '0 30px 65px rgba(0,0,0,0.88)', borderRadius: 4}}>
              <Img src={card2Src} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'contrast(1.15) sepia(0.2)'}} />
              <div style={{marginTop: 10, fontFamily: props.lang === 'th' ? FONTS.th : FONTS.evidence, fontSize: 19, fontWeight: 700, color: '#191D24'}}>
                {featured[1]?.caption || 'EXHIBIT B'}
              </div>
            </div>
          ) : null}
          <RedStringOverlay width={width} height={height} points={stringPts} animate={false} />
        </>
      ) : null}

      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: isVertical
            ? 'linear-gradient(180deg, rgba(10,13,20,0.5) 0%, rgba(10,13,20,0.2) 38%, rgba(10,13,20,0.93) 68%, rgba(10,13,20,0.98) 100%)'
            : 'linear-gradient(90deg, rgba(10,13,20,0.97) 0%, rgba(10,13,20,0.85) 48%, rgba(10,13,20,0.22) 100%)',
        }}
      />

      <div
        style={{
          position: 'absolute',
          left: isVertical ? 72 : 96,
          right: isVertical ? 72 : 820,
          bottom: isVertical ? 140 : undefined,
          top: isVertical ? undefined : '50%',
          transform: isVertical ? undefined : 'translateY(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: isVertical ? 26 : 28,
          zIndex: 30,
        }}
      >
        <div style={{backgroundColor: customHeadlineBg || BRAND_PALETTE.redString, color: BRAND_PALETTE.mainText, fontFamily: props.lang === 'th' ? headlineFont : FONTS.evidence, fontWeight: 700, fontSize: isVertical ? 30 : 26, padding: '10px 24px', letterSpacing: '0.1em', textTransform: 'uppercase', boxShadow: '0 8px 24px rgba(201, 42, 42, 0.55)', borderRadius: 4}}>
          {cover.topic_badge}
        </div>
        <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 80 : 78) * headlineScale), fontWeight: 800, lineHeight: 1.15, color: customHeadlineColor || BRAND_PALETTE.mainText, textShadow: '0 8px 28px rgba(0, 0, 0, 0.95)'}}>
          {cover.title}
        </div>
        <div style={{width: 140, height: 6, backgroundColor: customHeadlineBg || BRAND_PALETTE.amberGlow, boxShadow: `0 0 18px ${BRAND_PALETTE.amberGlow}`}} />
        <div style={{fontFamily: headlineFont, fontSize: Math.round((isVertical ? 38 : 34) * headlineScale), fontWeight: 600, lineHeight: 1.38, color: BRAND_PALETTE.vintagePaper, textShadow: '0 4px 16px rgba(0, 0, 0, 0.9)'}}>
          {cover.subtitle}
        </div>
        <div style={{marginTop: 8, fontFamily: FONTS.evidence, fontSize: isVertical ? 22 : 20, color: BRAND_PALETTE.mutedText, letterSpacing: '0.12em'}}>
          CASE ARCHIVE // {(props.episode_id || 'EP-001').toUpperCase()} • {themeId.toUpperCase()}
        </div>
      </div>
    </div>
  );
};
