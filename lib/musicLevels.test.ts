import { describe, expect, it } from 'vitest';
import { centreOut, createLevelReader } from './musicLevels';

describe('music levels (visualizers)', () => {
  it('without access to the song, a steady groove beats about twice a second', () => {
    const read = createLevelReader(24, centreOut(24));
    const start = performance.now();
    let beats = 0;
    let max = 0;
    for (let t = 0; t <= 4000; t += 16) {
      const f = read(start + t);
      if (f.beat) beats++;
      for (const v of f.levels) max = Math.max(max, v);
      expect(f.levels.every((v) => v >= 0 && v <= 1)).toBe(true);
    }
    expect(beats).toBeGreaterThanOrEqual(6);
    expect(beats).toBeLessThanOrEqual(9);
    expect(max).toBeGreaterThan(0.3);
  });

  it('centreOut puts the bass in the middle and treble at the ends', () => {
    const b = centreOut(5);
    expect(b(2)).toBe(0);
    expect(b(0)).toBe(1);
    expect(b(4)).toBe(1);
  });
});
