import { describe, expect, it } from 'vitest';
import { FOUNDING_BADGE_ROLE_IDS, badgeStates, earnedBadges, epicCareers } from './Badges';
import { encodeCard } from './code';
import { ROLES } from './roles';

const card = (roleId: number, edition: 'common' | 'legendary' = 'common') => ({ c: encodeCard({ roleId, edition, serial: 1, accuracy: 50, correct: 2, questions: 3 }) });
const ids = (t: string) => ROLES.filter((r) => r.track === t).map((r) => r.id);
type Ups = Record<number, 'rare' | 'epic' | 'legendary'>;

describe('diploma badges: silver and gold', () => {
  it('diploma silver needs all 5 careers, from cards or quiz unlocks', () => {
    const it5 = ids('it');
    expect(badgeStates(it5.slice(0, 4).map((i) => card(i)), [], {}).it.tier).toBe(0);
    expect(badgeStates(it5.slice(0, 3).map((i) => card(i)), it5.slice(3), {}).it.tier).toBe(1);
    expect(earnedBadges([], it5, {}).has('ai')).toBe(false);
  });
  it('diploma gold needs all 5 at Epic or better', () => {
    const ai5 = ids('ai');
    const ups: Ups = Object.fromEntries(ai5.map((id) => [id, 'epic']));
    ups[ai5[0]] = 'rare';
    let s = badgeStates([], ai5, ups).ai;
    expect(s.tier).toBe(1);
    expect(s.epic).toBe(4);
    // A booth Legendary card counts.
    s = badgeStates([card(ai5[0], 'legendary')], ai5, ups).ai;
    expect(s.tier).toBe(2);
    // Epic upgrades on careers not collected do not count.
    expect(badgeStates([], ai5.slice(1), Object.fromEntries(ai5.map((id) => [id, 'epic']))).ai.tier).toBe(0);
  });
  it('CIP silver needs all 25; gold needs all 25 at Epic or better', () => {
    const all = ROLES.map((r) => r.id);
    expect(badgeStates([], all.slice(1), {}).cip.tier).toBe(0);
    const plain = badgeStates([], all, {});
    expect(plain.cip.tier).toBe(1);
    expect(earnedBadges([], all, {}).size).toBe(6);
    const ups: Ups = Object.fromEntries(all.map((id) => [id, 'epic']));
    ups[7] = 'rare';
    expect(badgeStates([], all, ups).cip.tier).toBe(1);
    ups[7] = 'legendary';
    const st = badgeStates([], all, ups);
    expect(Object.values(st).every((b) => b.tier === 2)).toBe(true);
    expect(epicCareers([], ups)).toBe(25);
  });
  it('founding badge requirements remain immutable if the career catalogue expands', () => {
    // This simulates a later expansion without changing production role IDs.
    const base = ROLES.slice();
    const original = FOUNDING_BADGE_ROLE_IDS.it;
    try {
      ROLES.push({
        ...base[0],
        id: 26,
        track: 'it',
        name: 'Product Manager',
        art: '26.png',
      });
      const firstFive = [1, 2, 3, 4, 5];
      const st = badgeStates([], firstFive, {});
      expect(st.it.tier).toBe(1);
      expect(st.it.total).toBe(5);
      expect(st.cip.total).toBe(25);
      expect(original).toEqual([1, 2, 3, 4, 5]);
      expect(badgeStates([], Array.from({ length: 25 }, (_, i) => i + 1), {}).cip.tier).toBe(1);
      const epicUpgrades = Object.fromEntries(firstFive.map((id) => [id, 'epic'])) as Ups;
      expect(badgeStates([], firstFive, epicUpgrades).it.tier).toBe(2);
    } finally {
      ROLES.splice(0, ROLES.length, ...base);
    }
  });

});
