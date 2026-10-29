import { CardData } from './params';
import { encodeCard } from './code';
import { raiseSerial, stationRange, wordFor } from './booth';
import { CardStore, errorText, loadStore, storeKind } from './store';

/**
 * Booth side of the card database. Each card is first written to an outbox in this browser,
 * then sent when the booth is signed in and online, so a wobbly connection or a reload never
 * loses a card (it's sent later, and its word code works from then on).
 */

const OUTBOX = 'cipCardOutbox';

interface Item {
  word: string;
  card: CardData;
  nickname?: string;
}

export interface BoothDbStatus {
  kind: 'firebase' | 'test' | 'none';
  loaded: boolean; // the database code loaded (false: not set up, or failed to load)
  signedIn: boolean;
  pending: number; // cards waiting to be sent
  sending: boolean;
  lastError: string;
  lastSentAt: number | null;
}

function readOutbox(): Item[] {
  try {
    const v = JSON.parse(localStorage.getItem(OUTBOX) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.word === 'string' && x.card) : [];
  } catch {
    return [];
  }
}

function writeOutbox(list: Item[]): void {
  try {
    localStorage.setItem(OUTBOX, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

let status: BoothDbStatus = { kind: 'none', loaded: false, signedIn: false, pending: 0, sending: false, lastError: '', lastSentAt: null };
const watchers = new Set<(s: BoothDbStatus) => void>();
const update = (patch: Partial<BoothDbStatus>) => {
  status = { ...status, ...patch, pending: readOutbox().length };
  watchers.forEach((f) => f(status));
};

export function watchBoothDb(cb: (s: BoothDbStatus) => void): () => void {
  watchers.add(cb);
  cb(status);
  return () => {
    watchers.delete(cb);
  };
}

let store: CardStore | null = null;
let started = false;
let flushing = false;

async function flush(): Promise<void> {
  if (!store || !status.signedIn || flushing) return;
  const items = readOutbox();
  if (!items.length) return;
  flushing = true;
  update({ sending: true });
  let lastError = '';
  for (const it of items) {
    try {
      await store.save(it.word, it.card, it.nickname);
      writeOutbox(readOutbox().filter((x) => x.word !== it.word));
      update({ lastSentAt: Date.now() });
    } catch (e) {
      // Already there (sent before a reload)? Then it's done. Taken by another booth? Can't fix.
      let done = false;
      try {
        const there = await store.get(it.word);
        if (there) {
          done = true;
          if (there.data !== encodeCard(it.card)) console.warn('Word code already used by another card:', it.word);
        }
      } catch {
        /* offline: try again later */
      }
      if (done) writeOutbox(readOutbox().filter((x) => x.word !== it.word));
      else {
        lastError = errorText(e);
        break; // keep the order; try again later
      }
    }
  }
  flushing = false;
  update({ sending: false, lastError });
}

/** Start the booth's database link (once). Safe to call when no database is set up. */
export function startBoothDb(): void {
  if (started) return;
  started = true;
  const kind = storeKind();
  update({ kind });
  if (kind === 'none') return;
  loadStore().then((s) => {
    store = s;
    if (!s) {
      update({ loaded: false, lastError: 'The database could not load (offline?).' });
      started = false;
      return;
    }
    update({ loaded: true });
    s.onSignedIn(async (signedIn) => {
      update({ signedIn });
      if (!signedIn) return;
      try {
        raiseSerial(await s.highestSerial(...stationRange()));
      } catch {
        /* offline: the local counter carries on */
      }
      flush();
    });
    window.setInterval(flush, 20_000);
    window.addEventListener('online', () => flush());
  });
}

/**
 * Booth: queue a newly numbered card for the database; with the player's name it goes straight
 * onto the big screen. Returns its word code ('' if no database).
 */
export function queueCard(card: CardData, nickname?: string): string {
  if (storeKind() === 'none') return '';
  const word = wordFor(card);
  writeOutbox([...readOutbox().filter((x) => x.word !== word), { word, card, nickname: nickname || undefined }]);
  update({});
  startBoothDb();
  flush();
  return word;
}

export async function boothSignIn(password: string): Promise<void> {
  const s = await loadStore();
  if (!s) throw new Error('The database is not set up.');
  await s.signIn(password);
}

export async function boothSignOut(): Promise<void> {
  const s = await loadStore();
  await s?.signOut();
}

/** Booth: take a card off the wall (or put it back) by its word code. */
/** Staff: free a collected card so a phone can collect it again. */
export async function boothRelease(word: string): Promise<void> {
  const s = await loadStore();
  if (!s) throw new Error('The database is not set up.');
  await s.releaseCard(word);
}

export async function boothHide(word: string, hidden: boolean): Promise<void> {
  const s = await loadStore();
  if (!s) throw new Error('The database is not set up.');
  await s.setHidden(word, hidden);
}
