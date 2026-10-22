import React from 'react';

/**
 * A standard dartboard drawn in SVG, centred in a 4:3 box (the shape of the aim area).
 * Scoring arrives in Phase 3; this phase only uses it as something to aim at.
 * Radii follow a regulation board (in mm): bull 6.35, outer bull 15.9, treble 99-107, double 162-170.
 */

export const BOARD_NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

const R = { bull: 6.35, outerBull: 15.9, trebleIn: 99, trebleOut: 107, doubleIn: 162, doubleOut: 170, frame: 196 };

function wedge(r1: number, r2: number, a1: number, a2: number): string {
  const rad = (a: number) => (a * Math.PI) / 180;
  const p = (r: number, a: number) => `${(r * Math.cos(rad(a))).toFixed(2)} ${(r * Math.sin(rad(a))).toFixed(2)}`;
  return `M${p(r1, a1)} L${p(r2, a1)} A${r2} ${r2} 0 0 1 ${p(r2, a2)} L${p(r1, a2)} A${r1} ${r1} 0 0 0 ${p(r1, a1)} Z`;
}

const COLOURS = { dark: '#111827', light: '#efe3c4', red: '#dc2626', green: '#15803d' };

const Dartboard: React.FC<{ className?: string }> = ({ className }) => {
  const parts: React.ReactNode[] = [];
  BOARD_NUMBERS.forEach((n, i) => {
    const mid = -90 + i * 18;
    const a1 = mid - 9;
    const a2 = mid + 9;
    const even = i % 2 === 0;
    const single = even ? COLOURS.dark : COLOURS.light;
    const ring = even ? COLOURS.red : COLOURS.green;
    parts.push(
      <g key={n}>
        <path d={wedge(R.outerBull, R.trebleIn, a1, a2)} fill={single} />
        <path d={wedge(R.trebleIn, R.trebleOut, a1, a2)} fill={ring} />
        <path d={wedge(R.trebleOut, R.doubleIn, a1, a2)} fill={single} />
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
      </defs>
      <circle r={R.frame} fill="#0b0f19" stroke="#334155" strokeWidth="3" />
      {parts}
      <circle r={R.outerBull} fill={COLOURS.green} />
      <circle r={R.bull} fill={COLOURS.red} />
      {/* wires */}
      <g fill="none" stroke="#cbd5e1" strokeOpacity="0.45" strokeWidth="0.8">
        {[R.bull, R.outerBull, R.trebleIn, R.trebleOut, R.doubleIn, R.doubleOut].map((r) => (
          <circle key={r} r={r} />
        ))}
        {BOARD_NUMBERS.map((_, i) => {
          const a = ((-90 + i * 18 - 9) * Math.PI) / 180;
          return <line key={i} x1={R.outerBull * Math.cos(a)} y1={R.outerBull * Math.sin(a)} x2={R.doubleOut * Math.cos(a)} y2={R.doubleOut * Math.sin(a)} />;
        })}
      </g>
      <circle r={R.doubleOut} fill="url(#boardShade)" />
      {BOARD_NUMBERS.map((n, i) => {
        const a = ((-90 + i * 18) * Math.PI) / 180;
        return (
          <text
            key={n}
            x={183 * Math.cos(a)}
            y={183 * Math.sin(a)}
            fill="#f8fafc"
            fontSize="17"
            fontWeight="800"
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
