import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import '../styles.css';
import './tv/tv.css';
import { DEMO_COUNT, demoCard, demoCards, demoCounts, demoLapse, demoUnlock } from './wallDemo';
import { arrange, Arrangeable, ArrangeBar, useArrange } from '../screens/arrange';
import { WallMusic } from './WallMusic';
import { WallOffline } from './WallOffline';
import HoloCard from './HoloCard';
import { CardData } from './params';
import { EDITION_STYLE, EDITIONS } from './edition';
import { ROLES, roleById, TRACKS } from './roles';
import { CardStore, errorText, loadStore, storeKind, today, WallCard } from './store';
import QrCode from './QrCode';
import { loadSettings } from '../session/settings';
import { DEFAULT_WALL_LAST_DAY } from './wallHours';
import { GrowingTree, LapseStats, LeafType, StatKey } from './tv/tree';
import { CardSphere, SphereCard, SPHERE_SIZE } from './tv/sphere';
import { addGrowth, CareerCounts, emptyCounts, Growth, lapseDays, lapseOrder, tvStats, TvStats } from './tv/growth';

document.body.classList.add('no-scroll'); // the TV never scrolls

/**
 * The booth TV: /wall.html. Two scenes on a 1920 × 1080 stage, scaled to fit the screen.
 *
 *  - The growing tree (the main scene): CIP is the root, the five diplomas are its limbs and the
 *    careers its canopy. Every booth card and phone unlock adds a leaf, all days together, so the
 *    tree never resets. When a player's card arrives, its holo card shows for 3 seconds, then the
 *    camera follows the light from CIP to their career and "Nickname just became a …" shows.
 *  - The card sphere (only when the TV is idle: no card for a while, 3 minutes to start): the
 *    newest 300 cards on a huge drifting sphere, with a QR code to play on a phone. A card that
 *    arrives lands on the sphere with a ripple, then the TV goes back to the tree for its flight.
 *
 * Cards that arrive together queue up; with 3 or more waiting, each one plays faster.
 * Keys: ` opens the settings screen (idle time, leaf type, music, save for offline, move and
 * resize parts), \ plays the time-lapse of the event days. Moving the mouse shows the key hints.
 *
 * Live from the card database. ?demo=30 shows made-up cards and leaves; ?scene=tree or
 * ?scene=cards keeps one scene on screen (for testing or a second screen).
 */

/** The wall's name (change here): the title and its tag. */
export const WALL_TITLE = 'Level Up';
export const WALL_TAG = 'IT';

const Q = new URLSearchParams(window.location.search);
const SCENE_PARAM = Q.get('scene');
/** ?scene=tree (or the old ?scene=path) / ?scene=cards: keep that scene on screen. */
const SCENE_ONLY: Scene | null = SCENE_PARAM === 'tree' || SCENE_PARAM === 'path' ? 'tree' : SCENE_PARAM === 'cards' || SCENE_PARAM === 'sphere' ? 'sphere' : null;
const STAGE_W = 1920;
const STAGE_H = 1080;
const HOLO_MS = 3000; // the holo card before a flight (1.5 s when the queue is long)
const LAND_MS = 6500; // a card landing on the sphere, before the TV goes to the tree
const CHANGE_MS = 1500; // zoom through, between the scenes
const RECOUNT_MS = 30 * 60_000;
const IDLE_KEY = 'tvIdleSeconds';
const LEAF_KEY = 'tvLeafType';
const IDLE_DEFAULT = 180;
const IDLE_MIN = 20;
const IDLE_MAX = 600;

type Scene = 'tree' | 'sphere';

const toCardData = (c: WallCard): CardData => ({ roleId: c.roleId, edition: c.edition, serial: c.serial, accuracy: c.accuracy, correct: c.correct, questions: c.questions });
const toSphere = (c: WallCard): SphereCard => ({ key: c.word, roleId: c.roleId, edition: c.edition });
const readNum = (key: string, def: number, lo: number, hi: number) => {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v >= lo && v <= hi ? v : def;
  } catch {
    return def;
  }
};
const readLeaf = (): LeafType => {
  try {
    return localStorage.getItem(LEAF_KEY) === 'pixel' ? 'pixel' : 'classic';
  } catch {
    return 'classic';
  }
};
const store2 = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* ignore */
  }
};
const fmtIdle = (sec: number) => (sec < 60 ? `${sec} s` : sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} s` : `${sec / 60} min`);

// ------------------------------------------------------------------ pieces of the HUD

/** The numbers in the top-right corner, one pair at a time; a new leaf jumps to its number. */
const Stats: React.FC<{ s: TvStats; flash: { k: StatKey; n: number } | null; frost?: boolean }> = ({ s, flash, frost }) => {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 4000);
    return () => window.clearInterval(id);
  }, []);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!flash) return;
    const k = ['et', 'lt', 'cu', 'pe'].indexOf(flash.k);
    setShown(k);
    setTick(0);
  }, [flash]);
  const f = (n: number) => n.toLocaleString('en-SG');
  const rows: [StatKey, number, string, string][] = [
    ['et', s.explorersToday, 'Explorers today', `${f(s.explorersSoFar)} explorers so far`],
    ['lt', s.legendToday, 'Legendary today', `${f(s.legendSoFar)} Legendary so far`],
    ['cu', s.phoneSoFar, 'Careers unlocked', 'on phones, so far'],
    ['pe', s.pathways, 'Pathways explored', 'and still growing'],
  ];
  const on = (shown + tick) % rows.length;
  return (
    <div className={`tv-stats ${frost ? 'tv-stats--frost' : ''}`} aria-live="off">
      {rows.map(([k, n, label, sub], i) => (
        <div key={k} className={i === on ? 'on' : ''}>
          <b className={flash && flash.k === k && i === on && tick === 0 ? 'up' : ''}>{f(n)}</b>
          <span>{label}</span>
          <i>{sub}</i>
        </div>
      ))}
    </div>
  );
};

/** The arriving card, big: the real holographic card, with the explorer's nickname and career. */
const Holo: React.FC<{ card: WallCard }> = ({ card }) => {
  const role = roleById(card.roleId);
  return (
    <div className="tv-holo" style={{ ['--c' as string]: TRACKS[role.track].colour }}>
      <HoloCard card={toCardData(card)} width={360} idle tapToFlip={false} />
      <p>
        <b>{card.nickname || 'A new explorer'}</b>
        <span>{role.name}</span>
      </p>
    </div>
  );
};

// ------------------------------------------------------------------ the page

function useFit() {
  const [k, setK] = useState({ s: 1, x: 0, y: 0 });
  useLayoutEffect(() => {
    const on = () => {
      const s = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
      setK({ s, x: (window.innerWidth - STAGE_W * s) / 2, y: (window.innerHeight - STAGE_H * s) / 2 });
    };
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return k;
}

const Wall: React.FC = () => {
  const kind = storeKind();
  const demo = DEMO_COUNT !== null;
  const fit = useFit();
  const { arranging } = useArrange();

  // ---- data
  const [cards, setCards] = useState<WallCard[] | null>(null);
  const [error, setError] = useState('');
  const [counts, setCounts] = useState<CareerCounts | null>(null);
  const [legendToday, setLegendToday] = useState(0);
  const [lapseStats, setLapseStats] = useState<LapseStats | null>(null);
  const [flash, setFlash] = useState<{ k: StatKey; n: number } | null>(null);
  const storeRef = useRef<CardStore | null>(null);
  const lastDay = useRef(DEFAULT_WALL_LAST_DAY);
  const dayRef = useRef(today());
  const seen = useRef<Set<string> | null>(null);

  // ---- the scenes
  const treeHost = useRef<HTMLDivElement>(null);
  const sphereHost = useRef<HTMLDivElement>(null);
  const treeScene = useRef<HTMLDivElement>(null);
  const sphereScene = useRef<HTMLDivElement>(null);
  const tree = useRef<GrowingTree | null>(null);
  const sphere = useRef<CardSphere | null>(null);
  const [focusHosts, setFocusHosts] = useState<{ tree: HTMLElement; sphere: HTMLElement } | null>(null);
  const [treeHolo, setTreeHolo] = useState<WallCard | null>(null);
  const [sphereHolo, setSphereHolo] = useState<WallCard | null>(null);
  const [scene, setScene] = useState<Scene>(SCENE_ONLY ?? 'tree');
  const [tagAway, setTagAway] = useState(false);

  // ---- settings
  const [idleSec, setIdleSec] = useState(() => readNum(IDLE_KEY, IDLE_DEFAULT, IDLE_MIN, IDLE_MAX));
  const [leafType, setLeafType] = useState<LeafType>(readLeaf);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [musicHost, setMusicHost] = useState<HTMLDivElement | null>(null);
  const [hint, setHint] = useState(false);
  const [lapseNote, setLapseNote] = useState('');

  // ---- the director: what the TV shows next (refs, so timers always see the latest)
  const st = useRef({ scene: (SCENE_ONLY ?? 'tree') as Scene, busy: false, flying: false, lapsing: false, queue: [] as WallCard[], lastCard: performance.now(), guard: 0 });
  const idleRef = useRef(idleSec);
  idleRef.current = idleSec;
  const cardsRef = useRef<WallCard[] | null>(null);
  cardsRef.current = cards;

  // Create the tree and the sphere once.
  useEffect(() => {
    const th = treeHost.current;
    const sh = sphereHost.current;
    if (!th || !sh) return;
    const t = new GrowingTree(th, today());
    const s = new CardSphere(sh);
    tree.current = t;
    sphere.current = s;
    t.setLeafType(readLeaf());
    t.onFlash = (k) => setFlash({ k, n: Date.now() });
    t.onLapseStats = (x) => setLapseStats(x);
    if (st.current.scene === 'tree') s.setPaused(true);
    else t.setPaused(true);
    setFocusHosts({ tree: t.focusEl, sphere: s.focusEl });
    return () => {
      t.destroy();
      s.destroy();
      tree.current = null;
      sphere.current = null;
    };
  }, []);

  useEffect(() => {
    tree.current?.setLeafType(leafType);
  }, [leafType]);

  // The tree's leaves follow the counts.
  useEffect(() => {
    if (counts) tree.current?.setCounts(counts);
  }, [counts]);

  // The sphere: the newest cards (with the careers to discover filling in while there are few).
  const showcase = useMemo<SphereCard[]>(() => ROLES.map((r, i) => ({ key: `career-${r.id}`, roleId: r.id, edition: EDITIONS[i % EDITIONS.length] })), []);
  useEffect(() => {
    if (!cards) return;
    const real = cards.map(toSphere);
    sphere.current?.setCards(real.length >= SPHERE_SIZE ? real : [...real, ...showcase]);
  }, [cards, showcase]);

  // ---- moving between the scenes: zoom through (into the canopy, out among the cards, and back)
  const change = useCallback((to: Scene, done?: () => void) => {
    const s = st.current;
    const inn = to === 'tree' ? treeScene.current : sphereScene.current;
    const out = to === 'tree' ? sphereScene.current : treeScene.current;
    const innEngine = to === 'tree' ? tree.current : sphere.current;
    const outEngine = to === 'tree' ? sphere.current : tree.current;
    if (!inn || !out || s.scene === to) {
      done?.();
      return;
    }
    s.busy = true;
    innEngine?.setPaused(false);
    inn.classList.remove('is-off');
    inn.style.zIndex = '2';
    out.style.zIndex = '1';
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const o: KeyframeAnimationOptions = { duration: reduce ? 10 : CHANGE_MS, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' };
    const intoSphere = to === 'sphere';
    out.animate([{ transform: 'scale(1)', filter: 'blur(0)', opacity: 1 }, { transform: `scale(${intoSphere ? 2.2 : 0.7})`, filter: 'blur(14px)', opacity: 0 }], o);
    const a = inn.animate([{ transform: `scale(${intoSphere ? 0.6 : 1.8})`, filter: 'blur(14px)', opacity: 0 }, { transform: 'scale(1)', filter: 'blur(0)', opacity: 1 }], o);
    a.onfinish = () => {
      out.classList.add('is-off');
      out.getAnimations().forEach((x) => x.cancel());
      inn.getAnimations().forEach((x) => x.cancel());
      outEngine?.setPaused(true);
      s.scene = to;
      setScene(to);
      s.busy = false;
      if (done) done();
      else pump();
    };
  }, []);

  /** The next queued card: a holo card (3 s, or 1.5 s with 3 or more waiting), then the flight. */
  const fly = useCallback((card: WallCard, holo: boolean) => {
    const s = st.current;
    const t = tree.current;
    if (!t) return;
    const fast = s.queue.length + 1 >= 3;
    s.flying = true;
    setTagAway(true);
    if (holo) setTreeHolo(card);
    const ok = t.flight({ roleId: card.roleId, nickname: card.nickname ?? '', legendary: card.edition === 'legendary' }, { fast, holoMs: holo ? (fast ? HOLO_MS / 2 : HOLO_MS) : 0 });
    window.clearTimeout(s.guard);
    s.guard = window.setTimeout(flightDone, ok ? 25_000 : 0); // in case the tree never says it's done
  }, []);

  const flightDone = useCallback(() => {
    const s = st.current;
    if (!s.flying) return;
    window.clearTimeout(s.guard);
    s.flying = false;
    s.lastCard = performance.now();
    setTagAway(false);
    setTreeHolo(null);
    pump();
  }, []);

  const pump = useCallback(() => {
    const s = st.current;
    if (s.busy || s.flying || s.lapsing || !s.queue.length) return;
    const card = s.queue.shift();
    if (!card) return;
    if (s.scene === 'tree') {
      sphere.current?.push(toSphere(card)); // it joins the sphere too, ready for when the TV is idle
      fly(card, true);
      return;
    }
    // Land, then fly: the card lands on the sphere with its ripple, then the TV goes to the tree.
    s.busy = true;
    setSphereHolo(card);
    const landed = sphere.current?.arrive(toSphere(card)) ?? false;
    if (!landed) sphere.current?.push(toSphere(card));
    window.setTimeout(
      () => {
        s.busy = false;
        setSphereHolo(null);
        if (SCENE_ONLY === 'sphere') {
          s.lastCard = performance.now();
          pump();
        } else change('tree', () => fly(card, false));
      },
      landed ? LAND_MS : 0,
    );
  }, [change, fly]);

  useEffect(() => {
    const t = tree.current;
    if (t) t.onFlightDone = flightDone;
  }, [flightDone, focusHosts]);

  /** A card arrived on the wall: it waits its turn. */
  const enqueue = useCallback(
    (list: WallCard[]) => {
      const s = st.current;
      s.queue.push(...list.filter((c) => !s.queue.some((q) => q.word === c.word)));
      s.lastCard = performance.now();
      pump();
    },
    [pump],
  );

  // ---- the time-lapse (\ key, or the settings screen)
  const playLapse = useCallback(async () => {
    const s = st.current;
    const t = tree.current;
    if (!t || s.busy || s.flying || s.lapsing || !counts) return;
    setSettingsOpen(false);
    s.lapsing = true;
    setLapseNote('');
    const days = lapseDays(today(), lastDay.current);
    let list: Growth[] = [];
    try {
      list = demo ? demoLapse(counts, days) : ((await storeRef.current?.growthOn(days)) ?? []);
    } catch (e) {
      setLapseNote(`Couldn't load the time-lapse: ${errorText(e)}`);
      s.lapsing = false;
      return;
    }
    const go = () => {
      setTagAway(true);
      if (!t.timelapse(lapseOrder(list, days), days)) {
        s.lapsing = false;
        setTagAway(false);
      }
    };
    if (s.scene === 'sphere') change('tree', go);
    else go();
  }, [counts, demo, change]);

  useEffect(() => {
    const t = tree.current;
    if (!t) return;
    t.onLapseDone = () => {
      const s = st.current;
      s.lapsing = false;
      s.lastCard = performance.now();
      setTagAway(false);
      setCounts((c) => (c ? { ...c } : c)); // the tree checks its leaves against the counts again
      pump();
    };
  }, [pump, focusHosts]);

  // ---- idle: no card for a while → the card sphere
  useEffect(() => {
    if (SCENE_ONLY) return;
    const id = window.setInterval(() => {
      const s = st.current;
      if (s.scene === 'tree' && !s.busy && !s.flying && !s.lapsing && !s.queue.length && performance.now() - s.lastCard > idleRef.current * 1000) change('sphere');
    }, 500);
    return () => window.clearInterval(id);
  }, [change]);

  // ---- live data
  const onGrow = useCallback((g: Growth) => {
    setCounts((c) => addGrowth(c ?? emptyCounts(), g, dayRef.current));
    if (g.kind === 'card' && g.legendary && g.day === dayRef.current) setLegendToday((n) => n + 1);
    tree.current?.addLeaf(g);
    if (g.kind === 'phone') setFlash({ k: 'cu', n: Date.now() });
  }, []);

  // Demo (?demo=30): made-up cards and leaves on this screen only; a demo player joins every 25 s.
  useEffect(() => {
    if (!demo || DEMO_COUNT === null) return;
    let n = DEMO_COUNT;
    const list = demoCards(n);
    setCards(list);
    const c = demoCounts();
    setCounts(c);
    setLegendToday(1);
    seen.current = new Set(list.map((x) => x.word));
    let u = 0;
    const join = window.setInterval(() => {
      const card = demoCard(n++);
      card.claimedAt = card.createdAt = Date.now();
      card.day = today();
      list.unshift(card);
      setCards([...list]);
      onGrow({ kind: 'card', id: card.word, roleId: card.roleId, day: card.day, at: Date.now(), legendary: card.edition === 'legendary' });
      enqueue([card]);
    }, 25_000);
    const phone = window.setInterval(() => onGrow(demoUnlock(u++, today())), 11_000);
    return () => {
      window.clearInterval(join);
      window.clearInterval(phone);
    };
  }, [demo, enqueue, onGrow]);

  useEffect(() => {
    if (kind === 'none' || demo) return;
    let alive = true;
    const stops: (() => void)[] = [];
    loadStore().then((store) => {
      if (!alive) return;
      if (!store) {
        setError('Could not load the database.');
        return;
      }
      storeRef.current = store;
      store
        .wallLastDay()
        .then((d) => d && (lastDay.current = d))
        .catch(() => {});
      // the cards on the wall (for the sphere and the flights)
      stops.push(
        store.watchWall(
          (list) => {
            setError('');
            const shown = list.filter((c) => !c.hidden && c.showOnWall && c.nickname);
            if (seen.current) {
              const arrived = shown.filter((c) => !seen.current?.has(c.word)).reverse(); // oldest first
              if (arrived.length) enqueue(arrived);
            }
            seen.current = new Set(shown.map((c) => c.word));
            setCards(shown);
          },
          (e) => setError(errorText(e)),
        ),
      );
      // every leaf: counted at the start and every 30 minutes, and live in between
      const recount = () => {
        const day = today();
        dayRef.current = day;
        tree.current?.setToday(day);
        Promise.all([store.countCareers(day), store.countDay(day)])
          .then(([c, d]) => {
            if (!alive) return;
            setCounts(c);
            setLegendToday(d.legendaries);
          })
          .catch((e) => setError(errorText(e)));
      };
      recount();
      stops.push(store.watchGrowth(onGrow));
      const again = window.setInterval(recount, RECOUNT_MS);
      // a new day (the TV left on past midnight): count again, so yesterday's leaves stop glowing
      const midnight = window.setInterval(() => today() !== dayRef.current && recount(), 60_000);
      stops.push(() => {
        window.clearInterval(again);
        window.clearInterval(midnight);
      });
    });
    return () => {
      alive = false;
      stops.forEach((f) => f());
    };
  }, [kind, demo, enqueue, onGrow]);

  // ---- keys: ` settings (or finish arranging), \ time-lapse, Esc closes settings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement && e.target.type !== 'range';
      if (typing) return;
      if (e.code === 'Backquote' || e.key === '`' || e.key === '~') {
        e.preventDefault();
        if (arrange.on) arrange.set(false);
        else setSettingsOpen((o) => !o);
      } else if (e.code === 'Backslash' || e.key === '\\' || e.key === '|') {
        e.preventDefault();
        void playLapse();
      } else if (e.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playLapse]);

  // Moving the mouse shows the key hints for 5 seconds.
  useEffect(() => {
    let t = 0;
    const on = () => {
      setHint(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setHint(false), 5000);
    };
    window.addEventListener('mousemove', on);
    return () => {
      window.removeEventListener('mousemove', on);
      window.clearTimeout(t);
    };
  }, []);

  // The settings screen takes the keyboard while it's open.
  const firstSetting = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (settingsOpen) firstSetting.current?.focus();
  }, [settingsOpen]);

  const setIdle = (sec: number) => {
    setIdleSec(sec);
    store2(IDLE_KEY, String(sec));
    st.current.lastCard = performance.now();
  };
  const setLeaf = (t: LeafType) => {
    setLeafType(t);
    store2(LEAF_KEY, t);
  };

  if (kind === 'none' && !demo)
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-center px-6">
        <h1 className="text-3xl font-black italic uppercase">
          {WALL_TITLE} {WALL_TAG}
        </h1>
        <p className="text-slate-400 max-w-lg">The wall needs the free card database. Fill in content/firebase.json and build the card website again (README, "Card database and wall").</p>
      </div>
    );

  const stats = lapseStats ?? tvStats(counts ?? emptyCounts(), legendToday);
  const site = loadSettings().cardSiteUrl || 'https://stantcl.github.io/level-upit-career';
  const loading = counts === null;

  return (
    <div className="tv-root">
      <div className="tv-stage" style={{ transform: `translate(${fit.x}px,${fit.y}px) scale(${fit.s})` }}>
        {/* The growing tree */}
        <div ref={treeScene} className={`tv-scene ${scene === 'tree' ? '' : 'is-off'}`} aria-hidden={scene !== 'tree'}>
          <div ref={treeHost} className="tv-layer" />
          <Arrangeable id="wall.tree.title" label="Title (tree)" origin="top left" className="absolute tv-title">
            <small>./level_upIT · School of Infocomm</small>
            <b>
              {WALL_TITLE} {WALL_TAG}
            </b>
          </Arrangeable>
          <Arrangeable id="wall.tree.stats" label="Numbers (tree)" origin="top right" className="absolute top-[24px] right-[36px] z-[9]">
            <Stats s={stats} flash={flash} />
          </Arrangeable>
          <Arrangeable id="wall.tree.tag" label="Tagline" origin="bottom right" className={`absolute tv-tag ${tagAway ? 'away' : ''}`}>
            <b>
              One root. <em>∞</em> possibilities.
            </b>
            <span>Grow into your #greaterme</span>
          </Arrangeable>
        </div>

        {/* The card sphere (when the TV is idle) */}
        <div ref={sphereScene} className={`tv-scene ${scene === 'sphere' ? '' : 'is-off'}`} aria-hidden={scene !== 'sphere'}>
          <div ref={sphereHost} className="tv-layer" />
          <Arrangeable id="wall.sphere.title" label="Title (cards)" origin="top left" className="absolute tv-title tv-title--card">
            <small>./level_upIT · School of Infocomm</small>
            <b>
              {WALL_TITLE} {WALL_TAG}
            </b>
            <span>One root. ∞ possibilities.</span>
          </Arrangeable>
          <Arrangeable id="wall.sphere.stats" label="Numbers (cards)" origin="top right" className="absolute top-[24px] right-[36px] z-[2000]">
            <Stats s={stats} flash={flash} frost />
          </Arrangeable>
          <Arrangeable id="wall.sphere.qr" label="QR code" origin="bottom right" className="absolute tv-qr">
            <div>
              <QrCode text={site} size={104} />
            </div>
            <div>
              <b>Scan to play</b>
              <span>Unlock your career.</span>
            </div>
          </Arrangeable>
          <div className="tv-key">
            {EDITIONS.map((e) => (
              <span key={e}>
                <i style={{ background: EDITION_STYLE[e].colour }} />
                {EDITION_STYLE[e].name}
              </span>
            ))}
          </div>
        </div>

        <div className={`tv-hint ${hint && !settingsOpen && !arranging ? 'on' : ''}`} aria-hidden="true">
          <kbd>`</kbd> Settings <kbd>\</kbd> Time-lapse
        </div>
        {(loading || error) && <p className="tv-error">{error ? `Reconnecting… (${error})` : 'Loading the tree…'}</p>}
        {lapseNote && <p className="tv-error">{lapseNote}</p>}
      </div>

      {focusHosts && treeHolo && createPortal(<Holo card={treeHolo} />, focusHosts.tree)}
      {focusHosts && sphereHolo && createPortal(<Holo card={sphereHolo} />, focusHosts.sphere)}

      {/* Settings (` key) */}
      <div className="tv-set" role="dialog" aria-modal="true" aria-labelledby="tv-set-h" hidden={!settingsOpen} onClick={(e) => e.target === e.currentTarget && setSettingsOpen(false)}>
        <div className="tv-set__in">
          <h2 id="tv-set-h">TV settings</h2>
          <div className="tv-set__row">
            <label htmlFor="tv-idle">Idle before the card sphere</label>
            <input
              ref={firstSetting}
              id="tv-idle"
              type="range"
              min={IDLE_MIN}
              max={IDLE_MAX}
              step={10}
              value={idleSec}
              onChange={(e) => setIdle(Number(e.target.value))}
              aria-valuetext={fmtIdle(idleSec)}
            />
            <span className="tv-set__val">{fmtIdle(idleSec)}</span>
            <small>With no card collected for this long, the TV shows the card sphere.</small>
          </div>
          <div className="tv-set__row">
            <b>Time-lapse</b>
            <button className="tv-btn tv-btn--go" onClick={() => void playLapse()} disabled={!counts}>
              Play the time-lapse
            </button>
            <small>
              The event days, leaf by leaf, in about 35 seconds. <kbd>\</kbd> also plays it.
            </small>
          </div>
          <div className="tv-set__row">
            <b>Leaves</b>
            {(['classic', 'pixel'] as const).map((t) => (
              <button key={t} className="tv-btn" aria-pressed={leafType === t} onClick={() => setLeaf(t)}>
                {t === 'classic' ? 'Classic' : 'Pixel'}
              </button>
            ))}
          </div>
          <div className="tv-set__row">
            <b>Music</b>
            <div className="tv-set__music" ref={setMusicHost} />
          </div>
          <div className="tv-set__row">
            <b>Offline</b>
            <WallOffline inline />
          </div>
          <div className="tv-set__row">
            <b>Layout</b>
            <button
              className="tv-btn"
              onClick={() => {
                setSettingsOpen(false);
                arrange.set(true);
              }}
            >
              Move and resize parts
            </button>
            <small>
              Drag the title, numbers, tagline and QR code. <kbd>`</kbd> finishes.
            </small>
          </div>
          <div className="tv-set__row">
            <button className="tv-btn" onClick={() => setSettingsOpen(false)}>
              Close settings
            </button>
            <small>
              <kbd>`</kbd> or Esc also closes.
            </small>
          </div>
        </div>
      </div>

      <WallMusic host={musicHost} />
      <ArrangeBar screen="TV screen (press ` to finish)" prefix="wall." />
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Wall />
  </React.StrictMode>,
);
