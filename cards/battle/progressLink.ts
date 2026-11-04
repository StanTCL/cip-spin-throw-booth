import { EDITIONS, type Edition } from '../edition';
import { LEVEL_ORDER } from './engine';
import { MISSIONS } from './missions';
import { loadProgress, MissionProgress, replaceProgress, starKey } from './progress';

/**
 * Missions progress inside "Save my link" (the g= part), so a new phone gets back the stars,
 * stages, promotions, upgrades (and so master badges), not just the cards.
 *  - Short: stars are one digit per mission and level; the rest are small number maps.
 *  - Opening a link never takes anything away: each value keeps the higher of the two phones.
 *  - Not carried: today's pack claims and boss tries (they reset daily anyway).
 */

type Nums = Record<number, number>;
interface Packed {
  s?: string; // stars, MISSIONS × LEVEL_ORDER, digits 0–3
  u?: Nums; // upgrades: role → edition index
  r?: Nums; // ranks
  x?: Nums; // xp
  m?: Nums; // medals
  w?: Nums; // career wins
  n?: number; // wins
  b?: number; // shift best
  d?: [string, number]; // daily: last won, streak
}

const nonEmpty = (o: Nums) => (Object.keys(o).length ? o : undefined);
const b64 = (t: string) => btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (t: string) => decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/'))));

/** The progress as a link code ('' when there is nothing to carry). */
export function encodeProgress(p: MissionProgress): string {
  const stars = MISSIONS.flatMap((m) => LEVEL_ORDER.map((l) => String(Math.min(3, p.stars[starKey(m.id, l)] ?? 0)))).join('').replace(/0+$/, '');
  const ups: Nums = {};
  for (const [id, e] of Object.entries(p.upgrades)) if (e) ups[Number(id)] = EDITIONS.indexOf(e);
  const g: Packed = {
    s: stars || undefined,
    u: nonEmpty(ups),
    r: nonEmpty(p.ranks),
    x: nonEmpty(p.xp),
    m: nonEmpty(p.medals),
    w: nonEmpty(p.careerWins),
    n: p.wins || undefined,
    b: p.shiftBest || undefined,
    d: p.daily.lastWon ? [p.daily.lastWon, p.daily.streak] : undefined,
  };
  const json = JSON.stringify(g);
  return json === '{}' ? '' : '1' + b64(json);
}

function decode(code: string): Packed | null {
  if (!code.startsWith('1')) return null;
  try {
    const g = JSON.parse(unb64(code.slice(1)));
    return g && typeof g === 'object' ? (g as Packed) : null;
  } catch {
    return null;
  }
}

const maxInto = (to: Nums, from: unknown, cap = 999) => {
  if (!from || typeof from !== 'object') return;
  for (const [k, v] of Object.entries(from as Record<string, unknown>)) {
    const id = Number(k);
    if (Number.isInteger(id) && id >= 0 && id <= 25 && typeof v === 'number' && Number.isFinite(v)) to[id] = Math.max(to[id] ?? 0, Math.min(cap, Math.max(0, Math.floor(v))));
  }
};

/** Merge a link's progress into this one (higher value wins everywhere). */
export function mergeProgress(p: MissionProgress, code: string): MissionProgress {
  const g = decode(code);
  if (!g) return p;
  const out: MissionProgress = { ...p, stars: { ...p.stars }, upgrades: { ...p.upgrades }, ranks: { ...p.ranks }, xp: { ...p.xp }, medals: { ...p.medals }, careerWins: { ...p.careerWins }, daily: { ...p.daily } };
  if (typeof g.s === 'string') {
    let i = 0;
    for (const m of MISSIONS)
      for (const l of LEVEL_ORDER) {
        const v = Number(g.s[i++] ?? 0);
        const k = starKey(m.id, l);
        if (v > 0 && v <= 3) out.stars[k] = Math.max(out.stars[k] ?? 0, v);
      }
  }
  if (g.u && typeof g.u === 'object')
    for (const [k, v] of Object.entries(g.u)) {
      const e = EDITIONS[v as number] as Edition | undefined;
      const id = Number(k);
      if (!e || !Number.isInteger(id) || id < 1 || id > 25) continue;
      const have = out.upgrades[id];
      if (!have || EDITIONS.indexOf(e) > EDITIONS.indexOf(have)) out.upgrades[id] = e;
    }
  maxInto(out.ranks, g.r, 3);
  maxInto(out.xp, g.x);
  maxInto(out.medals, g.m, 3);
  maxInto(out.careerWins, g.w);
  if (typeof g.n === 'number') out.wins = Math.max(out.wins, Math.floor(g.n));
  if (typeof g.b === 'number') out.shiftBest = Math.max(out.shiftBest, Math.min(99, Math.floor(g.b)));
  if (Array.isArray(g.d) && typeof g.d[0] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.d[0]) && g.d[0] > out.daily.lastWon)
    out.daily = { lastWon: g.d[0], streak: Math.max(0, Math.floor(Number(g.d[1]) || 0)) };
  return out;
}

/** A link arrived with progress: merge it into this phone. */
export function applyProgressCode(code: string | null): void {
  if (code) replaceProgress(mergeProgress(loadProgress(), code));
}

// ---- "Your link is out of date": the progress last put in a saved link.
const SAVED = 'cipLinkProgress';
export function markLinkSaved(code: string): void {
  try {
    localStorage.setItem(SAVED, code);
  } catch {
    /* ignore */
  }
}
/** True when Missions progress has changed since the link was last saved. */
export function linkOutOfDate(code: string): boolean {
  if (!code) return false;
  try {
    return localStorage.getItem(SAVED) !== code;
  } catch {
    return false;
  }
}
