import React, { useEffect, useMemo, useRef } from 'react';
import { animate, stagger, utils } from 'animejs';
import { AUTO_COLORS } from '../lib/segments';

/**
 * Start-screen motion in the style of anime.js (animejs.com), telling the game's story on a loop:
 *  1. SPIN: a round "wheel" made of dots (rings and sectors, in the wheel's colours) whirls round
 *     and lights up sector by sector, like a spin,
 *  2. THROW: an abstract streak of light shoots in and, where it lands, a burst of colour ripples out.
 * Plus a few colourful shapes drifting around. Plain DOM elements, only moved, scaled and faded,
 * so it is light on the laptop. Stops when the start screen closes; still for reduced motion.
 */

const SECTORS = 21; // like the wheel
const RINGS = 8;
const CYCLE_MS = 7200;

type Dot = { sector: number; ring: number; x: number; y: number };
function boardDots(): Dot[] {
  const out: Dot[] = [];
  for (let ring = 0; ring < RINGS; ring++) {
    const r = 0.14 + (ring / (RINGS - 1)) * 0.34; // 14%–48% of the board's size from the centre
    for (let sector = 0; sector < SECTORS; sector++) {
      const a = ((sector + (ring % 2) * 0.5) / SECTORS) * Math.PI * 2 - Math.PI / 2;
      out.push({ sector, ring, x: 50 + Math.cos(a) * r * 100, y: 50 + Math.sin(a) * r * 100 });
    }
  }
  return out;
}

type Shape = { kind: 'ring' | 'square' | 'triangle' | 'plus' | 'dot'; colour: string; size: number; left: string; top: string };
const SHAPES: Shape[] = [
  { kind: 'ring', colour: '#f97316', size: 60, left: '50%', top: '12%' },
  { kind: 'square', colour: '#ef4444', size: 38, left: '93%', top: '14%' },
  { kind: 'triangle', colour: '#f59e0b', size: 48, left: '52%', top: '78%' },
  { kind: 'plus', colour: '#a855f7', size: 36, left: '94%', top: '78%' },
  { kind: 'dot', colour: '#14b8a6', size: 20, left: '46%', top: '46%' },
  { kind: 'ring', colour: '#3b82f6', size: 30, left: '40%', top: '88%' },
  { kind: 'square', colour: '#10b981', size: 26, left: '62%', top: '6%' },
  { kind: 'plus', colour: '#ec4899', size: 30, left: '80%', top: '90%' },
  { kind: 'triangle', colour: '#06b6d4', size: 32, left: '97%', top: '45%' },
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

const AnimeBackground: React.FC<{
  /** Where the dot wheel sits: on the right (start screen) or big in the middle (behind content). */
  placement?: 'right' | 'centre';
  /** How strong the whole effect is, 0–1 (lower = quieter, behind busy content). */
  strength?: number;
  /** Fade down and hide the round hub, for screens with their own centre (the TV map's CIP circle). */
  quiet?: boolean;
}> = ({ placement = 'right', strength = 1, quiet = false }) => {
  const root = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef<HTMLDivElement>(null);
  const streakRef = useRef<HTMLDivElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);
  const dots = useMemo(boardDots, []);

  useEffect(() => {
    const el = root.current;
    const board = boardRef.current;
    const spinner = spinRef.current;
    const streak = streakRef.current;
    const burst = burstRef.current;
    if (!el || !board || !spinner || !streak || !burst) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let alive = true;
    const running: { pause: () => unknown }[] = [];
    const timers: number[] = [];
    const later = (ms: number, f: () => void) => timers.push(window.setTimeout(() => alive && f(), ms));
    const dotEls = Array.from(board.querySelectorAll<HTMLElement>('[data-dot]'));
    const shapes = el.querySelectorAll<HTMLElement>('[data-shape]');
    let turn = 0;

    // 1. SPIN: the dot wheel whirls round; sectors light up one after another as it goes.
    const spin = () => {
      turn += utils.random(540, 900);
      running.push(animate(spinner, { rotate: turn, duration: 2600, ease: 'outQuart' }));
      running.push(
        animate(dotEls, {
          opacity: [
            { to: 1, duration: 220 },
            { to: 0.3, duration: 900 },
          ],
          scale: [
            { to: 1.9, duration: 220, ease: 'outSine' },
            { to: 1, duration: 900, ease: 'inOutQuad' },
          ],
          delay: (_t?: unknown, i = 0) => dots[i].sector * 70 + dots[i].ring * 18,
        }),
      );
    };

    // 2. THROW: a streak of light shoots in from the left; colour bursts out where it lands.
    const throwStreak = () => {
      const hitIndex = utils.random(SECTORS * 2, dots.length - 1);
      const br = board.getBoundingClientRect();
      // Where that dot is now (the wheel has turned), in the board's own % and px.
      const dr = dotEls[hitIndex].getBoundingClientRect();
      const tx = dr.left + dr.width / 2 - br.left;
      const ty = dr.top + dr.height / 2 - br.top;
      const hitX = (tx / br.width) * 100;
      const hitY = (ty / br.height) * 100;
      const pos = dotEls.map((d) => {
        const r = d.getBoundingClientRect();
        return [((r.left + r.width / 2 - br.left) / br.width) * 100, ((r.top + r.height / 2 - br.top) / br.height) * 100];
      });
      // An abstract "throw": a glowing streak in one of the wheel's colours, aimed along its path.
      const colour = AUTO_COLORS[utils.random(0, AUTO_COLORS.length - 1)];
      streak.style.setProperty('--c', colour);
      const sx = -br.width * 0.9;
      const sy = ty - br.height * 0.35;
      const angle = (Math.atan2(ty - sy, tx - sx) * 180) / Math.PI;
      streak.style.opacity = '1';
      running.push(
        animate(streak, {
          x: [{ from: sx, to: tx, ease: 'outCubic', duration: 520 }],
          y: [{ from: sy, to: ty, ease: 'outQuad', duration: 520 }],
          rotate: [{ from: angle - 8, to: angle, duration: 520 }],
          scale: [{ from: 0.6, to: 1, duration: 520 }],
          onComplete: () => {
            // The streak dissolves into the burst.
            running.push(animate(streak, { scale: 0, opacity: 0, duration: 260, ease: 'outQuad' }));
            burst.style.background = `radial-gradient(circle, #fff, ${colour} 40%, transparent 70%)`;
            burst.style.left = `${hitX}%`;
            burst.style.top = `${hitY}%`;
            running.push(animate(burst, { scale: [0.2, 4], opacity: [0.9, 0], duration: 800, ease: 'outExpo' }));
            running.push(
              animate(dotEls, {
                opacity: [
                  { to: 1, duration: 180 },
                  { to: 0.3, duration: 1000 },
                ],
                scale: [
                  { to: 2.4, duration: 180, ease: 'outSine' },
                  { to: 1, duration: 1000, ease: 'inOutQuad' },
                ],
                delay: (_t?: unknown, i = 0) => Math.hypot(pos[i][0] - hitX, pos[i][1] - hitY) * 14,
              }),
            );
          },
        }),
      );
    };

    const cycle = () => {
      if (!alive) return;
      if (!document.hidden) {
        spin();
        later(2900, throwStreak);
      }
      later(CYCLE_MS, cycle);
    };
    later(600, cycle);

    // Colourful shapes drift around.
    const drift = (sh: HTMLElement) => {
      if (!alive) return;
      running.push(
        animate(sh, {
          x: utils.random(-90, 90),
          y: utils.random(-70, 70),
          rotate: utils.random(-160, 160),
          scale: utils.random(80, 125) / 100,
          duration: utils.random(4200, 7000),
          ease: 'inOutSine',
          onComplete: () => drift(sh),
        }),
      );
    };
    shapes.forEach((sh, i) => {
      running.push(
        animate(sh, {
          scale: [0, 1],
          opacity: [0, 0.8],
          rotate: [-90, 0],
          duration: 900,
          delay: 300 + i * 120,
          ease: 'outElastic(1, .6)',
          onComplete: () => drift(sh),
        }),
      );
    });

    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
      running.forEach((r) => r.pause());
    };
  }, [dots]);

  return (
    <div ref={root} className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true" style={{ opacity: quiet ? strength * 0.35 : strength, transition: 'opacity .8s ease' }}>
      {/* The dot wheel: on the right, or big in the middle */}
      <div
        ref={boardRef}
        className={`absolute top-1/2 -translate-y-1/2 aspect-square ${placement === 'centre' ? 'left-1/2 -translate-x-1/2' : ''}`}
        style={placement === 'centre' ? { width: 'min(78vw, 118vh)' } : { right: '6%', width: 'min(42vw, 80vh)' }}
      >
        <div ref={spinRef} className="absolute inset-0" style={{ willChange: 'transform' }}>
          {dots.map((d, i) => (
            <div
              key={i}
              data-dot
              className="absolute rounded-full"
              style={{
                left: `${d.x}%`,
                top: `${d.y}%`,
                width: `${0.9 + d.ring * 0.16}%`,
                height: `${0.9 + d.ring * 0.16}%`,
                marginLeft: `${-(0.9 + d.ring * 0.16) / 2}%`,
                marginTop: `${-(0.9 + d.ring * 0.16) / 2}%`,
                background: AUTO_COLORS[d.sector % AUTO_COLORS.length],
                opacity: 0.3,
                willChange: 'transform, opacity',
              }}
            />
          ))}
          {/* Hub */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ width: '16%', height: '16%', border: '3px solid rgba(249,115,22,.5)', boxShadow: '0 0 30px rgba(249,115,22,.25)', opacity: quiet ? 0 : 1, transition: 'opacity .8s ease' }} />
        </div>
        {/* Burst where the throw lands */}
        <div ref={burstRef} className="absolute rounded-full" style={{ width: '8%', height: '8%', marginLeft: '-4%', marginTop: '-4%', opacity: 0, background: 'radial-gradient(circle, rgba(253,186,116,.9), rgba(249,115,22,.4) 45%, transparent 70%)' }} />
        {/* The abstract "throw": a glowing head with a fading tail behind it */}
        <div ref={streakRef} className="absolute left-0 top-0" style={{ opacity: 0, willChange: 'transform, opacity', transformOrigin: '0 0' }}>
          <div
            className="absolute rounded-full"
            style={{ right: 0, top: 0, width: 'min(9vw, 16vh)', height: 'min(0.5vw, 0.9vh)', transform: 'translateY(-50%)', background: 'linear-gradient(90deg, transparent, var(--c, #f97316))', opacity: 0.85 }}
          />
          <div
            className="absolute rounded-full"
            style={{ left: 0, top: 0, width: 'min(1.2vw, 2.1vh)', height: 'min(1.2vw, 2.1vh)', transform: 'translate(-50%, -50%)', background: '#fff', boxShadow: '0 0 14px 4px var(--c, #f97316), 0 0 34px 10px var(--c, #f97316)' }}
          />
        </div>
      </div>
      {/* Floating shapes */}
      {SHAPES.map((sh, i) => (
        <div key={i} data-shape className="absolute" style={{ left: sh.left, top: sh.top, opacity: 0, willChange: 'transform' }}>
          <ShapeArt s={sh} />
        </div>
      ))}
    </div>
  );
};

export default AnimeBackground;
