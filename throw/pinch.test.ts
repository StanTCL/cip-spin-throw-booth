import { describe, expect, it } from 'vitest';
import { CountRate, pinchRatio, RateCounter } from './pinch';
import { centredZone, toFullFrame } from './playZone';

describe('play zone', () => {
  it('is centred and keeps the camera shape', () => {
    expect(centredZone(0.5)).toEqual({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 });
    expect(centredZone(1)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });

  it('maps points found in the zone back onto the full picture', () => {
    const zone = centredZone(0.5);
    expect(toFullFrame({ x: 0, y: 0, z: 0 }, zone)).toEqual({ x: 0.25, y: 0.25, z: 0 });
    expect(toFullFrame({ x: 1, y: 1, z: 0 }, zone)).toEqual({ x: 0.75, y: 0.75, z: 0 });
    expect(toFullFrame({ x: 0.5, y: 0.5, z: 0.2 }, zone)).toEqual({ x: 0.5, y: 0.5, z: 0.1 });
  });

  it('leaves the pinch ratio unchanged by the crop', () => {
    const zone = centredZone(0.65);
    const lm = Array.from({ length: 21 }, (_, i) => ({ x: 0.3 + i * 0.01, y: 0.6 - i * 0.015, z: 0 }));
    const full = lm.map((p) => toFullFrame(p, zone));
    expect(pinchRatio(full, 4 / 3)).toBeCloseTo(pinchRatio(lm, 4 / 3));
  });
});
import { Point3 } from './types';

function hand(thumb: [number, number], index: [number, number]): Point3[] {
  const lm: Point3[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  lm[0] = { x: 0.5, y: 0.8, z: 0 }; // wrist
  lm[9] = { x: 0.5, y: 0.6, z: 0 }; // middle knuckle: hand size 0.2 tall
  lm[4] = { x: thumb[0], y: thumb[1], z: 0 };
  lm[8] = { x: index[0], y: index[1], z: 0 };
  return lm;
}

describe('pinchRatio', () => {
  it('is near 0 when the tips touch and about 1 when they are a hand-size apart', () => {
    expect(pinchRatio(hand([0.5, 0.5], [0.5, 0.5]), 1)).toBeCloseTo(0);
    expect(pinchRatio(hand([0.5, 0.4], [0.5, 0.6]), 1)).toBeCloseTo(1);
  });

  it('is the same for a hand twice as far from the camera', () => {
    const near = hand([0.45, 0.5], [0.55, 0.5]);
    const far = near.map((p) => ({ x: 0.5 + (p.x - 0.5) / 2, y: 0.5 + (p.y - 0.5) / 2, z: 0 }));
    expect(pinchRatio(far, 1)).toBeCloseTo(pinchRatio(near, 1));
  });

  it('corrects for the non-square camera image', () => {
    // 0.1 across a 4:3 image is 0.133 of the height.
    expect(pinchRatio(hand([0.45, 0.5], [0.55, 0.5]), 4 / 3)).toBeCloseTo((0.1 * 4) / 3 / 0.2);
  });
});

describe('CountRate', () => {
  it('counts camera frames delivered between slow tracking callbacks', () => {
    // Callbacks every 135 ms (slow tracking) while a 30 fps camera keeps delivering frames.
    const c = new CountRate(1000);
    for (let t = 0; t <= 1350; t += 135) c.sample(t, Math.floor((t * 30) / 1000));
    expect(c.perSecond).toBeGreaterThan(28);
    expect(c.perSecond).toBeLessThan(32);
  });
});

describe('RateCounter', () => {
  it('measures events per second over the window', () => {
    const c = new RateCounter(1000);
    for (let t = 0; t <= 1000; t += 1000 / 30) c.tick(t);
    expect(c.perSecond).toBeCloseTo(30, 0);
  });
});
