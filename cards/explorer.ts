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
