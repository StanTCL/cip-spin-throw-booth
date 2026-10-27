import { act, BattleState, canAct, cooldownOf, Fighter, isFull, preview, questionOpen, startBattle, Timing, waitingCards } from './engine';
import { Mission } from './missions';

export interface SimOptions {
  abilities?: boolean;
  /** Chance of each tap timing (perfect, good, miss), from a seeded random number. */
  timing?: { perfect: number; miss: number };
  answerRight?: boolean;
  seed?: number;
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
  let s = startBattle(mission, team);
  for (let guard = 0; s.status === 'play' && guard < 200; guard++) {
    if (questionOpen(s)) {
      s = act(s, { type: 'answer', correct: answerRight });
      continue;
    }
    if (abilities) {
      const free = s.team.find((f) => f.ability.kind !== 'strike' && isFull(s, f.key) && s.stunned !== f.key);
      if (free) {
        s = act(s, { type: 'ability', key: free.key });
        continue;
      }
    }
    let best: { key: string; move: number; dmg: number } | null = null;
    for (const f of waitingCards(s)) {
      f.moves.forEach((m, i) => {
        if (cooldownOf(s, f.key, i) > 0) return;
        const d = preview(s, f, m).damage;
        if (!best || d > best.dmg) best = { key: f.key, move: i, dmg: d };
      });
    }
    const b = best as { key: string; move: number; dmg: number } | null;
    const striker = abilities && waitingCards(s).find((f) => f.ability.kind === 'strike' && isFull(s, f.key));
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
