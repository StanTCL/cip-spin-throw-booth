import { Level, LEVEL_ORDER } from './engine';
import { BOSS_ID, Mission, MISSIONS } from './missions';
import { MissionProgress, starsOf } from './progress';

/**
 * The stage path (like a game world map): each level is a row of 5 stages, then its boss.
 *  - A stage is cleared with ★★★ at that level. Clearing it opens the next stage.
 *  - All 5 cleared: that level's boss opens (1 try a day, as before).
 *  - Beating a level's boss (any win) opens the next level's row: Intern → Pro → Expert.
 * Nothing new is stored: it all comes from the stars already kept per mission and level,
 * so players who already have ★★★ keep those stages.
 */

export const STAGE_COUNT = 5;

/**
 * Intern: one mission from each diploma. Pro: the other five. Expert: the Intern five again,
 * harder, from easiest to hardest (simulated ★★★ rates), so Suspicious payments, whose
 * "1 round less" threat makes ★★★ rare even with Legendary cards, is the last step before the boss.
 */
export const STAGES: Record<Level, string[]> = {
  intern: ['launch-crash', 'messy-sheet', 'phishing', 'ticket-rush', 'odd-payments'],
  pro: ['bug-swarm', 'chatbot', 'night-login', 'wifi-down', 'new-rules'],
  expert: ['ticket-rush', 'messy-sheet', 'launch-crash', 'phishing', 'odd-payments'],
};

export const stageMission = (level: Level, i: number): Mission => MISSIONS.find((m) => m.id === STAGES[level][i])!;
export const bossMission = (): Mission => MISSIONS.find((m) => m.id === BOSS_ID)!;
/** "1-3" style label. */
export const stageLabel = (level: Level, i: number) => `${LEVEL_ORDER.indexOf(level) + 1}-${i + 1}`;

export const stageCleared = (p: MissionProgress, level: Level, i: number) => starsOf(p, STAGES[level][i], level) >= 3;
export const bossBeaten = (p: MissionProgress, level: Level) => starsOf(p, BOSS_ID, level) > 0;

/** A level's row is open: Intern always; the others once the level before has its boss beaten. */
export function rowOpen(p: MissionProgress, level: Level): boolean {
  const i = LEVEL_ORDER.indexOf(level);
  return i === 0 || bossBeaten(p, LEVEL_ORDER[i - 1]);
}

export const stagesCleared = (p: MissionProgress, level: Level) => STAGES[level].filter((_, i) => stageCleared(p, level, i)).length;

export function stageOpen(p: MissionProgress, level: Level, i: number): boolean {
  return rowOpen(p, level) && (i === 0 || stageCleared(p, level, i - 1));
}

/** The boss of a level is open once all its stages are cleared. */
export const bossReady = (p: MissionProgress, level: Level) => rowOpen(p, level) && stagesCleared(p, level) === STAGE_COUNT;

export type Spot = { level: Level; stage: number | 'boss' };

/** Where the player is up to: the first open stage not cleared yet, or a boss not beaten yet. */
export function nextSpot(p: MissionProgress): Spot | null {
  for (const level of LEVEL_ORDER) {
    if (!rowOpen(p, level)) return null;
    for (let i = 0; i < STAGE_COUNT; i++) if (!stageCleared(p, level, i)) return { level, stage: i };
    if (!bossBeaten(p, level)) return { level, stage: 'boss' };
  }
  return null;
}

/** Which stage a mission is at a level (-1: not a stage there). */
export const stageIndex = (level: Level, missionId: string) => STAGES[level].indexOf(missionId);
