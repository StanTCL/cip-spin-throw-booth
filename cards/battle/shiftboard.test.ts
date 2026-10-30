import { describe, expect, it } from 'vitest';
import { shiftKey } from '../store';

describe('Endless shift leaderboard order', () => {
  it('higher scores first, then whoever got there first; days kept apart', () => {
    const t = 1_800_000_000_000;
    const keys = [
      shiftKey('2026-11-02', 7, t + 5000), // 7, later
      shiftKey('2026-11-02', 12, t + 9000),
      shiftKey('2026-11-02', 7, t), // 7, earlier
      shiftKey('2026-11-02', 3, t),
    ];
    const order = [...keys].sort((a, b) => b.localeCompare(a));
    expect(order).toEqual([keys[1], keys[2], keys[0], keys[3]]);
    const day = '2026-11-02';
    for (const k of keys) expect(k >= `${day}#` && k < `${day}#~`).toBe(true);
    expect(shiftKey('2026-11-03', 1) > `${day}#~`).toBe(true);
    expect(shiftKey(day, 12)).toMatch(/^2026-11-02#012#\d{13}$/);
  });
});
