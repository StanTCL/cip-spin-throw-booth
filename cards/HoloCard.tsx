import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import './holo.css';
import { CardData, formatSerial } from './params';
import { BACK_ART, Role, roleById, Track, TRACKS } from './roles';
import { EDITION_STYLE } from './edition';
import { EXPLORER_STYLE } from './explorer';

/**
 * A collectible career card with a 3D holographic effect.
 *
 * The front is the finished career card picture (2:3, from the card production set) inside a
 * thin frame in the edition's colours; the strip under it names the edition and card number.
 * The back is the shared ./level_upIT back with the player's result in the strip. Until a
 * career's picture is approved, a placeholder in the same layout shows its text.
 *
 * - Tilts towards the pointer (mouse), under a finger (drag), or with the phone (motion
 *   sensor, after `enableGyro()`); the light layers follow the tilt.
 * - Tap (or `flip()`) turns it over: front ↔ back, with a springy turn.
 * - `spin(turns)` is the booth reveal: from face-down, several turns, landing face-up.
 * - `idle`: drifts gently by itself when nobody is touching it (booth screen).
 */

export interface HoloCardHandle {
  flip(): void;
  setFlipped(back: boolean): void;
  /** Spin `turns` full turns from face-down, ending face-up, over `ms`. Resolves when done. */
  spin(turns: number, ms: number): Promise<void>;
  /** Ask for the phone's motion sensor (iPhone needs a tap first). Resolves true if it works. */
  enableGyro(): Promise<boolean>;
}

interface Props {
  card: CardData;
  /** Card width in px; everything inside scales with it. */
  width: number;
  /** Start face-down (for the reveal). */
  startFlipped?: boolean;
  /** Drift gently by itself when not being touched. */
  idle?: boolean;
  /** Tap to flip (default on). */
  tapToFlip?: boolean;
  /**
   * Follow the phone's tilt by itself (motion sensor). Android: straight away. iPhone: Apple
   * asks once, on the first tap anywhere on the page. Without a sensor (computers), `idle` drift.
   */
  autoMotion?: boolean;
  /** An Explorer card (unlocked by the home quiz): its own frame, no rarity, no booth result. */
  explorer?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/** Where a card image may be: the smaller .webp first, then the original .png. */
export function artSources(file: string): string[] {
  const base = `${import.meta.env.BASE_URL}cards/`;
  return [`${base}${file.replace(/\.png$/, '.webp')}`, `${base}${file}`];
}

/** Card height / width (frame + 2:3 picture + strip). Keep in step with holo.css. */
export const CARD_RATIO = 1.53;

/**
 * Small pictures for lists (the phone collection): NN-thumb.webp, 240 × 360, about a tenth
 * of the full picture's size. Falls back to the full picture if there's no thumbnail.
 */
export function thumbSources(file: string): string[] {
  const base = `${import.meta.env.BASE_URL}cards/`;
  return [`${base}${file.replace(/\.png$/, '-thumb.webp')}`, ...artSources(file)];
}

const MAX_RX = 16; // deg, up/down
const MAX_RY = 22; // deg, left/right

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Placeholder figure in the track colour, used until the role's art file is added. */
const PlaceholderArt: React.FC<{ colour: string }> = ({ colour }) => (
  <svg viewBox="0 0 200 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="ph-glow" cx="50%" cy="38%" r="55%">
        <stop offset="0" stopColor={colour} stopOpacity="0.9" />
        <stop offset="1" stopColor={colour} stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ph-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e2e8f0" stopOpacity="0.95" />
        <stop offset="1" stopColor="#94a3b8" stopOpacity="0.7" />
      </linearGradient>
    </defs>
    <circle cx="100" cy="105" r="95" fill="url(#ph-glow)" />
    <circle cx="100" cy="88" r="34" fill="url(#ph-body)" />
    <path d="M38 260 C40 180 70 140 100 140 C130 140 160 180 162 260 Z" fill="url(#ph-body)" />
    <circle cx="100" cy="105" r="70" fill="none" stroke={colour} strokeOpacity="0.6" strokeWidth="2" strokeDasharray="6 8" />
  </svg>
);

/** Until the career's picture is approved: its text in the production card's layout. */
const PlaceholderFront: React.FC<{ role: Role; track: Track }> = ({ role, track }) => {
  const [name, ...rest] = role.ability.split(':');
  return (
    <div className="holo__ph">
      <div className="holo__ph-school">SCHOOL OF INFOCOMM</div>
      <div className="holo__ph-title">{role.name}</div>
      <div className="holo__ph-art">
        <PlaceholderArt colour={track.colour} />
        <div className="holo__ph-soon">Artwork coming soon</div>
      </div>
      <div className="holo__ph-does">{role.does}</div>
      <div className="holo__ph-skills">
        {role.skills.map((k) => (
          <span key={k}>{k}</span>
        ))}
      </div>
      <div className="holo__ph-ability">
        <b>{name}</b>
        {rest.length > 0 && <> · {rest.join(':').trim()}</>}
      </div>
      <div className="holo__ph-diploma">{track.diploma}</div>
    </div>
  );
};

const CardBack: React.FC = () => {
  // Lighter .webp first (the card website), then .png, then the built-in design.
  const [img, setImg] = useState(0);
  const srcs = artSources(BACK_ART);
  return (
    <div className="holo__backart">
      {img < srcs.length && <img key={img} src={srcs[img]} alt="" onError={() => setImg((i) => i + 1)} draggable={false} />}
      {img >= srcs.length && (
        <>
          <div className="holo__backtitle">./level_upIT</div>
          <div className="holo__backsub">School of Infocomm</div>
        </>
      )}
    </div>
  );
};

const HoloCard = forwardRef<HoloCardHandle, Props>(({ card, width, startFlipped = false, idle = false, tapToFlip = true, autoMotion = false, explorer = false, className, style }, ref) => {
  // Card 00 is a permanent starter, not one of the 25 collectible career roles.
  const starter = card.roleId === 0;
  const role: Role = starter ? {
    ...roleById(1), id: 0, name: 'CIP Student', art: '00.png',
    does: 'Kickstart your IT learning journey through real projects',
    skills: ['Problem Solving', 'Creativity', 'Teamwork', 'Digital Literacy'],
    ability: 'Hands on: gain valuable life experience',
  } : roleById(card.roleId);
  const track: Track = starter ? { ...TRACKS.it, colour: '#f97316', diploma: 'Common ICT Programme' } : TRACKS[role.track];
  const ed = starter ? { name: 'Starter', colour: '#f97316', colour2: '#dc2626' } : explorer ? EXPLORER_STYLE : EDITION_STYLE[card.edition];
  const [artTry, setArtTry] = useState(0);
  const artSrcs = artSources(role.art);
  const rootRef = useRef<HTMLDivElement>(null);

  // Motion state (refs: updated every frame without re-rendering).
  const m = useRef({
    rx: 0, ry: 0, px: 50, py: 50, // current
    trx: 0, try: 0, tpx: 50, tpy: 50, // targets
    flip: startFlipped ? 180 : 0, flipV: 0, flipTarget: startFlipped ? 180 : 0,
    tween: null as null | { from: number; to: number; t0: number; ms: number; done: () => void },
    pointer: false, lastInput: 0,
    gyro: null as null | { b0: number; g0: number; rx: number; ry: number },
    down: null as null | { x: number; y: number; t: number },
  });

  useImperativeHandle(ref, () => ({
    flip() {
      const s = m.current;
      s.flipTarget = Math.round(s.flipTarget / 180) * 180 + 180;
    },
    setFlipped(back: boolean) {
      const s = m.current;
      const base = Math.round(s.flipTarget / 360) * 360;
      s.flipTarget = base + (back ? 180 : 0);
    },
    spin(turns: number, ms: number) {
      return new Promise<void>((resolve) => {
        const s = m.current;
        const from = s.flip;
        // Land face-up: the next multiple of 360 at least `turns` turns away.
        const to = Math.ceil((from + turns * 360 - 1) / 360) * 360;
        s.tween = { from, to, t0: performance.now(), ms, done: resolve };
      });
    },
    async enableGyro() {
      try {
        const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
        if (DOE && typeof DOE.requestPermission === 'function') {
          const res = await DOE.requestPermission();
          if (res !== 'granted') return false;
        }
        if (!('DeviceOrientationEvent' in window)) return false;
        m.current.gyro = { b0: NaN, g0: NaN, rx: 0, ry: 0 };
        return true;
      } catch {
        return false;
      }
    },
  }));

  // Switch the motion sensor on by itself where the phone allows it.
  useEffect(() => {
    if (!autoMotion || !('DeviceOrientationEvent' in window)) return;
    const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      // iPhone: the permission has to be asked during a tap; use the first one.
      const ask = () => {
        DOE.requestPermission!()
          .then((res) => {
            if (res === 'granted') m.current.gyro = { b0: NaN, g0: NaN, rx: 0, ry: 0 };
          })
          .catch(() => {});
        document.removeEventListener('touchend', ask, true);
        document.removeEventListener('click', ask, true);
      };
      document.addEventListener('touchend', ask, true);
      document.addEventListener('click', ask, true);
      return () => {
        document.removeEventListener('touchend', ask, true);
        document.removeEventListener('click', ask, true);
      };
    }
    // Android and others: no question needed (without a sensor, no readings arrive and the card drifts).
    m.current.gyro = { b0: NaN, g0: NaN, rx: 0, ry: 0 };
  }, [autoMotion]);

  // Phone tilt: relative to how the phone is held, slowly re-centring as the hold changes.
  useEffect(() => {
    const onOrient = (e: DeviceOrientationEvent) => {
      const g = m.current.gyro;
      if (!g || e.beta === null || e.gamma === null) return;
      if (Number.isNaN(g.b0)) {
        g.b0 = e.beta;
        g.g0 = e.gamma;
      }
      g.b0 += (e.beta - g.b0) * 0.004;
      g.g0 += (e.gamma - g.g0) * 0.004;
      g.rx = clamp(-(e.beta - g.b0) * 0.8, -MAX_RX, MAX_RX);
      g.ry = clamp((e.gamma - g.g0) * 0.9, -MAX_RY, MAX_RY);
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, []);

  // Animation loop: springs for tilt and flip, writes CSS variables.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = m.current;
      const el = rootRef.current;

      // Where the card should lean: the pointer, else the phone, else idle drift, else flat.
      if (!s.pointer) {
        if (s.gyro && !Number.isNaN(s.gyro.b0)) {
          s.trx = s.gyro.rx;
          s.try = s.gyro.ry;
        } else if (idle && now - s.lastInput > 1500) {
          const t = now / 1000;
          s.trx = 7 * Math.sin(t * 0.9);
          s.try = 13 * Math.sin(t * 0.55 + 1);
        } else {
          s.trx = 0;
          s.try = 0;
        }
        s.tpx = 50 + (s.try / MAX_RY) * 45;
        s.tpy = 50 - (s.trx / MAX_RX) * 45;
      }
      const k = 1 - Math.exp(-dt * 10);
      s.rx += (s.trx - s.rx) * k;
      s.ry += (s.try - s.ry) * k;
      s.px += (s.tpx - s.px) * k;
      s.py += (s.tpy - s.py) * k;

      // Flip: a scripted reveal spin, or a spring towards the target side.
      if (s.tween) {
        const u = Math.min(1, (now - s.tween.t0) / s.tween.ms);
        const e = 1 - Math.pow(1 - u, 3);
        s.flip = s.tween.from + (s.tween.to - s.tween.from) * e;
        if (u >= 1) {
          s.flip = 0;
          s.flipTarget = 0;
          s.flipV = 0;
          const done = s.tween.done;
          s.tween = null;
          done();
        }
      } else {
        const acc = (s.flipTarget - s.flip) * 140 - s.flipV * 16;
        s.flipV += acc * dt;
        s.flip += s.flipV * dt;
      }

      if (el) {
        const hyp = clamp(Math.hypot(s.px - 50, s.py - 50) / 50, 0, 1);
        el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`);
        el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`);
        el.style.setProperty('--px', `${s.px.toFixed(1)}%`);
        el.style.setProperty('--py', `${s.py.toFixed(1)}%`);
        el.style.setProperty('--hyp', hyp.toFixed(3));
        el.style.setProperty('--nx', s.px.toFixed(1)); // the same, as plain numbers (the star glints drift by these)
        el.style.setProperty('--ny', s.py.toFixed(1));
        el.style.setProperty('--flip', `${s.flip.toFixed(2)}deg`);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [idle]);

  const aim = (e: React.PointerEvent) => {
    const r = rootRef.current?.getBoundingClientRect();
    if (!r) return;
    const x = clamp((e.clientX - r.left) / r.width, 0, 1);
    const y = clamp((e.clientY - r.top) / r.height, 0, 1);
    const s = m.current;
    s.pointer = true;
    s.lastInput = performance.now();
    s.tpx = x * 100;
    s.tpy = y * 100;
    s.try = (x - 0.5) * 2 * MAX_RY;
    s.trx = -(y - 0.5) * 2 * MAX_RX;
  };

  const release = () => {
    m.current.pointer = false;
    m.current.lastInput = performance.now();
  };

  return (
    <div
      ref={rootRef}
      className={`holo ${className ?? ''}`}
      data-edition={starter ? 'starter' : explorer ? 'uncommon' : card.edition}
      style={{ width, fontSize: width / 20, ['--ed' as string]: ed.colour, ['--ed2' as string]: ed.colour2, ['--track' as string]: track.colour, ...style }}
      onPointerMove={(e) => (e.pointerType === 'mouse' || m.current.down) && aim(e)}
      onPointerDown={(e) => {
        (e.target as Element).setPointerCapture?.(e.pointerId);
        m.current.down = { x: e.clientX, y: e.clientY, t: performance.now() };
        aim(e);
      }}
      onPointerUp={(e) => {
        const d = m.current.down;
        m.current.down = null;
        if (e.pointerType !== 'mouse') release();
        // A quick tap (not a drag) turns the card over.
        if (tapToFlip && d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10 && performance.now() - d.t < 400) {
          const s = m.current;
          if (!s.tween) s.flipTarget = Math.round(s.flipTarget / 180) * 180 + 180;
        }
      }}
      onPointerLeave={release}
      onPointerCancel={() => {
        m.current.down = null;
        release();
      }}
    >
      <div className="holo__body">
        <div className="holo__face holo__front">
          <div className="holo__frame">
            <div className="holo__pic">
              {artTry < artSrcs.length ? (
                <img key={artTry} src={artSrcs[artTry]} alt={`${role.name} card`} draggable={false} onError={() => setArtTry((i) => i + 1)} />
              ) : (
                <PlaceholderFront role={role} track={track} />
              )}
              {!starter && (
                <>
                  <span className="holo__pa" />
                  <span className="holo__pg" />
                  <span className="holo__pr" />
                </>
              )}
            </div>
            <div className="holo__strip">
              <b>{ed.name}</b>
              <span>{starter ? 'Card 00' : explorer ? 'Unlocked by quiz' : formatSerial(card.serial)}</span>
            </div>
          </div>
          {starter && <div className="holo__shine" />}
          {!starter && <span className="holo__pf" />}
          <div className="holo__glare" />
          {!starter && <span className="holo__cc" />}
        </div>
        <div className="holo__face holo__back">
          <div className="holo__frame">
            <div className="holo__pic">
              <CardBack />
            </div>
            <div className="holo__strip">
              {starter ? (
                <><span>Permanent starter card</span><span>Card 00</span></>
              ) : explorer ? (
                <>
                  <span>Explorer card</span>
                  <span>Win it at the booth</span>
                </>
              ) : (
                <>
                  <span>
                    Accuracy <b>{card.accuracy}%</b> · Quiz <b>{card.correct}/{card.questions}</b>
                  </span>
                  <span>{formatSerial(card.serial)}</span>
                </>
              )}
            </div>
          </div>
          <div className="holo__glare" />
        </div>
      </div>
    </div>
  );
});

export default HoloCard;
