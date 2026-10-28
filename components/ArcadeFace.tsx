import React from 'react';

/**
 * The look of an arcade A/B button: a dished (concave) cap in a glossy black bezel with a thin
 * chrome edge. Used for the SPIN button and the ✓ / ✗ badge on the result screen.
 * It fills its parent (give the parent a size and `relative`). `depth` is how far the cap stands
 * out (its side shows below it); `finger` shows a fingertip's shadow over the cap while pressed.
 */

export type ArcadeColour = 'orange' | 'green' | 'red';

const PALETTE: Record<ArcadeColour, { lip: string; dish: string; side: string; side2: string; dark: string; glow: string }> = {
  orange: {
    lip: 'linear-gradient(180deg, #fb923c 0%, #ea580c 45%, #c2410c 100%)',
    dish: 'linear-gradient(180deg, #c2410c 0%, #ea580c 40%, #f97316 75%, #fdba74 100%)',
    side: '#9a3412',
    side2: '#7c2d12',
    dark: 'rgba(80,20,5,.55)',
    glow: 'rgba(249,115,22,.4)',
  },
  green: {
    lip: 'linear-gradient(180deg, #34d399 0%, #10b981 45%, #047857 100%)',
    dish: 'linear-gradient(180deg, #047857 0%, #059669 40%, #10b981 75%, #6ee7b7 100%)',
    side: '#065f46',
    side2: '#064e3b',
    dark: 'rgba(2,44,34,.55)',
    glow: 'rgba(16,185,129,.45)',
  },
  red: {
    lip: 'linear-gradient(180deg, #f87171 0%, #dc2626 45%, #991b1b 100%)',
    dish: 'linear-gradient(180deg, #991b1b 0%, #b91c1c 40%, #ef4444 75%, #fca5a5 100%)',
    side: '#7f1d1d',
    side2: '#450a0a',
    dark: 'rgba(69,10,10,.55)',
    glow: 'rgba(239,68,68,.45)',
  },
};

export const ArcadeFace: React.FC<{
  colour: ArcadeColour;
  /** px the cap stands up (scaled by `unit`). */
  depth: number;
  /** Size factor for shadows and depth: 1 for SPIN, smaller for small badges. */
  unit?: number;
  finger?: boolean;
  dim?: boolean;
  glow?: boolean;
  chrome?: string;
  children?: React.ReactNode;
}> = ({ colour, depth, unit = 1, finger = false, dim = false, glow = false, chrome = '#475569', children }) => {
  const c = PALETTE[colour];
  const max = 11 * unit;
  const d = depth * unit;
  return (
    <>
      {glow && <span className="absolute -inset-3 rounded-full animate-pulse pointer-events-none" style={{ boxShadow: `0 0 ${60 * unit}px ${6 * unit}px ${c.glow}` }} />}
      {/* Bezel: glossy black plastic with a thin chrome edge */}
      <span
        className="absolute inset-0 rounded-full"
        style={{
          background: 'radial-gradient(circle at 50% 35%, #2a3345 0%, #0b1220 55%, #02050d 100%)',
          boxShadow: `0 ${18 * unit}px ${40 * unit}px rgba(0,0,0,.6), inset 0 2px 0 rgba(255,255,255,.18), 0 0 0 ${Math.max(2, 3 * unit)}px ${chrome}`,
        }}
      />
      {/* The hole the cap sits in */}
      <span className="absolute inset-[9%] rounded-full" style={{ background: '#000', boxShadow: `inset 0 ${8 * unit}px ${14 * unit}px rgba(0,0,0,.9), 0 1px 0 rgba(255,255,255,.12)` }} />
      {/* The cap */}
      <span
        className="absolute inset-[12%] rounded-full"
        style={{
          transform: `translateY(${max - d}px)`,
          transition: 'transform 80ms ease-out, box-shadow 80ms ease-out, filter .2s',
          background: c.lip,
          boxShadow: `0 ${d}px 0 ${c.side}, 0 ${d + 1}px 0 ${c.side2}, 0 ${d + 6 * unit}px ${d + 8 * unit}px rgba(0,0,0,.6)`,
          filter: dim ? 'grayscale(.75) brightness(.55)' : finger ? 'brightness(.88)' : 'none',
        }}
      >
        {/* Light catches the top lip */}
        <span className="absolute inset-0 rounded-full pointer-events-none" style={{ boxShadow: 'inset 0 3px 1px rgba(255,255,255,.55), inset 0 -2px 2px rgba(0,0,0,.35)' }} />
        {/* Concave dish: shaded at the top (in its own shadow), lit at the bottom */}
        <span
          className="absolute inset-[9%] rounded-full flex flex-col items-center justify-center gap-0.5 overflow-hidden"
          style={{ background: c.dish, boxShadow: `inset 0 ${10 * unit}px ${16 * unit}px ${c.dark}, inset 0 -${6 * unit}px ${10 * unit}px rgba(255,255,255,.4)` }}
        >
          {children}
          {/* A fingertip pressing it: its soft shadow falls across the cap (light from the top-left) */}
          <span
            className="absolute pointer-events-none rounded-[50%]"
            style={{
              left: '22%',
              top: '18%',
              width: '78%',
              height: '92%',
              transform: `rotate(-28deg) ${finger ? 'scale(1)' : 'scale(.7)'}`,
              background: 'radial-gradient(closest-side, rgba(0,0,0,.55), rgba(0,0,0,.28) 55%, transparent)',
              filter: `blur(${6 * unit}px)`,
              opacity: finger ? 1 : 0,
              transition: 'opacity 90ms ease-out, transform 120ms ease-out',
            }}
          />
        </span>
      </span>
      {/* ...and the rest of the finger's shadow falls on the bezel, down and to the right */}
      <span
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(55% 40% at 66% 70%, rgba(0,0,0,.5), transparent 70%)',
          filter: `blur(${5 * unit}px)`,
          opacity: finger ? 1 : 0,
          transition: 'opacity 90ms ease-out',
        }}
      />
    </>
  );
};

export default ArcadeFace;
