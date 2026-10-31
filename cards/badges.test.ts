import { describe, expect, it } from 'vitest';
import { earnedBadges, epicCareers } from './Badges';
import { encodeCard } from './code';
import { ROLES } from './roles';

const card = (roleId: number) => ({ c: encodeCard({ roleId, edition: 'common', serial: 1, accuracy: 50, correct: 2, questions: 3 }) });
const ids = (t: string) => ROLES.filter((r) => r.track === t).map((r) => r.id);

describe('diploma badges', () => {
  it('a silver badge needs all 5 careers of a diploma, from cards or quiz unlocks', () => {
    const it5 = ids('it');
    expect(earnedBadges(it5.slice(0, 4).map(card), []).has('it')).toBe(false);
    expect(earnedBadges(it5.slice(0, 3).map(card), it5.slice(3)).has('it')).toBe(true);
    expect(earnedBadges([], it5).has('ai')).toBe(false);
  });
  it('the gold CIP badge needs every career at Epic or better', () => {
    const all = ROLES.map((r) => r.id);
    // All 25 collected but not Epic: five silver badges, no gold.
    const plain = earnedBadges([], all, {});
    expect(plain.size).toBe(5);
    expect(plain.has('cip')).toBe(false);
    // All Epic except one Rare: still no gold.
    const ups = Object.fromEntries(all.map((id) => [id, 'epic'])) as Record<number, 'epic' | 'rare' | 'legendary'>;
    ups[7] = 'rare';
    expect(earnedBadges([], all, ups).has('cip')).toBe(false);
    // Booth Legendary counts too.
    expect(earnedBadges([{ c: encodeCard({ roleId: 7, edition: 'legendary', serial: 1, accuracy: 90, correct: 3, questions: 3 }) }], all, ups).has('cip')).toBe(true);
    ups[7] = 'epic';
    expect(epicCareers([], ups)).toBe(25);
    expect(earnedBadges([], all, ups).size).toBe(6);
  });
});
