import { Edition, EDITION_STYLE } from '../edition';
import { thumbSources } from '../HoloCard';
import { roleById } from '../roles';

/**
 * The TV's idle card gallery: 300 cards on a huge see-through sphere, so close that its round
 * edge never shows. It drifts in slow zig-zags; near cards are sharp, far ones smaller, dimmer and
 * blurred, and a strong wide lens magnifies the middle of the screen. Each card wears its edition's
 * frame (Rare and up shimmer).
 *
 * A new card: the page shows it big as the holo card (in focusEl); the sphere turns to the
 * oldest card's place, that card fades away, the holo card shrinks into the gap and lands with a
 * ripple through the cards around it. The sphere never grows past 300.
 *
 * Drawn on a 1920 × 1080 stage (scaled by the page). Plain DOM: React only places the stage.
 */

export interface SphereCard {
  /** The card's word code (or a made-up key for the careers showcase). */
  key: string;
  roleId: number;
  edition: Edition;
}

type V3 = [number, number, number];
interface Slot {
  card: SphereCard;
  el: HTMLDivElement;
  p: V3;
  blur: number;
  hiddenUntil: number;
}

export const SPHERE_SIZE = 300;
const R = 1500;
const CAM = 2050;
const LENS = 1000;
const LENS_AMT = 0.8; // strong wide lens
const CX = 960;
const CY = 560;

const norm = ([x, y, z]: V3): V3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
/** Points spread evenly over a sphere. */
export const fib = (i: number, n: number): V3 => {
  const gr = Math.PI * (3 - Math.sqrt(5));
  const y = 1 - ((i + 0.5) / n) * 2;
  const r = Math.sqrt(1 - y * y);
  const th = gr * i;
  return [Math.cos(th) * r, y, Math.sin(th) * r];
};
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
/** The sphere's turning speed wanders left, right, up and down: slow zig-zags. */
const wanderV = (t: number): [number, number] => [0.00011 * Math.sin(t / 5300) + 0.00006 * Math.sin(t / 2100 + 1), 0.00006 * Math.sin(t / 4300 + 2) + 0.00004 * Math.sin(t / 1700)];

/**
 * Which cards fill the sphere's places: the newest 300, repeated round if there are fewer.
 * Oldest first (the first one is the next to be replaced).
 */
export function fillSlots<T>(newestFirst: T[], n = SPHERE_SIZE): T[] {
  if (!newestFirst.length) return [];
  const list = newestFirst.slice(0, n).reverse();
  return Array.from({ length: n }, (_, i) => list[i % list.length]);
}

export class CardSphere {
  /** The page shows the arriving card's holo card in here (the sphere moves and fades it). */
  readonly focusEl: HTMLDivElement;
  /** The new card has landed. */
  onLanded: () => void = () => {};

  private readonly stage: HTMLElement;
  private readonly space: HTMLDivElement;
  private readonly rig: HTMLDivElement;
  private slots: Slot[] = [];
  private yaw = 0;
  private pitch = 0;
  private last = performance.now();
  private steer: { t0: number; d: number; hold: number; y0: number; p0: number; y1: number; p1: number } | null = null;
  private ripple: { p: V3; t0: number; slot: Slot } | null = null;
  private focusSlot: Slot | null = null;
  private focusT = 0;
  private arriving = false;
  private paused = false;
  private raf = 0;
  private timers: number[] = [];
  private alive = true;
  private readonly reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private rot: (p: V3) => V3 = (p) => p;

  constructor(stage: HTMLElement) {
    this.stage = stage;
    stage.classList.add('tvs');
    this.space = document.createElement('div');
    this.space.className = 'tvs-space';
    this.rig = document.createElement('div');
    this.rig.className = 'tvs-rig';
    this.space.appendChild(this.rig);
    stage.appendChild(this.space);
    this.focusEl = document.createElement('div');
    this.focusEl.className = 'tvs-focus';
    stage.appendChild(this.focusEl);
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  /** The cards on the sphere, newest first. Cards that are no longer there (taken off the wall) are swapped out. */
  setCards(newestFirst: SphereCard[]) {
    if (!newestFirst.length) return;
    if (!this.slots.length) {
      fillSlots(newestFirst).forEach((c, i) => this.slots.push(this.makeSlot(c, fib(i, SPHERE_SIZE))));
      return;
    }
    const keys = new Set(newestFirst.map((c) => c.key));
    let k = 0;
    for (const s of this.slots) {
      if (keys.has(s.card.key)) continue;
      this.setSlotCard(s, newestFirst[k++ % newestFirst.length]);
    }
  }

  /** A card joins without a show (it arrived while the tree was on screen): it takes the oldest card's place. */
  push(card: SphereCard) {
    const old = this.slots.shift();
    if (!old) return;
    this.setSlotCard(old, card);
    this.slots.push(old);
  }

  get busy(): boolean {
    return this.arriving;
  }

  /**
   * A new card arrives (the page has put its holo card in focusEl). It takes the oldest card's
   * place: about 4.5 s, then it lands with a ripple. Returns false if one is still arriving.
   */
  arrive(card: SphereCard): boolean {
    if (this.arriving || !this.slots.length) return false;
    const old = this.slots.shift();
    if (!old) return false;
    if (this.paused) this.setPaused(false);
    this.arriving = true;
    const now = performance.now();
    // the oldest card fades away; the new one gets its place
    old.el.animate([{ opacity: old.el.style.opacity || '1' }, { opacity: 0 }], { duration: 1200, fill: 'forwards' });
    this.later(() => old.el.remove(), 3600);
    const o = this.makeSlot(card, old.p);
    o.hiddenUntil = Infinity;
    this.slots.push(o);
    this.focusSlot = o;
    this.focusT = now;
    const [px, py, pz] = o.p;
    const y1 = Math.atan2(-px, pz);
    const p1 = Math.atan2(py, Math.hypot(px, pz));
    const near = (a: number, ref: number) => a + Math.round((ref - a) / (Math.PI * 2)) * Math.PI * 2;
    this.later(() => {
      this.steer = { t0: performance.now(), d: 2000, hold: 4500, y0: this.yaw, p0: this.pitch, y1: near(y1, this.yaw), p1 };
    }, 1000);
    const f = this.focusEl;
    f.style.opacity = '1';
    this.space.classList.add('on');
    f.animate(
      [
        { transform: 'scale(.2) rotateY(180deg)', opacity: 0 },
        { transform: 'scale(1.05) rotateY(0)', opacity: 1, offset: 0.7 },
        { transform: 'scale(1)', opacity: 1 },
      ],
      { duration: 800, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' },
    );
    // after a few seconds the big card travels into its place, shrinking to exactly its size
    this.later(() => {
      this.space.classList.remove('on');
      const P = this.project(o.p);
      const target = (120 * P.k * 0.95) / 360;
      f.animate(
        [
          { transform: 'scale(1)', opacity: 1 },
          { transform: `translate(${P.X - CX}px,${P.Y - CY}px) scale(${target})`, opacity: 1 },
        ],
        { duration: 900, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' },
      );
      this.later(() => this.land(o), 900);
    }, 3600);
    return true;
  }

  setPaused(on: boolean) {
    this.paused = on;
  }

  destroy() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.timers.forEach((t) => window.clearTimeout(t));
    this.stage.replaceChildren();
    this.stage.classList.remove('tvs');
  }

  // ------------------------------------------------------------------

  private later(f: () => void, ms: number) {
    this.timers.push(window.setTimeout(() => this.alive && f(), ms));
  }

  private land(o: Slot) {
    o.hiddenUntil = 0;
    const f = this.focusEl;
    f.style.opacity = '0';
    f.getAnimations().forEach((a) => a.cancel());
    this.ripple = { p: o.p, t0: performance.now(), slot: o };
    const c = EDITION_STYLE[o.card.edition].colour;
    o.el.animate([{ boxShadow: `0 0 0 2px rgba(255,255,255,.8),0 0 36px 8px ${c}` }, { boxShadow: `0 0 0 2px rgba(255,255,255,.75),0 0 18px 3px ${c}` }], { duration: 900 });
    this.later(() => {
      this.arriving = false;
      this.onLanded();
    }, 600);
  }

  private makeSlot(card: SphereCard, p: V3): Slot {
    const el = document.createElement('div');
    el.className = 'tvs-card';
    this.rig.appendChild(el);
    const s: Slot = { card, el, p, blur: -1, hiddenUntil: 0 };
    this.setSlotCard(s, card);
    return s;
  }

  private setSlotCard(s: Slot, card: SphereCard) {
    s.card = card;
    const ed = EDITION_STYLE[card.edition];
    s.el.dataset.ed = card.edition;
    s.el.style.setProperty('--ed', ed.colour);
    s.el.style.setProperty('--ed2', ed.colour2);
    s.el.replaceChildren();
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    const srcs = thumbSources(roleById(card.roleId).art);
    let k = 0;
    img.onerror = () => {
      if (++k < srcs.length) img.src = srcs[k];
    };
    img.src = srcs[0];
    s.el.appendChild(img);
    if (card.edition !== 'common')
      for (const cls of ['fa', 'fb']) {
        const u = document.createElement('u'); // the foil (tv.css: one look for each grade)
        u.className = cls;
        s.el.appendChild(u);
      }
    s.el.style.animationDelay = `${-(Math.random() * 14).toFixed(1)}s`; // each card's light drifts on its own
  }

  private project(p: V3) {
    const [x0, y0, z0] = this.rot(p);
    const depth = CAM - z0 * R;
    const k = LENS / depth;
    const X0 = CX + x0 * R * k;
    const Y0 = CY - y0 * R * k;
    const dx = X0 - CX;
    const dy = Y0 - CY;
    const m = 1 + LENS_AMT * Math.exp(-(dx * dx + dy * dy) / (2 * 430 * 430)); // the middle of the screen is magnified
    return { X: CX + dx * (1 + (m - 1) * 0.35), Y: CY + dy * (1 + (m - 1) * 0.35), k: k * m, front: (z0 + 1) / 2 };
  }

  private frame(now: number) {
    if (!this.alive) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(50, now - this.last);
    this.last = now;
    if (this.paused) return;
    const st = this.steer;
    if (st) {
      const k = Math.min(1, (now - st.t0) / st.d);
      const e = ease(k);
      this.yaw = st.y0 + (st.y1 - st.y0) * e;
      this.pitch = st.p0 + (st.p1 - st.p0) * e;
      if (now - st.t0 > st.d + st.hold) this.steer = null;
    } else if (!this.reduce) {
      const [vy, vp] = wanderV(now);
      this.yaw += vy * dt;
      this.pitch += vp * dt - this.pitch * 0.0004 * dt;
    }
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    this.rot = ([x0, y0, z0]) => {
      const x1 = x0 * cy + z0 * sy;
      const z1 = -x0 * sy + z0 * cy;
      return [x1, y0 * cp - z1 * sp, y0 * sp + z1 * cp];
    };
    const rp = this.ripple;
    if (rp && now - rp.t0 > 1600) this.ripple = null;
    for (const c of this.slots) {
      let p = c.p;
      if (rp && c !== rp.slot) {
        // the ripple pushes the cards around the new one out and back
        const d = Math.acos(Math.max(-1, Math.min(1, p[0] * rp.p[0] + p[1] * rp.p[1] + p[2] * rp.p[2])));
        const age = (now - rp.t0) / 1000;
        const wave = d - age * 0.9;
        if (Math.abs(wave) < 0.25 && age < 1.6) {
          const f = Math.cos(((wave / 0.25) * Math.PI) / 2) * 0.06 * (1 - age / 1.6);
          p = norm([p[0] + (p[0] - rp.p[0]) * f, p[1] + (p[1] - rp.p[1]) * f, p[2] + (p[2] - rp.p[2]) * f]);
        }
      }
      const P = this.project(p);
      if (P.X < -200 || P.X > 2120 || P.Y < -260 || P.Y > 1340) {
        c.el.style.display = 'none';
        continue;
      }
      c.el.style.display = '';
      const blur = Math.round((1 - P.front) ** 1.3 * 8 * 2) / 2;
      if (blur !== c.blur) {
        c.blur = blur;
        c.el.style.filter = blur ? `blur(${blur}px)` : 'none';
      }
      c.el.style.opacity = now < c.hiddenUntil ? '0' : (0.18 + 0.82 * P.front ** 1.6).toFixed(2);
      c.el.style.zIndex = String(Math.round(P.front * 1000));
      c.el.style.transform = `translate(${P.X}px,${P.Y}px) scale(${(P.k * 0.95).toFixed(3)})`;
      c.el.classList.toggle('new', c === this.focusSlot && now - this.focusT < 11000);
    }
  }
}
