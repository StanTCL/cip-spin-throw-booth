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

export function claimPack(missionId: string, level: Level): boolean {
  const p = loadProgress();
  const k = starKey(missionId, level);
  if (p.packs[k]) return false;
  p.packs[k] = true;
  save(p);
  return true;
}
