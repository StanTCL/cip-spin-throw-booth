/**
 * Missions progress, kept on this phone only (no database): best stars per mission and level,
 * each career's rank (Intern → Junior → Senior → Lead; the CIP Student is career 0), experience
 * from duplicate cards, career medals, the daily challenge and the endless shift best.
 * A few hundred bytes.
 */
import { Level, LEVEL_ORDER, MAX_RANK } from './engine';
import type { Edition } from '../edition';

export interface DailyProgress {
  /** The last day the daily challenge was won (YYYY-MM-DD, phone's local date). */
  lastWon: string;
  /** Days in a row. */
  streak: number;
}

export interface MissionProgress {
  /** "missionId:level" → best stars (0–3). */
  stars: Record<string, number>;
  ranks: Record<number, number>;
  /** Experience per career, from duplicate cards in packs. */
  xp: Record<number, number>;
  /** Career medals: the highest level each career has won (1 Intern 🥉, 2 Pro 🥈, 3 Expert 🥇). */
  medals: Record<number, number>;
  daily: DailyProgress;
  /** Endless shift: most problems fixed in one run. */
  shiftBest: number;
  /** Card packs already earned, by "missionId:level" (each gives a pack once). */
  packs: Record<string, boolean>;
  wins: number;
  /** Missions won with each career in the team (counts toward rarity upgrades). */
  careerWins: Record<number, number>;
  /** Rarity each career has been upgraded to on this phone (beats a lower booth / explorer card). */
  upgrades: Record<number, Edition>;
}

const KEY = 'cipMissions';

const empty = (): MissionProgress => ({ stars: {}, ranks: {}, xp: {}, medals: {}, daily: { lastWon: '', streak: 0 }, shiftBest: 0, packs: {}, wins: 0, careerWins: {}, upgrades: {} });

export function loadProgress(): MissionProgress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (p && typeof p === 'object') {
      // Stars from before levels existed count as Intern stars.
      const stars: Record<string, number> = {};
      for (const [k, v] of Object.entries((p.stars ?? {}) as Record<string, number>)) stars[k.includes(':') ? k : `${k}:intern`] = v;
      return {
        stars,
        ranks: p.ranks ?? {},
        xp: p.xp ?? {},
        medals: p.medals ?? {},
        daily: { lastWon: p.daily?.lastWon ?? '', streak: Number(p.daily?.streak) || 0 },
        shiftBest: Number(p.shiftBest) || 0,
        packs: p.packs ?? {},
        wins: Number(p.wins) || 0,
        careerWins: p.careerWins ?? {},
        upgrades: p.upgrades ?? {},
      };
    }
  } catch {
    /* ignore */
  }
  return empty();
}

/** Write the whole progress (used when a saved link brings progress from another phone). */
export function replaceProgress(p: MissionProgress): void {
  save(p);
}

function save(p: MissionProgress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export const starKey = (missionId: string, level: Level) => `${missionId}:${level}`;
export const starsOf = (p: MissionProgress, missionId: string, level: Level) => p.stars[starKey(missionId, level)] ?? 0;
export const missionStars = (p: MissionProgress, missionId: string) => LEVEL_ORDER.reduce((n, l) => n + starsOf(p, missionId, l), 0);

/** Pro opens after any Intern win on that mission; Expert after a Pro win. */
export function levelOpen(p: MissionProgress, missionId: string, level: Level): boolean {
  if (level === 'intern') return true;
  if (level === 'pro') return starsOf(p, missionId, 'intern') > 0;
  return starsOf(p, missionId, 'pro') > 0;
}

/**
 * After a battle: best stars, career medals for a win, and (boss, when not overqualified)
 * a promotion for every card in the team.
 */
export function recordResult(missionId: string, level: Level, stars: number, roleIds: number[], promote = false): MissionProgress {
  const p = loadProgress();
  if (stars > 0) {
    p.wins += 1;
    const k = starKey(missionId, level);
    p.stars[k] = Math.max(p.stars[k] ?? 0, stars);
    const medal = LEVEL_ORDER.indexOf(level) + 1;
    for (const id of roleIds) if (id > 0) p.medals[id] = Math.max(p.medals[id] ?? 0, medal);
    for (const id of roleIds) if (id > 0) p.careerWins[id] = (p.careerWins[id] ?? 0) + 1;
    if (promote) for (const id of roleIds) p.ranks[id] = Math.min(MAX_RANK, (p.ranks[id] ?? 0) + 1);
  }
  save(p);
  return p;
}

/** A duplicate card from a pack: +1 experience for that career. */
export function addXp(roleId: number, amount = 1): MissionProgress {
  const p = loadProgress();
  p.xp[roleId] = (p.xp[roleId] ?? 0) + amount;
  save(p);
  return p;
}

/** The daily challenge won today: keeps the streak going (or starts a new one). */
export function recordDaily(today: string, yesterday: string): MissionProgress {
  const p = loadProgress();
  if (p.daily.lastWon !== today) {
    p.daily = { lastWon: today, streak: p.daily.lastWon === yesterday ? p.daily.streak + 1 : 1 };
    save(p);
  }
  return p;
}

export function recordShift(fixed: number): { progress: MissionProgress; best: boolean } {
  const p = loadProgress();
  const best = fixed > p.shiftBest;
  if (best) {
    p.shiftBest = fixed;
    save(p);
  }
  return { progress: p, best };
}

/** The boss opens once you have cleared this many different missions (any level). */
export const BOSS_UNLOCK = 4;
export function totalStars(p: MissionProgress): number {
  return Object.values(p.stars).reduce((a, b) => a + b, 0);
}

/** A card pack for this mission level, the first time only. True if it's new. */
/**
 * Beating the boss promotes the team once per level per day (Intern, Pro, Expert): come back
 * tomorrow to promote again. Replays on the same day still play, but don't promote. True the
 * first time today. `day` is this phone's date (YYYY-MM-DD).
 */
export function claimPromotion(level: Level, day: string): boolean {
  const p = loadProgress();
  const k = `promoted:${level}:${day}`;
  if (p.packs[k]) return false;
  p.packs[k] = true;
  save(p);
  return true;
}

/** Upgrade a career's rarity on this phone. */
export function saveUpgrade(roleId: number, edition: Edition): MissionProgress {
  const p = loadProgress();
  p.upgrades[roleId] = edition;
  save(p);
  return p;
}

/**
 * Card packs, once a day:
 *  - a mission: ★★★ on any of its levels gives one pack a day (shared by its 3 levels);
 *  - the boss: a pack for a win on each level, once a day (Intern a single card, Pro and Expert
 *    a booster of 3).
 * True the first time today. `day` is this phone's date (YYYY-MM-DD).
 */
export function claimPack(missionId: string, level: Level, day: string): boolean {
  const p = loadProgress();
  const k = packKey(missionId, level, day);
  if (p.packs[k]) return false;
  p.packs[k] = true;
  forgetOldDays(p, day);
  save(p);
  return true;
}
const packKey = (missionId: string, level: Level, day: string) => (missionId === BOSS_MISSION ? `bosspack:${level}:${day}` : `pack:${missionId}:${day}`);
/** This mission's (or boss level's) pack already collected today. */
export const packTakenToday = (p: MissionProgress, missionId: string, level: Level, day: string) => !!p.packs[packKey(missionId, level, day)];

/** The boss: one try per level a day (leaving the battle counts). */
export function markBossTry(level: Level, day: string): void {
  const p = loadProgress();
  p.packs[`bosstry:${level}:${day}`] = true;
  forgetOldDays(p, day);
  save(p);
}
export const bossTriedToday = (p: MissionProgress, level: Level, day: string) => !!p.packs[`bosstry:${level}:${day}`];

/** Daily notes from earlier days aren't needed any more (keeps the saved progress small). */
function forgetOldDays(p: MissionProgress, day: string) {
  for (const k of Object.keys(p.packs)) {
    const m = /^(pack|bosspack|bosstry|promoted):.*:(\d{4}-\d{2}-\d{2})$/.exec(k);
    if (m && m[2] !== day) delete p.packs[k];
  }
}
const BOSS_MISSION = 'city-outage';

/**
 * The demo phone (collection link with &demo=1): Missions already played, so the newer parts
 * show straight away: stars, packs, ranks, medals, a streak and a few cards ready to upgrade.
 * Replaces this phone's Missions progress (for staff showing the game, not for players).
 */
export function seedDemoProgress(): void {
  const y = new Date(Date.now() - 86_400_000);
  const p = (n: number) => String(n).padStart(2, '0');
  const stars: Record<string, number> = {
    'launch-crash:intern': 3, 'launch-crash:pro': 2, 'bug-swarm:intern': 2, 'messy-sheet:intern': 3,
    'phishing:intern': 3, 'phishing:pro': 1, 'ticket-rush:intern': 1, 'odd-payments:intern': 2,
  };
  save({
    stars,
    packs: Object.fromEntries(Object.keys(stars).map((k) => [k, true])),
    ranks: { 1: 1, 11: 2 },
    xp: { 1: 2, 4: 1, 6: 1, 11: 3, 16: 1, 21: 1 },
    medals: { 1: 2, 6: 1, 11: 2, 21: 1 },
    daily: { lastWon: `${y.getFullYear()}-${p(y.getMonth() + 1)}-${p(y.getDate())}`, streak: 3 },
    shiftBest: 12,
    wins: 14,
    // Ready to upgrade: Game Developer and FinTech Developer (Common → Uncommon), Web & Mobile Developer (Explorer → Common).
    careerWins: { 1: 9, 2: 2, 4: 5, 6: 4, 11: 6, 16: 5, 21: 4 },
    upgrades: {},
  });
}
