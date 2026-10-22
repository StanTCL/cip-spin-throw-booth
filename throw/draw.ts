import { HAND_CONNECTIONS } from './handTracker';
import { Aim, GestureParams, GesturePhase } from './gesture';
import { INDEX_TIP, pinchRatio, THUMB_TIP } from './pinch';
import { Zone } from './playZone';
import { HandFrame } from './types';

/** Drawing helpers for the throw screen (plain canvas, called every frame). */

export function pinchColour(r: number, p: Pick<GestureParams, 'closeRatio' | 'openRatio'>): string {
  if (r < p.closeRatio) return '#ef4444'; // pinched
  if (r < p.openRatio) return '#f59e0b'; // in between
  return '#10b981'; // open
}

/** Make a canvas match its on-screen size (sharp on high-DPI screens). Returns the 2D context in CSS pixels. */
export function fitCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** Camera preview overlay: play zone and the hand skeleton (drawn unmirrored; the canvas is flipped by CSS). */
export function drawPreview(canvas: HTMLCanvasElement, hands: HandFrame[], zone: Zone, aspect: number, params: GestureParams): void {
  const ctx = fitCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);

  if (zone.w < 1) {
    const zx = zone.x * w;
    const zy = zone.y * h;
    const zw = zone.w * w;
    const zh = zone.h * h;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.fillRect(0, 0, w, zy);
    ctx.fillRect(0, zy + zh, w, h - zy - zh);
    ctx.fillRect(0, zy, zx, zh);
    ctx.fillRect(zx + zw, zy, w - zx - zw, zh);
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.strokeRect(zx, zy, zw, zh);
    ctx.setLineDash([]);
  }

  for (const hand of hands) {
    const p = hand.landmarks;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    for (const { start, end } of HAND_CONNECTIONS) {
      ctx.moveTo(p[start].x * w, p[start].y * h);
      ctx.lineTo(p[end].x * w, p[end].y * h);
    }
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    for (const pt of p) {
      ctx.beginPath();
      ctx.arc(pt.x * w, pt.y * h, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const colour = pinchColour(pinchRatio(p, aspect), params);
    ctx.lineWidth = 4;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.moveTo(p[THUMB_TIP].x * w, p[THUMB_TIP].y * h);
    ctx.lineTo(p[INDEX_TIP].x * w, p[INDEX_TIP].y * h);
    ctx.stroke();
  }
}

export interface Marker {
  aim: Aim;
  n: number;
}

/** Board overlay: where each release landed, and the cursor. */
export function drawBoardOverlay(canvas: HTMLCanvasElement, phase: GesturePhase, aim: Aim | null, markers: Marker[]): void {
  const ctx = fitCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);

  markers.forEach((m, i) => {
    const age = markers.length - 1 - i;
    const x = m.aim.x * w;
    const y = m.aim.y * h;
    ctx.globalAlpha = Math.max(0.3, 1 - age * 0.08);
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(m.n), x, y + 0.5);
  });
  ctx.globalAlpha = 1;

  if (!aim || phase === 'idle') return;
  const x = aim.x * w;
  const y = aim.y * h;
  if (phase === 'aiming') {
    // Holding a dart: a solid, glowing target mark.
    ctx.save();
    ctx.shadowColor = 'rgba(239,68,68,0.9)';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239,68,68,0.35)';
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(x + dx * 8, y + dy * 8);
      ctx.lineTo(x + dx * 24, y + dy * 24);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else {
    // Open hand: a light ring that follows the pinch point.
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export interface HistoryPoint {
  ratio: number | null;
  phase: GesturePhase;
  event?: 'grab' | 'release' | 'lost';
}

/** Tuning graph: the pinch ratio over the last few seconds against the two thresholds. */
export function drawRatioGraph(canvas: HTMLCanvasElement, history: HistoryPoint[], params: GestureParams, capacity: number): void {
  const ctx = fitCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const max = 1;
  const y = (r: number) => h - (Math.min(max, Math.max(0, r)) / max) * h;
  const x = (i: number) => (i / (capacity - 1)) * w;
  const start = capacity - history.length;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(0, 0, w, h);

  // Shade frames where a dart was held.
  ctx.fillStyle = 'rgba(239,68,68,0.15)';
  history.forEach((p, i) => {
    if (p.phase === 'aiming') ctx.fillRect(x(start + i) - w / capacity / 2, 0, w / capacity + 0.5, h);
  });

  // Thresholds.
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.5;
  for (const [r, c] of [
    [params.closeRatio, '#ef4444'],
    [params.openRatio, '#10b981'],
  ] as const) {
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, y(r));
    ctx.lineTo(w, y(r));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // The ratio itself.
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#f8fafc';
  ctx.beginPath();
  let pen = false;
  history.forEach((p, i) => {
    if (p.ratio === null) {
      pen = false;
      return;
    }
    if (pen) ctx.lineTo(x(start + i), y(p.ratio));
    else ctx.moveTo(x(start + i), y(p.ratio));
    pen = true;
  });
  ctx.stroke();

  // Grab / release ticks.
  history.forEach((p, i) => {
    if (!p.event) return;
    ctx.fillStyle = p.event === 'grab' ? '#ef4444' : p.event === 'release' ? '#10b981' : '#f59e0b';
    ctx.fillRect(x(start + i) - 1.5, 0, 3, 10);
  });
}
