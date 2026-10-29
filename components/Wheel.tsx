import React from 'react';
import { Segment } from '../types';

interface WheelProps {
  rotation: number;
  segments: Segment[];
  isSpinning: boolean;
  theme?: 'dark' | 'light' | 'transparent';
  /** Start screen: the disc turns slowly on its own (a cheap CSS animation) instead of following `rotation`. */
  idle?: boolean;
}

/**
 * The prize wheel, drawn as a solid 3D object (same segments, numbers, colours and spin as before):
 *  - a thick metal frame (no bulbs, no pegs, no shadow under it: kept clean),
 *  - each segment is shaded from the hub out and has a raised bevel,
 *  - a fixed light from the top-left: the shine stays still while the wheel turns under it,
 *  - a domed CIP hub cap that stays upright, so it's always readable.
 */

const KEYFRAMES = `
@keyframes wheel-idle-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
`;

const Wheel: React.FC<WheelProps> = ({ rotation, segments, isSpinning, theme, idle = false }) => {
  const isLight = theme === 'light';
  const isTransparent = theme === 'transparent';
  const n = Math.max(1, segments.length);
  const segmentAngle = 360 / n;
  const radius = 240;
  const center = 250;
  // Fewer, smaller numbers fit when there are many segments.
  const fontSize = n > 18 ? 21 : 24;

  // Frame colours per theme.
  const frame = isLight
    ? { a: '#f8fafc', b: '#cbd5e1', c: '#94a3b8', edge: '#64748b', bulb: '#f59e0b' }
    : { a: '#e2e8f0', b: '#64748b', c: '#1e293b', edge: '#0b1220', bulb: '#fdba74' };

  const pt = (deg: number, r: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [center + r * Math.cos(a), center + r * Math.sin(a)] as const;
  };

  return (
    <div className="relative w-full h-full aspect-square">
      <style>{KEYFRAMES}</style>

      {/* Metal frame (fixed) */}
      <svg viewBox="0 0 500 500" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
        <defs>
          <linearGradient id="wheelRim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={frame.a} />
            <stop offset=".35" stopColor={frame.b} />
            <stop offset=".7" stopColor={frame.c} />
            <stop offset="1" stopColor={frame.b} />
          </linearGradient>
        </defs>
        <circle cx={center} cy={center} r="246" fill="url(#wheelRim)" />
        <circle cx={center} cy={center} r="246" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="1.5" />
        <circle cx={center} cy={center} r="224" fill={frame.edge} />
      </svg>

      {/* The disc (this is what turns) */}
      <div
        className={`absolute inset-[6.6%] rounded-full overflow-hidden ${idle ? '' : 'wheel-transition'}`}
        style={{
          ...(idle ? { animation: 'wheel-idle-spin 90s linear infinite' } : { transform: `rotate(${rotation}deg)` }),
          boxShadow: 'inset 0 0 0 2px rgba(0,0,0,.35)',
        }}
      >
        <svg viewBox="22 22 456 456" className="w-full h-full">
          <defs>
            {/* Darker at the hub and the very edge, brighter in the middle: a shallow bowl. */}
            <radialGradient id="segShade" cx="250" cy="250" r="228" gradientUnits="userSpaceOnUse">
              <stop offset=".3" stopColor="#000" stopOpacity=".35" />
              <stop offset=".62" stopColor="#000" stopOpacity="0" />
              <stop offset=".9" stopColor="#fff" stopOpacity=".08" />
              <stop offset="1" stopColor="#000" stopOpacity=".3" />
            </radialGradient>
            <filter id="segLabel" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodColor="#000" floodOpacity=".55" />
            </filter>
          </defs>
          {segments.map((segment, i) => {
            const startAngle = i * segmentAngle;
            const endAngle = (i + 1) * segmentAngle;
            const [x1, y1] = pt(startAngle, radius);
            const [x2, y2] = pt(endAngle, radius);
            const largeArcFlag = segmentAngle > 180 ? 1 : 0;
            const pathData = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
            const labelAngle = startAngle + segmentAngle / 2 - 90;
            const labelRad = labelAngle * (Math.PI / 180);
            const lx = center + radius * 0.72 * Math.cos(labelRad);
            const ly = center + radius * 0.72 * Math.sin(labelRad);
            return (
              <g key={segment.id}>
                <path d={pathData} fill={segment.color} />
                {/* Raised bevel: a light edge on one side, a dark one on the other. */}
                <path d={`M ${center} ${center} L ${x1} ${y1}`} stroke="rgba(255,255,255,.35)" strokeWidth="2" />
                <path d={`M ${center} ${center} L ${x2} ${y2}`} stroke="rgba(0,0,0,.35)" strokeWidth="2" />
                <text
                  x={lx}
                  y={ly}
                  fill="white"
                  fontSize={fontSize}
                  fontWeight="900"
                  textAnchor="middle"
                  alignmentBaseline="middle"
                  filter="url(#segLabel)"
                  transform={`rotate(${labelAngle + 90}, ${lx}, ${ly})`}
                  style={{ fontFamily: 'Inter, sans-serif' }}
                >
                  {segment.label}
                </text>
              </g>
            );
          })}
          <circle cx={center} cy={center} r={radius} fill="url(#segShade)" />
        </svg>
      </div>

      {/* Fixed light from the top-left: the shine doesn't turn with the wheel */}
      <div
        className="absolute inset-[6.6%] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(120% 90% at 28% 18%, rgba(255,255,255,.28), rgba(255,255,255,.06) 38%, transparent 55%), radial-gradient(90% 90% at 70% 85%, rgba(0,0,0,.28), transparent 60%)',
        }}
      />

      {/* Domed hub cap (stays upright) */}
      <div
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30%] aspect-square rounded-full flex items-center justify-center z-20 ${
          isLight ? 'bg-white' : ''
        }`}
        style={{
          // Deep navy blue, so the orange CIP stands out (blue is orange's opposite).
          background: isLight ? undefined : 'radial-gradient(circle at 42% 30%, #2547a8 0%, #1a2f7a 38%, #0f1d52 72%, #0a1438 100%)',
          boxShadow: `0 10px 30px rgba(0,0,0,.55), inset 0 -10px 22px rgba(0,0,0,.45), inset 0 8px 18px rgba(255,255,255,${isLight ? 0.9 : 0.18}), 0 0 0 6px ${frame.b}, 0 0 0 9px ${frame.edge}`,
        }}
      >
        {/* CIP orange, like the booth's titles */}
        <span
          className="text-[3.5rem] md:text-[4rem] font-black tracking-tighter leading-none select-none whitespace-nowrap pr-[0.04em] text-transparent bg-clip-text bg-gradient-to-b from-amber-300 via-orange-500 to-red-600"
          style={{ filter: 'drop-shadow(0 3px 0 rgba(0,0,0,.35)) drop-shadow(0 8px 14px rgba(0,0,0,.45))' }}
        >
          CIP
        </span>
        {/* Gloss on the dome */}
        <div className="absolute inset-[8%] rounded-full pointer-events-none" style={{ background: 'radial-gradient(70% 45% at 40% 22%, rgba(255,255,255,.35), transparent 70%)' }} />
        <div className={`absolute inset-0 rounded-full border border-white/10 ${isSpinning ? 'animate-pulse' : ''}`} />
      </div>
    </div>
  );
};

export default Wheel;
