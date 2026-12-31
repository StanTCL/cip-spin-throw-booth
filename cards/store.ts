import firebaseConfig from '../content/firebase.json';
import { DEFAULT_WALL_LAST_DAY, isDay, wallOpen } from './wallHours';
import { CardData } from './params';
import { encodeCard, decodeCard } from './code';
import { Edition, isEdition } from './edition';
import { addGrowth, CareerCounts, emptyCounts, Growth } from './tv/growth';

/**
 * The card database: every card handed out, so a word code (BRAVE-PENGUIN-42) can open a
 * card, and players can add a nickname and put their card on the participant wall.
 *
 * Two versions behind one interface:
 *  - Firebase Firestore (free Spark plan), when content/firebase.json is filled in. Loaded
 *    only when needed, so the booth and the card website stay quick without it.
 *  - A "test database" kept in this browser (localStorage), shared live between tabs of the
 *    same browser. For trying the whole flow on one laptop. Turn it on with ?testdb=1
 *    (and off with ?testdb=0).
 *
 * Without either, everything still works as before: the QR link and the 9-character card
 * code carry the whole card; only word codes and the wall need the database.
 */

export interface WallCard {
  word: string; // e.g. brave-penguin-42 (also the document id)
  data: string; // the 9-character card code
  roleId: number;
  edition: Edition;
  accuracy: number;
  correct: number;
  questions: number;
  serial: number;
  day: string; // booth's date, 2026-10-26
  createdAt: number | null; // ms
  hidden: boolean;
  nickname?: string;
  showOnWall?: boolean;
  claimedAt?: number | null; // ms; null = just sent, not confirmed yet
  /** The phone that collected this card (a hidden phone id), once one has. */
  owner?: string;
}

/** One phone's best Endless shift today, on the daily leaderboard. */
export interface ShiftEntry {
  id: string; // `${day}_${phone id}`
  day: string;
  p: string;
  name: string;
  best: number;
  hidden: boolean;
}
/** Sorts the board without an extra index: day, then score, then who got there first. */
export function shiftKey(day: string, best: number, now = Date.now()): string {
  return `${day}#${String(best).padStart(3, '0')}#${String(9_999_999_999_999 - now).padStart(13, '0')}`;
}
const toShift = (id: string, d: Record<string, unknown>): ShiftEntry | null =>
  typeof d.day === 'string' && typeof d.p === 'string' && typeof d.name === 'string' && typeof d.best === 'number'
    ? { id, day: d.day, p: d.p, name: d.name, best: d.best, hidden: d.hidden === true }
    : null;
export { toShift };

/** What a phone unlocked: a career from the quiz, a new career from a card pack, or a rarity upgrade. */
export type PhoneUnlock = 'quiz' | 'pack' | 'upgrade';
export const PHONE_UNLOCKS: PhoneUnlock[] = ['quiz', 'pack', 'upgrade'];

/** The TV's theme song, as the TV last reported it. */
export interface TvMusic {
  playing: boolean;
  /** Seconds into the song when the TV reported. */
  pos: number;
  /** The song's length in seconds. */
  dur: number;
  /** When the TV reported, by the database's clock (ms). */
  at: number;
  /** When this laptop received it, by its own clock (ms). */
  receivedAt: number;
  /** Fresh from the database (not an old copy kept on this laptop). */
  live: boolean;
}

export interface CardStore {
  kind: 'firebase' | 'test';
  /** Booth: add a card (needs the booth signed in). With a nickname it goes straight onto the wall. */
  save(word: string, card: CardData, nickname?: string): Promise<void>;
  get(word: string): Promise<WallCard | null>;
  /** Phone: add a nickname and put the card on the wall (once per card). */
  claim(word: string, nickname: string): Promise<void>;
  /** Booth: take a card off the wall, or put it back. */
  setHidden(word: string, hidden: boolean): Promise<void>;
  /** The newest cards on the wall (live). Returns a function that stops watching. */
  watchWall(onCards: (cards: WallCard[]) => void, onError: (e: unknown) => void): () => void;
  /** Cards handed out today, and how many were Legendary. */
  countDay(day: string): Promise<{ players: number; legendaries: number }>;
  /** Every card ever handed out (all days). */
  countAll(): Promise<number>;
  /** The last event day (YYYY-MM-DD): after 8pm Singapore that day, phones can't join the wall. null = not set. */
  wallLastDay(): Promise<string | null>;
  /** Booth: set or clear the last event day. */
  setWallLastDay(day: string | null): Promise<void>;
  /** Phone: note that a card was unlocked on this phone (quiz, new career from a pack, or a rarity upgrade). */
  logUnlock(kind: PhoneUnlock, roleId: number): Promise<void>;
  /** Wall: cards unlocked on phones today, and on all days. */
  countUnlocks(day: string): Promise<{ today: number; all: number }>;
  /** TV tree: each career's booth cards and phone unlocks (all days, and on `day`) and its Legendary cards. */
  countCareers(day: string): Promise<CareerCounts>;
  /**
   * TV tree: each new booth card and phone unlock as it arrives (live), not the ones already
   * there when it starts. Returns a function that stops watching.
   */
  watchGrowth(onGrow: (g: Growth) => void): () => void;
  /** TV time-lapse: every booth card and phone unlock on these days (YYYY-MM-DD). */
  growthOn(days: string[]): Promise<Growth[]>;
  /** TV: tell the booth laptops whether the theme song is playing on the TV, and where. */
  setTvMusic(s: { playing: boolean; pos: number; dur: number }): Promise<void>;
  /** Booth: follow the TV's theme song (live). Returns a function that stops watching. */
  watchTvMusic(cb: (s: TvMusic | null) => void): () => void;
  /**
   * One card, one phone. A phone gets a hidden id (p) with a secret key (k), kept on the phone
   * and in its "Save my link" link. The first phone to open a card collects it; other phones
   * can only look at it. Nothing personal: the phone signs in anonymously (Firebase makes up
   * an id), just so the database can tell phones apart.
   */
  /** Phone: sign this phone in (anonymously). Fails if that's off in Firebase, or offline. */
  phoneSignIn(): Promise<void>;
  /** Phone: make a new phone id with its secret key, belonging to this phone. */
  phoneCreate(p: string, k: string): Promise<void>;
  /** Phone: is this phone id still this phone's? (false: its cards were moved to another phone) */
  phoneIsMine(p: string): Promise<boolean>;
  /** Phone: take a phone id (and so its cards) onto this phone, with its key (from a collection link). */
  phoneTake(p: string, k: string): Promise<void>;
  /** Phone: give this card to phone id p. Only works if nobody has it yet, or this phone already does. */
  takeCard(word: string, p: string): Promise<void>;
  /** Booth: free a card so a phone can collect it again (e.g. the player lost their phone). */
  releaseCard(word: string): Promise<void>;
  /**
   * Booth: whether a card has been collected or scanned on a phone yet (live), so its QR can
   * leave the "Missed your card?" box. Returns a function that stops watching.
   */
  watchCard(word: string, cb: (collected: boolean) => void): () => void;
  /** Phone: this card's page was opened (its QR scanned). Recorded once; works before the card is in the database. */
  markScanned(word: string): Promise<void>;
  /** Phone: put (or raise) this phone's Endless shift score on today's board. */
  submitShift(day: string, p: string, name: string, best: number): Promise<void>;
  /** The day's leaderboard, best first (hidden entries included; callers drop them). */
  topShifts(day: string, n: number): Promise<ShiftEntry[]>;
  /** The day's leaderboard, live (the TV). Returns a function that stops watching. */
  watchShifts(day: string, n: number, cb: (list: ShiftEntry[]) => void): () => void;
  /** Booth: take an entry off the board (or put it back). */
  hideShift(id: string, hidden: boolean): Promise<void>;
  /** The highest card number saved between lo and hi (one station's block). */
  highestSerial(lo: number, hi: number): Promise<number>;
  signIn(password: string): Promise<void>;
  signOut(): Promise<void>;
  onSignedIn(cb: (signedIn: boolean) => void): () => void;
}

export const BOOTH_EMAIL: string = firebaseConfig.boothEmail || 'booth@cip-spin-throw.app';
export const WALL_LIMIT = 300; // the TV's card sphere holds the newest 300
export const NICKNAME_RE = /^[A-Za-z0-9 ._-]{2,16}$/;

export function firebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}

const TEST_FLAG = 'cipTestDatabase';

/** ?testdb=1 turns the test database on for this browser, ?testdb=0 off. */
export function testDatabaseOn(): boolean {
  try {
    const p = new URLSearchParams(window.location.search).get('testdb');
    if (p === '1') localStorage.setItem(TEST_FLAG, '1');
    if (p === '0') localStorage.removeItem(TEST_FLAG);
    return localStorage.getItem(TEST_FLAG) === '1';
  } catch {
    return false;
  }
}

/** Which database this page would use ('none' = word codes and the wall are off). */
export function storeKind(): 'firebase' | 'test' | 'none' {
  if (testDatabaseOn()) return 'test';
  return firebaseConfigured() ? 'firebase' : 'none';
}

export function today(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The fields saved for a new card (the time fields are added by each database). */
export function cardFields(word: string, card: CardData, nickname?: string, day = today()) {
  const name = nickname?.trim();
  return {
    ...(name && NICKNAME_RE.test(name) ? { nickname: name, showOnWall: true } : {}),
    word,
    data: encodeCard(card),
    roleId: card.roleId,
    edition: card.edition,
    accuracy: card.accuracy,
    correct: card.correct,
    questions: card.questions,
    serial: card.serial,
    day,
    hidden: false,
  };
}

/** Tidy a stored record (from either database) into a WallCard, or null if it's broken. */
export function toWallCard(raw: Record<string, unknown>, ms: (v: unknown) => number | null): WallCard | null {
  if (typeof raw.word !== 'string' || typeof raw.data !== 'string' || !decodeCard(raw.data)) return null;
  if (!isEdition(raw.edition) || typeof raw.roleId !== 'number') return null;
  const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0);
  return {
    word: raw.word,
    data: raw.data,
    roleId: raw.roleId,
    edition: raw.edition,
    accuracy: num(raw.accuracy),
    correct: num(raw.correct),
    questions: num(raw.questions),
    serial: num(raw.serial),
    day: typeof raw.day === 'string' ? raw.day : '',
    createdAt: ms(raw.createdAt),
    hidden: raw.hidden === true,
    nickname: typeof raw.nickname === 'string' ? raw.nickname : undefined,
    showOnWall: raw.showOnWall === true,
    claimedAt: 'claimedAt' in raw ? ms(raw.claimedAt) : undefined,
    owner: typeof raw.owner === 'string' ? raw.owner : undefined,
  };
}

/** A stored card as a leaf for the TV tree (null if it's broken). */
export function cardGrowth(id: string, raw: Record<string, unknown>, ms: (v: unknown) => number | null): Growth | null {
  if (typeof raw.roleId !== 'number' || typeof raw.day !== 'string') return null;
  return { kind: 'card', id, roleId: raw.roleId, day: raw.day, at: ms(raw.createdAt) ?? 0, legendary: raw.edition === 'legendary' };
}

/** A stored phone unlock as a leaf for the TV tree (null if it's broken). */
export function unlockGrowth(id: string, raw: Record<string, unknown>, ms: (v: unknown) => number | null): Growth | null {
  if (typeof raw.roleId !== 'number' || typeof raw.day !== 'string') return null;
  return { kind: 'phone', id, roleId: raw.roleId, day: raw.day, at: ms(raw.at) ?? 0, legendary: false };
}

// ---------------------------------------------------------------- test database

const TEST_DB = 'cipTestDb';
const TEST_AUTH = 'cipTestDbSignedIn';
const TEST_WALL = 'cipTestDbWallLastDay';
const TEST_MUSIC = 'cipTestDbTvMusic';
const TEST_UNLOCKS = 'cipTestDbUnlocks';
const TEST_PHONES = 'cipTestDbPhones';
const TEST_SHIFTS = 'cipTestDbShifts';
const TEST_SCANS = 'cipTestDbScans';
/** The test database's stand-in for a phone's anonymous sign-in (clear it to "be" another phone). */
export const TEST_UID = 'cipTestDbPhoneUid';

class TestStore implements CardStore {
  kind = 'test' as const;
  private channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('cip-test-db') : null;
  private listeners = new Set<() => void>();

  constructor() {
    const ping = () => this.listeners.forEach((f) => f());
    window.addEventListener('storage', (e) => {
      if (e.key === TEST_DB || e.key === TEST_AUTH || e.key === TEST_SCANS) ping();
    });
    this.channel?.addEventListener('message', ping);
  }

  private read(): Record<string, Record<string, unknown>> {
    try {
      const v = JSON.parse(localStorage.getItem(TEST_DB) || '{}');
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  }

  private write(db: Record<string, Record<string, unknown>>): void {
    localStorage.setItem(TEST_DB, JSON.stringify(db));
    this.channel?.postMessage('changed');
    this.listeners.forEach((f) => f());
  }

  private signedIn(): boolean {
    return localStorage.getItem(TEST_AUTH) === '1';
  }

  private wait = () => new Promise((r) => setTimeout(r, 120)); // feels like a network

  async save(word: string, card: CardData, nickname?: string) {
    await this.wait();
    if (!this.signedIn()) throw Object.assign(new Error('Booth not signed in'), { code: 'permission-denied' });
    const db = this.read();
    if (db[word]) throw Object.assign(new Error('Card already saved'), { code: 'permission-denied' });
    const fields = cardFields(word, card, nickname);
    db[word] = { ...fields, createdAt: Date.now(), ...('nickname' in fields ? { claimedAt: Date.now() } : {}) };
    this.write(db);
  }

  async get(word: string) {
    await this.wait();
    const raw = this.read()[word];
    return raw ? toWallCard(raw, (v) => (typeof v === 'number' ? v : null)) : null;
  }

  async claim(word: string, nickname: string) {
    await this.wait();
    const db = this.read();
    const raw = db[word];
    if (!raw) throw Object.assign(new Error('No such card'), { code: 'not-found' });
    if ('claimedAt' in raw || !NICKNAME_RE.test(nickname)) throw Object.assign(new Error('Not allowed'), { code: 'permission-denied' });
    // Same as firestore.rules: 8am–8pm Singapore, and not after the last event day.
    if (wallOpen(await this.wallLastDay()) !== 'open') throw Object.assign(new Error('The wall is closed'), { code: 'permission-denied' });
    db[word] = { ...raw, nickname, showOnWall: true, claimedAt: Date.now() };
    this.write(db);
  }

  async setHidden(word: string, hidden: boolean) {
    await this.wait();
    if (!this.signedIn()) throw Object.assign(new Error('Booth not signed in'), { code: 'permission-denied' });
    const db = this.read();
    if (!db[word]) throw Object.assign(new Error('No such card'), { code: 'not-found' });
    db[word] = { ...db[word], hidden };
    this.write(db);
  }

  watchWall(onCards: (cards: WallCard[]) => void) {
    const send = () => {
      const list = Object.values(this.read())
        .map((r) => toWallCard(r, (v) => (typeof v === 'number' ? v : null)))
        .filter((c): c is WallCard => !!c && typeof c.claimedAt === 'number')
        .sort((a, b) => (b.claimedAt ?? 0) - (a.claimedAt ?? 0))
        .slice(0, WALL_LIMIT);
      onCards(list);
    };
    this.listeners.add(send);
    send();
    return () => {
      this.listeners.delete(send);
    };
  }

  async countDay(day: string) {
    const list = Object.values(this.read()).filter((r) => r.day === day);
    return { players: list.length, legendaries: list.filter((r) => r.edition === 'legendary').length };
  }

  async countAll() {
    return Object.keys(this.read()).length;
  }

  async wallLastDay() {
    const v = localStorage.getItem(TEST_WALL);
    return isDay(v) ? v : DEFAULT_WALL_LAST_DAY;
  }

  async setWallLastDay(day: string | null) {
    await this.wait();
    if (!this.signedIn()) throw Object.assign(new Error('Booth not signed in'), { code: 'permission-denied' });
    if (day) localStorage.setItem(TEST_WALL, day);
    else localStorage.removeItem(TEST_WALL);
  }

  async logUnlock(kind: PhoneUnlock, roleId: number) {
    const list = this.unlocks();
    list.push({ day: today(), kind, roleId, at: Date.now() });
    localStorage.setItem(TEST_UNLOCKS, JSON.stringify(list));
    this.channel?.postMessage('changed');
  }

  private unlocks(): Record<string, unknown>[] {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(TEST_UNLOCKS) || '[]');
      return Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : [];
    } catch {
      return [];
    }
  }

  /** Every booth card and phone unlock in the test database, as leaves. */
  private growth(): Growth[] {
    const ms = (v: unknown) => (typeof v === 'number' ? v : null);
    const cards = Object.entries(this.read()).map(([id, raw]) => cardGrowth(id, raw, ms));
    const phones = this.unlocks().map((raw, i) => unlockGrowth(`u${i}`, raw, ms));
    return [...cards, ...phones].filter((g): g is Growth => !!g);
  }

  async countCareers(day: string) {
    let c = emptyCounts();
    for (const g of this.growth()) c = addGrowth(c, g, day);
    return c;
  }

  watchGrowth(onGrow: (g: Growth) => void) {
    const seen = new Set(this.growth().map((g) => g.kind + g.id));
    const check = () => {
      for (const g of this.growth()) {
        if (seen.has(g.kind + g.id)) continue;
        seen.add(g.kind + g.id);
        onGrow(g);
      }
    };
    this.listeners.add(check);
    const onStorage = (e: StorageEvent) => e.key === TEST_UNLOCKS && check();
    window.addEventListener('storage', onStorage);
    return () => {
      this.listeners.delete(check);
      window.removeEventListener('storage', onStorage);
    };
  }

  async growthOn(days: string[]) {
    return this.growth().filter((g) => days.includes(g.day));
  }

  async countUnlocks(day: string) {
    const list = this.unlocks();
    return { today: list.filter((x) => x.day === day).length, all: list.length };
  }

  async setTvMusic(m: { playing: boolean; pos: number; dur: number }) {
    localStorage.setItem(TEST_MUSIC, JSON.stringify({ ...m, at: Date.now() }));
    this.channel?.postMessage('music');
  }

  watchTvMusic(cb: (s: TvMusic | null) => void) {
    const send = () => {
      try {
        const v = JSON.parse(localStorage.getItem(TEST_MUSIC) || 'null');
        cb(v && typeof v.at === 'number' ? { playing: !!v.playing, pos: +v.pos || 0, dur: +v.dur || 0, at: v.at, receivedAt: Date.now(), live: true } : null);
      } catch {
        cb(null);
      }
    };
    const onStorage = (e: StorageEvent) => e.key === TEST_MUSIC && send();
    const onMsg = (e: MessageEvent) => e.data === 'music' && send();
    window.addEventListener('storage', onStorage);
    this.channel?.addEventListener('message', onMsg);
    send();
    return () => {
      window.removeEventListener('storage', onStorage);
      this.channel?.removeEventListener('message', onMsg);
    };
  }

  // ---- one card, one phone (same checks as firestore.rules)
  private phones(): Record<string, { uid: string; key: string }> {
    try {
      return JSON.parse(localStorage.getItem(TEST_PHONES) || '{}') || {};
    } catch {
      return {};
    }
  }
  private uid(): string {
    const u = localStorage.getItem(TEST_UID);
    if (!u) throw Object.assign(new Error('Phone not signed in'), { code: 'permission-denied' });
    return u;
  }
  private denied = () => Object.assign(new Error('Not allowed'), { code: 'permission-denied' });

  async phoneSignIn() {
    if (!localStorage.getItem(TEST_UID)) localStorage.setItem(TEST_UID, `u${Math.random().toString(36).slice(2, 12)}`);
  }

  async phoneCreate(p: string, k: string) {
    await this.wait();
    const all = this.phones();
    if (all[p]) throw this.denied();
    all[p] = { uid: this.uid(), key: k };
    localStorage.setItem(TEST_PHONES, JSON.stringify(all));
  }

  async phoneIsMine(p: string) {
    await this.wait();
    return this.phones()[p]?.uid === this.uid();
  }

  async phoneTake(p: string, k: string) {
    await this.wait();
    const all = this.phones();
    if (!all[p] || all[p].key !== k) throw this.denied();
    all[p] = { uid: this.uid(), key: k };
    localStorage.setItem(TEST_PHONES, JSON.stringify(all));
  }

  async takeCard(word: string, p: string) {
    await this.wait();
    const db = this.read();
    const raw = db[word];
    if (!raw) throw Object.assign(new Error('No such card'), { code: 'not-found' });
    const all = this.phones();
    const me = this.uid();
    const old = typeof raw.owner === 'string' ? raw.owner : null;
    if (all[p]?.uid !== me || (old && all[old]?.uid !== me)) throw this.denied();
    db[word] = { ...raw, owner: p, ownedAt: Date.now() };
    this.write(db);
  }

  async releaseCard(word: string) {
    await this.wait();
    if (!this.signedIn()) throw Object.assign(new Error('Booth not signed in'), { code: 'permission-denied' });
    const db = this.read();
    if (!db[word]) throw Object.assign(new Error('No such card'), { code: 'not-found' });
    const { owner: _o, ownedAt: _a, ...rest } = db[word];
    const scans = this.scans();
    delete scans[word];
    localStorage.setItem(TEST_SCANS, JSON.stringify(scans));
    db[word] = rest;
    this.write(db);
  }

  private scans(): Record<string, number> {
    try {
      return JSON.parse(localStorage.getItem(TEST_SCANS) || '{}') || {};
    } catch {
      return {};
    }
  }

  async markScanned(word: string) {
    await this.wait();
    const all = this.scans();
    if (all[word]) return;
    all[word] = Date.now();
    localStorage.setItem(TEST_SCANS, JSON.stringify(all));
    this.listeners.forEach((f) => f());
    this.channel?.postMessage('scan');
  }

  watchCard(word: string, cb: (collected: boolean) => void) {
    const send = () => cb(typeof this.read()[word]?.owner === 'string' || !!this.scans()[word]);
    this.listeners.add(send);
    send();
    return () => {
      this.listeners.delete(send);
    };
  }

  // ---- Endless shift leaderboard (same checks as firestore.rules)
  private shifts(): Record<string, Record<string, unknown>> {
    try {
      return JSON.parse(localStorage.getItem(TEST_SHIFTS) || '{}') || {};
    } catch {
      return {};
    }
  }
  private sortedShifts(day: string, n: number): ShiftEntry[] {
    return Object.entries(this.shifts())
      .filter(([, d]) => d.day === day)
      .sort(([, a], [, b]) => String(b.key).localeCompare(String(a.key)))
      .slice(0, n)
      .map(([id, d]) => toShift(id, d))
      .filter((x): x is ShiftEntry => !!x);
  }

  async submitShift(day: string, p: string, name: string, best: number) {
    await this.wait();
    if (this.phones()[p]?.uid !== this.uid() || !NICKNAME_RE.test(name) || !Number.isInteger(best) || best < 1 || best > 99) throw this.denied();
    const all = this.shifts();
    const id = `${day}_${p}`;
    const old = all[id];
    if (old && (old.best as number) > best) throw this.denied();
    all[id] = { day, p, name, best, key: shiftKey(day, best), at: Date.now(), hidden: old?.hidden === true };
    localStorage.setItem(TEST_SHIFTS, JSON.stringify(all));
    this.channel?.postMessage('changed');
    this.listeners.forEach((f) => f());
  }

  async topShifts(day: string, n: number) {
    await this.wait();
    return this.sortedShifts(day, n);
  }

  watchShifts(day: string, n: number, cb: (list: ShiftEntry[]) => void) {
    const send = () => cb(this.sortedShifts(day, n));
    this.listeners.add(send);
    const onStorage = (e: StorageEvent) => e.key === TEST_SHIFTS && send();
    window.addEventListener('storage', onStorage);
    send();
    return () => {
      this.listeners.delete(send);
      window.removeEventListener('storage', onStorage);
    };
  }

  async hideShift(id: string, hidden: boolean) {
    await this.wait();
    if (!this.signedIn()) throw Object.assign(new Error('Booth not signed in'), { code: 'permission-denied' });
    const all = this.shifts();
    if (!all[id]) throw Object.assign(new Error('Not found'), { code: 'not-found' });
    all[id] = { ...all[id], hidden };
    localStorage.setItem(TEST_SHIFTS, JSON.stringify(all));
    this.channel?.postMessage('changed');
    this.listeners.forEach((f) => f());
  }

  async highestSerial(lo: number, hi: number) {
    return Object.values(this.read()).reduce((m, r) => (typeof r.serial === 'number' && r.serial >= lo && r.serial <= hi ? Math.max(m, r.serial) : m), 0);
  }

  async signIn(password: string) {
    await this.wait();
    if (!password) throw Object.assign(new Error('Wrong password'), { code: 'auth/wrong-password' });
    localStorage.setItem(TEST_AUTH, '1');
    this.listeners.forEach((f) => f());
  }

  async signOut() {
    localStorage.removeItem(TEST_AUTH);
    this.listeners.forEach((f) => f());
  }

  onSignedIn(cb: (signedIn: boolean) => void) {
    const send = () => cb(this.signedIn());
    this.listeners.add(send);
    send();
    return () => {
      this.listeners.delete(send);
    };
  }
}

// ---------------------------------------------------------------- loading

let loading: Promise<CardStore | null> | null = null;

/** The database for this page (loaded once), or null when it isn't set up. */
export function loadStore(): Promise<CardStore | null> {
  if (!loading) {
    const kind = storeKind();
    loading =
      kind === 'test'
        ? Promise.resolve(new TestStore())
        : kind === 'firebase'
          ? import('./firestore').then((m) => m.createFirestoreStore(firebaseConfig)).catch((e) => {
              console.warn('Card database could not load', e);
              loading = null;
              return null;
            })
          : Promise.resolve(null);
  }
  return loading;
}

/** A short, friendly reason for a database error. */
export function errorText(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code.includes('permission-denied')) return 'Not allowed.';
  if (code.includes('not-found')) return 'Card not found.';
  if (code.includes('unavailable') || code.includes('network') || (typeof navigator !== 'undefined' && !navigator.onLine)) return 'No internet connection.';
  if (code.includes('wrong-password') || code.includes('invalid-credential') || code.includes('invalid-login')) return 'Wrong password.';
  if (code.includes('user-not-found')) return `No booth account (${BOOTH_EMAIL}) in Firebase yet.`;
  if (code.includes('too-many-requests')) return 'Too many tries. Wait a minute.';
  return (e as Error)?.message || 'Something went wrong.';
}
