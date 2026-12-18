import React from 'react';
import {Img, Loop, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from '../fonts';
import {SceneItem, THEME_PALETTES} from '../types';

interface RealisticVideoSceneProps {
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

export const RealisticVideoScene: React.FC<RealisticVideoSceneProps> = ({
  scene,
  sceneIndex,
  totalScenes,
  lang,
  isVertical,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const P = THEME_PALETTES.realistic_ai_video;

  const videoSrc = resolveMedia(scene.video_src);
  const fallbackImgSrc = resolveMedia(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  const crossfade = interpolate(
    frame,
    [0, 10, Math.max(12, durationInFrames - 10), durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const sceneMs = (durationInFrames / fps) * 1000;
  let playbackRate = 1;
  let shouldLoop = false;
  let loopFrames = durationInFrames;

  if (scene.video_duration_ms && scene.video_duration_ms > 500 && scene.video_duration_ms < sceneMs) {
    const ratio = scene.video_duration_ms / sceneMs;
    if (ratio >= 0.65) {
      playbackRate = Math.max(0.65, Number(ratio.toFixed(3)));
    } else {
      shouldLoop = true;
      loopFrames = Math.max(15, Math.floor((scene.video_duration_ms / 1000) * fps));
    }
  }

  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const kbScale = interpolate(progress, [0, 1], [1.0, 1.12]);
  const kbX = interpolate(progress, [0, 1], [sceneIndex % 2 === 0 ? -18 : 18, sceneIndex % 2 === 0 ? 18 : -18]);

  const videoElement = videoSrc ? (
    <OffthreadVideo
      src={videoSrc}
      muted
      playbackRate={playbackRate}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        filter: 'contrast(1.06) saturate(1.05)',
      }}
    />
  ) : null;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: P.background,
        opacity: crossfade,
        overflow: 'hidden',
      }}
    >
      {videoElement ? (
        shouldLoop ? (
          <Loop durationInFrames={loopFrames}>{videoElement}</Loop>
        ) : (
          videoElement
        )
      ) : fallbackImgSrc ? (
        <Img
          src={fallbackImgSrc}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `translate3d(${kbX}px, 0, 0) scale(${kbScale})`,
            filter: 'contrast(1.08) saturate(0.95)',
          }}
        />
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            background:
              'radial-gradient(circle at 50% 42%, #1E293B 0%, #0F172A 55%, #06080D 100%)',
            transform: `scale(${kbScale})`,
          }}
        />
      )}

      {/* Subtle Cinematic Vignette & Film Grade */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 45%, transparent 50%, rgba(8, 10, 15, 0.55) 85%, rgba(4, 6, 10, 0.9) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Documentary HUD Header */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 90 : 34,
          left: isVertical ? 52 : 56,
          right: isVertical ? 52 : 56,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: FONTS.caption,
          fontSize: isVertical ? 20 : 18,
          color: P.mutedText,
          letterSpacing: '0.12em',
          textShadow: '0 2px 8px rgba(0,0,0,0.85)',
        }}
      >
        <span>
          SCENE {String(sceneIndex + 1).padStart(2, '0')} / {String(totalScenes).padStart(2, '0')}
        </span>
        <span style={{color: P.accentPrimary}}>
          {videoSrc ? '● AI LIVE FOOTAGE' : '● ARCHIVE STILL'}
        </span>
      </div>

      {/* Documentary Keyword Callout */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 175 : 88,
            left: isVertical ? 52 : 56,
            background: 'rgba(8, 10, 15, 0.78)',
            borderLeft: `5px solid ${P.accentPrimary}`,
            padding: isVertical ? '10px 22px' : '10px 26px',
            borderRadius: '0 8px 8px 0',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.65)',
          }}
        >
          <span
            style={{
              fontFamily: lang === 'th' ? FONTS.th : FONTS.en,
              fontSize: isVertical ? 32 : 30,
              fontWeight: 700,
              color: P.mainText,
              letterSpacing: '0.04em',
            }}
          >
            {scene.on_screen_keyword}
          </span>
        </div>
      ) : null}
    </div>
  );
};
