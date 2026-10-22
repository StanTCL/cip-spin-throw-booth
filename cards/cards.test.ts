import { describe, expect, it } from 'vitest';
import { drawEdition, EDITIONS, ODDS, oddsFor, result } from './edition';
import { randomRole, ROLES, roleById } from './roles';
import { cardFromParams, cardToParams } from './params';

describe('roles', () => {
  it('has the 24 roles, numbered 1-24, with unique art file names', () => {
    expect(ROLES.map((r) => r.id)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    expect(new Set(ROLES.map((r) => r.art)).size).toBe(24);
    expect(roleById(1).art).toBe('role-01-software-engineer.png');
    expect(roleById(2).art).toBe('role-02-web-mobile-developer.png');
    expect(roleById(14).art).toBe('role-14-iot-robotics-engineer.png');
    expect(roleById(19).art).toBe('role-19-technical-support-specialist.png');
  });

  it('picks every role evenly', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 24; i++) seen.add(randomRole(() => (i + 0.5) / 24).id);
    expect(seen.size).toBe(24);
  });
});

describe('editions', () => {
  it('every band of odds adds up to 100', () => {
    for (const b of ODDS) expect(Object.values(b.odds).reduce((a, x) => a + x, 0)).toBe(100);
  });

  it('result mixes dart accuracy (60%) and quiz (40%)', () => {
    expect(result(100, 3, 3)).toBe(100);
    expect(result(50, 0, 3)).toBe(30);
    expect(result(0, 3, 3)).toBe(40);
  });

  it('a better result makes rarer editions more likely, never certain', () => {
    const rank = (score: number) => {
      let total = 0;
      for (let i = 0; i < 1000; i++) total += EDITIONS.indexOf(drawEdition(score, () => (i + 0.5) / 1000));
      return total / 1000;
    };
    expect(rank(10)).toBeLessThan(rank(40));
    expect(rank(40)).toBeLessThan(rank(60));
    expect(rank(60)).toBeLessThan(rank(90));
    expect(oddsFor(90).legendary).toBeLessThan(100);
    expect(oddsFor(0).legendary).toBe(0);
  });
});

describe('card links (phone page)', () => {
  it('round-trips a card through the address', () => {
    const card = { roleId: 7, edition: 'epic' as const, serial: 42, accuracy: 81, correct: 2, questions: 3 };
    expect(cardFromParams(new URLSearchParams(cardToParams(card)))).toEqual(card);
  });

  it('falls back safely on a bad address', () => {
    const c = cardFromParams(new URLSearchParams('r=99&e=mythic&a=abc'));
    expect(c.roleId).toBe(1);
    expect(c.edition).toBe('common');
    expect(c.accuracy).toBe(0);
  });
});
