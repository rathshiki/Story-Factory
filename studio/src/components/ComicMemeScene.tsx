import React from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from '../fonts';
import {useTextStyle} from '../TextStyleContext';
import {CharacterPose, SceneItem, THEME_PALETTES} from '../types';

interface ComicMemeSceneProps {
  scene: SceneItem;
  sceneIndex: number;
  totalScenes: number;
  lang: 'th' | 'en';
  isVertical: boolean;
  durationInFrames: number;
}

type MemeMood = 'happy' | 'evil' | 'shocked' | 'smug' | 'rage' | 'awkward';

const mapPoseToMood = (pose?: CharacterPose, idx = 0): MemeMood => {
  if (pose === 'happy') return 'happy';
  if (pose === 'shocked') return 'shocked';
  if (pose === 'think') return 'evil';
  if (pose === 'run') return 'rage';
  if (pose === 'idle') return 'awkward';
  if (pose === 'explain') return 'smug';
  const cycle: MemeMood[] = ['happy', 'evil', 'shocked', 'smug'];
  return cycle[idx % cycle.length];
};

const resolveImg = (src?: string): string | null => {
  if (!src) return null;
  if (src.startsWith('http://') || src.startsWith('https://')) return src;
  return staticFile(src.replace(/^\/+/, ''));
};

export const ComicMemeScene: React.FC<ComicMemeSceneProps> = ({
  scene,
  sceneIndex,
  lang,
  isVertical,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const textStyle = useTextStyle();
  const P = THEME_PALETTES.comic_meme;

  const mood = mapPoseToMood(scene.character_pose, sceneIndex);
  const isChaosMood = mood === 'evil' || mood === 'shocked' || mood === 'rage';

  // 2-beat jump-cut framing: Beat 1 (0..35%) -> Beat 2 tilt/reaction (35..68%) -> Beat 3 dramatic close-up (68%+)
  const beat1End = Math.floor(durationInFrames * 0.35);
  const beat2End = Math.floor(durationInFrames * 0.68);
  const beatStage = frame >= beat2End ? 2 : frame >= beat1End ? 1 : 0;
  const isPunchedIn = beatStage >= 1;
  const stageStart = beatStage === 2 ? beat2End : beatStage === 1 ? beat1End : 0;

  const punchSpring = spring({
    frame: Math.max(0, frame - stageStart),
    fps,
    config: {damping: 11, stiffness: 215, mass: 0.52},
  });

  // Squash and stretch entrance per micro-beat
  const scaleX = interpolate(punchSpring, [0, 0.5, 1], [1.14, 0.94, 1]);
  const scaleY = interpolate(punchSpring, [0, 0.5, 1], [0.86, 1.07, 1]);
  const cameraScale = beatStage === 2 ? 1.24 : beatStage === 1 ? 1.11 : 1.0;
  const cameraRot = beatStage === 1 ? -1.8 : beatStage === 2 ? 1.4 : 0;
  const cameraY = beatStage === 2 ? 8 : beatStage === 1 ? -6 : 0;
  const armBounce = Math.sin(frame / 4) * 8;
  const isBlinking = frame % 48 >= 45;

  const imgSrc = resolveImg(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  // Subtle rapid comedic shake when shocked/rage
  const shakeX =
    mood === 'rage' || (mood === 'shocked' && isPunchedIn)
      ? Math.sin(frame * 1.9) * 6
      : 0;

  const bgColor = isChaosMood && isPunchedIn ? P.chaosBg : isChaosMood ? '#FDE8E5' : P.background;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: bgColor,
        overflow: 'hidden',
      }}
    >
      {/* Top Bold Meme Headline (Ref 3 "WHY COMMAS MATTER" style) */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 96 : 42,
          left: 48,
          right: 48,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          zIndex: 30,
        }}
      >
        <div
          style={{
            fontFamily: textStyle.headlineFontFamily,
            fontSize: Math.round((isVertical ? 48 : 44) * textStyle.headlineScale),
            fontWeight: 800,
            color: textStyle.headlineColor || P.red,
            backgroundColor: textStyle.headlineBgColor || undefined,
            padding: textStyle.headlineBgColor ? '8px 22px' : undefined,
            borderRadius: textStyle.headlineBgColor ? 10 : undefined,
            textTransform: 'uppercase',
            textAlign: 'center',
            lineHeight: 1.12,
          }}
        >
          {scene.on_screen_keyword || (lang === 'th' ? 'เรื่องนี้มีเงื่อนงำ!' : 'WAIT A SECOND!')}
        </div>
      </div>

      {/* Cartoon Stage with Jump-Cut & Squash-and-Stretch */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `translate(${shakeX}px, ${cameraY}px) scale(${cameraScale}) rotate(${cameraRot}deg)`,
        }}
      >
        {imgSrc ? (
          <div
            style={{
              width: isVertical ? 760 : 900,
              height: isVertical ? 760 : 540,
              borderRadius: 24,
              border: `8px solid ${P.ink}`,
              boxShadow: `12px 12px 0px ${P.ink}`,
              overflow: 'hidden',
              backgroundColor: '#FFF',
              transform: `scale(${scaleX}, ${scaleY})`,
            }}
          >
            <Img src={imgSrc} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
          </div>
        ) : (
          /* Expressive Big-Eyed Cartoon Meme Character SVG */
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{
              transform: `scale(${scaleX}, ${scaleY})`,
            }}
          >
            <g transform={`translate(${width / 2}, ${height * (isVertical ? 0.49 : 0.49)}) scale(${isVertical ? 1.48 : 1.38})`}>
              {/* Shadow */}
              <ellipse cx={0} cy={175} rx={110} ry={18} fill="rgba(0,0,0,0.12)" />

              {/* Cartoon Body + Tie (Ref 3 style) */}
              <path
                d="M -52 25 L 52 25 L 62 120 L -62 120 Z"
                fill="#FFFFFF"
                stroke={P.ink}
                strokeWidth={9}
                strokeLinejoin="round"
              />
              {/* Black Tie */}
              <polygon points="0,28 -13,54 0,108 13,54" fill={P.ink} />
              {/* Legs */}
              <path d="M -30 120 L -34 170 L -54 170" fill="none" stroke={P.ink} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
              <path d="M 30 120 L 34 170 L 54 170" fill="none" stroke={P.ink} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />

              {/* Arms per mood */}
              {mood === 'evil' ? (
                <g>
                  <path d="M -52 46 L -18 82 L 0 68" fill="none" stroke={P.ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M 52 46 L 18 82 L 0 68" fill="none" stroke={P.ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              ) : mood === 'shocked' || mood === 'rage' ? (
                <g>
                  <path d="M -52 44 L -105 -15 L -92 -65" fill="none" stroke={P.ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M 52 44 L 105 -15 L 92 -65" fill="none" stroke={P.ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              ) : (
                <g>
                  <path d="M -52 44 L -94 82 L -70 105" fill="none" stroke={P.ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M 52 44 L 98 18 L 116 -12" fill="none" stroke={P.ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )}

              {/* Big Expressive Cartoon Head */}
              <ellipse cx={0} cy={-55} rx={96} ry={78} fill="#FFFFFF" stroke={P.ink} strokeWidth={9} />

              {/* Huge Comic Eyes */}
              <ellipse cx={-26} cy={-64} rx={27} ry={mood === 'evil' ? 22 : 30} fill="#FFFFFF" stroke={P.ink} strokeWidth={7} />
              <ellipse cx={26} cy={-64} rx={27} ry={mood === 'evil' ? 22 : 30} fill="#FFFFFF" stroke={P.ink} strokeWidth={7} />

              {/* Pupils (blink every ~48 frames) */}
              {isBlinking ? (
                <g>
                  <line x1={-40} y1={-62} x2={-12} y2={-62} stroke={P.ink} strokeWidth={7} strokeLinecap="round" />
                  <line x1={12} y1={-62} x2={40} y2={-62} stroke={P.ink} strokeWidth={7} strokeLinecap="round" />
                </g>
              ) : (
                <g>
                  <circle cx={mood === 'smug' ? -18 : -24} cy={-62} r={mood === 'shocked' ? 5 : 9} fill={P.ink} />
                  <circle cx={mood === 'smug' ? 34 : 24} cy={-62} r={mood === 'shocked' ? 5 : 9} fill={P.ink} />
                </g>
              )}

              {/* Floating Reaction Badge on Beat 1+ */}
              {isPunchedIn && (
                <text
                  x={125}
                  y={-110 + armBounce * 0.5}
                  fontSize="58"
                  fontWeight="900"
                  fill={P.red}
                  fontFamily={FONTS.en}
                >
                  {mood === 'evil' ? '😈' : mood === 'shocked' || mood === 'rage' ? '?!' : '!'}
                </text>
              )}

              {/* Eyebrows & Mouth per mood */}
              {mood === 'evil' ? (
                <g>
                  <line x1={-56} y1={-96} x2={-4} y2={-74} stroke={P.ink} strokeWidth={9} strokeLinecap="round" />
                  <line x1={56} y1={-96} x2={4} y2={-74} stroke={P.ink} strokeWidth={9} strokeLinecap="round" />
                  <path d="M -30 -18 Q 0 2 34 -24" fill="none" stroke={P.ink} strokeWidth={7} strokeLinecap="round" />
                </g>
              ) : mood === 'shocked' || mood === 'rage' ? (
                <g>
                  <path d="M -52 -106 Q -28 -120 -6 -104" fill="none" stroke={P.ink} strokeWidth={7} strokeLinecap="round" />
                  <path d="M 6 -104 Q 28 -120 52 -106" fill="none" stroke={P.ink} strokeWidth={7} strokeLinecap="round" />
                  <ellipse cx={0} cy={-14} rx={22} ry={24} fill={P.red} stroke={P.ink} strokeWidth={7} />
                  {/* Sweat / Shock Lines */}
                  <line x1={-125} y1={-110} x2={-155} y2={-135} stroke={P.red} strokeWidth={8} strokeLinecap="round" />
                  <line x1={125} y1={-110} x2={155} y2={-135} stroke={P.red} strokeWidth={8} strokeLinecap="round" />
                </g>
              ) : mood === 'happy' ? (
                <g>
                  <path d="M -28 -22 Q 0 6 28 -22 Z" fill={P.red} stroke={P.ink} strokeWidth={6} />
                </g>
              ) : (
                <g>
                  <line x1={-46} y1={-100} x2={-8} y2={-100} stroke={P.ink} strokeWidth={7} strokeLinecap="round" />
                  <path d="M 6 -104 Q 28 -116 48 -98" fill="none" stroke={P.ink} strokeWidth={7} strokeLinecap="round" />
                  <path d="M -20 -18 Q 6 -12 26 -24" fill="none" stroke={P.ink} strokeWidth={7} strokeLinecap="round" />
                </g>
              )}
            </g>
          </svg>
        )}
      </div>
    </div>
  );
};
