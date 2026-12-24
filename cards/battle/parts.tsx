import React, { useState } from 'react';
import { thumbSources } from '../HoloCard';
import { EDITION_STYLE } from '../edition';
import { EXPLORER_STYLE } from '../explorer';
import { CAREER_INFO } from '../pathwayContent';
import { roleById, TRACKS } from '../roles';
import { Fighter, MAX_RANK, RANKS } from './engine';
import { Mission, Threat } from './missions';
import { AbilityKind, SkillType, TYPES } from './types';

/** Shared pieces for the Missions screens: animations, chips, cards, the problem's icon. */

export const CSS = `
@keyframes m-shake { 0%,100% { transform: none } 15% { transform: translateX(-9px) rotate(-4deg) } 35% { transform: translateX(8px) rotate(3deg) } 55% { transform: translateX(-5px) } 75% { transform: translateX(3px) } }
@keyframes m-flash { 0% { filter: brightness(3) saturate(0) } 100% { filter: none } }
@keyframes m-grow { 0% { transform: scale(1) } 40% { transform: scale(1.25) } 100% { transform: scale(1) } }
@keyframes m-pop { 0% { transform: translate(-50%, -50%) scale(.4); opacity: 0 } 20% { transform: translate(-50%, -50%) scale(1.3); opacity: 1 } 75% { opacity: 1 } 100% { transform: translate(-50%, -90%) scale(1); opacity: 0 } }
@keyframes m-lunge { 0% { transform: none } 40% { transform: translateY(-28px) scale(1.1) } 100% { transform: none } }
@keyframes m-in { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
@keyframes m-bounce { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-5px) } }
@keyframes m-vignette { 0% { opacity: 0 } 25% { opacity: 1 } 100% { opacity: 0 } }
@keyframes m-banner { 0% { transform: translateY(-120%) } 15%,80% { transform: none } 100% { transform: translateY(-120%) } }
@keyframes m-sweep { 0% { transform: translateX(-110%) skewX(-12deg) } 20%,75% { transform: translateX(0) skewX(-12deg) } 100% { transform: translateX(110%) skewX(-12deg) } }
@keyframes m-burst { 0% { transform: translate(-50%, -50%) scale(.2); opacity: 1 } 100% { transform: translate(-50%, -50%) scale(2.2); opacity: 0 } }
@keyframes m-boom { 0% { transform: scale(1); opacity: 1 } 100% { transform: scale(2.2) rotate(20deg); opacity: 0 } }
@keyframes m-star { 0% { transform: scale(0) rotate(-90deg); opacity: 0 } 70% { transform: scale(1.35) rotate(10deg); opacity: 1 } 100% { transform: scale(1) rotate(0); opacity: 1 } }
@keyframes m-spin-in { 0% { transform: perspective(800px) rotateY(0) scale(.5); opacity: 0 } 60% { transform: perspective(800px) rotateY(660deg) scale(1.08); opacity: 1 } 100% { transform: perspective(800px) rotateY(720deg) scale(1) } }
@keyframes m-rays { from { transform: translate(-50%, -50%) rotate(0) } to { transform: translate(-50%, -50%) rotate(360deg) } }
@keyframes m-stamp { 0% { transform: scale(3); opacity: 0 } 60% { transform: scale(.9); opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
@keyframes m-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(250,204,21,.0) } 50% { box-shadow: 0 0 22px 4px rgba(250,204,21,.6) } }
@keyframes m-round { 0% { transform: scale(.4); opacity: 0 } 18% { transform: scale(1.1); opacity: 1 } 28% { transform: scale(1) } 82% { transform: scale(1); opacity: 1 } 100% { transform: scale(1.4); opacity: 0 } }
@keyframes m-glitch { 0%,100% { transform: translate(0) rotate(0) } 20% { transform: translate(-2px, 1px) rotate(-8deg) } 40% { transform: translate(2px, -1px) rotate(6deg) } 60% { transform: translate(-1px, -1px) } 80% { transform: translate(1px, 1px) } }
@keyframes m-rainbow { 0% { background-position: 0% 50% } 100% { background-position: 200% 50% } }
@keyframes m-wobble { 0%,100% { transform: rotate(0) } 25% { transform: rotate(-3deg) } 75% { transform: rotate(3deg) } }
`;

export const ABILITY_SHORT: Record<AbilityKind, { icon: string; text: string }> = {
  strike: { icon: '💥', text: '3× hit' },
  block: { icon: '🛡️', text: 'Block next' },
  weaken: { icon: '🎯', text: '+50% ×3 hits' },
  boost: { icon: '⚡', text: 'Team +3 ×2 rounds' },
  time: { icon: '⏱️', text: '+1 round' },
};

export const threatIcon = (t: Threat) => (t.kind === 'grow' ? '📈' : t.kind === 'clock' ? '⏱️' : '😵');
export const threatShort = (t: Threat, grow?: number) => (t.kind === 'grow' ? `+${grow ?? t.amount}` : t.kind === 'clock' ? '−1 round' : 'a card busy');

const CIP_DAY = 'Tries a bit of every IT path in the Common ICT Programme, then picks the diploma that fits.';
export const dayFor = (f: Fighter) => (f.roleId ? CAREER_INFO[f.roleId]?.day ?? roleById(f.roleId).does : CIP_DAY);

export const missionColour = (m: Mission) => (m.track === 'boss' ? '#ef4444' : TRACKS[m.track].colour);
export const missionTag = (m: Mission) => (m.track === 'boss' ? 'BOSS' : TRACKS[m.track].abbr);
export const shortName = (m: Mission) => m.name.replace('BOSS: ', '');

export const btnRed = 'py-3.5 rounded-2xl bg-gradient-to-r from-red-600 to-orange-500 active:brightness-110 active:scale-[0.98] transition-transform text-sm font-black uppercase tracking-wider shadow-[0_10px_28px_-8px_rgba(249,115,22,.75)] disabled:opacity-40';
export const btnGrey = 'py-3.5 rounded-2xl bg-white/[.07] active:bg-white/15 active:scale-[0.98] transition-transform text-sm font-black uppercase tracking-wider shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)]';

export const TypeChip: React.FC<{ type: SkillType; mult?: string }> = ({ type, mult }) => (
  <span
    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider whitespace-nowrap"
    style={{ background: `${TYPES[type].colour}33`, color: TYPES[type].colour, boxShadow: `inset 0 0 0 1px ${TYPES[type].colour}66`, filter: 'brightness(1.25)' }}
  >
    {mult && <span className="text-white">{mult}</span>}
    <span aria-hidden="true">{TYPES[type].icon}</span>
    {TYPES[type].name}
  </span>
);

export const Stars: React.FC<{ n: number; size?: string; animate?: boolean }> = ({ n, size = 'text-sm', animate }) => (
  <span className={`${size} tracking-tight whitespace-nowrap inline-flex`} aria-label={`${n} of 3 stars`}>
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        className={i < n ? 'text-amber-300 drop-shadow-[0_0_10px_rgba(252,211,77,.7)]' : 'text-white/15'}
        style={animate && i < n ? { animation: `m-star 500ms ${300 + i * 350}ms cubic-bezier(.2,.9,.3,1.3) both` } : undefined}
      >
        ★
      </span>
    ))}
  </span>
);

/** Rank chevrons: Intern none, Junior 1, Senior 2, Lead 3 (gold). */
export const RankBadge: React.FC<{ rank: number; size?: number; label?: boolean }> = ({ rank, size = 14, label }) =>
  rank <= 0 && !label ? null : (
    <span className="inline-flex items-center gap-1" title={RANKS[rank]}>
      {rank > 0 && (
        <svg width={size} height={size * (0.55 + 0.35 * rank)} viewBox={`0 0 20 ${11 + 7 * rank}`} aria-hidden="true">
          {Array.from({ length: rank }, (_, i) => (
            <path key={i} d={`M2 ${10 + i * 7} L10 ${3 + i * 7} L18 ${10 + i * 7}`} fill="none" stroke={rank === MAX_RANK ? '#facc15' : '#fdba74'} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </svg>
      )}
      {label && <span className={`text-[10px] font-black uppercase tracking-wider ${rank === MAX_RANK ? 'text-yellow-300' : rank > 0 ? 'text-orange-200' : 'text-slate-500'}`}>{RANKS[rank]}</span>}
    </span>
  );

function frameColours(f: Fighter): [string, string] {
  if (f.edition === 'starter') return ['#f97316', '#dc2626'];
  if (f.edition === 'explorer') return [EXPLORER_STYLE.colour, EXPLORER_STYLE.colour2];
  return [EDITION_STYLE[f.edition].colour, EDITION_STYLE[f.edition].colour2];
}

/** The card's picture (or the default CIP Intern starter art). */
export const Art: React.FC<{ f: Fighter; className?: string; style?: React.CSSProperties }> = ({ f, className = '', style }) => {
  const [i, setI] = useState(0);
  const [c1, c2] = frameColours(f);
  const track = f.track ? TRACKS[f.track] : null;
  const srcs = f.roleId ? thumbSources(roleById(f.roleId).art) : [];
  return (
    <div className={`rounded-lg p-[3px] ${className}`} style={{ background: `linear-gradient(150deg, ${c1}, ${c2})`, ...style }}>
      <div className="relative aspect-[2/3] rounded-md overflow-hidden" style={{ background: `radial-gradient(circle at 50% 35%, ${track ? track.colour : '#f97316'}aa, #020617 75%)` }}>
        {f.roleId === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[2em] font-black italic text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-orange-400 to-amber-300 pr-1">CIP</span>
            <span className="text-[0.6em] font-black uppercase tracking-widest text-white/70">Intern</span>
          </div>
        ) : i < srcs.length ? (
          <img src={srcs[i]} alt="" draggable={false} onError={() => setI(i + 1)} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-1 text-center text-[0.7em] font-black uppercase leading-tight">{f.name}</div>
        )}
        {f.rank > 0 && (
          <span className="absolute left-1 top-1 rounded-md bg-black/70 px-1 py-0.5 leading-none">
            <RankBadge rank={f.rank} size={12} />
          </span>
        )}
      </div>
    </div>
  );
};

export const Overlay: React.FC<{ children: React.ReactNode; label: string; tint?: string }> = ({ children, label, tint }) => (
  <div className="fixed inset-0 z-40 bg-slate-950 text-white overflow-y-auto overflow-x-hidden" role="dialog" aria-label={label}>
    <style>{CSS}</style>
    {tint && <div className="fixed inset-0 pointer-events-none" style={{ background: `radial-gradient(ellipse at 50% 0%, ${tint}40, transparent 60%)` }} />}
    <div className="fixed inset-0 opacity-[0.04] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '26px 26px' }} />
    <div className="relative min-h-full max-w-md mx-auto px-4 pt-4 pb-8 flex flex-col gap-3">{children}</div>
  </div>
);

/** The problem itself: a big glowing icon. */
export const ProblemIcon: React.FC<{ m: Mission; size: number; anim?: string }> = ({ m, size, anim }) => (
  <div
    className="relative shrink-0 rounded-full flex items-center justify-center"
    style={{
      width: size,
      height: size,
      background: `radial-gradient(circle at 50% 40%, ${missionColour(m)}66, ${missionColour(m)}11 60%, transparent 72%)`,
      boxShadow: `inset 0 0 0 2px ${missionColour(m)}55`,
      animation: anim,
    }}
  >
    <span style={{ fontSize: size * 0.52, lineHeight: 1 }} aria-hidden="true">
      {m.icon}
    </span>
  </div>
);

/** A bouncing tip for the first mission. */
export const Coach: React.FC<{ text: string; onOk?: () => void }> = ({ text, onOk }) => (
  <div className="relative self-center z-20" style={{ animation: 'm-bounce 1.1s ease-in-out infinite' }}>
    <button onClick={onOk} className="rounded-2xl bg-white text-slate-950 px-4 py-2 text-[13px] font-black shadow-xl shadow-white/10 flex items-center gap-2" aria-live="polite">
      {text}
      {onOk && <span className="rounded-full bg-orange-500 text-slate-950 px-2 py-0.5 text-[10px] uppercase">OK</span>}
    </button>
    <span className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-3 h-3 bg-white rotate-45" />
  </div>
);

export const COACH_KEY = 'cipMissionsCoach2';
export function readCoach(): number {
  try {
    return localStorage.getItem(COACH_KEY) === 'done' ? 99 : 0;
  } catch {
    return 99;
  }
}
export function finishCoach() {
  try {
    localStorage.setItem(COACH_KEY, 'done');
  } catch {
    /* ignore */
  }
}

export function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}
