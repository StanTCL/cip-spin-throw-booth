import { describe, expect, it } from 'vitest';
import { addGrowth, dayName, emptyCounts, lapseDays, lapseOrder, leavesOf, todayOf, tvStats, Growth } from './growth';

const g = (over: Partial<Growth>): Growth => ({ kind: 'card', id: 'x', roleId: 1, day: '2027-01-08', at: 0, legendary: false, ...over });

describe('TV tree growth', () => {
  it('starts every career at zero', () => {
    const c = emptyCounts();
    expect(Object.keys(c)).toHaveLength(25);
    expect(leavesOf(c[1])).toBe(0);
  });

  it('adds booth cards and phone unlocks as leaves, today and legendary counted', () => {
    let c = emptyCounts();
    c = addGrowth(c, g({ legendary: true }), '2027-01-08');
    c = addGrowth(c, g({ kind: 'phone', day: '2027-01-07' }), '2027-01-08');
    expect(c[1]).toEqual({ cards: 1, cardsToday: 1, phone: 1, phoneToday: 0, legend: 1 });
    expect(leavesOf(c[1])).toBe(2);
    expect(todayOf(c[1])).toBe(1);
  });

  it('leaves the counts alone for a career not on the tree', () => {
    const c = emptyCounts();
    expect(addGrowth(c, g({ roleId: 99 }), '2027-01-08')).toBe(c);
  });

  it('does not change the counts it was given', () => {
    const c = emptyCounts();
    addGrowth(c, g({}), '2027-01-08');
    expect(c[1].cards).toBe(0);
  });

  it('sums the corner numbers', () => {
    let c = emptyCounts();
    c = addGrowth(c, g({ roleId: 1, legendary: true }), '2027-01-08');
    c = addGrowth(c, g({ roleId: 2, day: '2027-01-01' }), '2027-01-08');
    c = addGrowth(c, g({ roleId: 3, kind: 'phone' }), '2027-01-08');
    expect(tvStats(c, 1)).toEqual({ explorersToday: 1, explorersSoFar: 2, legendToday: 1, legendSoFar: 1, phoneSoFar: 1, pathways: 3 });
  });

  it('plays the three event days, or the three days up to today before then', () => {
    expect(lapseDays('2027-01-12', '2027-01-09')).toEqual(['2027-01-07', '2027-01-08', '2027-01-09']);
    expect(lapseDays('2026-12-31', '2027-01-09')).toEqual(['2026-12-29', '2026-12-30', '2026-12-31']);
    expect(lapseDays('2027-03-01', '2027-02-28')).toEqual(['2027-02-26', '2027-02-27', '2027-02-28']);
  });

  it('names days like the TV clock', () => {
    expect(dayName('2027-01-07')).toBe('Thu 7 Jan');
  });

  it('orders the replay by time across the days, spreading leaves with no time through their day', () => {
    const days = ['2027-01-07', '2027-01-08', '2027-01-09'];
    const noon8 = Date.UTC(2027, 0, 8, 4); // 12 noon Singapore on 8 Jan
    const list = [g({ id: 'b', day: '2027-01-08', at: noon8 }), g({ id: 'a', day: '2027-01-07' }), g({ id: 'x', day: '2027-01-02' }), g({ id: 'c', day: '2027-01-09', at: 0 })];
    const out = lapseOrder(list, days);
    expect(out.map((o) => o.id)).toEqual(['a', 'b', 'c']);
    expect(out[1].f).toBeCloseTo((1 + 0.5) / 3, 5);
    for (const o of out) expect(o.f).toBeGreaterThanOrEqual(0);
  });
});
