import { BOSS_ID, Mission, MISSIONS } from './missions';
import { MissionProgress, missionStars } from './progress';

/**
 * "Next mission" picks a mission at random instead of from a list (the boss is never drawn;
 * it appears on its own after BOSS_UNLOCK missions are cleared).
 *  - Missions not cleared yet come first, so every draw is something new until all are done.
 *  - After that, missions with fewer stars are more likely (three levels, 9 stars each).
 *  - Never the same mission twice in a row (when there's a choice).
 */
export function drawMission(p: MissionProgress, rand: () => number = Math.random, lastId?: string): Mission {
  const all = MISSIONS.filter((m) => m.id !== BOSS_ID);
  const fresh = all.filter((m) => missionStars(p, m.id) === 0);
  let pool = fresh.length ? fresh : all;
  if (pool.length > 1 && lastId) pool = pool.filter((m) => m.id !== lastId);
  // Weight: 10 minus stars earned (0–9), so a 9★ mission still turns up now and then.
  const weights = pool.map((m) => (fresh.length ? 1 : 10 - Math.min(9, missionStars(p, m.id))));
  let r = rand() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r < 0) return pool[i];
  }
  return pool[pool.length - 1];
}
