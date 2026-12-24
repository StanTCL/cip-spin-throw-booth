import { Edition, EDITIONS } from '../edition';
import { roleById, ROLES, TrackId } from '../roles';
import { Curveball, curveballsOf, Mission, Threat } from './missions';
import { ABILITY_EFFECT, ABILITY_KIND, AbilityKind, SIGNATURE, SkillType, skillType, TYPES } from './types';

/**
 * Missions battle rules: a small, pure state machine (no screens, no randomness), so it's easy
 * to test and every battle can be replayed exactly.
 *
 * Turn-based, in rounds. In each round every card in your team acts once, in any order: it uses
 * one of its four skills (which then needs 2 rounds to recharge), or its signature attack. When
 * every card has acted, the problem takes its turn (its next threat is always shown).
 *
 * Damage = power × type match (×2 weak, ×½ resisted) × glitch (this round's ⚡ type, ×1.5)
 *        × timing (PERFECT ×1.5, good ×1, miss ×0.6) × weak spot (+50%).
 * Signature abilities charge up as you play and can be used whenever the meter is full.
 * Once per mission, a curveball question ("who would you call?") gives a power-up.
 */

export interface Move {
  name: string;
  type: SkillType;
  /** This career's own skill: ×1.5, never resisted, 3 rounds to recharge. */
  signature?: boolean;
}

export interface Fighter {
  key: string; // unique in a team
  roleId: number; // 0 = CIP Intern universal starter (existing save compatibility)
  name: string;
  track: TrackId | null;
  edition: Edition | 'explorer' | 'starter';
  power: number;
  rank: number; // 0 Intern … 3 Lead
  xp: number; // from duplicate cards
  moves: Move[];
  ability: { name: string; kind: AbilityKind; text: string };
}

/**
 * Base power by edition; each rank above Intern adds 2. Explorer cards (from the quiz or packs)
 * are the weakest; booth editions climb one step each, up to Legendary.
 */
export const EDITION_POWER: Record<Fighter['edition'], number> = {
  starter: 3,
  explorer: 3,
  common: 4,
  uncommon: 5,
  rare: 6,
  epic: 7,
  legendary: 8,
};

/**
 * Career ranks, like a real career ladder. Every card starts as an Intern; beating the boss
 * mission promotes every card in the winning team one rank.
 */
export const RANKS = ['Intern', 'Junior', 'Senior', 'Lead'] as const;
export const MAX_RANK = RANKS.length - 1;
export const RANK_POWER = 2;

/** Duplicate cards: each one is +1 power for that career, up to +3. */
export const XP_PER_POWER = 1;
export const MAX_XP_POWER = 3;
export const MAX_XP = XP_PER_POWER * MAX_XP_POWER;
export const xpPower = (xp: number) => Math.min(MAX_XP_POWER, Math.floor(Math.max(0, xp) / XP_PER_POWER));

// Tuning (checked by simulation, see battle.test.ts).
export const COOLDOWN = 2; // rounds before a used skill can be used again
export const SIGNATURE_COOLDOWN = 3;
export const SIGNATURE_MULT = 1.3;
/** Specialists (skills of only 1–2 types) hit harder than all-rounders: +power by number of types. */
export const SPECIALIST_POWER: Record<number, number> = { 1: 2, 2: 1, 3: 0, 4: 0 };
export const GLITCH_MULT = 1.5;
export const TIMING_MULT = { perfect: 1.5, good: 1, miss: 0.6 } as const;
export type Timing = keyof typeof TIMING_MULT;
export const CHARGE_FULL = 100;
export const CHARGE_START = 40;
export const CHARGE_HIT = 25;
export const CHARGE_PERFECT = 15;
export const CHARGE_GREAT = 10;
export const CHARGE_ANSWER = 50;
export const ANSWER_POWER = 2; // +power for the rest of the round after a right answer
export const CURVEBALL_ROUND = 2;
/** The problem bar by team size (1, 2, 3 cards): fewer cards, a smaller problem. */
export const TEAM_HP = [0.3, 0.55, 1];
export const HP_SCALE = 3.3;
export const GROW_SCALE = 2;
export const BOSS_HP_PER_RANK = 10;

// ---------- difficulty levels and daily twists ----------

export type Level = 'intern' | 'pro' | 'expert';
export const LEVEL_ORDER: Level[] = ['intern', 'pro', 'expert'];

export interface LevelRules {
  name: string;
  icon: string;
  colour: string;
  /** Problem bar and "grow" threats, × the normal size. */
  hp: number;
  grow: number;
  /** Rounds added to (or taken off) the mission's deadline. */
  deadline: number;
  /** Expert: a second ⚡ glitch each round, but both are harder to use well (they change more). */
  glitches: 1 | 2;
  /** Careers to choose from in the curveball. */
  choices: 2 | 3;
  /** Team power above this is "overqualified": at most 1 star, no card pack. */
  powerCap: number;
}

export const LEVELS: Record<Level, LevelRules> = {
  intern: { name: 'Intern', icon: '🟢', colour: '#22c55e', hp: 0.85, grow: 1, deadline: 0, glitches: 1, choices: 2, powerCap: 17 },
  pro: { name: 'Pro', icon: '🟠', colour: '#f97316', hp: 1.15, grow: 1.25, deadline: 0, glitches: 1, choices: 3, powerCap: 23 },
  expert: { name: 'Expert', icon: '🔴', colour: '#ef4444', hp: 1.4, grow: 1.5, deadline: -1, glitches: 2, choices: 3, powerCap: Infinity },
};

/** Daily challenge twists. */
export type Modifier =
  | { kind: 'ban'; type: SkillType } // no skills of this type
  | { kind: 'mega-glitch' } // the glitch does ×2.25 instead of ×1.5
  | { kind: 'solo' } // one card only
  | { kind: 'rush' } // 1 round less, problem 20% smaller
  | { kind: 'no-special' }; // no signature abilities

export interface BattleOptions {
  level?: Level;
  modifier?: Modifier;
  /** Endless shift: the problem grows with every problem fixed. */
  hpMult?: number;
  /** The curveball to ask (default: one of the mission's, at random). */
  curveball?: Curveball;
}

/** Team power: the total ⚡ of the cards (what the levels' limits compare against). */
export function teamPower(team: Fighter[]): number {
  return team.reduce((n, f) => n + f.power, 0);
}

export const isOverqualified = (level: Level, team: Fighter[]) => teamPower(team) > LEVELS[level].powerCap;

export function makeFighter(roleId: number, edition: Fighter['edition'], rank = 0, xp = 0): Fighter {
  rank = Math.max(0, Math.min(MAX_RANK, rank));
  if (roleId === 0) return { ...STARTER, rank, xp: 0, power: EDITION_POWER.starter + rank * RANK_POWER };
  const role = roleById(roleId);
  const [abilityName, abilityText] = role.ability.split(':').map((s) => s.trim());
  const kind = ABILITY_KIND[roleId] ?? 'strike';
  return {
    key: `r${roleId}`,
    roleId,
    name: role.name,
    track: role.track,
    edition,
    power: EDITION_POWER[edition] + rank * RANK_POWER + specialistBonus(role.skills.map(skillType)) + (CAREER_TUNE[roleId] ?? 0) + xpPower(xp),
    rank,
    xp,
    moves: role.skills.map((s) => ({ name: s, type: skillType(s), ...(SIGNATURE[roleId] === s ? { signature: true } : {}) })),
    ability: { name: abilityName, kind, text: abilityText ?? ABILITY_EFFECT[kind] },
  };
}

/**
 * Balance patch: small power tweaks per career so that, played by a typical player, every
 * career wins about as often as the others (measured with simulated games; see sim.ts).
 */
export const CAREER_TUNE: Record<number, number> = {
  1: 1, 2: 1, 5: 1, 10: 1, 22: 1, 8: -1, 9: -1, 13: -1, 16: -1, 19: 1, 21: 1, 25: 1,
};

export function specialistBonus(types: SkillType[]): number {
  return SPECIALIST_POWER[new Set(types).size] ?? 0;
}

/** The existing, automatically issued CIP Intern starter card (technical ID 0). */
export const STARTER: Fighter = {
  key: 'cip',
  roleId: 0,
  name: 'CIP Intern',
  track: null,
  edition: 'starter',
  power: 3,
  rank: 0,
  xp: 0,
  moves: [
    { name: 'Coding', type: 'build' },
    { name: 'Data Review', type: 'data' },
    { name: 'Networking', type: 'connect' },
    { name: 'Teamwork', type: 'plan' },
  ],
  ability: { name: 'Try Everything', kind: 'time', text: 'buys time to learn' },
};

/** Your best version of each career: booth cards beat explorer cards, rarer beats commoner. */
export function rosterFrom(
  booth: { roleId: number; edition: Edition }[],
  explored: number[],
  ranks: Record<number, number> = {},
  xp: Record<number, number> = {},
  upgrades: Record<number, Edition> = {},
): Fighter[] {
  const best = new Map<number, Fighter['edition']>();
  const keep = (roleId: number, edition: Edition) => {
    const had = best.get(roleId);
    if (!had || had === 'explorer' || EDITIONS.indexOf(edition) > EDITIONS.indexOf(had as Edition)) best.set(roleId, edition);
  };
  for (const { roleId, edition } of booth) keep(roleId, edition);
  for (const id of explored) if (!best.has(id)) best.set(id, 'explorer');
  // Upgrades earned on this phone (only for careers you have).
  for (const [id, ed] of Object.entries(upgrades)) if (best.has(Number(id))) keep(Number(id), ed);
  return [...best.entries()].sort((a, b) => a[0] - b[0]).map(([id, ed]) => makeFighter(id, ed, ranks[id] ?? 0, xp[id] ?? 0));
}

/** (The mix bonus was removed to keep the game simple: the boss already rewards mixed teams.) */
export function teamBonus(_team: Fighter[]): number {
  return 0;
}

/** The problem bar at the start: scaled for team size and level; the boss also grows with your ranks. */
export function problemFor(mission: Mission, team: Fighter[], opts: BattleOptions = {}): number {
  const size = Math.max(1, Math.min(3, team.length));
  const ranks = mission.track === 'boss' ? BOSS_HP_PER_RANK * team.reduce((n, f) => n + f.rank, 0) : 0;
  const level = LEVELS[opts.level ?? 'intern'];
  const rush = opts.modifier?.kind === 'rush' ? 0.8 : 1;
  return Math.round((mission.hp * HP_SCALE + ranks) * TEAM_HP[size - 1] * level.hp * rush * (opts.hpMult ?? 1));
}

const ALL_TYPES = Object.keys(TYPES) as SkillType[];

/** This round's ⚡ glitch: one skill type that hits extra hard (it changes every round). */
export function glitchFor(mission: Mission, round: number): SkillType {
  const pool = ALL_TYPES.filter((t) => !mission.resist.includes(t));
  let h = 7;
  for (const ch of mission.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  // Round 1's glitch is a type the mission isn't already weak to (so it's a new idea).
  const start = h % pool.length;
  const idx = (start + (round - 1) * 7) % pool.length; // 7 is coprime with 5 and 6: every type comes round
  return pool[idx];
}

/** Expert's second glitch: a different type from the first. */
export function glitch2For(mission: Mission, round: number): SkillType {
  const first = glitchFor(mission, round);
  for (let k = 3; k < 12; k++) {
    const g = glitchFor(mission, round + k);
    if (g !== first) return g;
  }
  return first;
}

export type Effect = 'super' | 'weak' | 'normal' | 'fresh';

export function effectOf(mission: Mission, type: SkillType, usedTypes: SkillType[] = [], signature = false): { mult: number; effect: Effect } {
  if (mission.track === 'boss') return usedTypes.includes(type) ? { mult: 1, effect: 'normal' } : { mult: 2, effect: 'fresh' };
  if (mission.weak.includes(type)) return { mult: 2, effect: 'super' };
  if (mission.resist.includes(type) && !signature) return { mult: 0.5, effect: 'weak' };
  return { mult: 1, effect: 'normal' };
}

export const cooldownFor = (move: Move) => (move.signature ? SIGNATURE_COOLDOWN : COOLDOWN);

export interface LogLine {
  text: string;
  tone: 'good' | 'great' | 'meh' | 'bad' | 'info';
  damage?: number;
}

export interface BattleState {
  mission: Mission;
  /** This battle's curveball question (one of the mission's). */
  curveball: Curveball;
  team: Fighter[];
  bonus: number;
  problem: number;
  maxProblem: number;
  round: number; // 1-based
  deadline: number; // last round you can play
  acted: string[]; // cards that have acted this round
  stunned: string | null; // busy this round
  cooldown: Record<string, number>; // "key:move" → rounds left
  charge: Record<string, number>; // 0..100
  roundTypes: SkillType[]; // skill types used this round
  usedTypes: SkillType[]; // all types used this mission (boss)
  glitch: SkillType;
  /** Expert only: a second glitch type this round. */
  glitch2: SkillType | null;
  level: Level;
  modifier: Modifier | null;
  weaken: number; // hits left with +50%
  boostUntil: number; // +3 power up to and including this round
  answerBoost: number; // round with +ANSWER_POWER (0 = none)
  block: boolean;
  question: 'waiting' | 'ask' | 'right' | 'wrong';
  dealt: Record<string, number>;
  perfects: number;
  lastActed: string | null;
  log: LogLine[];
  status: 'play' | 'won' | 'lost';
  /** Every card has acted: the problem's turn is due (the screen plays it a moment later). */
  threatDue: boolean;
}

export type Action =
  | { type: 'skill'; key: string; move: number; timing?: Timing }
  | { type: 'ability'; key: string }
  | { type: 'answer'; correct: boolean };

export function startBattle(mission: Mission, team: Fighter[], opts: BattleOptions = {}): BattleState {
  const hp = problemFor(mission, team, opts);
  const level = opts.level ?? 'intern';
  const all = curveballsOf(mission);
  return {
    mission,
    curveball: opts.curveball ?? all[Math.floor(Math.random() * all.length)],
    team,
    bonus: teamBonus(team),
    problem: hp,
    maxProblem: hp,
    round: 1,
    deadline: mission.deadline + LEVELS[level].deadline - (opts.modifier?.kind === 'rush' ? 1 : 0),
    acted: [],
    stunned: null,
    cooldown: {},
    charge: Object.fromEntries(team.map((f) => [f.key, CHARGE_START])),
    roundTypes: [],
    usedTypes: [],
    glitch: glitchFor(mission, 1),
    glitch2: LEVELS[level].glitches === 2 ? glitch2For(mission, 1) : null,
    level,
    modifier: opts.modifier ?? null,
    weaken: 0,
    boostUntil: 0,
    answerBoost: 0,
    block: false,
    question: 'waiting',
    dealt: {},
    perfects: 0,
    lastActed: null,
    log: [{ text: mission.story, tone: 'info' }],
    status: 'play',
    threatDue: false,
  };
}

/** Rounds left, counting this one. */
export const roundsLeft = (s: BattleState) => Math.max(0, s.deadline - s.round + 1);
export const nextThreat = (s: BattleState): Threat => s.mission.threats[(s.round - 1) % s.mission.threats.length];
export const cooldownOf = (s: BattleState, key: string, move: number) => s.cooldown[`${key}:${move}`] ?? 0;
export const isFull = (s: BattleState, key: string) => (s.charge[key] ?? 0) >= CHARGE_FULL;
export const questionOpen = (s: BattleState) => s.question === 'ask';

/** A skill type the daily twist has switched off. */
export const isBanned = (s: BattleState, move: Move) => s.modifier?.kind === 'ban' && s.modifier.type === move.type;
export const specialsOff = (s: BattleState) => s.modifier?.kind === 'no-special';

/** Can this skill be used now (recharged and not switched off)? */
export const usable = (s: BattleState, f: Fighter, i: number) => cooldownOf(s, f.key, i) === 0 && !isBanned(s, f.moves[i]);

/** Can this card act right now? (It needs a usable skill, or a full big-hit special.) */
export function canAct(s: BattleState, key: string): boolean {
  if (s.status !== 'play' || s.threatDue || questionOpen(s) || s.stunned === key || s.acted.includes(key)) return false;
  const f = s.team.find((x) => x.key === key);
  if (!f) return false;
  return f.moves.some((_, i) => usable(s, f, i)) || (!specialsOff(s) && f.ability.kind === 'strike' && isFull(s, key));
}

/** Cards still to act this round. */
export const waitingCards = (s: BattleState) => s.team.filter((f) => canAct(s, f.key));

function powerOf(s: BattleState, f: Fighter): number {
  return f.power + s.bonus + (s.boostUntil >= s.round ? 3 : 0) + (s.answerBoost === s.round ? ANSWER_POWER : 0);
}

/** What a skill would do right now with a "good" tap (shown on the button before you tap it). */
export function preview(s: BattleState, f: Fighter, move: Move, timing: Timing = 'good'): { damage: number; effect: Effect; glitch: boolean } {
  const { mult, effect } = effectOf(s.mission, move.type, s.usedTypes, move.signature);
  const glitch = move.type === s.glitch || move.type === s.glitch2;
  const glitchMult = s.modifier?.kind === 'mega-glitch' ? 2.25 : GLITCH_MULT;
  const m = mult * (move.signature ? SIGNATURE_MULT : 1) * (glitch ? glitchMult : 1)  * TIMING_MULT[timing] * (s.weaken > 0 ? 1.5 : 1);
  return { damage: Math.max(1, Math.round(powerOf(s, f) * m)), effect, glitch };
}

/** Stars for a win: 3 with 2+ rounds to spare, 2 with 1, 1 in the last round. */
export function starsFor(s: BattleState): number {
  if (s.status !== 'won') return 0;
  const spare = s.deadline - s.round;
  return spare >= 2 ? 3 : spare >= 1 ? 2 : 1;
}

/** Stars actually earned: an overqualified team gets at most 1. */
export function earnedStars(s: BattleState): number {
  return isOverqualified(s.level, s.team) ? Math.min(1, starsFor(s)) : starsFor(s);
}

function hit(s: BattleState, dmg: number, key: string): BattleState {
  const problem = Math.max(0, s.problem - dmg);
  return { ...s, problem, dealt: { ...s.dealt, [key]: (s.dealt[key] ?? 0) + dmg }, status: problem <= 0 ? 'won' : s.status };
}

/** After a card acts: if nobody is left to act, the problem's turn is due. */
function afterAct(s: BattleState): BattleState {
  if (s.status !== 'play') return s;
  return waitingCards({ ...s, threatDue: false }).length === 0 ? { ...s, threatDue: true } : s;
}

/** How much a "grow" threat adds: bigger for bigger teams (they hit more often). */
export function growAmount(s: BattleState, base: number): number {
  return Math.round(base * GROW_SCALE * TEAM_HP[Math.max(1, Math.min(3, s.team.length)) - 1] * LEVELS[s.level].grow);
}

/** The problem's turn: its threat (unless blocked), then a new round (or out of time). */
export function resolveThreat(s: BattleState): BattleState {
  if (!s.threatDue || s.status !== 'play') return s;
  const threat = nextThreat(s);
  const log = [...s.log];
  const n: BattleState = { ...s, threatDue: false };
  let stunned: string | null = null;
  if (n.block) {
    n.block = false;
    log.push({ text: `Blocked: ${threat.text}`, tone: 'good' });
  } else if (threat.kind === 'grow') {
    const amount = growAmount(n, threat.amount);
    n.problem = n.problem + amount;
    n.maxProblem = Math.max(n.maxProblem, n.problem);
    log.push({ text: `${threat.text}: problem +${amount}`, tone: 'bad' });
  } else if (threat.kind === 'clock') {
    n.deadline -= 1;
    log.push({ text: `${threat.text}: 1 round less`, tone: 'bad' });
  } else if (n.team.length > 1) {
    // The card that did the most this round gets swamped next round.
    stunned = n.lastActed;
    const who = n.team.find((f) => f.key === stunned)?.name ?? 'A card';
    log.push({ text: `${threat.text}: ${who} is busy next round`, tone: 'bad' });
  } else {
    const amount = growAmount(n, 6);
    n.problem += amount;
    n.maxProblem = Math.max(n.maxProblem, n.problem);
    log.push({ text: `${threat.text}: problem +${amount}`, tone: 'bad' });
  }
  // Next round: skills recharge a step, a new glitch, everyone ready again.
  const cooldown: Record<string, number> = {};
  for (const [k, v] of Object.entries(n.cooldown)) if (v > 1) cooldown[k] = v - 1;
  const round = n.round + 1;
  let next: BattleState = {
    ...n,
    round,
    acted: [],
    stunned,
    cooldown,
    roundTypes: [],
    glitch: glitchFor(n.mission, round),
    glitch2: n.glitch2 !== null ? glitch2For(n.mission, round) : null,
    question: n.question === 'waiting' && round >= CURVEBALL_ROUND ? 'ask' : n.question,
    log,
  };
  if (round > next.deadline) next = { ...next, status: 'lost', question: next.question === 'ask' ? 'waiting' : next.question, log: [...log, { text: 'Out of time!', tone: 'bad' }] };
  return next;
}

/** Your move and, if the round is over, the problem's turn: in one go (tests, simulation). */
export function act(s: BattleState, a: Action): BattleState {
  return resolveThreat(playerMove(s, a));
}

/** Just your move. If the round is over, `threatDue` is set: call resolveThreat next. */
export function playerMove(s: BattleState, a: Action): BattleState {
  if (s.status !== 'play' || s.threatDue) return s;

  if (a.type === 'answer') {
    if (!questionOpen(s)) return s;
    const cb = s.curveball ?? s.mission.curveball;
    if (!a.correct) return { ...s, question: 'wrong', log: [...s.log, { text: `Not quite: ${roleById(cb.right).name}. ${cb.why}`, tone: 'meh' }] };
    const charge = Object.fromEntries(s.team.map((f) => [f.key, Math.min(CHARGE_FULL, (s.charge[f.key] ?? 0) + CHARGE_ANSWER)]));
    return { ...s, question: 'right', charge, answerBoost: s.round, log: [...s.log, { text: `Expert help! ${cb.why}`, tone: 'great' }] };
  }

  const f = s.team.find((x) => x.key === a.key);
  if (!f) return s;

  if (a.type === 'skill') {
    if (!canAct(s, f.key)) return s;
    const move = f.moves[a.move];
    if (!move || !usable(s, f, a.move)) return s;
    const timing = a.timing ?? 'good';
    const p = preview(s, f, move, timing);
    const great = p.effect === 'super' || p.effect === 'fresh';
    const roundTypes = s.roundTypes.includes(move.type) ? s.roundTypes : [...s.roundTypes, move.type];
    const bits = [
      timing === 'perfect' ? 'PERFECT' : timing === 'miss' ? 'Oops' : '',
      move.signature ? 'signature' : '',
      p.effect === 'super' ? 'super effective' : p.effect === 'fresh' ? 'new type ×2' : p.effect === 'weak' ? 'not very effective' : '',
      p.glitch ? 'glitch ⚡' : '',
    ].filter(Boolean);
    let n: BattleState = {
      ...s,
      acted: [...s.acted, f.key],
      lastActed: f.key,
      cooldown: { ...s.cooldown, [`${f.key}:${a.move}`]: cooldownFor(move) },
      charge: {
        ...s.charge,
        [f.key]: Math.min(CHARGE_FULL, (s.charge[f.key] ?? 0) + CHARGE_HIT + (timing === 'perfect' ? CHARGE_PERFECT : 0) + (great ? CHARGE_GREAT : 0)),
      },
      weaken: Math.max(0, s.weaken - 1),
      roundTypes,
      usedTypes: s.usedTypes.includes(move.type) ? s.usedTypes : [...s.usedTypes, move.type],
      perfects: s.perfects + (timing === 'perfect' ? 1 : 0),
      log: [
        ...s.log,
        {
          text: `${f.name} used ${move.name}: −${p.damage}${bits.length ? ` (${bits.join(', ')})` : ''}`,
          tone: great || timing === 'perfect' ? 'great' : p.effect === 'weak' || timing === 'miss' ? 'meh' : 'good',
          damage: p.damage,
        },
      ],
    };
    n = hit(n, p.damage, f.key);
    return afterAct(n);
  }

  // Signature ability: when its meter is full.
  if (specialsOff(s) || !isFull(s, f.key) || s.status !== 'play' || questionOpen(s) || s.stunned === f.key) return s;
  const charge = { ...s.charge, [f.key]: 0 };
  const say = (text: string, damage?: number): LogLine => ({ text: `${f.name}: ${f.ability.name}! ${text}`, tone: 'great', damage });
  switch (f.ability.kind) {
    case 'strike': {
      // An attack: 3× power whatever the mission. It's this card's action for the round.
      if (s.acted.includes(f.key)) return s;
      const dmg = Math.round(powerOf(s, f) * 3 * (s.weaken > 0 ? 1.5 : 1));
      let n: BattleState = { ...s, charge, acted: [...s.acted, f.key], lastActed: f.key, weaken: Math.max(0, s.weaken - 1), log: [...s.log, say(`−${dmg}`, dmg)] };
      n = hit(n, dmg, f.key);
      return afterAct(n);
    }
    // The others are free: any time, even after the card has acted.
    case 'block':
      return { ...s, charge, block: true, log: [...s.log, say('The next threat is blocked.')] };
    case 'weaken':
      return { ...s, charge, weaken: 3, log: [...s.log, say('Weak spot found: next 3 hits +50%.')] };
    case 'boost':
      return { ...s, charge, boostUntil: s.round + 1, log: [...s.log, say('Team boost: +3 power this round and next.')] };
    case 'time':
      return { ...s, charge, deadline: s.deadline + 1, log: [...s.log, say('+1 round before the deadline.')] };
  }
}

/** The careers in the curveball: the right one, the wrong one and (Pro and Expert) one more from another diploma. */
export function curveballOptions(mission: Mission, choices: 2 | 3, cb: Curveball = mission.curveball): number[] {
  const ids = [cb.right, cb.wrong];
  if (choices === 3) {
    const used = new Set([roleById(cb.right).track, roleById(cb.wrong).track]);
    const pool = ROLES.filter((r) => !used.has(r.track));
    let h = 11;
    for (const ch of cb.text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    ids.push(pool[h % pool.length].id);
  }
  // A fixed shuffle per mission, so the right answer isn't always first.
  let h = 3;
  for (const ch of cb.text) h = (h * 17 + ch.charCodeAt(0)) >>> 0;
  const shift = h % ids.length;
  return [...ids.slice(shift), ...ids.slice(0, shift)];
}


/**
 * How fast the timing needle crosses the bar (ms per side), picked fresh for each tap so it can't
 * be learned: the usual speed 20% of the time, otherwise quicker, up to very quick. Never slower
 * than the usual speed.
 */
export const TIMING_SWEEP_MS = 850;
export function timingSweepMs(rand: () => number = Math.random): number {
  const r = rand();
  if (r < 0.2) return TIMING_SWEEP_MS; // usual
  if (r < 0.65) return Math.round(520 + rand() * 200); // quicker: 520–720 ms
  return Math.round(330 + rand() * 150); // very quick: 330–480 ms
}
