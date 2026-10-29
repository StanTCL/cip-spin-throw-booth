import React, { useEffect, useRef } from 'react';
import { animate, stagger } from 'animejs';
import { AUTO_COLORS } from '../../lib/segments';
import { centreOut, createLevelReader } from '../../lib/musicLevels';
import { reducedMotion, useMusicPlaying } from './common';

/**
 * Visualizer style "Bars": rounded bars in the wheel's colours that bounce with the music
 * (bass in the middle), with a warm pulse behind them on each beat. Resting, they settle low
 * and breathe from the middle out.
 */
const BARS = 29;

const Bars: React.FC<{ isLight?: boolean }> = ({ isLight = false }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const active = useMusicPlaying();

  useEffect(() => {
    const el = wrap.current;
    const pulse = ring.current;
    if (!el || !pulse) return;
    const bars = Array.from(el.querySelectorAll<HTMLElement>('[data-bar]'));
    const still = reducedMotion();
    const running: { pause: () => unknown }[] = [];
    let raf = 0;
    let alive = true;

    if (!active || still) {
      running.push(
        animate(bars, {
          scaleY: 0.12,
          duration: 700,
          ease: 'outElastic(1, .7)',
          delay: stagger(18, { from: 'center' }),
          onComplete: () => {
            if (!alive || still) return;
            running.push(
              animate(bars, {
                scaleY: [{ to: 0.24 }, { to: 0.12 }],
                opacity: [{ to: 1 }, { to: 0.6 }],
                duration: 1400,
                ease: 'inOutSine',
                loop: true,
                delay: stagger(70, { from: 'center' }),
              }),
            );
          },
        }),
      );
      return () => {
        alive = false;
        running.forEach((r) => r.pause());
      };
    }

    const read = createLevelReader(BARS, centreOut(BARS));
    bars.forEach((b) => (b.style.opacity = '1'));
    const frame = (now: number) => {
      if (!alive) return;
      const f = read(now);
      for (let i = 0; i < BARS; i++) bars[i].style.transform = `scaleY(${Math.max(0.08, f.levels[i]).toFixed(3)})`;
      if (f.beat) {
        running.push(animate(pulse, { scaleX: [{ from: 0.6, to: 1.25 }], opacity: [{ from: Math.min(0.9, 0.35 + f.beat), to: 0 }], duration: 520, ease: 'outExpo' }));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      running.forEach((r) => r.pause());
    };
  }, [active]);

  return (
    <div ref={wrap} className="relative w-full h-full flex items-end justify-between gap-[3px] px-1" aria-hidden="true">
      <div
        ref={ring}
        className="absolute left-[8%] right-[8%] bottom-0 h-2/3 rounded-[50%] pointer-events-none"
        style={{ opacity: 0, background: 'radial-gradient(closest-side, rgba(249,115,22,.55), rgba(236,72,153,.25) 60%, transparent)', filter: 'blur(8px)' }}
      />
      {Array.from({ length: BARS }, (_, i) => {
        const c = AUTO_COLORS[(i + 3) % AUTO_COLORS.length];
        return (
          <div
            key={i}
            data-bar
            className="relative flex-1 h-full rounded-full origin-bottom"
            style={{
              transform: 'scaleY(.12)',
              opacity: 0.6,
              background: `linear-gradient(180deg, ${isLight ? c : '#fff'} 0%, ${c} 22%, ${c} 100%)`,
              boxShadow: isLight ? 'none' : `0 0 10px ${c}66`,
              willChange: 'transform',
            }}
          />
        );
      })}
    </div>
  );
};

export default Bars;
