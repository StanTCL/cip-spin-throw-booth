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

/**
 * Station numbers: with several game stations, each numbers its cards in its own block
 * (station s: s×10000 + 1, + 2, …), so card numbers and word codes never clash.
 */
export const STATION_BLOCK = 10000;
let station = 1;
export function setStation(s: number): void {
  station = Number.isInteger(s) && s >= 1 && s <= 9 ? s : 1;
}
export function getStation(): number {
  return station;
}
/** The block of card numbers for a station: [first, last]. */
export function stationRange(s = station): [number, number] {
  return [s * STATION_BLOCK + 1, s * STATION_BLOCK + STATION_BLOCK - 1];
}

export function nextSerial(): number {
  try {
    // The count of cards made at this station (one counter per station number).
    const key = `${SERIAL_KEY}_s${station}`;
    const n = ((Number(localStorage.getItem(key)) || 0) % (STATION_BLOCK - 1)) + 1;
    localStorage.setItem(key, String(n));
    return station * STATION_BLOCK + n;
  } catch {
    return station * STATION_BLOCK + 1 + Math.floor(Math.random() * (STATION_BLOCK - 1));
  }
}

/** Never hand out a number the database already has (e.g. after clearing this browser). */
export function raiseSerial(highestInDatabase: number): void {
  const [lo, hi] = stationRange();
  if (highestInDatabase < lo || highestInDatabase > hi) return;
  try {
    const key = `${SERIAL_KEY}_s${station}`;
    const n = highestInDatabase - station * STATION_BLOCK;
    if ((Number(localStorage.getItem(key)) || 0) < n) localStorage.setItem(key, String(n));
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
