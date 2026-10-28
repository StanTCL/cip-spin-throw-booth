import React, { useEffect, useMemo, useRef } from 'react';
import { animate, stagger, utils } from 'animejs';

/**
 * Start-screen motion in the style of anime.js (animejs.com):
 *  - a dot grid on the right that ripples outwards from a random dot every few seconds
 *    (a staggered "grid" wave, the anime.js signature), dots flashing CIP orange as it passes,
 *  - a few CIP-coloured shapes (ring, square, triangle, plus) drifting and turning slowly.
 * Plain DOM elements moved with transforms, so it is light on the laptop. Stops when the start
 * screen closes, and stays still for computers set to reduce motion.
 */

const COLS = 18;
const ROWS = 11;
const WAVE_EVERY_MS = 3800;

type Shape = { kind: 'ring' | 'square' | 'triangle' | 'plus' | 'dot'; colour: string; size: number; left: string; top: string };
const SHAPES: Shape[] = [
  { kind: 'ring', colour: '#f97316', size: 70, left: '58%', top: '16%' },
  { kind: 'square', colour: '#ef4444', size: 42, left: '84%', top: '24%' },
  { kind: 'triangle', colour: '#f59e0b', size: 56, left: '72%', top: '70%' },
  { kind: 'plus', colour: '#a855f7', size: 40, left: '90%', top: '62%' },
  { kind: 'dot', colour: '#14b8a6', size: 22, left: '64%', top: '44%' },
  { kind: 'ring', colour: '#3b82f6', size: 34, left: '50%', top: '82%' },
];

const ShapeArt: React.FC<{ s: Shape }> = ({ s }) => {
  const st: React.CSSProperties = { width: s.size, height: s.size };
  if (s.kind === 'ring') return <div className="rounded-full" style={{ ...st, border: `${Math.max(4, s.size / 9)}px solid ${s.colour}` }} />;
  if (s.kind === 'square') return <div className="rounded-lg" style={{ ...st, border: `5px solid ${s.colour}` }} />;
  if (s.kind === 'dot') return <div className="rounded-full" style={{ ...st, background: s.colour }} />;
  if (s.kind === 'triangle')
    return (
      <svg viewBox="0 0 100 100" style={st}>
        <polygon points="50,8 94,90 6,90" fill="none" stroke={s.colour} strokeWidth="10" strokeLinejoin="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 100 100" style={st}>
      <path d="M50 10 V90 M10 50 H90" stroke={s.colour} strokeWidth="16" strokeLinecap="round" />
    </svg>
  );
};

const AnimeBackground: React.FC = () => {
  const root = useRef<HTMLDivElement>(null);
  const cells = useMemo(() => Array.from({ length: COLS * ROWS }, (_, i) => i), []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let alive = true;
    const running: { pause: () => unknown }[] = [];
    const dots = el.querySelectorAll<HTMLElement>('[data-dot]');
    const shapes = el.querySelectorAll<HTMLElement>('[data-shape]');

    // Ripple across the dot grid from a random dot.
    const wave = () => {
      if (!alive || document.hidden) return;
      const from = utils.random(0, COLS * ROWS - 1);
      running.push(
        animate(dots, {
          scale: [
            { to: 2.6, ease: 'outSine', duration: 260 },
            { to: 1, ease: 'inOutQuad', duration: 900 },
          ],
          // Only scale and opacity change (no colour), so the graphics card does the work.
          opacity: [
            { to: 0.95, duration: 260 },
            { to: 0.16, duration: 1100 },
          ],
          delay: stagger(55, { grid: [COLS, ROWS], from }),
        }),
      );
    };
    wave();
    const timer = window.setInterval(wave, WAVE_EVERY_MS);

    // Each shape drifts to a new random spot, turns a little, then does it again.
    const drift = (s: HTMLElement) => {
      if (!alive) return;
      running.push(
        animate(s, {
          x: utils.random(-90, 90),
          y: utils.random(-70, 70),
          rotate: utils.random(-120, 120),
          scale: utils.random(85, 120) / 100,
          duration: utils.random(4200, 7000),
          ease: 'inOutSine',
          onComplete: () => drift(s),
        }),
      );
    };
    // Pop in with a spring first.
    shapes.forEach((s, i) => {
      running.push(
        animate(s, {
          scale: [0, 1],
          opacity: [0, 0.75],
          rotate: [-90, 0],
          duration: 900,
          delay: 300 + i * 120,
          ease: 'outElastic(1, .6)',
          onComplete: () => drift(s),
        }),
      );
    });

    return () => {
      alive = false;
      window.clearInterval(timer);
      running.forEach((a) => a.pause());
    };
  }, []);

  return (
    <div ref={root} className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {/* Dot grid on the right; fades out towards the text on the left */}
      <div
        className="absolute right-[2%] top-1/2 -translate-y-1/2 grid"
        style={{
          width: '46%',
          aspectRatio: `${COLS} / ${ROWS}`,
          gridTemplateColumns: `repeat(${COLS}, 1fr)`,
          gridTemplateRows: `repeat(${ROWS}, 1fr)`,
          WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 22%, #000 88%, transparent 100%)',
          maskImage: 'linear-gradient(90deg, transparent 0%, #000 22%, #000 88%, transparent 100%)',
        }}
      >
        {cells.map((i) => (
          <div key={i} className="flex items-center justify-center">
            <div data-dot className="rounded-full" style={{ width: 'min(0.55vw, 1vh)', height: 'min(0.55vw, 1vh)', background: '#fb923c', opacity: 0.16, willChange: 'transform, opacity' }} />
          </div>
        ))}
      </div>
      {/* Floating shapes */}
      {SHAPES.map((s, i) => (
        <div key={i} data-shape className="absolute" style={{ left: s.left, top: s.top, opacity: 0, willChange: 'transform' }}>
          <ShapeArt s={s} />
        </div>
      ))}
    </div>
  );
};

export default AnimeBackground;
