import { GestureState } from './gesture';

/**
 * The throw (plan: "Throw estimator" and "Flight and dartboard scoring"), tuned from
 * Stan's recordings of 22 Oct.
 *
 * Board space is in millimetres from the board centre, x right and y down, on the
 * 533 × 400 mm aim area (a regulation board's double ring has radius 170 mm).
 *
 * What a dart throw looks like from a camera in front of the player: the wrist hardly
 * moves; the fingertips swing forward and down to point at the camera, so the distance
 * from wrist to pinch point collapses on screen (by 50-75% in ~0.3 s in a real throw).
 * The plan's first model (hand growing as it comes forward) read this as the hand moving
 * away, so real throws came out with negative power.
 *
 * 1. While a dart is held, keep the last ~0.8 s of samples: raw and smoothed aim, and
 *    "reach" (wrist to pinch point), measured against the hand's size when it was picked up.
 * 2. Flick speed = how fast reach collapses, in hand-sizes per second (100 ms line fits).
 *    Above `onsetSpeed` the throw has started (the reticle turns orange).
 * 3. Power = the peak flick speed in the last 250 ms before the fingers open (or the hand
 *    vanishes: fast hands blur). Below `minPower`: a gentle let-go, the dart returns.
 * 4. Aim = where the hand was when fully drawn back (longest reach in the 0.8 s before
 *    release), because the pinch point drops as the fingers swing.
 * 5. Landing: inside the power band it lands where aimed; softer drops low, harder flies
 *    high; a clear sideways movement pushes it sideways; scatter grows with the wobble
 *    before the throw.
 */

/** Numbers clockwise from the top, as on a regulation board. */
export const BOARD_NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

export const AREA_W = 533.33;
export const AREA_H = 400;

export interface ThrowParams {
  /** Flick speed (hand-sizes per second) that counts as the start of a throw. */
  onsetSpeed: number;
  /** Below this power a let-go is gentle: no throw. */
  minPower: number;
  /** The sweet spot: lands where aimed. */
  bandLow: number;
  bandHigh: number;
  /** mm the dart drops (or rises) per unit of power outside the band. */
  dropPerPower: number;
  /** Sideways push: mm on the board per (board height per second) of sideways speed. */
  sideGain: number;
  /** Base scatter σ₀ in mm (plan presets: kids 8, visitor 12, challenge 20). */
  scatter: number;
  /** Extra scatter per mm of aim wobble before the throw. */
  jitterK: number;
}

/**
 * From Stan's recordings (22 Oct): quick throws peaked at 2.5-4.5, slow deliberate ones at
 * 0.6-1.3; slow let-gos at 0-0.6, one at 1.0. Replayed with these values, 11 of his 20
 * throws fly (all 11 hit the board) and the slow 3-4 s holds return; in his first file
 * 19 of 22 let-gos return (the 3 that fly were quick test flicks).
 */
export const DEFAULT_THROW: ThrowParams = {
  onsetSpeed: 1.0,
  minPower: 1.2,
  bandLow: 2.6,
  bandHigh: 3.8,
  dropPerPower: 60,
  sideGain: 60,
  scatter: 12,
  jitterK: 1,
};

export interface Pt {
  x: number;
  y: number;
}

interface Sample {
  t: number;
  x: number; // raw aim, mm
  y: number;
  ax: number; // smoothed aim, mm
  ay: number;
  reach: number; // wrist to pinch point, in hand-sizes at pick-up
}

export interface Motion {
  vx: number; // mm/s on the board
  vy: number; // mm/s (negative = up)
  /** Flick speed: hand-sizes per second the reach collapses (positive = flicking). */
  flick: number;
  power: number;
}

export interface ThrowShot extends Motion {
  kind: 'throw';
  t: number;
  /** Aim when the hand was fully drawn back (mm). */
  aim: Pt;
  /** Where the hand was at release (mm), for drawing the flight. */
  from: Pt;
  /** Aim wobble before the throw (mm, detrended). */
  jitter: number;
  /** True when the hand vanished mid-flick (fast hands blur). */
  viaLost: boolean;
}

export interface ThrowDrop {
  kind: 'drop';
  t: number;
  power: number;
  reason: 'gentle' | 'lost';
}

export type ThrowOutcome = ThrowShot | ThrowDrop;

export interface LiveThrow {
  /** Flick speed now. */
  flick: number;
  /** Peak flick speed so far in this throw (what the power would be). */
  power: number;
  /** Aim wobble over the last 300 ms (mm). */
  jitter: number;
  flicking: boolean;
}

export const toMm = (p: Pt): Pt => ({ x: (p.x - 0.5) * AREA_W, y: (p.y - 0.5) * AREA_H });
export const fromMm = (p: Pt): Pt => ({ x: p.x / AREA_W + 0.5, y: p.y / AREA_H + 0.5 });

/** Least-squares slope of v over t (t in ms; result per second). */
export function slope(ts: number[], vs: number[]): number {
  const n = ts.length;
  if (n < 2) return 0;
  const mt = ts.reduce((a, b) => a + b, 0) / n;
  const mv = vs.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (ts[i] - mt) * (vs[i] - mv);
    den += (ts[i] - mt) ** 2;
  }
  return den ? (num / den) * 1000 : 0;
}

/** Spread of a 2D path after removing its straight-line trend: wobble, not deliberate movement (mm, RMS). */
export function wobble(samples: { t: number; x: number; y: number }[]): number {
  const n = samples.length;
  if (n < 3) return 0;
  const ts = samples.map((s) => s.t);
  const mt = ts.reduce((a, b) => a + b, 0) / n;
  let sum = 0;
  for (const key of ['x', 'y'] as const) {
    const vs = samples.map((s) => s[key]);
    const mv = vs.reduce((a, b) => a + b, 0) / n;
    const k = slope(ts, vs) / 1000;
    for (let i = 0; i < n; i++) sum += (vs[i] - (mv + k * (ts[i] - mt))) ** 2;
  }
  return Math.sqrt(sum / n);
}

const WINDOW_MS = 100; // flick speed fit
const PEAK_MS = 250; // power = peak flick speed in this long before release
const SIDE_MS = 150; // sideways speed fit
const KEEP_MS = 800;
const SIZE_MS = 150; // hand size measured over the first part of the hold

/** Flick speed at the end of `samples` (last WINDOW_MS). */
function flickAt(samples: Sample[], end: number): number {
  const w = samples.filter((s) => s.t > end - WINDOW_MS - 1 && s.t <= end);
  return w.length >= 3 ? -slope(w.map((s) => s.t), w.map((s) => s.reach)) : 0;
}

export class ThrowEstimator {
  private buf: Sample[] = [];
  private size = 0; // hand size at pick-up (median of the first frames)
  private sizes: number[] = [];
  private grabT = 0;
  private fastFrames = 0;
  private peak = 0;

  constructor(public params: ThrowParams = DEFAULT_THROW) {}

  reset(): void {
    this.buf = [];
    this.size = 0;
    this.sizes = [];
    this.fastFrames = 0;
    this.peak = 0;
  }

  update(st: GestureState): { outcome?: ThrowOutcome; live: LiveThrow | null } {
    const p = this.params;
    const t = st.t;
    const released = st.events.some((e) => e.type === 'release');
    const lost = st.events.some((e) => e.type === 'lost');
    if (st.events.some((e) => e.type === 'grab')) {
      this.reset();
      this.grabT = t;
    }

    const holding = st.phase === 'aiming' || released;
    if (holding && st.rawAim && st.aim && st.reach && st.handSize) {
      // The hand's size is taken while it is still: early in the hold, before any flick.
      if (t - this.grabT <= SIZE_MS || !this.size) {
        this.sizes.push(st.handSize);
        const sorted = [...this.sizes].sort((a, b) => a - b);
        this.size = sorted[Math.floor(sorted.length / 2)];
      }
      const r = toMm(st.rawAim);
      const a = toMm(st.aim);
      this.buf.push({ t, x: r.x, y: r.y, ax: a.x, ay: a.y, reach: st.reach / this.size });
      while (this.buf.length && t - this.buf[0].t > KEEP_MS) this.buf.shift();
    }

    let live: LiveThrow | null = null;
    if (holding && this.buf.length >= 3) {
      const flick = flickAt(this.buf, t);
      this.fastFrames = flick > p.onsetSpeed ? this.fastFrames + 1 : 0;
      const recentPeak = this.peakFlick(t);
      live = { flick, power: recentPeak, jitter: wobble(this.buf.filter((s) => s.t > t - 300)), flicking: this.fastFrames >= 2 };
    }

    let outcome: ThrowOutcome | undefined;
    if (released) {
      outcome = this.finish(t, false);
    } else if (lost) {
      // The hand vanished while holding: a throw if it was flicking fast, else the dart returns.
      const lastT = this.buf.length ? this.buf[this.buf.length - 1].t : t;
      const power = this.peakFlick(lastT);
      outcome = power >= p.onsetSpeed ? this.finish(lastT, true) : { kind: 'drop', t, power, reason: 'lost' };
      if (outcome.kind === 'throw') outcome.t = t;
      this.reset();
    }
    return { outcome, live };
  }

  /** Peak flick speed over the last PEAK_MS before `end`. */
  private peakFlick(end: number): number {
    let best = 0;
    for (const s of this.buf) if (s.t > end - PEAK_MS - 1 && s.t <= end) best = Math.max(best, flickAt(this.buf, s.t));
    return best;
  }

  private finish(t: number, viaLost: boolean): ThrowOutcome {
    const p = this.params;
    const power = this.peakFlick(t);
    const last = this.buf[this.buf.length - 1];
    if (power < p.minPower || !last) {
      this.reset();
      return { kind: 'drop', t, power, reason: 'gentle' };
    }
    // Aim: where the hand was fully drawn back, before the fingers swung down.
    const cocked = this.buf.reduce((m, s) => (s.reach > m.reach ? s : m), this.buf[0]);
    const side = this.buf.filter((s) => s.t > t - SIDE_MS - 1 && s.t <= t);
    const ts = side.map((s) => s.t);
    const vx = slope(ts, side.map((s) => s.x));
    const vy = slope(ts, side.map((s) => s.y));
    const jitter = wobble(this.buf.filter((s) => s.t <= cocked.t && s.t > cocked.t - 300));
    const shot: ThrowShot = {
      kind: 'throw',
      t,
      vx,
      vy,
      flick: power,
      power,
      aim: { x: cocked.ax, y: cocked.ay },
      from: { x: last.x, y: last.y },
      jitter,
      viaLost,
    };
    this.reset();
    return shot;
  }
}

export type PowerVerdict = 'soft' | 'good' | 'hard';

export interface Landing {
  at: Pt;
  /** Where it would land with no scatter (for drawing the arc's aim). */
  centre: Pt;
  sigma: number;
  verdict: PowerVerdict;
}

/** Standard normal sample (Box–Muller). */
function gauss(rand: () => number): number {
  const u = Math.max(1e-9, rand());
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function powerVerdict(power: number, p: ThrowParams): PowerVerdict {
  return power < p.bandLow ? 'soft' : power > p.bandHigh ? 'hard' : 'good';
}

export function land(shot: ThrowShot, p: ThrowParams, rand: () => number = Math.random): Landing {
  const verdict = powerVerdict(shot.power, p);
  const dy = verdict === 'soft' ? (p.bandLow - shot.power) * p.dropPerPower : verdict === 'hard' ? -(shot.power - p.bandHigh) * p.dropPerPower : 0;
  // A little sideways speed is normal; only a clear sideways flick pushes the dart.
  const side = shot.vx / AREA_H;
  const dead = 0.4;
  const dx = Math.abs(side) > dead ? (side - Math.sign(side) * dead) * p.sideGain : 0;
  const centre = { x: shot.aim.x + dx, y: shot.aim.y + dy };
  const sigma = p.scatter + p.jitterK * shot.jitter;
  return { at: { x: centre.x + gauss(rand) * sigma, y: centre.y + gauss(rand) * sigma }, centre, sigma, verdict };
}

export interface Score {
  points: number;
  /** e.g. "T20", "D16", "7", "BULL", "25", "MISS". */
  label: string;
}

/** Regulation dartboard scoring from a point in mm from the centre (y down). */
export function scoreAt(p: Pt): Score {
  const r = Math.hypot(p.x, p.y);
  if (r <= 6.35) return { points: 50, label: 'BULL' };
  if (r <= 15.9) return { points: 25, label: '25' };
  if (r > 170) return { points: 0, label: 'MISS' };
  // Angle clockwise from straight up.
  const deg = ((Math.atan2(p.x, -p.y) * 180) / Math.PI + 360) % 360;
  const n = BOARD_NUMBERS[Math.floor(((deg + 9) % 360) / 18)];
  if (r >= 99 && r <= 107) return { points: 3 * n, label: `T${n}` };
  if (r >= 162) return { points: 2 * n, label: `D${n}` };
  return { points: n, label: String(n) };
}
