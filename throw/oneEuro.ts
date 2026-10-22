/**
 * One Euro filter (Casiez, Roussel & Vogel, CHI 2012): smooths jitter when the hand
 * is still, but follows quickly when it moves, by raising the cut-off frequency with speed.
 *
 *   minCutoff  smoothing when still (Hz): lower = steadier, more lag
 *   beta       how fast the smoothing relaxes with speed: higher = less lag when moving
 *   dCutoff    smoothing of the speed estimate itself (Hz)
 */
export interface OneEuroParams {
  minCutoff: number;
  beta: number;
  dCutoff: number;
}

function alpha(cutoff: number, dt: number): number {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export class OneEuroFilter {
  private x: number | null = null;
  private dx = 0;
  private t = 0;

  constructor(public params: OneEuroParams) {}

  /** Filter a value sampled at time `tMs` (milliseconds). */
  filter(value: number, tMs: number): number {
    if (this.x === null) {
      this.x = value;
      this.t = tMs;
      return value;
    }
    const dt = Math.max(1e-3, (tMs - this.t) / 1000);
    this.t = tMs;
    const { minCutoff, beta, dCutoff } = this.params;
    const rawDx = (value - this.x) / dt;
    this.dx = this.dx + alpha(dCutoff, dt) * (rawDx - this.dx);
    const cutoff = minCutoff + beta * Math.abs(this.dx);
    this.x = this.x + alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }

  reset(): void {
    this.x = null;
    this.dx = 0;
  }
}
