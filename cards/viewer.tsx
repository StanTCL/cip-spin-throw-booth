import { applyProgressCode, encodeProgress, markLinkSaved } from './battle/progressLink';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { toBlob } from 'html-to-image';
// Latin letters only: far fewer font files to upload to the website.
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import '../styles.css';
import HoloCard, { CARD_RATIO, HoloCardHandle } from './HoloCard';
import { CardData, cardFromParams } from './params';
import { decodeCard, encodeCard, formatCode, normaliseCode } from './code';
import { EDITION_STYLE } from './edition';
import { roleById, TRACKS } from './roles';
import { errorText, loadStore, storeKind, WallCard } from './store';
import { displayWordCode, looksLikeWordCode, parseWordCode, wordCodeFor } from './words';
import { nicknameProblem, tidyNickname } from './nickname';
import { PathwayPanel } from './Pathway';
import { Collection, MyCard as CollectionCard, parseCollection } from './Collection';
import { addExplorer, explorerCards } from './explorer';
import { ROLES } from './roles';
import { prettyDay, wallOpen } from './wallHours';
import { collect, markScanned, queueRestore, type Own } from './ownership';
import { countBoothCard } from './boothDupes';
import { seedDemoProgress, loadProgress } from './battle/progress';
import { PackDemo } from './PackDemo';

/**
 * The card website (the QR code's target). A static page: the card itself comes from the
 * code in the link (?c=K7Q29XMAP), so it shows even with no database or a bad connection.
 *
 *  - With a code: the 3D card (drag to tilt, tap to turn over, tilt with the phone), the
 *    code to keep, and "Save picture" to put the card in the phone's photos. With the card
 *    database on (&w=brave-penguin-42 in the link): "Join the wall" with a nickname.
 *  - Without one: type a code (the word code, or the 9-character code) and the cards
 *    already opened on this phone.
 */

const MY_CARDS = 'cipMyCards';

type MyCard = CollectionCard;

function myCards(): MyCard[] {
  try {
    const v = JSON.parse(localStorage.getItem(MY_CARDS) || '[]');
    if (!Array.isArray(v)) return [];
    return v
      .map((x): MyCard | null =>
        typeof x === 'string' ? { c: x } : x && typeof x.c === 'string' ? { c: x.c, w: typeof x.w === 'string' ? x.w : undefined, ...(x.o === 1 ? { o: 1 as const } : {}) } : null,
      )
      .filter((x): x is MyCard => !!x && !!decodeCard(x.c));
  } catch {
    return [];
  }
}

function dropCard(c: string): void {
  try {
    localStorage.setItem(MY_CARDS, JSON.stringify(myCards().filter((x) => x.c !== c)));
  } catch {
    /* ignore */
  }
}

/** The word code of a booth card (links from a collection may not carry it). */
function wordOf(e: MyCard): string | null {
  const card = decodeCard(e.c);
  return e.w ?? (card && storeKind() !== 'none' ? wordCodeFor(normaliseCode(e.c), card.serial) : null);
}

/**
 * One card, one phone: check every card on this phone. A card collected on another phone first
 * (or moved there with a collection link) is taken off this one. Returns how many were.
 */
async function checkCards(): Promise<number> {
  if (storeKind() === 'none') return 0;
  const list = myCards();
  const results = await Promise.all(
    list.map(async (e) => {
      const w = wordOf(e);
      return w ? collect(w, normaliseCode(e.c), !e.o) : ('open' as Own);
    }),
  );
  list.forEach((e, i) => {
    if (results[i] === 'taken') dropCard(e.c);
    else if (results[i] === 'mine' && !e.o) keepCard(e.c, e.w, true, false);
  });
  return results.filter((r) => r === 'taken').length;
}

/** Add (or update) a card on this phone. `mine`: the database confirmed this phone collected it. `toFront`: newest first. */
function keepCard(c: string, w?: string, mine?: boolean, toFront = true): void {
  try {
    const list = myCards();
    const old = list.find((x) => x.c === c);
    const entry: MyCard = { c, w: w ?? old?.w, ...(mine || old?.o ? { o: 1 as const } : {}) };
    const next = toFront || !old ? [entry, ...list.filter((x) => x.c !== c)] : list.map((x) => (x.c === c ? entry : x));
    localStorage.setItem(MY_CARDS, JSON.stringify(next.slice(0, 50)));
  } catch {
    /* private browsing: nothing kept */
  }
}

const cardUrl = (c: string, w?: string) => `?c=${c}${w ? `&w=${w}` : ''}`;

function useWidth(): number {
  const calc = () => Math.round(Math.min(window.innerWidth * 0.84, (window.innerHeight * 0.62) / CARD_RATIO, 440));
  const [w, setW] = useState(calc);
  useEffect(() => {
    const on = () => setW(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

/** A collection link (?m=…): add its cards to this phone, then show the collection. */
function importCollection(): number {
  const q = new URLSearchParams(window.location.search);
  const m = q.get('m');
  if (!m) return 0;
  const list = parseCollection(m);
  for (const e of [...list].reverse()) keepCard(e.c, e.w);
  // Careers unlocked with the home quiz travel in the same link.
  const explored = (q.get('e') || '').split('.').map(Number).filter((n) => ROLES.some((r) => r.id === n));
  if (explored.length) addExplorer(explored);
  // Missions progress (stars, stages, promotions, upgrades) travels in the same link.
  applyProgressCode(q.get('g'));
  // Opened straight from a saved link: that link is up to date on this phone.
  if (q.get('g') && encodeProgress(loadProgress()) === q.get('g')) markLinkSaved(q.get('g')!);
  // The phone id that owns these cards: it moves to this phone (and the cards with it).
  queueRestore(q.get('k'));
  // The demo phone: Missions already played (staff showing the game).
  if (q.get('demo') === '1') {
    seedDemoProgress();
    // The badge moment plays again each time the demo link is opened.
    try {
      localStorage.removeItem('cipBadgesSeen');
    } catch {
      /* ignore */
    }
  }
  window.history.replaceState(null, '', window.location.pathname);
  return list.length;
}
const IMPORTED = importCollection();

function readAddress(): { card: CardData | null; word: string | null; badCode: boolean } {
  const p = new URLSearchParams(window.location.search);
  const c = p.get('c');
  const w = p.get('w') ? parseWordCode(p.get('w')!) : null;
  if (c) {
    const card = decodeCard(c);
    // The word code can always be worked out from the card itself (links from a collection may not carry it).
    return { card, word: card ? w ?? (storeKind() !== 'none' ? wordCodeFor(normaliseCode(c), card.serial) : null) : null, badCode: !card };
  }
  if (p.has('r')) return { card: cardFromParams(p), word: null, badCode: false }; // older testing links
  return { card: null, word: w, badCode: false };
}

const Header: React.FC<{ title: string }> = ({ title }) => (
  <div className="text-center">
    <p className="text-[11px] font-bold tracking-[0.3em] uppercase text-slate-500">CIP Spin &amp; Throw</p>
    <h1 className="text-xl font-black italic uppercase tracking-tight">{title}</h1>
  </div>
);

const WallPanel: React.FC<{ word: string; card: CardData }> = ({ word, card }) => {
  type State =
    | { kind: 'loading' }
    | { kind: 'missing' }
    | { kind: 'offline'; why: string }
    | { kind: 'open' }
    | { kind: 'closed'; why: 'night' | 'ended'; lastDay: string | null }
    | { kind: 'on'; card: WallCard };
  const [st, setSt] = useState<State>({ kind: 'loading' });
  const [tries, setTries] = useState(0);
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [problem, setProblem] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const store = await loadStore();
        if (!store) throw Object.assign(new Error('offline'), { code: 'unavailable' });
        const found = await store.get(word);
        if (!alive) return;
        if (!found || found.data !== encodeCard(card)) setSt({ kind: 'missing' });
        else if (found.claimedAt !== undefined) setSt({ kind: 'on', card: found });
        else {
          // Not on the wall yet: is the wall taking names right now? (Firebase checks this too.)
          const lastDay = await store.wallLastDay().catch(() => null);
          if (!alive) return;
          const open = wallOpen(lastDay);
          setSt(open === 'open' ? { kind: 'open' } : { kind: 'closed', why: open, lastDay });
        }
      } catch (e) {
        if (alive) setSt({ kind: 'offline', why: errorText(e) });
      }
    })();
    return () => {
      alive = false;
    };
  }, [word, card, tries]);

  // A card just handed out may take a moment to reach the database: look again.
  useEffect(() => {
    if (st.kind !== 'missing' || tries >= 6) return;
    const id = window.setTimeout(() => setTries((t) => t + 1), 10_000);
    return () => window.clearTimeout(id);
  }, [st.kind, tries]);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    const nick = tidyNickname(name);
    const why = nicknameProblem(nick);
    if (why) {
      setProblem(why);
      return;
    }
    setSending(true);
    try {
      const store = await loadStore();
      if (!store) throw Object.assign(new Error('offline'), { code: 'unavailable' });
      await store.claim(word, nick);
      setTries((t) => t + 1);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      // Refused: already on the wall, or the wall just closed. Looking again shows which.
      setProblem(code.includes('permission-denied') ? 'The wall didn\'t take that just now.' : errorText(err));
      if (code.includes('permission-denied')) setTries((t) => t + 1);
    }
    setSending(false);
  };

  const box = 'w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 px-4 py-4 flex flex-col gap-3';
  const title = <p className="text-[11px] font-black uppercase tracking-[0.25em] text-slate-400">Big screen</p>;

  if (st.kind === 'loading') return <div className={box}>{title}<p className="text-sm text-slate-400">Looking for your card…</p></div>;
  if (st.kind === 'missing')
    return (
      <div className={box}>
        {title}
        <p className="text-sm text-slate-300">Your card is on its way to the big screen. This page checks again by itself.</p>
        <button onClick={() => setTries((t) => t + 1)} className="self-start px-4 py-2 rounded-xl bg-white/10 active:bg-white/20 text-xs font-black uppercase tracking-wider">
          Check now
        </button>
      </div>
    );
  if (st.kind === 'offline')
    return (
      <div className={box}>
        {title}
        <p className="text-sm text-slate-300">Couldn't reach the wall ({st.why.replace(/\.$/, '')}). Your card above still works, and you can join the wall later from this page.</p>
        <button onClick={() => setTries((t) => t + 1)} className="self-start px-4 py-2 rounded-xl bg-white/10 active:bg-white/20 text-xs font-black uppercase tracking-wider">
          Try again
        </button>
      </div>
    );
  if (st.kind === 'closed')
    return (
      <div className={box}>
        {title}
        {st.why === 'ended' ? (
          <p className="text-sm text-slate-300">
            🌙 The wall has closed for this open house. Thanks for playing! Your card, Missions and quiz all still work here.
          </p>
        ) : (
          <p className="text-sm text-slate-300">
            🌙 The wall is closed for the night. You can add your nickname from <b className="text-white">8am to 8pm</b>
            {st.lastDay ? <> until {prettyDay(st.lastDay)}</> : null}. Your card, Missions and quiz still work now.
          </p>
        )}
      </div>
    );
  if (st.kind === 'on')
    return (
      <div className={box}>
        {title}
        {st.card.hidden ? (
          <p className="text-sm text-slate-300">Your card was taken off the wall. Ask at the booth if that's a mistake.</p>
        ) : (
          <p className="text-sm text-slate-200">
            You're on the big screen as <b className="text-white">{st.card.nickname}</b>! Look for your card on the display wall at the booth.
          </p>
        )}
      </div>
    );
  return (
    <form onSubmit={join} className={box}>
      {title}
      <p className="text-sm text-slate-300">Put your card on the big screen at the booth with a nickname (8am to 8pm).</p>
      <input
        id="nickname"
        value={name}
        maxLength={16}
        onChange={(e) => {
          setName(e.target.value);
          setProblem('');
        }}
        placeholder="Nickname (not your full name)"
        autoComplete="off"
        className="bg-slate-900 border border-white/15 rounded-xl px-3 py-3 text-base font-bold text-white placeholder:text-slate-600"
      />
      <label className="flex items-start gap-2 text-xs text-slate-400">
        <input id="wall-ok" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 w-4 h-4 accent-red-600" />
        <span>Show my nickname and card on the wall. Anyone with the wall's link can see it.</span>
      </label>
      {problem && <p className="text-sm font-semibold text-amber-300">{problem}</p>}
      <button type="submit" disabled={!agree || !name.trim() || sending} className="px-4 py-3 rounded-2xl bg-orange-500 active:bg-orange-400 text-slate-950 disabled:opacity-50 text-sm font-black uppercase tracking-wider">
        {sending ? 'Joining…' : 'Join the wall'}
      </button>
    </form>
  );
};

const CardView: React.FC<{ card: CardData; word: string | null }> = ({ card, word }) => {
  const role = roleById(card.roleId);
  const track = TRACKS[role.track];
  const ed = EDITION_STYLE[card.edition];
  const code = encodeCard(card);
  const ref = useRef<HoloCardHandle>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const width = useWidth();
  const [saving, setSaving] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');

  const [collected, setCollected] = useState(() => myCards().length);
  // One card, one phone: the first phone to open a card collects it; others can only look.
  const locks = !!word && storeKind() !== 'none';
  const [own, setOwn] = useState<Own | 'checking'>(locks ? 'checking' : 'open');
  const [tries, setTries] = useState(0);
  const [dupe, setDupe] = useState(false);
  // Scanned: the booth takes this QR off its "Missed your card?" box (even before the card
  // reaches the database, or if it turns out to be someone else's).
  useEffect(() => {
    if (locks) void markScanned(word!);
  }, [locks, word]);
  useEffect(() => {
    document.title = `${role.name} · ${ed.name} card · My RP SOI Collection`;
  }, [role.name, ed.name]);
  useEffect(() => {
    if (!locks) {
      keepCard(code, word ?? undefined);
      setCollected(myCards().length);
      return;
    }
    let alive = true;
    const had = myCards().find((x) => x.c === code)?.o === 1;
    // Had this career already (another booth card, a quiz unlock or a pack card)?
    const hadCareer = myCards().some((x) => x.c !== code && decodeCard(x.c)?.roleId === card.roleId) || explorerCards().includes(card.roleId);
    collect(word!, code, !had).then((o) => {
      if (!alive) return;
      setOwn(o);
      if (o === 'taken') dropCard(code);
      else keepCard(code, word ?? undefined, o === 'mine');
      // Just collected and confirmed as this phone's: a repeat career counts towards upgrades.
      if (o === 'mine' && !had && countBoothCard(word!, card.roleId, hadCareer)) setDupe(true);
      setCollected(myCards().length);
    });
    return () => {
      alive = false;
    };
  }, [code, word, locks, tries]);
  // Couldn't check yet (a card just handed out may take a moment to reach the database): look again.
  useEffect(() => {
    if (own !== 'open' || !locks || tries >= 6) return;
    const id = window.setTimeout(() => setTries((t) => t + 1), 10_000);
    return () => window.clearTimeout(id);
  }, [own, locks, tries]);
  const taken = own === 'taken';

  const savePicture = async () => {
    const face = wrap.current?.querySelector<HTMLElement>('.holo__front');
    if (!face) return;
    setSaving('busy');
    try {
      const blob = await toBlob(face, { pixelRatio: 3, style: { transform: 'none' } });
      if (!blob) throw new Error('no image');
      const name = `IT-card-${role.name.replace(/[^A-Za-z0-9]+/g, '-')}-${code}.png`;
      const file = new File([blob], name, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) {
        // Phones: the share sheet, where "Save image" puts it in the photos.
        await navigator.share({ files: [file], title: 'My IT career card' });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
      setSaving('done');
    } catch (err) {
      // Closing the share sheet is not a failure.
      setSaving(err instanceof DOMException && err.name === 'AbortError' ? 'idle' : 'failed');
    }
  };

  const btn = 'px-4 py-3 rounded-2xl text-sm font-black uppercase tracking-wider';
  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-md">
      <a href="?" className="self-start -mb-2 flex items-center gap-1 text-sm font-bold text-sky-400 active:text-sky-300">
        <span className="text-lg leading-none">‹</span> My RP SOI Collection{collected > 1 ? ` (${collected})` : ''}
      </a>
      <Header title={taken ? 'View only' : `${ed.name} card`} />
      {taken && (
        <div data-own="taken" className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-center">
          <p className="text-base font-black text-amber-200">🔒 Already collected</p>
          <p className="text-sm text-slate-300 mt-1">This card was collected on another phone first, so it can't be added to this one. You can still look at it.</p>
        </div>
      )}
      {taken && word && (
        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 px-4 py-3 flex flex-col gap-2">
          <p className="text-sm font-black text-white">Is this your card?</p>
          <ol className="text-sm text-slate-300 list-decimal pl-5 flex flex-col gap-1">
            <li>Show this screen to the staff at the CIP booth.</li>
            <li>
              They free your card with its code:{' '}
              <b className="text-white whitespace-nowrap" data-code="word">{displayWordCode(word)}</b>
            </li>
            <li>Then tap <b className="text-white">Try again</b> on this phone.</li>
          </ol>
          <button
            onClick={() => {
              setOwn('checking');
              setTries((t) => t + 1);
            }}
            className="self-start mt-1 px-4 py-2 rounded-xl bg-orange-500 active:bg-orange-400 text-slate-950 text-xs font-black uppercase tracking-wider"
          >
            Try again
          </button>
          <p className="text-xs text-slate-500">Not yours? Play Spin &amp; Throw at the CIP booth to win your own card!</p>
        </div>
      )}
      {dupe && (
        <div data-dupe className="w-full max-w-sm rounded-2xl bg-[#0D1220] shadow-[inset_0_0_0_1.5px_rgba(251,191,36,.5)] px-4 py-3 text-center">
          <p className="text-base font-black text-amber-200">🃏 Duplicate: +1 for {role.name}</p>
          <p className="text-sm text-slate-300 mt-1">You already had this career, so this card counts towards upgrading it in Missions.</p>
        </div>
      )}
      <div ref={wrap} className="relative flex items-center justify-center">
        <div
          className="absolute rounded-full pointer-events-none"
          style={{ width: width * 1.3, height: width * 1.3, background: `radial-gradient(circle, ${ed.colour}66 0%, transparent 65%)`, filter: 'blur(8px)' }}
        />
        <HoloCard ref={ref} card={card} width={width} autoMotion idle />
      </div>

      {!taken && (
      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={savePicture} disabled={saving === 'busy'} className={`${btn} bg-orange-500 active:bg-orange-400 text-slate-950 disabled:opacity-60`}>
          {saving === 'busy' ? 'Saving…' : 'Save picture'}
        </button>
        <a href="?play=missions" className={`${btn} bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 active:opacity-80`}>
          🎮 Play Missions
        </a>
      </div>
      )}
      {own === 'checking' && <p className="text-xs font-semibold text-slate-400 -mt-2">Collecting your card…</p>}
      {own === 'mine' && <p data-own="mine" className="text-xs font-semibold text-emerald-300 -mt-2">✓ Collected on this phone</p>}
      <p className="text-xs text-slate-500 -mt-2 text-center">Tap the card to turn it over · tilt your phone to make it shine</p>
      {saving === 'done' && <p className="text-xs font-semibold text-emerald-300">Saved. Look in your photos or downloads.</p>}
      {saving === 'failed' && <p className="text-xs font-semibold text-amber-300">Couldn't save the picture here. Take a screenshot instead.</p>}

      {!taken && (
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center">
        <p className="text-[11px] font-black uppercase tracking-[0.25em] text-slate-400">Your card code</p>
        {word && storeKind() !== 'none' ? (
          <>
            <p className="text-xl font-black tracking-[0.06em] tabular-nums select-all break-words" data-code="word">
              {displayWordCode(word)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              or <span className="select-all">{formatCode(code)}</span>
            </p>
          </>
        ) : (
          <p className="text-2xl font-black tracking-[0.14em] tabular-nums select-all" data-code="data">
            {formatCode(code)}
          </p>
        )}
        <p className="text-xs text-slate-400 mt-1">Keep this page, or the code, to open your card again any time.</p>
      </div>
      )}
      {word && storeKind() !== 'none' && (own === 'mine' || own === 'open') && <WallPanel word={word} card={card} />}
      <PathwayPanel role={role} />
      <a href="?" className="text-sm font-bold text-sky-400 underline underline-offset-4">
        My RP SOI Collection ({collected})
      </a>
    </div>
  );
};

const Home: React.FC<{ badCode: boolean }> = ({ badCode }) => {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState(badCode ? "That link's card code doesn't work. Type the code from the booth below." : '');
  const [saved, setSaved] = useState(myCards);
  const [lost, setLost] = useState(0);
  useEffect(() => {
    let alive = true;
    checkCards().then((n) => {
      if (!alive) return;
      setSaved(myCards());
      if (n) setLost(n);
    });
    return () => {
      alive = false;
    };
  }, []);
  const hasExplored = explorerCards().length > 0;

  const words = storeKind() !== 'none';
  const [busy, setBusy] = useState(false);

  const open = async (e: React.FormEvent) => {
    e.preventDefault();
    if (words && looksLikeWordCode(typed)) {
      const w = parseWordCode(typed);
      if (!w) {
        setError("We don't know those words. Check the spelling, like BRAVE-PENGUIN-42.");
        return;
      }
      setBusy(true);
      try {
        const store = await loadStore();
        if (!store) throw Object.assign(new Error('offline'), { code: 'unavailable' });
        const found = await store.get(w);
        if (!found) setError(`No card called ${displayWordCode(w)} yet. Check the number, or try again in a minute.`);
        else window.location.search = cardUrl(found.data, w);
      } catch (err) {
        setError(`Couldn't look up the card (${errorText(err).replace(/\.$/, '')}).`);
      }
      setBusy(false);
      return;
    }
    const card = decodeCard(typed);
    if (!card) {
      setError(
        normaliseCode(typed).length !== 9
          ? words
            ? 'Type the code from the booth, like BRAVE-PENGUIN-42 or K7Q-29X-MAP.'
            : 'A card code has 9 letters and numbers, like K7Q-29X-MAP.'
          : "That code doesn't match a card. Check each letter and try again.",
      );
      return;
    }
    window.location.search = `?c=${normaliseCode(typed)}`;
  };

  const form = (
        <form onSubmit={open} className="w-full flex flex-col gap-2">
          <label htmlFor="code" className="text-sm font-bold text-slate-300">
            {saved.length ? 'Add another card' : 'Card code from the booth'}
          </label>
          <div className="flex gap-2">
            <input
              id="code"
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value.toUpperCase());
                setError('');
              }}
              placeholder={words ? 'BRAVE-PENGUIN-42' : 'K7Q-29X-MAP'}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className={`flex-1 min-w-0 bg-slate-900 border border-white/15 rounded-xl px-3 py-3 ${words ? 'text-base tracking-[0.04em]' : 'text-lg tracking-[0.12em]'} font-black text-white placeholder:text-slate-600`}
            />
            <button type="submit" disabled={busy} className="px-4 rounded-xl bg-orange-500 active:bg-orange-400 text-slate-950 disabled:opacity-60 text-sm font-black uppercase">
              {busy ? '…' : 'Open'}
            </button>
          </div>
          {error && <p className="text-sm font-semibold text-amber-300">{error}</p>}
        </form>
  );

  // "Collection loaded" is only news for a moment.
  const [loadedNote, setLoadedNote] = useState(IMPORTED > 0);
  useEffect(() => {
    if (!loadedNote) return;
    const t = window.setTimeout(() => setLoadedNote(false), 5000);
    return () => window.clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-md">
      {saved.length === 0 && !hasExplored && <Header title="My RP SOI Collection" />}
      {IMPORTED > 0 && loadedNote && (
        <p className="w-full rounded-xl bg-emerald-500/15 text-emerald-200 text-sm font-semibold px-4 py-3 text-center">
          Collection loaded: {IMPORTED} {IMPORTED === 1 ? 'card' : 'cards'} added to this phone.
        </p>
      )}
      {lost > 0 && (
        <p data-own="lost" className="w-full rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-100 text-sm font-semibold px-4 py-3 text-center">
          {lost === 1 ? '1 card belongs' : `${lost} cards belong`} to another phone, so {lost === 1 ? 'it was' : 'they were'} taken off this one. Is that wrong? Ask at the booth.
        </p>
      )}
      {saved.length > 0 || hasExplored ? <Collection list={saved} cardUrl={cardUrl} addCard={form} /> : form}

      <p className={`text-xs text-slate-500 text-center ${saved.length > 0 || hasExplored ? 'pb-[calc(6rem+env(safe-area-inset-bottom))]' : ''}`}>
        Played Spin &amp; Throw at the Common ICT Programme booth? Your code was on the screen with the QR code.
      </p>
    </div>
  );
};

/** An Explorer card (unlocked with the home quiz): ?x=16. */
const ExplorerView: React.FC<{ roleId: number }> = ({ roleId }) => {
  const role = roleById(roleId);
  const width = useWidth();
  const wrap = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const owned = explorerCards().includes(roleId);
  useEffect(() => {
    document.title = `${role.name} · Explorer card · My RP SOI Collection`;
  }, [role.name]);
  if (!owned)
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <Header title="Not unlocked yet" />
        <p className="text-sm text-slate-300">Unlock the {role.name} card with its quiz in your collection.</p>
        <a href="?" className="text-sm font-bold text-sky-400 underline underline-offset-4">
          My RP SOI Collection
        </a>
      </div>
    );
  const savePicture = async () => {
    const face = wrap.current?.querySelector<HTMLElement>('.holo__front');
    if (!face) return;
    setSaving('busy');
    try {
      const blob = await toBlob(face, { pixelRatio: 3, style: { transform: 'none' } });
      if (!blob) throw new Error('no image');
      const name = `IT-card-${role.name.replace(/[^A-Za-z0-9]+/g, '-')}-explorer.png`;
      const file = new File([blob], name, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'My IT career card' });
      else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
      setSaving('done');
    } catch (err) {
      setSaving(err instanceof DOMException && err.name === 'AbortError' ? 'idle' : 'failed');
    }
  };
  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-md">
      <a href="?" className="self-start -mb-2 flex items-center gap-1 text-sm font-bold text-sky-400 active:text-sky-300">
        <span className="text-lg leading-none">‹</span> My RP SOI Collection
      </a>
      <Header title="Explorer card" />
      <div ref={wrap} className="relative flex items-center justify-center">
        <div className="absolute rounded-full pointer-events-none" style={{ width: width * 1.3, height: width * 1.3, background: 'radial-gradient(circle, #22d3ee55 0%, transparent 65%)', filter: 'blur(8px)' }} />
        <HoloCard card={{ roleId, edition: 'common', serial: 0, accuracy: 0, correct: 0, questions: 0 }} width={width} explorer autoMotion idle />
      </div>
      <button onClick={savePicture} disabled={saving === 'busy'} className="px-4 py-3 rounded-2xl text-sm font-black uppercase tracking-wider bg-orange-500 active:bg-orange-400 text-slate-950 disabled:opacity-60">
        {saving === 'busy' ? 'Saving…' : 'Save picture'}
      </button>
      <p className="text-xs text-slate-500 text-center -mt-2">Tap the card to turn it over · tilt your phone to make it shine</p>
      {saving === 'done' && <p className="text-xs font-semibold text-emerald-300">Saved. Look in your photos or downloads.</p>}
      {saving === 'failed' && <p className="text-xs font-semibold text-amber-300">Couldn't save the picture here. Take a screenshot instead.</p>}
      <p className="w-full rounded-2xl border border-cyan-300/20 bg-cyan-300/5 px-4 py-3 text-sm text-cyan-100 text-center">
        You unlocked this card with the quiz. Play Spin &amp; Throw at the CIP booth to win it in a rarity edition!
      </p>
      <PathwayPanel role={role} />
    </div>
  );
};

/** A link with only a word code (?w=brave-penguin-42): look the card up, then show it. */
const WordLookup: React.FC<{ word: string }> = ({ word }) => {
  const [msg, setMsg] = useState('Finding your card…');
  useEffect(() => {
    (async () => {
      try {
        const store = await loadStore();
        if (!store) throw Object.assign(new Error('offline'), { code: 'unavailable' });
        const found = await store.get(word);
        if (found) window.location.replace(cardUrl(found.data, word));
        else setMsg(`No card called ${displayWordCode(word)} yet.`);
      } catch (e) {
        setMsg(`Couldn't look up the card (${errorText(e).replace(/\.$/, '')}).`);
      }
    })();
  }, [word]);
  return (
    <div className="flex flex-col items-center gap-4">
      <Header title="My IT career cards" />
      <p className="text-sm text-slate-300">{msg}</p>
      <a href="?" className="text-sm font-bold text-sky-400 underline underline-offset-4">
        Type a code instead
      </a>
    </div>
  );
};

const App: React.FC = () => {
  // The pack opening demo: ?demo=pack
  if (new URLSearchParams(window.location.search).get('demo') === 'pack')
    return (
      <div className="min-h-[100dvh] w-full overflow-x-hidden bg-slate-950 text-white flex flex-col items-center justify-start px-4 pt-6 pb-10">
        <PackDemo />
      </div>
    );
  const x = Number(new URLSearchParams(window.location.search).get('x'));
  if (ROLES.some((r) => r.id === x))
    return (
      <div className="min-h-[100dvh] w-full overflow-x-hidden bg-slate-950 text-white flex flex-col items-center justify-start px-4 pt-6 pb-10">
        <ExplorerView roleId={x} />
      </div>
    );
  const { card, word, badCode } = readAddress();
  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-slate-950 text-white flex flex-col items-center justify-start px-4 pt-6 pb-10">
      {card ? <CardView card={card} word={word} /> : word && storeKind() !== 'none' ? <WordLookup word={word} /> : <Home badCode={badCode} />}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
