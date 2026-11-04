import { describe, expect, it } from 'vitest';
import type { MissionProgress } from './progress';
import { encodeProgress, mergeProgress } from './progressLink';

const blank = (): MissionProgress => ({ stars: {}, ranks: {}, xp: {}, medals: {}, daily: { lastWon: '', streak: 0 }, shiftBest: 0, packs: {}, wins: 0, careerWins: {}, upgrades: {} });

describe('progress in the saved link', () => {
  it('nothing to carry: empty code', () => expect(encodeProgress(blank())).toBe(''));
  it('carries stars, upgrades, ranks and the rest to a new phone', () => {
    const p: MissionProgress = { ...blank(), stars: { 'launch-crash:intern': 3, 'city-outage:pro': 1 }, upgrades: { 1: 'epic', 11: 'legendary' }, ranks: { 1: 2 }, xp: { 6: 4 }, medals: { 1: 2 }, careerWins: { 1: 9 }, wins: 14, shiftBest: 12, daily: { lastWon: '2026-11-01', streak: 3 }, packs: { x: true } };
    const code = encodeProgress(p);
    expect(code.length).toBeLessThan(200);
    const got = mergeProgress(blank(), code);
    expect(got.stars).toEqual(p.stars);
    expect(got.upgrades).toEqual(p.upgrades);
    expect(got.ranks).toEqual(p.ranks);
    expect(got.careerWins).toEqual({ 1: 9 });
    expect([got.wins, got.shiftBest, got.daily.streak]).toEqual([14, 12, 3]);
    expect(got.packs).toEqual({}); // daily claims stay behind
  });
  it('never takes anything away: the higher value wins', () => {
    const here: MissionProgress = { ...blank(), stars: { 'launch-crash:intern': 3 }, upgrades: { 1: 'legendary' }, wins: 20 };
    const link: MissionProgress = { ...blank(), stars: { 'launch-crash:intern': 1, 'bug-swarm:intern': 2 }, upgrades: { 1: 'rare', 2: 'epic' }, wins: 5 };
    const got = mergeProgress(here, encodeProgress(link));
    expect(got.stars).toEqual({ 'launch-crash:intern': 3, 'bug-swarm:intern': 2 });
    expect(got.upgrades).toEqual({ 1: 'legendary', 2: 'epic' });
    expect(got.wins).toBe(20);
  });
  it('ignores a broken code', () => expect(mergeProgress(blank(), '1!!!')).toEqual(blank()));
});
