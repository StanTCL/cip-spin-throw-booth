import type { Edition } from '../edition';
import type { Fighter } from './engine';
import type { MissionProgress } from './progress';

/**
 * Card rarity upgrades, earned on the phone: any career you have can climb one rarity at a time,
 * up to Legendary. Each step asks for more:
 *  - wins: missions won with that career in the team,
 *  - duplicates: copies of that career from card packs (its experience),
 *  - rank: the career's promotion rank (from beating the boss: Junior, Senior, Lead).
 * Nothing is used up; the counts just keep growing, so coming back keeps paying off.
 * A booth card starts from its booth rarity; an Explorer card (quiz or pack) starts at Explorer.
 */

export type Rarity = Fighter['edition'];
export const RARITY_LADDER: Rarity[] = ['explorer', 'common', 'uncommon', 'rare', 'epic', 'legendary'];

export interface Need {
  wins: number;
  duplicates: number;
  rank: number;
}

/** What it takes to reach each rarity (from the one below it). */
export const UPGRADE_NEEDS: Record<Exclude<Rarity, 'explorer' | 'starter'>, Need> = {
  common: { wins: 2, duplicates: 0, rank: 0 },
  uncommon: { wins: 4, duplicates: 1, rank: 0 },
  rare: { wins: 8, duplicates: 2, rank: 1 },
  epic: { wins: 16, duplicates: 4, rank: 2 },
  legendary: { wins: 32, duplicates: 10, rank: 3 },
};

export interface UpgradeStatus {
  from: Rarity;
  /** The next rarity, or null at Legendary (or for the CIP Student). */
  to: Exclude<Rarity, 'explorer' | 'starter'> | null;
  need: Need | null;
  have: Need;
  ready: boolean;
}

export function upgradeStatus(f: Fighter, p: MissionProgress): UpgradeStatus {
  const have: Need = { wins: p.careerWins[f.roleId] ?? 0, duplicates: p.xp[f.roleId] ?? 0, rank: p.ranks[f.roleId] ?? 0 };
  const i = RARITY_LADDER.indexOf(f.edition);
  const to = f.roleId > 0 && i >= 0 && i < RARITY_LADDER.length - 1 ? (RARITY_LADDER[i + 1] as Exclude<Rarity, 'explorer' | 'starter'>) : null;
  const need = to ? UPGRADE_NEEDS[to] : null;
  const ready = !!need && have.wins >= need.wins && have.duplicates >= need.duplicates && have.rank >= need.rank;
  return { from: f.edition, to, need, have, ready };
}

/** How many of these cards can be upgraded right now. */
export function readyCount(roster: Fighter[], p: MissionProgress): number {
  return roster.filter((f) => upgradeStatus(f, p).ready).length;
}

export type { Edition };
