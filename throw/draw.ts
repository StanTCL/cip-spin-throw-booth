import { HAND_CONNECTIONS } from './handTracker';
import { Aim, GestureParams, GesturePhase } from './gesture';
import { INDEX_TIP, pinchRatio, THUMB_TIP } from './pinch';
import { Zone } from './playZone';
import { AREA_H, AREA_W, PowerVerdict, Pt } from './throwModel';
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

export interface Flight {
  from: Pt; // mm, where the hand let go
  to: Pt; // mm, landing point
  t0: number; // performance.now()
  dur: number;
  verdict: PowerVerdict;
}

export interface Stuck {
  at: Pt; // mm
  label: string;
  points: number;
  verdict: PowerVerdict;
  t: number; // when it landed (performance.now())
}

export interface BoardView {
  phase: GesturePhase;
  aim: Aim | null; // 0-1
  flicking: boolean;
  /** Scatter radius (mm) to show around the aim while a dart is held. */
  sigma: number;
  flights: Flight[];
  stuck: Stuck[];
  now: number;
  /** Draw darts flat on this canvas (only when the 3D darts can't run). */
  flatDarts: boolean;
}

const ease = (u: number) => 1 - (1 - u) * (1 - u);

/** A dart seen from behind (as it flies into the board): three flights around a barrel. */
function drawDartBack(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(spin);
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.18);
    ctx.lineTo(r * 0.35, -r * 0.55);
    ctx.lineTo(r * 0.12, -r * 1.05);
    ctx.lineTo(-r * 0.12, -r * 0.55);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, -r);
    g.addColorStop(0, '#dc2626');
    g.addColorStop(1, '#f59e0b');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#cbd5e1';
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.strokeStyle = '#334155';
  ctx.stroke();
  ctx.restore();
}

/** Board overlay: darts in flight, darts stuck in the board with their score, and the aim reticle. */
export function drawBoardOverlay(canvas: HTMLCanvasElement, v: BoardView): void {
  const ctx = fitCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);
  const px = (p: Pt) => ({ x: (p.x / AREA_W + 0.5) * w, y: (p.y / AREA_H + 0.5) * h });
  const mm = h / AREA_H; // pixels per mm

  // Stuck darts, oldest faint.
  v.stuck.forEach((d, i) => {
    const p = px(d.at);
    const age = v.stuck.length - 1 - i;
    if (v.flatDarts) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;
      drawDartBack(ctx, p.x, p.y, Math.max(12, 22 * mm), 0.4 + i, Math.max(0.35, 1 - age * 0.12));
      ctx.restore();
    }
    // The newest dart shows its score for a moment.
    const since = v.now - d.t;
    if (age === 0 && since < 1800) {
      const k = Math.min(1, since / 150);
      const fade = since > 1300 ? 1 - (since - 1300) / 500 : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.font = `900 italic ${Math.round(28 + 8 * k)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(2,6,23,0.85)';
      const text = d.points ? `${d.label}  ${d.points}%` : 'Missed';
      const ty = p.y - (v.flatDarts ? 26 : 52 * mm + 20);
      ctx.strokeText(text, p.x, ty);
      ctx.fillStyle = d.points ? '#fde047' : '#94a3b8';
      ctx.fillText(text, p.x, ty);
      if (d.verdict !== 'good') {
        ctx.font = '800 14px Inter, system-ui, sans-serif';
        const note = d.verdict === 'soft' ? 'Too soft: it dropped' : 'Too hard: it flew high';
        ctx.strokeText(note, p.x, ty + 20);
        ctx.fillStyle = '#fdba74';
        ctx.fillText(note, p.x, ty + 20);
      }
      ctx.restore();
    }
  });

  // Darts in flight (flat fallback only; normally the 3D darts draw these).
  for (const f of v.flatDarts ? v.flights : []) {
    const u = Math.min(1, Math.max(0, (v.now - f.t0) / f.dur));
    const start = px({ x: f.from.x * 0.6, y: AREA_H * 0.62 });
    const end = px(f.to);
    const lift = (f.verdict === 'hard' ? 190 : f.verdict === 'soft' ? 70 : 130) * mm;
    const ctrl = { x: (start.x + end.x) / 2, y: Math.min(start.y, end.y) - lift };
    const e = ease(u);
    const x = (1 - e) * (1 - e) * start.x + 2 * (1 - e) * e * ctrl.x + e * e * end.x;
    const y = (1 - e) * (1 - e) * start.y + 2 * (1 - e) * e * ctrl.y + e * e * end.y;
    // Trail
    ctx.save();
    ctx.strokeStyle = 'rgba(251,191,36,0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    for (let k = 0; k <= 12; k++) {
      const ee = (e * k) / 12;
      const tx = (1 - ee) * (1 - ee) * start.x + 2 * (1 - ee) * ee * ctrl.x + ee * ee * end.x;
      const ty = (1 - ee) * (1 - ee) * start.y + 2 * (1 - ee) * ee * ctrl.y + ee * ee * end.y;
      if (k === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.stroke();
    ctx.restore();
    drawDartBack(ctx, x, y, Math.max(12, 22 * mm) * (1 + 1.6 * (1 - e)), u * 6);
  }

  if (!v.aim || v.phase === 'idle') return;
  const x = v.aim.x * w;
  const y = v.aim.y * h;
  if (v.phase === 'aiming') {
    // Holding a dart: the circle shows how far this throw may scatter.
    const r = Math.max(10, v.sigma * 1.6 * mm);
    const colour = v.flicking ? '#f97316' : '#ffffff';
    ctx.save();
    ctx.shadowColor = v.flicking ? 'rgba(249,115,22,0.9)' : 'rgba(239,68,68,0.8)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = v.flicking ? 'rgba(249,115,22,0.18)' : 'rgba(239,68,68,0.14)';
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(x + dx * 5, y + dy * 5);
      ctx.lineTo(x + dx * (r + 8), y + dy * (r + 8));
    }
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = colour;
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
