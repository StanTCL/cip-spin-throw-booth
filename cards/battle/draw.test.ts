import { describe, expect, it } from 'vitest';
import { drawMission } from './draw';
import { BOSS_ID, MISSIONS } from './missions';
import type { MissionProgress } from './progress';

const empty = (): MissionProgress => ({ stars: {}, ranks: {}, xp: {}, medals: {}, daily: { lastWon: '', streak: 0 }, shiftBest: 0, packs: {}, wins: 0, careerWins: {}, upgrades: {} });
const seq = (n: number) => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

describe('random next mission', () => {
  const normal = MISSIONS.filter((m) => m.id !== BOSS_ID);
  it('never draws the boss', () => {
    const r = seq(1);
    for (let i = 0; i < 500; i++) expect(drawMission(empty(), r).id).not.toBe(BOSS_ID);
  });
  it('new missions first', () => {
    const p = empty();
    for (const m of normal.slice(0, 9)) p.stars[`${m.id}:intern`] = 1;
    const r = seq(2);
    for (let i = 0; i < 50; i++) expect(drawMission(p, r).id).toBe(normal[9].id);
  });
  it('every mission turns up, and not twice in a row', () => {
    const r = seq(3);
    const seen = new Set<string>();
    let last: string | undefined;
    for (let i = 0; i < 300; i++) {
      const m = drawMission(empty(), r, last);
      expect(m.id).not.toBe(last);
      seen.add(m.id);
      last = m.id;
    }
    expect(seen.size).toBe(normal.length);
  });
  it('once all are cleared, fewer stars = more likely', () => {
    const p = empty();
    for (const m of normal) p.stars[`${m.id}:intern`] = 1;
    for (const l of ['intern', 'pro', 'expert']) p.stars[`${normal[0].id}:${l}`] = 3; // 9 stars
    const r = seq(4);
    const n: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) { const id = drawMission(p, r).id; n[id] = (n[id] ?? 0) + 1; }
    expect(n[normal[0].id] ?? 0).toBeLessThan((n[normal[1].id] ?? 0) / 4);
  });
});

import { claimPromotion } from './progress';
describe('boss promotion', () => {
  it('promotes once per level per day, not on every replay', () => {
    const store: Record<string, string> = {};
    globalThis.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v) } as Storage;
    expect(claimPromotion('intern', '2026-10-30')).toBe(true);
    expect(claimPromotion('intern', '2026-10-30')).toBe(false);
    expect(claimPromotion('pro', '2026-10-30')).toBe(true);
    expect(claimPromotion('intern', '2026-10-31')).toBe(true); // a new day

  });
});
