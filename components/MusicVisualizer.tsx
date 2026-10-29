import React, { useEffect, useRef, useState } from 'react';
import { animate, stagger, utils } from 'animejs';
import { AUTO_COLORS } from '../lib/segments';
import { musicBus } from '../lib/musicBus';

/**
 * The wheel screen's music visualizer, in the style of the start screen's abstract animation:
 *  - a field of dots in the wheel's colours, one column per sound band (bass in the middle),
 *    that light up from the bottom with the music; the top dot of each column glows,
 *  - on each beat the columns jump in a wave that spreads out from the loudest one, and a
 *    colourful shape (ring, square, triangle, plus, dot) pops out and floats away spinning,
 *  - with no music, the dots breathe in a slow wave and now and then a shape drifts up.
 * Motion by anime.js; the per-frame levels are set directly (cheap: only columns that change).
 */

const COLS = 23; // odd, so one column sits in the middle
const ROWS = 6;
const OFF = 0.14;

type Kind = 'ring' | 'square' | 'triangle' | 'plus' | 'dot';
const KINDS: Kind[] = ['ring', 'square', 'triangle', 'plus', 'dot', 'ring'];
const POOL = 8; // shapes that can be in the air at once

const Shape: React.FC<{ kind: Kind }> = ({ kind }) => {
  if (kind === 'ring') return <div className="w-full h-full rounded-full" style={{ border: '3px solid var(--c)' }} />;
  if (kind === 'square') return <div className="w-full h-full rounded-[4px]" style={{ border: '3px solid var(--c)' }} />;
  if (kind === 'dot') return <div className="w-[70%] h-[70%] m-[15%] rounded-full" style={{ background: 'var(--c)' }} />;
  if (kind === 'triangle')
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <polygon points="50,8 94,90 6,90" fill="none" stroke="var(--c)" strokeWidth="11" strokeLinejoin="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full">
      <path d="M50 12 V88 M12 50 H88" stroke="var(--c)" strokeWidth="16" strokeLinecap="round" />
    </svg>
  );
};

const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const MusicVisualizer: React.FC<{ isLight?: boolean }> = ({ isLight = false }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(musicBus.isPlaying());
  useEffect(() => musicBus.subscribe(() => setActive(musicBus.isPlaying())), []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const cols = Array.from(el.querySelectorAll<HTMLElement>('[data-col]'));
    const dots = cols.map((c) => Array.from(c.querySelectorAll<HTMLElement>('[data-dot]')));
    const allDots = dots.flat();
    const shapes = Array.from(el.querySelectorAll<HTMLElement>('[data-shape]'));
    const still = reducedMotion();
    const running: { pause: () => unknown }[] = [];
    const timers: number[] = [];
    let alive = true;
    let raf = 0;
    let nextShape = 0;

    const colour = (i: number) => AUTO_COLORS[(i + 3) % AUTO_COLORS.length];

    // A shape pops out of a column and floats away, spinning.
    const pop = (col: number, strength = 1) => {
      const sh = shapes[nextShape++ % shapes.length];
      const c = cols[col];
      if (!sh || !c) return;
      const w = el.clientWidth;
      const x = c.offsetLeft + c.offsetWidth / 2 - sh.offsetWidth / 2;
      sh.style.setProperty('--c', AUTO_COLORS[utils.random(0, AUTO_COLORS.length - 1)]);
      sh.style.left = `${x}px`;
      const drift = utils.random(-40, 40);
      running.push(
        animate(sh, {
          x: [{ from: 0, to: Math.max(-x, Math.min(w - x - sh.offsetWidth, drift)) }],
          y: [{ from: 0, to: -utils.random(45, 85) * (0.7 + strength * 0.5) }],
          rotate: [{ from: utils.random(-40, 40), to: utils.random(-220, 220) }],
          scale: [
            { from: 0, to: 1.1 + strength * 0.3, duration: 260, ease: 'outBack(2)' },
            { to: 0.5, duration: 900, ease: 'inQuad' },
          ],
          opacity: [
            { from: 1, to: 1, duration: 600 },
            { to: 0, duration: 560 },
          ],
          duration: 1160,
          ease: 'outCubic',
        }),
      );
    };

    // The columns jump in a wave spreading out from one column.
    const wave = (from: number, height = 7) => {
      running.push(
        animate(cols, {
          y: [
            { to: -height, duration: 140, ease: 'outQuad' },
            { to: 0, duration: 520, ease: 'outElastic(1, .5)' },
          ],
          delay: stagger(28, { from }),
        }),
      );
    };

    const paint = (d: HTMLElement, on: boolean, top: boolean, c: string) => {
      d.style.opacity = on ? '1' : String(OFF);
      d.style.transform = on ? (top ? 'scale(1.25)' : 'scale(1)') : 'scale(.7)';
      d.style.boxShadow = top ? `0 0 10px 2px ${c}` : 'none';
    };

    if (!active || still) {
      // Resting: dots settle, then breathe in a slow wave; now and then a shape drifts up.
      dots.forEach((col, i) => col.forEach((d, r) => paint(d, r === 0, false, colour(i))));
      if (!still) {
        running.push(
          animate(allDots, {
            opacity: [{ to: 0.75 }, { to: OFF }],
            scale: [{ to: 1.1 }, { to: 0.7 }],
            duration: 1500,
            ease: 'inOutSine',
            loop: true,
            delay: stagger(60, { grid: [ROWS, COLS], from: 'center' }),
          }),
        );
        const drift = () => {
          if (!alive) return;
          pop(utils.random(0, COLS - 1), 0.3);
          timers.push(window.setTimeout(drift, utils.random(2200, 3800)));
        };
        timers.push(window.setTimeout(drift, 1200));
      }
      return () => {
        alive = false;
        timers.forEach((t) => window.clearTimeout(t));
        running.forEach((r) => r.pause());
      };
    }

    // Playing.
    const levels = new Float32Array(COLS);
    const shown = new Int8Array(COLS).fill(-1);
    let data: Uint8Array<ArrayBuffer> | null = null;
    let bassAvg = 0;
    let lastBass = 0;
    let lastBeat = 0;
    const t0 = performance.now();
    const half = (COLS - 1) / 2;
    const frame = (now: number) => {
      if (!alive) return;
      const an = musicBus.analyser();
      let bass = 0;
      if (an) {
        if (!data || data.length !== an.frequencyBinCount) data = new Uint8Array(an.frequencyBinCount);
        an.getByteFrequencyData(data);
        const usable = Math.floor(data.length * 0.6); // the top end is mostly empty
        for (let i = 0; i < COLS; i++) {
          const d = Math.abs(i - half) / half;
          const v = data[Math.min(usable - 1, Math.floor(Math.pow(d, 1.6) * usable))] / 255;
          levels[i] = levels[i] * 0.5 + Math.min(1, Math.pow(v, 1.3) * (1 + d * 0.9)) * 0.5;
        }
        // The kick drum: about 40–160 Hz.
        const hz = an.context.sampleRate / an.fftSize;
        const lo = Math.max(0, Math.floor(40 / hz));
        const hi = Math.max(lo, Math.ceil(160 / hz));
        let sum = 0;
        for (let k = lo; k <= hi; k++) sum += data[k];
        bass = sum / ((hi - lo + 1) * 255);
      } else {
        // No access to the sound (song from another website): a steady 120 bpm groove.
        const t = (now - t0) / 1000;
        const kick = Math.pow(1 - ((t * 2) % 1), 3);
        for (let i = 0; i < COLS; i++) {
          const d = Math.abs(i - half) / half;
          const w = 0.5 + 0.5 * Math.sin(t * 5.3 + i * 0.7) * Math.cos(t * 2.1 - i * 0.33);
          levels[i] = levels[i] * 0.6 + Math.min(1, 0.1 + kick * (1 - d) * 0.7 + w * 0.35 * (0.4 + d * 0.6)) * 0.4;
        }
        bass = kick;
      }
      for (let i = 0; i < COLS; i++) {
        const n = Math.max(1, Math.min(ROWS, Math.round(levels[i] * ROWS)));
        if (n === shown[i]) continue;
        shown[i] = n;
        const c = colour(i);
        dots[i].forEach((d, r) => paint(d, r < n, r === n - 1 && n > 1, c));
      }
      // Beat: the low end jumps well above its recent average.
      // (Sound levels are on a squeezed, decibel-like scale, so compare by difference.)
      const rising = bass > lastBass;
      lastBass = bass;
      bassAvg = bassAvg * 0.9 + bass * 0.1;
      if (rising && bass > 0.3 && bass - bassAvg > 0.08 && now - lastBeat > 280) {
        lastBeat = now;
        let loud = 0;
        for (let i = 1; i < COLS; i++) if (levels[i] > levels[loud]) loud = i;
        wave(loud, 4 + (bass - bassAvg) * 14);
        pop(loud, Math.min(1, (bass - bassAvg) * 2.5));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach((t) => window.clearTimeout(t));
      running.forEach((r) => r.pause());
    };
  }, [active]);

  return (
    <div ref={wrap} className="relative w-full h-full" aria-hidden="true">
      <div className="absolute inset-0 flex items-end justify-between">
        {Array.from({ length: COLS }, (_, i) => {
          const c = AUTO_COLORS[(i + 3) % AUTO_COLORS.length];
          return (
            <div key={i} data-col className="h-full flex flex-col-reverse justify-start items-center gap-[12%]" style={{ width: `${100 / COLS}%`, willChange: 'transform' }}>
              {Array.from({ length: ROWS }, (_, r) => (
                <div
                  key={r}
                  data-dot
                  className="rounded-full flex-shrink-0"
                  style={{
                    width: '62%',
                    aspectRatio: '1',
                    background: c,
                    opacity: r === 0 ? 1 : OFF,
                    transform: r === 0 ? 'scale(1)' : 'scale(.7)',
                    outline: isLight ? '1px solid rgba(15,23,42,.08)' : undefined,
                  }}
                />
              ))}
            </div>
          );
        })}
      </div>
      {/* Shapes that pop out on the beat */}
      {Array.from({ length: POOL }, (_, i) => (
        <div key={i} data-shape className="absolute bottom-[40%] w-4 h-4 md:w-5 md:h-5 pointer-events-none" style={{ opacity: 0, willChange: 'transform, opacity' }}>
          <Shape kind={KINDS[i % KINDS.length]} />
        </div>
      ))}
    </div>
  );
};

export default MusicVisualizer;
