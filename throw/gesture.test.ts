import { describe, expect, it } from 'vitest';
import { aimFromPoint, DEFAULT_GESTURE, GestureEngine, GestureEvent } from './gesture';
import { OneEuroFilter } from './oneEuro';
import { centredZone } from './playZone';
import { pinchRatio } from './pinch';
import { syntheticHand, syntheticSession } from './synthetic';
import { HandFrame } from './types';

const ASPECT = 4 / 3;
const whole = centredZone(1);
const frame = (t: number, open: number, cx = 0.5, cy = 0.5): HandFrame[] => [
  { t, landmarks: syntheticHand(cx, cy, 0.2, open), handedness: 'Right', score: 1 },
];
// An "open" value giving a chosen pinch ratio (ratio ≈ 0.8 × open).
const forRatio = (r: number) => r / 0.8;

function run(opens: (number | null)[], engine = new GestureEngine()) {
  const events: GestureEvent[] = [];
  const phases: string[] = [];
  opens.forEach((o, i) => {
    const t = i * 33;
    const s = engine.update(o === null ? [] : frame(t, o), t, ASPECT, whole);
    events.push(...s.events);
    phases.push(s.phase);
  });
  return { events, phases };
}

describe('synthetic hand', () => {
  it('gives the pinch ratio it was built for', () => {
    expect(pinchRatio(syntheticHand(0.5, 0.5, 0.2, 1), ASPECT)).toBeCloseTo(0.8, 2);
    expect(pinchRatio(syntheticHand(0.5, 0.5, 0.2, forRatio(0.3)), ASPECT)).toBeCloseTo(0.3, 2);
    expect(pinchRatio(syntheticHand(0.5, 0.5, 0.2, 0), ASPECT)).toBeCloseTo(0, 5);
  });
});

describe('pinch detection', () => {
  it('grabs after 3 closed frames in a row and releases on the first open frame', () => {
    const { events, phases } = run([1, 1, 0, 0, 0, 0.1, 1, 1]);
    expect(events.map((e) => e.type)).toEqual(['grab', 'release']);
    expect(phases).toEqual(['tracking', 'tracking', 'tracking', 'tracking', 'aiming', 'aiming', 'tracking', 'tracking']);
  });

  it('a pinch that flickers just under and over the threshold does not grab', () => {
    const flicker = [forRatio(0.2), forRatio(0.3), forRatio(0.2), forRatio(0.3), forRatio(0.2), forRatio(0.2), forRatio(0.3)];
    expect(run(flicker).events).toEqual([]);
  });

  it('once held, a half-open hand (between the two thresholds) keeps the dart', () => {
    const wobble = [0, 0, 0, forRatio(0.3), forRatio(0.38), forRatio(0.27), forRatio(0.35), forRatio(0.3)];
    const { events, phases } = run(wobble);
    expect(events.map((e) => e.type)).toEqual(['grab']);
    expect(phases.at(-1)).toBe('aiming');
  });

  it('reports how long the dart was held', () => {
    const { events } = run([0, 0, 0, 0, 0, 0, 1]);
    const release = events.find((e) => e.type === 'release');
    expect(release && 'heldMs' in release ? release.heldMs : -1).toBe(4 * 33);
  });

  it('losing the hand while holding reports "lost" after 3 empty frames, then idle', () => {
    const { events, phases } = run([0, 0, 0, null, null, null, null]);
    expect(events.map((e) => e.type)).toEqual(['grab', 'lost']);
    expect(phases.at(-1)).toBe('idle');
  });

  it('a one-frame dropout while holding is ignored', () => {
    const { events } = run([0, 0, 0, null, 0, 0]);
    expect(events.map((e) => e.type)).toEqual(['grab']);
  });

  it('thresholds can be tuned', () => {
    const engine = new GestureEngine({ ...DEFAULT_GESTURE, closeRatio: 0.35, closeFrames: 1 });
    expect(run([forRatio(0.3)], engine).events.map((e) => e.type)).toEqual(['grab']);
  });
});

describe('aim', () => {
  it('is mirrored: a hand on the left of the camera picture aims at the right of the board', () => {
    expect(aimFromPoint({ x: 0.5, y: 0.5 }, whole, 0.8)).toEqual({ x: 0.5, y: 0.5 });
    expect(aimFromPoint({ x: 0.15, y: 0.5 }, whole, 0.8).x).toBeCloseTo(0.9375, 5);
    expect(aimFromPoint({ x: 0.1, y: 0.5 }, whole, 0.8).x).toBeCloseTo(1, 5);
    expect(aimFromPoint({ x: 0.85, y: 0.2 }, whole, 0.8)).toMatchObject({ x: expect.closeTo(0.0625, 3), y: expect.closeTo(0.125, 3) });
  });

  it('covers the whole board from inside the play zone, and stops at the edges', () => {
    const zone = centredZone(0.5); // x 0.25-0.75
    expect(aimFromPoint({ x: 0.7, y: 0.5 }, zone, 0.8).x).toBeCloseTo(0, 5);
    expect(aimFromPoint({ x: 0.3, y: 0.5 }, zone, 0.8).x).toBeCloseTo(1, 5);
    expect(aimFromPoint({ x: 0.05, y: 0.99 }, zone, 0.8)).toEqual({ x: 1, y: 1 });
  });

  it('smoothing removes most jitter from a still hand', () => {
    const f = new OneEuroFilter(DEFAULT_GESTURE);
    let s = 7;
    const rand = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const raw: number[] = [];
    const out: number[] = [];
    for (let i = 0; i < 300; i++) {
      const v = 500 + (rand() - 0.5) * 20; // ±10 thousandths of jitter
      raw.push(v);
      out.push(f.filter(v, i * 33));
    }
    const sd = (all: number[]) => {
      const a = all.slice(60);
      const m = a.reduce((x, y) => x + y) / a.length;
      return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
    };
    expect(sd(out)).toBeLessThan(sd(raw) * 0.45); // ~0.32 with the defaults
  });

  it('smoothing still follows a quick move within a few frames', () => {
    const f = new OneEuroFilter(DEFAULT_GESTURE);
    for (let i = 0; i < 30; i++) f.filter(200, i * 33);
    let v = 200;
    let frames = 0;
    for (let i = 30; v < 200 + 0.9 * 500 && frames < 60; i++, frames++) v = f.filter(700, i * 33);
    expect(frames).toBeLessThanOrEqual(10); // within ~0.33 s
  });
});

describe('scripted session', () => {
  it('finds every pinch and release in a jittery 30 fps session', () => {
    const engine = new GestureEngine();
    const types: string[] = [];
    for (const f of syntheticSession(5, 3)) types.push(...engine.update(f.hands, f.t, ASPECT, centredZone(0.5)).events.map((e) => e.type));
    expect(types).toEqual(['grab', 'release', 'grab', 'release', 'grab', 'release', 'grab', 'release', 'grab', 'release']);
  });
});
