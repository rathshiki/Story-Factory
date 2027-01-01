import React from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from '../fonts';
import {useTextStyle} from '../TextStyleContext';
import {MapMode, SceneItem, THEME_PALETTES} from '../types';

interface HistoryMapSceneProps {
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

export const HistoryMapScene: React.FC<HistoryMapSceneProps> = ({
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
  const P = THEME_PALETTES.history_map;

  const imgSrc = resolveImg(
    scene.image_src || scene.background_image || scene.evidence_cutouts?.[0]?.image_src,
  );

  const modes: MapMode[] = ['siege', 'route', 'comparison', 'route'];
  const mapMode: MapMode = scene.map_mode || modes[sceneIndex % modes.length];

  const pop = spring({
    frame,
    fps,
    config: {damping: 14, stiffness: 165, mass: 0.7},
  });

  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const mapScale =
    scene.camera_movement === 'zoom_out_reveal'
      ? interpolate(progress, [0, 1], [1.08, 1.0])
      : interpolate(progress, [0, 1], [1.0, 1.07]);
  const mapX =
    scene.camera_movement === 'pan_right_tilt'
      ? interpolate(progress, [0, 1], [-18, 18])
      : 0;

  const arrowDraw = interpolate(frame, [6, Math.min(48, Math.floor(durationInFrames * 0.72))], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const dashFlow = -(frame * 1.8);
  const pulse = 0.5 + 0.5 * Math.sin(frame / 4);

  const fadeOpacity = interpolate(
    frame,
    [0, 6, Math.max(8, durationInFrames - 6), durationInFrames],
    [0, 1, 1, 0.2],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const yearLabel = scene.map_year || `${2310 + sceneIndex}`;
  const monthLabel = scene.map_month || (lang === 'th' ? `บทที่ ${sceneIndex + 1}` : `PHASE ${sceneIndex + 1}`);
  const locations =
    scene.map_locations && scene.map_locations.length >= 2
      ? scene.map_locations
      : lang === 'th'
        ? ['ค่ายโพธิ์สามต้น', 'กรุงศรีอยุธยา', 'กรุงธนบุรี']
        : ['NORTHERN CAMP', 'CAPITAL CITADEL', 'SOUTHERN PORT'];

  const compItems =
    scene.diagram_items && scene.diagram_items.length >= 2
      ? scene.diagram_items
      : lang === 'th'
        ? ['แผนเดิมสำเร็จ ✓', 'จุดพลิกผัน ✕']
        : ['PREVIOUS STRATEGY ✓', 'TURNING POINT ✕'];

  const centerX = width / 2;
  const centerY = isVertical ? height * 0.48 : height * 0.50;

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
      {/* Animated Cartography Map Canvas */}
      <div
        style={{
          position: 'absolute',
          inset: -40,
          transform: `translate3d(${mapX}px, 0, 0) scale(${mapScale})`,
        }}
      >
        {imgSrc ? (
          <Img
            src={imgSrc}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'sepia(0.28) contrast(1.04) brightness(0.95)',
              opacity: 0.75,
            }}
          />
        ) : null}

        <svg width={width + 80} height={height + 80} viewBox={`0 0 ${width} ${height}`} style={{position: 'absolute', inset: 0}}>
          {/* Subtle Latitude/Longitude Cartography Grid */}
          <defs>
            <pattern id="mapGrid" width="120" height="120" patternUnits="userSpaceOnUse">
              <path d="M 120 0 L 0 0 0 120" fill="none" stroke="rgba(47, 38, 29, 0.08)" strokeWidth="1.5" />
            </pattern>
          </defs>
          {!imgSrc && <rect x={0} y={0} width={width} height={height} fill={P.land} />}
          <rect x={0} y={0} width={width} height={height} fill="url(#mapGrid)" />

          {/* Ocean / Bay & Winding Rivers */}
          {!imgSrc && mapMode === 'siege' && (
            <g>
              {/* Winding Moat / Rivers around Island Citadel */}
              <path
                d={`M ${centerX - 420} 0 Q ${centerX - 360} ${centerY} ${centerX - 410} ${height}`}
                fill="none"
                stroke={P.water}
                strokeWidth={54}
                strokeLinecap="round"
              />
              <path
                d={`M ${centerX + 420} 0 Q ${centerX + 360} ${centerY} ${centerX + 410} ${height}`}
                fill="none"
                stroke={P.water}
                strokeWidth={48}
                strokeLinecap="round"
              />
              <path
                d={`M ${centerX - 420} ${centerY - 210} Q ${centerX} ${centerY - 240} ${centerX + 420} ${centerY - 210}`}
                fill="none"
                stroke={P.water}
                strokeWidth={38}
              />
              <path
                d={`M ${centerX - 420} ${centerY + 210} Q ${centerX} ${centerY + 240} ${centerX + 420} ${centerY + 210}`}
                fill="none"
                stroke={P.water}
                strokeWidth={38}
              />

              {/* Island Fortress / Citadel */}
              <rect
                x={centerX - 280}
                y={centerY - 155}
                width={560}
                height={310}
                rx={55}
                fill="#D49A7A"
                fillOpacity={0.55 + pulse * 0.15}
                stroke={P.ink}
                strokeWidth={6}
              />
              {/* Inner Temple & Fortress Markers */}
              <polygon points={`${centerX - 180},${centerY - 25} ${centerX - 110},${centerY - 75} ${centerX - 40},${centerY - 25}`} fill={P.crimson} stroke={P.ink} strokeWidth={3} />
              <polygon points={`${centerX + 30},${centerY + 35} ${centerX + 75},${centerY - 15} ${centerX + 120},${centerY + 35}`} fill="#F4EFE2" stroke={P.ink} strokeWidth={3} />

              {/* Marching Crimson Encirclement Ring */}
              <ellipse
                cx={centerX}
                cy={centerY}
                rx={370}
                ry={255}
                fill="none"
                stroke={P.crimson}
                strokeWidth={7}
                strokeDasharray="20 14"
                strokeDashoffset={dashFlow}
              />

              {/* Pulsing Battle / Breach Glow Nodes */}
              {[
                [centerX + 275, centerY - 110],
                [centerX - 265, centerY + 60],
                [centerX + 40, centerY - 145],
              ].map(([bx, by], i) => (
                <g key={i} transform={`translate(${bx}, ${by})`}>
                  <circle cx={0} cy={0} r={16 + pulse * 10} fill="rgba(201, 59, 43, 0.35)" />
                  <circle cx={0} cy={0} r={10} fill="#F59E0B" stroke={P.crimson} strokeWidth={4} />
                </g>
              ))}

              {/* City Name Pill */}
              <g transform={`translate(${centerX}, ${centerY - 155})`}>
                <rect x={-125} y={-24} width={250} height={44} rx={8} fill={P.card} stroke={P.ink} strokeWidth={3} />
                <text x={0} y={6} textAnchor="middle" fontSize="24" fontWeight="800" fill={P.ink} fontFamily={lang === 'th' ? FONTS.th : FONTS.en}>
                  {locations[1]}
                </text>
              </g>
            </g>
          )}

          {!imgSrc && (mapMode === 'route' || mapMode === 'cta') && (
            <g>
              {/* Coastal Bay Water on Left & Bottom */}
              <path
                d={`M 0 ${height * 0.65} Q ${width * 0.28} ${height * 0.58} ${width * 0.48} ${height * 0.72} T ${width} ${height * 0.85} L ${width} ${height} L 0 ${height} Z`}
                fill={P.water}
              />
              {/* Main River Artery */}
              <path
                d={`M ${centerX - 40} 0 Q ${centerX + 60} ${centerY * 0.55} ${centerX - 10} ${centerY} T ${centerX + 20} ${height * 0.75}`}
                fill="none"
                stroke={P.water}
                strokeWidth={22}
              />

              {/* Animated Red Advance Route (North -> Capital) */}
              <path
                d={`M ${centerX - 180} ${centerY - 220} Q ${centerX - 60} ${centerY - 90} ${centerX} ${centerY - 15}`}
                fill="none"
                stroke={P.crimson}
                strokeWidth={9}
                strokeLinecap="round"
                strokeDasharray={360}
                strokeDashoffset={360 * (1 - arrowDraw)}
              />

              {/* Animated Blue Counter-Attack Route (South -> Capital) */}
              <path
                d={`M ${centerX + 220} ${centerY + 190} Q ${centerX + 95} ${centerY + 115} ${centerX + 12} ${centerY + 10}`}
                fill="none"
                stroke={P.navy}
                strokeWidth={10}
                strokeLinecap="round"
                strokeDasharray={360}
                strokeDashoffset={360 * (1 - arrowDraw)}
              />

              {/* Location Pins */}
              {[
                {x: centerX - 180, y: centerY - 220, label: locations[0], color: P.crimson},
                {x: centerX, y: centerY, label: locations[1], color: '#F59E0B'},
                {x: centerX + 220, y: centerY + 190, label: locations[2], color: P.navy},
              ].map((pt, i) => (
                <g key={i} transform={`translate(${pt.x}, ${pt.y})`}>
                  <circle cx={0} cy={0} r={14 + (i === 1 ? pulse * 6 : 0)} fill={pt.color} stroke={P.ink} strokeWidth={4} />
                  <rect x={-110} y={-58} width={220} height={38} rx={6} fill={P.card} stroke={P.ink} strokeWidth={2.5} />
                  <text x={0} y={-32} textAnchor="middle" fontSize="21" fontWeight="800" fill={P.ink} fontFamily={lang === 'th' ? FONTS.th : FONTS.en}>
                    {pt.label}
                  </text>
                </g>
              ))}
            </g>
          )}
        </svg>
      </div>

      {/* Soft Vintage Parchment Edge Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 48%, transparent 52%, rgba(62, 53, 41, 0.35) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top-Left Year / Date Chronicle Box (E-book 51 style) */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 84 : 42,
          left: isVertical ? 48 : 56,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 10,
          zIndex: 25,
          transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`,
        }}
      >
        <div
          style={{
            backgroundColor: P.card,
            border: `3.5px solid ${P.ink}`,
            borderRadius: 14,
            padding: isVertical ? '14px 24px' : '12px 24px',
            boxShadow: '0 10px 24px rgba(47, 38, 29, 0.25)',
            minWidth: isVertical ? 190 : 185,
          }}
        >
          <div style={{fontFamily: FONTS.label, fontSize: 16, fontWeight: 700, color: P.mutedText}}>
            {lang === 'th' ? 'พ.ศ. / YEAR' : 'CHRONICLE YEAR'}
          </div>
          <div style={{fontFamily: FONTS.en, fontSize: isVertical ? 54 : 50, fontWeight: 800, color: P.ink, lineHeight: 1.05}}>
            {yearLabel}
          </div>
          <div style={{fontFamily: lang === 'th' ? FONTS.th : FONTS.en, fontSize: 19, fontWeight: 700, color: P.mutedText, marginTop: 4}}>
            {monthLabel}
          </div>
        </div>

        {scene.map_badge ? (
          <div
            style={{
              backgroundColor: P.crimson,
              color: '#FFFFFF',
              fontFamily: lang === 'th' ? FONTS.th : FONTS.en,
              fontWeight: 800,
              fontSize: 20,
              padding: '7px 16px',
              borderRadius: 8,
              border: `2.5px solid ${P.ink}`,
              boxShadow: '0 6px 14px rgba(0,0,0,0.22)',
            }}
          >
            {scene.map_badge}
          </div>
        ) : null}
      </div>

      {/* Top-Right Mini-Map Inset */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 84 : 42,
          right: isVertical ? 48 : 56,
          width: isVertical ? 190 : 210,
          height: isVertical ? 155 : 155,
          backgroundColor: P.card,
          border: `3.5px solid ${P.ink}`,
          borderRadius: 12,
          padding: 8,
          boxShadow: '0 10px 24px rgba(47, 38, 29, 0.25)',
          zIndex: 25,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: P.water,
            borderRadius: 6,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <svg width="100%" height="100%" viewBox="0 0 180 130">
            <path d="M 35 10 L 115 15 L 140 58 L 95 115 L 45 95 Z" fill={P.land} stroke={P.ink} strokeWidth="2.5" />
            <rect
              x={60 + sceneIndex * 6}
              y={38 + (sceneIndex % 2) * 14}
              width={48}
              height={36}
              fill="rgba(201, 59, 43, 0.22)"
              stroke={P.crimson}
              strokeWidth="3"
            />
          </svg>
        </div>
      </div>

      {/* Comparison Overlay Cards (Ref frame 8) */}
      {mapMode === 'comparison' ? (
        <div
          style={{
            position: 'absolute',
            left: isVertical ? 64 : 340,
            right: isVertical ? 64 : 340,
            top: isVertical ? 430 : 230,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 28,
            zIndex: 28,
            transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`,
          }}
        >
          <div
            style={{
              backgroundColor: P.card,
              border: `4px solid ${P.ink}`,
              borderRadius: 16,
              padding: '28px 22px',
              textAlign: 'center',
              boxShadow: '0 18px 36px rgba(47,38,29,0.28)',
            }}
          >
            <div style={{fontFamily: lang === 'th' ? FONTS.th : FONTS.en, fontSize: 32, fontWeight: 800, color: P.ink, marginBottom: 18}}>
              {compItems[0]}
            </div>
            <div style={{fontSize: 64, fontWeight: 900, color: P.green}}>✓</div>
          </div>
          <div
            style={{
              backgroundColor: P.card,
              border: `4px solid ${P.ink}`,
              borderRadius: 16,
              padding: '28px 22px',
              textAlign: 'center',
              boxShadow: '0 18px 36px rgba(47,38,29,0.28)',
            }}
          >
            <div style={{fontFamily: lang === 'th' ? FONTS.th : FONTS.en, fontSize: 32, fontWeight: 800, color: P.ink, marginBottom: 18}}>
              {compItems[1]}
            </div>
            <div style={{fontSize: 64, fontWeight: 900, color: P.crimson}}>✕</div>
          </div>
        </div>
      ) : null}

      {/* Dramatic Tilted Headline Banner (e.g. "กรุงแตก 7 เมษายน 2310") */}
      {scene.on_screen_keyword ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 285 : 70,
            left: isVertical ? 48 : 290,
            right: isVertical ? 48 : 290,
            display: 'flex',
            justifyContent: 'center',
            zIndex: 30,
            transform: `scale(${interpolate(pop, [0, 1], [0.88, 1])}) rotate(-1.5deg)`,
          }}
        >
          <div
            style={{
              backgroundColor: textStyle.headlineBgColor || P.card,
              border: `4px solid ${P.crimson}`,
              borderRadius: 14,
              padding: '10px 28px',
              boxShadow: '0 14px 32px rgba(47, 38, 29, 0.3)',
            }}
          >
            <span
              style={{
                fontFamily: textStyle.headlineFontFamily,
                fontSize: Math.round((isVertical ? 38 : 36) * textStyle.headlineScale),
                fontWeight: 800,
                color: textStyle.headlineColor || P.crimson,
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
