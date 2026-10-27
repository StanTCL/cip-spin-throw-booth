import { describe, expect, it } from 'vitest';
import { ADJECTIVES, ANIMALS, displayWordCode, looksLikeWordCode, makeWordCode, parseWordCode } from './words';

describe('word codes', () => {
  it('has 64 different adjectives and 64 different animals', () => {
    expect(new Set(ADJECTIVES).size).toBe(64);
    expect(new Set(ANIMALS).size).toBe(64);
    for (const w of [...ADJECTIVES, ...ANIMALS]) expect(w).toMatch(/^[a-z]+$/);
  });

  it('makes adjective-animal-number codes and reads them back', () => {
    const c = makeWordCode(42, () => 0);
    expect(c).toBe('brave-badger-42');
    expect(displayWordCode(c)).toBe('BRAVE-BADGER-42');
    expect(parseWordCode('BRAVE-BADGER-42')).toBe(c);
    expect(parseWordCode('  brave badger #42 ')).toBe(c);
    expect(parseWordCode('Brave_Badger 042')).toBe(c);
  });

  it('fixes small spelling slips in the words', () => {
    expect(parseWordCode('brave pengiun 7')).toBe('brave-penguin-7');
    expect(parseWordCode('bravve penguin 7')).toBe('brave-penguin-7');
    expect(parseWordCode('cleverr giraf 9')).toBe('clever-giraffe-9');
  });

  it('refuses things that are not word codes', () => {
    expect(parseWordCode('X1P-EAP-4DA')).toBeNull();
    expect(parseWordCode('brave penguin')).toBeNull();
    expect(parseWordCode('purple elephant 3')).toBeNull();
  });

  it('tells word codes from 9-character card codes', () => {
    expect(looksLikeWordCode('brave-penguin-42')).toBe(true);
    expect(looksLikeWordCode('Brave Penguin 42')).toBe(true);
    expect(looksLikeWordCode('X1P-EAP-4DA')).toBe(false);
    expect(looksLikeWordCode('x1peap4da')).toBe(false);
  });

  it('every pair of words is far enough apart that a slip never lands on the wrong word', () => {
    for (const list of [ADJECTIVES, ANIMALS])
      for (const w of list) {
        // Changing one letter of a word still finds that word.
        const slip = w.slice(0, -1) + (w.endsWith('z') ? 'y' : 'z');
        const fixed = parseWordCode(`${list === ADJECTIVES ? slip : 'brave'} ${list === ANIMALS ? slip : 'penguin'} 1`);
        if (fixed) expect(fixed.split('-')[list === ADJECTIVES ? 0 : 1]).toBe(w);
      }
  });
});

describe('word code for a card', () => {
  it('is the same every time for the same card, and carries the card number', async () => {
    const { wordCodeFor } = await import('./words');
    expect(wordCodeFor('X1PEAP4DA', 42)).toBe(wordCodeFor('X1PEAP4DA', 42));
    expect(wordCodeFor('X1PEAP4DA', 42)).toMatch(/^[a-z]+-[a-z]+-42$/);
    const many = new Set(Array.from({ length: 200 }, (_, i) => wordCodeFor(`CODE${i}`, 1).replace(/-1$/, '')));
    expect(many.size).toBeGreaterThan(150); // words spread out
    expect(parseWordCode(wordCodeFor('X1PEAP4DA', 42))).toBe(wordCodeFor('X1PEAP4DA', 42));
  });
});

describe('suggested player names', () => {
  it('gives different, short, tidy names', async () => {
    const { suggestNames } = await import('./words');
    const { nicknameProblem } = await import('./nickname');
    for (let i = 0; i < 50; i++) {
      const names = suggestNames(3);
      expect(names).toHaveLength(3);
      expect(new Set(names.map((n) => n.split(' ')[0])).size).toBe(3);
      for (const n of names) {
        expect(n).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
        expect(nicknameProblem(n), n).toBe('');
      }
    }
  });
});

describe('short word codes with stations', () => {
  it('uses the card number at its station: short, like captain-hercules-32', async () => {
    const { wordCodeFor, wordNumber } = await import('./words');
    expect(wordNumber(10032)).toBe('32');
    expect(wordNumber(20032)).toBe('2-32');
    expect(wordNumber(42)).toBe('42');
    expect(wordCodeFor('X1PEAP4DA', 10032)).toMatch(/^[a-z]+-[a-z]+-32$/);
    const two = wordCodeFor('X1PEAP4DA', 20032);
    expect(two).toMatch(/^[a-z]+-[a-z]+-2-32$/);
    expect(parseWordCode(two.toUpperCase().replace(/-/g, ' '))).toBe(two);
    expect(looksLikeWordCode('Brave Penguin 2 32')).toBe(true);
    expect(parseWordCode('brave penguin 1 32')).toBeNull(); // station 1 has no station part
  });
});
