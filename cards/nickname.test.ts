import { describe, expect, it } from 'vitest';
import { nicknameProblem, tidyNickname } from './nickname';

describe('nicknames', () => {
  it('accepts ordinary names', () => {
    for (const n of ['Stan', 'Mei Ling', 'zack_07', 'J.R.', 'Ahmad-Faiz', 'Cassandra', 'Sasha', 'Kenneth', 'Glass', 'Classic Kid'])
      expect(nicknameProblem(n)).toBe('');
  });
  it('checks length and characters', () => {
    expect(nicknameProblem('a')).not.toBe('');
    expect(nicknameProblem('a'.repeat(17))).not.toBe('');
    expect(nicknameProblem('hi<script>')).not.toBe('');
    expect(nicknameProblem('😀😀')).not.toBe('');
    expect(tidyNickname('  Mei   Ling ')).toBe('Mei Ling');
  });
  it('blocks rude words, also with look-alike letters and spacing', () => {
    for (const n of ['fuck', 'F U C K', 'sh1t head', 'b1tch', 'kn n', 'KNN', 'big ass', 'lj', 'n1gga'])
      expect(nicknameProblem(n), n).not.toBe('');
  });
});
