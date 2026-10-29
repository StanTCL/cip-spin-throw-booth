import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';

describe('booth settings', () => {
  it('defaults: challenge mode, 3 questions, 50% play zone', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ mode: 'challenge', questionsPerPlayer: 3, playZone: 0.5 });
  });

  it('replaces missing or invalid values with the defaults', () => {
    const s = normalizeSettings({
      questionsPerPlayer: 9,
      mode: 'freeplay',
      buttons: { ok: { kind: 'key', key: 'ArrowUp' }, a: { kind: 'pad', button: -1 } },
    });
    expect(s.questionsPerPlayer).toBe(3);
    expect(s.mode).toBe('freeplay');
    // Saved buttons are kept; left / right (added later) get their defaults.
    expect(s.buttons).toEqual({ ok: { kind: 'key', key: 'ArrowUp' }, left: { kind: 'pad', button: 14 }, right: { kind: 'pad', button: 15 } });
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('ignores settings from the withdrawn wheel options', () => {
    const s = normalizeSettings({ answerSeconds: 10, wheelLabels: 'skills', questionsPerPlayer: 2 });
    expect(s).toEqual({ ...DEFAULT_SETTINGS, questionsPerPlayer: 2 });
  });
});

describe('dart sounds setting', () => {
  it('defaults to on and keeps a saved choice', async () => {
    const { normalizeSettings } = await import('./settings');
    expect(normalizeSettings({}).sounds).toBe(true);
    expect(normalizeSettings({ sounds: false }).sounds).toBe(false);
    expect(normalizeSettings({ sounds: 'no' }).sounds).toBe(true);
  });
});

describe('claim settings', () => {
  it('claim time defaults to 90 s and only takes the offered choices', async () => {
    const { normalizeSettings } = await import('./settings');
    expect(normalizeSettings({}).claimSeconds).toBe(90);
    expect(normalizeSettings({ claimSeconds: 0 }).claimSeconds).toBe(0);
    expect(normalizeSettings({ claimSeconds: 7 }).claimSeconds).toBe(90);
  });

  it('tidies the card website address', async () => {
    const { tidySiteUrl } = await import('./settings');
    expect(tidySiteUrl(' cip-spin-throw.pages.dev/ ')).toBe('https://cip-spin-throw.pages.dev');
    expect(tidySiteUrl('stan.github.io/cip-cards/')).toBe('https://stan.github.io/cip-cards');
    expect(tidySiteUrl('https://example.org/cards/')).toBe('https://example.org/cards');
    expect(tidySiteUrl('not a site')).toBe('');
    expect(tidySiteUrl('')).toBe('');
  });
});
