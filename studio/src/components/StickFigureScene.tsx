import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from '../fonts';
import {useTextStyle} from '../TextStyleContext';
import {CharacterPose, PropIconType, SceneItem, THEME_PALETTES} from '../types';

interface StickFigureSceneProps {
  scene: SceneItem;
  sceneIndex: number;
  totalScenes: number;
  lang: 'th' | 'en';
  isVertical: boolean;
  durationInFrames: number;
}

const inferPropIcon = (scene: SceneItem): PropIconType => {
  if (scene.prop_icon) return scene.prop_icon;
  const text = `${scene.visual_prompt || ''} ${scene.on_screen_keyword || ''}`.toLowerCase();
  if (/money|coin|cash|dollar|rich|เงิน|บาท|รวย/.test(text)) return 'money';
  if (/chart|graph|data|rise|drop|กราฟ|สถิติ|พุ่ง/.test(text)) return 'chart';
  if (/idea|bulb|brain|eureka|ไอเดีย|คิด|หลอดไฟ/.test(text)) return 'lightbulb';
  return 'question';
};

const PropIconGraphic: React.FC<{type: PropIconType; frame: number; fps: number}> = ({
  type,
  frame,
  fps,
}) => {
  const P = THEME_PALETTES.stick_figure;
  const pop = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: {damping: 12, stiffness: 150, mass: 0.7},
  });
  const floatY = Math.sin(frame / 10) * 8;

  return (
    <g transform={`translate(0, ${floatY}) scale(${pop})`}>
      <circle cx={0} cy={0} r={76} fill={P.surface} stroke={P.ink} strokeWidth={5} />
      {type === 'lightbulb' && (
        <g>
          <path
            d="M -22 -12 A 28 28 0 1 1 22 -12 C 22 6 14 12 14 24 L -14 24 C -14 12 -22 6 -22 -12 Z"
            fill={P.highlight}
            stroke={P.ink}
            strokeWidth={4.5}
          />
          <line x1={-12} y1={34} x2={12} y2={34} stroke={P.ink} strokeWidth={4.5} strokeLinecap="round" />
          <line x1={-8} y1={43} x2={8} y2={43} stroke={P.ink} strokeWidth={4.5} strokeLinecap="round" />
          <line x1={0} y1={-56} x2={0} y2={-44} stroke={P.accentPrimary} strokeWidth={4.5} strokeLinecap="round" />
          <line x1={-46} y1={-32} x2={-36} y2={-24} stroke={P.accentPrimary} strokeWidth={4.5} strokeLinecap="round" />
          <line x1={46} y1={-32} x2={36} y2={-24} stroke={P.accentPrimary} strokeWidth={4.5} strokeLinecap="round" />
        </g>
      )}
      {type === 'money' && (
        <g>
          <rect x={-42} y={-24} width={84} height={48} rx={8} fill="#D1FAE5" stroke={P.ink} strokeWidth={4.5} />
          <circle cx={0} cy={0} r={14} fill={P.highlight} stroke={P.ink} strokeWidth={3.5} />
          <text
            x={0}
            y={7}
            textAnchor="middle"
            fontSize="22"
            fontWeight="800"
            fill={P.ink}
            fontFamily={FONTS.en}
          >
            $
          </text>
        </g>
      )}
      {type === 'chart' && (
        <g>
          <line x1={-36} y1={32} x2={38} y2={32} stroke={P.ink} strokeWidth={4.5} strokeLinecap="round" />
          <line x1={-36} y1={32} x2={-36} y2={-34} stroke={P.ink} strokeWidth={4.5} strokeLinecap="round" />
          <path
            d="M -28 20 L -6 2 L 10 12 L 32 -24"
            fill="none"
            stroke={P.accentPrimary}
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={32} cy={-24} r={6} fill={P.accentSecondary} />
        </g>
      )}
      {type === 'question' && (
        <text
          x={0}
          y={24}
          textAnchor="middle"
          fontSize="82"
          fontWeight="800"
          fill={P.accentPrimary}
          fontFamily={FONTS.en}
        >
          ?
        </text>
      )}
    </g>
  );
};

const StickmanSVG: React.FC<{pose: CharacterPose; frame: number; fps: number}> = ({
  pose,
  frame,
  fps,
}) => {
  const P = THEME_PALETTES.stick_figure;
  const enter = spring({
    frame,
    fps,
    config: {damping: 14, stiffness: 130, mass: 0.8},
  });

  const sway = Math.sin(frame / 7);
  const fastCycle = Math.sin(frame / 3);

  // Default idle coordinates (origin at hip center = 0,0)
  let bodyY = Math.sin(frame / 10) * 3;
  let leanDeg = 0;
  let headX = 0;
  let headY = -148;
  let lElbow: [number, number] = [-38, -54];
  let lHand: [number, number] = [-46, -8];
  let rElbow: [number, number] = [38, -54];
  let rHand: [number, number] = [46, -8];
  let lKnee: [number, number] = [-20, 56];
  let lFoot: [number, number] = [-26, 118];
  let rKnee: [number, number] = [20, 56];
  let rFoot: [number, number] = [26, 118];

  if (pose === 'explain') {
    leanDeg = 4;
    headX = 4;
    lElbow = [-42, -52];
    lHand = [-76, -84 + sway * 10];
    rElbow = [48, -58];
    rHand = [92, -96 - sway * 12];
  } else if (pose === 'think') {
    leanDeg = -4;
    headX = -4;
    lElbow = [-34, -46];
    lHand = [-26, -4];
    rElbow = [42, -62];
    rHand = [18, -112 + sway * 3];
  } else if (pose === 'shocked') {
    bodyY = -Math.abs(Math.sin(frame / 5)) * 10;
    lElbow = [-52, -92];
    lHand = [-66, -148 + fastCycle * 6];
    rElbow = [52, -92];
    rHand = [66, -148 - fastCycle * 6];
    lFoot = [-36, 118];
    rFoot = [36, 118];
  } else if (pose === 'happy') {
    bodyY = -Math.abs(Math.sin(frame / 6)) * 22;
    lElbow = [-50, -96];
    lHand = [-78, -146 + sway * 10];
    rElbow = [50, -96];
    rHand = [78, -146 - sway * 10];
    lFoot = [-30, 114];
    rFoot = [30, 114];
  } else if (pose === 'run') {
    leanDeg = 16;
    bodyY = -Math.abs(fastCycle) * 14;
    lElbow = [-30 + fastCycle * 34, -52];
    lHand = [-58 + fastCycle * 46, -78];
    rElbow = [30 - fastCycle * 34, -52];
    rHand = [58 - fastCycle * 46, -78];
    lKnee = [-12 + fastCycle * 36, 52];
    lFoot = [-44 + fastCycle * 52, 108];
    rKnee = [12 - fastCycle * 36, 52];
    rFoot = [44 - fastCycle * 52, 108];
  }

  return (
    <g transform={`translate(0, ${bodyY}) scale(${enter}) rotate(${leanDeg})`}>
      {/* Ground Shadow */}
      <ellipse cx={0} cy={126 - bodyY} rx={58} ry={10} fill="rgba(20, 20, 20, 0.12)" />

      {/* Torso */}
      <line x1={0} y1={-105} x2={0} y2={0} stroke={P.ink} strokeWidth={9} strokeLinecap="round" />

      {/* Left Arm */}
      <polyline
        points={`0,-92 ${lElbow[0]},${lElbow[1]} ${lHand[0]},${lHand[1]}`}
        fill="none"
        stroke={P.ink}
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right Arm */}
      <polyline
        points={`0,-92 ${rElbow[0]},${rElbow[1]} ${rHand[0]},${rHand[1]}`}
        fill="none"
        stroke={P.ink}
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Left Leg */}
      <polyline
        points={`0,0 ${lKnee[0]},${lKnee[1]} ${lFoot[0]},${lFoot[1]}`}
        fill="none"
        stroke={P.ink}
        strokeWidth={8.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right Leg */}
      <polyline
        points={`0,0 ${rKnee[0]},${rKnee[1]} ${rFoot[0]},${rFoot[1]}`}
        fill="none"
        stroke={P.ink}
        strokeWidth={8.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Head */}
      <circle cx={headX} cy={headY} r={40} fill={P.surface} stroke={P.ink} strokeWidth={8.5} />

      {/* Facial Expression */}
      {pose === 'shocked' ? (
        <g>
          <circle cx={headX - 13} cy={headY - 6} r={5} fill={P.ink} />
          <circle cx={headX + 13} cy={headY - 6} r={5} fill={P.ink} />
          <ellipse cx={headX} cy={headY + 14} rx={8} ry={11} fill={P.accentPrimary} stroke={P.ink} strokeWidth={3} />
          <line x1={-68} y1={headY - 46} x2={-86} y2={headY - 66} stroke={P.accentPrimary} strokeWidth={6} strokeLinecap="round" />
          <line x1={68} y1={headY - 46} x2={86} y2={headY - 66} stroke={P.accentPrimary} strokeWidth={6} strokeLinecap="round" />
        </g>
      ) : pose === 'happy' ? (
        <g>
          <path d={`M ${headX - 18} ${headY - 6} Q ${headX - 12} ${headY - 14} ${headX - 6} ${headY - 6}`} fill="none" stroke={P.ink} strokeWidth={4} strokeLinecap="round" />
          <path d={`M ${headX + 6} ${headY - 6} Q ${headX + 12} ${headY - 14} ${headX + 18} ${headY - 6}`} fill="none" stroke={P.ink} strokeWidth={4} strokeLinecap="round" />
          <path d={`M ${headX - 15} ${headY + 8} Q ${headX} ${headY + 24} ${headX + 15} ${headY + 8}`} fill="none" stroke={P.accentPrimary} strokeWidth={4.5} strokeLinecap="round" />
        </g>
      ) : pose === 'think' ? (
        <g>
          <circle cx={headX - 12} cy={headY - 6} r={4} fill={P.ink} />
          <circle cx={headX + 12} cy={headY - 6} r={4} fill={P.ink} />
          <line x1={headX - 8} y1={headY + 12} x2={headX + 10} y2={headY + 10} stroke={P.ink} strokeWidth={4} strokeLinecap="round" />
          <circle cx={headX + 54} cy={headY - 36} r={6} fill={P.accentSecondary} />
          <circle cx={headX + 74} cy={headY - 56} r={10} fill={P.accentSecondary} />
        </g>
      ) : (
        <g>
          <circle cx={headX - 12} cy={headY - 6} r={4.5} fill={P.ink} />
          <circle cx={headX + 12} cy={headY - 6} r={4.5} fill={P.ink} />
          <path d={`M ${headX - 10} ${headY + 11} Q ${headX} ${headY + 17} ${headX + 10} ${headY + 11}`} fill="none" stroke={P.ink} strokeWidth={4} strokeLinecap="round" />
        </g>
      )}

      {/* Run Speed Lines */}
      {pose === 'run' && (
        <g opacity={0.65}>
          <line x1={-110} y1={-70} x2={-165} y2={-70} stroke={P.accentSecondary} strokeWidth={5} strokeLinecap="round" />
          <line x1={-95} y1={-30} x2={-150} y2={-30} stroke={P.accentSecondary} strokeWidth={5} strokeLinecap="round" />
          <line x1={-105} y1={15} x2={-155} y2={15} stroke={P.accentSecondary} strokeWidth={5} strokeLinecap="round" />
        </g>
      )}
    </g>
  );
};

export const StickFigureScene: React.FC<StickFigureSceneProps> = ({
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
  const P = THEME_PALETTES.stick_figure;

  const pose: CharacterPose = scene.character_pose || 'explain';
  const propType = inferPropIcon(scene);

  const fadeOpacity = interpolate(
    frame,
    [0, 7, Math.max(9, durationInFrames - 7), durationInFrames],
    [0, 1, 1, 0.2],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const kwPop = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: {damping: 15, stiffness: 150},
  });

  const stickX = isVertical ? width * 0.42 : width * 0.38;
  const stickY = isVertical ? height * 0.56 : height * 0.58;
  const propX = isVertical ? width * 0.72 : width * 0.68;
  const propY = isVertical ? height * 0.39 : height * 0.43;

  // Mid-scene camera punch-in toward stickman & prop + animated connector line
  const beatPunchFrame = Math.floor(durationInFrames * 0.52);
  const punchSpring = spring({
    frame: frame >= beatPunchFrame ? frame - beatPunchFrame : 0,
    fps,
    config: {damping: 14, stiffness: 175},
  });
  const stageScale = frame >= beatPunchFrame ? interpolate(punchSpring, [0, 1], [1.0, 1.075]) : 1.0;
  const dashFlow = -(frame * 2);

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
      {/* Minimalist Subtle Dot Grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(20, 20, 20, 0.1) 1.5px, transparent 1.5px)',
          backgroundSize: '42px 42px',
        }}
      />

      {/* Top Explainer Header */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 84 : 36,
          left: isVertical ? 54 : 64,
          right: isVertical ? 54 : 64,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: FONTS.label,
          fontSize: isVertical ? 22 : 20,
          fontWeight: 700,
          color: P.muted,
        }}
      >
        <span>
          SLIDE // 0{sceneIndex + 1}-0{totalScenes}
        </span>
        <span style={{color: P.accentSecondary}}>POSE: {pose.toUpperCase()}</span>
      </div>

      {/* Bold Keyword Banner */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 165 : 92,
            left: 56,
            right: 56,
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${interpolate(kwPop, [0, 1], [0.9, 1])})`,
            opacity: kwPop,
            zIndex: 20,
          }}
        >
          <div
            style={{
              backgroundColor: textStyle.headlineBgColor || P.surface,
              border: `4px solid ${P.ink}`,
              boxShadow: `8px 8px 0px ${P.accentPrimary}`,
              borderRadius: 12,
              padding: isVertical ? '14px 28px' : '12px 34px',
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

      {/* Stickman + Prop SVG Stage */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: 'absolute',
          inset: 0,
          transform: `scale(${stageScale})`,
          transformOrigin: '52% 52%',
        }}
      >
        {/* Floor Accent Line */}
        <line
          x1={isVertical ? 120 : 220}
          y1={stickY + (isVertical ? 235 : 210)}
          x2={width - (isVertical ? 120 : 220)}
          y2={stickY + (isVertical ? 235 : 210)}
          stroke={P.ink}
          strokeWidth={4}
          strokeLinecap="round"
        />

        {/* Connector Dashed Line between Stickman & Prop */}
        <line
          x1={stickX + 80}
          y1={stickY - 90}
          x2={propX - 75}
          y2={propY + 25}
          stroke={P.accentSecondary}
          strokeWidth={4.5}
          strokeDasharray="12 10"
          strokeDashoffset={dashFlow}
          opacity={0.75}
        />

        <g transform={`translate(${stickX}, ${stickY}) scale(${isVertical ? 1.55 : 1.45})`}>
          <StickmanSVG pose={pose} frame={frame} fps={fps} />
        </g>

        <g transform={`translate(${propX}, ${propY}) scale(${isVertical ? 1.25 : 1.25})`}>
          <PropIconGraphic type={propType} frame={frame} fps={fps} />
        </g>
      </svg>
    </div>
  );
};
