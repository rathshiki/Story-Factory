import React from 'react';
import {
  Img,
  Loop,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {useTextStyle} from '../TextStyleContext';
import {CharacterPose, SceneItem, THEME_PALETTES} from '../types';

interface PixelRetroSceneProps {
  scene: SceneItem;
  sceneIndex: number;
  totalScenes: number;
  lang: 'th' | 'en';
  isVertical: boolean;
  durationInFrames: number;
}

const resolveMedia = (src?: string): string | null => {
  if (!src) return null;
  if (src.startsWith('http://') || src.startsWith('https://')) return src;
  return staticFile(src.replace(/^\/+/, ''));
};

export const PixelRetroScene: React.FC<PixelRetroSceneProps> = ({
  scene,
  sceneIndex,
  isVertical,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const textStyle = useTextStyle();
  const P = THEME_PALETTES.pixel_retro;

  const videoSrc = resolveMedia(scene.video_src);
  const imgSrc = resolveMedia(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  // Classic 8-bit 2-frame stepped animation
  const spriteTick = Math.floor(frame / 6) % 2;
  const pose: CharacterPose = scene.character_pose || 'explain';
  const pop = spring({frame, fps, config: {damping: 14, stiffness: 200, mass: 0.6}});
  const fadeOpacity = interpolate(
    frame,
    [0, 5, Math.max(7, durationInFrames - 5), durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const kbScale = interpolate(progress, [0, 1], [1.03, 1.1]);

  const charX = isVertical ? width * 0.5 : width * 0.36;
  const charY = isVertical ? height * 0.57 : height * 0.6;
  const jumpOffset = spriteTick === 1 ? (pose === 'run' ? -14 : pose === 'happy' ? -18 : -4) : 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        opacity: fadeOpacity,
        background: `linear-gradient(180deg, ${P.ink} 0%, ${P.background} 45%, ${P.skyMid} 70%, ${P.dirt} 70%)`,
      }}
    >
      {videoSrc ? (
        <Loop durationInFrames={Math.max(30, durationInFrames)}>
          <OffthreadVideo
            src={videoSrc}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              imageRendering: 'pixelated',
            }}
          />
        </Loop>
      ) : imgSrc ? (
        <Img
          src={imgSrc}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            imageRendering: 'pixelated',
            transform: `scale(${kbScale})`,
          }}
        />
      ) : (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} shapeRendering="crispEdges" style={{position: 'absolute', inset: 0}}>
          {/* Twinkling 8-bit Pixel Stars */}
          {Array.from({length: 18}).map((_, i) => {
            const sx = ((i * 197 + 60) % (width - 80)) + 40;
            const sy = ((i * 113 + 50) % Math.floor(height * 0.5)) + 60;
            const size = (i + spriteTick) % 2 === 0 ? 8 : 4;
            return <rect key={i} x={sx} y={sy} width={size} height={size} fill={i % 3 === 0 ? P.cyan : P.gold} opacity={0.85} />;
          })}

          {/* Pixel Castle / Mountain Silhouette */}
          <path
            d={`M 0 ${height * 0.68} L ${width * 0.15} ${height * 0.54} L ${width * 0.25} ${height * 0.6} L ${width * 0.45} ${height * 0.48} L ${width * 0.62} ${height * 0.6} L ${width * 0.84} ${height * 0.5} L ${width} ${height * 0.68} Z`}
            fill="#1E293B"
            opacity={0.75}
          />

          {/* 8-Bit Tiled Grass + Brick Ground */}
          <rect x={0} y={height * 0.68} width={width} height={24} fill={P.ground} />
          <rect x={0} y={height * 0.68 + 24} width={width} height={height * 0.34} fill={P.dirt} />
          {Array.from({length: Math.ceil(width / 48)}).map((_, i) => (
            <g key={i}>
              <rect x={i * 48} y={height * 0.68} width={44} height={20} fill="#22C55E" />
              <rect x={i * 48 + 4} y={height * 0.68 + 32} width={38} height={22} fill="#854D0E" />
              <rect x={i * 48 + 22} y={height * 0.68 + 64} width={38} height={22} fill="#92400E" />
            </g>
          ))}

          {/* Floating Pixel ? / Coin / Heart Item Block */}
          <g transform={`translate(${isVertical ? width * 0.72 : width * 0.68}, ${isVertical ? height * 0.37 + spriteTick * -10 : height * 0.44 + spriteTick * -10})`}>
            <rect x={-48} y={-48} width={96} height={96} fill={P.gold} stroke={P.ink} strokeWidth={8} />
            <rect x={-36} y={-36} width={10} height={10} fill="#FEF9C3" />
            <rect x={26} y={-36} width={10} height={10} fill="#FEF9C3" />
            <text x={0} y={20} textAnchor="middle" fontSize="60" fontWeight="900" fill={P.ink}>
              {scene.prop_icon === 'money' ? '$' : scene.prop_icon === 'lightbulb' ? '!' : scene.prop_icon === 'chart' ? '▲' : '?'}
            </text>
          </g>

          {/* 8-Bit Hero Character Sprite (Grid Pixel Units = 12px) */}
          <g transform={`translate(${charX}, ${charY + jumpOffset}) scale(${isVertical ? 1.1 : 1.25})`}>
            {/* Boots / Legs */}
            <rect x={-36} y={54} width={28} height={42} fill="#1D4ED8" />
            <rect x={8} y={54} width={28} height={42} fill="#1D4ED8" />
            <rect x={-42 + (pose === 'run' && spriteTick ? -10 : 0)} y={84} width={36} height={18} fill={P.ink} />
            <rect x={8 + (pose === 'run' && spriteTick ? 10 : 0)} y={84} width={36} height={18} fill={P.ink} />

            {/* Pixel Armor / Shirt */}
            <rect x={-42} y={-24} width={84} height={80} fill={sceneIndex % 2 === 0 ? P.pink : P.cyan} stroke={P.ink} strokeWidth={6} />
            <rect x={-42} y={32} width={84} height={14} fill={P.gold} />

            {/* Pixel Arms */}
            <rect x={-68} y={-20} width={24} height={60} fill="#FDBA74" stroke={P.ink} strokeWidth={6} />
            <rect
              x={44}
              y={pose === 'happy' || pose === 'shocked' ? -64 : -20}
              width={24}
              height={60}
              fill="#FDBA74"
              stroke={P.ink}
              strokeWidth={6}
            />

            {/* Pixel Head + Retro Visor/Cap */}
            <rect x={-44} y={-106} width={88} height={80} fill="#FED7AA" stroke={P.ink} strokeWidth={6} />
            <rect x={-48} y={-114} width={96} height={24} fill={P.pink} stroke={P.ink} strokeWidth={6} />
            <rect x={-24} y={-76} width={14} height={18} fill={P.ink} />
            <rect x={12} y={-76} width={14} height={18} fill={P.ink} />
            <rect x={-12} y={-44} width={24} height={pose === 'shocked' ? 16 : 8} fill="#7C2D12" />
          </g>
        </svg>
      )}

      {/* Subtle Retro CRT Pixel Scanline Overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.14) 0px, rgba(0,0,0,0.14) 2px, transparent 2px, transparent 6px)',
          pointerEvents: 'none',
        }}
      />

      {/* 8-Bit Arcade Box Headline */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 145 : 70,
            left: 52,
            right: 52,
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`,
            zIndex: 25,
          }}
        >
          <div
            style={{
              backgroundColor: textStyle.headlineBgColor || P.surface,
              border: `5px solid ${P.gold}`,
              boxShadow: `0 0 0 5px ${P.ink}, 8px 8px 0 ${P.cyan}`,
              padding: isVertical ? '12px 26px' : '11px 32px',
            }}
          >
            <span
              style={{
                fontFamily: textStyle.headlineFontFamily,
                fontSize: Math.round((isVertical ? 38 : 36) * textStyle.headlineScale),
                fontWeight: 800,
                color: textStyle.headlineColor || P.gold,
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
