import { ACTION_KEYS, Binding, BoothSettings, BUTTON_ACTIONS, ButtonAction } from '../session/settings';

/**
 * Button input layer.
 *
 * The game's screens listen for the keys Enter, A-D and the left / right arrows. This layer sits in front of
 * them and:
 *   - drops held-down repeats and bounces (a button firing twice within 150 ms),
 *     so one press can't answer twice;
 *   - turns presses from a button panel into those keys: panels that act as a
 *     keyboard with other keys, and panels that act as a game controller;
 *   - can "learn" which input each button sends (staff menu > Buttons).
 * Typing in the admin panel's text boxes is left alone.
 */

export const DEBOUNCE_MS = 150;

type Bindings = BoothSettings['buttons'];

const CANONICAL: Record<string, ButtonAction> = { enter: 'ok', a: 'a', b: 'b', c: 'c', d: 'd', arrowleft: 'left', arrowright: 'right' };

/** Which action a key press stands for: a learned key first, then Enter / A-D. */
export function actionForKey(key: string, bindings: Bindings): ButtonAction | null {
  for (const action of BUTTON_ACTIONS) {
    const b = bindings[action];
    if (b?.kind === 'key' && b.key === key) return action;
  }
  return CANONICAL[key.toLowerCase()] ?? null;
}

/** Which action a game-controller button stands for. */
export function actionForPad(button: number, bindings: Bindings): ButtonAction | null {
  for (const action of BUTTON_ACTIONS) {
    const b = bindings[action];
    if (b?.kind === 'pad' && b.button === button) return action;
  }
  return null;
}

/** Lets an action through at most once per window. */
export class Debouncer {
  private last = new Map<string, number>();
  constructor(private windowMs = DEBOUNCE_MS) {}
  allow(id: string, now: number): boolean {
    const prev = this.last.get(id);
    if (prev !== undefined && now - prev < this.windowMs) return false;
    this.last.set(id, now);
    return true;
  }
}

export function describeBinding(b?: Binding): string {
  if (!b) return 'not set';
  if (b.kind === 'pad') return `controller button ${b.button}`;
  return b.key === ' ' ? 'Space key' : `${b.key} key`;
}

// ---- runtime -------------------------------------------------------------

export interface InputSeen {
  binding: Binding;
  action: ButtonAction | null;
}

let learner: ((b: Binding) => void) | null = null;
const listeners = new Set<(seen: InputSeen) => void>();

/** The next button press (key or controller) is handed to `cb` instead of the game. */
export function learnNext(cb: (b: Binding) => void): () => void {
  learner = cb;
  return () => {
    if (learner === cb) learner = null;
  };
}

/** Called for every recognised input; used by the staff menu to show the last press. */
export function onInput(fn: (seen: InputSeen) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable;
}

/**
 * Install the layer. `getBindings` is read on every press, so learned buttons take
 * effect at once. Returns a function that removes it.
 */
export function installButtonLayer(getBindings: () => Bindings): () => void {
  const ours = new WeakSet<Event>();
  const debounce = new Debouncer();

  const fire = (action: ButtonAction) => {
    const target = (document.activeElement as HTMLElement | null) ?? document.body;
    const ev = new KeyboardEvent('keydown', { key: ACTION_KEYS[action], bubbles: true, cancelable: true });
    ours.add(ev);
    target.dispatchEvent(ev);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (ours.has(e) || isTyping(e.target)) return;

    if (learner && e.key !== 'Escape' && e.key !== '`') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const cb = learner;
      learner = null;
      cb({ kind: 'key', key: e.key });
      return;
    }

    const action = actionForKey(e.key, getBindings());
    if (!action) return; // not a game button: leave it alone (`, Escape, ...)
    listeners.forEach((fn) => fn({ binding: { kind: 'key', key: e.key }, action }));

    const block = () => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    if (e.repeat || !debounce.allow(action, performance.now())) return block();

    if (e.key !== ACTION_KEYS[action] && e.key.toLowerCase() !== ACTION_KEYS[action]) {
      // A learned key: replace it with the key the game listens for.
      block();
      fire(action);
    }
  };

  // Game-controller panels: poll the buttons and act on each new press.
  const wasDown = new Map<string, boolean>();
  const wasDir = new Map<string, ButtonAction | null>();
  let raf = 0;
  const poll = () => {
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      pad.buttons.forEach((btn, i) => {
        const id = `${pad.index}:${i}`;
        const down = btn.pressed;
        const before = wasDown.get(id) ?? false;
        wasDown.set(id, down);
        if (!down || before) return;
        if (learner) {
          const cb = learner;
          learner = null;
          cb({ kind: 'pad', button: i });
          return;
        }
        const action = actionForPad(i, getBindings());
        listeners.forEach((fn) => fn({ binding: { kind: 'pad', button: i }, action }));
        if (action && debounce.allow(action, performance.now())) fire(action);
      });
      // A joystick (or a d-pad that reports as a stick): pushing it left or right.
      const x = pad.axes[0] ?? 0;
      const dir: ButtonAction | null = x < -0.6 ? 'left' : x > 0.6 ? 'right' : null;
      const id = `${pad.index}:stick`;
      const before = wasDir.get(id) ?? null;
      wasDir.set(id, dir);
      if (dir && dir !== before && !learner && debounce.allow(dir, performance.now())) fire(dir);
    }
    raf = requestAnimationFrame(poll);
  };

  window.addEventListener('keydown', onKeyDown, { capture: true });
  raf = requestAnimationFrame(poll);
  return () => {
    window.removeEventListener('keydown', onKeyDown, { capture: true });
    cancelAnimationFrame(raf);
  };
}
