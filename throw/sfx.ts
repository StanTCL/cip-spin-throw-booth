/**
 * Dart sound effects, made in code with the Web Audio API like the wheel's own sounds
 * (no audio files, so they work offline and need no licences).
 *
 *   pickup   a small "tick" when a dart is picked up
 *   whoosh   swept air noise while the dart flies
 *   thud     the dart hitting the board (a duller knock when it misses)
 *   score    a chime that grows the closer the dart is to the bullseye
 *   returned a soft falling blip when a gentle let-go returns the dart
 *   turnEnd  a short fanfare when the last dart has landed
 *
 * Switched on and off from the staff menu ("Dart sounds").
 */

let ctx: AudioContext | null = null;
let enabled = true;
let noise: AudioBuffer | null = null;

export function setSoundsEnabled(on: boolean): void {
  enabled = on;
}

function ac(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  const len = c.sampleRate; // 1 s of white noise, reused
  noise = c.createBuffer(1, len, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

/** A pitched tone with a quick attack and exponential fade. */
function tone(c: AudioContext, freq: number, start: number, dur: number, vol: number, type: OscillatorType = 'sine', endFreq?: number): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(c.destination);
  o.start(start);
  o.stop(start + dur + 0.02);
}

/** Filtered noise burst. */
function hiss(c: AudioContext, start: number, dur: number, vol: number, filter: BiquadFilterType, freq: number, endFreq?: number, q = 1): void {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, start);
  if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.01, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(start, Math.random() * 0.5);
  src.stop(start + dur + 0.02);
}

export const sfx = {
  pickup(): void {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    hiss(c, t, 0.03, 0.12, 'bandpass', 2400, undefined, 2);
    tone(c, 1300, t, 0.05, 0.05, 'triangle', 900);
  },

  /** Air rushing past, rising in pitch as the dart nears the board. */
  whoosh(durMs: number): void {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    const d = durMs / 1000;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(2600, t + d);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + d * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t, Math.random() * 0.4);
    src.stop(t + d + 0.02);
  },

  /** The dart sticking in: a woody knock and a sharp click. A miss is a duller knock. */
  thud(miss: boolean): void {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    if (miss) {
      tone(c, 110, t, 0.18, 0.3, 'sine', 45);
      hiss(c, t, 0.06, 0.12, 'lowpass', 900);
      return;
    }
    tone(c, 170, t, 0.12, 0.45, 'sine', 70);
    hiss(c, t, 0.02, 0.35, 'highpass', 3000);
    hiss(c, t + 0.005, 0.08, 0.12, 'bandpass', 900, 400, 3);
  },

  /** A chime that grows with how close the dart is to the bullseye. */
  score(tier: 'bull' | 'excellent' | 'close' | 'good' | 'board' | 'miss'): void {
    const c = ac();
    if (!c) return;
    const t = c.currentTime + 0.05;
    const notes = (freqs: number[], step: number, last: number, vol = 0.1, type: OscillatorType = 'triangle') =>
      freqs.forEach((f, i) => tone(c, f, t + i * step, i === freqs.length - 1 ? last : step * 1.6, vol, type));
    if (tier === 'miss') {
      tone(c, 150, t, 0.4, 0.07, 'sawtooth', 75);
    } else if (tier === 'bull') {
      notes([523.25, 659.25, 783.99, 1046.5], 0.09, 0.6, 0.12);
      tone(c, 1568, t + 0.36, 0.5, 0.04, 'sine');
    } else if (tier === 'excellent') {
      notes([659.25, 783.99, 1046.5], 0.08, 0.45);
    } else if (tier === 'close') {
      notes([523.25, 659.25, 783.99], 0.07, 0.4);
    } else if (tier === 'good') {
      notes([523.25, 783.99], 0.08, 0.35);
    } else {
      tone(c, 659.25, t, 0.16, 0.06, 'triangle');
    }
  },

  returned(): void {
    const c = ac();
    if (!c) return;
    tone(c, 620, c.currentTime, 0.18, 0.07, 'sine', 300);
  },

  turnEnd(): void {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => tone(c, f, t + i * 0.12, 0.2, 0.1, 'triangle'));
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(c, f, t + 0.38, 0.9, 0.06, 'triangle'));
  },

  /** Building anticipation before a card flips: a rising shimmer, longer for rarer cards. */
  riser(ms: number): void {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    const d = ms / 1000;
    hiss(c, t, d, 0.08, 'bandpass', 400, 4000, 2);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(880, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + d * 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.05);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + d + 0.1);
  },

  /** The card turning face-up: a chime, growing with the edition. */
  reveal(edition: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'): void {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    const chord = (freqs: number[], at: number, dur: number, vol: number) => freqs.forEach((f) => tone(c, f, t + at, dur, vol, 'triangle'));
    if (edition === 'common' || edition === 'uncommon') {
      chord([523.25, 659.25, 783.99], 0, 0.7, 0.06);
      if (edition === 'uncommon') tone(c, 1046.5, t + 0.12, 0.5, 0.05, 'triangle');
      return;
    }
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(c, f, t + i * 0.08, 0.3, 0.08, 'triangle'));
    chord([523.25, 659.25, 783.99, 1046.5], 0.34, 1.2, 0.05);
    if (edition === 'epic' || edition === 'legendary') {
      [1318.5, 1568, 2093].forEach((f, i) => tone(c, f, t + 0.4 + i * 0.07, 0.6, 0.03, 'sine'));
      hiss(c, t + 0.3, 1.2, 0.05, 'highpass', 6000);
    }
    if (edition === 'legendary') chord([392, 523.25, 659.25, 783.99, 1046.5], 0.9, 1.6, 0.05);
  },
};
