import React, { useEffect, useMemo, useRef } from 'react';
import { animate, stagger, utils } from 'animejs';
import DartIcon from '../throw/DartIcon';
import { AUTO_COLORS } from '../lib/segments';

/**
 * Start-screen motion in the style of anime.js (animejs.com), telling the game's story on a loop:
 *  1. SPIN: a round "wheel" made of dots (rings and sectors, in the wheel's colours) whirls round
 *     and lights up sector by sector, like a spin,
 *  2. THROW: a dart flies in and sticks, and a burst of colour ripples out from where it hit.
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

const AnimeBackground: React.FC = () => {
  const root = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef<HTMLDivElement>(null);
  const dartRef = useRef<HTMLDivElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);
  const dots = useMemo(boardDots, []);

  useEffect(() => {
    const el = root.current;
    const board = boardRef.current;
    const spinner = spinRef.current;
    const dart = dartRef.current;
    const burst = burstRef.current;
    if (!el || !board || !spinner || !dart || !burst) return;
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

    // 2. THROW: a dart flies in from the left and sticks; colour bursts out from the hit.
    const throwDart = () => {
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
      dart.style.opacity = '1';
      running.push(
        animate(dart, {
          x: [{ from: -br.width * 0.9, to: tx, ease: 'outCubic', duration: 520 }],
          y: [{ from: ty - br.height * 0.35, to: ty, ease: 'outQuad', duration: 520 }],
          rotate: [{ from: 70, to: 90, duration: 520 }],
          onComplete: () => {
            // Wobble as it sticks.
            running.push(animate(dart, { rotate: [{ to: 96, duration: 80 }, { to: 86, duration: 90 }, { to: 90, duration: 120 }] }));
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
            later(1900, () => running.push(animate(dart, { opacity: 0, duration: 400, ease: 'outQuad' })));
          },
        }),
      );
    };

    const cycle = () => {
      if (!alive) return;
      if (!document.hidden) {
        spin();
        later(2900, throwDart);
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
    <div ref={root} className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {/* The dot wheel / dartboard on the right */}
      <div ref={boardRef} className="absolute top-1/2 -translate-y-1/2 aspect-square" style={{ right: '6%', width: 'min(42vw, 80vh)' }}>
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
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ width: '16%', height: '16%', border: '3px solid rgba(249,115,22,.5)', boxShadow: '0 0 30px rgba(249,115,22,.25)' }} />
        </div>
        {/* Burst where the dart hits */}
        <div ref={burstRef} className="absolute rounded-full" style={{ width: '8%', height: '8%', marginLeft: '-4%', marginTop: '-4%', opacity: 0, background: 'radial-gradient(circle, rgba(253,186,116,.9), rgba(249,115,22,.4) 45%, transparent 70%)' }} />
        {/* The dart (point to the right) */}
        <div ref={dartRef} className="absolute left-0 top-0" style={{ opacity: 0, willChange: 'transform', transformOrigin: '0 0' }}>
          <div style={{ width: 'min(2.6vw, 4.6vh)', transform: 'translate(-50%, -2%)', transformOrigin: '50% 0%' }}>
            <DartIcon className="w-full h-auto drop-shadow-[0_6px_10px_rgba(0,0,0,.6)]" />
          </div>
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
