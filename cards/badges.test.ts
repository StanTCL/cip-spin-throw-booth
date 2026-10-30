import { describe, expect, it } from 'vitest';
import { earnedBadges } from './Badges';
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
  it('the gold CIP badge needs all five', () => {
    const all = ROLES.map((r) => r.id);
    expect(earnedBadges([], all.slice(1)).has('cip')).toBe(false);
    const got = earnedBadges([], all);
    expect(got.has('cip')).toBe(true);
    expect(got.size).toBe(6);
  });
});
