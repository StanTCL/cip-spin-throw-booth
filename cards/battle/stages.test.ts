import { describe, expect, it } from 'vitest';
import { BOSS_ID, MISSIONS } from './missions';
import type { MissionProgress } from './progress';
import { bossReady, nextSpot, rowOpen, stageOpen, STAGES, STAGE_COUNT } from './stages';

const prog = (stars: Record<string, number>): MissionProgress => ({ stars, ranks: {}, xp: {}, medals: {}, daily: { lastWon: '', streak: 0 }, shiftBest: 0, packs: {}, wins: 0, careerWins: {}, upgrades: {} });

describe('stage path', () => {
  it('every stage is a real ordinary mission, 5 per level', () => {
    const ids = new Set(MISSIONS.map((m) => m.id));
    for (const row of Object.values(STAGES)) {
      expect(row).toHaveLength(STAGE_COUNT);
      for (const id of row) expect(ids.has(id) && id !== BOSS_ID).toBe(true);
    }
  });
  it('a stage needs ★★★ on the one before; the boss needs all five', () => {
    let p = prog({});
    expect(nextSpot(p)).toEqual({ level: 'intern', stage: 0 });
    expect(stageOpen(p, 'intern', 1)).toBe(false);
    p = prog({ [`${STAGES.intern[0]}:intern`]: 2 });
    expect(stageOpen(p, 'intern', 1)).toBe(false);
    p = prog({ [`${STAGES.intern[0]}:intern`]: 3 });
    expect(stageOpen(p, 'intern', 1)).toBe(true);
    const all = Object.fromEntries(STAGES.intern.map((id) => [`${id}:intern`, 3]));
    expect(bossReady(prog(all), 'intern')).toBe(true);
    expect(nextSpot(prog(all))).toEqual({ level: 'intern', stage: 'boss' });
    expect(rowOpen(prog(all), 'pro')).toBe(false);
  });
  it('beating a boss opens the next row', () => {
    const all = Object.fromEntries(STAGES.intern.map((id) => [`${id}:intern`, 3]));
    const p = prog({ ...all, [`${BOSS_ID}:intern`]: 1 });
    expect(rowOpen(p, 'pro')).toBe(true);
    expect(nextSpot(p)).toEqual({ level: 'pro', stage: 0 });
    expect(rowOpen(p, 'expert')).toBe(false);
  });
});
