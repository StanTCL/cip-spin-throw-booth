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
import { autoPlay } from './sim';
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
  it('the careers that really do the job win each mission (good taps), and win well with good timing', () => {
    for (const m of MISSIONS.filter((x) => x.track !== 'boss')) {
      const heroes = m.heroes.slice(0, 3).map((id) => makeFighter(id, 'common'));
      expect(autoPlay(m, heroes).status, m.name).toBe('won');
      expect(starsFor(autoPlay(m, heroes, { timing: { perfect: 0.6, miss: 0.1 } })), m.name).toBeGreaterThanOrEqual(2);
    }
  });
  it('one matching card plus the CIP Student can win', () => {
    for (const m of MISSIONS.filter((x) => x.track !== 'boss')) {
      expect(autoPlay(m, [STARTER, makeFighter(m.heroes[0], 'common')], { timing: { perfect: 0.4, miss: 0.1 } }).status, m.name).toBe('won');
    }
  });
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
    s = act(s, { type: 'skill', key: analyst.key, move: 1 }); // round 2 → 3
    expect(cooldownOf(s, analyst.key, 0)).toBe(0); // ready again
    expect(cooldownOf(s, analyst.key, 1)).toBe(1);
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
    expect(teamBonus([makeFighter(1, 'common'), makeFighter(6, 'common'), makeFighter(11, 'common')])).toBe(2);
    expect(problemFor(m, [analyst])).toBeLessThan(problemFor(m, [analyst, engineer]));
  });
  it('the boss grows with your ranks', () => {
    const boss = missionById(BOSS_ID)!;
    expect(problemFor(boss, [makeFighter(1, 'common', 2), makeFighter(6, 'common', 1), STARTER])).toBeGreaterThan(problemFor(boss, [makeFighter(1, 'common'), makeFighter(6, 'common'), STARTER]));
  });
  it('roster keeps the best version of each career; ranks add power', () => {
    const r = rosterFrom([{ roleId: 6, edition: 'common' }, { roleId: 6, edition: 'epic' }], [6, 9]);
    expect(r.map((f) => [f.roleId, f.edition])).toEqual([[6, 'epic'], [9, 'explorer']]);
    expect(makeFighter(1, 'common', 2).power).toBe(9);
    expect(makeFighter(1, 'common', 99).rank).toBe(3);
  });
});
