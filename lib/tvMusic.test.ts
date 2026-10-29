import { describe, expect, it } from 'vitest';
import { tvPosition } from './tvMusic';

const note = (over: Partial<Parameters<typeof tvPosition>[1] & object> = {}) => ({
  playing: true,
  pos: 30,
  dur: 197,
  at: 1_000_000,
  receivedAt: 1_000_100,
  live: true,
  ...over,
});

describe('following the TV', () => {
  it('works out where the TV song is now', () => {
    // 10 s after the TV said "30 s in", with the same clock: about 40 s (plus a little travel time)
    expect(tvPosition(1_010_000, note(), 0)).toBeCloseTo(40.15, 2);
  });

  it("allows for this laptop's clock being off", () => {
    // This laptop's clock runs 2 s ahead of the database's
    expect(tvPosition(1_012_000, note(), 2000)).toBeCloseTo(40.15, 2);
  });

  it('wraps round when the song starts over', () => {
    expect(tvPosition(1_000_000 + 180_000, note(), 0)).toBeCloseTo((30 + 180 + 0.15) % 197, 2);
  });

  it('is null when the TV is paused, or has gone quiet for longer than a song', () => {
    expect(tvPosition(1_010_000, note({ playing: false }), 0)).toBeNull();
    expect(tvPosition(1_000_000 + 197_000 + 50_000, note(), 0)).toBeNull();
    expect(tvPosition(1_010_000, null, 0)).toBeNull();
  });
});
