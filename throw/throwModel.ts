import { GestureState } from './gesture';

/**
 * The throw (plan: "Throw estimator" and "Flight and dartboard scoring").
 *
 * Board space is in millimetres from the board centre, x right and y down, on the
 * 533 × 400 mm aim area (a regulation board's double ring has radius 170 mm).
 *
 * 1. While a dart is held, keep the last ~0.6 s of raw (unsmoothed) hand samples.
 * 2. Flick onset: the first frames where the hand moves fast (sideways/up, or towards the
 *    camera). The aim is captured here, not at release: the flick itself moves the hand.
 * 3. At release, fit straight lines through the last 150 ms: vx, vy (mm/s on the board)
 *    and vz = (ds/dt) / s, where s is the palm size (grows as the hand comes forward).
 * 4. Power P = a·vz + b·max(0, −vy in board heights/s). Below the minimum: a gentle
 *    let-go, the dart returns. Otherwise it flies.
 * 5. Landing: inside the power band it lands where aimed; softer drops low, harder flies
 *    high; a sideways flick pushes it sideways; scatter grows with the wobble before the flick.
 */

/** Numbers clockwise from the top, as on a regulation board. */
export const BOARD_NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

export const AREA_W = 533.33;
export const AREA_H = 400;

export interface ThrowParams {
  /** Hand speed (board heights per second, or vz) that counts as the start of a flick. */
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
  /** Extra scatter per mm of aim wobble before the flick. */
  jitterK: number;
  powerA: number;
  powerB: number;
}

export const DEFAULT_THROW: ThrowParams = {
  onsetSpeed: 1.6,
  minPower: 3,
  bandLow: 4.5,
  bandHigh: 8,
  dropPerPower: 35,
  sideGain: 60,
  scatter: 12,
  jitterK: 1,
  powerA: 1,
  powerB: 0.5,
};

export interface Pt {
  x: number;
  y: number;
}

interface Sample {
  t: number;
  x: number; // raw aim, mm
  y: number;
  s: number; // palm size
  ax: number; // smoothed aim, mm
  ay: number;
}

export interface Motion {
  vx: number; // mm/s
  vy: number; // mm/s (negative = up)
  vz: number; // 1/s (positive = towards the camera)
  power: number;
}

export interface ThrowShot extends Motion {
  kind: 'throw';
  t: number;
  /** Aim at flick onset (mm). */
  aim: Pt;
  /** Where the hand was at release (mm), for drawing the flight. */
  from: Pt;
  /** Aim wobble before the flick (mm, detrended). */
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
  /** Hand speed now, board heights/s. */
  speed: number;
  vz: number;
  /** Power if the dart were let go now. */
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

export function motion(samples: Sample[], p: ThrowParams): Motion {
  const ts = samples.map((s) => s.t);
  const vx = slope(ts, samples.map((s) => s.x));
  const vy = slope(ts, samples.map((s) => s.y));
  const last = samples[samples.length - 1];
  const vz = last && last.s > 0 ? slope(ts, samples.map((s) => s.s)) / last.s : 0;
  const power = p.powerA * vz + p.powerB * Math.max(0, -vy / AREA_H);
  return { vx, vy, vz, power };
}

const FIT_MS = 150;
const LIVE_MS = 110;
const KEEP_MS = 700;

export class ThrowEstimator {
  private buf: Sample[] = [];
  private onset: { t: number; aim: Pt; jitter: number } | null = null;
  private fastFrames = 0;
  private slowSince = 0;

  constructor(public params: ThrowParams = DEFAULT_THROW) {}

  reset(): void {
    this.buf = [];
    this.onset = null;
    this.fastFrames = 0;
    this.slowSince = 0;
  }

  get hasOnset(): boolean {
    return this.onset !== null;
  }

  update(st: GestureState): { outcome?: ThrowOutcome; live: LiveThrow | null } {
    const p = this.params;
    const t = st.t;
    const released = st.events.find((e) => e.type === 'release');
    const lost = st.events.find((e) => e.type === 'lost');
    if (st.events.some((e) => e.type === 'grab')) this.reset();

    const holding = st.phase === 'aiming' || released;
    if (holding && st.rawAim && st.aim && st.palmSize) {
      const r = toMm(st.rawAim);
      const a = toMm(st.aim);
      this.buf.push({ t, x: r.x, y: r.y, s: st.palmSize, ax: a.x, ay: a.y });
      while (this.buf.length && t - this.buf[0].t > KEEP_MS) this.buf.shift();
    }

    const recent = (ms: number, end = t) => this.buf.filter((s) => s.t > end - ms - 1 && s.t <= end);
    let live: LiveThrow | null = null;
    if (holding && this.buf.length >= 3) {
      const m = motion(recent(LIVE_MS), p);
      const speed = Math.hypot(m.vx / AREA_H, m.vy / AREA_H);
      const flickVal = Math.max(speed, m.vz);
      if (!this.onset) {
        this.fastFrames = flickVal > p.onsetSpeed ? this.fastFrames + 1 : 0;
        if (this.fastFrames >= 2) {
          // Aim from just before the hand sped up; wobble from the 300 ms before that.
          const before = this.buf.filter((s) => s.t <= t - 2 * 34);
          const pre = before.length ? before[before.length - 1] : this.buf[0];
          this.onset = { t, aim: { x: pre.ax, y: pre.ay }, jitter: wobble(this.buf.filter((s) => s.t <= pre.t && s.t > pre.t - 300)) };
          this.slowSince = 0;
        }
      } else if (flickVal < p.onsetSpeed * 0.5) {
        // Slowed right down without letting go: a wind-up that was abandoned.
        if (!this.slowSince) this.slowSince = t;
        else if (t - this.slowSince > 300) {
          this.onset = null;
          this.fastFrames = 0;
        }
      } else {
        this.slowSince = 0;
      }
      live = { speed, vz: m.vz, power: m.power, jitter: this.onset?.jitter ?? wobble(recent(300)), flicking: !!this.onset };
    }

    let outcome: ThrowOutcome | undefined;
    if (released) {
      outcome = this.finish(t, recent(FIT_MS), false);
    } else if (lost) {
      // The hand vanished while holding: a throw if it was moving fast, else the dart returns.
      const lastT = this.buf.length ? this.buf[this.buf.length - 1].t : t;
      const fit = recent(FIT_MS, lastT);
      const m = fit.length >= 3 ? motion(fit, p) : null;
      const fast = m && Math.max(Math.hypot(m.vx, m.vy) / AREA_H, m.vz) > p.onsetSpeed;
      outcome = fast ? this.finish(t, fit, true) : { kind: 'drop', t, power: m?.power ?? 0, reason: 'lost' };
      this.reset();
    }
    return { outcome, live };
  }

  private finish(t: number, fit: Sample[], viaLost: boolean): ThrowOutcome {
    const p = this.params;
    const m = fit.length >= 3 ? motion(fit, p) : { vx: 0, vy: 0, vz: 0, power: 0 };
    const last = this.buf[this.buf.length - 1];
    const onset = this.onset;
    this.reset();
    if (m.power < p.minPower || !last) return { kind: 'drop', t, power: m.power, reason: 'gentle' };
    const aim = onset?.aim ?? { x: last.ax, y: last.ay };
    const jitter = onset?.jitter ?? 0;
    return { kind: 'throw', t, ...m, aim, from: { x: last.x, y: last.y }, jitter, viaLost };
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
