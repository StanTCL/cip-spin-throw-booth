import { loadStore, type CardStore } from './store';

/**
 * One card, one phone (the card website).
 *
 * Each phone gets a hidden phone id (p) and a secret key (k), kept on the phone. The first
 * phone to open a booth card collects it (the card's owner becomes that phone id); any other
 * phone can still look at the card, but can't keep it, play it in Missions or put it on the wall.
 *
 * The phone id and key also travel in "Save my link": opening that link on another phone moves
 * the phone id there, and with it all its cards (the old phone loses them).
 *
 * If the lock can't be checked (no internet, the card isn't in the database yet, or Anonymous
 * sign-in isn't turned on in Firebase), the card simply works as before; the check runs again
 * the next time the collection opens.
 */

const PHONE = 'cipPhone';
const RESTORE = 'cipPhoneRestore';

export interface PhoneKey {
  p: string;
  k: string;
}

const isKey = (v: unknown): v is PhoneKey =>
  !!v && typeof (v as PhoneKey).p === 'string' && typeof (v as PhoneKey).k === 'string' && /^[A-Za-z0-9]{16,40}$/.test((v as PhoneKey).p) && /^[A-Za-z0-9]{24,60}$/.test((v as PhoneKey).k);

function read(name: string): PhoneKey | null {
  try {
    const v = JSON.parse(localStorage.getItem(name) || 'null');
    return isKey(v) ? v : null;
  } catch {
    return null;
  }
}
function write(name: string, v: PhoneKey | null) {
  try {
    if (v) localStorage.setItem(name, JSON.stringify(v));
    else localStorage.removeItem(name);
  } catch {
    /* private browsing */
  }
}

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export function randomId(n: number): string {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ABC[b % ABC.length]).join('');
}

/** This phone's id and key, for "Save my link" (null until the phone has one). */
export function phoneKey(): PhoneKey | null {
  return read(PHONE);
}

/** "p.k" for a link, or '' */
export function phoneKeyParam(): string {
  const v = phoneKey();
  return v ? `${v.p}.${v.k}` : '';
}

/** A collection link carried a phone id and key (&k=p.k): take it onto this phone when online. */
export function queueRestore(param: string | null): void {
  if (!param) return;
  const [p, k] = param.split('.');
  const v = { p, k };
  if (isKey(v) && v.p !== phoneKey()?.p) write(RESTORE, v);
}

/** This phone's previous phone id, when a collection link just replaced it (its cards move over). */
let previous: string | null = null;
let ready: Promise<{ store: CardStore; p: string } | null> | null = null;

/**
 * Sign this phone in and make sure it has a phone id it owns. null = the lock can't be used
 * right now (no database, offline, or Anonymous sign-in off in Firebase).
 */
/**
 * A phone opened this card's page (its QR was scanned): tell the booth, so the QR leaves its
 * "Missed your card?" box. Needs only the phone's anonymous sign-in, not the card in the
 * database yet. Best effort: does nothing offline.
 */
export async function markScanned(word: string): Promise<void> {
  try {
    const store = await loadStore();
    if (!store) return;
    await store.phoneSignIn();
    await store.markScanned(word);
  } catch (e) {
    console.warn('Scan not recorded:', e);
  }
}

export function myPhone(): Promise<{ store: CardStore; p: string } | null> {
  if (!ready) {
    ready = (async () => {
      const store = await loadStore();
      if (!store) return null;
      await store.phoneSignIn();
      let mine = read(PHONE);
      if (mine && !(await store.phoneIsMine(mine.p))) {
        // Its cards were moved to another phone (its link was opened there): start afresh.
        write(PHONE, null);
        mine = null;
      }
      const restore = read(RESTORE);
      if (restore) {
        try {
          await store.phoneTake(restore.p, restore.k);
          write(PHONE, restore);
          write(RESTORE, null);
          // The cards this phone already had move to the link's phone id (done by checkCards).
          if (mine && mine.p !== restore.p) previous = mine.p;
          mine = restore;
        } catch (e) {
          if (String((e as { code?: string })?.code).includes('permission-denied')) write(RESTORE, null); // a bad or old link
          else throw e;
        }
      }
      if (!mine) {
        mine = { p: randomId(20), k: randomId(32) };
        await store.phoneCreate(mine.p, mine.k);
        write(PHONE, mine);
      }
      return { store, p: mine.p };
    })().catch((e) => {
      console.warn('Card lock unavailable:', e);
      ready = null; // try again next time
      return null;
    });
  }
  return ready;
}

/**
 * Whether this phone may keep a card:
 *  - 'mine': collected by this phone (just now, or before)
 *  - 'taken': collected on another phone
 *  - 'open': can't tell right now (works as before; checked again later)
 */
export type Own = 'mine' | 'taken' | 'open';

/**
 * `mayTake`: false for a card this phone had already collected. If such a card has no owner now,
 * staff released it (for its real owner), so this phone lets it go instead of taking it back.
 */
export async function collect(word: string, data: string, mayTake = true): Promise<Own> {
  const me = await myPhone();
  if (!me) return 'open';
  try {
    for (let tries = 0; tries < 2; tries++) {
      const card = await me.store.get(word);
      if (!card || card.data !== data) return 'open'; // not in the database yet
      if (card.owner === me.p) return 'mine';
      if (card.owner && card.owner !== previous) return 'taken';
      if (!card.owner && !mayTake) return 'taken';
      try {
        await me.store.takeCard(word, me.p);
        return 'mine';
      } catch (e) {
        // Another phone was a moment quicker: look again.
        if (!String((e as { code?: string })?.code).includes('permission-denied')) throw e;
      }
    }
    return 'taken';
  } catch (e) {
    console.warn('Card lock check failed:', e);
    return 'open';
  }
}
