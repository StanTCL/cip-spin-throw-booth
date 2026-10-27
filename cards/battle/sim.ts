import { act, BattleOptions, BattleState, canAct, effectOf, Fighter, isFull, makeFighter, preview, questionOpen, specialsOff, STARTER, startBattle, starsFor, Timing, usable, waitingCards } from './engine';
import { Mission, MISSIONS } from './missions';

export interface SimOptions {
  abilities?: boolean;
  /** Chance of each tap timing (perfect, good, miss), from a seeded random number. */
  timing?: { perfect: number; miss: number };
  answerRight?: boolean;
  seed?: number;
  battle?: BattleOptions;
}

/** A simple "sensible player": answers, uses full meters, then the hardest hit available. */
export function autoPlay(mission: Mission, team: Fighter[], opts: SimOptions = {}): BattleState {
  const { abilities = true, timing = { perfect: 0, miss: 0 }, answerRight = true } = opts;
  let seed = opts.seed ?? 12345;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tap = (): Timing => {
    const r = rnd();
    return r < timing.perfect ? 'perfect' : r < timing.perfect + timing.miss ? 'miss' : 'good';
  };
  let s = startBattle(mission, team, opts.battle);
  for (let guard = 0; s.status === 'play' && guard < 200; guard++) {
    if (questionOpen(s)) {
      s = act(s, { type: 'answer', correct: answerRight });
      continue;
    }
    if (abilities && !specialsOff(s)) {
      const free = s.team.find((f) => f.ability.kind !== 'strike' && isFull(s, f.key) && s.stunned !== f.key);
      if (free) {
        s = act(s, { type: 'ability', key: free.key });
        continue;
      }
    }
    let best: { key: string; move: number; dmg: number } | null = null;
    for (const f of waitingCards(s)) {
      f.moves.forEach((m, i) => {
        if (!usable(s, f, i)) return;
        const d = preview(s, f, m).damage;
        if (!best || d > best.dmg) best = { key: f.key, move: i, dmg: d };
      });
    }
    const b = best as { key: string; move: number; dmg: number } | null;
    const striker = abilities && !specialsOff(s) && waitingCards(s).find((f) => f.ability.kind === 'strike' && isFull(s, f.key));
    if (striker && (!b || striker.power * 3 >= b.dmg)) s = act(s, { type: 'ability', key: striker.key });
    else if (b) s = act(s, { type: 'skill', key: b.key, move: b.move, timing: tap() });
    else {
      // Nothing usable (all skills recharging): this can't happen with 4 skills and a 2-round
      // cooldown, but never loop forever.
      if (!s.team.some((f) => canAct(s, f.key))) break;
      break;
    }
  }
  return s;
}

/** Seeded random numbers for reports. */
function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export interface CareerStrength {
  roleId: number;
  /** Missions (of 10) where at least one of its skills does ×2. */
  cover: number;
  /** Win rate with just the CIP Student beside it, across all 10 missions. */
  duo: number;
  duoStars: number;
  /** Win rate of random 3-card teams that include it. */
  team: number;
}

/** How strong each career is, played by a typical player (30% perfect taps, 20% misses). */
export function careerStrengths(roleIds: number[], tries = 8): CareerStrength[] {
  const ms = MISSIONS.filter((m) => m.track !== 'boss');
  const timing = { perfect: 0.3, miss: 0.2 };
  return roleIds.map((id) => {
    const f = makeFighter(id, 'common');
    const cover = ms.filter((m) => f.moves.some((mv) => effectOf(m, mv.type).mult > 1)).length;
    let duoW = 0;
    let duoS = 0;
    for (const m of ms)
      for (let k = 0; k < tries; k++) {
        const s = autoPlay(m, [STARTER, f], { timing, seed: k + 1 });
        if (s.status === 'won') duoW++;
        duoS += starsFor(s);
      }
    const rnd = rng(id * 99);
    let teamW = 0;
    const N = ms.length * tries;
    for (let k = 0; k < N; k++) {
      const others = new Set<number>();
      while (others.size < 2) {
        const x = 1 + Math.floor(rnd() * 25);
        if (x !== id) others.add(x);
      }
      const s = autoPlay(ms[k % ms.length], [f, ...[...others].map((x) => makeFighter(x, 'common'))], { timing, seed: k + 1 });
      if (s.status === 'won') teamW++;
    }
    return { roleId: id, cover, duo: duoW / (ms.length * tries), duoStars: duoS / (ms.length * tries), team: teamW / N };
  });
}

/** Per mission: how often a typical player passes with a random 3-card team, and with 3 stars. */
export function missionPassRates(tries = 200): { id: string; pass: number; three: number; heroes: number }[] {
  const timing = { perfect: 0.3, miss: 0.2 };
  return MISSIONS.map((m) => {
    const rnd = rng(m.id.length * 31 + 7);
    let pass = 0;
    let three = 0;
    for (let k = 0; k < tries; k++) {
      const ids = new Set<number>();
      while (ids.size < 3) ids.add(1 + Math.floor(rnd() * 25));
      const s = autoPlay(m, [...ids].map((x) => makeFighter(x, 'common')), { timing, seed: k + 1 });
      if (s.status === 'won') pass++;
      if (starsFor(s) === 3) three++;
    }
    let heroes = 0;
    for (let k = 0; k < 20; k++) if (autoPlay(m, m.heroes.slice(0, 3).map((x) => makeFighter(x, 'common')), { timing, seed: k + 1 }).status === 'won') heroes++;
    return { id: m.id, pass: pass / tries, three: three / tries, heroes: heroes / 20 };
  });
}
