import { Modifier } from './engine';
import { Mission, MISSIONS } from './missions';
import { SkillType, TYPES } from './types';

/**
 * The daily challenge: one mission a day with a twist, the same for everyone on that day
 * (worked out from the date, so no server is needed). Played at Pro difficulty with no team
 * power limit. The first win of the day earns a card pack and keeps the streak going.
 */

export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const yesterdayOf = (d = new Date()) => localDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));

function hash(s: string): number {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

export interface Daily {
  date: string;
  mission: Mission;
  modifier: Modifier;
}

const SIMPLE: Modifier[] = [{ kind: 'mega-glitch' }, { kind: 'solo' }, { kind: 'rush' }, { kind: 'no-special' }, { kind: 'combo' }];

export function dailyFor(date: string): Daily {
  const h = hash(date);
  const pool = MISSIONS.filter((m) => m.track !== 'boss');
  const mission = pool[h % pool.length];
  // About 1 day in 3 bans a skill type (never one the mission is weak to, so it stays fair).
  const r = Math.floor(h / 97) % 9;
  let modifier: Modifier;
  if (r < 3) {
    const types = (Object.keys(TYPES) as SkillType[]).filter((t) => !mission.weak.includes(t));
    modifier = { kind: 'ban', type: types[Math.floor(h / 13) % types.length] };
  } else modifier = SIMPLE[(r - 3) % SIMPLE.length];
  return { date, mission, modifier };
}

export function modifierLabel(m: Modifier): { icon: string; text: string } {
  switch (m.kind) {
    case 'ban':
      return { icon: '🚫', text: `No ${TYPES[m.type].name} skills` };
    case 'mega-glitch':
      return { icon: '⚡', text: 'Mega glitch: ×2.25' };
    case 'solo':
      return { icon: '🧍', text: 'Solo: 1 card only' };
    case 'rush':
      return { icon: '⏩', text: 'Rush job: 1 round less' };
    case 'no-special':
      return { icon: '🔕', text: 'No special moves' };
    case 'combo':
      return { icon: '🌈', text: 'Combo day: combos ×2' };
  }
}

/** Endless shift: problem after problem, each a little bigger. */
export const shiftHp = (stage: number) => 0.7 + 0.12 * (stage - 1);

export function shiftMission(runSeed: number, stage: number): Mission {
  const pool = MISSIONS.filter((m) => m.track !== 'boss');
  const h = hash(`${runSeed}:${stage}`);
  return pool[h % pool.length];
}
