import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  addDoc,
  and,
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  getCountFromServer,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  Query,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CardData } from './params';
import { closesAtMs, DEFAULT_WALL_LAST_DAY, isDay } from './wallHours';
import { BOOTH_EMAIL, CardStore, cardFields, cardGrowth, shiftKey, ShiftEntry, today, toShift, toWallCard, unlockGrowth, WALL_LIMIT, WallCard } from './store';
import { CareerCounts, Growth } from './tv/growth';
import { ROLES } from './roles';

/**
 * The card database on Firebase Firestore (free Spark plan). Loaded only when
 * content/firebase.json is filled in. The security rules (firestore.rules) decide who may
 * do what: anyone may read; only the booth account may add cards or hide them; anyone may
 * add a nickname to a card once.
 */

interface Config {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

const ms = (v: unknown): number | null => (v instanceof Timestamp ? v.toMillis() : null);

export function createFirestoreStore(config: Config): CardStore {
  const app = initializeApp({
    apiKey: config.apiKey,
    authDomain: config.authDomain || `${config.projectId}.firebaseapp.com`,
    projectId: config.projectId,
    appId: config.appId,
  });
  const db = getFirestore(app);
  const auth = getAuth(app);
  const cards = collection(db, 'cards');

  const toCard = (word: string, data: Record<string, unknown> | undefined, pending = false): WallCard | null => {
    if (!data) return null;
    const c = toWallCard({ ...data, word }, ms);
    // A nickname just sent from this phone: the server time isn't back yet.
    if (c && pending && 'claimedAt' in data && c.claimedAt === null) c.claimedAt = Date.now();
    return c;
  };

  return {
    kind: 'firebase',

    async save(word: string, card: CardData, nickname?: string) {
      const fields = cardFields(word, card, nickname);
      // With a nickname, the card goes straight onto the wall (claimedAt = server time).
      await setDoc(doc(cards, word), { ...fields, createdAt: serverTimestamp(), ...('nickname' in fields ? { claimedAt: serverTimestamp() } : {}) });
    },

    async get(word: string) {
      const snap = await getDoc(doc(cards, word));
      return snap.exists() ? toCard(word, snap.data()) : null;
    },

    async claim(word: string, nickname: string) {
      await updateDoc(doc(cards, word), { nickname, showOnWall: true, claimedAt: serverTimestamp() });
    },

    async setHidden(word: string, hidden: boolean) {
      await updateDoc(doc(cards, word), { hidden });
    },

    watchWall(onCards, onError) {
      // Only cards with a nickname have claimedAt, so this needs no extra index.
      const q = query(cards, orderBy('claimedAt', 'desc'), limit(WALL_LIMIT));
      return onSnapshot(
        q,
        (snap) => {
          const list = snap.docs
            .map((d) => toCard(d.id, d.data({ serverTimestamps: 'estimate' }), d.metadata.hasPendingWrites))
            .filter((c): c is WallCard => !!c);
          onCards(list);
        },
        onError,
      );
    },

    async countDay(day: string) {
      // Equality filters only: Firestore answers these without extra indexes.
      const [all, leg] = await Promise.all([
        getCountFromServer(query(cards, where('day', '==', day))),
        getCountFromServer(query(cards, and(where('day', '==', day), where('edition', '==', 'legendary')))),
      ]);
      return { players: all.data().count, legendaries: leg.data().count };
    },

    async countAll() {
      // Costs 1 read per 1,000 cards; the wall asks once at start and every 30 minutes.
      return (await getCountFromServer(cards)).data().count;
    },

    async wallLastDay() {
      const snap = await getDoc(doc(db, 'config', 'wall'));
      const v = snap.exists() ? snap.get('lastDay') : null;
      return isDay(v) ? v : DEFAULT_WALL_LAST_DAY;
    },

    async setWallLastDay(day: string | null) {
      const ref = doc(db, 'config', 'wall');
      if (!day) await deleteDoc(ref);
      // closesAt (8pm Singapore that day) is what firestore.rules checks; lastDay is for display.
      else await setDoc(ref, { lastDay: day, closesAt: Timestamp.fromMillis(closesAtMs(day)) });
    },

    async logUnlock(kind, roleId) {
      // firestore.rules: anyone may add one, with exactly these fields; nothing personal.
      await addDoc(collection(db, 'unlocks'), { day: today(), kind, roleId, at: serverTimestamp() });
    },

    async countUnlocks(day: string) {
      const unlocks = collection(db, 'unlocks');
      const [d, all] = await Promise.all([getCountFromServer(query(unlocks, where('day', '==', day))), getCountFromServer(unlocks)]);
      return { today: d.data().count, all: all.data().count };
    },

    async countCareers(day: string) {
      // Equality filters only (no extra indexes). 5 small counts per career, 125 in all: the TV
      // asks once when it opens and every 30 minutes; new leaves in between come from watchGrowth.
      const unlocks = collection(db, 'unlocks');
      const n = async (q: Query<DocumentData>) => (await getCountFromServer(q)).data().count;
      const rows = await Promise.all(
        ROLES.map(async (r) => {
          const [cardsAll, cardsToday, legend, phone, phoneToday] = await Promise.all([
            n(query(cards, where('roleId', '==', r.id))),
            n(query(cards, and(where('roleId', '==', r.id), where('day', '==', day)))),
            n(query(cards, and(where('roleId', '==', r.id), where('edition', '==', 'legendary')))),
            n(query(unlocks, where('roleId', '==', r.id))),
            n(query(unlocks, and(where('roleId', '==', r.id), where('day', '==', day)))),
          ]);
          return [r.id, { cards: cardsAll, cardsToday, legend, phone, phoneToday }] as const;
        }),
      );
      const out: CareerCounts = {};
      for (const [id, c] of rows) out[id] = c;
      return out;
    },

    watchGrowth(onGrow) {
      // The newest few of each (a new one shows up as "added"); the first answer is what's already there.
      const watch = (q: Query<DocumentData>, toGrowth: (id: string, d: Record<string, unknown>) => Growth | null) => {
        let first = true;
        const seen = new Set<string>();
        return onSnapshot(
          q,
          (snap) => {
            for (const ch of snap.docChanges()) {
              if (ch.type !== 'added' || seen.has(ch.doc.id)) continue;
              seen.add(ch.doc.id);
              if (first) continue;
              const g = toGrowth(ch.doc.id, ch.doc.data({ serverTimestamps: 'estimate' }));
              if (g) onGrow(g);
            }
            first = false;
          },
          () => {},
        );
      };
      const stopCards = watch(query(cards, orderBy('createdAt', 'desc'), limit(25)), (id, d) => cardGrowth(id, d, ms));
      const stopPhones = watch(query(collection(db, 'unlocks'), orderBy('at', 'desc'), limit(25)), (id, d) => unlockGrowth(id, d, ms));
      return () => {
        stopCards();
        stopPhones();
      };
    },

    async growthOn(days: string[]) {
      // One read per card and unlock on those days: only when the time-lapse is played.
      const [c, u] = await Promise.all([getDocs(query(cards, where('day', 'in', days))), getDocs(query(collection(db, 'unlocks'), where('day', 'in', days)))]);
      return [...c.docs.map((d) => cardGrowth(d.id, d.data(), ms)), ...u.docs.map((d) => unlockGrowth(d.id, d.data(), ms))].filter((g): g is Growth => !!g);
    },

    async setTvMusic(m: { playing: boolean; pos: number; dur: number }) {
      // firestore.rules: anyone may set exactly these fields (the TV isn't signed in).
      await setDoc(doc(db, 'config', 'music'), {
        playing: m.playing,
        pos: Math.max(0, Math.min(3599, m.pos)),
        dur: Math.max(1, Math.min(3599, m.dur)),
        at: serverTimestamp(),
      });
    },

    watchTvMusic(cb) {
      return onSnapshot(
        doc(db, 'config', 'music'),
        { includeMetadataChanges: false },
        (snap) => {
          if (!snap.exists()) return cb(null);
          const d = snap.data({ serverTimestamps: 'estimate' });
          const at = ms(d.at);
          if (at === null) return cb(null);
          cb({ playing: !!d.playing, pos: +d.pos || 0, dur: +d.dur || 0, at, receivedAt: Date.now(), live: !snap.metadata.fromCache && !snap.metadata.hasPendingWrites });
        },
        () => cb(null),
      );
    },

    // ---- one card, one phone (firestore.rules: phones/{p} and the card's owner)
    async phoneSignIn() {
      await auth.authStateReady();
      if (auth.currentUser?.isAnonymous) return;
      if (auth.currentUser) throw Object.assign(new Error('Signed in as the booth'), { code: 'booth' }); // never on a phone
      await signInAnonymously(auth);
    },

    async phoneCreate(p: string, k: string) {
      await setDoc(doc(db, 'phones', p), { uid: auth.currentUser!.uid, key: k, at: serverTimestamp() });
    },

    async phoneIsMine(p: string) {
      try {
        const snap = await getDoc(doc(db, 'phones', p));
        return snap.exists() && snap.get('uid') === auth.currentUser?.uid;
      } catch (e) {
        // Only this phone may read its own phone id: "not allowed" means it moved to another phone.
        if (String((e as { code?: string })?.code).includes('permission-denied')) return false;
        throw e;
      }
    },

    async phoneTake(p: string, k: string) {
      await setDoc(doc(db, 'phones', p), { uid: auth.currentUser!.uid, key: k, at: serverTimestamp() });
    },

    async takeCard(word: string, p: string) {
      await updateDoc(doc(cards, word), { owner: p, ownedAt: serverTimestamp() });
    },

    async releaseCard(word: string) {
      await updateDoc(doc(cards, word), { owner: deleteField(), ownedAt: deleteField() });
      // So the freed card's QR can show in the booth's "Missed your card?" box again.
      await deleteDoc(doc(db, 'scans', word)).catch(() => {});
    },

    // Collected (an owner) or scanned (a phone opened it, firestore.rules: scans/{word}).
    watchCard(word: string, cb: (collected: boolean) => void) {
      let owned = false;
      let scanned = false;
      const send = () => cb(owned || scanned);
      const a = onSnapshot(
        doc(cards, word),
        (snap) => {
          owned = snap.exists() && typeof snap.get('owner') === 'string';
          send();
        },
        () => {
          owned = false;
          send();
        },
      );
      const b = onSnapshot(
        doc(db, 'scans', word),
        (snap) => {
          scanned = snap.exists();
          send();
        },
        () => {},
      );
      return () => {
        a();
        b();
      };
    },

    async markScanned(word: string) {
      const ref = doc(db, 'scans', word);
      // Recorded once: a second scan finds it there (and the rules allow no change).
      if ((await getDoc(ref)).exists()) return;
      await setDoc(ref, { at: serverTimestamp() });
    },

    // ---- Endless shift leaderboard (firestore.rules: shifts/{day}_{phone id})
    async submitShift(day: string, p: string, name: string, best: number) {
      const ref = doc(db, 'shifts', `${day}_${p}`);
      // Raise an existing entry (never touching "hidden", which only staff set); else add one.
      // Look first: an update of a missing entry is refused by the rules as "permission denied"
      // (not "not found"), so the first score of the day would never be saved.
      if ((await getDoc(ref)).exists()) await updateDoc(ref, { name, best, key: shiftKey(day, best), at: serverTimestamp() });
      else await setDoc(ref, { day, p, name, best, key: shiftKey(day, best), at: serverTimestamp(), hidden: false });
    },

    async topShifts(day: string, n: number) {
      // One field (key) for the range and the order: no extra index needed.
      const snap = await getDocs(query(collection(db, 'shifts'), where('key', '>=', `${day}#`), where('key', '<', `${day}#~`), orderBy('key', 'desc'), limit(n)));
      return snap.docs.map((d) => toShift(d.id, d.data())).filter((x): x is ShiftEntry => !!x);
    },

    watchShifts(day: string, n: number, cb: (list: ShiftEntry[]) => void) {
      return onSnapshot(
        query(collection(db, 'shifts'), where('key', '>=', `${day}#`), where('key', '<', `${day}#~`), orderBy('key', 'desc'), limit(n)),
        (snap) => cb(snap.docs.map((d) => toShift(d.id, d.data())).filter((x): x is ShiftEntry => !!x)),
        () => cb([]),
      );
    },

    async hideShift(id: string, hidden: boolean) {
      await updateDoc(doc(db, 'shifts', id), { hidden });
    },

    async highestSerial(lo: number, hi: number) {
      // One field only (range + order on serial): no extra index needed.
      const snap = await getDocs(query(cards, where('serial', '>=', lo), where('serial', '<=', hi), orderBy('serial', 'desc'), limit(1)));
      const v = snap.docs[0]?.get('serial');
      return typeof v === 'number' ? v : 0;
    },

    async signIn(password: string) {
      await signInWithEmailAndPassword(auth, BOOTH_EMAIL, password);
    },

    async signOut() {
      await signOut(auth);
    },

    onSignedIn(cb) {
      return onAuthStateChanged(auth, (u) => cb(!!u && u.email === BOOTH_EMAIL));
    },
  };
}
