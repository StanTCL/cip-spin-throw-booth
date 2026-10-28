/**
 * When a phone may put a card on the wall (add a nickname after leaving the booth):
 *  - every day from 8am to 8pm Singapore time (UTC+8, no daylight saving), and
 *  - only until 8pm on the last event day (9 Jan 2027, or as changed in the staff menu).
 * Firebase enforces the same in firestore.rules, so changing a phone's clock doesn't help;
 * this file only decides what the phone shows. The booth itself can always save cards.
 */

/**
 * The last event day built in (also in firestore.rules). Staff can still change it from the
 * staff menu; that saved date then wins. Clearing it there goes back to this one.
 */
export const DEFAULT_WALL_LAST_DAY = '2027-01-09';

export const WALL_OPENS_HOUR = 8; // 8am Singapore
export const WALL_CLOSES_HOUR = 20; // 8pm Singapore
const SGT_MS = 8 * 3600_000;

/** Singapore date (YYYY-MM-DD) and hour for a moment. */
export function sgt(nowMs = Date.now()): { day: string; hour: number } {
  const d = new Date(nowMs + SGT_MS);
  return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
}

/** 8pm Singapore on that day, as a time (ms). */
export function closesAtMs(lastDay: string): number {
  const [y, m, d] = lastDay.split('-').map(Number);
  return Date.UTC(y, m - 1, d, WALL_CLOSES_HOUR) - SGT_MS;
}

export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export type WallOpen = 'open' | 'night' | 'ended';

/** Can a phone add a name now? lastDay = the last event day, or null if not set yet. */
export function wallOpen(lastDay: string | null, nowMs = Date.now()): WallOpen {
  if (lastDay && nowMs >= closesAtMs(lastDay)) return 'ended';
  const { hour } = sgt(nowMs);
  return hour >= WALL_OPENS_HOUR && hour < WALL_CLOSES_HOUR ? 'open' : 'night';
}

/** "Thu 6 Nov" style, for messages. */
export function prettyDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}
