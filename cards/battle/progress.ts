/**
 * Missions progress, kept on this phone only (no database): best stars per mission and each
 * career's rank (Intern → Junior → Senior → Lead; the CIP Student is career 0). A few hundred bytes.
 */
import { MAX_RANK } from './engine';

export interface MissionProgress {
  stars: Record<string, number>;
  ranks: Record<number, number>;
  wins: number;
}

const KEY = 'cipMissions';

export function loadProgress(): MissionProgress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (p && typeof p === 'object') return { stars: p.stars ?? {}, ranks: p.ranks ?? {}, wins: Number(p.wins) || 0 };
  } catch {
    /* ignore */
  }
  return { stars: {}, ranks: {}, wins: 0 };
}

function save(p: MissionProgress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

/** After a battle: best stars; beating the boss promotes every card in the team one rank. */
export function recordResult(missionId: string, stars: number, roleIds: number[], boss = false): MissionProgress {
  const p = loadProgress();
  if (stars > 0) {
    p.wins += 1;
    p.stars[missionId] = Math.max(p.stars[missionId] ?? 0, stars);
    if (boss) for (const id of roleIds) p.ranks[id] = Math.min(MAX_RANK, (p.ranks[id] ?? 0) + 1);
  }
  save(p);
  return p;
}

/** The boss opens once you have cleared this many different missions. */
export const BOSS_UNLOCK = 4;
export function totalStars(p: MissionProgress): number {
  return Object.values(p.stars).reduce((a, b) => a + b, 0);
}
