import { beforeEach, describe, expect, it } from 'vitest';
import { countBoothCard } from './boothDupes';
import { loadProgress } from './battle/progress';

describe('repeat booth cards count as duplicates', () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    globalThis.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v) } as Storage;
  });
  it('a second card of a career you have gives +1 experience, once per card', () => {
    expect(countBoothCard('brave-penguin-1', 6, false)).toBe(false); // first of its career
    expect(loadProgress().xp[6] ?? 0).toBe(0);
    expect(countBoothCard('quiet-otter-2', 6, true)).toBe(true);
    expect(loadProgress().xp[6]).toBe(1);
    expect(countBoothCard('quiet-otter-2', 6, true)).toBe(false); // opened again
    expect(countBoothCard('brave-penguin-1', 6, true)).toBe(false); // the first card, reopened
    expect(loadProgress().xp[6]).toBe(1);
  });
});
