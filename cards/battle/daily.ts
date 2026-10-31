import { LEVELS, type Level, Modifier } from './engine';
import { type Curveball, curveballsOf, Mission, MISSIONS } from './missions';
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

const SIMPLE: Modifier[] = [{ kind: 'mega-glitch' }, { kind: 'solo' }, { kind: 'rush' }, { kind: 'no-special' }];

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
  }
}

/** Endless shift: problem after problem, each a little bigger. */
export const shiftHp = (stage: number) => 0.7 + 0.15 * (stage - 1);
/** The rules get tougher as the shift goes on: Intern for problems 1–3, Pro for 4–6, Expert from 7. */
export const shiftLevel = (stage: number): Level => (stage <= 3 ? 'intern' : stage <= 6 ? 'pro' : 'expert');
/** The battle settings for a stage: the level's rules, and a life bar 15% bigger every problem. */
export function shiftPlan(stage: number): { level: Level; hpMult: number } {
  const level = shiftLevel(stage);
  // The level already makes the bar bigger; divide that out so the bar grows evenly.
  return { level, hpMult: shiftHp(stage) / LEVELS[level].hp };
}

/**
 * The shift deals the missions like a shuffled deck: all 10 before any comes round again (and
 * never the same one twice in a row). Each time a mission comes back, it asks its next curveball,
 * so a run goes 30 problems before any question repeats.
 */
function shiftDeck(runSeed: number, round: number): Mission[] {
  const deck = MISSIONS.filter((m) => m.track !== 'boss');
  let x = hash(`${runSeed}:deck:${round}`) || 1;
  for (let i = deck.length - 1; i > 0; i--) {
    x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) >>> 0;
    const j = x % (i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function shiftMission(runSeed: number, stage: number): Mission {
  const size = MISSIONS.filter((m) => m.track !== 'boss').length;
  const round = Math.floor((stage - 1) / size);
  const deck = shiftDeck(runSeed, round);
  // Don't start a round with the mission the last round ended on (the same swap for the whole round).
  if (round > 0) {
    const prev = shiftDeck(runSeed, round - 1)[size - 1];
    if (deck[0].id === prev.id) [deck[0], deck[1]] = [deck[1], deck[0]];
  }
  return deck[(stage - 1) % size];
}

/** The curveball for this stage: the mission's next question each time it comes round in the run. */
export function shiftCurveball(runSeed: number, stage: number): Curveball {
  const m = shiftMission(runSeed, stage);
  const all = curveballsOf(m);
  const size = MISSIONS.filter((x) => x.track !== 'boss').length;
  const times = Math.floor((stage - 1) / size); // how often it has come round before
  return all[(hash(`${runSeed}:${m.id}`) + times) % all.length];
}
