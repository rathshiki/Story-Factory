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
import {FONTS} from '../fonts';
import {CharacterPose, SceneItem, THEME_PALETTES} from '../types';

interface VHSAnalogSceneProps {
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

export const VHSAnalogScene: React.FC<VHSAnalogSceneProps> = ({
  scene,
  sceneIndex,
  isVertical,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const textStyle = useTextStyle();
  const P = THEME_PALETTES.vhs_analog;

  const videoSrc = resolveMedia(scene.video_src);
  const imgSrc = resolveMedia(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const slowZoom = interpolate(progress, [0, 1], [1.04, 1.14]);
  const fadeOpacity = interpolate(
    frame,
    [0, 6, Math.max(8, durationInFrames - 6), durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  const pop = spring({frame, fps, config: {damping: 16, stiffness: 140}});

  // Analog tape tracking bar & occasional horizontal jitter
  const trackingY = ((frame * 9 + sceneIndex * 120) % (height + 160)) - 80;
  const glitchFrame = frame % 37 === 0 || frame % 53 === 0;
  const glitchX = glitchFrame ? ((frame % 2 === 0 ? 1 : -1) * 7) : 0;
  const pose: CharacterPose = scene.character_pose || 'idle';

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        opacity: fadeOpacity,
        backgroundColor: P.background,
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
              filter: 'contrast(1.22) saturate(0.75) hue-rotate(-8deg)',
              transform: `translateX(${glitchX}px)`,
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
            filter: 'contrast(1.22) saturate(0.72) brightness(0.88)',
            transform: `translateX(${glitchX}px) scale(${slowZoom})`,
          }}
        />
      ) : (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{position: 'absolute', inset: 0, transform: `translateX(${glitchX}px) scale(${slowZoom})`}}
        >
          <defs>
            <radialGradient id={`vhsTunnel-${sceneIndex}`} cx="50%" cy="46%" r="65%">
              <stop offset="0%" stopColor="#1E293B" stopOpacity="0.85" />
              <stop offset="55%" stopColor="#091318" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#020305" stopOpacity="1" />
            </radialGradient>
          </defs>

          <rect width={width} height={height} fill={`url(#vhsTunnel-${sceneIndex})`} />

          {/* Liminal Hallway Perspective Lines */}
          <polygon
            points={`0,0 ${width * 0.34},${height * 0.32} ${width * 0.34},${height * 0.68} 0,${height}`}
            fill="rgba(15, 23, 42, 0.45)"
            stroke="rgba(148, 163, 184, 0.14)"
          />
          <polygon
            points={`${width},0 ${width * 0.66},${height * 0.32} ${width * 0.66},${height * 0.68} ${width},${height}`}
            fill="rgba(15, 23, 42, 0.45)"
            stroke="rgba(148, 163, 184, 0.14)"
          />
          <rect
            x={width * 0.38}
            y={height * 0.34}
            width={width * 0.24}
            height={height * 0.34}
            fill="#020408"
            stroke="rgba(74, 222, 128, 0.2)"
            strokeWidth={2}
          />

          {/* Uncanny Tall Shadow Silhouette */}
          <g transform={`translate(${width * 0.5}, ${height * 0.58})`}>
            <ellipse cx={0} cy={-96} rx={30} ry={34} fill="#020305" />
            <path d="M -44 -58 L 44 -58 L 36 96 L -36 96 Z" fill="#020305" />
            {/* Faint eerie eyes only on shocked/idle */}
            <circle cx={-10} cy={-96} r={pose === 'shocked' ? 4.5 : 3} fill={P.mainText} opacity={0.85} />
            <circle cx={10} cy={-96} r={pose === 'shocked' ? 4.5 : 3} fill={P.mainText} opacity={0.85} />
          </g>
        </svg>
      )}

      {/* Analog VHS Scanlines + RGB Chromatic Vignette + Tracking Bar */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(0,0,0,0.3) 0px, rgba(0,0,0,0.3) 1px, transparent 1px, transparent 4px)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: trackingY,
          height: 36,
          background:
            'linear-gradient(180deg, transparent 0%, rgba(148, 163, 184, 0.16) 45%, rgba(56, 189, 248, 0.14) 55%, transparent 100%)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at 50% 48%, transparent 45%, rgba(0,0,0,0.86) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Minimal 90s Camcorder Corner Marker (authentic VHS vibe without AI/scene counter tags) */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 82 : 38,
          left: isVertical ? 48 : 56,
          fontFamily: FONTS.caption,
          fontSize: isVertical ? 22 : 20,
          fontWeight: 700,
          color: P.green,
          textShadow: '2px 0 rgba(239,68,68,0.65), -2px 0 rgba(56,189,248,0.65)',
          letterSpacing: '0.1em',
          opacity: frame % 30 < 22 ? 0.9 : 0.45,
        }}
      >
        ▶ PLAY • SP
      </div>

      {/* Uncanny VHS Broadcast Headline */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 148 : 74,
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
              backgroundColor: textStyle.headlineBgColor || 'rgba(5, 7, 9, 0.88)',
              border: `2px solid ${P.green}`,
              borderLeft: `6px solid ${P.red}`,
              padding: isVertical ? '10px 26px' : '10px 30px',
              boxShadow: '3px 0 0 rgba(239,68,68,0.5), -3px 0 0 rgba(56,189,248,0.5)',
            }}
          >
            <span
              style={{
                fontFamily: textStyle.headlineFontFamily,
                fontSize: Math.round((isVertical ? 36 : 34) * textStyle.headlineScale),
                fontWeight: 800,
                color: textStyle.headlineColor || P.mainText,
                letterSpacing: '0.06em',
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
