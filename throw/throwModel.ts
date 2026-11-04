import { GestureState } from './gesture';

/**
 * The throw (plan: "Throw estimator" and "Flight and dartboard scoring"), tuned from
 * Stan's recordings of 22 Oct.
 *
 * Board space is in millimetres from the board centre, x right and y down, on the
 * 533 × 400 mm aim area (a regulation board's double ring has radius 170 mm).
 *
 * A normal throw towards the screen brings the hand towards the camera: it grows on
 * camera (the palm about doubles in a hard throw), the pinch point rises and the
 * fingertips move towards the camera. A backwards flick does the opposite (the hand
 * shrinks), and so does not throw. (A version on 22 Oct measured the fingertips
 * collapsing towards the wrist instead; that turned out to be the backwards flick.)
 *
 * 1. While a dart is held, keep the last ~0.8 s of samples: raw and smoothed aim, and
 *    ln(palm size) (the palm measure is the one least changed by the hand tilting).
 * 2. Approach speed = slope of ln(palm size) over 100 ms: how fast the hand comes forward
 *    (1.0 = growing at 100% a second). Above `onsetSpeed` the throw has started.
 * 3. Power = the peak approach speed in the last 300 ms before the fingers open (or the
 *    hand vanishes: fast hands blur). Below `minPower`: a gentle let-go, the dart returns.
 * 4. Aim = where the hand was held still before the throw started (players draw the hand
 *    back and down before pushing forward, so neither the wind-up nor the push moves it).
 * 5. Landing: the middle of the power band lands where aimed; every bit softer drops a
 *    little lower and harder flies higher (so no two throws land quite alike); a sideways
 *    movement pushes it sideways; scatter grows with the wobble before the throw.
 */

/** Numbers clockwise from the top, as on a regulation board. */
export const BOARD_NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

export const AREA_W = 533.33;
export const AREA_H = 400;

export interface ThrowParams {
  /** Approach speed (hand growth per second on camera) that counts as the start of a throw. */
  onsetSpeed: number;
  /** Below this power a let-go is gentle: no throw. */
  minPower: number;
  /** The sweet spot: lands where aimed. */
  bandLow: number;
  bandHigh: number;
  /** mm the dart drops (or rises) per unit of power away from the middle of the band. */
  dropPerPower: number;
  /** Sideways push: mm on the board per (board height per second) of sideways speed. */
  sideGain: number;
  /** Base scatter σ₀ in mm (plan presets: kids 8, visitor 12, challenge 20). */
  scatter: number;
  /** Extra scatter per mm of aim wobble before the throw. */
  jitterK: number;
}

/**
 * From Stan's recording of normal vs backwards throws (22 Oct): normal throws peaked at
 * 2.4-3.6 (soft ones 1.3-1.6); his slow let-gos in the first recording at 0-1.7;
 * backwards flicks at 0 (the hand shrinks). Weakest throw lowered to 1.5 at Stan's request
 * (weak throws should register and drop low).
 */
export const DEFAULT_THROW: ThrowParams = {
  onsetSpeed: 1.2,
  minPower: 1.5,
  bandLow: 2.6,
  bandHigh: 3.8,
  dropPerPower: 70,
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
  lp: number; // ln(palm size)
}

export interface Motion {
  vx: number; // mm/s on the board
  vy: number; // mm/s (negative = up)
  /** Approach speed at its peak: how fast the hand came towards the camera. */
  flick: number;
  power: number;
}

export interface ThrowShot extends Motion {
  kind: 'throw';
  t: number;
  /** Aim when the hand was drawn back, before the push (mm). */
  aim: Pt;
  /** Where the hand was at release (mm), for drawing the flight. */
  from: Pt;
  /** Aim wobble before the throw (mm, detrended). */
  jitter: number;
  /** True when the hand vanished mid-flick (fast hands blur). */
  viaLost: boolean;
  /** How much closer the hand came than where it was held to aim (palm size ratio; 1 = same). */
  advance: number;
}

export interface ThrowDrop {
  kind: 'drop';
  t: number;
  power: number;
  reason: 'gentle' | 'lost';
}

export type ThrowOutcome = ThrowShot | ThrowDrop;

export interface LiveThrow {
  /** Approach speed now. */
  flick: number;
  /** Peak approach speed in the last 300 ms (what the power would be). */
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

const WINDOW_MS = 100; // approach speed fit
const PEAK_MS = 300; // power = peak approach speed in this long before release
const SIDE_MS = 150; // sideways speed fit
const KEEP_MS = 1500;
/** Below these the hand counts as held still (aim is taken from the last still moment). */
const STILL_SPEED = 0.35; // board heights per second
const STILL_GROW = 0.6; // palm growth per second

/** Longest stretch the fit may widen to when frames are missing (blur, or the laptop falling behind). */
const MAX_WINDOW_MS = 200;

/**
 * Approach speed at `end` (fit over the previous WINDOW_MS). If fewer than 3 frames landed in
 * that window, the fit uses the last 3 frames instead, as long as they span no more than
 * MAX_WINDOW_MS. With no frames missing this never triggers, so normal throws are unchanged.
 */
function approachAt(samples: Sample[], end: number): number {
  let w = samples.filter((s) => s.t > end - WINDOW_MS - 1 && s.t <= end);
  if (w.length < 3) {
    const last3 = samples.filter((s) => s.t <= end).slice(-3);
    if (last3.length === 3 && end - last3[0].t <= MAX_WINDOW_MS) w = last3;
  }
  return w.length >= 3 ? slope(w.map((s) => s.t), w.map((s) => s.lp)) : 0;
}

export class ThrowEstimator {
  private buf: Sample[] = [];
  private fastFrames = 0;

  constructor(public params: ThrowParams = DEFAULT_THROW) {}

  reset(): void {
    this.buf = [];
    this.fastFrames = 0;
  }

  update(st: GestureState): { outcome?: ThrowOutcome; live: LiveThrow | null } {
    const p = this.params;
    const t = st.t;
    const released = st.events.some((e) => e.type === 'release');
    const lost = st.events.some((e) => e.type === 'lost');
    if (st.events.some((e) => e.type === 'grab')) this.reset();

    const holding = st.phase === 'aiming' || released;
    if (holding && st.rawAim && st.aim && st.palmSize) {
      const r = toMm(st.rawAim);
      const a = toMm(st.aim);
      this.buf.push({ t, x: r.x, y: r.y, ax: a.x, ay: a.y, lp: Math.log(st.palmSize) });
      while (this.buf.length && t - this.buf[0].t > KEEP_MS) this.buf.shift();
    }

    let live: LiveThrow | null = null;
    if (holding && this.buf.length >= 3) {
      const flick = approachAt(this.buf, t);
      this.fastFrames = flick > p.onsetSpeed ? this.fastFrames + 1 : 0;
      live = { flick, power: this.peak(t).power, jitter: wobble(this.buf.filter((s) => s.t > t - 300)), flicking: this.fastFrames >= 2 };
    }

    let outcome: ThrowOutcome | undefined;
    if (released) {
      outcome = this.finish(t, t, false);
    } else if (lost) {
      // The hand vanished while holding: a throw if it was coming forward fast, else the dart returns.
      const lastT = this.buf.length ? this.buf[this.buf.length - 1].t : t;
      const { power } = this.peak(lastT);
      outcome = power >= p.onsetSpeed ? this.finish(lastT, t, true) : { kind: 'drop', t, power, reason: 'lost' };
      this.reset();
    }
    return { outcome, live };
  }

  /** Peak approach speed over the last PEAK_MS before `end`, and when it happened. */
  private peak(end: number): { power: number; t: number } {
    let best = { power: 0, t: end };
    for (const s of this.buf) {
      if (s.t <= end - PEAK_MS - 1 || s.t > end) continue;
      const v = approachAt(this.buf, s.t);
      if (v > best.power) best = { power: v, t: s.t };
    }
    return best;
  }

  private finish(end: number, t: number, viaLost: boolean): ThrowOutcome {
    const p = this.params;
    const { power, t: peakT } = this.peak(end);
    const last = this.buf[this.buf.length - 1];
    if (power < p.minPower || !last) {
      this.reset();
      return { kind: 'drop', t, power, reason: 'gentle' };
    }
    // Aim: the last moment the hand was held still before the throw (wind-up and push excluded).
    const before = this.buf.filter((s) => s.t <= peakT);
    let cocked = before[0] ?? last;
    for (let i = before.length - 1; i >= 0; i--) {
      const w = before.filter((s) => s.t > before[i].t - WINDOW_MS - 1 && s.t <= before[i].t);
      if (w.length < 3) continue;
      const ts = w.map((s) => s.t);
      const speed = Math.hypot(slope(ts, w.map((s) => s.x)), slope(ts, w.map((s) => s.y))) / AREA_H;
      const grow = Math.abs(slope(ts, w.map((s) => s.lp)));
      if (speed < STILL_SPEED && grow < STILL_GROW) {
        cocked = before[i];
        break;
      }
    }
    const side = this.buf.filter((s) => s.t > end - SIDE_MS - 1 && s.t <= end);
    const ts = side.map((s) => s.t);
    const vx = slope(ts, side.map((s) => s.x));
    const vy = slope(ts, side.map((s) => s.y));
    const jitter = wobble(this.buf.filter((s) => s.t <= cocked.t && s.t > cocked.t - 300));
    const nearest = Math.max(...this.buf.filter((s) => s.t > end - PEAK_MS - 1 && s.t <= end).map((s) => s.lp));
    const advance = Math.exp(nearest - cocked.lp);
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
      advance,
    };
    this.reset();
    return shot;
  }
}

export type PowerVerdict = 'soft' | 'good' | 'hard';

/** Largest drop/rise from power (mm): about the board's radius. */
const MAX_OFFSET = 200;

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
  // Continuous: only the middle of the band lands exactly where aimed. Far off the band the
  // drop/rise levels off (tanh) at about the board's edge, so a very hard throw flies high
  // rather than off the screen, and a very weak one drops low.
  const raw = ((p.bandLow + p.bandHigh) / 2 - shot.power) * p.dropPerPower;
  const dy = MAX_OFFSET * Math.tanh(raw / MAX_OFFSET);
  // A tiny sideways drift is ignored; beyond that, sideways movement pushes the dart.
  const side = shot.vx / AREA_H;
  const dead = 0.15;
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

/**
 * Bullseye accuracy (what players see, chosen by Stan on 22 Oct: "26 points" means little to
 * people who don't play darts). Aim for the centre: 100% in the bull, falling evenly to 0% at
 * the board's edge; off the board is 0%.
 */
export interface DartResult {
  accuracy: number; // 0-100
  /** Plain words for the hit. */
  word: string;
  tier: 'bull' | 'excellent' | 'close' | 'good' | 'board' | 'miss';
}

const BULL_R = 6.35;
const EDGE_R = 170;

export function accuracyAt(p: Pt): DartResult {
  const r = Math.hypot(p.x, p.y);
  if (r <= BULL_R) return { accuracy: 100, word: 'Bullseye!', tier: 'bull' };
  if (r > EDGE_R) return { accuracy: 0, word: 'Missed the board', tier: 'miss' };
  const accuracy = Math.max(1, Math.round(100 * (1 - (r - BULL_R) / (EDGE_R - BULL_R))));
  if (accuracy >= 85) return { accuracy, word: 'Excellent', tier: 'excellent' };
  if (accuracy >= 65) return { accuracy, word: 'Close', tier: 'close' };
  if (accuracy >= 35) return { accuracy, word: 'Good', tier: 'good' };
  return { accuracy, word: 'On the board', tier: 'board' };
}

/** The turn's result: average accuracy and 0-3 stars (any hit earns at least one). */
export function turnResult(accuracies: number[]): { accuracy: number; stars: number } {
  if (!accuracies.length) return { accuracy: 0, stars: 0 };
  const accuracy = Math.round(accuracies.reduce((a, b) => a + b, 0) / accuracies.length);
  const stars = accuracy >= 75 ? 3 : accuracy >= 45 ? 2 : accuracies.some((a) => a > 0) ? 1 : 0;
  return { accuracy, stars };
}
