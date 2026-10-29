import React, { useEffect, useMemo, useRef } from 'react';
import { animate, utils } from 'animejs';
import { AUTO_COLORS } from '../../lib/segments';
import { createLevelReader } from '../../lib/musicLevels';
import { reducedMotion, useMusicPlaying } from './common';

/**
 * Visualizer style "Halo": the start screen's dot wheel, wrapped around the real wheel. It sits
 * inside the wheel's box, so it moves and resizes with the wheel.
 *  - rings of glassy dots just outside the rim, in the wheel's colours, see-through at rest,
 *  - a band of light keeps running round the rings (faster when the music is louder),
 *  - dots swell and light up with the music (bass at the top and bottom, high notes at the
 *    sides; inner rings first, outer rings when it's loud),
 *  - on each beat a ripple of light spreads round the rings from the running light, a ring of
 *    light pulses out from the rim and sparks fly off,
 *  - a soft glow in the wheel's colours behind the wheel swells with the bass.
 * The rings turn slowly the whole time. With no music the light keeps running round gently.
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

const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const Halo: React.FC = () => {
  const root = useRef<HTMLDivElement>(null);
  const spinner = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const dots = useMemo(haloDots, []);
  const active = useMusicPlaying();

  // The rings and the glow turn slowly, always.
  useEffect(() => {
    if (reducedMotion() || !spinner.current || !glow.current) return;
    const a = animate(spinner.current, { rotate: [{ from: 0, to: 360 }], duration: 70000, ease: 'linear', loop: true });
    const b = animate(glow.current, { rotate: [{ from: 0, to: -360 }], duration: 90000, ease: 'linear', loop: true });
    return () => {
      a.pause();
      b.pause();
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    const g = glow.current;
    if (!el || !g) return;
    const dotEls = Array.from(el.querySelectorAll<HTMLElement>('[data-hdot]'));
    const rings = Array.from(el.querySelectorAll<HTMLElement>('[data-bring]'));
    const sparks = Array.from(el.querySelectorAll<HTMLElement>('[data-spark]'));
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
    let glowLevel = 0.3;
    let ripple = { t: -1e9, a: 0, power: 0 };
    let nextIdleRipple = performance.now() + 2500;

    const beat = (strength: number, now: number) => {
      ripple = { t: now, a: head, power: 0.55 + strength * 0.45 };
      const ring = rings[nextRing++ % rings.length];
      const c = AUTO_COLORS[utils.random(0, AUTO_COLORS.length - 1)];
      ring.style.borderColor = hexA(c, 0.9);
      ring.style.boxShadow = `0 0 16px 2px ${hexA(c, 0.8)}, inset 0 0 16px 2px ${hexA(c, 0.5)}`;
      running.push(animate(ring, { scale: [{ from: 1, to: 1.16 + strength * 0.14 }], opacity: [{ from: 0.75, to: 0 }], duration: 950, ease: 'outExpo' }));
      const count = 2 + Math.round(strength * 4);
      for (let k = 0; k < count; k++) {
        const sp = sparks[nextSpark++ % sparks.length];
        const ang = head + (Math.random() - 0.5) * 1.6;
        const from = 0.6;
        const to = 0.68 + Math.random() * 0.1 + strength * 0.05;
        const sc = AUTO_COLORS[utils.random(0, AUTO_COLORS.length - 1)];
        sp.style.background = `radial-gradient(circle at 35% 30%, #fff, ${sc} 55%, ${hexA(sc, 0.3)})`;
        sp.style.boxShadow = `0 0 10px 2px ${hexA(sc, 0.8)}`;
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
      let bass = 0;
      if (read) {
        const f = read(now);
        levels = f.levels;
        bass = f.bass;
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
      glowLevel = glowLevel * 0.85 + (read ? 0.24 + bass * 0.5 : 0.28 + Math.sin(now / 900) * 0.06) * 0.15;
      g.style.opacity = glowLevel.toFixed(3);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      running.forEach((r) => r.pause());
    };
  }, [active, dots]);

  const conic = `conic-gradient(${[...AUTO_COLORS, AUTO_COLORS[0]].join(', ')})`;
  return (
    <div ref={root} className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {/* Glow behind the wheel */}
      <div ref={glow} className="absolute -inset-[10%] rounded-full" style={{ background: conic, filter: 'blur(48px)', opacity: 0.28, willChange: 'transform, opacity' }} />
      {/* Beat rings */}
      {Array.from({ length: BEAT_RINGS }, (_, i) => (
        <div key={i} data-bring className="absolute inset-[1%] rounded-full" style={{ border: '2px solid #fff', opacity: 0, willChange: 'transform, opacity' }} />
      ))}
      {/* Rings of glassy dots, turning slowly */}
      <div ref={spinner} className="absolute inset-0">
        {dots.map((d, i) => {
          const c = AUTO_COLORS[Math.floor((d.s * AUTO_COLORS.length) / SECTORS) % AUTO_COLORS.length];
          const size = 1.55 + d.r * 0.25; // % of the wheel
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
                // Glass bead: a bright highlight, the colour, and a see-through edge.
                background: `radial-gradient(circle at 34% 30%, rgba(255,255,255,.9) 0 14%, ${hexA(c, 0.85)} 40%, ${hexA(c, 0.45)} 72%, ${hexA(c, 0.2)} 100%)`,
                boxShadow: `0 0 10px 1px ${hexA(c, 0.65)}, inset 0 0 0 1px rgba(255,255,255,.28)`,
                opacity: 0.22,
                transform: 'scale(.72)',
                willChange: 'transform, opacity',
              }}
            />
          );
        })}
      </div>
      {/* Sparks */}
      {Array.from({ length: SPARKS }, (_, i) => (
        <div key={i} data-spark className="absolute w-[2%] aspect-square -ml-[1%] -mt-[1%] rounded-full" style={{ opacity: 0, left: '50%', top: '50%' }} />
      ))}
    </div>
  );
};

export default Halo;
