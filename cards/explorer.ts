/**
 * Explorer cards: careers a player unlocked at home by passing the 3-question quiz on the
 * card website. Kept on the phone (no database, no data use). They have their own
 * "Explorer" frame and no rarity: rarity editions are only won at the booth, and a booth
 * card for the same career always shows in its place.
 */

const KEY = 'cipExplorerCards';

export function explorerCards(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => Number.isInteger(x) && x >= 1 && x <= 31) : [];
  } catch {
    return [];
  }
}

export function addExplorer(roleIds: number[]): void {
  try {
    const now = explorerCards();
    localStorage.setItem(KEY, JSON.stringify([...now, ...roleIds.filter((r) => !now.includes(r))]));
  } catch {
    /* private browsing: kept for this visit only */
  }
}

/** Explorer edition look (frame colours), next to the booth editions. */
export const EXPLORER_STYLE = { name: 'Explorer', colour: '#a5f3fc', colour2: '#0e7490' };

/**
 * Quiz unlocks are limited to a few a day (counted on this phone, by the phone's date), so the
 * set fills up over several visits. Only successful unlocks count; wrong tries are free.
 */
export const QUIZ_PER_DAY = 5;
const QUIZ_KEY = 'cipQuizUnlocks';

/** This phone's date, YYYY-MM-DD. */
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function quizUnlocksLeft(): number {
  try {
    const v = JSON.parse(localStorage.getItem(QUIZ_KEY) ?? 'null');
    if (v && v.date === today()) return Math.max(0, QUIZ_PER_DAY - (Number(v.count) || 0));
  } catch {
    /* ignore */
  }
  return QUIZ_PER_DAY;
}

export function useQuizUnlock(): void {
  try {
    const used = QUIZ_PER_DAY - quizUnlocksLeft();
    localStorage.setItem(QUIZ_KEY, JSON.stringify({ date: today(), count: used + 1 }));
  } catch {
    /* ignore */
  }
}
