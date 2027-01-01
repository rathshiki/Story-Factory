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
import {CharacterPose, PropIconType, SceneItem, THEME_PALETTES} from '../types';

interface Blocky3DSceneProps {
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

/** Isometric 3-face SVG voxel cube for instant goofy 3D depth. */
const IsoCube: React.FC<{
  x: number;
  y: number;
  size: number;
  topColor: string;
  leftColor: string;
  rightColor: string;
  stroke?: string;
  label?: string;
}> = ({x, y, size, topColor, leftColor, rightColor, stroke = '#0F172A', label}) => {
  const dx = size * 0.86;
  const dy = size * 0.48;
  const h = size * 0.92;
  const topPts = `${x},${y - dy} ${x + dx},${y} ${x},${y + dy} ${x - dx},${y}`;
  const leftPts = `${x - dx},${y} ${x},${y + dy} ${x},${y + dy + h} ${x - dx},${y + h}`;
  const rightPts = `${x},${y + dy} ${x + dx},${y} ${x + dx},${y + h} ${x},${y + dy + h}`;
  return (
    <g>
      <polygon points={topPts} fill={topColor} stroke={stroke} strokeWidth={3} strokeLinejoin="round" />
      <polygon points={leftPts} fill={leftColor} stroke={stroke} strokeWidth={3} strokeLinejoin="round" />
      <polygon points={rightPts} fill={rightColor} stroke={stroke} strokeWidth={3} strokeLinejoin="round" />
      {label ? (
        <text
          x={x}
          y={y + dy + h * 0.62}
          textAnchor="middle"
          fontSize={Math.round(size * 0.56)}
          fontWeight="900"
          fill="#0F172A"
        >
          {label}
        </text>
      ) : null}
    </g>
  );
};

/** Chunky shaded 3D box limb/part for our Roblox/Minecraft R6 character. */
const BlockPart: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  depth?: number;
  front: string;
  side: string;
  top: string;
  rotDeg?: number;
  pivotX?: number;
  pivotY?: number;
}> = ({x, y, w, h, depth = 16, front, side, top, rotDeg = 0, pivotX = 0, pivotY = 0}) => {
  const topPts = `${x},${y} ${x + depth},${y - depth * 0.6} ${x + w + depth},${y - depth * 0.6} ${x + w},${y}`;
  const sidePts = `${x + w},${y} ${x + w + depth},${y - depth * 0.6} ${x + w + depth},${y + h - depth * 0.6} ${x + w},${y + h}`;
  return (
    <g transform={`rotate(${rotDeg} ${pivotX} ${pivotY})`}>
      <polygon points={topPts} fill={top} stroke="#0F172A" strokeWidth={3.5} strokeLinejoin="round" />
      <polygon points={sidePts} fill={side} stroke="#0F172A" strokeWidth={3.5} strokeLinejoin="round" />
      <rect x={x} y={y} width={w} height={h} rx={4} fill={front} stroke="#0F172A" strokeWidth={3.5} />
    </g>
  );
};

export const Blocky3DScene: React.FC<Blocky3DSceneProps> = ({
  scene,
  sceneIndex,
  lang,
  isVertical,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const textStyle = useTextStyle();
  const P = THEME_PALETTES.blocky_3d;

  const videoSrc = resolveMedia(scene.video_src);
  const imgSrc = resolveMedia(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  const pop = spring({
    frame,
    fps,
    config: {damping: 12, stiffness: 150, mass: 0.75},
  });

  const fadeOpacity = interpolate(
    frame,
    [0, 7, Math.max(9, durationInFrames - 7), durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const pose: CharacterPose = scene.character_pose || 'explain';
  const propType: PropIconType | null = scene.prop_icon || 'question';
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const kbScale = interpolate(progress, [0, 1], [1.03, 1.1]);

  // Goofy bouncy animation cycle
  const walkPhase = frame * (pose === 'run' ? 0.34 : 0.16);
  const bobY = Math.abs(Math.sin(walkPhase)) * (pose === 'run' ? -18 : pose === 'happy' ? -14 : -6);
  const armSwing =
    pose === 'run'
      ? Math.sin(walkPhase) * 34
      : pose === 'happy' || pose === 'shocked'
        ? -135 + Math.sin(frame * 0.25) * 14
        : pose === 'explain'
          ? -38 + Math.sin(frame * 0.18) * 18
          : Math.sin(frame * 0.1) * 6;
  const legSwing = pose === 'run' ? Math.sin(walkPhase) * 30 : 0;
  const cloudShift = (frame * 1.1 + sceneIndex * 90) % (width + 400);

  const charCenterX = isVertical ? width * 0.5 : width * 0.38;
  const charCenterY = isVertical ? height * 0.56 + bobY : height * 0.58 + bobY;
  const propCubeColor =
    propType === 'money'
      ? {top: '#FEF08A', left: '#FACC15', right: '#CA8A04', label: '$'}
      : propType === 'lightbulb'
        ? {top: '#E0F2FE', left: '#38BDF8', right: '#0284C7', label: '!'}
        : propType === 'chart'
          ? {top: '#BBF7D0', left: '#22C55E', right: '#15803D', label: '▲'}
          : {top: '#FDE047', left: '#F59E0B', right: '#B45309', label: '?'};

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        opacity: fadeOpacity,
        background: `linear-gradient(180deg, ${P.background} 0%, ${P.skyBottom} 68%, ${P.ground} 68%, #16A34A 100%)`,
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
            transform: `scale(${kbScale})`,
          }}
        />
      ) : (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{position: 'absolute', inset: 0}}>
          {/* Square Minecraft Clouds */}
          <g opacity={0.9}>
            <g transform={`translate(${cloudShift - 260}, ${isVertical ? 260 : 120})`}>
              <rect x={0} y={0} width={180} height={46} fill="#FFFFFF" stroke={P.ink} strokeWidth={3} />
              <rect x={36} y={-28} width={96} height={32} fill="#FFFFFF" stroke={P.ink} strokeWidth={3} />
            </g>
            <g transform={`translate(${((cloudShift + 480) % (width + 360)) - 220}, ${isVertical ? 360 : 195})`}>
              <rect x={0} y={0} width={140} height={38} fill="#FFFFFF" stroke={P.ink} strokeWidth={3} />
              <rect x={24} y={-22} width={72} height={26} fill="#FFFFFF" stroke={P.ink} strokeWidth={3} />
            </g>
          </g>

          {/* Blocky Grass & Dirt Voxel Horizon Floor */}
          <g>
            <rect x={0} y={height * 0.68} width={width} height={28} fill={P.ground} stroke={P.ink} strokeWidth={3} />
            <rect x={0} y={height * 0.68 + 28} width={width} height={height * 0.34} fill={P.dirt} />
            {Array.from({length: 12}).map((_, i) => (
              <rect
                key={i}
                x={i * (width / 10)}
                y={height * 0.68 + 46 + (i % 2) * 34}
                width={width / 11}
                height={40}
                fill="#713F12"
                stroke="#451A03"
                strokeWidth={2}
                opacity={0.55}
              />
            ))}
          </g>

          {/* Background Blocky Minecraft Tree (Left) & Stone Cubes (Right) */}
          <g opacity={0.95}>
            <IsoCube
              x={isVertical ? 140 : 210}
              y={height * 0.63}
              size={34}
              topColor="#A16207"
              leftColor="#854D0E"
              rightColor="#713F12"
            />
            <IsoCube
              x={isVertical ? 140 : 210}
              y={height * 0.63 - 42}
              size={34}
              topColor="#A16207"
              leftColor="#854D0E"
              rightColor="#713F12"
            />
            <IsoCube
              x={isVertical ? 140 : 210}
              y={height * 0.63 - 92}
              size={54}
              topColor="#86EFAC"
              leftColor="#22C55E"
              rightColor="#15803D"
            />
            <IsoCube
              x={isVertical ? width - 135 : width - 210}
              y={height * 0.62}
              size={44}
              topColor="#CBD5E1"
              leftColor="#94A3B8"
              rightColor="#64748B"
            />
          </g>

          {/* Floating 3D Mystery / Prop Voxel Block */}
          <g
            transform={`translate(${isVertical ? width * 0.72 : width * 0.67}, ${
              (isVertical ? height * 0.36 : height * 0.42) + Math.sin(frame * 0.14) * 14
            }) scale(${interpolate(pop, [0, 1], [0.7, 1.05])})`}
          >
            <IsoCube
              x={0}
              y={0}
              size={isVertical ? 64 : 74}
              topColor={propCubeColor.top}
              leftColor={propCubeColor.left}
              rightColor={propCubeColor.right}
              label={propCubeColor.label}
            />
          </g>

          {/* Goofy 3D Blocky R6 Character (Roblox Noob / Minecraft vibe) */}
          <g
            transform={`translate(${charCenterX}, ${charCenterY}) scale(${isVertical ? 1.05 : 1.15})`}
          >
            {/* Ground shadow */}
            <ellipse cx={6} cy={138 - bobY} rx={72} ry={16} fill="rgba(15, 23, 42, 0.28)" />

            {/* Left & Right Blocky Legs (Blue Roblox pants) */}
            <BlockPart
              x={-42}
              y={42}
              w={38}
              h={82}
              depth={16}
              front="#2563EB"
              side="#1D4ED8"
              top="#60A5FA"
              rotDeg={legSwing}
              pivotX={-23}
              pivotY={42}
            />
            <BlockPart
              x={4}
              y={42}
              w={38}
              h={82}
              depth={16}
              front="#2563EB"
              side="#1D4ED8"
              top="#60A5FA"
              rotDeg={-legSwing}
              pivotX={23}
              pivotY={42}
            />

            {/* Back Arm */}
            <BlockPart
              x={48}
              y={-46}
              w={32}
              h={84}
              depth={14}
              front="#FACC15"
              side="#CA8A04"
              top="#FEF08A"
              rotDeg={armSwing}
              pivotX={64}
              pivotY={-38}
            />

            {/* Blocky Torso (Bright Green / Blue shirt) */}
            <BlockPart
              x={-46}
              y={-48}
              w={92}
              h={92}
              depth={20}
              front={sceneIndex % 2 === 0 ? '#22C55E' : '#3B82F6'}
              side={sceneIndex % 2 === 0 ? '#15803D' : '#1D4ED8'}
              top={sceneIndex % 2 === 0 ? '#86EFAC' : '#93C5FD'}
            />

            {/* Front Arm */}
            <BlockPart
              x={-82}
              y={-46}
              w={32}
              h={84}
              depth={14}
              front="#FACC15"
              side="#CA8A04"
              top="#FEF08A"
              rotDeg={pose === 'run' ? -armSwing : pose === 'think' ? -115 : -8}
              pivotX={-66}
              pivotY={-38}
            />

            {/* Blocky Square Head (Classic Noob Yellow Cube) */}
            <g transform={`rotate(${pose === 'think' ? -7 : pose === 'shocked' ? 5 : 0} 0 -86)`}>
              <BlockPart
                x={-44}
                y={-136}
                w={88}
                h={84}
                depth={22}
                front="#FDE047"
                side="#EAB308"
                top="#FEF9C3"
              />
              {/* Goofy Classic Face Decal */}
              {pose === 'shocked' ? (
                <g>
                  <circle cx={-18} cy={-102} r={8} fill={P.ink} />
                  <circle cx={18} cy={-102} r={8} fill={P.ink} />
                  <circle cx={-16} cy={-104} r={3} fill="#FFF" />
                  <circle cx={20} cy={-104} r={3} fill="#FFF" />
                  <ellipse cx={0} cy={-75} rx={13} ry={16} fill="#7F1D1D" stroke={P.ink} strokeWidth={3} />
                </g>
              ) : (
                <g>
                  <rect x={-23} y={-108} width={11} height={15} rx={4} fill={P.ink} />
                  <rect x={12} y={-108} width={11} height={15} rx={4} fill={P.ink} />
                  {pose === 'happy' ? (
                    <path d="M -20 -80 Q 0 -62 20 -80" fill="none" stroke={P.ink} strokeWidth={5} strokeLinecap="round" />
                  ) : pose === 'think' ? (
                    <line x1={-15} y1={-76} x2={15} y2={-80} stroke={P.ink} strokeWidth={5} strokeLinecap="round" />
                  ) : (
                    <path d="M -18 -80 Q 0 -69 18 -80" fill="none" stroke={P.ink} strokeWidth={4.5} strokeLinecap="round" />
                  )}
                </g>
              )}
            </g>
          </g>
        </svg>
      )}

      {/* Chunky Blocky Headline Banner */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 145 : 70,
            left: 52,
            right: 52,
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})`,
            zIndex: 25,
          }}
        >
          <div
            style={{
              backgroundColor: textStyle.headlineBgColor || P.surface,
              border: `4px solid ${P.ink}`,
              boxShadow: `8px 8px 0px ${P.yellow}`,
              borderRadius: 8,
              padding: isVertical ? '12px 26px' : '11px 32px',
            }}
          >
            <span
              style={{
                fontFamily: textStyle.headlineFontFamily,
                fontSize: Math.round((isVertical ? 40 : 38) * textStyle.headlineScale),
                fontWeight: 800,
                color: textStyle.headlineColor || P.yellow,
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
