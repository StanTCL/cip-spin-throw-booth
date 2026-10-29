import { musicBus } from './musicBus';

/**
 * Reads the music for a visualizer, once per animation frame: how loud each of `n` bands is
 * (0–1, smoothed) and whether a beat (the kick drum) just hit. Shared by every visualizer
 * style so they all react the same way.
 *
 * `bandOf(i)` says which part of the sound band i shows: 0 = bass … 1 = treble.
 * When the browser can't read the song (it comes from another website), it plays a steady
 * 120 bpm groove instead, so the visualizer still moves.
 */
export interface LevelFrame {
  levels: Float32Array;
  /** 0 = no beat this frame; otherwise how hard it hit (about 0.1–1). */
  beat: number;
  /** Kick-drum loudness right now, 0–1. */
  bass: number;
}

export function createLevelReader(n: number, bandOf: (i: number) => number) {
  const levels = new Float32Array(n);
  const band = Array.from({ length: n }, (_, i) => Math.max(0, Math.min(1, bandOf(i))));
  let data: Uint8Array<ArrayBuffer> | null = null;
  let bassAvg = 0;
  let lastBass = 0;
  let lastBeat = 0;
  const t0 = performance.now();
  const out: LevelFrame = { levels, beat: 0, bass: 0 };

  return (now: number): LevelFrame => {
    const an = musicBus.analyser();
    let bass = 0;
    if (an) {
      if (!data || data.length !== an.frequencyBinCount) data = new Uint8Array(an.frequencyBinCount);
      an.getByteFrequencyData(data);
      const usable = Math.floor(data.length * 0.6); // the top end is mostly empty
      for (let i = 0; i < n; i++) {
        const d = band[i];
        const v = data[Math.min(usable - 1, Math.floor(Math.pow(d, 1.6) * usable))] / 255;
        // High notes are quieter: lift them.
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
      const t = (now - t0) / 1000;
      const kick = Math.pow(1 - ((t * 2) % 1), 3);
      for (let i = 0; i < n; i++) {
        const d = band[i];
        const w = 0.5 + 0.5 * Math.sin(t * 5.3 + i * 0.7) * Math.cos(t * 2.1 - i * 0.33);
        levels[i] = levels[i] * 0.6 + Math.min(1, 0.1 + kick * (1 - d) * 0.7 + w * 0.35 * (0.4 + d * 0.6)) * 0.4;
      }
      bass = kick;
    }
    // Beat: the kick is clearly above its recent average and still rising. (Levels are on a
    // squeezed, decibel-like scale, so compare by difference, not by ratio.)
    const rising = bass > lastBass;
    lastBass = bass;
    bassAvg = bassAvg * 0.9 + bass * 0.1;
    out.beat = 0;
    if (rising && bass > 0.3 && bass - bassAvg > 0.08 && now - lastBeat > 280) {
      lastBeat = now;
      out.beat = Math.min(1, (bass - bassAvg) * 3);
    }
    out.bass = bass;
    return out;
  };
}

/** Bands for a row: bass in the middle, treble at both ends. */
export const centreOut = (n: number) => (i: number) => Math.abs(i - (n - 1) / 2) / ((n - 1) / 2);
