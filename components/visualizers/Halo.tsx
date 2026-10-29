import React, { useEffect, useRef } from 'react';
import { animate, stagger, utils } from 'animejs';
import { AUTO_COLORS } from '../../lib/segments';
import { createLevelReader } from '../../lib/musicLevels';
import { reducedMotion, useMusicPlaying } from './common';

/**
 * Visualizer style "Wheel halo": drawn behind and around the wheel itself (it sits inside the
 * wheel's box, so it moves and resizes with the wheel).
 *  - a soft colour glow behind the wheel, in the wheel's colours, that swells with the bass,
 *  - a ring of light rays just outside the rim that stretch out with the music (bass at the top
 *    and bottom, high notes at the sides); the ring turns slowly,
 *  - on each beat a ring of light pulses out from the rim and sparks fly off it.
 * Resting (no music), the rays ripple round the wheel in a slow wave and the glow breathes.
 */

const RAYS = 72;
const RINGS = 4; // beat rings that can be in the air at once
const SPARKS = 14;

const Halo: React.FC = () => {
  const root = useRef<HTMLDivElement>(null);
  const spinner = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const active = useMusicPlaying();

  // The ring of rays and the glow turn slowly, always.
  useEffect(() => {
    if (reducedMotion() || !spinner.current || !glow.current) return;
    const a = animate(spinner.current, { rotate: [{ from: 0, to: 360 }], duration: 60000, ease: 'linear', loop: true });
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
    const rays = Array.from(el.querySelectorAll<HTMLElement>('[data-ray]'));
    const rings = Array.from(el.querySelectorAll<HTMLElement>('[data-ring]'));
    const sparks = Array.from(el.querySelectorAll<HTMLElement>('[data-spark]'));
    const still = reducedMotion();
    const running: { pause: () => unknown }[] = [];
    let alive = true;
    let raf = 0;
    let nextRing = 0;
    let nextSpark = 0;

    if (!active || still) {
      // Resting: a slow wave runs round the wheel; the glow breathes.
      rays.forEach((r) => (r.style.transform = 'scaleY(.12)'));
      g.style.opacity = '.3';
      if (!still) {
        running.push(
          animate(rays, {
            scaleY: [{ to: 0.6 }, { to: 0.14 }],
            opacity: [{ to: 1 }, { to: 0.55 }],
            duration: 1100,
            ease: 'inOutSine',
            loop: true,
            delay: stagger(34),
          }),
        );
        running.push(animate(g, { opacity: [{ to: 0.5 }, { to: 0.28 }], scale: [{ to: 1.05 }, { to: 1 }], duration: 2600, ease: 'inOutSine', loop: true }));
      }
      return () => {
        alive = false;
        running.forEach((r) => r.pause());
      };
    }

    // Playing.
    const read = createLevelReader(RAYS, (i) => Math.abs(Math.sin((i / RAYS) * Math.PI * 2)));
    rays.forEach((r) => (r.style.opacity = '1'));
    let glowLevel = 0.3;

    const beat = (strength: number) => {
      const ring = rings[nextRing++ % rings.length];
      const c = AUTO_COLORS[utils.random(0, AUTO_COLORS.length - 1)];
      ring.style.borderColor = c;
      ring.style.boxShadow = `0 0 18px 2px ${c}, inset 0 0 18px 2px ${c}`;
      running.push(animate(ring, { scale: [{ from: 1, to: 1.22 + strength * 0.2 }], opacity: [{ from: 0.85, to: 0 }], duration: 900, ease: 'outExpo' }));
      // Sparks fly off the rim.
      const count = 3 + Math.round(strength * 4);
      for (let k = 0; k < count; k++) {
        const sp = sparks[nextSpark++ % sparks.length];
        const ang = Math.random() * Math.PI * 2;
        const from = 0.53;
        const to = 0.62 + Math.random() * 0.14 + strength * 0.06;
        const sc = AUTO_COLORS[utils.random(0, AUTO_COLORS.length - 1)];
        sp.style.background = sc;
        sp.style.boxShadow = `0 0 10px 2px ${sc}`;
        running.push(
          animate(sp, {
            left: [{ from: `${50 + Math.sin(ang) * from * 100}%`, to: `${50 + Math.sin(ang) * to * 100}%` }],
            top: [{ from: `${50 - Math.cos(ang) * from * 100}%`, to: `${50 - Math.cos(ang) * to * 100}%` }],
            scale: [{ from: 1.4, to: 0.2 }],
            opacity: [{ from: 1, to: 0 }],
            duration: 700 + Math.random() * 400,
            ease: 'outCubic',
          }),
        );
      }
    };

    const frame = (now: number) => {
      if (!alive) return;
      const f = read(now);
      for (let i = 0; i < RAYS; i++) rays[i].style.transform = `scaleY(${Math.max(0.1, f.levels[i]).toFixed(3)})`;
      glowLevel = glowLevel * 0.8 + (0.22 + f.bass * 0.55) * 0.2;
      g.style.opacity = glowLevel.toFixed(3);
      if (f.beat) beat(f.beat);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      running.forEach((r) => r.pause());
    };
  }, [active]);

  const conic = `conic-gradient(${[...AUTO_COLORS, AUTO_COLORS[0]].join(', ')})`;
  return (
    <div ref={root} className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {/* Glow behind the wheel */}
      <div ref={glow} className="absolute -inset-[10%] rounded-full" style={{ background: conic, filter: 'blur(48px)', opacity: 0.22, willChange: 'transform, opacity' }} />
      {/* Beat rings */}
      {Array.from({ length: RINGS }, (_, i) => (
        <div key={i} data-ring className="absolute inset-[1%] rounded-full" style={{ border: '3px solid #fff', opacity: 0, willChange: 'transform, opacity' }} />
      ))}
      {/* Rays around the rim */}
      <div ref={spinner} className="absolute inset-0">
        {Array.from({ length: RAYS }, (_, i) => {
          const c = AUTO_COLORS[Math.floor((i * AUTO_COLORS.length) / RAYS) % AUTO_COLORS.length];
          return (
            <div key={i} className="absolute inset-0" style={{ transform: `rotate(${(i * 360) / RAYS}deg)` }}>
              <div
                data-ray
                className="absolute rounded-full"
                style={{
                  left: '50%',
                  bottom: '100.8%',
                  width: '1.15%',
                  marginLeft: '-0.575%',
                  height: '12%',
                  transformOrigin: '50% 100%',
                  transform: 'scaleY(.12)',
                  opacity: 0.55,
                  background: `linear-gradient(0deg, ${c}, ${c} 55%, #fff)`,
                  boxShadow: `0 0 8px ${c}`,
                  willChange: 'transform',
                }}
              />
            </div>
          );
        })}
      </div>
      {/* Sparks */}
      {Array.from({ length: SPARKS }, (_, i) => (
        <div key={i} data-spark className="absolute w-[2.2%] aspect-square -ml-[1.1%] -mt-[1.1%] rounded-full" style={{ opacity: 0, left: '50%', top: '50%' }} />
      ))}
    </div>
  );
};

export default Halo;
