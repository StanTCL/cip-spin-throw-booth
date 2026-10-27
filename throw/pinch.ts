import { Point3 } from './types';

// Landmark indices from MediaPipe's 21-point hand model.
export const WRIST = 0;
export const THUMB_TIP = 4;
export const INDEX_TIP = 8;
export const MIDDLE_KNUCKLE = 9;
export const INDEX_KNUCKLE = 5;
export const PINKY_KNUCKLE = 17;

/**
 * Pinch ratio r = |thumb tip - index tip| / |wrist - middle knuckle| (plan, section 1).
 * Dividing by the hand's own size makes it work for small and large hands, near or far.
 * `aspect` = image width / height: landmark x and y are normalised separately, so x is
 * scaled up to make distances square.
 */
export function pinchRatio(lm: Point3[], aspect: number): number {
  const d = (a: Point3, b: Point3) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const size = d(lm[WRIST], lm[MIDDLE_KNUCKLE]);
  return size > 0 ? d(lm[THUMB_TIP], lm[INDEX_TIP]) / size : Infinity;
}

/**
 * Rolling rate from a running total (e.g. the video's presented-frame count), so frames
 * the camera delivered while tracking was busy are still counted.
 */
export class CountRate {
  private samples: { t: number; n: number }[] = [];
  constructor(private windowMs = 1000) {}

  sample(now: number, total: number): void {
    this.samples.push({ t: now, n: total });
    while (this.samples.length > 2 && now - this.samples[0].t > this.windowMs) this.samples.shift();
  }

  get perSecond(): number {
    if (this.samples.length < 2) return 0;
    const a = this.samples[0];
    const b = this.samples[this.samples.length - 1];
    return b.t > a.t ? ((b.n - a.n) * 1000) / (b.t - a.t) : 0;
  }
}

/** Rolling rate counter: call tick() once per event, read perSecond. */
export class RateCounter {
  private stamps: number[] = [];
  constructor(private windowMs = 1000) {}

  tick(now: number): void {
    this.stamps.push(now);
    while (this.stamps.length && now - this.stamps[0] > this.windowMs) this.stamps.shift();
  }

  get perSecond(): number {
    if (this.stamps.length < 2) return 0;
    const span = this.stamps[this.stamps.length - 1] - this.stamps[0];
    return span > 0 ? ((this.stamps.length - 1) * 1000) / span : 0;
  }
}
