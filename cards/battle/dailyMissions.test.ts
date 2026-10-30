import { beforeEach, describe, expect, it } from 'vitest';
import { claimDaily, dailyStatus, dailyTick, GOALS, pickGoals, untilMidnight, type Open } from './dailyMissions';

const store: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  } as Storage;
  (globalThis as unknown as { window: unknown }).window = { dispatchEvent: () => true };
});

const all: Open = { played: true, dailyChallenge: true, shift: true, quiz: true };
const none: Open = { played: false, dailyChallenge: false, shift: false, quiz: false };

describe('daily missions', () => {
  it('picks three different goals, the same all day, starting with an easy one', () => {
    for (const day of ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02']) {
      const g = pickGoals(day, all);
      expect(g).toHaveLength(3);
      expect(new Set(g).size).toBe(3);
      expect(['play2', 'win1']).toContain(g[0]);
      expect(pickGoals(day, all)).toEqual(g);
    }
  });

  it('only picks goals a new player can do', () => {
    for (let d = 1; d <= 28; d++) {
      const g = pickGoals(`2026-11-${String(d).padStart(2, '0')}`, none);
      for (const id of g) expect(['play2', 'win1', 'three', 'win3']).toContain(id);
    }
  });

  it('counts progress, even from before the goals were picked', () => {
    dailyTick('win');
    dailyTick('play');
    const st = dailyStatus(all);
    for (const g of st.goals) if (g.event === 'win' || g.event === 'play') expect(g.have).toBeGreaterThan(0);
  });

  it('gives the reward once, only when all three are done', () => {
    const st = dailyStatus(all);
    expect(claimDaily()).toBe(false);
    for (const g of st.goals) dailyTick(GOALS[g.id].event, GOALS[g.id].need);
    expect(dailyStatus(all).allDone).toBe(true);
    expect(claimDaily()).toBe(true);
    expect(claimDaily()).toBe(false);
    expect(dailyStatus(all).claimed).toBe(true);
  });

  it('shows the time left until midnight', () => {
    expect(untilMidnight(new Date(2026, 9, 30, 22, 15))).toBe('1 h 45 min');
    expect(untilMidnight(new Date(2026, 9, 30, 23, 50))).toBe('10 min');
  });
});
