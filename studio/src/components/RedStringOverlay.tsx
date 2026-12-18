import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {BRAND_PALETTE} from '../types';

export interface PinPoint {
  x: number;
  y: number;
}

interface RedStringOverlayProps {
  width: number;
  height: number;
  points: PinPoint[];
  animate?: boolean;
  delayFrames?: number;
}

export const RedStringOverlay: React.FC<RedStringOverlayProps> = ({
  width,
  height,
  points,
  animate = true,
  delayFrames = 6,
}) => {
  const frame = useCurrentFrame();

  if (points.length < 2) {
    return null;
  }

  const segments: Array<{d: string; length: number}> = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);
    // Natural gravity sag on the red string
    const cx = (p1.x + p2.x) / 2;
    const cy = (p1.y + p2.y) / 2 + Math.min(90, dist * 0.14);
    segments.push({
      d: `M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}`,
      length: dist * 1.15,
    });
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'visible',
      }}
    >
      <defs>
        <radialGradient id="pinHead" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FF6B6B" />
          <stop offset="55%" stopColor={BRAND_PALETTE.redString} />
          <stop offset="100%" stopColor="#6B0F0F" />
        </radialGradient>
      </defs>

      {segments.map((seg, idx) => {
        const startF = delayFrames + idx * 10;
        const progress = animate
          ? interpolate(frame, [startF, startF + 26], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          : 1;
        const dashOffset = seg.length * (1 - progress);
        return (
          <g key={idx}>
            <path
              d={seg.d}
              transform="translate(0, 6)"
              fill="none"
              stroke="rgba(0, 0, 0, 0.55)"
              strokeWidth={6}
              strokeLinecap="round"
              strokeDasharray={seg.length}
              strokeDashoffset={dashOffset}
            />
            <path
              d={seg.d}
              fill="none"
              stroke={BRAND_PALETTE.redString}
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray={seg.length}
              strokeDashoffset={dashOffset}
              opacity={0.94}
            />
          </g>
        );
      })}

      {points.map((pt, idx) => {
        const pop = animate
          ? interpolate(frame, [delayFrames + idx * 5, delayFrames + idx * 5 + 8], [0.4, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          : 1;
        return (
          <g key={idx} transform={`translate(${pt.x}, ${pt.y}) scale(${pop})`}>
            <circle cx={2} cy={6} r={11} fill="rgba(0,0,0,0.65)" />
            <circle cx={0} cy={0} r={10} fill="url(#pinHead)" stroke="#2A0505" strokeWidth={1.5} />
            <circle cx={-3} cy={-3} r={2.5} fill="rgba(255,255,255,0.65)" />
          </g>
        );
      })}
    </svg>
  );
};
