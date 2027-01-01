import React from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from '../fonts';
import {useTextStyle} from '../TextStyleContext';
import {BRAND_PALETTE, EvidenceCutout, SceneItem} from '../types';
import {PinPoint, RedStringOverlay} from './RedStringOverlay';

interface EvidenceBoardSceneProps {
  scene: SceneItem;
  sceneIndex: number;
  totalScenes: number;
  lang: 'th' | 'en';
  isVertical: boolean;
  durationInFrames: number;
}

const resolveAssetPath = (pathOrId?: string): string | null => {
  if (!pathOrId) return null;
  if (pathOrId.startsWith('http://') || pathOrId.startsWith('https://')) {
    return pathOrId;
  }
  const clean = pathOrId.replace(/^\/+/, '');
  return staticFile(clean);
};

export const EvidenceBoardScene: React.FC<EvidenceBoardSceneProps> = ({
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

  const progress = Math.min(1, frame / Math.max(1, durationInFrames));

  // 2.5D camera motion per scene
  let camScale = 1;
  let camX = 0;
  let camY = 0;
  let camZ = 0;
  let rotX = 0;
  let rotY = 0;

  if (scene.camera_movement === 'zoom_slow_in') {
    camScale = interpolate(progress, [0, 1], [1.0, 1.09]);
    camZ = interpolate(progress, [0, 1], [0, 75]);
    rotY = interpolate(progress, [0, 1], [-1.5, 1.2]);
    rotX = interpolate(progress, [0, 1], [0.8, -0.5]);
  } else if (scene.camera_movement === 'pan_right_tilt') {
    camScale = 1.05;
    camX = interpolate(progress, [0, 1], [28, -32]);
    camY = interpolate(progress, [0, 1], [12, -14]);
    rotY = interpolate(progress, [0, 1], [-3.0, 2.8]);
    rotX = interpolate(progress, [0, 1], [1.6, -1.2]);
  } else {
    // zoom_out_reveal
    camScale = interpolate(progress, [0, 1], [1.14, 1.0]);
    camZ = interpolate(progress, [0, 1], [95, 0]);
    rotY = interpolate(progress, [0, 1], [2.2, -1.0]);
    rotX = interpolate(progress, [0, 1], [-1.2, 0.8]);
  }

  // Scene fade in / subtle shutter flash
  const sceneOpacity = interpolate(
    frame,
    [0, 10, Math.max(12, durationInFrames - 8), durationInFrames],
    [0, 1, 1, 0.15],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  // Drifting fog parallax
  const fogX1 = interpolate(progress, [0, 1], [-120, 140]);
  const fogX2 = interpolate(progress, [0, 1], [110, -130]);

  const bgSrc = resolveAssetPath(scene.background_image);
  const cutouts: EvidenceCutout[] = (scene.evidence_cutouts || []).slice(0, 2);

  // Polaroid placements & pin anchors for red string
  const cardConfigs =
    cutouts.length === 1
      ? isVertical
        ? [{left: 265, top: 540, w: 550, h: 540, tilt: -2.6, z: 55, pinX: 540, pinY: 558}]
        : [{left: 670, top: 230, w: 580, h: 550, tilt: -2.2, z: 55, pinX: 960, pinY: 248}]
      : isVertical
        ? [
            {left: 110, top: 340, w: 500, h: 490, tilt: -4.2, z: 45, pinX: 360, pinY: 356},
            {left: 465, top: 880, w: 490, h: 480, tilt: 4.8, z: 85, pinX: 710, pinY: 896},
          ]
        : [
            {left: 200, top: 215, w: 540, h: 520, tilt: -4.5, z: 48, pinX: 470, pinY: 232},
            {left: 1140, top: 265, w: 540, h: 520, tilt: 4.2, z: 85, pinX: 1410, pinY: 282},
          ];

  const stringPoints: PinPoint[] = [];
  if (cutouts.length === 1) {
    stringPoints.push(
      {x: isVertical ? 140 : 120, y: isVertical ? 280 : 160},
      {x: cardConfigs[0].pinX, y: cardConfigs[0].pinY},
      {x: isVertical ? 940 : 1780, y: isVertical ? 1120 : 620},
    );
  } else if (cutouts.length >= 2) {
    stringPoints.push(
      {x: isVertical ? 110 : 115, y: isVertical ? 260 : 170},
      {x: cardConfigs[0].pinX, y: cardConfigs[0].pinY},
      {x: cardConfigs[1].pinX, y: cardConfigs[1].pinY},
      {x: isVertical ? 960 : 1810, y: isVertical ? 1480 : 780},
    );
  }

  // Keyword stamp animation
  const kwSpring = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: {damping: 16, stiffness: 140, mass: 0.7},
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: BRAND_PALETTE.background,
        overflow: 'hidden',
        opacity: sceneOpacity,
        perspective: 1400,
      }}
    >
      {/* 2.5D Camera Rig */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transformStyle: 'preserve-3d',
          transform: `translate3d(${camX}px, ${camY}px, ${camZ}px) scale(${camScale}) rotateX(${rotX}deg) rotateY(${rotY}deg)`,
        }}
      >
        {/* Deep Background Layer (Z = -180px) */}
        <div
          style={{
            position: 'absolute',
            inset: -120,
            transform: 'translate3d(0, 0, -180px) scale(1.2)',
          }}
        >
          {bgSrc ? (
            <Img
              src={bgSrc}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                filter: 'brightness(0.42) contrast(1.16) saturate(0.72)',
              }}
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                background:
                  'radial-gradient(circle at 50% 40%, #1F2838 0%, #0E131D 60%, #07090E 100%)',
              }}
            />
          )}
        </div>

        {/* Investigator Board Grid & Coordinates Layer (Z = -40px) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: 'translate3d(0, 0, -40px)',
            backgroundImage: `
              linear-gradient(rgba(200, 191, 167, 0.045) 1px, transparent 1px),
              linear-gradient(90deg, rgba(200, 191, 167, 0.045) 1px, transparent 1px)
            `,
            backgroundSize: '80px 80px',
          }}
        />

        {/* Amber Investigator Desk Spotlight */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: isVertical
              ? 'radial-gradient(ellipse 80% 55% at 50% 46%, rgba(212, 158, 53, 0.16), transparent 72%)'
              : 'radial-gradient(ellipse 65% 65% at 50% 48%, rgba(212, 158, 53, 0.15), transparent 72%)',
            pointerEvents: 'none',
          }}
        />

        {/* Evidence Polaroid Cutouts */}
        {cutouts.map((cutout, idx) => {
          const cfg = cardConfigs[idx];
          const cardPop = spring({
            frame: Math.max(0, frame - (4 + idx * 9)),
            fps,
            config: {damping: 15, stiffness: 120, mass: 0.8},
          });
          const cardSrc = resolveAssetPath(cutout.image_src || `assets/${cutout.image_id}.png`);
          const cardSlideY = interpolate(cardPop, [0, 1], [65, 0]);
          const cardScale = interpolate(cardPop, [0, 1], [0.88, 1]);

          return (
            <div
              key={`${cutout.image_id}-${idx}`}
              style={{
                position: 'absolute',
                left: cfg.left,
                top: cfg.top,
                width: cfg.w,
                height: cfg.h,
                transform: `translate3d(0, ${cardSlideY}px, ${cfg.z}px) rotate(${cfg.tilt}deg) scale(${cardScale})`,
                backgroundColor: BRAND_PALETTE.vintagePaper,
                borderRadius: 4,
                padding: '22px 22px 72px 22px',
                boxShadow: '0 28px 65px rgba(0, 0, 0, 0.85), 0 4px 14px rgba(0,0,0,0.5)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {/* Masking Tape Corners */}
              <div
                style={{
                  position: 'absolute',
                  top: -12,
                  left: 34,
                  width: 78,
                  height: 24,
                  background: 'rgba(218, 206, 175, 0.55)',
                  transform: 'rotate(-16deg)',
                  boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: -12,
                  right: 34,
                  width: 78,
                  height: 24,
                  background: 'rgba(218, 206, 175, 0.55)',
                  transform: 'rotate(14deg)',
                  boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
                }}
              />

              {/* Photo Area */}
              <div
                style={{
                  flex: 1,
                  backgroundColor: '#12161F',
                  overflow: 'hidden',
                  position: 'relative',
                  border: '1px solid rgba(10, 13, 20, 0.35)',
                }}
              >
                {cardSrc ? (
                  <Img
                    src={cardSrc}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      filter: 'contrast(1.12) sepia(0.22)',
                    }}
                  />
                ) : null}

                {/* Exhibit Stamp */}
                <div
                  style={{
                    position: 'absolute',
                    top: 12,
                    left: 12,
                    background: 'rgba(201, 42, 42, 0.9)',
                    color: '#FFFFFF',
                    fontFamily: FONTS.evidence,
                    fontWeight: 700,
                    fontSize: 16,
                    padding: '4px 10px',
                    letterSpacing: '0.08em',
                  }}
                >
                  EXHIBIT #{sceneIndex + 1}-{idx + 1}
                </div>
              </div>

              {/* Handwritten/Typewriter Evidence Caption */}
              <div
                style={{
                  position: 'absolute',
                  left: 22,
                  right: 22,
                  bottom: 14,
                  height: 46,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontFamily: lang === 'th' ? FONTS.th : FONTS.evidence,
                  color: '#191D24',
                  fontWeight: 700,
                  fontSize: isVertical ? 20 : 21,
                  letterSpacing: lang === 'en' ? '0.03em' : '0em',
                }}
              >
                <span style={{overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                  {cutout.caption}
                </span>
                <span
                  style={{
                    fontFamily: FONTS.evidence,
                    fontSize: 14,
                    color: '#5B5342',
                    marginLeft: 10,
                    flexShrink: 0,
                  }}
                >
                  {cutout.image_id.toUpperCase()}
                </span>
              </div>
            </div>
          );
        })}

        {/* Animated Red String & Pins Connecting Evidence */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: 'translate3d(0, 0, 96px)',
            pointerEvents: 'none',
          }}
        >
          <RedStringOverlay width={width} height={height} points={stringPoints} animate delayFrames={7} />
        </div>
      </div>

      {/* Drifting Fog Layer 1 */}
      <div
        style={{
          position: 'absolute',
          inset: -100,
          transform: `translate3d(${fogX1}px, 0, 0)`,
          background:
            'radial-gradient(ellipse 55% 40% at 30% 72%, rgba(160, 175, 200, 0.11), transparent 70%), radial-gradient(ellipse 50% 35% at 75% 28%, rgba(212, 158, 53, 0.08), transparent 70%)',
          pointerEvents: 'none',
        }}
      />
      {/* Drifting Fog Layer 2 */}
      <div
        style={{
          position: 'absolute',
          inset: -100,
          transform: `translate3d(${fogX2}px, 0, 0)`,
          background:
            'radial-gradient(ellipse 60% 38% at 65% 78%, rgba(150, 165, 195, 0.09), transparent 72%)',
          pointerEvents: 'none',
        }}
      />

      {/* Dark Cinematic Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 48%, transparent 45%, rgba(10, 13, 20, 0.65) 82%, rgba(5, 7, 11, 0.94) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* On-Screen Suspense Keyword Stamp */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 180 : 88,
            left: isVertical ? 64 : '50%',
            right: isVertical ? 64 : undefined,
            transform: isVertical
              ? `scale(${interpolate(kwSpring, [0, 1], [0.92, 1])})`
              : `translateX(-50%) scale(${interpolate(kwSpring, [0, 1], [0.92, 1])})`,
            opacity: kwSpring,
            display: 'flex',
            justifyContent: 'center',
            zIndex: 25,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              background: textStyle.headlineBgColor || 'rgba(19, 24, 34, 0.9)',
              border: `2px solid ${BRAND_PALETTE.amberGlow}`,
              boxShadow: '0 0 30px rgba(212, 158, 53, 0.28), 0 12px 30px rgba(0,0,0,0.7)',
              padding: isVertical ? '12px 26px' : '12px 32px',
              borderRadius: 6,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                backgroundColor: BRAND_PALETTE.redString,
                boxShadow: `0 0 12px ${BRAND_PALETTE.redString}`,
              }}
            />
            <span
              style={{
                fontFamily: textStyle.headlineFontFamily,
                fontSize: Math.round((isVertical ? 32 : 30) * textStyle.headlineScale),
                fontWeight: 800,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: textStyle.headlineColor || BRAND_PALETTE.amberGlow,
              }}
            >
              {scene.on_screen_keyword}
            </span>
          </div>
        </div>
      ) : null}

      {/* Top Subtle Investigator Case File Progress */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 96 : 30,
          left: isVertical ? 54 : 56,
          right: isVertical ? 54 : 56,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: FONTS.evidence,
          fontSize: isVertical ? 20 : 18,
          color: BRAND_PALETTE.mutedText,
          letterSpacing: '0.1em',
          zIndex: 25,
          pointerEvents: 'none',
        }}
      >
        <span>
          FILE // 0{sceneIndex + 1}-0{totalScenes}
        </span>
        <span style={{color: BRAND_PALETTE.redString, fontWeight: 700}}>● REC ARCHIVE</span>
      </div>
    </div>
  );
};
