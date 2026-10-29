import { describe, expect, it } from 'vitest';
import { actionForKey, actionForPad, Debouncer, describeBinding } from './buttons';
import { DEFAULT_SETTINGS } from '../session/settings';

describe('button mapping', () => {
  it('Enter and A-D always work', () => {
    const none = {};
    expect(actionForKey('Enter', none)).toBe('ok');
    expect(actionForKey('A', none)).toBe('a');
    expect(actionForKey('d', none)).toBe('d');
    expect(actionForKey('x', none)).toBeNull();
    expect(actionForKey('`', none)).toBeNull();
  });

  it('learned keys win (e.g. a Makey Makey sending arrow keys)', () => {
    const learned = { ok: { kind: 'key' as const, key: ' ' }, a: { kind: 'key' as const, key: 'ArrowUp' } };
    expect(actionForKey(' ', learned)).toBe('ok');
    expect(actionForKey('ArrowUp', learned)).toBe('a');
    expect(actionForKey('Enter', learned)).toBe('ok');
  });

  it('controller buttons follow the learned or default numbering', () => {
    expect(actionForPad(0, DEFAULT_SETTINGS.buttons)).toBe('ok');
    expect(actionForPad(4, DEFAULT_SETTINGS.buttons)).toBe('d');
    expect(actionForPad(9, DEFAULT_SETTINGS.buttons)).toBeNull();
    expect(actionForPad(7, { b: { kind: 'pad', button: 7 } })).toBe('b');
  });

  it('describes bindings in plain words', () => {
    expect(describeBinding({ kind: 'pad', button: 3 })).toBe('controller button 3');
    expect(describeBinding({ kind: 'key', key: ' ' })).toBe('Space key');
    expect(describeBinding(undefined)).toBe('not set');
  });
});

describe('left / right (choosing a quiz answer)', () => {
  it('the arrow keys and a controller d-pad mean left / right', () => {
    expect(actionForKey('ArrowLeft', DEFAULT_SETTINGS.buttons)).toBe('left');
    expect(actionForKey('ArrowRight', DEFAULT_SETTINGS.buttons)).toBe('right');
    expect(actionForPad(14, DEFAULT_SETTINGS.buttons)).toBe('left');
    expect(actionForPad(15, DEFAULT_SETTINGS.buttons)).toBe('right');
  });
});

describe('Debouncer', () => {
  it('lets one press through per 150 ms for each button', () => {
    const d = new Debouncer(150);
    expect(d.allow('a', 0)).toBe(true);
    expect(d.allow('a', 80)).toBe(false); // bounce
    expect(d.allow('b', 90)).toBe(true); // other button
    expect(d.allow('a', 200)).toBe(true);
  });
});
