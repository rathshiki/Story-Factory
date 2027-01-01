import React from 'react';
import {Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from '../fonts';
import {useTextStyle} from '../TextStyleContext';
import {SceneItem, THEME_PALETTES} from '../types';

interface KidDoodleSceneProps {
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

export const KidDoodleScene: React.FC<KidDoodleSceneProps> = ({
  scene,
  sceneIndex,
  totalScenes,
  lang,
  isVertical,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const textStyle = useTextStyle();
  const P = THEME_PALETTES.kid_doodle;

  // Choppy 6-8 fps hand-drawn line boil (steps every 4 frames @ 30fps = 7.5fps)
  const boilStep = Math.floor(frame / 4);
  const jitterAngles = [-1.4, 0.9, -0.6, 1.3];
  const jitterX = [0, 2, -2, 1];
  const jitterY = [0, -2, 1, 2];
  const boilIdx = boilStep % 4;

  const imgSrc = resolveImg(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  const filterId = `doodleBoil-${scene.id ?? sceneIndex}`;
  const markerSweep = interpolate(frame, [2, 18], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const fadeOpacity = interpolate(
    frame,
    [0, 6, Math.max(8, durationInFrames - 6), durationInFrames],
    [0, 1, 1, 0.2],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  // Ruled paper line spacing
  const lineSpacing = isVertical ? 68 : 60;
  const lineCount = Math.ceil(height / lineSpacing);
  const marginX = isVertical ? 110 : 165;

  const cardWidth = isVertical ? 840 : 1060;
  const cardHeight = isVertical ? 820 : 540;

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
      {/* Ruled Notebook Paper Lines */}
      <svg
        width={width}
        height={height}
        style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
      >
        {Array.from({length: lineCount}).map((_, i) => (
          <line
            key={i}
            x1={0}
            y1={(i + 1) * lineSpacing}
            x2={width}
            y2={(i + 1) * lineSpacing}
            stroke={P.paperLine}
            strokeWidth={2}
          />
        ))}
        {/* Vertical Red Notebook Margin */}
        <line
          x1={marginX}
          y1={0}
          x2={marginX}
          y2={height}
          stroke={P.marginLine}
          strokeWidth={3}
          opacity={0.75}
        />
        {/* Spiral Hole Punches */}
        {Array.from({length: isVertical ? 10 : 6}).map((_, i) => (
          <g key={`hole-${i}`}>
            <circle
              cx={marginX * 0.45}
              cy={150 + i * (isVertical ? 175 : 165)}
              r={20}
              fill="#E2DDD0"
              stroke="#C8C0B0"
              strokeWidth={2}
            />
          </g>
        ))}
      </svg>

      {/* Top Notebook Header */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 86 : 36,
          left: marginX + 36,
          right: 64,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: FONTS.handwritten,
          fontSize: isVertical ? 24 : 22,
          fontWeight: 700,
          color: P.muted_text,
        }}
      >
        <span>
          NOTEBOOK // PAGE {sceneIndex + 1}/{totalScenes}
        </span>
        <span style={{color: P.red}}>★ DOODLE MODE</span>
      </div>

      {/* Keyword with Marker Highlight Scribble */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 170 : 94,
            left: marginX + 32,
            right: 64,
            display: 'flex',
            justifyContent: 'center',
            zIndex: 15,
          }}
        >
          <div style={{position: 'relative', padding: '10px 30px'}}>
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 8,
                bottom: 4,
                backgroundColor: textStyle.headlineBgColor || P.yellow,
                borderRadius: 12,
                transform: `scaleX(${markerSweep}) rotate(-1.2deg)`,
                transformOrigin: 'left center',
                opacity: 0.9,
              }}
            />
            <span
              style={{
                position: 'relative',
                fontFamily: textStyle.headlineFontFamily,
                fontSize: Math.round((isVertical ? 44 : 42) * textStyle.headlineScale),
                fontWeight: 800,
                color: textStyle.headlineColor || P.ink,
                letterSpacing: '0.02em',
              }}
            >
              {scene.on_screen_keyword}
            </span>
          </div>
        </div>
      ) : null}

      {/* Central Drawing Frame with SVG Line Boil / Wiggle */}
      <div
        style={{
          position: 'absolute',
          left: isVertical ? (width - cardWidth) / 2 + 24 : marginX + (width - marginX - cardWidth) / 2,
          top: isVertical ? 340 : 195,
          width: cardWidth,
          height: cardHeight,
          transform: `translate(${jitterX[boilIdx]}px, ${jitterY[boilIdx]}px) rotate(${jitterAngles[boilIdx]}deg)`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <svg
          width={cardWidth}
          height={cardHeight}
          viewBox={`0 0 ${cardWidth} ${cardHeight}`}
          style={{position: 'absolute', inset: 0, overflow: 'visible'}}
        >
          <defs>
            <filter id={filterId}>
              <feTurbulence
                type="turbulence"
                baseFrequency="0.028"
                numOctaves="2"
                seed={boilStep % 12}
                result="noise"
              />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" />
            </filter>
          </defs>

          {/* Hand-drawn Crayon Border Box */}
          <rect
            x={10}
            y={10}
            width={cardWidth - 20}
            height={cardHeight - 20}
            rx={20}
            fill="#FFFFFF"
            fillOpacity={0.78}
            stroke={P.ink}
            strokeWidth={6}
            strokeLinecap="round"
            filter={`url(#${filterId})`}
          />

          {/* Procedural Kid Doodle Artwork when no uploaded/generated image is attached */}
          {!imgSrc ? (
            <g filter={`url(#${filterId})`}>
              {/* Scribbled Sun / Starburst */}
              <circle
                cx={cardWidth - 150}
                cy={115}
                r={46}
                fill={P.yellow}
                stroke={P.orange}
                strokeWidth={5}
              />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <line
                    key={deg}
                    x1={cardWidth - 150 + Math.cos(rad) * 58}
                    y1={115 + Math.sin(rad) * 58}
                    x2={cardWidth - 150 + Math.cos(rad) * 76}
                    y2={115 + Math.sin(rad) * 76}
                    stroke={P.orange}
                    strokeWidth={5}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Fluffy Crayon Cloud */}
              <path
                d="M 110 140 Q 95 95 145 92 Q 175 62 218 90 Q 260 88 262 135 Q 285 162 240 168 L 122 168 Q 85 165 110 140 Z"
                fill="#E0F2FE"
                stroke={P.teal}
                strokeWidth={5}
                strokeLinejoin="round"
              />

              {/* Kid-style House / Character & Magnifying Glass */}
              <g transform={`translate(${cardWidth / 2 - 190}, ${cardHeight / 2 - 110})`}>
                {/* Little Scribble Character */}
                <circle cx={95} cy={75} r={42} fill="#FFE8D6" stroke={P.ink} strokeWidth={5} />
                <circle cx={81} cy={68} r={4.5} fill={P.ink} />
                <circle cx={109} cy={68} r={4.5} fill={P.ink} />
                <path d="M 80 88 Q 95 103 110 88" fill="none" stroke={P.red} strokeWidth={5} strokeLinecap="round" />
                {/* Messy Hair */}
                <path d="M 65 45 L 78 24 L 94 40 L 112 22 L 122 44" fill="none" stroke={P.ink} strokeWidth={4.5} strokeLinecap="round" />
                {/* Crayon Shirt */}
                <path d="M 55 122 L 135 122 L 146 218 L 44 218 Z" fill={P.teal} stroke={P.ink} strokeWidth={5} strokeLinejoin="round" />
                {/* Waving Arms */}
                <path d="M 55 134 L 12 96" fill="none" stroke={P.ink} strokeWidth={5} strokeLinecap="round" />
                <path d="M 135 134 L 185 104" fill="none" stroke={P.ink} strokeWidth={5} strokeLinecap="round" />
                {/* Legs */}
                <path d="M 75 218 L 68 280" fill="none" stroke={P.ink} strokeWidth={5} strokeLinecap="round" />
                <path d="M 115 218 L 122 280" fill="none" stroke={P.ink} strokeWidth={5} strokeLinecap="round" />

                {/* Big Crayon Arrow & Mystery Box */}
                <path
                  d="M 205 145 Q 245 120 278 140"
                  fill="none"
                  stroke={P.red}
                  strokeWidth={6}
                  strokeLinecap="round"
                />
                <path
                  d="M 264 126 L 284 142 L 262 156"
                  fill="none"
                  stroke={P.red}
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect
                  x={295}
                  y={85}
                  width={135}
                  height={135}
                  rx={14}
                  fill={P.yellow}
                  stroke={P.ink}
                  strokeWidth={5}
                />
                <text
                  x={362}
                  y={175}
                  textAnchor="middle"
                  fontSize="74"
                  fontWeight="800"
                  fill={P.red}
                  fontFamily={FONTS.en}
                >
                  ?
                </text>
              </g>

              {/* Green Grass Scribble at Bottom */}
              <path
                d={`M 45 ${cardHeight - 52} Q ${cardWidth * 0.25} ${cardHeight - 74} ${cardWidth * 0.5} ${cardHeight - 48} T ${cardWidth - 45} ${cardHeight - 52}`}
                fill="none"
                stroke={P.teal}
                strokeWidth={7}
                strokeLinecap="round"
              />
            </g>
          ) : null}
        </svg>

        {imgSrc ? (
          <div
            style={{
              width: cardWidth - 46,
              height: cardHeight - 46,
              borderRadius: 14,
              overflow: 'hidden',
              position: 'relative',
              zIndex: 2,
            }}
          >
            <Img
              src={imgSrc}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
          </div>
        ) : null}

        {/* Washi Tape Corner Accents */}
        <div
          style={{
            position: 'absolute',
            top: -10,
            left: 44,
            width: 96,
            height: 28,
            backgroundColor: P.orange,
            opacity: 0.72,
            transform: 'rotate(-14deg)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: -10,
            right: 44,
            width: 96,
            height: 28,
            backgroundColor: P.teal,
            opacity: 0.72,
            transform: 'rotate(12deg)',
          }}
        />
      </div>
    </div>
  );
};
