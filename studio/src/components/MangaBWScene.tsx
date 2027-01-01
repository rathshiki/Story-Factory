import React from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from '../fonts';
import {useTextStyle} from '../TextStyleContext';
import {SceneItem, THEME_PALETTES} from '../types';

interface MangaBWSceneProps {
  scene: SceneItem;
  sceneIndex: number;
  totalScenes: number;
  lang: 'th' | 'en';
  isVertical: boolean;
  durationInFrames: number;
}

const resolveImg = (src?: string): string | null => {
  if (!src) return null;
  if (src.startsWith('http://') || src.startsWith('https://')) return src;
  return staticFile(src.replace(/^\/+/, ''));
};

export const MangaBWScene: React.FC<MangaBWSceneProps> = ({
  scene,
  sceneIndex,
  totalScenes,
  lang,
  isVertical,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const textStyle = useTextStyle();
  const P = THEME_PALETTES.manga_bw;

  const imgSrc = resolveImg(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  const panelSlam = spring({
    frame,
    fps,
    config: {damping: 14, stiffness: 155, mass: 0.75},
  });

  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const beatSlamFrame = Math.floor(durationInFrames * 0.55);
  const secondSlam = spring({
    frame: frame >= beatSlamFrame ? frame - beatSlamFrame : 0,
    fps,
    config: {damping: 13, stiffness: 210},
  });
  const extraZoom = frame >= beatSlamFrame ? interpolate(secondSlam, [0, 1], [1.0, 1.07]) : 1.0;

  let camScale = 1;
  let camX = 0;
  if (scene.camera_movement === 'pan_right_tilt') {
    camScale = 1.04 * extraZoom;
    camX = interpolate(progress, [0, 1], [16, -16]);
  } else if (scene.camera_movement === 'zoom_out_reveal') {
    camScale = interpolate(progress, [0, 1], [1.08, 1.0]) * extraZoom;
  } else {
    camScale = interpolate(progress, [0, 1], [1.0, 1.07]) * extraZoom;
  }

  const fadeOpacity = interpolate(
    frame,
    [0, 6, Math.max(8, durationInFrames - 6), durationInFrames],
    [0, 1, 1, 0.15],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  // Subtle stepped pulse for manga speed lines (6 fps ink shimmer)
  const speedStep = Math.floor(frame / 5);
  const speedScale = 1 + (speedStep % 2) * 0.025;

  const panelW = isVertical ? 900 : 1280;
  const panelH = isVertical ? 900 : 600;
  const panelLeft = (width - panelW) / 2;
  const panelTop = isVertical ? 330 : 195;

  const rayCount = 44;
  const cx = width / 2;
  const cy = panelTop + panelH / 2;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: P.background,
        opacity: fadeOpacity,
        overflow: 'hidden',
      }}
    >
      {/* Manga Screentone Halftone Dot Pattern */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `radial-gradient(${P.ink} 1.35px, transparent 1.35px)`,
          backgroundSize: '12px 12px',
          opacity: 0.13,
        }}
      />

      {/* Radiating Manga Speed Lines (Shuchusen) */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: 'absolute',
          inset: 0,
          transform: `scale(${speedScale})`,
          transformOrigin: `${cx}px ${cy}px`,
          pointerEvents: 'none',
        }}
      >
        {Array.from({length: rayCount}).map((_, i) => {
          const angle = ((i + (speedStep % 2) * 0.35) / rayCount) * Math.PI * 2;
          const innerR = (isVertical ? 340 : 410) + ((i * 37) % 90);
          const outerR = Math.max(width, height);
          const strokeW = i % 3 === 0 ? 4.5 : 2;
          return (
            <line
              key={i}
              x1={cx + Math.cos(angle) * innerR}
              y1={cy + Math.sin(angle) * innerR}
              x2={cx + Math.cos(angle) * outerR}
              y2={cy + Math.sin(angle) * outerR}
              stroke={P.ink}
              strokeWidth={strokeW}
              opacity={i % 4 === 0 ? 0.55 : 0.25}
            />
          );
        })}
      </svg>

      {/* Top Manga Page Folio Header */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 84 : 34,
          left: isVertical ? 54 : 64,
          right: isVertical ? 54 : 64,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: FONTS.sfx,
          fontSize: isVertical ? 22 : 20,
          fontWeight: 700,
          color: P.ink,
          letterSpacing: '0.1em',
        }}
      >
        <span>
          CH.{String(sceneIndex + 1).padStart(2, '0')} // P.{sceneIndex + 1}/{totalScenes}
        </span>
        <span
          style={{
            backgroundColor: P.ink,
            color: P.surface,
            padding: '4px 12px',
          }}
        >
          MONOCHROME INK
        </span>
      </div>

      {/* Main Manga Ink Panel */}
      <div
        style={{
          position: 'absolute',
          left: panelLeft,
          top: panelTop,
          width: panelW,
          height: panelH,
          backgroundColor: P.surface,
          border: `7px solid ${P.ink}`,
          boxShadow: `14px 14px 0px ${P.ink}`,
          overflow: 'hidden',
          transform: `scale(${interpolate(panelSlam, [0, 1], [0.92, 1])})`,
        }}
      >
        {imgSrc ? (
          <Img
            src={imgSrc}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'grayscale(100%) contrast(1.48) brightness(1.04)',
              transform: `translate3d(${camX}px, 0, 0) scale(${camScale})`,
            }}
          />
        ) : (
          /* Stylized Procedural Manga Action Panel Fallback */
          <svg
            width={panelW}
            height={panelH}
            viewBox={`0 0 ${panelW} ${panelH}`}
            style={{
              width: '100%',
              height: '100%',
              transform: `translate3d(${camX}px, 0, 0) scale(${camScale})`,
            }}
          >
            {/* Halftone Sky Band */}
            <rect x={0} y={0} width={panelW} height={panelH} fill="#FFFFFF" />
            <polygon
              points={`0,0 ${panelW},0 ${panelW},${panelH * 0.48} 0,${panelH * 0.62}`}
              fill="#E4E4E7"
            />
            {/* Dramatic Diagonal Ink Slash */}
            <polygon
              points={`0,${panelH * 0.66} ${panelW},${panelH * 0.34} ${panelW},${panelH * 0.44} 0,${panelH * 0.76}`}
              fill={P.ink}
            />
            {/* Action Starburst */}
            <g transform={`translate(${panelW * 0.5}, ${panelH * 0.48})`}>
              {Array.from({length: 16}).map((_, k) => {
                const a = (k / 16) * Math.PI * 2;
                const rIn = k % 2 === 0 ? 110 : 165;
                const rOut = 280;
                return (
                  <line
                    key={k}
                    x1={Math.cos(a) * rIn}
                    y1={Math.sin(a) * rIn}
                    x2={Math.cos(a) * rOut}
                    y2={Math.sin(a) * rOut}
                    stroke={P.ink}
                    strokeWidth={k % 2 === 0 ? 6 : 3}
                  />
                );
              })}
              {/* Dramatic Manga Silhouette */}
              <path
                d="M -95 210 L -70 35 Q -45 -18 0 -22 Q 45 -18 70 35 L 95 210 Z"
                fill={P.ink}
              />
              <circle cx={0} cy={-78} r={48} fill={P.ink} />
              {/* Glowing Sharp Eyes */}
              <polygon points="-24,-84 -6,-78 -20,-72" fill="#FFFFFF" />
              <polygon points="24,-84 6,-78 20,-72" fill="#FFFFFF" />
            </g>
            {/* Manga SFX Katakana / Impact Mark */}
            <text
              x={panelW - 72}
              y={115}
              textAnchor="end"
              fontSize="64"
              fontWeight="800"
              fill={P.ink}
              fontFamily={FONTS.en}
            >
              ゴゴゴ
            </text>
          </svg>
        )}

        {/* Inner Comic Gutter Border & Corner Screentone Vignette */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            boxShadow: 'inset 0 0 0 4px rgba(255,255,255,0.75)',
            pointerEvents: 'none',
          }}
        />
      </div>

      {/* Skewed Manga Impact Keyword Callout */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 166 : 86,
            left: 56,
            right: 56,
            display: 'flex',
            justifyContent: 'center',
            zIndex: 25,
            transform: `scale(${interpolate(panelSlam, [0, 1], [0.85, 1])}) skewX(-7deg)`,
          }}
        >
          <div
            style={{
              backgroundColor: textStyle.headlineBgColor || P.ink,
              color: textStyle.headlineColor || P.surface,
              border: `4px solid ${P.surface}`,
              boxShadow: `7px 7px 0px ${P.accentCrimson}`,
              padding: isVertical ? '12px 30px' : '10px 34px',
            }}
          >
            <span
              style={{
                fontFamily: textStyle.headlineFontFamily,
                fontSize: Math.round((isVertical ? 40 : 38) * textStyle.headlineScale),
                fontWeight: 800,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}
            >
              {scene.on_screen_keyword}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
};
