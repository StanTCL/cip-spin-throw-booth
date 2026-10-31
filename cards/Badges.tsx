import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { Lock } from 'lucide-react';
import { decodeCard } from './code';
import { EDITIONS, type Edition } from './edition';
import { loadProgress } from './battle/progress';
import { ROLES, TRACKS, type TrackId } from './roles';

/**
 * Diploma badges (the card website, Diplomas tab):
 *  - a silver badge for each diploma: collect all 5 of its careers (booth cards, quiz or packs);
 *  - the gold CIP badge: all five silver badges, so every career in the Common ICT Programme.
 * Each badge has a front (the diploma) and a back (./level_upIT), and flips over when earned or tapped.
 * Kept on this phone only (no database).
 */

export type BadgeId = TrackId | 'cip';
export const BADGE_IDS: BadgeId[] = ['it', 'ai', 'cyber', 'cloud', 'fintech', 'cip'];

const FILE: Record<BadgeId, string> = { it: 'dtech', ai: 'daaa', cyber: 'dcdf', cloud: 'decm', fintech: 'dft', cip: 'cip' };
const base = `${import.meta.env.BASE_URL}cards/`;
const front = (id: BadgeId) => `${base}badge-${FILE[id]}.webp`;
const back = (id: BadgeId) => `${base}badge-back-${id === 'cip' ? 'gold' : 'silver'}.webp`;

export const badgeName = (id: BadgeId) => (id === 'cip' ? 'CIP' : TRACKS[id].abbr);
export const badgeColour = (id: BadgeId) => (id === 'cip' ? '#fde047' : TRACKS[id].colour);

/** Careers at Epic or better: the best booth card of each, or the rarity it was upgraded to on this phone. */
export function epicCareers(list: { c: string }[], upgrades: Partial<Record<number, Edition>> = loadProgress().upgrades): number {
  const best = new Map<number, number>();
  const rank = (e: Edition) => EDITIONS.indexOf(e);
  for (const { c } of list) {
    const d = decodeCard(c);
    if (d) best.set(d.roleId, Math.max(best.get(d.roleId) ?? -1, rank(d.edition)));
  }
  for (const [id, e] of Object.entries(upgrades)) if (e) best.set(Number(id), Math.max(best.get(Number(id)) ?? -1, rank(e)));
  return ROLES.filter((r) => (best.get(r.id) ?? -1) >= rank('epic')).length;
}

/**
 * Which badges this collection has earned: a silver badge per diploma (all 5 careers), and the
 * gold CIP badge for all five silver badges with every one of the 25 careers at Epic or better.
 */
export function earnedBadges(list: { c: string }[], explored: number[], upgrades?: Partial<Record<number, Edition>>): Set<BadgeId> {
  const have = new Set<number>(explored);
  for (const { c } of list) {
    const d = decodeCard(c);
    if (d) have.add(d.roleId);
  }
  const got = new Set<BadgeId>();
  for (const t of Object.keys(TRACKS) as TrackId[]) if (ROLES.filter((r) => r.track === t).every((r) => have.has(r.id))) got.add(t);
  if (got.size === 5 && epicCareers(list, upgrades) === ROLES.length) got.add('cip');
  return got;
}

const SEEN = 'cipBadgesSeen';
function seen(): BadgeId[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function markSeen(id: BadgeId) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...new Set([...seen(), id])]));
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

/** A badge, small (for the shelf). Not earned: dark and locked. */
export const BadgeIcon: React.FC<{ id: BadgeId; earned: boolean; size?: number; onClick?: () => void }> = ({ id, earned, size = 56, onClick }) => (
  <button
    onClick={onClick}
    data-badge={id}
    data-earned={earned ? '1' : '0'}
    className="relative flex flex-col items-center gap-1 active:scale-95 transition-transform"
    aria-label={`${badgeName(id)} badge${earned ? '' : ' (not earned yet)'}`}
  >
    <span className="relative inline-flex" style={{ width: size, height: size }}>
      {earned && <span className="absolute -inset-2 rounded-full" style={{ background: `radial-gradient(circle, ${badgeColour(id)}55, transparent 68%)` }} />}
      <img
        src={front(id)}
        alt=""
        draggable={false}
        className="relative"
        style={{ width: size, height: size, filter: earned ? undefined : 'grayscale(1) brightness(.35)', opacity: earned ? 1 : 0.7 }}
      />
    </span>
    {!earned && <Lock className="absolute top-[28%] w-4 h-4 text-slate-300" strokeWidth={2.6} />}
    <span className="text-[10px] font-black tracking-wide" style={{ color: earned ? badgeColour(id) : '#64748b', filter: earned ? 'brightness(1.25)' : undefined }}>
      {badgeName(id)}
    </span>
  </button>
);

/**
 * A badge, big, full screen: spins in and flips (front: the diploma, back: ./level_upIT).
 * `celebrate`: just earned (title, confetti). Tap the badge to flip it.
 */
export const BadgeView: React.FC<{ id: BadgeId; earned: boolean; celebrate?: boolean; epic?: number; onClose: () => void }> = ({ id, earned, celebrate, epic, onClose }) => {
  const [flipped, setFlipped] = useState(false);
  const size = Math.min(300, Math.round(window.innerWidth * 0.72));
  const colour = badgeColour(id);
  useEffect(() => {
    if (!celebrate) return;
    const t = window.setTimeout(() => {
      confetti({ particleCount: id === 'cip' ? 220 : 130, spread: 100, startVelocity: 45, origin: { y: 0.42 }, colors: [colour, '#ffffff', '#f97316', '#fde047'] });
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
          {id === 'cip' ? 'Master badge earned!' : 'Badge earned!'}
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
                      background: !earned ? '#1e293b' : id === 'cip' ? 'linear-gradient(90deg, #92400e, #fde047 45%, #d97706)' : 'linear-gradient(90deg, #475569, #e2e8f0 45%, #94a3b8)',
                      transform: `translateZ(${z}px)`,
                    }}
                  />
                );
              })}
              {[front(id), back(id)].map((src, i) => (
                <div
                  key={i}
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: `${i ? 'rotateY(180deg) ' : ''}translateZ(${(size * EDGE) / 2 + 0.5}px)` }}
                >
                  <img src={src} alt="" draggable={false} className="w-full h-full" style={earned ? undefined : { filter: 'grayscale(1) brightness(.45)' }} />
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
          {id === 'cip' ? 'CIP master badge' : `${badgeName(id)} badge`}
        </p>
        <p className="text-[13px] font-bold text-slate-300 max-w-xs leading-snug">
          {id === 'cip'
            ? earned
              ? 'Every one of the 25 careers at Epic or better, across all five School of Infocomm diplomas. That’s mastering the Common ICT Programme!'
              : `Earn all five diploma badges, then get every one of the 25 careers to Epic or better (upgrade them in Missions).${epic !== undefined ? ` Epic so far: ${epic}/25.` : ''}`
            : earned
              ? `You met all ${careers} careers of the ${TRACKS[id].diploma}.`
              : `Collect all ${careers} careers of the ${TRACKS[id].diploma} to earn it.`}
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
  const earned = earnedBadges(list, explored);
  const epic = epicCareers(list);
  const [view, setView] = useState<BadgeId | null>(null);
  const silver = BADGE_IDS.filter((b) => b !== 'cip');
  return (
    <div className="rounded-3xl p-3 flex flex-col gap-2" style={{ background: 'rgba(255,255,255,.04)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Diploma badges</p>
        <p className="text-[11px] font-black text-slate-300 tabular-nums">
          {silver.filter((b) => earned.has(b)).length}/5 · Epic {epic}/25{earned.has('cip') ? ' · CIP ★' : ''}
        </p>
      </div>
      <div className="grid grid-cols-6 gap-1 items-end">
        {silver.map((b) => (
          <BadgeIcon key={b} id={b} earned={earned.has(b)} size={50} onClick={() => setView(b)} />
        ))}
        <BadgeIcon id="cip" earned={earned.has('cip')} size={56} onClick={() => setView('cip')} />
      </div>
      <p className="text-[11px] font-bold text-slate-500 leading-snug">Collect all 5 careers of a diploma for its silver badge. The gold CIP badge needs all five, with every career at Epic or better.</p>
      {view && <BadgeView id={view} earned={earned.has(view)} epic={epic} onClose={() => setView(null)} />}
    </div>
  );
};

/**
 * Watches the collection: a badge just earned (not celebrated on this phone yet) gets its moment,
 * wherever the player is. The gold CIP badge comes last. Mount once (the collection).
 */
export const BadgeCelebrations: React.FC<{ list: { c: string }[]; explored: number[] }> = ({ list, explored }) => {
  const earned = earnedBadges(list, explored);
  const [queue, setQueue] = useState<BadgeId[]>([]);
  const key = [...earned].join(',');
  useEffect(() => {
    const done = seen();
    setQueue(BADGE_IDS.filter((b) => earned.has(b) && !done.includes(b)));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = queue[0];
  if (!now) return null;
  return (
    <BadgeView
      key={now}
      id={now}
      earned
      celebrate
      onClose={() => {
        markSeen(now);
        setQueue((q) => q.slice(1));
      }}
    />
  );
};
