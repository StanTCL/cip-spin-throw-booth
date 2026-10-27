import { arrange } from './arrange';

/**
 * The layout lock for the wheel screen, from the outside: the wheel's own code is not changed.
 *
 * The wheel's movable parts (logo, title, subtitle, settings buttons, wheel, spin button, music
 * player, lyrics) start a drag on mousedown / touchstart, and their hover − / + pills resize on
 * mousedown. While the layout is locked, this stops those presses before they reach the wheel,
 * at the window, in the capture phase. Clicks still go through, so SPIN, the theme, settings and
 * eye buttons, the music player's play button and the questions all work as normal.
 * It also hides the hover − / + pills and the grab cursor, only while locked.
 */

const STYLE_ID = 'cip-layout-lock';
const CSS = `
.cursor-grab, .cursor-grab:active { cursor: default !important; }
.cursor-grab [class*="group-hover:opacity-100"][class*="bg-red-600"][class*="-top-12"] { display: none !important; }
`;

/** A wheel resize pill (the red − ✥ + bubble above each part). */
const isResizePill = (el: Element) => {
  const c = el.getAttribute('class') ?? '';
  return c.includes('group-hover:opacity-100') && c.includes('bg-red-600') && c.includes('-top-12');
};

/** True if this press would move or resize part of the wheel screen. */
export function startsWheelMove(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const part = target.closest('.cursor-grab');
  if (!part) return false;
  // − / + on a part's pill: a resize.
  for (let el: Element | null = target; el && el !== part; el = el.parentElement) if (isResizePill(el)) return true;
  // A real button inside a part (SPIN, theme, settings, play…): let it through; it doesn't drag.
  if (target.closest('button, a, input, select, textarea, [role="slider"]')) return false;
  return true;
}

function block(e: Event) {
  if (!arrange.locked) return;
  if (!startsWheelMove(e.target)) return;
  e.stopPropagation();
}

function syncStyle() {
  const has = document.getElementById(STYLE_ID);
  if (arrange.locked && !has) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  } else if (!arrange.locked && has) has.remove();
}

/** Install once at start-up; returns the clean-up. */
export function installWheelLock(): () => void {
  window.addEventListener('mousedown', block, true);
  window.addEventListener('touchstart', block, true);
  syncStyle();
  const unsub = arrange.subscribe(syncStyle);
  return () => {
    window.removeEventListener('mousedown', block, true);
    window.removeEventListener('touchstart', block, true);
    unsub();
    document.getElementById(STYLE_ID)?.remove();
  };
}
