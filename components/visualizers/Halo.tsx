import React, { useEffect, useMemo, useRef } from 'react';
import { animate, stagger, utils } from 'animejs';
import { AUTO_COLORS } from '../../lib/segments';
import { createLevelReader } from '../../lib/musicLevels';
import { reducedMotion, useMusicPlaying } from './common';

/**
 * Visualizer style "Halo": the start screen's dot wheel, wrapped around the real wheel, in the
 * same flat 2D look (plain dots in the wheel's colours, no shading or glow). It sits inside the
 * wheel's box, so it moves and resizes with the wheel.
 *  - three rings of flat dots just outside the rim, faint at rest, turning slowly,
 *  - a band of light keeps running round the rings (faster when the music is louder),
 *  - dots grow and light up with the music (bass at the top and bottom, high notes at the sides;
 *    inner ring first, outer rings when it's loud),
 *  - on each beat a ripple runs round the rings, a thin ring pulses out from the rim, small dots
 *    fly off, and the floating shapes give a little jump,
 *  - flat 2D shapes (rings, squares, triangles, pluses, dots) float around the wheel, like on
 *    the start screen.
 */

const SECTORS = 42; // two dots per wheel slice
const RINGS = 3;
const SPARKS = 12;
const BEAT_RINGS = 3;
const TAU = Math.PI * 2;

type Dot = { s: number; r: number; x: number; y: number; a: number };
function haloDots(): Dot[] {
  const out: Dot[] = [];
  for (let r = 0; r < RINGS; r++) {
    const radius = 0.535 + r * 0.045; // just outside the rim (the rim is at about 0.49)
    for (let s = 0; s < SECTORS; s++) {
      const a = ((s + (r % 2) * 0.5) / SECTORS) * TAU; // 0 = top, clockwise
      out.push({ s, r, a, x: 50 + Math.sin(a) * radius * 100, y: 50 - Math.cos(a) * radius * 100 });
    }
  }
  return out;
}

/** Shortest distance between two angles, in turns (0–0.5). */
const turnDist = (a: number, b: number) => {
  const d = (Math.abs(a - b) / TAU) % 1;
  return d > 0.5 ? 1 - d : d;
};

/** Flat 2D shapes floating around the wheel (as on the start screen). Size and place in % of the wheel. */
type Kind = 'ring' | 'square' | 'triangle' | 'plus' | 'dot';
const FLOATERS: { kind: Kind; colour: string; size: number; angle: number; dist: number }[] = [
  { kind: 'ring', colour: '#f97316', size: 7, angle: 20, dist: 0.74 },
  { kind: 'square', colour: '#ef4444', size: 4.5, angle: 62, dist: 0.8 },
  { kind: 'plus', colour: '#a855f7', size: 4.5, angle: 118, dist: 0.76 },
  { kind: 'triangle', colour: '#f59e0b', size: 5.5, angle: 160, dist: 0.79 },
  { kind: 'dot', colour: '#14b8a6', size: 2.6, angle: 205, dist: 0.72 },
  { kind: 'ring', colour: '#3b82f6', size: 4, angle: 238, dist: 0.8 },
  { kind: 'square', colour: '#10b981', size: 3.6, angle: 282, dist: 0.75 },
  { kind: 'triangle', colour: '#06b6d4', size: 4.2, angle: 318, dist: 0.79 },
  { kind: 'plus', colour: '#ec4899', size: 3.8, angle: 345, dist: 0.73 },
];

const ShapeArt: React.FC<{ kind: Kind; colour: string }> = ({ kind, colour }) => {
  if (kind === 'ring') return <div className="w-full h-full rounded-full" style={{ border: `max(3px, 0.6vmin) solid ${colour}` }} />;
  if (kind === 'square') return <div className="w-full h-full rounded-[18%]" style={{ border: `max(3px, 0.5vmin) solid ${colour}` }} />;
  if (kind === 'dot') return <div className="w-full h-full rounded-full" style={{ background: colour }} />;
  if (kind === 'triangle')
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <polygon points="50,8 94,90 6,90" fill="none" stroke={colour} strokeWidth="11" strokeLinejoin="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
      <path d="M50 10 V90 M10 50 H90" stroke={colour} strokeWidth="16" strokeLinecap="round" />
    </svg>
  );
};


const Halo: React.FC = () => {
  const root = useRef<HTMLDivElement>(null);
  const spinner = useRef<HTMLDivElement>(null);
  const dots = useMemo(haloDots, []);
  const active = useMusicPlaying();

  // The rings and the glow turn slowly, always.
  useEffect(() => {
    if (reducedMotion() || !spinner.current) return;
    const a = animate(spinner.current, { rotate: [{ from: 0, to: 360 }], duration: 70000, ease: 'linear', loop: true });
    return () => {
      a.pause();
    };
  }, []);

  // The shapes pop in, then drift around (like the start screen).
  useEffect(() => {
    const el = root.current;
    if (!el || reducedMotion()) return;
    const shapes = Array.from(el.querySelectorAll<HTMLElement>('[data-float]'));
    let alive = true;
    const running: { pause: () => unknown }[] = [];
    const drift = (sh: HTMLElement) => {
      if (!alive) return;
      const w = el.clientWidth || 500;
      running.push(
        animate(sh, {
          x: (utils.random(-60, 60) / 1000) * w,
          y: (utils.random(-60, 60) / 1000) * w,
          rotate: utils.random(-160, 160),
          duration: utils.random(4200, 7000),
          ease: 'inOutSine',
          onComplete: () => drift(sh),
        }),
      );
    };
    shapes.forEach((sh, i) =>
      running.push(
        animate(sh, {
          scale: [0, 1],
          opacity: [0, 0.85],
          rotate: [-90, 0],
          duration: 900,
          delay: 300 + i * 120,
          ease: 'outElastic(1, .6)',
          onComplete: () => drift(sh),
        }),
      ),
    );
    return () => {
      alive = false;
      running.forEach((r) => r.pause());
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const dotEls = Array.from(el.querySelectorAll<HTMLElement>('[data-hdot]'));
    const rings = Array.from(el.querySelectorAll<HTMLElement>('[data-bring]'));
    const sparks = Array.from(el.querySelectorAll<HTMLElement>('[data-spark]'));
    const floaters = Array.from(el.querySelectorAll<HTMLElement>('[data-bump]'));
    const running: { pause: () => unknown }[] = [];
    let alive = true;
    let raf = 0;
    let nextRing = 0;
    let nextSpark = 0;

    const paint = (i: number, b: number) => {
      const d = dotEls[i];
      d.style.opacity = (0.22 + 0.78 * b).toFixed(3);
      d.style.transform = `scale(${(0.72 + 0.62 * b).toFixed(3)})`;
    };

    if (reducedMotion()) {
      dots.forEach((_, i) => paint(i, 0.25));
      return;
    }

    const read = active ? createLevelReader(SECTORS, (s) => Math.abs(Math.sin((s / SECTORS) * TAU))) : null;
    let head = 0; // the running light's angle
    let last = performance.now();
    let energy = 0;
    let ripple = { t: -1e9, a: 0, power: 0 };
    let nextIdleRipple = performance.now() + 2500;

    const beat = (strength: number, now: number) => {
      ripple = { t: now, a: head, power: 0.55 + strength * 0.45 };
      running.push(
        animate(floaters, {
          scale: [{ to: 1.25 + strength * 0.3, duration: 120, ease: 'outQuad' }, { to: 1, duration: 600, ease: 'outElastic(1, .5)' }],
          delay: stagger(25, { from: 'random' }),
        }),
      );
      const ring = rings[nextRing++ % rings.length];
      const c = AUTO_COLORS[utils.random(0, AUTO_COLORS.length - 1)];
      ring.style.borderColor = c;
      running.push(animate(ring, { scale: [{ from: 1, to: 1.16 + strength * 0.14 }], opacity: [{ from: 0.75, to: 0 }], duration: 950, ease: 'outExpo' }));
      const count = 2 + Math.round(strength * 4);
      for (let k = 0; k < count; k++) {
        const sp = sparks[nextSpark++ % sparks.length];
        const ang = head + (Math.random() - 0.5) * 1.6;
        const from = 0.6;
        const to = 0.68 + Math.random() * 0.1 + strength * 0.05;
        const sc = AUTO_COLORS[utils.random(0, AUTO_COLORS.length - 1)];
        sp.style.background = sc;
        running.push(
          animate(sp, {
            left: [{ from: `${50 + Math.sin(ang) * from * 100}%`, to: `${50 + Math.sin(ang) * to * 100}%` }],
            top: [{ from: `${50 - Math.cos(ang) * from * 100}%`, to: `${50 - Math.cos(ang) * to * 100}%` }],
            scale: [{ from: 1.3, to: 0.2 }],
            opacity: [{ from: 0.95, to: 0 }],
            duration: 700 + Math.random() * 400,
            ease: 'outCubic',
          }),
        );
      }
    };

    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      let levels: Float32Array | null = null;
      if (read) {
        const f = read(now);
        levels = f.levels;
        let sum = 0;
        for (let s = 0; s < SECTORS; s++) sum += levels[s];
        energy = energy * 0.9 + (sum / SECTORS) * 0.1;
        if (f.beat) beat(f.beat, now);
      } else {
        energy = 0.12;
        if (now > nextIdleRipple) {
          ripple = { t: now, a: head, power: 0.35 };
          nextIdleRipple = now + 3200;
        }
      }
      // The running light: about a third of a turn a second at rest, up to two when it's loud.
      head = (head + dt * TAU * (0.3 + energy * 1.8)) % TAU;
      const rippleAge = (now - ripple.t) / 1000;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const lvl = levels ? levels[d.s] : 0;
        // Music: inner ring first, outer rings when it's loud.
        const music = Math.max(0, Math.min(1, lvl * RINGS * 1.15 - d.r * 0.9));
        // The running light, with a soft tail.
        const td = turnDist(d.a, head);
        const chase = Math.exp(-(td * td) / 0.004) * (0.75 - d.r * 0.15);
        // The beat ripple: spreads both ways round the rings from where the light was.
        let rip = 0;
        if (rippleAge < 1.2) {
          const front = rippleAge * 1.1; // turns per second
          const dist = turnDist(d.a, ripple.a) + d.r * 0.02;
          rip = Math.exp(-((dist - front) ** 2) / 0.003) * ripple.power * (1 - rippleAge / 1.2);
        }
        paint(i, Math.min(1, Math.max(music * 0.9, chase, rip)));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      running.forEach((r) => r.pause());
    };
  }, [active, dots]);

  return (
    <div ref={root} className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {/* Beat rings */}
      {Array.from({ length: BEAT_RINGS }, (_, i) => (
        <div key={i} data-bring className="absolute inset-[1%] rounded-full" style={{ border: '2px solid #fff', opacity: 0, willChange: 'transform, opacity' }} />
      ))}
      {/* Rings of glassy dots, turning slowly */}
      <div ref={spinner} className="absolute inset-0">
        {dots.map((d, i) => {
          const c = AUTO_COLORS[Math.floor((d.s * AUTO_COLORS.length) / SECTORS) % AUTO_COLORS.length];
          const size = 1.3 + d.r * 0.2; // % of the wheel
          return (
            <div
              key={i}
              data-hdot
              className="absolute rounded-full"
              style={{
                left: `${d.x}%`,
                top: `${d.y}%`,
                width: `${size}%`,
                height: `${size}%`,
                marginLeft: `${-size / 2}%`,
                marginTop: `${-size / 2}%`,
                background: c, // flat, like the start screen
                opacity: 0.22,
                transform: 'scale(.72)',
                willChange: 'transform, opacity',
              }}
            />
          );
        })}
      </div>
      {/* Flat shapes floating around the wheel */}
      {FLOATERS.map((f, i) => {
        const a = (f.angle * Math.PI) / 180;
        return (
          <div
            key={i}
            data-float
            className="absolute"
            style={{
              left: `${50 + Math.sin(a) * f.dist * 100}%`,
              top: `${50 - Math.cos(a) * f.dist * 100}%`,
              width: `${f.size}%`,
              height: `${f.size}%`,
              marginLeft: `${-f.size / 2}%`,
              marginTop: `${-f.size / 2}%`,
              opacity: 0,
              willChange: 'transform',
            }}
          >
            <div data-bump className="w-full h-full">
              <ShapeArt kind={f.kind} colour={f.colour} />
            </div>
          </div>
        );
      })}
      {/* Sparks */}
      {Array.from({ length: SPARKS }, (_, i) => (
        <div key={i} data-spark className="absolute w-[1.5%] aspect-square -ml-[0.75%] -mt-[0.75%] rounded-full" style={{ opacity: 0, left: '50%', top: '50%' }} />
      ))}
    </div>
  );
};

export default Halo;
