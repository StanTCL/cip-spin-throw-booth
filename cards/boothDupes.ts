import { addXp } from './battle/progress';

/**
 * A repeat booth card counts towards upgrades, like a duplicate from a card pack.
 * When this phone has just collected a booth card (the database confirmed it is this phone's)
 * and the phone already had that career (another booth card, a quiz unlock or a pack card),
 * the career gets +1 experience ("duplicates" in Missions → Upgrade). Each card counts once,
 * remembered by its word code. A card that is someone else's, or that could not be checked
 * (offline), never counts.
 */
const KEY = 'cipBoothDupes';

function counted(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** True when this card was counted as a duplicate just now. */
export function countBoothCard(word: string, roleId: number, hadCareer: boolean): boolean {
  const seen = counted();
  if (seen.includes(word)) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify([...seen, word].slice(-200)));
  } catch {
    return false; // can't remember it: don't risk counting it twice
  }
  if (!hadCareer || roleId < 1) return false;
  addXp(roleId);
  return true;
}
