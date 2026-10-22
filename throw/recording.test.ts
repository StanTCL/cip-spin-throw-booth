import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_GESTURE, GestureEngine } from './gesture';
import { normalizeParams } from './lab';
import { centredZone } from './playZone';
import { handDataFileName, HandRecorder, KEEP_PINCHES, MAX_FRAMES, parseHandData, replayTimeline } from './recording';
import { syntheticSession } from './synthetic';

const ASPECT = 4 / 3;
const zone = centredZone(0.5);
const info = { camera: { width: 640, height: 480 }, engine: { delegate: 'GPU' }, params: DEFAULT_GESTURE };

let clock = 0;
function record(rec: HandRecorder, releases: number, seed = 1) {
  const engine = new GestureEngine();
  const live: string[] = [];
  const offset = clock;
  for (const f of syntheticSession(releases, seed)) {
    const t = f.t + offset;
    const st = engine.update(f.hands, t, ASPECT, zone);
    live.push(...st.events.map((e) => e.type));
    rec.frame(t, f.hands, st, { zone, aspect: ASPECT });
    clock = t + 2000;
  }
  return live;
}

describe('hand recorder', () => {
  let rec: HandRecorder;
  beforeEach(() => (rec = new HandRecorder()));

  it('keeps nothing while no hand has been seen', () => {
    const engine = new GestureEngine();
    for (let i = 0; i < 50; i++) rec.frame(i * 33, [], engine.update([], i * 33, ASPECT, zone), { zone, aspect: ASPECT });
    expect(rec.export(info).segments).toEqual([]);
    expect(rec.summary.pinches).toBe(0);
  });

  it('records a session as one segment, with the events the game decided', () => {
    record(rec, 3);
    const file = rec.export(info);
    expect(file.segments).toHaveLength(1);
    const seg = file.segments[0];
    expect(seg.events.map((e) => e.type)).toEqual(['grab', 'release', 'grab', 'release', 'grab', 'release']);
    expect(seg.frames[0].hands[0].lm).toHaveLength(63);
    expect(seg.frames.at(-1)!.hands.length).toBe(1); // empty tail trimmed
    expect(rec.summary.pinches).toBe(3);
  });

  it('round-trips through a saved file and replays to the same result', () => {
    const live = record(rec, 4, 9);
    const file = parseHandData(JSON.stringify(rec.export(info)));
    const engine = new GestureEngine(file.params);
    const replayed: string[] = [];
    for (const f of replayTimeline(file)) replayed.push(...engine.update(f.hands, f.t, f.aspect, f.zone).events.map((e) => e.type));
    expect(replayed).toEqual(live);
  });

  it('keeps only about the last 20 pinches', () => {
    for (let i = 0; i < 8; i++) record(rec, 4, i + 1); // 8 separate segments, 32 pinches
    const file = rec.export(info);
    const pinches = file.segments.reduce((n, s) => n + s.events.filter((e) => e.type === 'grab').length, 0);
    expect(pinches).toBeLessThanOrEqual(KEEP_PINCHES);
    expect(pinches).toBeGreaterThanOrEqual(KEEP_PINCHES - 4);
  });

  it('caps the number of frames, even in one very long segment', () => {
    record(rec, 60);
    expect(rec.export(info).segments.reduce((n, s) => n + s.frames.length, 0)).toBeLessThanOrEqual(MAX_FRAMES);
  });

  it('marks the latest segment', () => {
    record(rec, 1);
    expect(rec.mark(99999)).toBe(true);
    expect(rec.export(info).segments[0].marks).toHaveLength(1);
    expect(rec.summary.marks).toBe(1);
  });

  it('a saved file of 20 pinches stays small', () => {
    record(rec, 20);
    expect(JSON.stringify(rec.export(info)).length).toBeLessThan(3_000_000);
  });
});

describe('hand-data files', () => {
  it('rejects files that are not hand data, in plain words', () => {
    expect(() => parseHandData('hello')).toThrow(/not JSON/);
    expect(() => parseHandData('{"questions":[]}')).toThrow(/not a hand-data file/);
    expect(() => parseHandData('{"format":"cip-hand-data","version":1,"segments":[]}')).toThrow(/no hand data/);
  });

  it('names files by date and time', () => {
    expect(handDataFileName(new Date(2026, 9, 22, 9, 5))).toBe('cip-hand-data-20261022-0905.json');
  });
});

describe('gesture settings', () => {
  it('fills gaps with defaults and keeps values in range', () => {
    expect(normalizeParams(null)).toEqual(DEFAULT_GESTURE);
    expect(normalizeParams({ closeRatio: 9, closeFrames: 2.6 })).toMatchObject({ closeRatio: 0.45, closeFrames: 3 });
  });

  it('keeps the open threshold above the close one', () => {
    const p = normalizeParams({ closeRatio: 0.4, openRatio: 0.3 });
    expect(p.openRatio).toBeGreaterThanOrEqual(p.closeRatio + 0.05 - 1e-9);
  });
});

describe('marks', () => {
  it('a mark pressed after the hand left goes to the last pinch, not a later blip', () => {
    const rec = new HandRecorder();
    const engine = new GestureEngine();
    const zone = centredZone(0.5);
    const frames = syntheticSession(2, 4);
    for (const f of frames) rec.frame(f.t, f.hands, engine.update(f.hands, f.t, 4 / 3, zone), { zone, aspect: 4 / 3 });
    // 2 s later a hand flickers into view for 3 frames, with no pinch.
    const t0 = frames.at(-1)!.t + 2000;
    const blip = syntheticSession(1, 4).find((f) => f.hands.length)!.hands;
    for (let i = 0; i < 3; i++) rec.frame(t0 + i * 33, blip, engine.update(blip, t0 + i * 33, 4 / 3, zone), { zone, aspect: 4 / 3 });
    rec.mark(t0 + 200);
    const segs = rec.export({ camera: { width: 640, height: 480 }, engine: {}, params: DEFAULT_GESTURE }).segments;
    expect(segs).toHaveLength(2);
    expect(segs[0].marks).toHaveLength(1);
    expect(segs[1].marks).toHaveLength(0);
  });
});
