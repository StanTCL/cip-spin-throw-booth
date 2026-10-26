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

import { decodeCard, encodeCard, formatCode, normaliseCode } from './code';
import { EDITIONS as ALL_EDITIONS } from './edition';

describe('card codes', () => {
  const sample = { roleId: 7, edition: 'epic' as const, serial: 42, accuracy: 81, correct: 2, questions: 3 };

  it('round-trips every role, edition and score range', () => {
    for (let roleId = 1; roleId <= 24; roleId++)
      for (const edition of ALL_EDITIONS)
        for (const [accuracy, correct, questions, serial] of [[0, 0, 1, 0], [100, 5, 5, 131071], [57, 2, 3, 1234]]) {
          const c = { roleId, edition, accuracy, correct, questions, serial };
          const code = encodeCard(c);
          expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{9}$/);
          expect(decodeCard(code)).toEqual(c);
        }
  });

  it('accepts typed variations: lower case, dashes, spaces, look-alike letters', () => {
    const code = encodeCard(sample);
    expect(decodeCard(formatCode(code).toLowerCase())).toEqual(sample);
    expect(decodeCard(` ${code.slice(0, 4)} ${code.slice(4)} `)).toEqual(sample);
    expect(normaliseCode('o1l-iu')).toBe('0111V');
  });

  it('rejects a single mistyped character or two swapped characters', () => {
    const code = encodeCard(sample);
    const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    let caught = 0;
    let tried = 0;
    for (let i = 0; i < 9; i++)
      for (const ch of alphabet) {
        if (ch === code[i]) continue;
        tried++;
        if (decodeCard(code.slice(0, i) + ch + code.slice(i + 1)) === null) caught++;
      }
    expect(caught / tried).toBeGreaterThan(0.95);
    for (let i = 0; i < 8; i++) {
      if (code[i] === code[i + 1]) continue;
      const swapped = code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2);
      expect(decodeCard(swapped)).toBeNull();
    }
  });

  it('neighbouring cards get very different codes', () => {
    const a = encodeCard({ ...sample, serial: 100 });
    const b = encodeCard({ ...sample, serial: 101 });
    let same = 0;
    for (let i = 0; i < 9; i++) if (a[i] === b[i]) same++;
    expect(same).toBeLessThan(6);
  });

  it('formats for reading aloud', () => {
    expect(formatCode('k7q29xmap')).toBe('K7Q-29X-MAP');
  });
});
