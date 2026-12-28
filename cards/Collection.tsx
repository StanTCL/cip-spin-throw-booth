import React, { useEffect, useRef, useState } from 'react';
import { toBlob } from 'html-to-image';
import { Brain, Compass, Gamepad2, Gem, Hexagon, Layers, Lightbulb, Share2, Star, Target, Trophy, X } from 'lucide-react';
import Quest from './Quest';
import { logPhoneUnlock } from './phoneStats';
import { dailyTick } from './battle/dailyMissions';
import { IconTile } from './battle/polish';
import { BadgeCelebrations, BadgeShelf } from './Badges';
import Missions, { DailyToast, RankBadge } from './battle/Missions';
import { loadProgress, totalStars } from './battle/progress';
import { encodeProgress, linkOutOfDate, markLinkSaved } from './battle/progressLink';
import { addExplorer, explorerCards, EXPLORER_STYLE, QUIZ_PER_DAY, quizUnlocksLeft, useQuizUnlock as countQuizUnlock } from './explorer';
import HoloCard, { HoloCardHandle, thumbSources } from './HoloCard';
import { Art } from './battle/parts';
import { makeFighter } from './battle/engine';
import { phoneKeyParam } from './ownership';
import { decodeCard } from './code';
import { Edition, EDITION_STYLE, EDITIONS } from './edition';
import { CAREER_INFO } from './pathwayContent';
import { formatSerial } from './params';
import { ROLES, roleById, TRACKS, TrackId } from './roles';

/**
 * "My collection" on the phone: every card opened on this phone, how many of the careers are
 * collected (by diploma), a picture of the whole collection to save, and a collection link
 * that brings all the cards back on another phone (or after the browser is cleared).
 */

export interface MyCard {
  c: string; // 9-character card code
  w?: string; // word code
  o?: 1; // collected on this phone (confirmed by the database)
}

/** ?m=CODE~word.CODE~word… : a whole collection in one link. */
export function collectionLink(list: MyCard[], explored: number[] = []): string {
  const m = list.map(({ c, w }) => (w ? `${c}~${w}` : c)).join('.');
  const e = explored.length ? `&e=${explored.join('.')}` : '';
  // Missions progress (stars, stages, promotions, upgrades), so master badges travel too.
  const g = encodeProgress(loadProgress());
  // The phone id that owns the cards: opening the link on another phone moves them there.
  const k = phoneKeyParam();
  return `${window.location.origin}${window.location.pathname}?m=${m}${e}${g ? `&g=${g}` : ''}${k ? `&k=${k}` : ''}`;
}

export function parseCollection(m: string): MyCard[] {
  return m
    .split('.')
    .map((part): MyCard | null => {
      const [c, w] = part.split('~');
      return decodeCard(c ?? '') ? { c: c.toUpperCase(), w: w && /^[a-z]+-[a-z]+-(\d{1,6}|[2-9]-\d{1,4})$/.test(w) ? w : undefined } : null;
    })
    .filter((x): x is MyCard => !!x);
}

/** Card 00 is always available and never changes the career count. */
const StarterMini: React.FC<{ onOpen?: () => void }> = ({ onOpen }) => {
  const body = <>
    <Art f={makeFighter(0, 'starter')} className="w-full" />
    <span className="block mt-1 text-[11px] font-bold leading-tight truncate">CIP Student</span>
    <span className="block text-[10px] font-black uppercase tracking-wider text-orange-400">Starter · Card 00</span>
  </>;
  return onOpen ? <button type="button" data-starter-card="00" aria-label="Preview CIP Student card" className="block w-full min-w-0 text-left active:scale-95 transition-transform" onClick={onOpen}>{body}</button> :
    <div data-starter-card="00" className="min-w-0">{body}</div>;
};

const StarterPreview: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const card = useRef<HoloCardHandle>(null);
  const getWidth = () => Math.max(100, Math.min(320, window.innerWidth - 48, (window.innerHeight - 180) / 1.53));
  const [width, setWidth] = useState(getWidth);
  useEffect(() => {
    const resize = () => setWidth(getWidth());
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('resize', resize); window.removeEventListener('keydown', key); };
  }, [onClose]);
  return <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label="CIP Student card preview" className="w-full max-w-md flex flex-col items-center gap-3 p-4 overflow-y-auto" style={{ maxHeight: '100dvh' }} onClick={(e) => e.stopPropagation()}>
      <div className="w-full flex items-center justify-between">
        <h2 className="text-lg font-black">CIP Student · Card 00</h2>
        <button type="button" autoFocus aria-label="Close preview" className="w-10 h-10 rounded-xl bg-white/10 font-black" onClick={onClose}>×</button>
      </div>
      <HoloCard ref={card} card={{ roleId: 0, edition: 'common', serial: 0, accuracy: 0, correct: 0, questions: 0 }} width={width} idle tapToFlip />
      <button type="button" className="py-2 px-4 rounded-xl font-black bg-white/10" onClick={() => card.current?.flip()}>Flip card</button>
      <p className="text-xs text-slate-400">Tap the card to turn it over.</p>
    </div>
  </div>;
};

const Mini: React.FC<{ entry: MyCard; href?: string }> = ({ entry, href }) => {
  const card = decodeCard(entry.c)!;
  const role = roleById(card.roleId);
  const track = TRACKS[role.track];
  const ed = EDITION_STYLE[card.edition];
  const [i, setI] = useState(0);
  const srcs = thumbSources(role.art);
  const rank = loadProgress().ranks[card.roleId] ?? 0;
  const body = (
    <>
      <div className="rounded-lg p-[3px]" style={{ background: `linear-gradient(150deg, ${ed.colour}, ${ed.colour2})` }}>
        <div className="relative aspect-[2/3] rounded-md overflow-hidden" style={{ background: `radial-gradient(circle at 50% 35%, ${track.colour}aa, #020617 75%)` }}>
          {i < srcs.length ? (
            <img src={srcs[i]} alt="" draggable={false} onError={() => setI(i + 1)} className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-2 text-center text-[11px] font-black uppercase leading-tight">{role.name}</div>
          )}
          {rank > 0 && (
            <span className="absolute left-1 top-1 rounded-md bg-black/70 px-1 py-0.5 leading-none">
              <RankBadge rank={rank} size={12} />
            </span>
          )}
        </div>
      </div>
      <span className="block mt-1 text-[11px] font-bold leading-tight truncate">{role.name}</span>
      <span className="flex items-baseline justify-between gap-1 text-[10px] font-black uppercase tracking-wider whitespace-nowrap" style={{ color: ed.colour }}>
        {ed.name} <span className="text-slate-500 font-semibold normal-case tracking-normal truncate">{formatSerial(card.serial)}</span>
      </span>
    </>
  );
  return href ? (
    <a href={href} className="block min-w-0 active:scale-95 transition-transform">
      {body}
    </a>
  ) : (
    <div className="min-w-0">{body}</div>
  );
};

/** A career unlocked at home (career quiz or a card pack): its Explorer card, or the rarity it was upgraded to. */
const ExplorerMini: React.FC<{ roleId: number }> = ({ roleId }) => {
  const role = roleById(roleId);
  const track = TRACKS[role.track];
  const up = loadProgress().upgrades[roleId];
  const look = up ? { name: EDITION_STYLE[up].name, colour: EDITION_STYLE[up].colour, colour2: EDITION_STYLE[up].colour2 } : EXPLORER_STYLE;
  const [i, setI] = useState(0);
  const srcs = thumbSources(role.art);
  return (
    <a href={`?x=${roleId}`} data-explorer-card className="block min-w-0 active:scale-95 transition-transform">
      <div className="rounded-lg p-[3px]" style={{ background: `linear-gradient(150deg, ${look.colour}, ${look.colour2})` }}>
        <div className="relative aspect-[2/3] rounded-md overflow-hidden" style={{ background: `radial-gradient(circle at 50% 35%, ${track.colour}aa, #020617 75%)` }}>
          {i < srcs.length ? (
            <img src={srcs[i]} alt="" draggable={false} onError={() => setI(i + 1)} className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-2 text-center text-[11px] font-black uppercase leading-tight">{role.name}</div>
          )}
        </div>
      </div>
      <span className="block mt-1 text-[11px] font-bold leading-tight truncate">{role.name}</span>
      <span className="flex items-baseline justify-between gap-1 text-[10px] font-black uppercase tracking-wider whitespace-nowrap" style={{ color: look.colour }}>
        {look.name}
      </span>
    </a>
  );
};

/** Each diploma: its abbreviation, five dots (careers collected) and a count, all lined up.
 *  Tap a row to see its careers: the ones you have, and what the others do. */
const DiplomaMap: React.FC<{ list: MyCard[]; explored?: number[] }> = ({ list, explored = [] }) => {
  const best = new Map<number, Edition>();
  for (const { c } of list) {
    const d = decodeCard(c)!;
    const had = best.get(d.roleId);
    if (!had || EDITIONS.indexOf(d.edition) > EDITIONS.indexOf(had)) best.set(d.roleId, d.edition);
  }
  const [open, setOpen] = useState<TrackId | null>(null);
  return (
    <div className="w-full flex flex-col gap-1">
      {(Object.keys(TRACKS) as TrackId[]).map((t) => {
        const tr = TRACKS[t];
        const careers = ROLES.filter((r) => r.track === t);
        const n = careers.filter((r) => best.has(r.id) || explored.includes(r.id)).length;
        const isOpen = open === t;
        return (
          <div key={t} className="rounded-xl" style={isOpen ? { background: 'rgba(255,255,255,0.04)' } : undefined}>
            <button
              onClick={() => setOpen(isOpen ? null : t)}
              className="w-full grid items-center gap-3 px-2 py-1.5 text-left"
              style={{ gridTemplateColumns: '3.6rem auto 1fr auto' }}
              aria-expanded={isOpen}
            >
              <b className="text-[13px] font-black tracking-wide" style={{ color: tr.colour, filter: 'brightness(1.25)' }}>
                {tr.abbr}
              </b>
              <span className="flex gap-1.5">
                {careers.map((r) => (
                  <i
                    key={r.id}
                    className="block w-3.5 h-3.5 rounded-full"
                    style={
                      best.has(r.id)
                        ? { background: tr.colour, boxShadow: `0 0 8px ${tr.colour}` }
                        : explored.includes(r.id)
                          ? { border: `2px solid ${tr.colour}` }
                          : { background: 'rgba(255,255,255,0.12)' }
                    }
                  />
                ))}
              </span>
              <span />
              <span className="text-[13px] font-black tabular-nums text-slate-200">
                {n}/{careers.length}
                {n === careers.length && <span className="ml-1 text-amber-300">★</span>}
              </span>
            </button>
            {isOpen && (
              <div className="px-2 pb-2 flex flex-col gap-1.5">
                <p className="text-[11px] font-bold text-slate-400">{tr.diploma}</p>
                {careers.map((r) => {
                  const ed = best.get(r.id);
                  const exp = !ed && explored.includes(r.id);
                  return (
                    <div key={r.id} className="flex items-start gap-2">
                      <span
                        className="mt-0.5 flex-shrink-0 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black"
                        style={ed ? { background: tr.colour, color: '#0f172a' } : exp ? { border: `2px solid ${tr.colour}`, color: tr.colour } : { border: '1px dashed rgba(255,255,255,0.3)', color: '#64748b' }}
                      >
                        {ed || exp ? '✓' : '?'}
                      </span>
                      <span className="min-w-0 text-[12px] leading-snug">
                        <b className={ed || exp ? 'text-white' : 'text-slate-400'}>{r.name}</b>
                        {exp ? (
                          <span className="ml-1.5 text-[10px] font-black uppercase tracking-wider" style={{ color: EXPLORER_STYLE.colour }}>
                            Explorer
                          </span>
                        ) : ed ? (
                          <span className="ml-1.5 text-[10px] font-black uppercase tracking-wider" style={{ color: EDITION_STYLE[ed].colour }}>
                            {EDITION_STYLE[ed].name}
                          </span>
                        ) : (
                          <span className="block text-slate-500">{CAREER_INFO[r.id]?.day}</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      <p className="px-2 pt-1 text-[10px] leading-relaxed text-slate-500">
        {(Object.keys(TRACKS) as TrackId[]).map((t, i) => (
          <React.Fragment key={t}>
            {i > 0 && ' · '}
            <b className="text-slate-400">{TRACKS[t].abbr}</b> {TRACKS[t].name}
          </React.Fragment>
        ))}
      </p>
    </div>
  );
};

/** Small goals that point at the real message: try every path, like CIP's first year. */
function milestones(list: MyCard[], explored: number[] = []) {
  const cards = list.map(({ c }) => decodeCard(c)!);
  const roles = new Set([...cards.map((d) => d.roleId), ...explored]);
  const quizOnly = explored.filter((r) => !cards.some((d) => d.roleId === r)).length;
  const tracks = new Set([...roles].map((r) => roleById(r).track));
  const fullSet = (Object.keys(TRACKS) as TrackId[]).some((t) => ROLES.filter((r) => r.track === t).every((r) => roles.has(r.id)));
  const rank = Math.max(0, ...cards.map((d) => EDITIONS.indexOf(d.edition)));
  return [
    { icon: Target, name: 'First card', how: 'Play Spin & Throw', got: cards.length >= 1 },
    { icon: Compass, name: 'Path explorer', how: 'A career from all 5 diplomas, just like CIP Year 1', got: tracks.size === Object.keys(TRACKS).length },
    { icon: Star, name: 'Full set', how: 'All 5 careers of one diploma', got: fullSet },
    { icon: Gem, name: 'Epic find', how: 'An Epic or Legendary card', got: rank >= EDITIONS.indexOf('epic') },
    { icon: Trophy, name: 'Collector', how: '10 different careers', got: roles.size >= 10 },
    { icon: Lightbulb, name: 'Quiz whiz', how: 'Unlock 3 careers with the quiz on this page', got: quizOnly >= 3 },
  ];
}

const Milestones: React.FC<{ list: MyCard[]; explored?: number[] }> = ({ list, explored = [] }) => {
  const ms = milestones(list, explored);
  const got = ms.filter((m) => m.got).length;
  return (
    <div className="w-full flex flex-col gap-2">
      <p className="text-[11px] font-black uppercase tracking-[0.25em] text-slate-400">
        Milestones <span className="text-slate-500">{got}/{ms.length}</span>
      </p>
      <div className="grid grid-cols-1 gap-1.5">
        {ms.map((m) => (
          <div
            key={m.name}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 border ${m.got ? 'border-amber-400/40 bg-amber-400/10' : 'border-white/5 bg-white/[0.03]'}`}
          >
            <m.icon className={`w-5 h-5 flex-shrink-0 ${m.got ? 'text-amber-300' : 'text-slate-600'}`} />
            <span className="min-w-0 leading-tight">
              <b className={`block text-[13px] ${m.got ? 'text-white' : 'text-slate-400'}`}>{m.name}</b>
              <span className="block text-[11px] text-slate-500">{m.how}</span>
            </span>
            {m.got && <span className="ml-auto text-amber-300 text-sm font-black">✓</span>}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * The whole set at a glance: one row per diploma, its five careers side by side. Collected
 * careers show the card (its best edition, ×2 for doubles); the rest are empty "?" slots,
 * so all 25 fit on one phone screen, like a sticker album.
 */
const Album: React.FC<{ list: MyCard[]; explored?: number[]; cardUrl?: (c: string, w?: string) => string; onPeek?: (roleId: number) => void; onStarter?: () => void }> = ({ list, explored = [], cardUrl, onPeek, onStarter }) => {
  const byRole = new Map<number, { entry: MyCard; edition: Edition; n: number }>();
  for (const e of list) {
    const d = decodeCard(e.c)!;
    const had = byRole.get(d.roleId);
    if (!had) byRole.set(d.roleId, { entry: e, edition: d.edition, n: 1 });
    else {
      had.n++;
      if (EDITIONS.indexOf(d.edition) > EDITIONS.indexOf(had.edition)) Object.assign(had, { entry: e, edition: d.edition });
    }
  }
  const upgrades = loadProgress().upgrades;
  const tag = (label: string, bg: string) => (
    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded text-slate-900 text-[8px] font-black uppercase leading-[11px] whitespace-nowrap" style={{ background: bg }}>
      {label}
    </span>
  );
  return (
    <div className="w-full flex flex-col gap-2">
      <div className="grid items-center gap-1.5" style={{ gridTemplateColumns: '2.6rem repeat(5, minmax(0, 1fr))' }}>
        <b className="text-[10px] font-black text-orange-400">CIP</b>
        <div style={{ gridColumn: 'span 2', maxWidth: 120 }}><StarterMini onOpen={onStarter} /></div>
      </div>
      {(Object.keys(TRACKS) as TrackId[]).map((t) => {
        const tr = TRACKS[t];
        const careers = ROLES.filter((r) => r.track === t);
        return (
          <div key={t} className="grid items-center gap-1.5" style={{ gridTemplateColumns: '2.6rem repeat(5, minmax(0, 1fr))' }}>
            <b className="text-[10px] font-black tracking-wide leading-tight" style={{ color: tr.colour, filter: 'brightness(1.25)' }}>
              {tr.abbr}
            </b>
            {careers.map((r) => {
              const got = byRole.get(r.id);
              if (!got && explored.includes(r.id)) {
                const up = upgrades[r.id];
                const look = up ? EDITION_STYLE[up] : EXPLORER_STYLE;
                const inner = (
                  <div className="relative rounded-md p-[2px]" style={{ background: `linear-gradient(150deg, ${look.colour}, ${look.colour2})` }}>
                    <AlbumArt role={r.id} />
                    {tag(look.name, look.colour)}
                  </div>
                );
                return cardUrl ? (
                  <a key={r.id} href={`?x=${r.id}`} className="block active:scale-95 transition-transform" title={`${r.name} (Explorer)`}>
                    {inner}
                  </a>
                ) : (
                  <div key={r.id}>{inner}</div>
                );
              }
              if (!got) {
                const slot = (
                  <>
                    <span className="text-sm font-black text-slate-600">?</span>
                    <span className="text-[8px] font-bold leading-tight text-slate-500">{r.name}</span>
                  </>
                );
                const cls = 'aspect-[2/3] rounded-md border border-dashed border-white/15 bg-white/[0.03] flex flex-col items-center justify-center gap-0.5 p-0.5 text-center';
                return onPeek ? (
                  <button key={r.id} onClick={() => onPeek(r.id)} className={`${cls} active:scale-95 transition-transform`} aria-label={`${r.name}: not collected yet`}>
                    {slot}
                  </button>
                ) : (
                  <div key={r.id} className={cls}>
                    {slot}
                  </div>
                );
              }
              const up = upgrades[r.id];
              const best = up && EDITIONS.indexOf(up) > EDITIONS.indexOf(got.edition) ? up : got.edition;
              const ed = EDITION_STYLE[best];
              const inner = (
                <div className="relative rounded-md p-[2px]" style={{ background: `linear-gradient(150deg, ${ed.colour}, ${ed.colour2})`, boxShadow: best === 'epic' || best === 'legendary' ? `0 0 12px ${ed.colour}aa` : undefined }}>
                  <AlbumArt role={r.id} />
                  {tag(ed.name, ed.colour)}
                  {got.n > 1 && (
                    <span className="absolute -top-1.5 -right-1.5 px-1 rounded-full bg-white text-slate-900 text-[10px] font-black leading-[14px]">×{got.n}</span>
                  )}
                </div>
              );
              return cardUrl ? (
                <a key={r.id} href={cardUrl(got.entry.c, got.entry.w)} className="block active:scale-95 transition-transform" title={r.name}>
                  {inner}
                </a>
              ) : (
                <div key={r.id}>{inner}</div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

const AlbumArt: React.FC<{ role: number }> = ({ role }) => {
  const r = roleById(role);
  const [i, setI] = useState(0);
  const srcs = thumbSources(r.art);
  return (
    <div className="relative aspect-[2/3] rounded-[4px] overflow-hidden" style={{ background: `radial-gradient(circle at 50% 35%, ${TRACKS[r.track].colour}aa, #020617 75%)` }}>
      {i < srcs.length ? (
        <img src={srcs[i]} alt="" draggable={false} onError={() => setI(i + 1)} className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-0.5 text-center text-[8px] font-black uppercase leading-tight">{r.name}</div>
      )}
    </div>
  );
};

/** A career not collected yet: what it is, so the empty slot teaches something. */
const CareerPeek: React.FC<{ roleId: number; onClose: () => void; onQuiz: () => void; onMissions: () => void; quizLeft: number }> = ({ roleId, onClose, onQuiz, onMissions, quizLeft }) => {
  const r = roleById(roleId);
  const tr = TRACKS[r.track];
  const info = CAREER_INFO[r.id];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-label={r.name}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border-t border-white/10 bg-slate-900 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-3"
        style={{ animation: 'peek-up 260ms ease-out both' }}
      >
        <style>{'@keyframes peek-up { from { transform: translateY(40px); opacity: 0 } to { transform: none; opacity: 1 } }'}</style>
        <div className="mx-auto w-10 h-1 rounded-full bg-white/20" />
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-14 aspect-[2/3] rounded-lg border border-dashed border-white/20 flex items-center justify-center text-2xl font-black text-slate-500">?</div>
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.25em]" style={{ color: tr.colour, filter: 'brightness(1.25)' }}>
              {tr.abbr} · not collected yet
            </p>
            <h3 className="text-xl font-black leading-tight">{r.name}</h3>
            <p className="text-xs font-semibold text-slate-400">{tr.diploma}</p>
          </div>
        </div>
        {info && (
          <p className="text-sm text-slate-300 leading-snug">
            <b className="text-white">A day in the job:</b> {info.day}
          </p>
        )}
        <div className="flex flex-wrap gap-1.5">
          {r.skills.map((k) => (
            <span key={k} className="px-2 py-0.5 rounded-full text-[11px] font-bold border" style={{ borderColor: `${tr.colour}88`, background: `${tr.colour}22` }}>
              {k}
            </span>
          ))}
        </div>
        {info && (
          <p className="text-xs text-slate-400">
            <b className="text-slate-300">Where you could work:</b> {info.where}
          </p>
        )}
        {quizLeft > 0 ? (
          <button onClick={onQuiz} className="py-3 rounded-2xl bg-orange-500 active:bg-orange-400 text-slate-950 text-sm font-black uppercase tracking-wider">
            🧠 Unlock it with a quiz · {quizLeft} left today
          </button>
        ) : (
          <p className="text-center text-[12px] font-bold text-slate-400">🔒 Quiz unlocks used up today ({QUIZ_PER_DAY} more tomorrow)</p>
        )}
        <button
          data-peek-missions
          onClick={onMissions}
          className={`py-3 rounded-2xl text-sm font-black uppercase tracking-wider ${quizLeft > 0 ? 'bg-white/10 active:bg-white/20' : 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 active:opacity-80'}`}
        >
          🎮 Win it from a card pack in Missions
        </button>
        <p className="text-[11px] text-slate-500 text-center -mt-1">Or win it in a rarity edition by playing Spin &amp; Throw at the CIP booth.</p>
        <button onClick={onClose} className="py-2 text-sm font-bold text-slate-400 active:text-white">
          Close
        </button>
      </div>
    </div>
  );
};

type Tab = 'cards' | 'diplomas' | 'milestones' | 'missions';
const TAB_KEY = 'cipCollectionTab';

/** Play (Missions) opens first on each visit; the tab is remembered only within a visit. */
function readTab(): Tab {
  try {
    if (new URLSearchParams(window.location.search).get('play') === 'missions') return 'missions';
    const t = sessionStorage.getItem(TAB_KEY);
    return t === 'cards' || t === 'diplomas' || t === 'milestones' ? t : 'missions';
  } catch {
    return 'missions';
  }
}

/** The thin row at the top: the logo, stars, careers, and saving (share). */
const TopBar: React.FC<{ stars: number; careers: number; stale: boolean; onShare: () => void }> = ({ stars, careers, stale, onShare }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-[19px] font-black italic tracking-tight leading-none">
      ./level_up<span className="text-orange-400">IT</span>
    </span>
    <span className="flex items-center gap-1.5">
      <span className="flex items-center gap-1 rounded-full bg-[#141B2E] px-2.5 py-1.5 text-[13px] font-black tabular-nums" aria-label={`${stars} stars`}>
        <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" /> {stars}
      </span>
      <span className="flex items-center gap-1 rounded-full bg-[#141B2E] px-2.5 py-1.5 text-[13px] font-black tabular-nums" aria-label={`${careers} of ${ROLES.length} careers`}>
        <Layers className="w-3.5 h-3.5 text-slate-400" /> {careers}/{ROLES.length}
      </span>
      <button onClick={onShare} aria-label={stale ? 'Save my cards (your link is out of date)' : 'Save my cards'} data-share data-stale={stale || undefined} className="relative w-11 h-11 rounded-xl bg-[#141B2E] flex items-center justify-center active:bg-[#1C2540]">
        <Share2 className="w-5 h-5 text-slate-300" />
        {stale && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-orange-400 ring-2 ring-[#141B2E]" />}
      </button>
    </span>
  </div>
);

const Title: React.FC<{ list: MyCard[]; explored?: number[] }> = ({ list, explored = [] }) => {
  const booth = new Set(list.map(({ c }) => decodeCard(c)!.roleId));
  const careers = new Set([...booth, ...explored]).size;
  const home = explored.filter((id) => !booth.has(id)).length;
  const total = list.length + home;
  const best = list.reduce((b, { c }) => Math.max(b, EDITIONS.indexOf(decodeCard(c)!.edition)), 0);
  return (
    <div className="text-center">
      <p className="text-[11px] font-bold tracking-[0.3em] uppercase text-slate-400">CIP Spin &amp; Throw</p>
      <h1 className="text-[1.65rem] font-black italic uppercase tracking-tight leading-none pr-[0.15em] pb-1 text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500">
        My RP SOI Collection
      </h1>
      <p className="mt-1 text-xs font-semibold text-slate-400">
        <b className="text-white">{total}</b> {total === 1 ? 'card' : 'cards'}
        {home > 0 && list.length > 0 && <> ({list.length} from the booth)</>} · <b className="text-white">{careers}</b> of {ROLES.length} careers
        {list.length > 0 && (
          <>
            {' '}
            · best <b style={{ color: EDITION_STYLE[EDITIONS[best]].colour }}>{EDITION_STYLE[EDITIONS[best]].name}</b>
          </>
        )}
      </p>
    </div>
  );
};

/** The saved picture: everything on one sheet (title, cards, diplomas, milestones). Drawn off-screen. */
const ExportSheet = React.forwardRef<HTMLDivElement, { list: MyCard[]; explored: number[] }>(({ list, explored }, ref) => {
  const ms = milestones(list, explored);
  return (
    // The wrapper sits off-screen; the sheet inside is ordinary, so the picture copies cleanly.
    <div style={{ position: 'fixed', left: -10000, top: 0, width: 420 }} aria-hidden="true">
    <div ref={ref} className="flex flex-col gap-4 bg-slate-950 p-4 text-white" style={{ width: 420 }}>
      <Title list={list} explored={explored} />
      <Album list={list} explored={explored} />
      <p className="text-[10px] leading-relaxed text-slate-500 text-center">
        {(Object.keys(TRACKS) as TrackId[]).map((t, i) => (
          <React.Fragment key={t}>
            {i > 0 && ' · '}
            <b className="text-slate-400">{TRACKS[t].abbr}</b> {TRACKS[t].name}
          </React.Fragment>
        ))}
      </p>
      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
        {ms.map((m) => (
          <span key={m.name} className={`flex items-center gap-1 text-[11px] font-bold ${m.got ? 'text-amber-300' : 'text-slate-600'}`}>
            <m.icon className="w-3.5 h-3.5" /> {m.name}
          </span>
        ))}
      </div>
      <p className="text-[10px] font-bold tracking-[0.25em] uppercase text-slate-600 text-center">./level_upIT · School of Infocomm · Republic Polytechnic</p>
    </div>
    </div>
  );
});

export const Collection: React.FC<{ list: MyCard[]; cardUrl: (c: string, w?: string) => string; addCard?: React.ReactNode }> = ({ list, cardUrl, addCard }) => {
  const sheet = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const [exporting, setExporting] = useState(false);
  const [linkMsg, setLinkMsg] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [, setLinkTick] = useState(0);
  const [tab, setTabState] = useState<Tab>(readTab);
  const [peek, setPeek] = useState<number | null>(null);
  const [starterOpen, setStarterOpen] = useState(false);
  const [quiz, setQuiz] = useState<number | null>(null);
  const [explored, setExplored] = useState<number[]>(explorerCards);
  const [, setMissionTick] = useState(0);
  const [quizLeft, setQuizLeft] = useState(quizUnlocksLeft);
  // The career quiz: a random career you don't have yet (from the main button, or after a mission).
  const notOwned = ROLES.filter((r) => !list.some(({ c }) => decodeCard(c)?.roleId === r.id) && !explored.includes(r.id));
  const startQuiz = () => {
    if (!notOwned.length || quizLeft <= 0) return;
    setQuiz(notOwned[Math.floor(Math.random() * notOwned.length)].id);
  };
  const unlocked = React.useCallback((roleId: number) => {
    if (!explorerCards().includes(roleId)) {
      countQuizUnlock();
      logPhoneUnlock('quiz', roleId);
      dailyTick('quiz');
    }
    addExplorer([roleId]);
    setExplored(explorerCards());
    setQuizLeft(quizUnlocksLeft());
  }, []);
  // The set (all 25 at a glance) once a collection grows; every single card while it's small.
  const [view, setView] = useState<'set' | 'all'>(list.length + explored.length >= 6 ? 'set' : 'all');
  const setTab = (t: Tab) => {
    setTabState(t);
    try {
      sessionStorage.setItem(TAB_KEY, t);
    } catch {
      /* ignore */
    }
  };
  const careers = new Set([...list.map(({ c }) => decodeCard(c)!.roleId), ...explored]).size;
  // Missions progress changed since the link was saved (upgrades, stages…): nudge to save again.
  const linkStale = (list.length > 0 || explored.length > 0) && linkOutOfDate(encodeProgress(loadProgress()));
  // Careers unlocked at home (quiz or packs) that aren't booth cards: they count as cards too.
  const homeOnly = explored.filter((id) => !list.some(({ c }) => decodeCard(c)?.roleId === id));
  const ms = milestones(list, explored);

  const share = async (file: File | null, url: string, title: string) => {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (file && nav.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return 'shared';
    }
    if (!file && navigator.share) {
      await navigator.share({ url, title });
      return 'shared';
    }
    return 'none';
  };

  const savePicture = async () => {
    setSaving('busy');
    setExporting(true);
    try {
      // Let the off-screen sheet draw and its pictures load.
      await new Promise((r) => setTimeout(r, 80));
      const el = sheet.current;
      if (!el) throw new Error('no sheet');
      // Wait until every picture has loaded or fallen back to its placeholder (missing art tries
      // .webp, then .png, then shows the career name).
      for (let t = 0; t < 40; t++) {
        const imgs = [...el.querySelectorAll('img')];
        if (imgs.every((img) => img.complete && img.naturalWidth > 0)) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      const blob = await toBlob(el, {
        pixelRatio: 2,
        backgroundColor: '#020617',
        // A picture that still fails must not spoil the whole sheet.
        imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=',
      });
      if (!blob) throw new Error('no image');
      const file = new File([blob], `my-RP-SOI-collection-${list.length}.png`, { type: 'image/png' });
      if ((await share(file, '', 'My RP SOI Collection')) === 'none') {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
      setSaving('done');
    } catch (err) {
      setSaving(err instanceof DOMException && err.name === 'AbortError' ? 'idle' : 'failed');
    }
    setExporting(false);
  };

  const saveLink = async () => {
    const url = collectionLink(list, explored);
    markLinkSaved(encodeProgress(loadProgress()));
    setLinkTick((n) => n + 1);
    try {
      if ((await share(null, url, 'My RP SOI Collection')) === 'none') {
        await navigator.clipboard.writeText(url);
        setLinkMsg('Link copied. Keep it somewhere safe, like a note to yourself. Don\'t share it: it moves your cards to whoever opens it.');
      } else setLinkMsg('');
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        window.prompt('Copy your collection link:', url);
      }
    }
  };

  const tabs: { id: Tab; label: string; Icon: typeof Star; count: string }[] = [
    { id: 'missions', label: 'Play', Icon: Gamepad2, count: '' },
    { id: 'cards', label: 'Cards', Icon: Layers, count: String(list.length + homeOnly.length + 1) },
    { id: 'diplomas', label: 'Badges', Icon: Hexagon, count: '' },
    { id: 'milestones', label: 'Goals', Icon: Target, count: `${ms.filter((m) => m.got).length}/${ms.length}` },
  ];
  const btn = 'flex-1 px-3 py-3 rounded-2xl text-xs font-black uppercase tracking-wider';
  return (
    <div className="w-full flex flex-col gap-4">
      <TopBar stars={totalStars(loadProgress())} careers={careers} stale={linkStale} onShare={() => setShareOpen(true)} />

      {tab === 'cards' && (
        <div className="flex flex-col gap-4" role="tabpanel">
          {notOwned.length > 0 && (
            <button
              onClick={startQuiz}
              disabled={quizLeft <= 0}
              className="rounded-2xl bg-[#0D1220] shadow-[inset_0_0_0_1px_rgba(148,163,184,.12)] px-3 py-2.5 text-left flex items-center gap-3 active:scale-[0.98] transition-transform disabled:opacity-60"
            >
              <IconTile Icon={Brain} colour="#22d3ee" size={44} />
              <span className="flex-1 leading-snug">
                <span className="block text-[15px] font-black text-cyan-100">Career quiz</span>
                <span className="block text-[12px] font-bold text-slate-300">
                  {quizLeft > 0 ? `Answer 3 questions to unlock a new career · ${quizLeft} of ${QUIZ_PER_DAY} left today` : `All ${QUIZ_PER_DAY} quiz unlocks used today: more tomorrow!`}
                </span>
              </span>
              {quizLeft > 0 && <span className="text-cyan-200 text-lg font-black">▸</span>}
            </button>
          )}
          <div className="flex justify-center gap-1 text-[11px] font-black uppercase tracking-wider">
            {(
              [
                ['set', 'The set'],
                ['all', 'All my cards'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1.5 rounded-full ${view === v ? 'bg-white/15 text-white' : 'text-slate-500 active:bg-white/10'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {view === 'set' && careers < ROLES.length && (
            <p className="text-center text-[12px] font-black text-cyan-200">
              Tap a ? to see the career{quizLeft > 0 ? ' and unlock it with the quiz' : ' · win more in Play'}
            </p>
          )}
          {view === 'set' ? (
            <Album list={list} explored={explored} cardUrl={cardUrl} onPeek={setPeek} onStarter={() => setStarterOpen(true)} />
          ) : (
            <div className="grid grid-cols-3 gap-3">
              <StarterMini onOpen={() => setStarterOpen(true)} />
              {list.map((e) => (
                <Mini key={e.c} entry={e} href={cardUrl(e.c, e.w)} />
              ))}
              {homeOnly.map((id) => (
                <ExplorerMini key={`x${id}`} roleId={id} />
              ))}
            </div>
          )}
          {addCard}
        </div>
      )}
      {tab === 'diplomas' && (
        <div className="flex flex-col gap-2" role="tabpanel">
          <BadgeShelf list={list} explored={explored} />
          <p className="text-xs font-semibold text-slate-400 px-2 mt-1">Tap a diploma to see its five careers and what each one does.</p>
          <DiplomaMap list={list} explored={explored} />
        </div>
      )}
      {tab === 'milestones' && (
        <div className="flex flex-col gap-3" role="tabpanel">
          <Milestones list={list} explored={explored} />
          <p className="text-[11px] text-slate-500 text-center leading-snug px-3">
            Your cards are kept on this phone. <b className="text-slate-400">Save my link</b> (the share button at the top) brings them all back on any phone, even if this browser is cleared. It moves them there, so keep the link to yourself.
          </p>
        </div>
      )}

      {tab === 'missions' && <Missions list={list} explored={explored} quiz={notOwned.length ? { left: quizLeft, open: startQuiz } : null} onUnlockMore={startQuiz} onProgress={() => {
            setMissionTick((n) => n + 1);
            setExplored(explorerCards());
          }} />}

      <DailyToast />
      <BadgeCelebrations list={list} explored={explored} />
      {exporting && <ExportSheet ref={sheet} list={list} explored={explored} />}
      {starterOpen && <StarterPreview onClose={() => setStarterOpen(false)} />}
      {peek !== null && (
        <CareerPeek
          roleId={peek}
          quizLeft={quizLeft}
          onClose={() => setPeek(null)}
          onQuiz={() => {
            setQuiz(peek);
            setPeek(null);
          }}
          onMissions={() => {
            setPeek(null);
            setTab('missions');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}
      {quiz !== null && <Quest roleId={quiz} onClose={() => setQuiz(null)} onUnlocked={unlocked} />}

      {/* Saving: a sheet from the share button at the top. */}
      {shareOpen && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm" onClick={() => setShareOpen(false)}>
          <div
            role="dialog"
            aria-label="Save my cards"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-[#0D1220] shadow-[inset_0_1px_0_rgba(148,163,184,.15)] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">Save my cards</h3>
              <button onClick={() => setShareOpen(false)} aria-label="Close" className="w-10 h-10 rounded-xl flex items-center justify-center active:bg-white/10">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <button onClick={savePicture} disabled={saving === 'busy'} className={`${btn} bg-orange-500 active:bg-orange-400 text-slate-950 disabled:opacity-60`}>
              {saving === 'busy' ? 'Saving…' : 'Save as a picture'}
            </button>
            <p className="text-[12px] text-slate-400 -mt-1 px-1">All your cards and badges on one picture, to keep or share.</p>
            <button onClick={saveLink} className={`${btn} bg-white/10 active:bg-white/20`}>
              Save my link
            </button>
            <p className="text-[12px] text-slate-400 -mt-1 px-1">
              Brings back your cards, Missions progress, upgrades and badges on any phone. Keep it to yourself: it moves them to whoever opens it.
            </p>
            {linkStale && (
              <p data-link-stale className="text-[12px] font-bold text-orange-300 px-1">Your progress has changed since you last saved your link. Save it again to keep it.</p>
            )}
            {saving === 'done' && <p className="text-xs font-semibold text-emerald-300 text-center">Saved. Look in your photos or downloads.</p>}
            {saving === 'failed' && <p className="text-xs font-semibold text-amber-300 text-center">Couldn't save the picture here. Take a screenshot instead.</p>}
            {linkMsg && <p className="text-xs font-semibold text-emerald-300 text-center">{linkMsg}</p>}
          </div>
        </div>
      )}

      {/* The tab bar, at the thumb. */}
      <nav role="tablist" aria-label="Sections" className="fixed left-0 right-0 bottom-0 z-20 bg-[#0D1220]/95 backdrop-blur border-t border-white/10 pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-md mx-auto grid grid-cols-4">
          {tabs.map((t) => {
            const on = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                data-tab={t.id}
                onClick={() => {
                  setTab(t.id);
                  window.scrollTo({ top: 0 });
                }}
                className={`relative flex flex-col items-center gap-0.5 pt-2.5 pb-2 text-[11px] font-black transition-colors ${on ? 'text-orange-400' : 'text-slate-400 active:text-white'}`}
              >
                {on && <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-orange-400" />}
                <t.Icon className="w-6 h-6" strokeWidth={on ? 2.4 : 2} fill={on && t.id === 'missions' ? 'rgba(251,146,60,.2)' : 'none'} />
                <span className="flex items-center gap-1">
                  {t.label}
                  {t.count && <span className={`tabular-nums text-[10px] ${on ? 'text-orange-300/80' : 'text-slate-500'}`}>{t.count}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
