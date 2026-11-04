import { describe, expect, it } from 'vitest';
import { GestureEngine } from './gesture';
import { centredZone } from './playZone';
import { syntheticHand } from './synthetic';
import { accuracyAt, DEFAULT_THROW, land, scoreAt, ThrowEstimator, ThrowOutcome, ThrowShot, turnResult, wobble } from './throwModel';
import { HandFrame } from './types';

const ASPECT = 4 / 3;
const zone = centredZone(0.5);

interface Step {
  n: number; // frames
  open: number;
  cx?: [number, number]; // from → to over the step
  cy?: [number, number];
  size?: [number, number];
  tilt?: [number, number];
  gone?: boolean;
}

/** Plays scripted hand movement at 30 fps through the gesture engine and the throw estimator. */
function play(steps: Step[], params = DEFAULT_THROW) {
  const engine = new GestureEngine();
  const est = new ThrowEstimator(params);
  const outcomes: ThrowOutcome[] = [];
  let t = 1000;
  let maxPower = 0;
  for (const s of steps) {
    for (let i = 0; i < s.n; i++, t += 33) {
      const k = s.n > 1 ? i / (s.n - 1) : 1;
      const lerp = (r: [number, number] | undefined, d: number) => (r ? r[0] + (r[1] - r[0]) * k : d);
      const hands: HandFrame[] = s.gone
        ? []
        : [{ t, landmarks: syntheticHand(lerp(s.cx, 0.5), lerp(s.cy, 0.55), lerp(s.size, 0.18), s.open, 4 / 3, lerp(s.tilt, 0)), handedness: 'Right', score: 1 }];
      const st = engine.update(hands, t, ASPECT, zone);
      const r = est.update(st);
      if (r.live) maxPower = Math.max(maxPower, r.live.power);
      if (r.outcome) outcomes.push(r.outcome);
    }
  }
  return { outcomes, maxPower };
}

const hold: Step[] = [
  { n: 8, open: 1 },
  { n: 20, open: 0.05 },
];
// A normal throw as the camera sees it (from Stan's recordings): the hand comes towards the
// camera, so it grows (the palm about doubles in ~0.3 s), and the pinch point rises.
const flick: Step = { n: 9, open: 0.05, cy: [0.55, 0.48], size: [0.18, 0.36] };
const after: Step = { n: 4, open: 1, cy: [0.48, 0.47], size: [0.36, 0.37] };
// A backwards flick: the fingers tip back towards the player, so the hand looks shorter.
const backwards: Step = { n: 8, open: 0.05, cy: [0.55, 0.62], tilt: [0, 0.7] };

describe('throw estimator', () => {
  it('a gentle let-go with a still hand does not throw (the dart returns)', () => {
    const { outcomes } = play([...hold, { n: 6, open: 1 }]);
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toMatchObject({ kind: 'drop', reason: 'gentle' });
  });

  it('a flick then opening throws, with power above the minimum', () => {
    const { outcomes } = play([...hold, flick, after]);
    expect(outcomes).toHaveLength(1);
    const shot = outcomes[0] as ThrowShot;
    expect(shot.kind).toBe('throw');
    expect(shot.power).toBeGreaterThan(DEFAULT_THROW.minPower);
    expect(shot.flick).toBe(shot.power);
  });

  it('a backwards flick does not throw', () => {
    const { outcomes } = play([...hold, backwards, { n: 4, open: 1, cy: [0.62, 0.6], tilt: [0.7, 0.2] }]);
    expect(outcomes).toEqual([expect.objectContaining({ kind: 'drop', reason: 'gentle' })]);
  });

  it('a wind-up (hand drawn back and tipped) does not drop the dart; the push then throws once', () => {
    // As in Stan's recording: the hand tips back (looks much shorter) while still pinched,
    // then comes forward and grows; only one outcome, a throw, and aimed where it was held.
    const windUp: Step = { n: 12, open: 0.05, cy: [0.55, 0.63], tilt: [0, 0.6] };
    const push: Step = { n: 8, open: 0.05, cy: [0.63, 0.5], tilt: [0.6, 0], size: [0.18, 0.32] };
    const { outcomes } = play([...hold, windUp, push, after]);
    expect(outcomes.map((o) => o.kind)).toEqual(['throw']);
    const plain = play([...hold, flick, after]).outcomes[0] as ThrowShot;
    expect(Math.hypot((outcomes[0] as ThrowShot).aim.x - plain.aim.x, (outcomes[0] as ThrowShot).aim.y - plain.aim.y)).toBeLessThan(10);
  });

  it('a harder throw gives more power', () => {
    const soft = play([...hold, { ...flick, n: 12 }, after]).outcomes[0];
    const hard = play([...hold, { ...flick, n: 6 }, after]).outcomes[0];
    expect(hard.power).toBeGreaterThan(soft.power * 1.4);
  });

  it('the aim is where the hand was held, within a few mm', () => {
    const shot = play([...hold, flick, after]).outcomes[0] as ThrowShot;
    const engine = new GestureEngine();
    let held = { x: 0, y: 0 };
    let t = 1000;
    for (const s of hold)
      for (let i = 0; i < s.n; i++, t += 33) {
        const st = engine.update([{ t, landmarks: syntheticHand(0.5, 0.55, 0.18, s.open), handedness: 'Right', score: 1 }], t, ASPECT, zone);
        if (st.aim) held = { x: (st.aim.x - 0.5) * 533.33, y: (st.aim.y - 0.5) * 400 };
      }
    expect(Math.hypot(shot.aim.x - held.x, shot.aim.y - held.y)).toBeLessThan(8);
  });

  it('aims where the hand was before the flick, not where the flick took it', () => {
    const { outcomes } = play([...hold, flick, after]);
    const shot = outcomes[0] as ThrowShot;
    // The hand moved ~180 mm up during the flick; the aim should stay near the held position.
    expect(Math.abs(shot.aim.y - shot.from.y)).toBeGreaterThan(80);
    // Held still at the centre of the picture → aimed near the board centre (pinch point sits up-left of the hand).
    expect(Math.abs(shot.aim.y)).toBeLessThan(140);
  });

  it('a hand that vanishes mid-flick still throws (fast hands blur)', () => {
    const { outcomes } = play([...hold, flick, { n: 4, open: 0.05, gone: true }]);
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toMatchObject({ kind: 'throw', viaLost: true });
  });

  it('a hand that vanishes while still cancels (the dart returns)', () => {
    const { outcomes } = play([...hold, { n: 4, open: 0.05, gone: true }]);
    expect(outcomes).toEqual([expect.objectContaining({ kind: 'drop', reason: 'lost' })]);
  });

  it('slow aiming moves stay below the flick speed', () => {
    const { outcomes, maxPower } = play([...hold, { n: 30, open: 0.05, cx: [0.5, 0.56], cy: [0.55, 0.5] }, { n: 6, open: 1 }]);
    expect(outcomes[0].kind).toBe('drop');
    expect(maxPower).toBeLessThan(DEFAULT_THROW.minPower);
  });
});

describe('wobble', () => {
  it('ignores steady deliberate movement and measures shake', () => {
    const line = Array.from({ length: 10 }, (_, i) => ({ t: i * 33, x: i * 5, y: -i * 3 }));
    expect(wobble(line)).toBeLessThan(1e-6);
    const shaky = line.map((p, i) => ({ ...p, x: p.x + (i % 2 ? 4 : -4) }));
    expect(wobble(shaky)).toBeGreaterThan(3);
  });
});

describe('landing', () => {
  const shot = (power: number, vx = 0, jitter = 0): ThrowShot => ({
    kind: 'throw', t: 0, aim: { x: 0, y: -103 }, from: { x: 0, y: 150 }, vx, vy: -500, flick: power, power, jitter, viaLost: false, advance: 1.5,
  });
  const noScatter = () => 0.5; // cos(π) path: u = 0.5, v = 0.5 → a fixed offset; use centre instead

  it('the middle of the power band lands exactly where aimed', () => {
    const l = land(shot(3.2), DEFAULT_THROW, noScatter);
    expect(l.verdict).toBe('good');
    expect(l.centre).toEqual({ x: 0, y: -103 });
  });

  it('throws inside the band still land a little apart (not all on one spot)', () => {
    expect(land(shot(2.8), DEFAULT_THROW).verdict).toBe('good');
    expect(land(shot(2.8), DEFAULT_THROW).centre.y).toBeGreaterThan(land(shot(3.6), DEFAULT_THROW).centre.y + 40);
  });

  it('a very hard throw flies high but levels off near the board edge', () => {
    const y = land(shot(12), DEFAULT_THROW).centre.y;
    expect(y).toBeLessThan(-103 - 150);
    expect(y).toBeGreaterThan(-103 - 210);
  });

  it('too soft drops low, too hard flies high', () => {
    expect(land(shot(2), DEFAULT_THROW).centre.y).toBeGreaterThan(-103);
    expect(land(shot(2), DEFAULT_THROW).verdict).toBe('soft');
    expect(land(shot(5), DEFAULT_THROW).centre.y).toBeLessThan(-103);
    expect(land(shot(5), DEFAULT_THROW).verdict).toBe('hard');
  });

  it('a clear sideways flick pushes the dart sideways; a little sideways speed does not', () => {
    expect(land(shot(3.2, 40), DEFAULT_THROW).centre.x).toBe(0);
    expect(land(shot(3.2, 600), DEFAULT_THROW).centre.x).toBeGreaterThan(20);
    expect(land(shot(3.2, -600), DEFAULT_THROW).centre.x).toBeLessThan(-20);
  });

  it('scatter grows with the wobble before the flick', () => {
    expect(land(shot(3.2, 0, 10), DEFAULT_THROW).sigma).toBeGreaterThan(land(shot(3.2, 0, 0), DEFAULT_THROW).sigma);
  });

  it('scatter averages out around the aim', () => {
    let seed = 3;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    let sx = 0;
    let sy = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) {
      const l = land(shot(3.2), DEFAULT_THROW, rand);
      sx += l.at.x;
      sy += l.at.y;
    }
    expect(sx / n).toBeCloseTo(0, -0.5);
    expect(sy / n).toBeCloseTo(-103, -0.5);
  });
});

describe('dartboard scoring', () => {
  it.each([
    [{ x: 0, y: 0 }, 'BULL', 50],
    [{ x: 0, y: -10 }, '25', 25],
    [{ x: 0, y: -50 }, '20', 20],
    [{ x: 0, y: -103 }, 'T20', 60],
    [{ x: 0, y: -166 }, 'D20', 40],
    [{ x: 0, y: 103 }, 'T3', 9],
    [{ x: 103, y: 0 }, 'T6', 18],
    [{ x: -103, y: 0 }, 'T11', 33],
    [{ x: 0, y: -180 }, 'MISS', 0],
  ])('%o scores %s', (p, label, points) => {
    expect(scoreAt(p)).toEqual({ label, points });
  });

  it('the segment next to 20, clockwise, is 1', () => {
    const a = (18 * Math.PI) / 180;
    expect(scoreAt({ x: 60 * Math.sin(a), y: -60 * Math.cos(a) }).label).toBe('1');
  });
});

describe('bullseye accuracy', () => {
  it('is 100% in the bull, falls to 0 at the edge, 0 off the board', () => {
    expect(accuracyAt({ x: 0, y: 0 })).toMatchObject({ accuracy: 100, word: 'Bullseye!' });
    expect(accuracyAt({ x: 0, y: -12 }).tier).toBe('excellent');
    expect(accuracyAt({ x: 0, y: -103 }).accuracy).toBe(41);
    expect(accuracyAt({ x: 0, y: -169 }).accuracy).toBe(1);
    expect(accuracyAt({ x: 0, y: -171 })).toMatchObject({ accuracy: 0, tier: 'miss' });
  });

  it('gives 0-3 stars from the average, and a star for any hit', () => {
    expect(turnResult([100, 81, 0])).toEqual({ accuracy: 60, stars: 2 });
    expect(turnResult([90, 80])).toEqual({ accuracy: 85, stars: 3 });
    expect(turnResult([10, 0, 0])).toEqual({ accuracy: 3, stars: 1 });
    expect(turnResult([0, 0])).toEqual({ accuracy: 0, stars: 0 });
  });
});

describe('throw estimator with missing frames', () => {
  /**
   * The booth laptop tracks about 24 of the camera's 30 frames, and a fast hand can blur out
   * of a frame. Replays the normal throw at 30 fps but skips frames during the flick.
   */
  function playSkipping(skip: (i: number) => boolean) {
    const engine = new GestureEngine();
    const est = new ThrowEstimator(DEFAULT_THROW);
    const outcomes: ThrowOutcome[] = [];
    let t = 1000;
    for (const s of [...hold, flick, after]) {
      for (let i = 0; i < s.n; i++, t += 33) {
        if (s === flick && skip(i)) continue; // this frame never reached the tracker
        const k = s.n > 1 ? i / (s.n - 1) : 1;
        const lerp = (r: [number, number] | undefined, d: number) => (r ? r[0] + (r[1] - r[0]) * k : d);
        const hands: HandFrame[] = [{ t, landmarks: syntheticHand(lerp(s.cx, 0.5), lerp(s.cy, 0.55), lerp(s.size, 0.18), s.open, 4 / 3, lerp(s.tilt, 0)), handedness: 'Right', score: 1 }];
        const r = est.update(engine.update(hands, t, ASPECT, zone));
        if (r.outcome) outcomes.push(r.outcome);
      }
    }
    return outcomes;
  }

  it('a blurry flick (only 1 frame in 3 tracked) still throws instead of returning the dart', () => {
    const outcomes = playSkipping((i) => i % 3 !== 0);
    expect(outcomes.map((o) => o.kind)).toEqual(['throw']);
    expect(outcomes[0].power).toBeGreaterThan(DEFAULT_THROW.minPower);
  });

  it('every other frame missing during the flick still throws, with similar power', () => {
    const full = playSkipping(() => false)[0] as ThrowShot;
    const outcomes = playSkipping((i) => i % 2 === 1);
    expect(outcomes.map((o) => o.kind)).toEqual(['throw']);
    expect(outcomes[0].power).toBeGreaterThan(full.power * 0.6);
  });

  it('with no frames missing, power is exactly as before', () => {
    const plain = play([...hold, flick, after]).outcomes[0];
    const viaSkip = playSkipping(() => false)[0];
    expect(viaSkip.power).toBe(plain.power);
  });
});
