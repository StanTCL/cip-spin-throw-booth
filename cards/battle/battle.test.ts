import { describe, expect, it } from 'vitest';
import {
  act,
  CHARGE_START,
  cooldownOf,
  effectOf,
  glitchFor,
  makeFighter,
  playerMove,
  preview,
  problemFor,
  resolveThreat,
  rosterFrom,
  STARTER,
  startBattle,
  starsFor,
  teamBonus,
  waitingCards,
} from './engine';
import { BOSS_ID, MISSIONS, missionById } from './missions';
import { autoPlay, careerStrengths } from './sim';
import { ABILITY_KIND, skillType } from './types';
import { ROLES } from '../roles';

describe('missions content', () => {
  it('every career skill has a type and every career an ability', () => {
    for (const r of ROLES) {
      for (const s of r.skills) expect(skillType(s), `${r.name}: ${s}`).toBeTruthy();
      expect(ABILITY_KIND[r.id]).toBeTruthy();
    }
  });
  it('has 2 missions per diploma and a boss, each with a fair curveball', () => {
    for (const t of ['it', 'ai', 'cyber', 'cloud', 'fintech']) expect(MISSIONS.filter((m) => m.track === t)).toHaveLength(2);
    expect(missionById(BOSS_ID)?.track).toBe('boss');
    for (const m of MISSIONS) expect(m.curveball.right).not.toBe(m.curveball.wrong);
  });
  const typical = { perfect: 0.3, miss: 0.2 };
  const winRate = (m: (typeof MISSIONS)[number], team: ReturnType<typeof makeFighter>[], timing = typical) => {
    let w = 0;
    for (let k = 1; k <= 20; k++) if (autoPlay(m, team, { timing, seed: k }).status === 'won') w++;
    return w / 20;
  };
  it('the careers that really do the job usually win each mission, and win well with good timing', () => {
    for (const m of MISSIONS.filter((x) => x.track !== 'boss')) {
      const heroes = m.heroes.slice(0, 3).map((id) => makeFighter(id, 'common'));
      expect(winRate(m, heroes), m.name).toBeGreaterThanOrEqual(0.75);
      expect(starsFor(autoPlay(m, heroes, { timing: { perfect: 0.7, miss: 0.05 } })), m.name).toBeGreaterThanOrEqual(2);
    }
  });
  it('one matching card plus the CIP Student can win', () => {
    for (const m of MISSIONS.filter((x) => x.track !== 'boss')) {
      expect(winRate(m, [STARTER, makeFighter(m.heroes[0], 'common')]), m.name).toBeGreaterThanOrEqual(0.3);
    }
  });
  it('every career has a signature skill on its card and a mix of skill types', () => {
    for (const r of ROLES) {
      const f = makeFighter(r.id, 'common');
      expect(f.moves.filter((mv) => mv.signature), r.name).toHaveLength(1);
      // Mixed skill types (the IT Project Manager is the one pure Plan specialist).
      if (r.id !== 4) expect(new Set(f.moves.map((mv) => mv.type)).size, r.name).toBeGreaterThanOrEqual(2);
      // The signature skill is the career's own: no other career has it.
      const sig = f.moves.find((mv) => mv.signature)!.name;
      expect(ROLES.filter((x) => x.skills.includes(sig)), sig).toHaveLength(1);
    }
  });
  it('careers are balanced: with the CIP Student, each wins within a narrow band', () => {
    const st = careerStrengths(ROLES.map((r) => r.id), 8);
    const duo = st.map((x) => x.duo);
    expect(Math.max(...duo) - Math.min(...duo)).toBeLessThanOrEqual(0.3);
  }, 120000);
  it('the CIP Student alone loses almost every mission', () => {
    const wins = MISSIONS.filter((m) => autoPlay(m, [STARTER]).status === 'won').length;
    expect(wins).toBeLessThanOrEqual(1);
  });
});

describe('turn-based rules', () => {
  const m = missionById('messy-sheet')!;
  const analyst = makeFighter(6, 'common'); // Data Analyst: all Data skills
  const engineer = makeFighter(1, 'common'); // Software Engineer
  it('weak types do double, resisted types half', () => {
    expect(effectOf(m, 'data').mult).toBe(2);
    expect(effectOf(m, 'secure').mult).toBe(0.5);
    expect(effectOf(m, 'build').mult).toBe(1);
  });
  it('each card acts once per round; then the problem takes its turn', () => {
    let s = startBattle(m, [analyst, engineer]);
    s = playerMove(s, { type: 'skill', key: analyst.key, move: 0 });
    expect(s.threatDue).toBe(false);
    expect(playerMove(s, { type: 'skill', key: analyst.key, move: 1 })).toBe(s); // already acted
    expect(waitingCards(s).map((f) => f.key)).toEqual([engineer.key]);
    s = playerMove(s, { type: 'skill', key: engineer.key, move: 0 });
    expect(s.threatDue).toBe(true);
    s = resolveThreat(s);
    expect(s.round).toBe(2);
    expect(s.acted).toEqual([]);
  });
  it('a used skill needs 2 rounds to recharge', () => {
    let s = startBattle(m, [analyst]);
    s = act(s, { type: 'skill', key: analyst.key, move: 0 }); // round 1 → 2
    expect(cooldownOf(s, analyst.key, 0)).toBe(1);
    if (s.question === 'ask') s = act(s, { type: 'answer', correct: true });
    expect(act(s, { type: 'skill', key: analyst.key, move: 0 })).toBe(s); // still recharging
    s = act(s, { type: 'skill', key: analyst.key, move: 2 }); // round 2 → 3
    expect(cooldownOf(s, analyst.key, 0)).toBe(0); // ready again
    expect(cooldownOf(s, analyst.key, 2)).toBe(1);
  });
  it('timing, glitch and combo change the damage', () => {
    const s = startBattle(m, [analyst, engineer]);
    const mv = analyst.moves[0];
    const good = preview(s, analyst, mv, 'good').damage;
    expect(preview(s, analyst, mv, 'perfect').damage).toBeGreaterThan(good);
    expect(preview(s, analyst, mv, 'miss').damage).toBeLessThan(good);
    const s2 = playerMove(s, { type: 'skill', key: engineer.key, move: engineer.moves.findIndex((x) => x.type !== 'data') });
    expect(preview(s2, analyst, mv).combo).toBe(1);
    expect(preview(s2, analyst, mv).damage).toBeGreaterThan(good);
    // The glitch changes every round and is never a type the mission resists.
    const glitches = [1, 2, 3, 4, 5].map((r) => glitchFor(m, r));
    expect(new Set(glitches).size).toBeGreaterThan(2);
    expect(glitches).not.toContain('secure');
  });
  it('abilities charge up, then work when full', () => {
    const blocker = makeFighter(11, 'common'); // Security Analyst: block
    let s = startBattle(missionById('phishing')!, [blocker]);
    expect(s.charge[blocker.key]).toBe(CHARGE_START);
    expect(playerMove(s, { type: 'ability', key: blocker.key })).toBe(s); // not full yet
    s = act(s, { type: 'skill', key: blocker.key, move: 0, timing: 'perfect' });
    if (s.question === 'ask') s = act(s, { type: 'answer', correct: true });
    expect(s.charge[blocker.key]).toBe(100);
    s = playerMove(s, { type: 'ability', key: blocker.key });
    expect(s.block).toBe(true);
    expect(s.charge[blocker.key]).toBe(0);
  });
  it('the curveball comes in round 2; a right answer powers up the team', () => {
    let s = startBattle(m, [analyst]);
    s = act(s, { type: 'skill', key: analyst.key, move: 0 });
    expect(s.question).toBe('ask');
    expect(playerMove(s, { type: 'skill', key: analyst.key, move: 1 })).toBe(s); // answer first
    const before = preview(s, analyst, analyst.moves[1]).damage;
    s = act(s, { type: 'answer', correct: true });
    expect(s.question).toBe('right');
    expect(preview(s, analyst, analyst.moves[1]).damage).toBeGreaterThan(before);
  });
  it('running out of rounds loses', () => {
    const s = autoPlay(missionById('ticket-rush')!, [STARTER]);
    expect(s.status).toBe('lost');
    expect(starsFor(s)).toBe(0);
  });
  it('mixed diplomas give a team bonus; smaller teams face a smaller problem', () => {
    expect(teamBonus([makeFighter(1, 'common'), makeFighter(2, 'common')])).toBe(0);
    expect(teamBonus([makeFighter(1, 'common'), makeFighter(6, 'common'), makeFighter(11, 'common')])).toBe(1);
    expect(problemFor(m, [analyst])).toBeLessThan(problemFor(m, [analyst, engineer]));
  });
  it('the boss grows with your ranks', () => {
    const boss = missionById(BOSS_ID)!;
    expect(problemFor(boss, [makeFighter(1, 'common', 2), makeFighter(6, 'common', 1), STARTER])).toBeGreaterThan(problemFor(boss, [makeFighter(1, 'common'), makeFighter(6, 'common'), STARTER]));
  });
  it('roster keeps the best version of each career; ranks add power', () => {
    const r = rosterFrom([{ roleId: 6, edition: 'common' }, { roleId: 6, edition: 'epic' }], [6, 9]);
    expect(r.map((f) => [f.roleId, f.edition])).toEqual([[6, 'epic'], [9, 'explorer']]);
    expect(makeFighter(1, 'common', 2).power - makeFighter(1, 'common', 0).power).toBe(4);
    expect(makeFighter(1, 'common', 99).rank).toBe(3);
  });
});

describe('experience from duplicate cards', () => {
  it('every 2 XP adds +1 power, up to +3', async () => {
    const { xpPower } = await import('./engine');
    expect([0, 1, 2, 3, 4, 6, 9].map(xpPower)).toEqual([0, 0, 1, 1, 2, 3, 3]);
    expect(makeFighter(6, 'common', 0, 4).power - makeFighter(6, 'common', 0, 0).power).toBe(2);
  });
  it('a duplicate adds 1 XP to that career', async () => {
    const store: Record<string, string> = {};
    globalThis.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v) } as Storage;
    const { addXp, loadProgress } = await import('./progress');
    addXp(6);
    addXp(6);
    expect(loadProgress().xp[6]).toBe(2);
  });
});
