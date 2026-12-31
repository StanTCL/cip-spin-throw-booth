import { ROLES, Role, TRACKS, Track, TrackId } from '../roles';
import { MORE_CAREERS } from './careers';
import { CareerCounts, dayName, Growth } from './growth';

/**
 * The growing tree on the TV: a raintree of light. CIP is the root; five diploma limbs (glowing
 * light tubes, woven together as the trunk) arch out to the diplomas; each diploma's careers
 * spread across the canopy. Every booth card and phone unlock adds a leaf to its career, so the
 * tree fills up over the event and never resets. Legendary cards get a prism firefly; every 50
 * leaves a career grows a flower that ripens into a fruit, which falls and sprouts. New careers
 * keep shooting off the top ("∞ possibilities").
 *
 * When a player collects a card, the camera follows the light from CIP up the trunk and limb to
 * their career, their leaf pops on and "… just became a …" shows. The time-lapse regrows the tree
 * and replays the event days leaf by leaf.
 *
 * Drawn on a 1920 × 1080 stage (scaled to fit by the page) on canvases at twice that size, so it
 * stays sharp when the camera zooms in. Plain DOM and canvas: React only places the stage.
 */

type Pt = [number, number];
interface Path {
  pts: Pt[];
  cum: number[];
  L: number;
}
/** A label pinned to a spot on the tree; it follows the camera but stays upright and readable. */
interface Pin {
  el: HTMLDivElement;
  wx: number;
  wy: number;
}
interface Leaf {
  legend: boolean;
  /** When it popped on (virtual clock), for the pop animation. */
  t: number;
  on: boolean;
  tone: number;
  size: number;
  tw: number;
  ph: number;
  /** YYYY-MM-DD, or '' for a leaf from before (no glow). */
  day: string;
  kind: 'card' | 'phone';
}
interface Job {
  role: Role;
  x: number;
  y: number;
  pin: Pin;
  badge: HTMLElement;
  side: number;
  half: number;
  path: Path;
  leaves: Leaf[];
  n: number;
  fruitSeen: number;
  ripe: { t0: number } | null;
  crown: number;
  pk: number;
}
interface TreeNode {
  t: Track;
  i: number;
  dip: Pin;
  trunk: Path;
  jobs: Job[];
  limbU: Pt;
}
interface Limb {
  path: Path;
  w0: number;
  w1: number;
  c1: string;
  depth: number;
  users: number[];
  render: 'braid' | 'tube';
  dz: number[] | null;
  sides: Pt[][];
}
interface Shoot {
  path: Path;
  c: string;
  t0: number;
  life: number;
  label: Pin;
  at: number;
}
interface Drop {
  x: number;
  y: number;
  t0: number;
}
interface Flight {
  n: TreeNode;
  j: Job;
  t0: number;
  sp: number;
  name: string;
  legend: boolean;
  done: boolean;
}
interface Cam {
  cx: number;
  cy: number;
  s: number;
  ay: number;
}
interface LapseItem {
  j: Job;
  n: TreeNode;
  leaf: Leaf;
  /** How far into the lapse days (0–1); -1 = from before. */
  f: number;
}
interface Lapse {
  t0: number;
  shown: number;
  hist: number;
  items: LapseItem[];
  days: string[];
  said: boolean;
  dayIdx: number;
}

/** The numbers the time-lapse shows while it replays (the page shows the live ones otherwise). */
export interface LapseStats {
  explorersToday: number;
  explorersSoFar: number;
  legendToday: number;
  legendSoFar: number;
  phoneSoFar: number;
  pathways: number;
}
export type StatKey = 'et' | 'lt' | 'cu' | 'pe';
export type LeafType = 'classic' | 'pixel';

/** Who collected a card, for a flight. */
export interface FlightCard {
  roleId: number;
  nickname: string;
  legendary: boolean;
}

const W = 1920;
const H = 1080;
const RX = 960;
const RY = 965;
const C0: Pt = [960, 800];
const ANG = [-162, -126, -90, -54, -18].map((d) => (d * Math.PI) / 180);
const DX = ANG.map((a) => Math.round(C0[0] + Math.cos(a) * 560));
const DY = ANG.map((a) => Math.round(C0[1] + Math.sin(a) * 310));
const TRACK_ORDER: TrackId[] = ['it', 'ai', 'cyber', 'cloud', 'fintech'];
const careerAt = (i: number, k: number): Pt => {
  const a = ANG[i] + ((k - 2) * 7.5 * Math.PI) / 180;
  const rr = (i * 5 + k) % 2 ? 0.9 : 1.06;
  return [Math.round(C0[0] + Math.cos(a) * 800 * rr), Math.round(C0[1] + Math.sin(a) * 560 * rr)];
};
/** The flight: zoom in, up the trunk, turn, up the branch, light up, pull back (ms). */
const PH = [900, 2500, 500, 2000, 2500, 1400];
/** The time-lapse (ms): grow, branch out, earlier leaves, the event days, the summary. */
const LAPSE = { grow: 2500, branch: 2000, hist: 4500, start: 6500, run: 24000, end: 30500, hold: 5000 };
const HOLD = 10_000; // a ripe fruit hangs this long
const HOLD_LAPSE = 1500;
const MAX_CROWN = 80; // leaves drawn per career (the newest)
const GROUND = 1046;
const OVER: Cam = { cx: 960, cy: 540, s: 1, ay: 540 };
const BREEZE = { stem: 0.1, flut: 0.28, gust: 0.5 }; // gentle breeze
const PIX = ['...###..', '.######.', '########', '.######.', '...###..'];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
const shade = (hex: string, f: number) => {
  const v = parseInt(hex.slice(1), 16);
  const ch = (x: number) => Math.max(0, Math.min(255, Math.round(x * f + (f > 1 ? (f - 1) * 120 : 0))));
  return `rgb(${ch(v >> 16)},${ch((v >> 8) & 255)},${ch(v & 255)})`;
};
const cubic = (x0: number, y0: number, ax: number, ay: number, bx: number, by: number, x1: number, y1: number, n = 40): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * u * x0 + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x1, u * u * u * y0 + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * y1];
  });
/** A curve that leaves and arrives going straight up, like a branch. */
const upCurve = (x0: number, y0: number, x1: number, y1: number, n = 40): Pt[] => cubic(x0, y0, x0, y0 - (y0 - y1) * 0.55, x1, y1 + (y0 - y1) * 0.45, x1, y1, n);
/** A path made of points, walked by distance so the camera and sparks move at an even speed. */
const mkPath = (...parts: Pt[][]): Path => {
  const pts: Pt[] = [];
  parts.forEach((p, k) => pts.push(...(k ? p.slice(1) : p)));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, L: cum[cum.length - 1] };
};
const at = (s: Path, t: number): Pt => {
  const d = clamp01(t) * s.L;
  let lo = 0;
  let hi = s.cum.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (s.cum[m] <= d) lo = m;
    else hi = m;
  }
  const f = (d - s.cum[lo]) / (s.cum[hi] - s.cum[lo] || 1);
  return [lerp(s.pts[lo][0], s.pts[hi][0], f), lerp(s.pts[lo][1], s.pts[hi][1], f)];
};
const dir = (s: Path, t: number) => {
  const [a, b] = at(s, Math.max(0, t - 0.01));
  const [c, d] = at(s, Math.min(1, t + 0.01));
  let deg = (Math.atan2(d - b, c - a) * 180) / Math.PI;
  if (deg > 90) deg -= 360;
  return deg;
};

type Ctx = CanvasRenderingContext2D;

function strokePath(g: Ctx, s: Path, t1 = 1) {
  g.beginPath();
  const d = t1 * s.L;
  g.moveTo(s.pts[0][0], s.pts[0][1]);
  for (let i = 1; i < s.pts.length && s.cum[i - 1] < d; i++) {
    const p = s.cum[i] <= d ? s.pts[i] : at(s, t1);
    g.lineTo(p[0], p[1]);
  }
}
function strokeRange(g: Ctx, s: Path, t0: number, t1: number) {
  g.beginPath();
  for (let k = 0; k <= 14; k++) {
    const [x, y] = at(s, lerp(Math.max(0, t0), Math.min(1, t1), k / 14));
    if (k) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
}
function polyline(g: Ctx, pts: Pt[]) {
  g.beginPath();
  pts.forEach(([x, y], q) => (q ? g.lineTo(x, y) : g.moveTo(x, y)));
}
/** A smooth tapering ribbon along points (w0 may vary along it). */
function ribbon(g: Ctx, P: Pt[], w0: number | ((t: number) => number), w1: number, t1 = 1) {
  const n = Math.max(2, Math.round(P.length * t1));
  const Lp: Pt[] = [];
  const Rp: Pt[] = [];
  const wf = typeof w0 === 'function' ? w0 : (t: number) => lerp(w0, w1, t);
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(P.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const ln = Math.hypot(dx, dy) || 1;
    const wd = wf(i / (P.length - 1)) / 2;
    Lp.push([P[i][0] - (dy / ln) * wd, P[i][1] + (dx / ln) * wd]);
    Rp.unshift([P[i][0] + (dy / ln) * wd, P[i][1] - (dx / ln) * wd]);
  }
  polyline(g, [...Lp, ...Rp]);
  g.closePath();
}
function leafPath(c: Ctx, k: number, type: LeafType) {
  c.beginPath();
  if (type === 'pixel') {
    const q = 3.2 * k;
    PIX.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && c.rect(x * q, (y - 2.5) * q, q + 0.3, q + 0.3)));
  } else {
    c.moveTo(0, 0);
    c.quadraticCurveTo(12 * k, -10 * k, 25 * k, 0);
    c.quadraticCurveTo(12 * k, 10 * k, 0, 0);
  }
}
function drawLeaf(c: Ctx, x: number, y: number, ang: number, fill: string, k: number, type: LeafType) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.fillStyle = fill;
  leafPath(c, k, type);
  c.fill();
  if (type === 'pixel') {
    c.fillStyle = 'rgba(255,255,255,.3)';
    c.fillRect(3.2 * k, -1.6 * k, 19 * k, 3.2 * k);
  } else {
    c.strokeStyle = 'rgba(255,255,255,.28)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(2 * k, 0);
    c.lineTo(21 * k, 0);
    c.stroke();
  }
  c.restore();
}
const dot = (c: Ctx, x: number, y: number, r: number, col: string) => {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
};
/** A smooth loop around (cx, cy) that never looks like it repeats: a mix of slow sine waves. */
const flyAt = (cx: number, cy: number, rx: number, ry: number, t: number, ph: number): Pt => [
  cx + rx * (0.72 * Math.sin(t + ph) + 0.28 * Math.sin(2.3 * t + ph * 1.7)),
  cy + ry * (0.68 * Math.sin(1.31 * t + ph * 2.1) + 0.32 * Math.cos(2.9 * t + ph)),
];
/** The Legendary card's prism firefly, flying around its career's crown with a rainbow trail. */
function firefly(c: Ctx, cx: number, cy: number, rx: number, ry: number, now: number, ph: number, k: number) {
  const t = now / 1500;
  const br = 0.7 + 0.3 * Math.sin(now / 380 + ph * 5);
  const [x, y] = flyAt(cx, cy, rx, ry, t, ph);
  c.save();
  c.globalCompositeOperation = 'lighter';
  const hue = (now / 12 + ph * 90) % 360;
  for (let i = 10; i > 0; i--) {
    const [tx, ty] = flyAt(cx, cy, rx, ry, t - i * 0.045, ph);
    dot(c, tx, ty, 2.4 * k * (1 - i / 11), `hsla(${(hue + i * 18) % 360},100%,70%,${0.6 * (1 - i / 11)})`);
  }
  const gr = c.createRadialGradient(x, y, 0, x, y, 32 * k * br);
  gr.addColorStop(0, `hsla(${hue},100%,80%,.95)`);
  gr.addColorStop(0.4, `hsla(${hue},100%,65%,.35)`);
  gr.addColorStop(1, `hsla(${hue},100%,60%,0)`);
  c.fillStyle = gr;
  c.beginPath();
  c.arc(x, y, 32 * k * br, 0, 7);
  c.fill();
  dot(c, x, y, 4.5 * k, '#fff');
  c.restore();
}
function drawFruit(g: Ctx, x: number, y: number, R: number, ripe: boolean) {
  const gr = g.createRadialGradient(x - R * 0.3, y - R * 0.3, 1, x, y, R + 1);
  if (ripe) {
    gr.addColorStop(0, '#fff7ed');
    gr.addColorStop(0.4, '#fbbf24');
    gr.addColorStop(1, '#c2410c');
    g.globalAlpha *= 0.3;
    dot(g, x, y, R * 2.2, '#fbbf24');
    g.globalAlpha /= 0.3;
  } else {
    gr.addColorStop(0, '#d9f99d');
    gr.addColorStop(1, '#4d7c0f');
  }
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, R, 0, 7);
  g.fill();
  g.strokeStyle = '#78350f';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y - R);
  g.lineTo(x + 2, y - R - 6);
  g.stroke();
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const article = (s: string) => (/^[AEIOU]/i.test(s) ? 'an' : 'a');

export class GrowingTree {
  /** The page shows the new card's holo card in here (it moves and fades it). */
  readonly focusEl: HTMLDivElement;
  onFlightDone: () => void = () => {};
  onLapseDone: () => void = () => {};
  /** A leaf just popped on: which number in the corner it adds to. */
  onFlash: (k: StatKey) => void = () => {};
  /** The time-lapse's numbers while it replays; null when it's over. */
  onLapseStats: (s: LapseStats | null) => void = () => {};

  private readonly stage: HTMLElement;
  private readonly world: HTMLDivElement;
  private readonly labels: HTMLDivElement;
  private g: Ctx;
  private readonly mainG: Ctx;
  private readonly cacheG: Ctx;
  private cacheKey = '';
  private readonly pins = new Set<Pin>();
  private readonly root: Pin;
  private readonly trail: HTMLDivElement;
  private readonly hello: HTMLDivElement;
  private readonly helloParts: { small: HTMLElement; big: HTMLElement; sub: HTMLElement };
  private readonly clock: HTMLDivElement;
  private readonly clockParts: { big: HTMLElement; sub: HTMLElement };
  private readonly nodes: TreeNode[];
  private readonly jobs: { n: TreeNode; j: Job }[];
  private readonly byRole = new Map<number, { n: TreeNode; j: Job }>();
  private limbs: Limb[] = [];
  private maxDepth = 1;
  private canopy: { x: number; y: number; a: number; k: number }[] = [];
  private roots: { path: Path; w: number; c: string; x1: number }[] = [];
  private rootTop = RY - 90;
  private shoots: Shoot[] = [];
  private shootIdx: number;
  private readonly more: { n: TreeNode; name: string }[];
  private sparks: { n: TreeNode; j: number; p: number }[];
  private flashes: { n: TreeNode; j: Job; t: number; gold: boolean }[] = [];
  private drops: Drop[] = [];
  private fly: Flight | null = null;
  private lapse: Lapse | null = null;
  private pendingLapse: Growth[] = [];
  private counts: CareerCounts | null = null;
  private focusOn: { i: number; j: Job } | null = null;
  private focusAmt = 0;
  private cam: Cam = { ...OVER };
  private today: string;
  private curDay: string;
  private leafType: LeafType = 'classic';
  private paused = false;
  private pausedAt = 0;
  private clockOff = 0;
  private pausedDrawn = false;
  private raf = 0;
  private timers: number[] = [];
  private alive = true;
  private readonly reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private built = false;

  constructor(stage: HTMLElement, today: string) {
    this.stage = stage;
    this.today = today;
    this.curDay = today;
    stage.classList.add('tvt');
    const scene = this.add(stage, 'tvt-scene');
    this.world = this.add(scene, 'tvt-world');
    this.labels = this.add(stage, 'tvt-labels');
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = W * 2;
      c.height = H * 2;
      this.world.appendChild(c);
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('No canvas');
      ctx.scale(2, 2);
      return ctx;
    };
    this.cacheG = mk();
    this.mainG = mk();
    this.g = this.mainG;

    this.trail = this.add(stage, 'tvt-trail');
    this.hello = this.add(stage, 'tvt-hello');
    this.helloParts = { small: this.part(this.hello, 'small'), big: this.part(this.hello, 'b'), sub: this.part(this.hello, 'span') };
    this.clock = this.add(stage, 'tvt-clock');
    this.clockParts = { big: this.part(this.clock, 'b'), sub: this.part(this.clock, 'span') };
    this.focusEl = this.add(stage, 'tvt-focus');
    this.root = this.pin('tvt-cip', '<i>Start here</i><b>CIP</b><span>Common ICT Programme</span>', RX, RY);

    this.nodes = TRACK_ORDER.map((id, i) => {
      const t = TRACKS[id];
      const dip = this.pin('tvt-dip', `<span>Diploma in</span><b>${esc(t.name)}</b>`, DX[i], DY[i]);
      dip.el.style.setProperty('--c', t.colour);
      const node: TreeNode = { t, i, dip, trunk: mkPath([[RX, RY]]), jobs: [], limbU: [0, -1] };
      node.jobs = ROLES.filter((r) => r.track === id)
        .slice(0, 5)
        .map((role, k) => {
          const [x, y] = careerAt(i, k);
          const pin = this.pin('tvt-job', esc(role.name), x, y);
          pin.el.style.setProperty('--c', t.colour);
          const badge = this.part(pin.el, 'i');
          badge.hidden = true;
          return { role, x, y, pin, badge, side: x < DX[i] - 20 ? -1 : 1, half: 62, path: mkPath(upCurve(DX[i], DY[i] - 34, x, y + 14)), leaves: [], n: 0, fruitSeen: 0, ripe: null, crown: 1, pk: Math.random() };
        });
      return node;
    });
    this.jobs = this.nodes.flatMap((n) => n.jobs.map((j) => ({ n, j })));
    for (const x of this.jobs) this.byRole.set(x.j.role.id, x);
    this.more = this.nodes.flatMap((n) => MORE_CAREERS[n.t.id].map((name) => ({ n, name })));
    this.shootIdx = (Math.random() * this.more.length) | 0;
    this.sparks = Array.from({ length: 12 }, (_, i) => ({ n: this.nodes[i % 5], j: (Math.random() * 5) | 0, p: Math.random() * 2 }));
    this.showPath(this.nodes[3], this.nodes[3].jobs[3]);

    // Build the branches once the CIP plaque has its size (it sets where the trunk starts).
    this.raf = requestAnimationFrame(() => this.build());
    const fonts = document.fonts?.ready ?? Promise.resolve();
    fonts.then(() => this.later(() => this.measure(), 100)).catch(() => {});
    for (let i = 0; i < 9; i++) this.later(() => this.spawn(), i * 450);
    this.every(() => !this.paused && this.spawn(), 750);
  }

  // ------------------------------------------------------------------ public

  /** The leaves for every career: on load and on each recount (adds or trims to match). */
  setCounts(counts: CareerCounts) {
    if (this.lapse) return; // the time-lapse rebuilds the leaves; the page sends the counts again after it
    this.counts = counts;
    for (const { j } of this.jobs) {
      const c = counts[j.role.id];
      if (!c) continue;
      const want = c.cards + c.phone;
      const first = !this.built || j.leaves.length === 0;
      // Add missing leaves (oldest first, so they sit inside the crown), or trim the newest.
      while (j.leaves.length < want) {
        const kind: 'card' | 'phone' = j.leaves.filter((l) => l.kind === 'card').length < c.cards ? 'card' : 'phone';
        j.leaves.unshift(this.newLeaf(false, -1e9, '', kind));
      }
      if (j.leaves.length > want) j.leaves.splice(0, j.leaves.length - want);
      // Legendary: the right number of card leaves get a firefly.
      const cardLeaves = j.leaves.filter((l) => l.kind === 'card');
      let legends = cardLeaves.filter((l) => l.legend).length;
      for (const l of cardLeaves) {
        if (legends >= c.legend) break;
        if (!l.legend) {
          l.legend = true;
          legends++;
        }
      }
      for (let k = cardLeaves.length - 1; k >= 0 && legends > c.legend; k--)
        if (cardLeaves[k].legend) {
          cardLeaves[k].legend = false;
          legends--;
        }
      // Today's leaves glow: the newest of each kind.
      const mark = (kind: 'card' | 'phone', todayN: number) => {
        let left = todayN;
        for (let k = j.leaves.length - 1; k >= 0; k--) {
          const l = j.leaves[k];
          if (l.kind !== kind) continue;
          l.day = left > 0 ? this.today : l.day === this.today ? '' : l.day;
          left--;
        }
      };
      mark('card', c.cardsToday);
      mark('phone', c.phoneToday);
      this.recount(j);
      if (first) j.fruitSeen = Math.floor(j.n / 50);
      else this.checkFruit(j);
    }
  }

  /** A new booth card or phone unlock: its leaf pops on, with a quick flash up its path. */
  addLeaf(gr: Growth) {
    if (this.lapse) {
      this.pendingLapse.push(gr);
      return;
    }
    const x = this.byRole.get(gr.roleId);
    if (!x) return;
    const now = this.vnow();
    const leaf = this.newLeaf(gr.legendary, now, gr.day, gr.kind);
    x.j.leaves.push(leaf);
    this.recount(x.j);
    this.checkFruit(x.j);
    if (!this.fly) this.flashes.push({ n: x.n, j: x.j, t: now, gold: gr.legendary });
  }

  /** A new day (the TV left on past midnight): yesterday's leaves stop glowing. */
  setToday(day: string) {
    this.today = day;
    if (!this.lapse) this.curDay = day;
  }

  setLeafType(t: LeafType) {
    this.leafType = t;
  }

  /** Freeze everything (the hidden scene, or a pause); carries on where it was. */
  setPaused(on: boolean) {
    if (on === this.paused) return;
    if (on) {
      this.pausedAt = performance.now();
      this.paused = true;
      this.pausedDrawn = false;
    } else {
      this.clockOff += performance.now() - this.pausedAt;
      this.paused = false;
    }
    this.stage.classList.toggle('is-paused', this.paused);
  }

  get busy(): boolean {
    return !!this.fly || !!this.lapse;
  }

  /**
   * A player collected a card: the holo card shows (holoMs, 0 for none), then the camera follows
   * the light to their career. `fast` plays the flight twice as fast (several cards waiting).
   */
  flight(card: FlightCard, opt: { fast: boolean; holoMs: number }): boolean {
    if (this.fly || this.lapse) return false;
    const x = this.byRole.get(card.roleId);
    if (!x) return false;
    if (this.paused) this.setPaused(false);
    this.fly = { n: x.n, j: x.j, t0: this.vnow() + opt.holoMs, sp: opt.fast ? 0.5 : 1, name: card.nickname || 'A new explorer', legend: card.legendary, done: false };
    if (opt.holoMs) this.showHolo(opt.holoMs);
    this.showPath(x.n, x.j);
    this.focusOn = { i: x.n.i, j: x.j };
    this.setFocusLabels(true);
    return true;
  }

  /**
   * The time-lapse: the tree regrows from its roots; every leaf from before the lapse days pops
   * back on in two seconds; then a clock runs through the three days and each card and unlock
   * replays in time order (its path flashes and its leaf pops on).
   */
  timelapse(list: (Growth & { f: number })[], days: string[]): boolean {
    if (this.fly || this.lapse) return false;
    if (this.paused) this.setPaused(false);
    const items: LapseItem[] = [];
    const inLapse = new Map<number, number>();
    const legendInLapse = new Map<number, number>();
    for (const g of list) {
      inLapse.set(g.roleId, (inLapse.get(g.roleId) ?? 0) + 1);
      if (g.legendary) legendInLapse.set(g.roleId, (legendInLapse.get(g.roleId) ?? 0) + 1);
    }
    // Leaves from before the lapse days stay as they are (the oldest ones); the rest replay.
    for (const { n, j } of this.jobs) {
      const keep = Math.max(0, j.leaves.length - (inLapse.get(j.role.id) ?? 0));
      const hist = j.leaves.slice(0, keep);
      // Leaves from before: no glow, and only the Legendary cards from before get a firefly.
      let legends = Math.max(0, (this.counts?.[j.role.id]?.legend ?? 0) - (legendInLapse.get(j.role.id) ?? 0));
      for (const l of hist) {
        l.day = '';
        l.legend = l.kind === 'card' && legends > 0;
        if (l.legend) legends--;
      }
      j.leaves = hist;
      for (const leaf of hist) items.push({ n, j, leaf, f: -1 });
    }
    for (const g of list) {
      const x = this.byRole.get(g.roleId);
      if (!x) continue;
      const leaf = this.newLeaf(g.legendary, -1e9, g.day, g.kind);
      x.j.leaves.push(leaf);
      items.push({ n: x.n, j: x.j, leaf, f: g.f });
    }
    for (const it of items) it.leaf.on = false;
    for (const { j } of this.jobs) {
      this.recount(j);
      j.fruitSeen = 0;
      j.ripe = null;
    }
    this.drops = [];
    const hist = items.filter((i) => i.f < 0).length;
    this.lapse = { t0: this.vnow(), shown: 0, hist, items: [...items.filter((i) => i.f < 0), ...items.filter((i) => i.f >= 0)], days, said: false, dayIdx: -1 };
    this.curDay = '';
    this.hello.classList.remove('on');
    this.clock.classList.add('on');
    this.clockParts.sub.textContent = `${dayName(days[0])} – ${dayName(days[2])} in 30 seconds`;
    this.lapseStats();
    return true;
  }

  destroy() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.timers.forEach((t) => window.clearTimeout(t));
    this.timers.forEach((t) => window.clearInterval(t));
    this.stage.replaceChildren();
    this.stage.classList.remove('tvt');
  }

  // ------------------------------------------------------------------ building

  private add(parent: HTMLElement, cls: string, html = ''): HTMLDivElement {
    const d = document.createElement('div');
    d.className = cls;
    if (html) d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }
  private part(parent: HTMLElement, tag: string): HTMLElement {
    const el = document.createElement(tag);
    parent.appendChild(el);
    return el;
  }
  private pin(cls: string, html: string, x: number, y: number): Pin {
    const p: Pin = { el: this.add(this.labels, cls, html), wx: x, wy: y };
    this.pins.add(p);
    return p;
  }
  private later(f: () => void, ms: number) {
    this.timers.push(window.setTimeout(() => this.alive && f(), ms));
  }
  private every(f: () => void, ms: number) {
    this.timers.push(window.setInterval(() => this.alive && f(), ms));
  }
  private vnow() {
    return (this.paused ? this.pausedAt : performance.now()) - this.clockOff;
  }
  private newLeaf(legend: boolean, t: number, day: string, kind: 'card' | 'phone'): Leaf {
    return { legend, t, on: true, tone: 0.78 + Math.random() * 0.4, size: 0.7 + Math.random() ** 1.5 * 0.9, tw: (Math.random() - 0.5) * 0.5, ph: Math.random() * 6, day, kind };
  }
  private measure() {
    for (const { j } of this.jobs) j.half = j.pin.el.offsetWidth / 2 || 62;
  }

  private build() {
    if (!this.alive) return;
    const h = this.root.el.offsetHeight || 104;
    this.rootTop = RY - h / 2 + 6;
    this.buildBranches();
    this.buildTwigs();
    this.buildRoots(h / 2);
    this.built = true;
    this.raf = requestAnimationFrame((t) => this.draw(t));
  }

  /** Nine roots of light under CIP, in the diploma colours. */
  private buildRoots(h: number) {
    this.roots = [];
    for (let i = 0; i < 9; i++) {
      const x0 = RX + (i - 4) * 26;
      const sp = (i - 4) * 95 + (Math.random() - 0.5) * 60;
      const pts = cubic(x0, RY + h - 6, x0, RY + h + 40, x0 + sp * 0.8, 1040, x0 + sp, 1090, 30);
      this.roots.push({ path: mkPath(pts), w: 7 - Math.abs(i - 4) * 0.8, c: this.nodes[Math.min(4, Math.round(i / 2))].t.colour, x1: x0 + sp });
    }
  }

  /**
   * The trunk is five strands of light, one per diploma, woven over and under each other from
   * the root; near the top they straighten into lanes, and each carries on as its limb: a light
   * tube that leaves the trunk going up, arches over and comes gently down onto its diploma, with
   * three side branches reaching into the canopy.
   */
  private buildBranches() {
    const top = this.rootTop;
    const yT = 770;
    this.limbs = [];
    this.nodes.forEach((n, i) => {
      // the strand
      const ph = (i * Math.PI * 2) / 5;
      const way = i % 2 ? -1 : 1;
      const lane = RX + (i - 2) * 13;
      const pts: Pt[] = [];
      const dz: number[] = [];
      for (let k = 0; k <= 70; k++) {
        const s = k / 70;
        const t = way * Math.PI * 2 * (2.6 * s) + ph;
        const b = clamp01((s - 0.72) / (1 - 0.72));
        const bb = b * b * (3 - 2 * b);
        pts.push([lerp(RX + (24 - 6 * s) * Math.sin(t), lane, bb), top - s * (top - yT)]);
        dz.push(bb > 0.5 ? 1 : Math.cos(t));
      }
      const S = pts[pts.length - 1];
      // the limb
      const D: Pt = [DX[i], DY[i]];
      const L0 = Math.hypot(D[0] - S[0], D[1] - S[1]);
      const u: Pt = [(D[0] - S[0]) / L0, (D[1] - S[1]) / L0];
      const tb = Math.min(108 / Math.abs(u[0] || 1e-6), 40 / Math.abs(u[1] || 1e-6));
      const E: Pt = [D[0] - u[0] * tb, D[1] - u[1] * tb];
      const dx = Math.abs(E[0] - S[0]);
      const limb =
        i === 2
          ? cubic(S[0], S[1], S[0], S[1] - 90, E[0], E[1] + 90, E[0], E[1], 50)
          : cubic(S[0], S[1], S[0], S[1] - 95 - dx * 0.2, E[0] - u[0] * L0 * 0.3, E[1] - u[1] * L0 * 0.3 - 75, E[0], E[1], 60);
      const sub = mkPath(limb);
      const sides: Pt[][] = [];
      for (const [t, turn, len] of [
        [0.3, -0.9, 150],
        [0.52, -0.7, 175],
        [0.74, -0.5, 130],
      ]) {
        const [x0, y0] = at(sub, t);
        const a0 = (dir(sub, t) * Math.PI) / 180;
        const sg = i < 2 ? 1 : i > 2 ? -1 : t < 0.5 ? 1 : -1;
        const a = a0 + turn * sg;
        const x1 = x0 + Math.cos(a) * len;
        const y1 = y0 + Math.sin(a) * len;
        const mid: Pt = [x0 + Math.cos(a0) * len * 0.45, y0 + Math.sin(a0) * len * 0.45 - 25];
        sides.push(cubic(x0, y0, mid[0], mid[1], x1 - Math.cos(a) * 30, y1 - 12, x1, y1, 20));
      }
      const strand: Limb = { path: mkPath(pts), w0: 7, w1: 7, c1: n.t.colour, depth: 0, users: [i], render: 'braid', dz, sides: [] };
      const tube: Limb = { path: sub, w0: 14, w1: 9, c1: n.t.colour, depth: 1, users: [i], render: 'tube', dz: null, sides };
      this.limbs.push(strand, tube);
      n.trunk = mkPath(strand.path.pts, tube.path.pts);
      n.limbU = u;
    });
    this.maxDepth = 1;
    // A soft canopy of plain grey background leaves across the whole umbrella.
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.canopy = [];
    for (let q = 0; q < 340; q++) {
      const a = Math.PI + rnd() * Math.PI;
      const rr = 0.38 + rnd() ** 0.7 * 0.72;
      const x = C0[0] + Math.cos(a) * 820 * rr;
      const y = C0[1] + Math.sin(a) * 590 * rr;
      if (y > 760 || y < 120) continue;
      const ang = rnd() * 6.28;
      const k = 0.8 + rnd() * 0.9;
      rnd(); // (the prototype's tone; kept so the canopy looks the same)
      this.canopy.push({ x, y, a: ang, k });
    }
    this.cacheKey = '';
  }

  /** Each diploma's careers: a smaller light tube from the diploma's edge to the career. */
  private buildTwigs() {
    for (const n of this.nodes)
      for (const j of n.jobs) {
        const D: Pt = [DX[n.i], DY[n.i]];
        const dx = j.x - D[0];
        const dy = j.y - D[1];
        const ln = Math.hypot(dx, dy);
        const u2: Pt = [dx / ln, dy / ln];
        const t0 = Math.min(108 / Math.abs(u2[0] || 1e-6), 40 / Math.abs(u2[1] || 1e-6));
        const t1 = Math.min(62 / Math.abs(u2[0] || 1e-6), 15 / Math.abs(u2[1] || 1e-6));
        const A: Pt = [D[0] + u2[0] * t0, D[1] + u2[1] * t0];
        const B: Pt = [j.x - u2[0] * t1, j.y - u2[1] * t1];
        const lu = n.limbU;
        const span = Math.hypot(B[0] - A[0], B[1] - A[1]);
        j.path = mkPath(cubic(A[0], A[1], A[0] + lu[0] * span * 0.35, A[1] + lu[1] * span * 0.35 - 10, B[0] - u2[0] * span * 0.3, B[1] - u2[1] * span * 0.3, B[0], B[1], 30));
      }
  }

  // ------------------------------------------------------------------ the HUD

  private showPath(n: TreeNode, j: Job) {
    this.trail.style.setProperty('--c', n.t.colour);
    this.trail.innerHTML = `<small>Latest path</small><div class="pp">CIP<i>→</i>Diploma in ${esc(n.t.name)}</div><div class="pt">${esc(j.role.name)}</div><p>${esc(j.role.does)}</p>`;
    this.trail.classList.add('on');
  }
  private sayHello(c: string, small: string, big: string, sub: string) {
    this.hello.style.setProperty('--c', c);
    this.helloParts.small.textContent = small;
    this.helloParts.big.textContent = big;
    this.helloParts.sub.textContent = sub;
    this.hello.classList.add('on');
  }
  private setFocusLabels(on: boolean) {
    const f = this.focusOn;
    for (const n of this.nodes) {
      n.dip.el.classList.toggle('dim', on && !!f && n.i !== f.i);
      for (const j of n.jobs) j.pin.el.classList.toggle('dim', on && !!f && j !== f.j);
    }
    for (const s of this.shoots) s.label.el.classList.toggle('dim', on);
  }
  /** The new card's holo card: it flips in, holds, then shrinks down into CIP where the light starts. */
  private showHolo(ms: number) {
    const el = this.focusEl;
    el.style.opacity = '1';
    el.animate(
      [
        { transform: 'scale(.2) rotateY(180deg)', opacity: 0 },
        { transform: 'scale(1.05) rotateY(0)', opacity: 1, offset: 0.7 },
        { transform: 'scale(1)', opacity: 1 },
      ],
      { duration: Math.min(800, ms * 0.3), easing: 'ease-out' },
    );
    this.later(() => {
      const a = el.animate(
        [
          { transform: 'scale(1)', opacity: 1 },
          { transform: `translate(${RX - 960}px,${this.rootTop + 40 - 540 + 320}px) scale(.08)`, opacity: 0 },
        ],
        { duration: 600, easing: 'cubic-bezier(.6,0,.4,1)' },
      );
      a.onfinish = () => {
        el.style.opacity = '0';
      };
    }, ms - 600);
  }

  private recount(j: Job) {
    j.n = j.leaves.filter((l) => l.on).length;
    j.badge.hidden = !j.n;
    j.badge.textContent = '×' + j.n;
  }
  private checkFruit(j: Job) {
    const k = Math.floor(j.n / 50);
    if (k > j.fruitSeen) {
      j.fruitSeen = k;
      j.ripe = { t0: this.vnow() };
    }
  }
  private spawn() {
    const n = this.nodes[(Math.random() * 5) | 0];
    const j = n.jobs[(Math.random() * 5) | 0];
    const item = this.more[this.shootIdx++ % this.more.length];
    const label = this.pin('tvt-fut', esc(item.name), 0, -999);
    label.el.style.setProperty('--c', item.n.t.colour);
    if (this.fly) label.el.classList.add('dim');
    const ux = j.x - C0[0];
    const uy = j.y - C0[1];
    const ul = Math.hypot(ux, uy);
    const far = 520 + Math.random() * 200;
    const ex = j.x + (ux / ul) * far + (Math.random() - 0.5) * 160;
    const ey = j.y + (uy / ul) * far - 80;
    this.shoots.push({ path: mkPath(upCurve(j.x, j.y - 14, ex, ey)), c: item.n.t.colour, t0: this.vnow(), life: 7000, label, at: 0.4 + Math.random() * 0.3 });
  }
  private offPath(i: number, j?: Job) {
    const f = this.focusOn;
    return !!f && (i !== f.i || (!!j && j !== f.j));
  }

  // ------------------------------------------------------------------ drawing

  private drawBack() {
    const g = this.g;
    const gr = g.createRadialGradient(960, 430, 0, 960, 430, 520); // a soft warm backlight behind the canopy
    gr.addColorStop(0, 'rgba(255,237,180,.22)');
    gr.addColorStop(0.35, 'rgba(255,200,120,.08)');
    gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    for (const f of this.canopy) {
      g.save();
      g.translate(f.x, f.y);
      g.rotate(f.a);
      leafPath(g, 1.3 * f.k, 'classic');
      g.fillStyle = 'rgba(148,163,184,.12)';
      g.fill();
      g.restore();
    }
  }

  /** The trunk's strands as light tubes, cut into runs in front of and behind the others. */
  private drawBraids(gT: number, D: number) {
    const g = this.g;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const front of [false, true])
      for (const l of this.limbs) {
        if (l.render !== 'braid' || !l.dz) continue;
        g.globalAlpha = this.focusOn && !l.users.includes(this.focusOn.i) ? 1 - 0.8 * this.focusAmt : 1;
        const grow = clamp01(gT * D - l.depth);
        if (grow <= 0) continue;
        const P = l.path.pts;
        const d = grow * l.path.L;
        const runs: Pt[][] = [];
        let run: Pt[] | null = null;
        for (let i = 0; i < l.dz.length && (i === 0 || l.path.cum[i - 1] < d); i++) {
          const pt = l.path.cum[i] <= d ? P[i] : at(l.path, grow);
          if (l.dz[i] >= 0 === front) {
            if (!run) {
              run = [i ? P[i - 1] : pt];
              runs.push(run);
            }
            run.push(pt);
          } else run = null;
        }
        for (const rn of runs) {
          if (rn.length < 2) continue;
          const ga = g.globalAlpha;
          g.globalAlpha = ga * (front ? 1 : 0.45);
          polyline(g, rn);
          g.strokeStyle = rgba(l.c1, 0.16);
          g.lineWidth = 20;
          g.stroke();
          g.strokeStyle = shade(l.c1, front ? 0.55 : 0.35);
          g.lineWidth = 9;
          g.stroke();
          g.strokeStyle = shade(l.c1, front ? 1.35 : 0.8);
          g.lineWidth = 3;
          g.stroke();
          g.globalAlpha = ga;
        }
      }
    g.globalAlpha = 1;
  }

  private drawLimbs(gT: number) {
    const g = this.g;
    const tot = this.nodes.map((n) => n.jobs.reduce((a, j) => a + j.n, 0));
    const D = this.maxDepth + 1;
    if (gT >= 1) this.drawBack();
    this.drawBraids(gT, D);
    for (const l of this.limbs) {
      if (l.render !== 'tube') continue;
      g.globalAlpha = this.focusOn && !l.users.includes(this.focusOn.i) ? 1 - 0.8 * this.focusAmt : 1;
      const grow = clamp01(gT * D - l.depth);
      if (grow <= 0) continue;
      const busy = l.users.reduce((a, i) => a + tot[i], 0) / Math.max(1, l.users.length);
      const extra = Math.min(3, busy * 0.012);
      const P = l.path.pts;
      // starts as thin as the trunk's strand, then swells into the limb
      const ramp = (t: number) => (t < 0.14 ? (t / 0.14) ** 0.7 : 1);
      const wt = (t: number) => (t < 0.14 ? lerp(9, l.w0 + extra, ramp(t)) : lerp(l.w0 + extra, l.w1, (t - 0.14) / 0.86));
      ribbon(g, P, (t) => wt(t) + 11 + 5 * ramp(t), 0, grow);
      g.fillStyle = rgba(l.c1, 0.14);
      g.fill();
      ribbon(g, P, wt, 0, grow);
      g.fillStyle = shade(l.c1, 0.55);
      g.fill();
      g.strokeStyle = shade(l.c1, 1.35);
      g.lineWidth = 3;
      strokePath(g, l.path, grow);
      g.stroke();
      if (grow >= 1)
        for (const sp of l.sides) {
          ribbon(g, sp, 16, 6);
          g.fillStyle = rgba(l.c1, 0.12);
          g.fill();
          ribbon(g, sp, 9, 2);
          g.fillStyle = shade(l.c1, 0.5);
          g.fill();
          polyline(g, sp);
          g.strokeStyle = shade(l.c1, 1.25);
          g.lineWidth = 1.4;
          g.stroke();
        }
    }
    g.globalAlpha = 1;
  }

  private drawTwig(n: TreeNode, j: Job, gB: number, now: number) {
    const g = this.g;
    g.globalAlpha = this.offPath(n.i, j) ? 1 - 0.8 * this.focusAmt : 1;
    const w0 = 6 + Math.min(3, j.n * 0.08);
    const w1 = 2.5 + Math.min(1.5, j.n * 0.05);
    const P = j.path.pts;
    ribbon(g, P, w0 + 8, w1 + 5, gB);
    g.fillStyle = rgba(n.t.colour, 0.14);
    g.fill();
    ribbon(g, P, w0, w1, gB);
    g.fillStyle = shade(n.t.colour, 0.55);
    g.fill();
    g.strokeStyle = shade(n.t.colour, 1.3);
    g.lineWidth = 1.6;
    strokePath(g, j.path, gB);
    g.stroke();
    if (gB >= 1 && !this.reduce) {
      // a gentle wave of light runs out from the diploma to the career
      const ga = g.globalAlpha;
      const t = (now / 2600 + j.pk) % 1.4;
      if (t < 1.1)
        for (let q = 0; q < 6; q++) {
          const a = t - q * 0.035;
          const b = a - 0.05;
          if (a <= 0 || b >= 1) continue;
          g.globalAlpha = ga * (1 - q / 6) * 0.85;
          strokeRange(g, j.path, Math.max(0, b), Math.min(1, a));
          g.strokeStyle = '#fff';
          g.lineWidth = 3.2 - q * 0.3;
          g.stroke();
        }
      g.globalAlpha = ga;
    }
    g.globalAlpha = 1;
  }

  /**
   * Each leaf hangs on a stalk fixed to the edge of its career's name: the stalk sways, the leaf
   * flutters at the tip. Leaves fill out from the name in a sunflower spiral, so a popular career
   * grows a big crown. Today's leaves are brighter, with a soft halo.
   */
  private drawCrown(cx: number, cy: number, half: number, ry: number, list: Leaf[], col: string, now: number, pops: number[]) {
    const g = this.g;
    const still = this.reduce ? 0 : 1;
    const off = Math.max(0, list.length - MAX_CROWN);
    const spots: { l: Leaf; ax: number; ay: number; sa: number; tx: number; ty: number; flut: number; pop: number }[] = [];
    let r = 1;
    for (let m = 0; m < list.length - off; m++) {
      const l = list[m + off];
      const a = m * 2.39996;
      r = Math.sqrt(m + 1);
      const ax = cx + Math.cos(a) * (half - 3);
      const ay = cy + Math.sin(a) * ry;
      const gust = 0.5 + 0.5 * Math.sin(now / 1300 - ax / 260);
      const push = 1 - BREEZE.gust + BREEZE.gust * gust;
      const sa = a + l.tw * 0.5 + still * BREEZE.stem * push * Math.sin(now / 900 + l.ph);
      const L = 3 + r * 7.5;
      spots.push({ l, ax, ay, sa, tx: ax + Math.cos(sa) * L, ty: ay + Math.sin(sa) * L, flut: still * BREEZE.flut * (0.4 + 0.6 * push) * Math.sin(now / 230 + l.ph * 3), pop: pops[m + off] });
    }
    g.strokeStyle = shade(col, 0.55);
    g.lineWidth = 1.3;
    g.beginPath();
    for (const p of spots) {
      g.moveTo(p.ax, p.ay);
      g.lineTo(p.tx, p.ty);
    }
    g.stroke();
    for (const p of spots) {
      const today = p.l.day !== '' && p.l.day === this.curDay;
      const k = 1.3 * p.l.size * p.pop;
      if (today) {
        g.globalAlpha *= 0.28;
        drawLeaf(g, p.tx, p.ty, p.sa + p.flut, col, k * 1.5, this.leafType);
        g.globalAlpha /= 0.28;
      }
      drawLeaf(g, p.tx, p.ty, p.sa + p.flut, shade(col, today ? p.l.tone * 1.18 : p.l.tone * 0.72), k, this.leafType);
    }
    return r;
  }

  private drawLeaves(now: number) {
    const g = this.g;
    const flies: { j: Job; l: Leaf; pop: number }[] = [];
    for (const n of this.nodes)
      for (const j of n.jobs) {
        const list = j.leaves.filter((l) => l.on);
        if (!list.length) continue;
        const pops = list.map((l) => {
          const e = Math.min(1, (now - l.t) / 600);
          return e < 1 ? Math.max(0.01, 1 + Math.sin(e * Math.PI) * 0.6 - (1 - e) * 0.6) : 1;
        });
        g.globalAlpha = this.offPath(n.i, j) ? 1 - 0.8 * this.focusAmt : 1;
        j.crown = this.drawCrown(j.x, j.y, j.half, 13, list, n.t.colour, now, pops);
        g.globalAlpha = 1;
        list.forEach((l, m) => l.legend && flies.push({ j, l, pop: pops[m] }));
      }
    for (const { j, l, pop } of flies) {
      g.globalAlpha = this.focusOn && j !== this.focusOn.j ? 1 - 0.8 * this.focusAmt : 1;
      firefly(g, j.x, j.y, j.half + 34 + j.crown * 8, 34 + j.crown * 7.5, this.reduce ? 0 : now, l.ph * 3, pop * 1.5);
    }
    g.globalAlpha = 1;
  }

  private fruitAt(j: Job): Pt {
    return [j.x + j.side * (j.half + 24), j.y - 24];
  }

  /** A flower grows slowly over each 50 leaves: a bud, a pink flower, then a fruit that ripens and falls. */
  private drawBlooms(now: number) {
    const g = this.g;
    for (const n of this.nodes)
      for (const j of n.jobs) {
        if (!j.n) continue;
        const [x, y] = this.fruitAt(j);
        g.globalAlpha = this.offPath(n.i, j) ? 1 - 0.8 * this.focusAmt : 1;
        if (j.ripe) {
          const hold = this.lapse ? HOLD_LAPSE : HOLD;
          const sw = this.reduce ? 0 : Math.sin(now / 600) * 2;
          if (now - j.ripe.t0 > hold) {
            this.drops.push({ x, y, t0: now });
            j.ripe = null;
          } else {
            drawFruit(g, x + sw, y, 11, true);
            continue;
          }
        }
        const p = (j.n % 50) / 50;
        if (p <= 0) continue;
        if (p < 0.2) {
          const R = 2.5 + p * 18; // a bud
          g.fillStyle = '#65a30d';
          g.beginPath();
          g.ellipse(x, y, R * 0.7, R, 0, 0, 7);
          g.fill();
          continue;
        }
        const open = Math.min(1, (p - 0.2) / 0.3);
        const fade = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
        const R = (6 + 10 * open) * (0.6 + 0.4 * fade);
        if (fade > 0) {
          g.save();
          g.translate(x, y);
          g.rotate(this.reduce ? 0 : now / 8000);
          g.globalAlpha *= Math.max(0.15, fade);
          for (let k = 0; k < 6; k++) {
            g.rotate(Math.PI / 3);
            g.fillStyle = k % 2 ? '#fce7f3' : '#f9a8d4';
            g.beginPath();
            g.ellipse(R * 0.85, 0, R * 0.7, R * 0.4, 0, 0, 7);
            g.fill();
          }
          g.restore();
        }
        if (p < 0.65) dot(g, x, y, 3 + 2 * open, '#fde68a');
        else drawFruit(g, x, y, 4 + (7 * (p - 0.65)) / 0.35, false); // the fruit swells as the petals fall away
      }
    g.globalAlpha = 1;
    // Ripe fruit falls, sinks into the soil, and a small sprout comes up where it fell.
    const F1 = 1400;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      const e = Math.max(0, now - d.t0);
      const sw = this.reduce ? 0 : 1;
      if (e < F1) {
        const t = e / F1;
        drawFruit(g, d.x + sw * Math.sin(t * 7) * 5 * (1 - t), d.y + (GROUND - d.y) * t * t, 11, true);
        continue;
      }
      const t2 = (e - F1) / 900;
      if (t2 < 1) {
        g.globalAlpha = 1 - t2;
        drawFruit(g, d.x, GROUND + t2 * 8, 11 * (1 - t2 * 0.6), true);
        g.globalAlpha = 1;
      }
      const sp = Math.min(1, (e - F1) / 1400);
      const fade = e > F1 + 3600 ? 1 - (e - F1 - 3600) / 1200 : 1;
      if (fade <= 0) {
        this.drops.splice(i, 1);
        continue;
      }
      g.globalAlpha = fade;
      g.strokeStyle = '#84cc16';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(d.x, GROUND + 4);
      g.quadraticCurveTo(d.x - 4, GROUND - 16 * sp, d.x, GROUND - 34 * sp);
      g.stroke();
      if (sp > 0.5) {
        const k = (sp - 0.5) * 2;
        drawLeaf(g, d.x, GROUND - 30 * sp, -Math.PI * 0.8, '#a3e635', 0.9 * k, 'classic');
        drawLeaf(g, d.x, GROUND - 30 * sp, -Math.PI * 0.2, '#84cc16', 0.9 * k, 'classic');
      }
      g.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------ camera, flight, time-lapse

  private camAt(s: Path, t: number): Cam {
    const [x, y] = at(s, t);
    return { cx: x, cy: y, s: 1.7, ay: 560 };
  }
  private apply(c0: Cam) {
    // keep the camera inside the picture, so its edge never shows
    const hx = 960 / c0.s;
    const top = c0.ay / c0.s;
    const bot = (H - c0.ay) / c0.s;
    const c = { ...c0, cx: Math.min(W - hx, Math.max(hx, c0.cx)), cy: Math.min(H - bot, Math.max(top, c0.cy)) };
    this.world.style.transform = `translate(960px,${c.ay}px) scale(${c.s}) translate(${-c.cx}px,${-c.cy}px)`;
    // Each name sits where its spot on the tree lands on screen, upright and readable.
    for (const d of this.pins) {
      const X = 960 + (d.wx - c.cx) * c.s;
      const Y = c.ay + (d.wy - c.cy) * c.s;
      const sc = Math.min(3, c.s) * (d.el.classList.contains('hit') ? 1.25 : 1);
      d.el.style.transform = `translate(${X}px,${Y}px) translate(-50%,-50%) scale(${sc})`;
    }
  }
  private mix(a: Cam, b: Cam, t: number): Cam {
    return { cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), s: lerp(a.s, b.s, t), ay: lerp(a.ay, b.ay, t) };
  }

  private flightStep(now: number) {
    const f = this.fly;
    if (!f || now < f.t0) return;
    const g = this.g;
    let e = (now - f.t0) / f.sp;
    const n = f.n;
    const j = f.j;
    let k = 0;
    while (k < PH.length && e > PH[k]) e -= PH[k++];
    const p = k < PH.length ? e / PH[k] : 1;
    let head: [number, number] | null = null; // how far the light has got: [trunk, branch]
    if (k === 0) this.cam = this.mix(OVER, this.camAt(n.trunk, 0), ease(p));
    else if (k === 1) {
      this.cam = this.camAt(n.trunk, ease(p));
      head = [ease(p), 0];
    } else if (k === 2) {
      this.cam = this.mix(this.camAt(n.trunk, 1), this.camAt(j.path, 0), ease(p));
      head = [1, 0];
      n.dip.el.classList.add('hit');
    } else if (k === 3) {
      this.cam = this.camAt(j.path, ease(p));
      head = [1, ease(p)];
    } else if (k === 4) {
      this.cam = this.camAt(j.path, 1);
      head = [1, 1];
      if (!f.done) {
        f.done = true;
        // The player's leaf: the newest of this career, already counted; it pops on again here.
        const newest = j.leaves[j.leaves.length - 1];
        if (newest) {
          newest.t = now;
          if (f.legend) newest.legend = true;
        } else {
          j.leaves.push(this.newLeaf(f.legend, now, this.today, 'card'));
          this.recount(j);
        }
        this.onFlash(f.legend ? 'lt' : 'et');
        j.pin.el.classList.add('hit');
        this.sayHello(
          f.legend ? '#fbbf24' : n.t.colour,
          f.legend ? '★ Legendary card collected' : 'Card collected',
          `${f.name} just became ${article(j.role.name)} ${j.role.name}!`,
          'Diploma in ' + n.t.name,
        );
      }
      const r = 20 + p * 160;
      g.strokeStyle = rgba(f.legend ? '#fbbf24' : n.t.colour, 1 - p);
      g.lineWidth = 4;
      g.beginPath();
      g.arc(j.x, j.y, r, 0, 7);
      g.stroke();
    } else if (k === 5) {
      this.cam = this.mix(this.camAt(j.path, 1), OVER, ease(p));
      this.hello.classList.remove('on');
      this.setFocusLabels(false);
    } else {
      this.cam = { ...OVER };
      n.dip.el.classList.remove('hit');
      j.pin.el.classList.remove('hit');
      this.fly = null;
      this.onFlightDone();
    }
    if (head) {
      g.shadowColor = '#fff';
      g.shadowBlur = 18;
      g.strokeStyle = 'rgba(255,255,255,.95)';
      g.lineWidth = 6;
      strokePath(g, n.trunk, head[0]);
      g.stroke();
      if (head[1]) {
        strokePath(g, j.path, head[1]);
        g.stroke();
      }
      const [hx, hy] = head[1] ? at(j.path, head[1]) : at(n.trunk, head[0]);
      dot(g, hx, hy, 9, '#fff');
      g.shadowBlur = 0;
    }
  }

  private lapseStats() {
    const L = this.lapse;
    if (!L) return;
    const s: LapseStats = { explorersToday: 0, explorersSoFar: 0, legendToday: 0, legendSoFar: 0, phoneSoFar: 0, pathways: 0 };
    for (const it of L.items) {
      if (!it.leaf.on) continue;
      s.pathways++;
      const today = it.leaf.day !== '' && it.leaf.day === this.curDay;
      if (it.leaf.kind === 'card') {
        s.explorersSoFar++;
        if (today) s.explorersToday++;
        if (it.leaf.legend) {
          s.legendSoFar++;
          if (today) s.legendToday++;
        }
      } else s.phoneSoFar++;
    }
    this.onLapseStats(s);
  }

  private lapseStep(now: number): [number, number] {
    const L = this.lapse;
    if (!L) return [1, 1];
    const e = now - L.t0;
    const gT = Math.min(1, e / LAPSE.grow);
    const gB = clamp01((e - LAPSE.grow) / LAPSE.branch);
    for (const n of this.nodes) {
      n.dip.el.classList.toggle('gone', gT < 1);
      for (const j of n.jobs) j.pin.el.classList.toggle('gone', gB < 1);
    }
    const fNow = e < LAPSE.start ? -1 : Math.min(0.99999, (e - LAPSE.start) / LAPSE.run);
    const dayIdx = fNow < 0 ? -1 : Math.floor(fNow * 3);
    let changed = dayIdx !== L.dayIdx;
    L.dayIdx = dayIdx;
    this.curDay = dayIdx < 0 ? '' : L.days[dayIdx];
    if (fNow < 0) this.clockParts.big.textContent = `Before ${dayName(L.days[0])}`;
    else {
      const mins = (fNow * 3 - dayIdx) * 1440;
      const h = Math.floor(mins / 60);
      const mi = Math.floor(mins % 60);
      this.clockParts.big.textContent = `${dayName(L.days[dayIdx])} · ${((h + 11) % 12) + 1}:${String(mi).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
    }
    // earlier visits come back first, quickly, so the tree isn't bare; then the days play out hour by hour
    const histDue = e < LAPSE.hist ? 0 : Math.min(L.hist, Math.ceil((L.hist * (e - LAPSE.hist)) / (LAPSE.start - LAPSE.hist)));
    while (L.shown < L.items.length && (L.shown < histDue || (L.items[L.shown].f >= 0 && L.items[L.shown].f <= fNow && e >= LAPSE.start))) {
      const it = L.items[L.shown++];
      it.leaf.on = true;
      it.leaf.t = now;
      this.recount(it.j);
      this.checkFruit(it.j);
      changed = true;
      if (it.f >= 0) this.flashes.push({ n: it.n, j: it.j, t: now, gold: it.leaf.legend });
    }
    if (changed) this.lapseStats();
    if (e > LAPSE.end && !L.said) {
      L.said = true;
      const v = { es: 0, cu: 0, ls: 0 };
      for (const it of L.items)
        if (it.leaf.on) {
          if (it.leaf.kind === 'card') v.es++;
          else v.cu++;
          if (it.leaf.legend) v.ls++;
        }
      this.sayHello('#f97316', `${dayName(L.days[0])} – ${dayName(L.days[2])}`, `${v.es.toLocaleString('en-SG')} explorers have grown the tree`, `${v.cu.toLocaleString('en-SG')} careers unlocked on phones · ${v.ls} Legendary · one root, ∞ possibilities`);
    }
    if (e > LAPSE.end + LAPSE.hold) {
      // make sure every leaf is back on
      for (const it of L.items) it.leaf.on = true;
      for (const { j } of this.jobs) this.recount(j);
      this.lapse = null;
      this.curDay = this.today;
      this.clock.classList.remove('on');
      this.hello.classList.remove('on');
      this.onLapseStats(null);
      const waiting = this.pendingLapse;
      this.pendingLapse = [];
      for (const gr of waiting) this.addLeaf(gr);
      this.onLapseDone();
    }
    return [gT, gB];
  }

  private draw(_t: number) {
    if (!this.alive) return;
    this.raf = requestAnimationFrame((t) => this.draw(t));
    if (this.paused && this.pausedDrawn) return;
    this.pausedDrawn = this.paused;
    const now = this.vnow();
    const g = this.mainG;
    this.g = g;
    g.clearRect(0, 0, W, H);
    const [gT, gB] = this.lapse ? this.lapseStep(now) : [1, 1];
    const pulse = 0.55 + 0.25 * Math.sin(now / 700);
    // the roots: the same light tubes as the limbs
    for (const d of this.roots) {
      const w0 = Math.max(3, d.w + 3);
      ribbon(g, d.path.pts, w0 + 12, 4);
      g.fillStyle = rgba(d.c, 0.1 + pulse * 0.08);
      g.fill();
      ribbon(g, d.path.pts, w0, 1.5);
      g.fillStyle = shade(d.c, 0.55);
      g.fill();
      polyline(g, d.path.pts);
      g.strokeStyle = shade(d.c, 1.2 + pulse * 0.3);
      g.lineWidth = 1.6;
      g.stroke();
    }
    // The branches rarely change, so they live on their own canvas and are redrawn only when needed.
    const tot = this.nodes.map((n) => n.jobs.reduce((a, j) => a + j.n, 0)).join(',');
    const still = !this.lapse && this.focusAmt < 0.01 && gT >= 1;
    const key = still ? tot : '';
    if (!still || key !== this.cacheKey) {
      this.cacheKey = key;
      this.g = this.cacheG;
      this.cacheG.clearRect(0, 0, W, H);
      this.drawLimbs(gT);
      this.g = g;
    }
    // sap: light runs along the roots
    if (gT >= 1 && gB >= 1 && !this.reduce)
      for (const d of this.roots)
        for (let k = 0; k < 2; k++) {
          const t = 1 - ((now / 2400 + k * 0.5 + d.x1 / 997) % 1);
          const [x, y] = at(d.path, t);
          g.fillStyle = 'rgba(255,237,213,.95)';
          g.shadowColor = '#fdba74';
          g.shadowBlur = 12;
          g.beginPath();
          g.arc(x, y, 3, 0, 7);
          g.fill();
        }
    g.shadowBlur = 0;
    if (gB > 0) for (const n of this.nodes) for (const j of n.jobs) this.drawTwig(n, j, gB, now);
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      const a = 1 - (now - f.t) / 700;
      if (a <= 0) {
        this.flashes.splice(i, 1);
        continue;
      }
      g.shadowColor = '#fff';
      g.shadowBlur = 16;
      g.strokeStyle = f.gold ? `rgba(251,191,36,${a})` : `rgba(255,255,255,${a})`;
      g.lineWidth = 5;
      strokePath(g, f.n.trunk);
      g.stroke();
      strokePath(g, f.j.path);
      g.stroke();
    }
    g.shadowBlur = 0;
    this.focusAmt += ((this.fly ? 1 : 0) - this.focusAmt) * 0.08;
    if (!this.fly && this.focusAmt < 0.01) this.focusOn = null;
    // shoots: new careers keep growing off the top of the screen
    const shootsOn = !this.lapse || gB >= 1;
    g.globalAlpha = 1 - 0.75 * this.focusAmt;
    for (let i = this.shoots.length - 1; i >= 0; i--) {
      const s = this.shoots[i];
      const e = (now - s.t0) / s.life;
      if (e > 1) {
        s.label.el.remove();
        this.pins.delete(s.label);
        this.shoots.splice(i, 1);
        continue;
      }
      const grow = Math.min(1, e * 1.8);
      const fade = e > 0.8 ? (1 - e) / 0.2 : 1;
      const [lx, ly] = at(s.path, s.at);
      s.label.wx = lx;
      s.label.wy = ly;
      s.label.el.classList.toggle('on', shootsOn && grow > s.at && e < 0.8);
      if (!shootsOn) continue;
      g.strokeStyle = rgba(s.c, 0.45 * fade);
      g.lineWidth = 2;
      g.setLineDash([4, 6]);
      strokePath(g, s.path, grow);
      g.stroke();
      g.setLineDash([]);
      const [tx, ty] = at(s.path, grow);
      dot(g, tx, ty, 3.5, rgba(s.c, fade));
    }
    g.globalAlpha = 1;
    if (gB >= 1) {
      this.drawLeaves(now);
      this.drawBlooms(now);
    }
    // sparks: each runs up a trunk strand and on up one branch, always on the drawn path
    g.globalAlpha = 1 - 0.75 * this.focusAmt;
    if (gT >= 1)
      for (const sp of this.sparks) {
        if (!this.reduce && !this.paused) sp.p += 0.007;
        if (sp.p >= 2) {
          sp.p = 0;
          sp.n = this.nodes[(Math.random() * 5) | 0];
          sp.j = (Math.random() * 5) | 0;
        }
        if (sp.p >= 1 && gB < 1) continue;
        const [x, y] = sp.p < 1 ? at(sp.n.trunk, sp.p) : at(sp.n.jobs[sp.j].path, sp.p - 1);
        g.fillStyle = '#fff';
        g.shadowColor = sp.n.t.colour;
        g.shadowBlur = 14;
        g.beginPath();
        g.arc(x, y, 4, 0, 7);
        g.fill();
      }
    g.shadowBlur = 0;
    g.globalAlpha = 1;
    this.flightStep(now);
    this.apply(this.cam);
  }
}
