import { CardData } from './params';
import { encodeCard } from './code';
import { wordCodeFor } from './words';

/**
 * Booth-side card bookkeeping, kept in this browser so it survives a reload:
 *  - the card number counter (#0001, #0002, … across days on this laptop)
 *  - the last few cards handed out, so a player who walked off before scanning can
 *    still scan theirs from the start screen for a while.
 */

const SERIAL_KEY = 'cipCardSerial';
const RECENT_KEY = 'cipRecentCards';
export const RECENT_MINUTES = 15;
const RECENT_MAX = 3;

export function nextSerial(): number {
  try {
    const n = (Number(localStorage.getItem(SERIAL_KEY)) || 0) + 1;
    localStorage.setItem(SERIAL_KEY, String(n));
    return n;
  } catch {
    return Math.floor(Math.random() * 100000);
  }
}

/** Never hand out a number the database already has (e.g. after clearing this browser). */
export function raiseSerial(atLeast: number): void {
  try {
    if ((Number(localStorage.getItem(SERIAL_KEY)) || 0) < atLeast) localStorage.setItem(SERIAL_KEY, String(atLeast));
  } catch {
    /* ignore */
  }
}

/** A card's word code, e.g. brave-penguin-42. */
export function wordFor(card: CardData): string {
  return wordCodeFor(encodeCard(card), card.serial);
}

export interface RecentCard {
  code: string;
  word?: string;
  roleId: number;
  edition: CardData['edition'];
  at: number; // ms since 1970
}

function readRecent(): RecentCard[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.code === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberCard(card: CardData, now = Date.now()): void {
  const code = encodeCard(card);
  const list = [{ code, word: wordFor(card), roleId: card.roleId, edition: card.edition, at: now }, ...readRecent().filter((x) => x.code !== code)].slice(0, 10);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

/** Cards from the last RECENT_MINUTES, newest first. */
export function recentCards(now = Date.now()): RecentCard[] {
  return readRecent()
    .filter((x) => now - x.at < RECENT_MINUTES * 60_000)
    .slice(0, RECENT_MAX);
}

/**
 * The link a card's QR code opens. Without a card website yet, a local testing link.
 * With the database on, the word code rides along so the phone can find the card online
 * (for the nickname and the wall); the card itself always comes from c.
 */
export function cardLink(code: string, siteUrl: string, word?: string): string {
  const q = `?c=${code}${word ? `&w=${word}` : ''}`;
  return siteUrl ? `${siteUrl}/${q}` : `${window.location.origin}/card.html${q}`;
}
