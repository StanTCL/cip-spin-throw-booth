import { sgt } from '../wallHours';
import { myPhone } from '../ownership';
import type { ShiftEntry } from '../store';

/**
 * The Endless shift daily leaderboard (shared through the card database).
 *  - Open 8am to 8pm Singapore time, like the wall. Each phone has one entry a day: its best shift.
 *  - At 8pm the board closes. The top 3 win a pack the next time they open Missions:
 *    1st a booster of 3 cards, 2nd a booster of 2, 3rd a single card.
 *  - Ties: whoever reached the score first ranks higher. Staff can remove an entry.
 */

export const BOARD_OPENS = 8;
export const BOARD_CLOSES = 20;
export const BOARD_SIZE = 10;
/** Cards in the prize pack, by place (1st, 2nd, 3rd). */
export const PRIZE_CARDS = [3, 2, 1];

export const boardDay = () => sgt().day;
export function boardOpen(now = Date.now()): boolean {
  const { hour } = sgt(now);
  return hour >= BOARD_OPENS && hour < BOARD_CLOSES;
}

const NAME = 'cipShiftName';
const DAYS = 'cipShiftDays'; // { day: best submitted }
const PRIZES = 'cipShiftPrizes'; // days already checked for a prize

function read<T>(k: string, d: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(k) || 'null');
    return v ?? d;
  } catch {
    return d;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* ignore */
  }
}

export const boardName = (): string => read<string>(NAME, '');
export const setBoardName = (n: string) => write(NAME, n);
/** This phone's best on the board today (0: none yet). */
export const myBoardBest = (day = boardDay()): number => read<Record<string, number>>(DAYS, {})[day] ?? 0;

/** The visible top 10 for a day (entries staff removed are left out). */
export async function fetchBoard(day = boardDay()): Promise<{ list: ShiftEntry[]; me: string | null } | null> {
  const ph = await myPhone();
  if (!ph) return null;
  const list = (await ph.store.topShifts(day, BOARD_SIZE + 5)).filter((e) => !e.hidden).slice(0, BOARD_SIZE);
  return { list, me: ph.p };
}

export type SubmitResult = 'saved' | 'closed' | 'not-better' | 'offline';

/** Put this shift's score on today's board, if it beats this phone's entry. */
export async function submitShiftScore(fixed: number, name = boardName()): Promise<SubmitResult> {
  if (!boardOpen()) return 'closed';
  const day = boardDay();
  if (fixed < 1 || fixed <= myBoardBest(day)) return 'not-better';
  const ph = await myPhone();
  if (!ph) return 'offline';
  try {
    await ph.store.submitShift(day, ph.p, name, Math.min(99, fixed));
  } catch (e) {
    console.warn('Board score not saved:', e);
    return 'offline';
  }
  // Only the last week is kept.
  const days = { ...read<Record<string, number>>(DAYS, {}), [day]: fixed };
  write(DAYS, Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b)).slice(-7)));
  return 'saved';
}

export interface Prize {
  day: string;
  place: 1 | 2 | 3;
  cards: number;
}

/**
 * Prizes waiting for this phone: closed days it played (before today, or today after 8pm) where
 * it finished in the top 3. Each day is checked once (once the board can be read).
 */
export async function pendingPrizes(): Promise<Prize[]> {
  const today = boardDay();
  const closedToday = sgt().hour >= BOARD_CLOSES;
  const checked = read<string[]>(PRIZES, []);
  const days = Object.keys(read<Record<string, number>>(DAYS, {})).filter((d) => !checked.includes(d) && (d < today || (d === today && closedToday)));
  if (!days.length) return [];
  const ph = await myPhone();
  if (!ph) return [];
  const out: Prize[] = [];
  for (const day of days) {
    try {
      const list = (await ph.store.topShifts(day, 8)).filter((e) => !e.hidden);
      const i = list.findIndex((e) => e.p === ph.p);
      if (i >= 0 && i < 3) out.push({ day, place: (i + 1) as 1 | 2 | 3, cards: PRIZE_CARDS[i] });
      write(PRIZES, [...read<string[]>(PRIZES, []), day].slice(-30));
    } catch {
      /* offline: look again next time */
    }
  }
  return out;
}
