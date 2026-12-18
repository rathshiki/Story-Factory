import React from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from '../fonts';
import {DiagramType, SceneItem, THEME_PALETTES} from '../types';

interface MotionExplainerSceneProps {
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

export const MotionExplainerScene: React.FC<MotionExplainerSceneProps> = ({
  scene,
  sceneIndex,
  totalScenes,
  lang,
  isVertical,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const P = THEME_PALETTES.motion_explainer;

  const imgSrc = resolveImg(scene.image_src || scene.background_image);
  const imgA = resolveImg(
    scene.diagram_images?.[0] || scene.evidence_cutouts?.[0]?.image_src || scene.image_src,
  );
  const imgB = resolveImg(
    scene.diagram_images?.[1] || scene.evidence_cutouts?.[1]?.image_src || scene.image_src,
  );

  const pop = spring({
    frame,
    fps,
    config: {damping: 13, stiffness: 180, mass: 0.65},
  });
  const beatBFrame = Math.min(22, Math.floor(durationInFrames * 0.25));
  const beatPunchFrame = Math.floor(durationInFrames * 0.55);
  const cardASpring = spring({frame: Math.max(0, frame - 3), fps, config: {damping: 13, stiffness: 170}});
  const cardBSpring = spring({frame: Math.max(0, frame - beatBFrame), fps, config: {damping: 13, stiffness: 170}});
  const punchSpring = spring({
    frame: frame >= beatPunchFrame ? frame - beatPunchFrame : 0,
    fps,
    config: {damping: 14, stiffness: 190},
  });
  const cameraPunch = frame >= beatPunchFrame ? interpolate(punchSpring, [0, 1], [1.0, 1.055]) : 1.0;
  const cardScale = interpolate(pop, [0, 1], [0.9, 1]) * cameraPunch;
  const dashOffset = -(frame * 2.8);
  const pulse = 0.5 + 0.5 * Math.sin(frame / 4);

  const diagramTypes: DiagramType[] = ['spotlight', 'comparison', 'flow'];
  const defaultMode: DiagramType = imgSrc && !scene.diagram_type ? 'spotlight' : diagramTypes[sceneIndex % diagramTypes.length];
  const diagramType: DiagramType = scene.diagram_type || defaultMode;

  const fadeOpacity = interpolate(
    frame,
    [0, 5, Math.max(7, durationInFrames - 5), durationInFrames],
    [0, 1, 1, 0.2],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const sceneFrac = Math.min(1, frame / Math.max(1, durationInFrames));
  const totalProgress = ((sceneIndex + sceneFrac) / Math.max(1, totalScenes)) * 100;

  const items =
    scene.diagram_items && scene.diagram_items.length >= 2
      ? scene.diagram_items
      : lang === 'th'
        ? ['ปกติ / ทำงานถูก', 'ผิดปกติ / มีปัญหา']
        : ['NORMAL FLOW', 'ISSUE DETECTED'];

  const boardW = isVertical ? 910 : 1260;
  const boardH = isVertical ? 900 : 580;
  const boardLeft = (width - boardW) / 2;
  const boardTop = isVertical ? 360 : 205;

  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const bgPanScale = interpolate(progress, [0, 1], [1.02, 1.09]) * cameraPunch;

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
      {/* Full-Bleed Illustrated Backdrop when Spotlight + image_src is provided (Ref 5 style) */}
      {diagramType === 'spotlight' && imgSrc ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `scale(${bgPanScale})`,
          }}
        >
          <Img
            src={imgSrc}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'contrast(1.06) brightness(0.9)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(12,16,24,0.86) 0%, rgba(12,16,24,0.18) 38%, rgba(12,16,24,0.22) 72%, rgba(12,16,24,0.88) 100%)',
            }}
          />
          {/* Animated Marching Dashed Highlight Frame around Focal Subject */}
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
          >
            <rect
              x={isVertical ? 110 : 310}
              y={isVertical ? 450 : 230}
              width={isVertical ? 860 : 1300}
              height={isVertical ? 760 : 620}
              rx={26}
              fill="none"
              stroke={P.orange}
              strokeWidth={8}
              strokeDasharray="24 14"
              strokeDashoffset={dashOffset}
              opacity={0.92}
            />
          </svg>
        </div>
      ) : (
        /* Styled 2D Workshop / Studio Backdrop (Top Hanging Tools + Bottom Bench + Subtle Grid) */
        <>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `
                linear-gradient(rgba(148, 163, 184, 0.055) 1px, transparent 1px),
                linear-gradient(90deg, rgba(148, 163, 184, 0.055) 1px, transparent 1px)
              `,
              backgroundSize: '56px 56px',
            }}
          />
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
          >
            {/* Subtle Workshop Wall Shelf & Hanging Tools Silhouettes */}
            <rect x={0} y={height - 140} width={width} height={140} fill="#1F1916" opacity={0.75} />
            <line x1={0} y1={height - 140} x2={width} y2={height - 140} stroke="#3B2F27" strokeWidth={5} />
            {[160, 235, 310].map((tx, idx) => (
              <g key={idx} transform={`translate(${tx}, ${isVertical ? 48 : 16})`} opacity={0.28}>
                <rect x={-7} y={0} width={14} height={95} rx={6} fill="#64748B" />
                <circle cx={0} cy={104} r={20} fill="none" stroke="#64748B" strokeWidth={10} />
              </g>
            ))}
            {/* Coiled Cable Silhouette Top Right */}
            <g transform={`translate(${width - 170}, ${isVertical ? 95 : 55})`} opacity={0.25}>
              <circle cx={0} cy={0} r={46} fill="none" stroke="#64748B" strokeWidth={8} />
              <circle cx={0} cy={0} r={32} fill="none" stroke="#64748B" strokeWidth={6} />
            </g>
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(ellipse 68% 52% at 50% 50%, rgba(249, 115, 22, 0.14), transparent 72%)',
            }}
          />
        </>
      )}

      {/* Top Yellow Progress Bar */}
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 10, backgroundColor: '#1E2430', zIndex: 40}}>
        <div
          style={{
            height: '100%',
            width: `${totalProgress}%`,
            backgroundColor: P.yellow,
            boxShadow: `0 0 14px ${P.yellow}`,
          }}
        />
      </div>

      {/* Top Step Pill */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 82 : 34,
          left: isVertical ? 52 : 64,
          right: isVertical ? 52 : 64,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: FONTS.label,
          fontSize: isVertical ? 22 : 19,
          color: P.mutedText,
          fontWeight: 700,
          zIndex: 30,
        }}
      >
        <span>
          STEP {sceneIndex + 1}/{totalScenes}
        </span>
        <span style={{color: P.yellow}}>● {imgSrc ? 'ILLUSTRATED EXPLAINER' : 'EXPLAINER DIAGRAM'}</span>
      </div>

      {/* Kinetic Color-Coded Keyword Headline */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 165 : 88,
            left: 52,
            right: 52,
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})`,
            zIndex: 30,
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 14,
              backgroundColor: 'rgba(18, 22, 30, 0.92)',
              border: `2.5px solid ${P.yellow}`,
              borderRadius: 14,
              padding: isVertical ? '12px 26px' : '11px 30px',
              boxShadow: '0 12px 32px rgba(0,0,0,0.65)',
            }}
          >
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                backgroundColor: P.orange,
                transform: `scale(${0.85 + pulse * 0.35})`,
                display: 'inline-block',
              }}
            />
            <span
              style={{
                fontFamily: lang === 'th' ? FONTS.th : FONTS.en,
                fontSize: isVertical ? 40 : 38,
                fontWeight: 800,
                color: P.yellow,
              }}
            >
              {scene.on_screen_keyword}
            </span>
          </div>
        </div>
      ) : null}

      {/* Central Panel (shown for comparison, flow, or spotlight without image_src) */}
      {!(diagramType === 'spotlight' && imgSrc) ? (
        <div
          style={{
            position: 'absolute',
            left: boardLeft,
            top: boardTop,
            width: boardW,
            height: boardH,
            backgroundColor: P.surface,
            borderRadius: 24,
            border: `4px solid ${P.cardBorder}`,
            boxShadow: '0 28px 64px rgba(0, 0, 0, 0.68)',
            transform: `scale(${cardScale})`,
            overflow: 'hidden',
            padding: isVertical ? 34 : 38,
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            zIndex: 20,
          }}
        >
          {diagramType === 'comparison' ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isVertical ? '1fr' : '1fr 1fr',
                gap: isVertical ? 24 : 34,
                height: '100%',
                alignItems: 'center',
              }}
            >
              {/* Card A (with Illustration if provided!) */}
              <div
                style={{
                  backgroundColor: '#131822',
                  borderRadius: 18,
                  border: `3px solid ${P.green}`,
                  padding: 22,
                  height: isVertical ? 360 : '92%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  boxSizing: 'border-box',
                  opacity: cardASpring,
                  transform: `translateY(${interpolate(cardASpring, [0, 1], [28, 0])}px) scale(${interpolate(cardASpring, [0, 1], [0.92, 1])})`,
                }}
              >
                <div style={{fontFamily: lang === 'th' ? FONTS.th : FONTS.en, fontSize: 28, fontWeight: 800, color: P.mainText}}>
                  {items[0]}
                </div>
                {imgA ? (
                  <div style={{width: '100%', flex: 1, margin: '12px 0', borderRadius: 12, overflow: 'hidden', border: '2px solid #2A354A'}}>
                    <Img src={imgA} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                  </div>
                ) : (
                  <svg width={240} height={155} viewBox="0 0 240 155">
                    <rect x={45} y={10} width={150} height={46} rx={10} fill="#334155" stroke="#94A3B8" strokeWidth={3} />
                    <line x1={120} y1={56} x2={120} y2={132} stroke={P.green} strokeWidth={5} strokeDasharray="10 8" strokeDashoffset={dashOffset} />
                    <circle cx={120} cy={56 + ((frame * 4) % 74)} r={7} fill={P.yellow} />
                    <line x1={96} y1={132} x2={144} y2={132} stroke={P.green} strokeWidth={5} strokeLinecap="round" />
                    <line x1={104} y1={141} x2={136} y2={141} stroke={P.green} strokeWidth={4} strokeLinecap="round" />
                  </svg>
                )}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    backgroundColor: 'rgba(34, 197, 94, 0.16)',
                    color: P.green,
                    padding: '7px 18px',
                    borderRadius: 99,
                    fontFamily: lang === 'th' ? FONTS.th : FONTS.en,
                    fontWeight: 800,
                    fontSize: 22,
                  }}
                >
                  <span>✓</span>
                  <span>{lang === 'th' ? 'ผ่าน / ปกติ' : 'SAFE / PASS'}</span>
                </div>
              </div>

              {/* Card B (with Illustration if provided!) */}
              <div
                style={{
                  backgroundColor: '#131822',
                  borderRadius: 18,
                  border: `3px solid ${P.red}`,
                  padding: 22,
                  height: isVertical ? 360 : '92%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  boxSizing: 'border-box',
                  opacity: cardBSpring,
                  transform: `translateY(${interpolate(cardBSpring, [0, 1], [28, 0])}px) scale(${interpolate(cardBSpring, [0, 1], [0.92, 1])})`,
                }}
              >
                <div style={{fontFamily: lang === 'th' ? FONTS.th : FONTS.en, fontSize: 28, fontWeight: 800, color: P.mainText}}>
                  {items[1]}
                </div>
                {imgB ? (
                  <div style={{width: '100%', flex: 1, margin: '12px 0', borderRadius: 12, overflow: 'hidden', border: '2px solid #7F1D1D'}}>
                    <Img src={imgB} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                  </div>
                ) : (
                  <svg width={240} height={155} viewBox="0 0 240 155">
                    <rect x={45} y={10} width={150} height={46} rx={10} fill="#334155" stroke={P.orange} strokeWidth={3} strokeDasharray="8 6" strokeDashoffset={dashOffset} />
                    <circle cx={85} cy={33} r={6} fill={P.orange} opacity={0.4 + pulse * 0.6} />
                    <circle cx={120} cy={33} r={6} fill={P.orange} opacity={1 - pulse * 0.5} />
                    <circle cx={155} cy={33} r={6} fill={P.orange} opacity={0.4 + pulse * 0.6} />
                    <line x1={120} y1={56} x2={120} y2={132} stroke="#475569" strokeWidth={4} />
                    <circle cx={120} cy={95} r={18} fill={P.red} />
                    <path d="M 112 87 L 128 103 M 128 87 L 112 103" stroke="#FFF" strokeWidth={4} strokeLinecap="round" />
                  </svg>
                )}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    backgroundColor: 'rgba(239, 68, 68, 0.16)',
                    color: P.red,
                    padding: '7px 18px',
                    borderRadius: 99,
                    fontFamily: lang === 'th' ? FONTS.th : FONTS.en,
                    fontWeight: 800,
                    fontSize: 22,
                  }}
                >
                  <span>✕</span>
                  <span>{lang === 'th' ? 'ค้าง / มีปัญหา' : 'BLOCKED / ISSUE'}</span>
                </div>
              </div>
            </div>
          ) : diagramType === 'flow' ? (
            <svg width="100%" height="100%" viewBox={isVertical ? '0 0 820 800' : '0 0 1150 480'}>
              {isVertical ? (
                <g>
                  <line x1={410} y1={140} x2={410} y2={660} stroke={P.blue} strokeWidth={8} strokeDasharray="16 12" strokeDashoffset={dashOffset} />
                  <circle cx={410} cy={140 + ((frame * 9) % 520)} r={14} fill={P.yellow} />
                  {[140, 400, 660].map((cyPos, idx) => (
                    <g key={idx} transform={`translate(410, ${cyPos})`}>
                      <rect x={-230} y={-68} width={460} height={136} rx={20} fill="#12161E" stroke={idx === 2 ? P.green : P.orange} strokeWidth={5} />
                      <text x={0} y={10} textAnchor="middle" fontSize="34" fontWeight="800" fill="#FFFFFF" fontFamily={lang === 'th' ? FONTS.th : FONTS.en}>
                        {items[idx] || (lang === 'th' ? `ขั้นตอนที่ ${idx + 1}` : `STEP ${idx + 1}`)}
                      </text>
                    </g>
                  ))}
                </g>
              ) : (
                <g>
                  <line x1={200} y1={240} x2={950} y2={240} stroke={P.blue} strokeWidth={8} strokeDasharray="16 12" strokeDashoffset={dashOffset} />
                  <circle cx={200 + ((frame * 11) % 750)} cy={240} r={14} fill={P.yellow} />
                  {[200, 575, 950].map((cxPos, idx) => (
                    <g key={idx} transform={`translate(${cxPos}, 240)`}>
                      <rect x={-145} y={-95} width={290} height={190} rx={22} fill="#12161E" stroke={idx === 2 ? P.green : P.orange} strokeWidth={5} />
                      <circle cx={0} cy={-40} r={22} fill={idx === 2 ? P.green : P.yellow} />
                      <text x={0} y={-32} textAnchor="middle" fontSize="22" fontWeight="800" fill="#12161E" fontFamily={FONTS.en}>
                        {idx + 1}
                      </text>
                      <text x={0} y={32} textAnchor="middle" fontSize="28" fontWeight="800" fill="#FFFFFF" fontFamily={lang === 'th' ? FONTS.th : FONTS.en}>
                        {items[idx] || (lang === 'th' ? `จุดที่ ${idx + 1}` : `NODE ${idx + 1}`)}
                      </text>
                    </g>
                  ))}
                </g>
              )}
            </svg>
          ) : (
            /* Richer Illustrated Laptop/Wall-Outlet Fallback when no image_src is supplied yet */
            <div style={{position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <svg width="100%" height="100%" viewBox="0 0 900 480">
                <rect
                  x={60}
                  y={30}
                  width={780}
                  height={420}
                  rx={24}
                  fill="#12161E"
                  stroke={P.orange}
                  strokeWidth={7}
                  strokeDasharray="22 14"
                  strokeDashoffset={dashOffset}
                />
                {/* Wall Outlet + Cable */}
                <rect x={125} y={135} width={74} height={96} rx={10} fill="#E2E8F0" stroke="#0F172A" strokeWidth={4} />
                <circle cx={150} cy={170} r={6} fill="#1E293B" />
                <circle cx={174} cy={170} r={6} fill="#1E293B" />
                <circle cx={162} cy={198} r={6} fill="#1E293B" />
                <rect x={142} y={156} width={44} height={54} rx={8} fill="#F8FAFC" stroke="#334155" strokeWidth={3} />
                <path d="M 164 210 Q 155 310 295 300" fill="none" stroke="#94A3B8" strokeWidth={7} strokeLinecap="round" />
                {/* Animated Electric Pulse Traveling Cable */}
                <path
                  d="M 164 210 Q 155 310 295 300"
                  fill="none"
                  stroke={P.yellow}
                  strokeWidth={4}
                  strokeDasharray="16 24"
                  strokeDashoffset={dashOffset}
                />
                {/* Detailed 2D Laptop on Desk */}
                <g transform="translate(520, 255)">
                  <polygon points="-225,-95 165,-130 245,45 -135,95" fill="#CBD5E1" stroke="#0F172A" strokeWidth={5} strokeLinejoin="round" />
                  <polygon points="-135,95 245,45 245,65 -135,116" fill="#64748B" stroke="#0F172A" strokeWidth={4} strokeLinejoin="round" />
                  <polygon
                    points="-225,-95 165,-130 245,45 -135,95"
                    fill="none"
                    stroke={P.orange}
                    strokeWidth={5}
                    strokeDasharray="18 12"
                    strokeDashoffset={dashOffset}
                  />
                  {/* Tingle / Spark Ring */}
                  <circle cx={40} cy={-20} r={22 + pulse * 12} fill="rgba(250, 204, 21, 0.25)" stroke={P.yellow} strokeWidth={3} />
                </g>
              </svg>
            </div>
          )}
        </div>
      ) : null}

      {/* Floating Green Badge when Spotlight + Full Illustration is Active */}
      {diagramType === 'spotlight' && imgSrc ? (
        <div
          style={{
            position: 'absolute',
            right: isVertical ? 64 : 90,
            bottom: isVertical ? 360 : 170,
            backgroundColor: P.green,
            color: '#0A0D14',
            borderRadius: 99,
            padding: '10px 24px',
            fontFamily: lang === 'th' ? FONTS.th : FONTS.en,
            fontWeight: 800,
            fontSize: 26,
            boxShadow: '0 10px 28px rgba(34, 197, 94, 0.5)',
            zIndex: 32,
          }}
        >
          ✓ {lang === 'th' ? 'ภาพประกอบจริง + Motion' : 'ILLUSTRATED MOTION'}
        </div>
      ) : null}
    </div>
  );
};
