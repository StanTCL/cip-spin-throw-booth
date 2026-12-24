import { describe, expect, it } from 'vitest';
import {
  curveballOptions,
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
import { BOSS_ID, curveballsOf, MISSIONS, missionById } from './missions';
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
    for (const m of MISSIONS) {
      const all = curveballsOf(m);
      expect(all.length, m.name).toBe(10);
      expect(new Set(all.map((c) => c.text)).size).toBe(10);
      for (const c of all) {
        expect(c.right).not.toBe(c.wrong);
        expect(ROLES.some((r) => r.id === c.right) && ROLES.some((r) => r.id === c.wrong)).toBe(true);
        for (const ch of [2, 3] as const) expect(curveballOptions(m, ch, c)).toContain(c.right);
      }
    }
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
      // Mixed skill types.
      expect(new Set(f.moves.map((mv) => mv.type)).size, r.name).toBeGreaterThanOrEqual(2);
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

describe('CIP Intern universal starter compatibility', () => {
  it('keeps its existing technical identity and game balance', () => {
    expect(STARTER.roleId).toBe(0);
    expect(STARTER.name).toBe('CIP Intern');
    expect(STARTER.edition).toBe('starter');
    expect(STARTER.power).toBe(3);
    const restored = makeFighter(0, 'starter');
    expect(restored.name).toBe('CIP Intern');
    expect(restored.roleId).toBe(0);
    expect(restored.moves).toEqual(STARTER.moves);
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
  it('timing and glitch change the damage', () => {
    const s = startBattle(m, [analyst, engineer]);
    const mv = analyst.moves[0];
    const good = preview(s, analyst, mv, 'good').damage;
    expect(preview(s, analyst, mv, 'perfect').damage).toBeGreaterThan(good);
    expect(preview(s, analyst, mv, 'miss').damage).toBeLessThan(good);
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
  it('no mix bonus any more; smaller teams face a smaller problem', () => {
    expect(teamBonus([makeFighter(1, 'common'), makeFighter(2, 'common')])).toBe(0);
    expect(teamBonus([makeFighter(1, 'common'), makeFighter(6, 'common'), makeFighter(11, 'common')])).toBe(0); // mix bonus removed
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
  it('each duplicate adds +1 power, up to +3', async () => {
    const { xpPower } = await import('./engine');
    expect([0, 1, 2, 3, 4, 6, 9].map(xpPower)).toEqual([0, 1, 2, 3, 3, 3, 3]);
    expect(makeFighter(6, 'common', 0, 2).power - makeFighter(6, 'common', 0, 0).power).toBe(2);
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

describe('levels, daily challenge and endless shift', () => {
  const m = missionById('messy-sheet')!;
  const commons = [6, 1, 11].map((id) => makeFighter(id, 'common'));
  const legends = [6, 1, 11].map((id) => makeFighter(id, 'legendary'));
  it('harder levels mean a bigger problem and (Expert) fewer rounds and two glitches', async () => {
    const { startBattle: sb } = await import('./engine');
    const a = sb(m, commons, { level: 'intern' });
    const b = sb(m, commons, { level: 'pro' });
    const c = sb(m, commons, { level: 'expert' });
    expect(a.problem).toBeLessThan(b.problem);
    expect(b.problem).toBeLessThan(c.problem);
    expect(c.deadline).toBe(a.deadline - 1);
    expect(a.glitch2).toBeNull();
    expect(c.glitch2).not.toBeNull();
    expect(c.glitch2).not.toBe(c.glitch);
  });
  it('a team over the power limit is overqualified: at most 1 star', async () => {
    const { isOverqualified, earnedStars, teamPower, LEVELS } = await import('./engine');
    expect(teamPower(commons)).toBeLessThanOrEqual(LEVELS.intern.powerCap);
    expect(isOverqualified('intern', legends)).toBe(true);
    expect(isOverqualified('expert', legends)).toBe(false);
    const s = autoPlay(m, legends, { timing: { perfect: 1, miss: 0 }, battle: { level: 'intern' } });
    expect(s.status).toBe('won');
    expect(starsFor(s)).toBe(3);
    expect(earnedStars(s)).toBe(1);
  });
  it('typical players: Intern is friendly with Common cards; Expert needs strong cards', () => {
    const typical = { perfect: 0.3, miss: 0.2 };
    const rate = (team: ReturnType<typeof makeFighter>[], level: 'intern' | 'pro' | 'expert') => {
      let w = 0;
      for (const mm of MISSIONS.filter((x) => x.track !== 'boss')) for (let k = 1; k <= 4; k++) if (autoPlay(mm, team, { timing: typical, seed: k, battle: { level } }).status === 'won') w++;
      return w / 40;
    };
    expect(rate(commons, 'intern')).toBeGreaterThanOrEqual(0.8);
    expect(rate(commons, 'expert')).toBeLessThan(0.5);
    expect(rate(legends, 'expert')).toBeGreaterThanOrEqual(0.6);
  });
  it('banned skills cannot be used; specials can be switched off', async () => {
    const { startBattle: sb, playerMove, usable } = await import('./engine');
    const f = makeFighter(6, 'common'); // Data Analyst: mostly Data
    const s = sb(m, [f], { modifier: { kind: 'ban', type: 'data' } });
    const dataMove = f.moves.findIndex((mv) => mv.type === 'data');
    expect(usable(s, f, dataMove)).toBe(false);
    expect(playerMove(s, { type: 'skill', key: f.key, move: dataMove })).toBe(s);
    const s2 = { ...sb(m, [f], { modifier: { kind: 'no-special' } }), charge: { [f.key]: 100 } };
    expect(playerMove(s2, { type: 'ability', key: f.key })).toBe(s2);
  });
  it('a 3-choice curveball has the right answer and a career from another diploma', async () => {
    const { curveballOptions } = await import('./engine');
    for (const mm of MISSIONS) {
      const o = curveballOptions(mm, 3);
      expect(o).toHaveLength(3);
      expect(o).toContain(mm.curveball.right);
      expect(new Set(o).size).toBe(3);
    }
  });
  it('the daily challenge is the same all day and changes day to day', async () => {
    const { dailyFor } = await import('./daily');
    expect(dailyFor('2026-11-02')).toEqual(dailyFor('2026-11-02'));
    const days = Array.from({ length: 14 }, (_, i) => dailyFor(`2026-11-${String(i + 1).padStart(2, '0')}`));
    expect(new Set(days.map((d) => d.mission.id + d.modifier.kind)).size).toBeGreaterThan(7);
    for (const d of days) if (d.modifier.kind === 'ban') expect(d.mission.weak).not.toContain(d.modifier.type);
  });
  it('the endless shift gets harder every problem', async () => {
    const { shiftHp } = await import('./daily');
    expect(shiftHp(1)).toBeLessThan(shiftHp(5));
    const { shiftPlan, shiftLevel } = await import('./daily');
    const { LEVELS } = await import('./engine');
    expect([1, 3, 4, 6, 7, 20].map(shiftLevel)).toEqual(['intern', 'intern', 'pro', 'pro', 'expert', 'expert']);
    // The life bar grows by the same steps, even when the rules change level.
    const bar = (n: number) => shiftPlan(n).hpMult * LEVELS[shiftPlan(n).level].hp;
    for (let n = 1; n < 15; n++) expect(bar(n + 1) - bar(n)).toBeCloseTo(0.15, 5);
    // 30 problems without a repeated curveball; every mission once per 10; never twice in a row.
    const { shiftMission, shiftCurveball } = await import('./daily');
    for (let seed = 1; seed <= 300; seed++) {
      const qs = Array.from({ length: 100 }, (_, i) => shiftCurveball(seed, i + 1).text);
      expect(new Set(qs).size).toBe(100);
      for (let r = 0; r < 3; r++) expect(new Set(Array.from({ length: 10 }, (_, i) => shiftMission(seed, r * 10 + i + 1).id)).size).toBe(10);
      for (let n = 1; n < 40; n++) expect(shiftMission(seed, n).id).not.toBe(shiftMission(seed, n + 1).id);
    }
  });
  it('stars are kept per level; medals and promotions are recorded', async () => {
    const store: Record<string, string> = {};
    globalThis.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v) } as Storage;
    // Old saves (before levels) count as Intern stars.
    store.cipMissions = JSON.stringify({ stars: { 'messy-sheet': 2 }, ranks: {}, wins: 1 });
    const { loadProgress, recordResult, levelOpen, missionStars } = await import('./progress');
    expect(loadProgress().stars['messy-sheet:intern']).toBe(2);
    expect(levelOpen(loadProgress(), 'messy-sheet', 'pro')).toBe(true);
    expect(levelOpen(loadProgress(), 'messy-sheet', 'expert')).toBe(false);
    recordResult('messy-sheet', 'pro', 3, [6, 0]);
    const p = loadProgress();
    expect(missionStars(p, 'messy-sheet')).toBe(5);
    expect(p.medals[6]).toBe(2);
    expect(p.medals[0]).toBeUndefined();
    recordResult(BOSS_ID, 'pro', 1, [6], true);
    expect(loadProgress().ranks[6]).toBe(1);
  });
});

describe('limits on new cards', () => {
  const store: Record<string, string> = {};
  const fakeStorage = () => {
    for (const k of Object.keys(store)) delete store[k];
    globalThis.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v) } as Storage;
  };
  it('each mission level gives its card pack once', async () => {
    fakeStorage();
    const { claimPack, markBossTry, bossTriedToday, loadProgress } = await import('./progress');
    // A mission: one pack a day, shared by its three levels.
    expect(claimPack('messy-sheet', 'intern', '2026-11-01')).toBe(true);
    expect(claimPack('messy-sheet', 'pro', '2026-11-01')).toBe(false);
    expect(claimPack('messy-sheet', 'expert', '2026-11-01')).toBe(false);
    expect(claimPack('messy-sheet', 'pro', '2026-11-02')).toBe(true);
    // The boss: one pack per level a day.
    expect(claimPack(BOSS_ID, 'intern', '2026-11-02')).toBe(true);
    expect(claimPack(BOSS_ID, 'intern', '2026-11-02')).toBe(false);
    expect(claimPack(BOSS_ID, 'pro', '2026-11-02')).toBe(true);
    // One boss try per level a day.
    expect(bossTriedToday(loadProgress(), 'pro', '2026-11-02')).toBe(false);
    markBossTry('pro', '2026-11-02');
    expect(bossTriedToday(loadProgress(), 'pro', '2026-11-02')).toBe(true);
    expect(bossTriedToday(loadProgress(), 'expert', '2026-11-02')).toBe(false);
  });
  it('the quiz unlocks at most 3 careers a day', async () => {
    fakeStorage();
    const { quizUnlocksLeft, useQuizUnlock, QUIZ_PER_DAY } = await import('../explorer');
    expect(QUIZ_PER_DAY).toBe(3);
    expect(quizUnlocksLeft()).toBe(3);
    useQuizUnlock();
    expect(quizUnlocksLeft()).toBe(2);
    for (let i = 0; i < 5; i++) useQuizUnlock();
    expect(quizUnlocksLeft()).toBe(0);
    // A new day: the count starts again.
    store.cipQuizUnlocks = JSON.stringify({ date: '2000-01-01', count: 3 });
    expect(quizUnlocksLeft()).toBe(3);
  });
});

describe('timing needle speed', () => {
  it('usual speed about 20% of the time, otherwise faster, never slower', async () => {
    const { timingSweepMs, TIMING_SWEEP_MS } = await import('./engine');
    let s = 99;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const n = 5000;
    const v = Array.from({ length: n }, () => timingSweepMs(rand));
    expect(Math.max(...v)).toBeLessThanOrEqual(TIMING_SWEEP_MS);
    const usual = v.filter((x) => x === TIMING_SWEEP_MS).length / n;
    expect(usual).toBeGreaterThan(0.17);
    expect(usual).toBeLessThan(0.23);
    expect(Math.min(...v)).toBeGreaterThanOrEqual(330);
    expect(v.filter((x) => x < 500).length / n).toBeGreaterThan(0.25);
  });
});
