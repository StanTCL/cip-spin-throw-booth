import { describe, expect, it } from 'vitest';
import { makeFighter, rosterFrom } from './engine';
import type { MissionProgress } from './progress';
import { readyCount, upgradeStatus, UPGRADE_NEEDS } from './upgrade';

const prog = (o: Partial<MissionProgress> = {}): MissionProgress => ({
  stars: {}, ranks: {}, xp: {}, medals: {}, daily: { lastWon: '', streak: 0 }, shiftBest: 0, packs: {}, wins: 0, careerWins: {}, upgrades: {}, ...o,
});

describe('rarity upgrades', () => {
  it('an explorer card needs 2 wins to become Common', () => {
    const f = makeFighter(6, 'explorer');
    expect(upgradeStatus(f, prog()).ready).toBe(false);
    const st = upgradeStatus(f, prog({ careerWins: { 6: 2 } }));
    expect(st.to).toBe('common');
    expect(st.ready).toBe(true);
  });

  it('each step asks for more, and the top steps need a promoted rank', () => {
    const order = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
    for (let i = 1; i < order.length; i++) {
      expect(UPGRADE_NEEDS[order[i]].wins).toBeGreaterThan(UPGRADE_NEEDS[order[i - 1]].wins);
      expect(UPGRADE_NEEDS[order[i]].duplicates).toBeGreaterThanOrEqual(UPGRADE_NEEDS[order[i - 1]].duplicates);
    }
    const rare = makeFighter(6, 'uncommon');
    expect(upgradeStatus(rare, prog({ careerWins: { 6: 99 }, xp: { 6: 99 } })).ready).toBe(false); // still an Intern
    expect(upgradeStatus(rare, prog({ careerWins: { 6: 99 }, xp: { 6: 99 }, ranks: { 6: 1 } })).ready).toBe(true);
  });

  it('Legendary is the top; the CIP Student never upgrades', () => {
    expect(upgradeStatus(makeFighter(6, 'legendary'), prog()).to).toBeNull();
    expect(upgradeStatus(makeFighter(0, 'starter'), prog({ careerWins: { 0: 99 } })).ready).toBe(false);
  });

  it('an upgrade beats a lower card, never a higher booth card, and only for careers you have', () => {
    const r = rosterFrom([{ roleId: 6, edition: 'rare' }], [9], {}, {}, { 6: 'uncommon', 9: 'rare', 12: 'epic' });
    expect(r.find((f) => f.roleId === 6)!.edition).toBe('rare');
    expect(r.find((f) => f.roleId === 9)!.edition).toBe('rare');
    expect(r.some((f) => f.roleId === 12)).toBe(false);
    expect(readyCount(r, prog())).toBe(0);
  });
});
