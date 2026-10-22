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
    expect(s.buttons).toEqual({ ok: { kind: 'key', key: 'ArrowUp' } });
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
