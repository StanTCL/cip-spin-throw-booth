import { describe, expect, it } from 'vitest';
import { closesAtMs, sgt, wallOpen } from './wallHours';

// Times written in Singapore time (+08:00).
const at = (s: string) => Date.parse(`${s}+08:00`);

describe('wall hours (Singapore)', () => {
  it('open 8am–8pm, closed at night', () => {
    expect(wallOpen(null, at('2026-11-05T07:59:00'))).toBe('night');
    expect(wallOpen(null, at('2026-11-05T08:00:00'))).toBe('open');
    expect(wallOpen(null, at('2026-11-05T19:59:59'))).toBe('open');
    expect(wallOpen(null, at('2026-11-05T20:00:00'))).toBe('night');
    expect(wallOpen(null, at('2026-11-05T23:30:00'))).toBe('night');
  });
  it('closes for good at 8pm on the last day', () => {
    expect(wallOpen('2026-11-06', at('2026-11-06T19:59:00'))).toBe('open');
    expect(wallOpen('2026-11-06', at('2026-11-06T20:00:00'))).toBe('ended');
    expect(wallOpen('2026-11-06', at('2026-11-07T10:00:00'))).toBe('ended');
    expect(closesAtMs('2026-11-06')).toBe(at('2026-11-06T20:00:00'));
  });
  it('matches the rules: 8am–8pm Singapore is 00:00–11:59 UTC', () => {
    for (let h = 0; h < 24; h++) {
      const t = Date.UTC(2026, 10, 5, h, 30);
      expect(wallOpen(null, t) === 'open').toBe(h < 12);
    }
    expect(sgt(at('2026-11-05T00:30:00'))).toEqual({ day: '2026-11-05', hour: 0 });
  });
});

describe('built-in last day', () => {
  it('9 Jan 2027, 8pm Singapore', async () => {
    const { DEFAULT_WALL_LAST_DAY } = await import('./wallHours');
    expect(DEFAULT_WALL_LAST_DAY).toBe('2027-01-09');
    expect(closesAtMs(DEFAULT_WALL_LAST_DAY)).toBe(Date.parse('2027-01-09T12:00:00Z'));
    expect(wallOpen(DEFAULT_WALL_LAST_DAY, at('2027-01-09T19:59:00'))).toBe('open');
    expect(wallOpen(DEFAULT_WALL_LAST_DAY, at('2027-01-09T20:00:00'))).toBe('ended');
  });
});
