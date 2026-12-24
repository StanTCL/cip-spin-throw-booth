import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { Lock } from 'lucide-react';
import { decodeCard } from './code';
import { EDITIONS, type Edition } from './edition';
import { loadProgress } from './battle/progress';
import { TRACKS, type TrackId } from './roles';

/**
 * Diploma badges (the card website, Diplomas tab), each in two tiers:
 *  - a diploma (DTECH, DAAA, DCDF, DECM, DFT): the badge (silver) for collecting all 5 of its
 *    careers (booth cards, quiz or packs); the master badge (gold) for all 5 at Epic or better
 *    (booth rarity or upgraded in Missions);
 *  - CIP: the badge for all 25 careers, the master badge for all 25 at Epic or better.
 * Each badge has a front and a back (./level_upIT, silver or gold), and flips when earned or tapped.
 * Kept on this phone only (no database).
 */

export type BadgeId = TrackId | 'cip';
export type Tier = 0 | 1 | 2; // none, silver, gold
export const BADGE_IDS: BadgeId[] = ['it', 'ai', 'cyber', 'cloud', 'fintech', 'cip'];

const FILE: Record<BadgeId, string> = { it: 'dtech', ai: 'daaa', cyber: 'dcdf', cloud: 'decm', fintech: 'dft', cip: 'cip' };
const base = `${import.meta.env.BASE_URL}cards/`;
/**
 * The front picture for a tier. The art supplied: silver diploma badges and the gold CIP badge.
 * Gold diploma badges (badge-dtech-gold.webp…) and a silver CIP badge (badge-cip-silver.webp) are
 * used when added; until then the other picture is shown with a gold or silver wash.
 */
const SUPPLIED: Record<BadgeId, 'silver' | 'gold'> = { it: 'silver', ai: 'silver', cyber: 'silver', cloud: 'silver', fintech: 'silver', cip: 'gold' };
const frontFile = (id: BadgeId, tier: 'silver' | 'gold') => (SUPPLIED[id] === tier ? `${base}badge-${FILE[id]}.webp` : `${base}badge-${FILE[id]}-${tier}.webp`);
const frontFallback = (id: BadgeId) => `${base}badge-${FILE[id]}.webp`;
const back = (tier: 'silver' | 'gold') => `${base}badge-back-${tier}.webp`;

export const badgeName = (id: BadgeId) => (id === 'cip' ? 'CIP' : TRACKS[id].abbr);
export const badgeColour = (id: BadgeId) => (id === 'cip' ? '#fde047' : TRACKS[id].colour);
const GOLD = '#fde047';
const tierName = (t: Tier) => (t === 2 ? 'gold' : 'silver');

/**
 * Founding Collection (2026): these are permanent, versioned badge requirements.
 *
 * DO NOT derive existing badge requirements from ROLES. Adding careers in later
 * expansions must never revoke an earned 5-career diploma or 25-career CIP badge.
 * Future collection badges should have their own IDs and requirement sets.
 *
 * IDs are immutable even if a career's title/content receives an owner correction.
 * CIP Student (battle starter, roleId 0) and future collectible CIP Intern (101)
 * are outside this founding-career achievement set.
 */
export const FOUNDING_BADGE_ROLE_IDS: Record<BadgeId, readonly number[]> = {
  it: [1, 2, 3, 4, 5],
  ai: [6, 7, 8, 9, 10],
  cyber: [11, 12, 13, 14, 15],
  cloud: [16, 17, 18, 19, 20],
  fintech: [21, 22, 23, 24, 25],
  cip: Array.from({ length: 25 }, (_, i) => i + 1),
};

/** Stable founding-career requirements; never expands when ROLES grows. */
const careersOf = (id: BadgeId): readonly number[] => FOUNDING_BADGE_ROLE_IDS[id];

export interface BadgeState {
  tier: Tier;
  /** Careers collected / at Epic or better, out of `total`. */
  have: number;
  epic: number;
  total: number;
}

/** Every badge's tier and progress for this collection. */
export function badgeStates(list: { c: string }[], explored: number[], upgrades: Partial<Record<number, Edition>> = loadProgress().upgrades): Record<BadgeId, BadgeState> {
  const have = new Set<number>(explored);
  const best = new Map<number, number>();
  const rank = (e: Edition) => EDITIONS.indexOf(e);
  for (const { c } of list) {
    const d = decodeCard(c);
    if (!d) continue;
    have.add(d.roleId);
    best.set(d.roleId, Math.max(best.get(d.roleId) ?? -1, rank(d.edition)));
  }
  for (const [id, e] of Object.entries(upgrades)) if (e) best.set(Number(id), Math.max(best.get(Number(id)) ?? -1, rank(e)));
  const out = {} as Record<BadgeId, BadgeState>;
  for (const id of BADGE_IDS) {
    const cs = careersOf(id);
    const n = cs.filter((careerId) => have.has(careerId)).length;
    const epic = cs.filter((careerId) => have.has(careerId) && (best.get(careerId) ?? -1) >= rank('epic')).length;
    out[id] = { have: n, epic, total: cs.length, tier: epic === cs.length ? 2 : n === cs.length ? 1 : 0 };
  }
  return out;
}

/** Careers at Epic or better (all 25). An upgraded career is always one the player has. */
export const epicCareers = (list: { c: string }[], upgrades: Partial<Record<number, Edition>> = loadProgress().upgrades) =>
  badgeStates(list, Object.keys(upgrades).map(Number), upgrades).cip.epic;

/** The badges earned at any tier (silver or gold). */
export function earnedBadges(list: { c: string }[], explored: number[], upgrades?: Partial<Record<number, Edition>>): Set<BadgeId> {
  const st = badgeStates(list, explored, upgrades);
  return new Set(BADGE_IDS.filter((b) => st[b].tier > 0));
}

const SEEN = 'cipBadgesSeen';
function seen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) || '[]');
    return Array.isArray(v) ? v.map((x: string) => (x.includes(':') ? x : `${x}:silver`)) : [];
  } catch {
    return [];
  }
}
function markSeen(key: string) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...new Set([...seen(), key])]));
  } catch {
    /* ignore */
  }
}

/** The badge's outline (a hexagon, point up) within its square picture. */
const HEX = 'polygon(50% 0.6%, 94.2% 25.6%, 94.2% 74.4%, 50% 99.4%, 5.8% 74.4%, 5.8% 25.6%)';
/** Edge thickness (share of the badge's width) and how many layers draw it. */
const EDGE = 0.05;
const EDGE_LAYERS = 10;

const CSS = `
@keyframes bd-in { 0% { transform: scale(.2) rotateY(-540deg); opacity: 0 } 70% { transform: scale(1.06) rotateY(12deg); opacity: 1 } 100% { transform: scale(1) rotateY(0) } }
@keyframes bd-shine { 0% { transform: translateX(-140%) skewX(-20deg) } 100% { transform: translateX(240%) skewX(-20deg) } }
@keyframes bd-rays { to { transform: rotate(360deg) } }
@keyframes bd-fade { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
@keyframes bd-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
`;

/** A badge's front for a tier: its own art when there is some, else the other tier's art with a wash. */
const BadgeFront: React.FC<{ id: BadgeId; tier: 'silver' | 'gold'; dim?: boolean; className?: string; style?: React.CSSProperties }> = ({ id, tier, dim, className, style }) => {
  const [fallback, setFallback] = useState(SUPPLIED[id] !== tier && missing.has(`${id}-${tier}`));
  const src = fallback ? frontFallback(id) : frontFile(id, tier);
  const wash = fallback && !dim;
  return (
    <span className={`relative block ${className ?? ''}`} style={style}>
      <img
        src={src}
        alt=""
        draggable={false}
        className="w-full h-full block"
        onError={() => {
          missing.add(`${id}-${tier}`);
          setFallback(true);
        }}
        style={dim ? { filter: 'grayscale(1) brightness(.4)', opacity: 0.75 } : undefined}
      />
      {wash && (
        <span
          className="absolute inset-0 pointer-events-none"
          style={{
            clipPath: HEX,
            WebkitClipPath: HEX,
            mixBlendMode: tier === 'gold' ? 'overlay' : 'color',
            background: tier === 'gold' ? 'linear-gradient(135deg, #fef08a, #f59e0b 50%, #b45309)' : '#cbd5e1',
            opacity: tier === 'gold' ? 0.85 : 1,
          }}
        />
      )}
    </span>
  );
};
/** Tier pictures not supplied yet (so the fallback is used straight away next time). */
const missing = new Set<string>();

/** A badge, small (for the shelf). Not earned: dark and locked. */
export const BadgeIcon: React.FC<{ id: BadgeId; tier: Tier; size?: number; onClick?: () => void }> = ({ id, tier, size = 56, onClick }) => (
  <button
    onClick={onClick}
    data-badge={id}
    data-tier={tier}
    className="relative flex flex-col items-center gap-1 active:scale-95 transition-transform"
    aria-label={`${badgeName(id)} ${tier === 2 ? 'master badge' : 'badge'}${tier === 0 ? ' (not earned yet)' : ''}`}
  >
    <span className="relative inline-flex" style={{ width: size, height: size }}>
      {tier > 0 && <span className="absolute -inset-2 rounded-full" style={{ background: `radial-gradient(circle, ${tier === 2 ? GOLD : badgeColour(id)}${tier === 2 ? '77' : '55'}, transparent 68%)` }} />}
      <BadgeFront id={id} tier={tier === 2 ? 'gold' : 'silver'} dim={tier === 0} className="relative" style={{ width: size, height: size }} />
    </span>
    {tier === 0 && <Lock className="absolute top-[28%] w-4 h-4 text-slate-300" strokeWidth={2.6} />}
    <span className="text-[10px] font-black tracking-wide leading-none" style={{ color: tier ? badgeColour(id) : '#64748b', filter: tier ? 'brightness(1.25)' : undefined }}>
      {badgeName(id)}
    </span>
    {tier === 2 && (
      <span
        className="rounded px-1 text-[8px] font-black uppercase leading-[11px] text-slate-950"
        style={{ background: tier === 2 ? 'linear-gradient(90deg,#fef08a,#f59e0b)' : 'linear-gradient(90deg,#f1f5f9,#94a3b8)' }}
      >
        Master
      </span>
    )}
  </button>
);

/**
 * A badge, big, full screen: spins in and flips (front: the diploma, back: ./level_upIT).
 * `celebrate`: just earned (title, confetti). Tap the badge to flip it.
 */
export const BadgeView: React.FC<{ id: BadgeId; state: BadgeState; celebrate?: boolean; onClose: () => void }> = ({ id, state, celebrate, onClose }) => {
  const [flipped, setFlipped] = useState(false);
  const size = Math.min(300, Math.round(window.innerWidth * 0.72));
  const tier = state.tier;
  const earned = tier > 0;
  const metal = tier === 2 ? 'gold' : 'silver';
  const colour = tier === 2 ? GOLD : id === 'cip' ? '#e2e8f0' : badgeColour(id);
  useEffect(() => {
    if (!celebrate) return;
    const t = window.setTimeout(() => {
      confetti({ particleCount: tier === 2 ? 220 : 130, spread: 100, startVelocity: 45, origin: { y: 0.42 }, colors: [colour, '#ffffff', '#f97316', '#fde047'] });
      navigator.vibrate?.([40, 40, 40, 40, 160]);
    }, 1300);
    // Show the back during the spin-in, then settle on the front.
    setFlipped(true);
    const f = window.setTimeout(() => setFlipped(false), 900);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(f);
    };
  }, [celebrate, id, colour]);
  const careers = id === 'cip' ? 25 : 5;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-5 px-6 text-white text-center select-none" role="dialog" aria-label={`${badgeName(id)} badge`}>
      <style>{CSS}</style>
      <div className="absolute inset-0 bg-slate-950/[.96]" onClick={onClose} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(circle at 50% 42%, ${colour}40, transparent 60%)` }} />
      {celebrate && (
        <p className="relative text-[13px] font-black uppercase tracking-[0.3em]" style={{ color: colour, animation: 'bd-fade 400ms ease-out both' }}>
          {tier === 2 ? 'Master badge earned!' : 'Badge earned!'}
        </p>
      )}
      <div className="relative" style={{ width: size, height: size }}>
        {/* Light rays behind */}
        {earned && (
          <div
            className="absolute pointer-events-none rounded-full"
            style={{
              inset: -size * 0.35,
              background: `repeating-conic-gradient(${colour}2e 0deg 8deg, transparent 8deg 22deg)`,
              maskImage: 'radial-gradient(circle, #000 30%, transparent 70%)',
              WebkitMaskImage: 'radial-gradient(circle, #000 30%, transparent 70%)',
              animation: 'bd-rays 20s linear infinite',
            }}
          />
        )}
        {/* Soft round glow behind (not a filter on the picture: phones draw that as a square) */}
        {earned && <div className="absolute pointer-events-none rounded-full" style={{ inset: -size * 0.12, background: `radial-gradient(circle, ${colour}66 0%, ${colour}22 45%, transparent 70%)` }} />}
        <button data-badge-flip onClick={() => setFlipped((f) => !f)} className="absolute inset-0" style={{ perspective: size * 4 }} aria-label="Turn the badge over">
          <div
            className="relative w-full h-full"
            style={{ transformStyle: 'preserve-3d', animation: celebrate ? 'bd-in 1400ms cubic-bezier(.2,.9,.3,1) both' : 'bd-float 3s ease-in-out infinite' }}
          >
            <div className="relative w-full h-full transition-transform duration-700" style={{ transformStyle: 'preserve-3d', transform: `rotateY(${flipped ? 180 : 0}deg)` }}>
              {/* The metal edge: thin hexagon layers stacked between the two faces */}
              {Array.from({ length: EDGE_LAYERS }, (_, i) => {
                const t = size * EDGE;
                const z = -t / 2 + (t * (i + 0.5)) / EDGE_LAYERS;
                return (
                  <div
                    key={`e${i}`}
                    className="absolute inset-0"
                    style={{
                      clipPath: HEX,
                      WebkitClipPath: HEX,
                      background: !earned ? '#1e293b' : tier === 2 ? 'linear-gradient(90deg, #92400e, #fde047 45%, #d97706)' : 'linear-gradient(90deg, #475569, #e2e8f0 45%, #94a3b8)',
                      transform: `translateZ(${z}px)`,
                    }}
                  />
                );
              })}
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: `${i ? 'rotateY(180deg) ' : ''}translateZ(${(size * EDGE) / 2 + 0.5}px)` }}
                >
                  {i === 0 ? (
                    <BadgeFront id={id} tier={metal} dim={!earned} className="w-full h-full" />
                  ) : (
                    <img src={back(metal)} alt="" draggable={false} className="w-full h-full" style={earned ? undefined : { filter: 'grayscale(1) brightness(.45)' }} />
                  )}
                  {earned && (
                    <div className="absolute inset-0 pointer-events-none overflow-hidden" style={{ clipPath: HEX, WebkitClipPath: HEX }}>
                      <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent" style={{ animation: 'bd-shine 3s ease-in-out infinite' }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </button>
      </div>
      <div className="relative flex flex-col items-center gap-1" style={{ animation: 'bd-fade 400ms 500ms ease-out both' }}>
        <p className="text-2xl font-black italic uppercase tracking-tight" style={{ color: earned ? colour : '#cbd5e1', filter: earned ? 'brightness(1.2)' : undefined }}>
          {badgeName(id)} {tier === 2 ? 'master badge' : 'badge'}
        </p>
        <p className="text-[13px] font-bold text-slate-300 max-w-xs leading-snug">
          {(() => {
            const what = id === 'cip' ? 'all 25 careers of the Common ICT Programme' : `all 5 careers of the ${TRACKS[id].diploma}`;
            if (tier === 2) return `Every one of ${what}, at Epic or better. You're a master!`;
            if (tier === 1) return `You met ${what}. Next: get them all to Epic or better (upgrade them in Missions) for the ${badgeName(id)} master badge. Epic so far: ${state.epic}/${state.total}.`;
            return `Collect ${what} for the ${badgeName(id)} badge (${state.have}/${state.total}). Then get them all to Epic or better for the master badge.`;
          })()}
        </p>
        <p className="text-[11px] font-bold text-slate-500 mt-1">Tap the badge to turn it over</p>
      </div>
      <button onClick={onClose} className="relative rounded-full bg-white/10 px-6 py-2.5 text-[13px] font-black uppercase tracking-wider active:bg-white/20" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.15)', animation: 'bd-fade 400ms 700ms ease-out both' }}>
        {celebrate ? 'Awesome!' : 'Close'}
      </button>
    </div>,
    document.body,
  );
};

/** The badge shelf for the Diplomas tab: tap a badge to see it big and turn it over. */
export const BadgeShelf: React.FC<{ list: { c: string }[]; explored: number[] }> = ({ list, explored }) => {
  const st = badgeStates(list, explored);
  const [view, setView] = useState<BadgeId | null>(null);
  const silver = BADGE_IDS.filter((b) => st[b].tier >= 1).length;
  const gold = BADGE_IDS.filter((b) => st[b].tier === 2).length;
  return (
    <div className="rounded-3xl p-3 flex flex-col gap-2" style={{ background: 'rgba(255,255,255,.04)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Diploma badges</p>
        <p className="text-[11px] font-black tabular-nums">
          <span className="text-slate-200">Badges {silver}/6</span> · <span className="text-amber-300">Master {gold}/6</span>
        </p>
      </div>
      <div className="grid grid-cols-6 gap-1 items-start">
        {BADGE_IDS.map((b) => (
          <BadgeIcon key={b} id={b} tier={st[b].tier} size={50} onClick={() => setView(b)} />
        ))}
      </div>
      <p className="text-[11px] font-bold text-slate-500 leading-snug">
        Badge: collect every career of a diploma (or all 25 for CIP). Master badge: get them all to Epic or better.
      </p>
      {view && <BadgeView id={view} state={st[view]} onClose={() => setView(null)} />}
    </div>
  );
};

/**
 * Watches the collection: a badge tier just earned (not celebrated on this phone yet) gets its
 * moment, wherever the player is. Silver before gold, CIP last. Mount once (the collection).
 */
export const BadgeCelebrations: React.FC<{ list: { c: string }[]; explored: number[] }> = ({ list, explored }) => {
  const st = badgeStates(list, explored);
  const [queue, setQueue] = useState<{ id: BadgeId; tier: Tier }[]>([]);
  const key = BADGE_IDS.map((b) => st[b].tier).join('');
  useEffect(() => {
    const done = seen();
    const due: { id: BadgeId; tier: Tier }[] = [];
    for (const t of [1, 2] as Tier[]) for (const b of BADGE_IDS) if (st[b].tier >= t && !done.includes(`${b}:${tierName(t)}`)) due.push({ id: b, tier: t });
    // A tier skipped straight to gold: show just the gold moment, and count silver as seen.
    const out = due.filter((d) => !(d.tier === 1 && st[d.id].tier === 2));
    for (const d of due) if (d.tier === 1 && st[d.id].tier === 2) markSeen(`${d.id}:silver`);
    setQueue(out);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = queue[0];
  if (!now) return null;
  return (
    <BadgeView
      key={`${now.id}:${now.tier}`}
      id={now.id}
      state={{ ...st[now.id], tier: now.tier }}
      celebrate
      onClose={() => {
        markSeen(`${now.id}:${tierName(now.tier)}`);
        setQueue((q) => q.slice(1));
      }}
    />
  );
};
