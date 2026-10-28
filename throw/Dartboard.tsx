import React from 'react';
import { BOARD_NUMBERS } from './throwModel';

/**
 * A standard dartboard drawn in SVG, centred in a 4:3 box (the shape of the aim area).
 * Scoring is in throwModel.ts (scoreAt), using the same radii.
 * Radii follow a regulation board (in mm): bull 6.35, outer bull 15.9, treble 99-107, double 162-170.
 */

const R = { bull: 6.35, outerBull: 15.9, trebleIn: 99, trebleOut: 107, doubleIn: 162, doubleOut: 170, frame: 196 };

function wedge(r1: number, r2: number, a1: number, a2: number): string {
  const rad = (a: number) => (a * Math.PI) / 180;
  const p = (r: number, a: number) => `${(r * Math.cos(rad(a))).toFixed(2)} ${(r * Math.sin(rad(a))).toFixed(2)}`;
  return `M${p(r1, a1)} L${p(r2, a1)} A${r2} ${r2} 0 0 1 ${p(r2, a2)} L${p(r1, a2)} A${r1} ${r1} 0 0 0 ${p(r1, a1)} Z`;
}

/**
 * The CIP board: drawn in the wheel's colours so Part 2 looks like Part 1's cousin. Every
 * other segment takes the next wheel colour (the rest are dark navy); the double and treble
 * rings are the booth's red and orange; the bull is the wheel's "CIP" hub. Scoring areas are
 * exactly those of a regulation board.
 */
const NAVY = '#0b1222';
const RINGS = ['#dc2626', '#f97316'];

export interface BoardLook {
  colours: string[];
  theme: 'dark' | 'light' | 'transparent';
}

const Dartboard: React.FC<{ className?: string; look?: BoardLook }> = ({ className, look }) => {
  const colours = look?.colours?.length ? look.colours : ['#EF4444', '#F97316', '#F59E0B', '#10B981', '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#14B8A6', '#06B6D4'];
  const glass = look?.theme === 'transparent';
  const parts: React.ReactNode[] = [];
  BOARD_NUMBERS.forEach((n, i) => {
    const mid = -90 + i * 18;
    const a1 = mid - 9;
    const a2 = mid + 9;
    const even = i % 2 === 0;
    const single = even ? colours[(i / 2) % colours.length] : NAVY;
    const ring = RINGS[i % 2];
    parts.push(
      <g key={n}>
        <path d={wedge(R.outerBull, R.trebleIn, a1, a2)} fill={single} />
        <path d={wedge(R.trebleIn, R.trebleOut, a1, a2)} fill={ring} />
        <path d={wedge(R.trebleOut, R.doubleIn, a1, a2)} fill={single} fillOpacity={even ? 0.88 : 1} />
        <path d={wedge(R.doubleIn, R.doubleOut, a1, a2)} fill={ring} />
      </g>,
    );
  });

  return (
    <svg viewBox="-266.67 -200 533.33 400" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="boardShade" r="0.5">
          <stop offset="0.85" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </radialGradient>
        {/* Same metal frame and top-left light as the wheel */}
        <linearGradient id="boardRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2e8f0" />
          <stop offset=".35" stopColor="#64748b" />
          <stop offset=".7" stopColor="#1e293b" />
          <stop offset="1" stopColor="#64748b" />
        </linearGradient>
        <radialGradient id="boardShine" cx="0.3" cy="0.2" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="0.7" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="boardCip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fcd34d" />
          <stop offset=".5" stopColor="#f97316" />
          <stop offset="1" stopColor="#dc2626" />
        </linearGradient>
      </defs>
      <circle r={R.frame + 6} cy={5} fill="#020617" opacity="0.6" />
      <circle r={R.frame + 4} fill="url(#boardRim)" />
      <circle r={R.frame - 4} fill="#070b16" stroke={glass ? 'rgba(255,255,255,0.12)' : '#1e293b'} strokeWidth="2" />
      {parts}
      {/* wires */}
      <g fill="none" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="0.8">
        {[R.bull, R.outerBull, R.trebleIn, R.trebleOut, R.doubleIn, R.doubleOut].map((r) => (
          <circle key={r} r={r} />
        ))}
        {BOARD_NUMBERS.map((_, i) => {
          const a = ((-90 + i * 18 - 9) * Math.PI) / 180;
          return <line key={i} x1={R.outerBull * Math.cos(a)} y1={R.outerBull * Math.sin(a)} x2={R.doubleOut * Math.cos(a)} y2={R.doubleOut * Math.sin(a)} />;
        })}
      </g>
      <circle r={R.doubleOut} fill="url(#boardShade)" />
      <circle r={R.doubleOut} fill="url(#boardShine)" />
      {/* The bull: the wheel's CIP hub */}
      <circle r={R.outerBull} fill="#0f172a" stroke="#64748b" strokeWidth="2" />
      <circle r={R.bull} fill="#dc2626" />
      <text y={-9.6} fill="url(#boardCip)" fontSize="7.2" fontWeight="900" textAnchor="middle" dominantBaseline="central" fontFamily="Inter, system-ui, sans-serif" letterSpacing="-0.3">
        CIP
      </text>
      {BOARD_NUMBERS.map((n, i) => {
        const a = ((-90 + i * 18) * Math.PI) / 180;
        return (
          <text
            key={n}
            x={183 * Math.cos(a)}
            y={183 * Math.sin(a)}
            fill="#f8fafc"
            fontSize="17"
            fontWeight="900"
            style={{ textShadow: '0 2px 4px rgba(0,0,0,0.6)' }}
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {n}
          </text>
        );
      })}
    </svg>
  );
};

export default Dartboard;
