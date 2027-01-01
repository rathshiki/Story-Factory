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

interface ClaymationSceneProps {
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

export const ClaymationScene: React.FC<ClaymationSceneProps> = ({
  scene,
  sceneIndex,
  isVertical,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const textStyle = useTextStyle();
  const P = THEME_PALETTES.claymation_3d;

  const videoSrc = resolveMedia(scene.video_src);
  const imgSrc = resolveMedia(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  // Stop-motion 12fps step (steps every ~3 frames at 30fps)
  const stopStep = Math.floor(frame / 3);
  const clayWobble = [-1.6, 1.2, -0.8, 1.8][stopStep % 4];
  const squashY = 1 + [-0.03, 0.03, -0.02, 0.02][stopStep % 4];

  const pop = spring({
    frame,
    fps,
    config: {damping: 12, stiffness: 160, mass: 0.75},
  });
  const fadeOpacity = interpolate(
    frame,
    [0, 7, Math.max(9, durationInFrames - 7), durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const pose: CharacterPose = scene.character_pose || 'explain';
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const kbScale = interpolate(progress, [0, 1], [1.03, 1.1]);

  const charX = isVertical ? width * 0.5 : width * 0.4;
  const charY = isVertical ? height * 0.56 : height * 0.58;
  const clayBodyColor = sceneIndex % 2 === 0 ? P.teal : P.coral;
  const clayAccent = sceneIndex % 2 === 0 ? P.coral : P.purple;
  const armRightRot =
    pose === 'happy' || pose === 'shocked'
      ? -125 + (stopStep % 2) * 14
      : pose === 'explain'
        ? -45 + (stopStep % 3) * 12
        : pose === 'run'
          ? ((stopStep % 2 === 0 ? 1 : -1) * 32)
          : -10;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        opacity: fadeOpacity,
        background: `radial-gradient(circle at 50% 35%, ${P.wall} 0%, ${P.background} 70%, #F59E0B 100%)`,
      }}
    >
      {videoSrc ? (
        <Loop durationInFrames={Math.max(30, durationInFrames)}>
          <OffthreadVideo
            src={videoSrc}
            style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}}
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
            transform: `scale(${kbScale})`,
          }}
        />
      ) : (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{position: 'absolute', inset: 0}}>
          <defs>
            <radialGradient id={`clayBody-${sceneIndex}`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="45%" stopColor={clayBodyColor} stopOpacity="1" />
              <stop offset="100%" stopColor="#1C1917" stopOpacity="0.45" />
            </radialGradient>
            <radialGradient id={`clayHead-${sceneIndex}`} cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFF7ED" />
              <stop offset="55%" stopColor="#FDBA74" />
              <stop offset="100%" stopColor="#C2410C" />
            </radialGradient>
            <filter id="claySoftShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="8" dy="14" stdDeviation="10" floodColor="#78350F" floodOpacity="0.32" />
            </filter>
          </defs>

          {/* Warm Tabletop Miniature Diorama */}
          <rect x={0} y={height * 0.66} width={width} height={height * 0.36} fill={P.table} />
          <ellipse cx={width * 0.5} cy={height * 0.66} rx={width * 0.72} ry={54} fill="#F59E0B" opacity={0.55} />

          {/* Background Soft Clay Props (Molded Hills / Spheres) */}
          <circle cx={isVertical ? 140 : 230} cy={height * 0.64} r={68} fill={P.purple} opacity={0.82} filter="url(#claySoftShadow)" />
          <circle cx={isVertical ? width - 130 : width - 240} cy={height * 0.63} r={82} fill={clayAccent} opacity={0.82} filter="url(#claySoftShadow)" />

          {/* Tactile Clay Figurine with 12fps Stop-Motion Jitter */}
          <g
            transform={`translate(${charX}, ${charY}) rotate(${clayWobble}) scale(${isVertical ? 1.05 : 1.15}, ${
              (isVertical ? 1.05 : 1.15) * squashY
            })`}
            filter="url(#claySoftShadow)"
          >
            <ellipse cx={0} cy={140} rx={78} ry={18} fill="rgba(41,37,36,0.28)" />

            {/* Stubby Clay Legs */}
            <rect x={-46} y={62} width={34} height={74} rx={17} fill="#57534E" />
            <rect x={12} y={62} width={34} height={74} rx={17} fill="#44403C" />
            <ellipse cx={-32} cy={132} rx={24} ry={14} fill="#1C1917" />
            <ellipse cx={30} cy={132} rx={24} ry={14} fill="#1C1917" />

            {/* Left Clay Arm */}
            <g transform={`rotate(${pose === 'think' ? -110 : 18} -48 -24)`}>
              <rect x={-72} y={-28} width={30} height={82} rx={15} fill={clayBodyColor} />
              <circle cx={-57} cy={52} r={17} fill="#FDBA74" />
            </g>

            {/* Right Clay Arm */}
            <g transform={`rotate(${armRightRot} 48 -24)`}>
              <rect x={42} y={-28} width={30} height={82} rx={15} fill={clayBodyColor} />
              <circle cx={57} cy={52} r={17} fill="#FDBA74" />
            </g>

            {/* Plump Sculpted Torso */}
            <rect x={-56} y={-44} width={112} height={116} rx={44} fill={clayBodyColor} />
            <rect x={-56} y={-44} width={112} height={116} rx={44} fill={`url(#clayBody-${sceneIndex})`} opacity={0.65} />

            {/* Sculpted Clay Head + White Clay Eyeballs + Fingerprint Sheen */}
            <g transform={`translate(0, -104) rotate(${pose === 'think' ? -8 : 0})`}>
              <ellipse cx={0} cy={0} rx={58} ry={54} fill={`url(#clayHead-${sceneIndex})`} />
              {/* Tactile thumbprint grooves */}
              <path d="M -28 -36 Q -18 -42 -8 -35" fill="none" stroke="rgba(255,255,255,0.38)" strokeWidth={3} strokeLinecap="round" />
              {/* Big Clay Nose */}
              <ellipse cx={0} cy={6} rx={13} ry={10} fill="#EA580C" />
              {/* Big Clay Eyes */}
              <circle cx={-20} cy={-12} r={14} fill="#FFFFFF" />
              <circle cx={20} cy={-12} r={14} fill="#FFFFFF" />
              <circle cx={-18} cy={-11} r={6} fill={P.ink} />
              <circle cx={22} cy={-11} r={6} fill={P.ink} />
              {/* Sculpted Clay Mouth */}
              {pose === 'shocked' ? (
                <ellipse cx={0} cy={30} rx={13} ry={16} fill="#7C2D12" />
              ) : pose === 'happy' ? (
                <path d="M -22 24 Q 0 44 22 24" fill="none" stroke="#7C2D12" strokeWidth={6} strokeLinecap="round" />
              ) : (
                <path d="M -16 28 Q 0 35 16 28" fill="none" stroke="#7C2D12" strokeWidth={5.5} strokeLinecap="round" />
              )}
            </g>
          </g>

          {/* Sculpted Prop Clay Signpost (Right / Top) */}
          <g transform={`translate(${isVertical ? width * 0.78 : width * 0.72}, ${isVertical ? height * 0.34 : height * 0.44}) scale(${interpolate(pop, [0, 1], [0.75, 1])})`} filter="url(#claySoftShadow)">
            <circle cx={0} cy={0} r={54} fill={clayAccent} />
            <circle cx={-16} cy={-18} r={14} fill="rgba(255,255,255,0.32)" />
            <text x={0} y={14} textAnchor="middle" fontSize="48" fontWeight="900" fill="#FFFFFF">
              {scene.prop_icon === 'money' ? '฿' : scene.prop_icon === 'lightbulb' ? '★' : scene.prop_icon === 'chart' ? '▲' : '?'}
            </text>
          </g>
        </svg>
      )}

      {/* Handcrafted Clay Headline Banner */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 145 : 70,
            left: 52,
            right: 52,
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${interpolate(pop, [0, 1], [0.88, 1])}) rotate(${clayWobble * 0.4}deg)`,
            zIndex: 25,
          }}
        >
          <div
            style={{
              backgroundColor: textStyle.headlineBgColor || '#FFFFFF',
              border: `4px solid ${P.ink}`,
              boxShadow: `0 10px 0 ${clayAccent}`,
              borderRadius: 28,
              padding: isVertical ? '12px 30px' : '11px 34px',
            }}
          >
            <span
              style={{
                fontFamily: textStyle.headlineFontFamily,
                fontSize: Math.round((isVertical ? 40 : 38) * textStyle.headlineScale),
                fontWeight: 800,
                color: textStyle.headlineColor || P.ink,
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
