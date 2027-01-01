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
import {FONTS} from '../fonts';
import {useTextStyle} from '../TextStyleContext';
import {CharacterPose, SceneItem, THEME_PALETTES} from '../types';

interface StickHorrorSceneProps {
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

const GhostStickmanSVG: React.FC<{pose: CharacterPose; frame: number; fps: number}> = ({
  pose,
  frame,
  fps,
}) => {
  const enter = spring({
    frame,
    fps,
    config: {damping: 16, stiffness: 120, mass: 0.85},
  });
  const sway = Math.sin(frame / 9);
  const floatY = Math.sin(frame / 11) * 4;
  const headR = 38;
  let lean = 0;
  let lHand: [number, number] = [-48, 8];
  let rHand: [number, number] = [48, 8];

  if (pose === 'shocked') {
    lean = -6;
    lHand = [-70, -108];
    rHand = [70, -108];
  } else if (pose === 'think') {
    lean = 4;
    lHand = [-44, 10];
    rHand = [18, -112];
  } else if (pose === 'explain') {
    lHand = [-66, -45 + sway * 8];
    rHand = [74, -55 - sway * 8];
  } else if (pose === 'run') {
    lean = 14;
    lHand = [-62 + Math.sin(frame / 3) * 26, -34];
    rHand = [62 - Math.sin(frame / 3) * 26, -34];
  }

  const ink = '#0B0F13';
  const limbStroke = 13;

  return (
    <g transform={`translate(0, ${floatY}) rotate(${lean}) scale(${0.92 + enter * 0.08})`}>
      {/* Thin black stick body & limbs */}
      <line x1={0} y1={-110} x2={0} y2={6} stroke={ink} strokeWidth={limbStroke} strokeLinecap="round" />
      <path d={`M 0 -86 Q -28 -48 ${lHand[0]} ${lHand[1]}`} fill="none" stroke={ink} strokeWidth={limbStroke - 2} strokeLinecap="round" />
      <path d={`M 0 -86 Q 28 -48 ${rHand[0]} ${rHand[1]}`} fill="none" stroke={ink} strokeWidth={limbStroke - 2} strokeLinecap="round" />
      <line x1={0} y1={6} x2={-28} y2={112} stroke={ink} strokeWidth={limbStroke - 1} strokeLinecap="round" />
      <line x1={0} y1={6} x2={28} y2={112} stroke={ink} strokeWidth={limbStroke - 1} strokeLinecap="round" />

      {/* Round eerie white head + tiny black dot eyes */}
      <circle cx={0} cy={-146} r={headR} fill="#E2E8F0" stroke={ink} strokeWidth={8} />
      <circle cx={-12} cy={-150} r={4.5} fill={ink} />
      <circle cx={12} cy={-150} r={4.5} fill={ink} />
      {pose === 'shocked' ? (
        <ellipse cx={0} cy={-130} rx={6} ry={9} fill={ink} />
      ) : (
        <line x1={-8} y1={-130} x2={8} y2={-130} stroke={ink} strokeWidth={4} strokeLinecap="round" />
      )}
    </g>
  );
};

export const StickHorrorScene: React.FC<StickHorrorSceneProps> = ({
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
  const P = THEME_PALETTES.stick_horror;

  const videoSrc = resolveMedia(scene.video_src);
  const imgSrc = resolveMedia(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  // Subtle fluorescent flicker effect (eerie without harsh flashing)
  const flicker = frame % 29 === 0 || frame % 31 === 0 ? 0.84 : 1;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  // Smooth 105% -> 115% slow eerie zoom recommended by Stick Horror guide
  const zoomScale = interpolate(progress, [0, 1], [1.05, 1.15]);
  const panX = interpolate(progress, [0, 1], [sceneIndex % 2 === 0 ? -12 : 12, sceneIndex % 2 === 0 ? 12 : -12]);

  const fadeOpacity = interpolate(
    frame,
    [0, 7, Math.max(9, durationInFrames - 7), durationInFrames],
    [0, 1, 1, 0.15],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const kwPop = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: {damping: 14, stiffness: 170},
  });

  // Style tone tweak if flashback preset selected
  const preset = scene.style_preset || 'modern_haunting';
  const gradeFilter =
    preset === 'thai_mural'
      ? 'sepia(0.62) contrast(1.08) brightness(0.88)'
      : preset === 'warm_memory'
        ? 'sepia(0.35) saturate(1.18) brightness(0.95)'
        : 'contrast(1.1) saturate(0.85) brightness(0.9)';

  const sceneMs = (durationInFrames / fps) * 1000;
  let playbackRate = 1;
  let shouldLoop = false;
  let loopFrames = durationInFrames;
  if (scene.video_duration_ms && scene.video_duration_ms > 500 && scene.video_duration_ms < sceneMs) {
    const ratio = scene.video_duration_ms / sceneMs;
    if (ratio >= 0.8) {
      playbackRate = Math.max(0.8, Number(ratio.toFixed(3)));
    } else {
      shouldLoop = true;
      loopFrames = Math.max(15, Math.floor((scene.video_duration_ms / 1000) * fps));
    }
  }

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
      {videoSrc ? (
        shouldLoop ? (
          <Loop durationInFrames={loopFrames}>
            <OffthreadVideo
              src={videoSrc}
              muted
              playbackRate={playbackRate}
              style={{width: '100%', height: '100%', objectFit: 'cover', filter: gradeFilter}}
            />
          </Loop>
        ) : (
          <OffthreadVideo
            src={videoSrc}
            muted
            playbackRate={playbackRate}
            style={{width: '100%', height: '100%', objectFit: 'cover', filter: gradeFilter}}
          />
        )
      ) : imgSrc ? (
        <Img
          src={imgSrc}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `translate3d(${panX}px, 0, 0) scale(${zoomScale})`,
            filter: gradeFilter,
          }}
        />
      ) : (
        /* Dim Teal Concrete Corridor + Flickering Light + Ghost Stick Silhouette Fallback */
        <div style={{position: 'absolute', inset: 0, transform: `scale(${zoomScale})`}}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                preset === 'thai_mural'
                  ? 'radial-gradient(circle at 50% 42%, #3D2E1E 0%, #1F1810 60%, #0E0A06 100%)'
                  : preset === 'warm_memory'
                    ? 'radial-gradient(circle at 50% 42%, #422714 0%, #241409 60%, #110904 100%)'
                    : 'radial-gradient(circle at 50% 35%, #183036 0%, #0D1B20 58%, #060B0E 100%)',
              opacity: flicker,
            }}
          />
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{position: 'absolute', inset: 0}}
          >
            {/* Ceiling dim fluorescent fixture */}
            <rect
              x={width * 0.5 - 110}
              y={isVertical ? 260 : 110}
              width={220}
              height={14}
              rx={6}
              fill={P.highlight}
              opacity={0.45 * flicker}
            />
            <polygon
              points={`${width * 0.5 - 95},${isVertical ? 274 : 124} ${width * 0.5 + 95},${isVertical ? 274 : 124} ${width * 0.5 + 260},${height} ${width * 0.5 - 260},${height}`}
              fill={P.secondaryGlow || 'rgba(163, 177, 138, 0.08)'}
            />
            <g transform={`translate(${width * 0.5}, ${isVertical ? height * 0.56 : height * 0.58}) scale(${isVertical ? 1.55 : 1.38})`}>
              <GhostStickmanSVG pose={scene.character_pose || 'explain'} frame={frame} fps={fps} />
            </g>
          </svg>
        </div>
      )}

      {/* Atmospheric Fog Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 46%, transparent 38%, rgba(6, 12, 16, 0.62) 82%, rgba(4, 7, 10, 0.92) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Case / Shot Code (S01, S02...) */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 82 : 34,
          left: isVertical ? 54 : 64,
          right: isVertical ? 54 : 64,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: FONTS.label,
          fontSize: isVertical ? 22 : 19,
          fontWeight: 700,
          color: P.mutedText,
          zIndex: 25,
        }}
      >
        <span>
          S{String(sceneIndex + 1).padStart(2, '0')} / S{String(totalScenes).padStart(2, '0')}
        </span>
        <span style={{color: P.accentPrimary}}>● {preset === 'thai_mural' ? 'FLASHBACK • MURAL' : preset === 'warm_memory' ? 'MEMORY' : 'NIGHT CASE'}</span>
      </div>

      {/* Eerie Keyword Banner */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 165 : 88,
            left: 52,
            right: 52,
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${interpolate(kwPop, [0, 1], [0.9, 1])})`,
            opacity: kwPop,
            zIndex: 25,
          }}
        >
          <div
            style={{
              backgroundColor: textStyle.headlineBgColor || 'rgba(11, 20, 24, 0.9)',
              border: `2.5px solid ${P.accentPrimary}`,
              borderLeft: `8px solid ${P.highlight}`,
              borderRadius: 8,
              padding: isVertical ? '12px 26px' : '10px 30px',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.72)',
            }}
          >
            <span
              style={{
                fontFamily: textStyle.headlineFontFamily,
                fontSize: Math.round((isVertical ? 38 : 34) * textStyle.headlineScale),
                fontWeight: 800,
                color: textStyle.headlineColor || P.mainText,
                letterSpacing: 0.5,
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
