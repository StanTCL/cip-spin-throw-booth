import { HandFrame, Point3 } from './types';
import { INDEX_KNUCKLE, INDEX_TIP, MIDDLE_KNUCKLE, pinchRatio, PINKY_KNUCKLE, THUMB_TIP, WRIST } from './pinch';
import { Zone } from './playZone';
import { OneEuroFilter } from './oneEuro';

/**
 * Gesture engine (plan: "Gesture engine" module, sections 1-2).
 *
 * Each camera frame → pinch ratio → pinch state with hysteresis → smoothed aim.
 *   idle      no hand in the play zone
 *   tracking  hand seen, not pinched (cursor follows the pinch point)
 *   aiming    pinched: the dart is held
 * Events: grab (pinch closed), release (pinch opened), lost (hand vanished while held).
 * The throw itself (speed of the flick) is worked out on top of this in throwModel.ts.
 */

export type GesturePhase = 'idle' | 'tracking' | 'aiming';

export interface GestureParams {
  /** Pinch counts as closed below this ratio… */
  closeRatio: number;
  /** …and as open again above this one (the gap stops flicker). */
  openRatio: number;
  /** Frames in a row below closeRatio before a grab (stops accidental grabs). */
  closeFrames: number;
  /** Frames in a row above openRatio before a release (1 = as fast as possible). */
  openFrames: number;
  /** Frames without a hand before it counts as gone. */
  lostFrames: number;
  /** One Euro smoothing of the aim (coordinates in thousandths of the board). */
  minCutoff: number;
  beta: number;
  dCutoff: number;
  /** Share of the play zone mapped onto the board (smaller = less arm movement needed). */
  aimSpan: number;
}

export const DEFAULT_GESTURE: GestureParams = {
  closeRatio: 0.25,
  openRatio: 0.4,
  closeFrames: 3,
  openFrames: 1,
  lostFrames: 3,
  minCutoff: 1.0,
  beta: 0.01,
  dCutoff: 1.0,
  aimSpan: 0.8,
};

export interface Aim {
  x: number; // 0-1 across the board, left to right as the player sees it
  y: number; // 0-1 down the board
}

export type GestureEvent =
  | { type: 'grab'; t: number; aim: Aim }
  | { type: 'release'; t: number; aim: Aim; heldMs: number }
  | { type: 'lost'; t: number; aim: Aim | null; heldMs: number };

export interface GestureState {
  phase: GesturePhase;
  t: number;
  ratio: number | null;
  /** Smoothed aim on the board. */
  aim: Aim | null;
  /** Unsmoothed aim (kept for the throw maths in Phase 3). */
  rawAim: Aim | null;
  /** Wrist to middle knuckle, in image-height units (grows as the hand comes closer). */
  handSize: number | null;
  /** Largest palm measure (less affected by the hand tilting). */
  palmSize: number | null;
  /** Wrist to pinch point (image-height units). Shrinks fast when the fingers flick towards the camera. */
  reach: number | null;
  /** Midpoint of thumb and index tips in full-picture camera coordinates (for drawing). */
  pinchPoint: Point3 | null;
  events: GestureEvent[];
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Map a camera-picture point to the board: the aim area is the centre of the play zone, mirrored. */
export function aimFromPoint(p: { x: number; y: number }, zone: Zone, aimSpan: number): Aim {
  const span = Math.min(1, Math.max(0.1, aimSpan));
  const rx = zone.x + (zone.w * (1 - span)) / 2;
  const ry = zone.y + (zone.h * (1 - span)) / 2;
  const u = clamp01((p.x - rx) / (zone.w * span));
  const v = clamp01((p.y - ry) / (zone.h * span));
  return { x: 1 - u, y: v }; // mirrored, so moving your hand right moves the aim right
}

export class GestureEngine {
  private phase: GesturePhase = 'idle';
  private closeCount = 0;
  private openCount = 0;
  private missing = 0;
  private grabT = 0;
  private lastAim: Aim | null = null;
  /** Palm size when the dart was picked up, and the last few before it. */
  private holdSize = 0;
  private recentPalm: number[] = [];
  private fx: OneEuroFilter;
  private fy: OneEuroFilter;

  constructor(private params: GestureParams = DEFAULT_GESTURE) {
    this.fx = new OneEuroFilter(params);
    this.fy = new OneEuroFilter(params);
  }

  setParams(params: GestureParams): void {
    this.params = params;
    this.fx.params = params;
    this.fy.params = params;
  }

  reset(): void {
    this.phase = 'idle';
    this.closeCount = 0;
    this.openCount = 0;
    this.missing = 0;
    this.lastAim = null;
    this.holdSize = 0;
    this.recentPalm = [];
    this.fx.reset();
    this.fy.reset();
  }

  update(hands: HandFrame[], t: number, aspect: number, zone: Zone): GestureState {
    const p = this.params;
    const events: GestureEvent[] = [];
    const hand = hands[0];

    if (!hand) {
      this.missing++;
      if (this.missing >= p.lostFrames && this.phase !== 'idle') {
        if (this.phase === 'aiming') events.push({ type: 'lost', t, aim: this.lastAim, heldMs: t - this.grabT });
        this.reset();
      }
      return { phase: this.phase, t, ratio: null, aim: this.phase === 'idle' ? null : this.lastAim, rawAim: null, handSize: null, palmSize: null, reach: null, pinchPoint: null, events };
    }

    this.missing = 0;
    const lm = hand.landmarks;
    const dist = (a: Point3, b: Point3) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
    const handSize = dist(lm[WRIST], lm[MIDDLE_KNUCKLE]);
    const palmSize = Math.max(handSize, dist(lm[INDEX_KNUCKLE], lm[PINKY_KNUCKLE]) * 1.25, dist(lm[WRIST], lm[INDEX_KNUCKLE]), dist(lm[WRIST], lm[PINKY_KNUCKLE]));
    const gap = dist(lm[THUMB_TIP], lm[INDEX_TIP]);
    // Before a grab: gap ÷ hand size (pinchRatio). While holding: gap ÷ the larger of the palm now
    // and 70% of the palm at pick-up. Drawing the hand back for a throw tips it, so it looks much
    // shorter on camera while the fingers stay pinched; dividing by that shrinking size made the
    // pinch look open and dropped the dart mid wind-up (Stan's recording, 22 Oct).
    const ratio = this.phase === 'aiming' && this.holdSize ? gap / Math.max(palmSize, 0.7 * this.holdSize) : pinchRatio(lm, aspect);
    const pinchPoint = {
      x: (lm[THUMB_TIP].x + lm[INDEX_TIP].x) / 2,
      y: (lm[THUMB_TIP].y + lm[INDEX_TIP].y) / 2,
      z: (lm[THUMB_TIP].z + lm[INDEX_TIP].z) / 2,
    };
    const reach = dist(pinchPoint, lm[WRIST]);
    const rawAim = aimFromPoint(pinchPoint, zone, p.aimSpan);
    const aim = { x: this.fx.filter(rawAim.x * 1000, t) / 1000, y: this.fy.filter(rawAim.y * 1000, t) / 1000 };
    this.lastAim = aim;

    if (this.phase !== 'aiming') {
      this.phase = 'tracking';
      this.recentPalm.push(palmSize);
      if (this.recentPalm.length > 4) this.recentPalm.shift();
      this.closeCount = ratio < p.closeRatio ? this.closeCount + 1 : 0;
      if (this.closeCount >= p.closeFrames) {
        this.phase = 'aiming';
        this.holdSize = Math.max(...this.recentPalm);
        this.grabT = t;
        this.openCount = 0;
        events.push({ type: 'grab', t, aim });
      }
    } else {
      this.openCount = ratio > p.openRatio ? this.openCount + 1 : 0;
      if (this.openCount >= p.openFrames) {
        events.push({ type: 'release', t, aim, heldMs: t - this.grabT });
        this.phase = 'tracking';
        this.closeCount = 0;
        this.holdSize = 0;
        this.recentPalm = [];
      }
    }

    return { phase: this.phase, t, ratio, aim, rawAim, handSize, palmSize, reach, pinchPoint, events };
  }
}
