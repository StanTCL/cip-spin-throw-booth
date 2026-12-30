import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DEMO_COUNT, demoCard, demoCards } from './wallDemo';
import { arrange, Arrangeable, ArrangeBar } from '../screens/arrange';
import AnimeBackground from '../screens/AnimeBackground';
import { WallMusic } from './WallMusic';
import { WallOffline } from './WallOffline';
import { useBoard, WallBoard, WALL_BOARD_CSS } from './WallBoard';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import '../styles.css';
document.body.classList.add('no-scroll'); // the TV never scrolls
import HoloCard, { artSources, CARD_RATIO } from './HoloCard';
import { CardData } from './params';
import { EDITION_STYLE } from './edition';
import { ROLES, roleById, TRACKS } from './roles';
import { EDITIONS } from './edition';
import { errorText, loadStore, storeKind, today, WallCard } from './store';
import { CIP, DIPLOMA_INFO } from './pathwayContent';
import QrCode from './QrCode';
import { loadSettings } from '../session/settings';
import { displayWordCode } from './words';
import { TrackId } from './roles';

/**
 * The participant wall, for a big screen at the booth (or any browser): /wall.html.
 *
 *  - Gallery: everyone's cards on slowly turning rings in 3D across the whole screen, with a
 *    museum-style nickname plate under each. Cards facing away fade into the background.
 *    Before anyone has joined, the rings show all the careers to discover instead.
 *  - Spotlight: when a player joins, a panel slides in from the left with their card, large,
 *    as the real 3D holographic card, and their nickname; then it slides away again.
 *
 * Live from the card database; new cards appear within a second or two.
 */

/** The wall's name (change here): the title and its tag. */
export const WALL_TITLE = 'Level Up';
export const WALL_TAG = '#RP';
const WALL_SUBTITLE = 'Who will you be? Play Spin & Throw and watch your career card land here.';
const WALL_SUBTITLE_EMPTY = `Who will you be? ${ROLES.length} careers to discover. Play Spin & Throw to get yours.`;

/** ?theme=light: white background (for a brightly lit hall). */
const LIGHT = new URLSearchParams(window.location.search).get('theme') === 'light';
/**
 * The start screen's animation behind the cards: big and dim in the middle (the default),
 * ?bg=side puts it on the right like the start screen, ?bg=off turns it off.
 */
const BG = (() => {
  const v = new URLSearchParams(window.location.search).get('bg');
  return v === 'off' ? null : v === 'side' ? 'side' : 'centre';
})();

const NEW_MS = 12000; // a card that just joined stays in the spotlight this long
const PATH_EVERY_MS = 150_000; // how often the Pathway of Light scene comes round
const PATH_SHOW_MS = 30_000; // and how long it stays
/** ?scene=path keeps the Pathway of Light scene on screen (for testing or a second screen). */
const SCENE_PARAM = new URLSearchParams(window.location.search).get('scene');
/** ?scene=path or ?scene=board keeps that scene on screen (for testing or a second screen). */
const SCENE_ONLY = SCENE_PARAM === 'path' || SCENE_PARAM === 'board' ? SCENE_PARAM : null;
const BOARD_SHOW_MS = 25_000; // how long the leaderboard stays
const RING_SECONDS = 110; // one full turn of the gallery
const MAX_IN_GALLERY = 160;

const toCardData = (c: WallCard): CardData => ({
  roleId: c.roleId,
  edition: c.edition,
  serial: c.serial,
  accuracy: c.accuracy,
  correct: c.correct,
  questions: c.questions,
});

// ------------------------------------------------------------------ gallery tile

const Mini: React.FC<{ card: WallCard; width: number; showcase?: boolean }> = ({ card, width, showcase }) => {
  const role = roleById(card.roleId);
  const track = TRACKS[role.track];
  const ed = EDITION_STYLE[card.edition];
  const [i, setI] = useState(0);
  const srcs = artSources(role.art);
  const legendary = card.edition === 'legendary';
  return (
    <div className="wall-mini" style={{ width }}>
      <div
        className={`wall-mini__card ${legendary ? 'wall-mini__card--legend' : ''}`}
        style={{ background: `linear-gradient(150deg, ${ed.colour}, ${ed.colour2})`, ['--ed' as string]: ed.colour }}
      >
        <div className="wall-mini__pic" style={{ background: `radial-gradient(circle at 50% 35%, ${track.colour}aa, #020617 75%)` }}>
          {i < srcs.length ? (
            <img src={srcs[i]} alt="" onError={() => setI(i + 1)} draggable={false} />
          ) : (
            <div className="wall-mini__ph">
              <span>{role.name}</span>
            </div>
          )}
          <div className="wall-mini__sheen" />
        </div>
      </div>
      <div className="wall-mini__plate" style={{ borderTopColor: track.colour }}>
        <b>{showcase ? role.name : card.nickname}</b>
        <span style={{ color: track.colour }}>{showcase ? track.name : role.name}</span>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ 3D gallery rings

const Gallery: React.FC<{ cards: WallCard[]; showcase?: boolean; shift?: boolean }> = ({ cards, showcase, shift }) => {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1000, h: 700 });
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // Fit the rings to the stage: the cards' height from the number of rows, the ring as wide
  // as the stage, and as many cards around each ring as fit side by side. Use as few rows as
  // hold everyone (up to 3); with only a few players, their cards repeat around the ring.
  const list = cards.slice(0, MAX_IN_GALLERY);
  const n = list.length;
  const plate = 40;
  const radius = Math.max(200, size.w * 0.6);
  const layout = (rows: number) => {
    const cardW = Math.max(70, Math.min(((size.h * 0.8) / rows - plate - 18) / 1.5, 200));
    const most = Math.max(8, Math.floor((2 * Math.PI * radius) / (cardW * 1.16)));
    return { rows, cardW, most };
  };
  let lay = layout(1);
  for (const r of [1, 2, 3, 4]) {
    lay = layout(r);
    if (lay.rows * lay.most >= n) break;
  }
  const { rows, cardW, most } = lay;
  // Spread the players evenly around the rings (no repeats); only a handful of players, or
  // the careers showcase, repeat to fill the ring.
  const perRow = Math.max(Math.min(most, 16), Math.min(most, Math.ceil(n / rows)));
  const rowH = cardW * 1.5 + plate + 18;
  const cardAt = (i: number) => (n ? list[i % n] : undefined);

  // Turn the rings; darken each card by how far it faces away.
  const ringRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const base = (((now - t0) / 1000) * 360) / RING_SECONDS;
      for (let r = 0; r < rows; r++) {
        const rot = -(base + (r % 2 ? 180 / perRow : 0)) * (r % 2 ? -1 : 1);
        const ring = ringRefs.current[r];
        if (ring) ring.style.transform = `translateZ(${-radius}px) rotateY(${rot}deg)`;
        for (let k = 0; k < perRow; k++) {
          const shade = shadeRefs.current[r * perRow + k];
          if (!shade) continue;
          const a = (((k * 360) / perRow + rot) * Math.PI) / 180;
          const facing = Math.cos(a); // 1 = facing us, 0 = side-on
          shade.style.opacity = String(Math.min(0.85, Math.max(0, 0.85 - facing * 0.95)));
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rows, perRow, radius]);

  return (
    <div ref={stage} className="wall-stage">
      <div className="wall-floor" />
      <div className="wall-rings" style={{ height: rows * rowH, transform: shift ? 'translateX(17%) scale(.86)' : 'none' }}>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="wall-ringslot" style={{ height: rowH }}>
            <div
              className="wall-ring"
              ref={(el) => {
                ringRefs.current[r] = el;
              }}
            >
              {Array.from({ length: perRow }, (_, k) => {
                const card = cardAt(r * perRow + k);
                return (
                  <div
                    key={k}
                    className="wall-slot"
                    style={{ width: cardW, marginLeft: -cardW / 2, transform: `rotateY(${(k * 360) / perRow}deg) translateZ(${radius}px)` }}
                  >
                    {card ? <Mini key={card.word} card={card} width={cardW} showcase={showcase} /> : <div className="wall-empty" style={{ width: cardW, height: cardW * 1.5 }} />}
                    <div
                      className="wall-shade"
                      ref={(el) => {
                        shadeRefs.current[r * perRow + k] = el;
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="wall-fog" />
    </div>
  );
};

// ------------------------------------------------------------------ spotlight

const Spotlight: React.FC<{ card: WallCard | null; isNew: boolean; height: number }> = ({ card, isNew, height }) => {
  const width = Math.round(height / CARD_RATIO);
  if (!card)
    return (
      <div className="wall-spot">
        <div className="wall-spot__beam" />
        <div className="wall-ghost" style={{ width, height }}>
          <span>Your card here</span>
        </div>
        <div className="wall-spot__name">
          <p className="wall-spot__nick">Be the first!</p>
          <p className="wall-spot__role">Play, scan your card, add a nickname</p>
        </div>
      </div>
    );
  const role = roleById(card.roleId);
  const track = TRACKS[role.track];
  const ed = EDITION_STYLE[card.edition];
  return (
    <div className="wall-spot" style={{ ['--track' as string]: track.colour, ['--ed' as string]: ed.colour }}>
      <div className="wall-spot__beam" />
      <div key={card.word} className="wall-spot__card">
        {isNew && <div className="wall-burst" />}
        <HoloCard card={toCardData(card)} width={width} idle tapToFlip={false} />
      </div>
      <div key={`n-${card.word}`} className="wall-spot__name">
        {isNew && <p className="wall-spot__new">Just joined!</p>}
        <p className="wall-spot__nick">{card.nickname}</p>
        <p className="wall-spot__role">
          future <b style={{ color: track.colour }}>{role.name}</b>
        </p>
        <p className="wall-spot__dip">{track.diploma}</p>
        <p className="wall-spot__code">{displayWordCode(card.word)}</p>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ Pathway of Light scene

/**
 * One start, five paths, 25 careers: the Common ICT Programme in the centre, beams of light
 * out to the five diplomas, and from each diploma to its careers.
 *
 * Looks (being tried out; pick one in the web address, nothing else changes):
 *  - ?map=names (default): careers players drew glow, with the latest nickname and "+N".
 *  - ?map=light ("Light up the map"): no names on the map. Careers glow brighter the more players
 *    drew them today (×N), each diploma shows how many chose it, the busiest path is marked
 *    "Today's favourite", and careers nobody has drawn yet wait with a "?" ("Be the first").
 *    When a player gets a card, a light runs CIP → diploma → career and their nickname shows
 *    there for a few seconds.
 *  Extras: ?mapqr=right|top (a "Scan to play" QR), ?maptip=bubble|caption (a one-line "what you
 *  learn" for one diploma at a time). ?pulse=1 plays the light run for the newest card on load.
 *  The diploma boxes keep their size: every extra sits outside them.
 */
const MAP_Q = new URLSearchParams(window.location.search);
const MAP_LOOK: 'names' | 'light' = MAP_Q.get('map') === 'light' ? 'light' : 'names';
const MAP_QR = MAP_Q.get('mapqr') === 'right' || MAP_Q.get('mapqr') === 'top' ? MAP_Q.get('mapqr') : null;
const MAP_TIP = MAP_Q.get('maptip') === 'bubble' || MAP_Q.get('maptip') === 'caption' ? MAP_Q.get('maptip') : null;
const MAP_FORCE_PULSE = MAP_Q.get('pulse') === '1';
const PULSE_MS = 6000;
const cardTime = (c: WallCard) => c.claimedAt ?? c.createdAt ?? 0;

/** Every few seconds, the next item (for rotating lines). */
function useTick(ms: number, on: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setN((x) => x + 1), ms);
    return () => window.clearInterval(id);
  }, [ms, on]);
  return n;
}

const Constellation: React.FC<{ cards: WallCard[]; active: boolean }> = ({ cards, active }) => {
  const tracks = Object.values(TRACKS);
  const light = MAP_LOOK === 'light';
  const players = useMemo(() => {
    const m = new Map<number, { n: number; latest: string }>();
    for (const c of cards) {
      const e = m.get(c.roleId);
      if (e) e.n++;
      else m.set(c.roleId, { n: 1, latest: c.nickname ?? '' });
    }
    return m;
  }, [cards]);
  const maxN = Math.max(1, ...[...players.values()].map((p) => p.n));
  const perTrack = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cards) {
      const t = roleById(c.roleId)?.track;
      if (t) m.set(t, (m.get(t) ?? 0) + 1);
    }
    return m;
  }, [cards]);
  const favourite = [...perTrack.entries()].sort((a, b) => b[1] - a[1])[0];
  const undrawn = ROLES.filter((r) => !players.has(r.id));

  // A player just got a card: a light runs to their career and their nickname shows there.
  const [pulse, setPulse] = useState<{ roleId: number; name: string; key: number } | null>(null);
  const lastSeen = useRef<number | null>(null);
  useEffect(() => {
    if (!light || !cards.length) return;
    const newest = cards.reduce((a, b) => (cardTime(b) > cardTime(a) ? b : a));
    const t = cardTime(newest);
    const first = lastSeen.current === null;
    if (first && !MAP_FORCE_PULSE) {
      lastSeen.current = t;
      return;
    }
    if (!first && t <= (lastSeen.current ?? 0)) return;
    lastSeen.current = t;
    setPulse({ roleId: newest.roleId, name: newest.nickname || 'A new player', key: Date.now() });
  }, [cards, light]);
  useEffect(() => {
    if (!pulse) return;
    const id = window.setTimeout(() => setPulse(null), PULSE_MS);
    return () => window.clearTimeout(id);
  }, [pulse]);

  const tick = useTick(7000, active && (light || !!MAP_TIP));
  const tipTrack = tracks[tick % tracks.length];
  const firstToFind = undrawn.length ? undrawn[tick % undrawn.length] : null;

  // Positions in % of the scene (an ellipse, wider than tall).
  const cx = 50;
  const cy = 50;
  const pos = (deg: number, rx: number, ry: number) => {
    const a = (deg * Math.PI) / 180;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  };
  const dipAngle = (i: number) => -90 + i * (360 / tracks.length);
  const nodes = tracks.map((t, i) => {
    const d = pos(dipAngle(i), 21, 25);
    const careers = ROLES.filter((r) => r.track === (t.id as TrackId));
    const spread = 12.5;
    return {
      t,
      i,
      d,
      careers: careers.map((r, k) => ({ r, p: pos(dipAngle(i) + (k - (careers.length - 1) / 2) * spread, 41, 40) })),
    };
  });
  const pulseNode = pulse ? nodes.find((n) => n.careers.some((c) => c.r.id === pulse.roleId)) : undefined;
  const pulseJob = pulseNode?.careers.find((c) => c.r.id === pulse?.roleId);

  return (
    <div className={`wall-path ${active ? 'is-on' : ''} ${light ? 'wall-path--light' : ''}`}>
      <svg className="wall-path__beams" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {nodes.map(({ t, d, careers }, i) => (
          <g key={t.id}>
            <line x1={cx} y1={cy} x2={d.x} y2={d.y} stroke={t.colour} className="wall-path__beam wall-path__beam--main" style={{ animationDelay: `${i * 0.25}s` }} />
            <line x1={cx} y1={cy} x2={d.x} y2={d.y} stroke="#fff" pathLength={100} className="wall-path__spark" style={{ animationDelay: `${i * 0.6}s` }} />
            {careers.map(({ r, p }, k) => (
              <g key={r.id}>
                <line
                  x1={d.x}
                  y1={d.y}
                  x2={p.x}
                  y2={p.y}
                  stroke={t.colour}
                  className="wall-path__beam"
                  style={{ animationDelay: `${0.8 + i * 0.25 + k * 0.08}s`, ...(light && !players.has(r.id) ? { strokeOpacity: 0.18 } : {}) }}
                />
                <line x1={d.x} y1={d.y} x2={p.x} y2={p.y} stroke="#fff" pathLength={100} className="wall-path__spark wall-path__spark--small" style={{ animationDelay: `${1.6 + i * 0.6 + k * 0.35}s` }} />
              </g>
            ))}
          </g>
        ))}
        {pulse && pulseNode && pulseJob && (
          <g key={pulse.key} className="wall-path__run" style={{ color: pulseNode.t.colour }}>
            <polyline points={`${cx},${cy} ${pulseNode.d.x},${pulseNode.d.y} ${pulseJob.p.x},${pulseJob.p.y}`} pathLength={100} fill="none" stroke="#fff" className="wall-path__run-line" />
          </g>
        )}
      </svg>

      <div className="wall-path__cip" style={{ left: `${cx}%`, top: `${cy}%` }}>
        <span className="wall-path__start">Start here</span>
        <b>{CIP.short}</b>
        <span>{CIP.name}</span>
      </div>

      {nodes.map(({ t, d, careers }, i) => {
        const chose = perTrack.get(t.id) ?? 0;
        const isFav = light && favourite && favourite[0] === t.id && favourite[1] > 0;
        return (
          <React.Fragment key={t.id}>
            <div
              className={`wall-path__dip ${MAP_TIP === 'bubble' && tipTrack.id === t.id ? 'is-spot' : ''}`}
              style={{ left: `${d.x}%`, top: `${d.y}%`, ['--c' as string]: t.colour, animationDelay: `${0.4 + i * 0.25}s` }}
            >
              <span>Diploma in</span>
              <b>{t.name}</b>
              {/* Outside the box (absolutely placed), so the box keeps its size. */}
              {isFav && <i className="wall-path__fav">★ Today's favourite</i>}
              {light && (
                <i className="wall-path__dipcount">
                  {chose ? (
                    <>
                      <b>{chose}</b> chose this path today
                    </>
                  ) : (
                    'No one yet today'
                  )}
                </i>
              )}
            </div>
            {careers.map(({ r, p }, k) => {
              const pl = players.get(r.id);
              const glow = pl ? 0.35 + 0.65 * (pl.n / maxN) : 0;
              const isPulse = pulse?.roleId === r.id;
              return (
                <div
                  key={r.id}
                  className={`wall-path__job ${pl ? 'has-players' : ''} ${light && !pl ? 'is-undrawn' : ''} ${isPulse ? 'is-pulse' : ''}`}
                  style={{
                    left: `${p.x}%`,
                    top: `${p.y}%`,
                    ['--c' as string]: t.colour,
                    ['--g' as string]: String(glow),
                    animationDelay: `${1 + i * 0.25 + k * 0.08}s`,
                  }}
                >
                  <b>{r.name}</b>
                  {!light && pl && (
                    <span>
                      {pl.latest}
                      {pl.n > 1 ? ` +${pl.n - 1}` : ''}
                    </span>
                  )}
                  {light && pl && <em className="wall-path__n">×{pl.n}</em>}
                  {light && !pl && <em className="wall-path__q">?</em>}
                  {isPulse && (
                    <i key={pulse!.key} className="wall-path__hello">
                      <b>{pulse!.name}</b> just became {/^[AEIOU]/i.test(r.name) ? 'an' : 'a'} {r.name}!
                    </i>
                  )}
                </div>
              );
            })}
          </React.Fragment>
        );
      })}

      {MAP_TIP === 'bubble' && (
        <div key={`s${tick}`} className="wall-path__tip" style={{ ['--c' as string]: tipTrack.colour }}>
          <span>Spotlight · Diploma in</span>
          <b>{tipTrack.name}</b>
          <p>{DIPLOMA_INFO[tipTrack.id as TrackId].learn}</p>
        </div>
      )}

      {MAP_QR && (
        <div className={`wall-path__qr wall-path__qr--${MAP_QR}`}>
          <QrCode text={loadSettings().cardSiteUrl || 'https://stantcl.github.io/level-upit-career'} size={MAP_QR === 'top' ? 118 : 150} />
          <div>
            <b>Scan to play</b>
            <span>Missions, your cards and today's board, on your phone</span>
          </div>
        </div>
      )}

      <div className="wall-path__caption">
        <b>One start. Five paths. {ROLES.length} careers.</b>
        {MAP_TIP === 'caption' ? (
          <span key={`t${tick}`} className="wall-path__line">
            <em style={{ color: tipTrack.colour }}>{tipTrack.name}:</em> {DIPLOMA_INFO[tipTrack.id as TrackId].learn}
          </span>
        ) : light ? (
          <span key={`f${tick}`} className="wall-path__line">
            {firstToFind ? (
              <>
                Not found yet today: <em style={{ color: TRACKS[firstToFind.track].colour }}>{firstToFind.name}</em> · be the first!
              </>
            ) : (
              <>All {ROLES.length} careers discovered today!</>
            )}
          </span>
        ) : (
          <span>Every School of Infocomm journey begins with the {CIP.name}.</span>
        )}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ page

function useViewport() {
  const [v, setV] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setV({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return v;
}

const Wall: React.FC = () => {
  // Press ` (or ~) on the TV to move, resize and layer its parts; again (or Done) to finish.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Backquote' || e.key === '`' || e.key === '~') arrange.set(!arrange.on);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const kind = storeKind();
  const [cards, setCards] = useState<WallCard[] | null>(null);
  const [error, setError] = useState('');
  const [counts, setCounts] = useState<{ players: number; legendaries: number } | null>(null);
  // Cards unlocked on phones (career quiz, card packs, rarity upgrades): today and in all.
  const [phone, setPhone] = useState<{ today: number; all: number } | null>(null);
  // Players on earlier days (all cards minus today's), so "Players so far" = earlier + today
  // and stays up to date with today's count without counting every card again.
  const [earlier, setEarlier] = useState<number | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const [spot, setSpot] = useState<{ word: string; isNew: boolean; until: number } | null>(null);
  // Players who joined at the same time (several game stations) wait their turn in the spotlight.
  const [queue, setQueue] = useState<string[]>([]);
  const vp = useViewport();

  // Demo (?demo=30): made-up cards on this screen only; a new demo player joins every 25 s.
  useEffect(() => {
    if (DEMO_COUNT === null) return;
    let n = DEMO_COUNT;
    const list = demoCards(n);
    const show = (l: WallCard[]) => {
      setCards(l);
      setCounts({ players: l.length, legendaries: l.filter((c) => c.edition === 'legendary').length });
      setEarlier(87);
      setPhone({ today: 23, all: 61 });
    };
    show(list);
    seen.current = new Set(list.map((c) => c.word));
    const id = window.setInterval(() => {
      const c = demoCard(n++);
      c.claimedAt = c.createdAt = Date.now();
      list.unshift(c);
      seen.current?.add(c.word);
      show([...list]);
      setQueue((q) => [...q, c.word]);
    }, 25_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (kind === 'none' || DEMO_COUNT !== null) return;
    let stop: (() => void) | undefined;
    let alive = true;
    loadStore().then((store) => {
      if (!alive) return;
      if (!store) {
        setError('Could not load the database.');
        return;
      }
      let countTimer = 0;
      stop = store.watchWall(
        (list) => {
          setError('');
          window.clearTimeout(countTimer);
          countTimer = window.setTimeout(() => count(), 1500);
          const shown = list.filter((c) => !c.hidden && c.showOnWall && c.nickname);
          // A card that arrives while the wall is open takes the spotlight.
          if (seen.current) {
            const arrived = shown.filter((c) => !seen.current!.has(c.word)).reverse(); // oldest first
            if (arrived.length) setQueue((q) => [...q, ...arrived.map((c) => c.word).filter((w) => !q.includes(w))]);
          }
          seen.current = new Set(shown.map((c) => c.word));
          setCards(shown);
        },
        (e) => setError(errorText(e)),
      );
      let countedDay = today();
      function count() {
        // A new day (wall left open past midnight): recount the earlier days too.
        if (today() !== countedDay) return countAll();
        store!.countUnlocks(today()).then(setPhone).catch(() => {});
        return store!
          .countDay(today())
          .then(setCounts)
          .catch(() => {});
      }
      function countAll() {
        countedDay = today();
        store!.countUnlocks(today()).then(setPhone).catch(() => {});
        return Promise.all([store!.countAll(), store!.countDay(today())])
          .then(([all, day]) => {
            setEarlier(Math.max(0, all - day.players));
            setCounts(day);
          })
          .catch(() => {});
      }
      countAll();
      const id = window.setInterval(count, 60_000);
      const allId = window.setInterval(countAll, 30 * 60_000);
      const prev = stop;
      stop = () => {
        prev?.();
        window.clearInterval(id);
        window.clearInterval(allId);
      };
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, [kind]);

  // The next player in the queue takes the spotlight; a shorter turn when others are waiting.
  useEffect(() => {
    if (spot || !queue.length) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    setSpot({ word: next, isNew: true, until: Date.now() + (rest.length ? NEW_MS * 0.7 : NEW_MS) });
  }, [spot, queue]);

  // The spotlight panel slides away once a player's turn is over (or hands over to the next).
  useEffect(() => {
    if (!spot) return;
    const id = window.setTimeout(() => setSpot(null), Math.max(0, spot.until - Date.now()));
    return () => window.clearTimeout(id);
  }, [spot]);

  // Keep showing the last card while the panel slides out.
  const lastSpot = useRef<WallCard | null>(null);
  const live = spot ? cards?.find((c) => c.word === spot.word) ?? null : null;
  if (live) lastSpot.current = live;
  const featuring = !!live;

  // Before anyone joins: the careers to discover, in every edition.
  const showcase = useMemo<WallCard[]>(
    () =>
      ROLES.map((r, i) => ({
        word: `career-${r.id}`,
        data: '',
        roleId: r.id,
        edition: EDITIONS[i % EDITIONS.length],
        accuracy: 0,
        correct: 0,
        questions: 0,
        serial: 0,
        day: '',
        createdAt: null,
        hidden: false,
        nickname: r.name,
        showOnWall: true,
      })),
    [],
  );

  // Scenes come round in turn between spells of the card wall, when nobody is joining: the
  // Pathway of Light, then the Endless shift leaderboard (when it has scores), and so on.
  const board = useBoard();
  const boardRef = useRef(board);
  boardRef.current = board;
  const [scene, setScene] = useState<'cards' | 'path' | 'board'>(SCENE_ONLY ?? 'cards');
  useEffect(() => {
    if (SCENE_ONLY) return;
    let t: number;
    let n = 0;
    const next = () => {
      n++;
      const extra: ('path' | 'board')[] = boardRef.current?.length ? ['path', 'board'] : ['path'];
      const pick = extra[(n - 1) % extra.length];
      setScene(pick);
      t = window.setTimeout(() => {
        setScene('cards');
        t = window.setTimeout(next, PATH_EVERY_MS);
      }, pick === 'board' ? BOARD_SHOW_MS : PATH_SHOW_MS);
    };
    t = window.setTimeout(next, PATH_EVERY_MS);
    return () => window.clearTimeout(t);
  }, []);
  const showPath = scene === 'path' && !featuring;
  const showBoard = scene === 'board' && !featuring && !!board?.length;

  const narrow = vp.w < 820;
  const spotH = narrow ? Math.min(vp.h * 0.5, 420) : Math.min(vp.h * 0.6, (vp.w * 0.3) * CARD_RATIO);

  if (kind === 'none' && DEMO_COUNT === null)
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-center px-6">
        <h1 className="text-3xl font-black italic uppercase">
          {WALL_TITLE} {WALL_TAG}
        </h1>
        <p className="text-slate-400 max-w-lg">
          The wall needs the free card database. Fill in content/firebase.json and build the card website again (README, "Card database and wall").
        </p>
      </div>
    );

  return (
    <div className={`wall-root ${LIGHT ? 'wall-root--light' : ''}`}>
      <div className="wall-sky" />
      {/* The start screen's animation behind the cards (?bg=side / ?bg=off) */}
      {BG && <AnimeBackground placement={BG === 'centre' ? 'centre' : 'right'} strength={BG === 'centre' ? 0.55 : 0.8} quiet={showPath} />}
      <header className="wall-head">
        <Arrangeable id="wall.title" label="Title" origin="top left" className="min-w-0">
          <p className="wall-brand">./level_upIT · School of Infocomm</p>
          <h1 className="wall-title">
            {WALL_TITLE} <span className="wall-tag">{WALL_TAG}</span>
          </h1>
          <p className="wall-sub">{cards?.length ? WALL_SUBTITLE : WALL_SUBTITLE_EMPTY}</p>
        </Arrangeable>
        <Arrangeable id="wall.stats" label="Counters" origin="top right" className="wall-stats">
          {(
            [
              ['Players today', counts?.players],
              ['Players so far', counts && earlier !== null ? earlier + counts.players : undefined],
              ['Legendary today', counts?.legendaries],
              ['Unlocked on phones today', phone?.today],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="wall-stat">
              <b data-stat={label}>{n ?? '–'}</b>
              <span>{label}</span>
              {label === 'Unlocked on phones today' && phone && <i className="wall-stat__sub">{phone.all} in all</i>}
            </div>
          ))}
        </Arrangeable>
      </header>

      <Arrangeable id="wall.cards" label="Cards" className={`wall-main ${narrow ? 'wall-main--narrow' : ''}`}>
        {cards === null ? (
          <div className="wall-stage wall-stage--empty">
            <div className="wall-floor" />
            <p>{error ? `Can't reach the wall: ${error}` : 'Loading…'}</p>
          </div>
        ) : (
          <div className="wall-scenes">
            <div className={`wall-scene ${(showPath || showBoard) && !narrow ? '' : 'is-on'}`}>
              <Gallery cards={cards.length ? cards : showcase} showcase={!cards.length} shift={featuring && !narrow} />
            </div>
            {!narrow && (
              <div className={`wall-scene ${showPath ? 'is-on' : ''}`}>
                <Constellation key={showPath ? 'on' : 'off'} cards={cards} active={showPath} />
              </div>
            )}
            {!narrow && board && board.length > 0 && (
              <div className={`wall-scene ${showBoard ? 'is-on' : ''}`}>
                <WallBoard key={showBoard ? 'on' : 'off'} list={board} />
              </div>
            )}
          </div>
        )}
        <div className={`wall-spotpanel ${featuring ? 'is-in' : ''}`} aria-hidden={!featuring}>
          {lastSpot.current && <Spotlight card={lastSpot.current} isNew height={spotH} />}
          {featuring && queue.length > 0 && (
            <p className="wall-next">
              Next up: {queue
                .slice(0, 3)
                .map((w) => cards?.find((c) => c.word === w)?.nickname)
                .filter(Boolean)
                .join(', ')}
              {queue.length > 3 ? ` +${queue.length - 3}` : ''}
            </p>
          )}
        </div>
      </Arrangeable>

      <Arrangeable id="wall.legend" label="Diploma key" origin="bottom center" className="wall-legend">
        {Object.values(TRACKS).map((t) => (
          <span key={t.id}>
            <i style={{ background: t.colour, boxShadow: `0 0 10px ${t.colour}` }} />
            {t.name}
          </span>
        ))}
      </Arrangeable>
      {error && cards !== null && <p className="wall-error">Reconnecting… ({error})</p>}
      <WallMusic light={LIGHT} />
      <WallOffline light={LIGHT} />
      <ArrangeBar screen="TV screen (press ` to finish)" prefix="wall." />
    </div>
  );
};

const css = `
.wall-root { position: relative; height: 100%; display: flex; flex-direction: column; overflow: hidden; color: #fff; }
.wall-sky { position: absolute; inset: 0; pointer-events: none; background: #020617; }
.wall-sky::after { content: ''; position: absolute; inset: 0; opacity: .04; background-image: radial-gradient(circle, white 1px, transparent 1px); background-size: 30px 30px; }
.wall-head { position: relative; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 32px; padding: 22px 32px 0; }
.wall-brand { font-size: 12px; font-weight: 700; letter-spacing: .3em; text-transform: uppercase; color: #94a3b8; }
.wall-title { font-size: clamp(40px, 5.2vw, 76px); font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -0.05em; line-height: .95; padding: 0 .15em .06em 0;
  background: linear-gradient(90deg, #dc2626, #f97316, #f59e0b); -webkit-background-clip: text; background-clip: text; color: transparent; }
.wall-sub { font-size: 15px; font-weight: 600; color: #94a3b8; }
.wall-stats { display: flex; gap: 10px; }
.wall-stat { min-width: 108px; padding: 8px 14px; border-radius: 16px; text-align: center; background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.1); backdrop-filter: blur(6px); }
.wall-stat b { display: block; font-size: 30px; font-weight: 900; font-variant-numeric: tabular-nums; }
.wall-stat span { font-size: 10px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; color: #94a3b8; }
.wall-stat__sub { display: block; margin-top: 2px; font-style: normal; font-size: 11px; font-weight: 700; color: #94a3b8; letter-spacing: .04em; }

.wall-main { position: relative; flex: 1 1 auto; min-height: 0; display: flex; }
.wall-main > .wall-stage { flex: 1 1 auto; }
.wall-scenes { position: relative; flex: 1 1 auto; min-width: 0; }
.wall-scene { position: absolute; inset: 0; display: flex; opacity: 0; visibility: hidden; transition: opacity 1.2s ease, visibility 0s 1.2s; }
.wall-scene.is-on { opacity: 1; visibility: visible; transition: opacity 1.2s ease; }
.wall-scene > .wall-stage { flex: 1 1 auto; }

/* Pathway of Light */
.wall-path { position: absolute; inset: 0 2% 4%; }
.wall-path__beams { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.wall-path__beam { stroke-width: 2; vector-effect: non-scaling-stroke; stroke-opacity: .55; stroke-dasharray: 2000; stroke-dashoffset: 2000; filter: drop-shadow(0 0 4px currentColor); }
.wall-path__beam--main { stroke-width: 4; stroke-opacity: .8; }
.is-on .wall-path__beam { animation: beam-draw 1.4s ease-out forwards; }
@keyframes beam-draw { to { stroke-dashoffset: 0; } }
.wall-path__spark { stroke-width: 4; vector-effect: non-scaling-stroke; stroke-linecap: round; stroke-dasharray: 6 94; stroke-dashoffset: 6; opacity: 0; }
.wall-path__spark--small { stroke-width: 3; }
.is-on .wall-path__spark { animation: spark-run 2.6s ease-in-out infinite; }
@keyframes spark-run { 0% { stroke-dashoffset: 6; opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { stroke-dashoffset: -94; opacity: 0; } }
.wall-path__cip, .wall-path__dip, .wall-path__job { position: absolute; transform: translate(-50%, -50%); text-align: center; }
.wall-path__cip { width: 190px; height: 190px; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  background: radial-gradient(circle, #f97316 0%, #c2410c 55%, #7c2d12 100%); box-shadow: 0 0 40px 10px rgba(249,115,22,.55), 0 0 120px 30px rgba(249,115,22,.25);
  animation: cip-pulse 3s ease-in-out infinite; }
@keyframes cip-pulse { 50% { box-shadow: 0 0 60px 16px rgba(249,115,22,.7), 0 0 160px 50px rgba(249,115,22,.3); } }
.wall-path__cip b { font-size: 54px; font-weight: 900; font-style: italic; letter-spacing: -0.04em; line-height: 1; color: #fff; }
.wall-path__cip span { font-size: 12px; font-weight: 800; line-height: 1.2; color: #ffedd5; max-width: 140px; }
.wall-path__start { font-size: 10px !important; letter-spacing: .25em; text-transform: uppercase; color: #fff7ed !important; opacity: .85; }
.wall-path__dip { min-width: 150px; max-width: 210px; padding: 10px 14px; border-radius: 16px; background: rgba(2,6,23,.85);
  border: 2px solid var(--c); box-shadow: 0 0 24px color-mix(in srgb, var(--c) 55%, transparent); opacity: 0; }
.is-on .wall-path__dip, .is-on .wall-path__job { animation: node-in .6s ease-out forwards; }
@keyframes node-in { from { opacity: 0; transform: translate(-50%, -50%) scale(.6); } to { opacity: 1; transform: translate(-50%, -50%); } }
.wall-path__dip span { display: block; font-size: 10px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; color: #94a3b8; }
.wall-path__dip b { display: block; font-size: 16px; font-weight: 900; line-height: 1.15; color: #fff; }
.wall-path__job { max-width: 150px; padding: 5px 10px; border-radius: 99px; background: rgba(2,6,23,.8); border: 1px solid color-mix(in srgb, var(--c) 55%, transparent); opacity: 0; }
.wall-path__job b { display: block; font-size: 12px; font-weight: 800; line-height: 1.15; color: #e2e8f0; }
.wall-path__job span { display: block; margin-top: 2px; font-size: 11px; font-weight: 900; color: var(--c); filter: brightness(1.3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wall-path__job.has-players { background: color-mix(in srgb, var(--c) 22%, #020617); border-color: var(--c); box-shadow: 0 0 16px color-mix(in srgb, var(--c) 60%, transparent); }
.wall-path__job.has-players b { color: #fff; }
.wall-path__job { --g: 0; }
/* Light up the map */
.wall-path--light .wall-path__job.has-players { background: color-mix(in srgb, var(--c) calc(12% + 30% * var(--g)), #020617);
  box-shadow: 0 0 calc(8px + 26px * var(--g)) color-mix(in srgb, var(--c) calc(30% + 60% * var(--g)), transparent); }
.wall-path--light .wall-path__job.is-undrawn { opacity: 1; border-style: dashed; border-color: color-mix(in srgb, var(--c) 35%, transparent); }
.wall-path--light .wall-path__job.is-undrawn b { color: #64748b; }
.is-on.wall-path--light .wall-path__job.is-undrawn { animation: node-in-dim .6s ease-out forwards; }
@keyframes node-in-dim { from { opacity: 0; transform: translate(-50%, -50%) scale(.6); } to { opacity: .75; transform: translate(-50%, -50%); } }
.wall-path__n, .wall-path__q { position: absolute; top: -9px; right: -10px; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 99px;
  font-style: normal; font-size: 12px; font-weight: 900; line-height: 22px; text-align: center; }
.wall-path__n { background: var(--c); color: #020617; box-shadow: 0 0 10px var(--c); }
.wall-path__q { background: #0f172a; color: #94a3b8; border: 1px dashed #475569; }
.wall-path__dipcount, .wall-path__fav { position: absolute; left: 50%; transform: translateX(-50%); white-space: nowrap; font-style: normal; pointer-events: none; }
.wall-path__dipcount { top: calc(100% + 6px); padding: 3px 10px; border-radius: 99px; background: rgba(2,6,23,.85); border: 1px solid color-mix(in srgb, var(--c) 50%, transparent);
  font-size: 11px; font-weight: 700; color: #cbd5e1; }
.wall-path__dipcount b { display: inline !important; font-size: 13px !important; color: var(--c) !important; filter: brightness(1.3); }
.wall-path__fav { bottom: calc(100% + 6px); padding: 3px 10px; border-radius: 99px; background: linear-gradient(90deg, #f59e0b, #fde047); color: #1a1200;
  font-size: 11px; font-weight: 900; letter-spacing: .04em; text-transform: uppercase; box-shadow: 0 0 18px rgba(253,224,71,.6); }
/* The light run to a new player's career */
.wall-path__run-line { stroke-width: 6; vector-effect: non-scaling-stroke; stroke-linecap: round; stroke-dasharray: 14 86; stroke-dashoffset: 14;
  filter: drop-shadow(0 0 6px currentColor) drop-shadow(0 0 14px currentColor); animation: run-go 1.6s ease-in forwards; }
@keyframes run-go { to { stroke-dashoffset: -86; } }
.wall-path__job.is-pulse { z-index: 3; animation: job-pop 1s 1.4s ease-out both !important; opacity: 1;
  box-shadow: 0 0 0 3px #fff, 0 0 40px 10px var(--c) !important; background: color-mix(in srgb, var(--c) 45%, #020617) !important; }
@keyframes job-pop { 0% { transform: translate(-50%, -50%) scale(1); } 40% { transform: translate(-50%, -50%) scale(1.35); } 100% { transform: translate(-50%, -50%) scale(1.15); } }
.wall-path__hello { position: absolute; left: 50%; bottom: calc(100% + 12px); transform: translateX(-50%); white-space: nowrap; font-style: normal;
  padding: 8px 14px; border-radius: 14px; background: #fff; color: #020617; font-size: 15px; font-weight: 700; box-shadow: 0 10px 30px rgba(0,0,0,.45);
  animation: hello-in .5s 1.5s ease-out both, hello-out .6s 5.2s ease-in forwards; }
.wall-path__hello b { display: inline !important; color: var(--c) !important; filter: brightness(.8); font-size: 15px !important; }
@keyframes hello-in { from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); } }
@keyframes hello-out { to { opacity: 0; } }
/* Extras */
.wall-path__tip { position: absolute; left: 0; top: 2%; width: 300px; padding: 12px 16px; border-radius: 16px; background: rgba(2,6,23,.9);
  border: 2px solid var(--c); box-shadow: 0 0 26px color-mix(in srgb, var(--c) 45%, transparent); animation: tip-in .6s ease-out both; z-index: 2; }
@keyframes tip-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.wall-path__tip span { display: block; font-size: 10px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; color: #94a3b8; }
.wall-path__tip b { display: block; font-size: 18px; font-weight: 900; color: var(--c); filter: brightness(1.25); line-height: 1.15; }
.wall-path__tip p { margin: 6px 0 0; font-size: 14px; font-weight: 600; line-height: 1.4; color: #e2e8f0; }
/* The diploma in the spotlight: a stronger glow only, so the box keeps its size. */
.wall-path__dip.is-spot { box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 45%, transparent), 0 0 46px 8px color-mix(in srgb, var(--c) 70%, transparent); }
.wall-path__qr { position: absolute; display: flex; align-items: center; gap: 14px; padding: 12px; border-radius: 18px; background: rgba(2,6,23,.9);
  border: 2px solid rgba(249,115,22,.6); box-shadow: 0 0 30px rgba(249,115,22,.35); z-index: 2; }
.wall-path__qr b { display: block; font-size: 22px; font-weight: 900; font-style: italic; text-transform: uppercase; color: #fff; line-height: 1.05; }
.wall-path__qr span { display: block; max-width: 170px; margin-top: 4px; font-size: 12px; font-weight: 600; color: #94a3b8; line-height: 1.3; }
.wall-path__qr--right { right: 0; bottom: 7%; }
.wall-path__qr--top { right: 0; top: 0; flex-direction: row-reverse; text-align: right; }
.wall-path__line { animation: tip-in .6s ease-out both; max-width: min(1000px, 56%); }
.wall-path--light .wall-path__job { padding-right: 16px; }
.wall-path__line em { font-style: normal; font-weight: 800; }
.wall-path__caption { position: absolute; left: 0; right: 0; bottom: -2%; display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }
.wall-path__caption b { font-size: 26px; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -0.03em; padding-right: .15em;
  background: linear-gradient(90deg, #dc2626, #f97316, #f59e0b); -webkit-background-clip: text; background-clip: text; color: transparent; }
.wall-path__caption span { font-size: 14px; font-weight: 600; color: #94a3b8; }
.wall-root--light .wall-path__dip, .wall-root--light .wall-path__job { background: rgba(255,255,255,.92); }
.wall-root--light .wall-path__dip b, .wall-root--light .wall-path__job b { color: #0f172a; }
.wall-root--light .wall-path__job.has-players { background: color-mix(in srgb, var(--c) 18%, #fff); }
.wall-spotpanel { position: absolute; left: 0; top: 0; bottom: 0; width: 36%; z-index: 3; pointer-events: none;
  transform: translateX(-105%); opacity: 0; transition: transform .9s cubic-bezier(.2,.8,.2,1), opacity .6s ease;
  background: linear-gradient(90deg, var(--wall-bg, #020617) 0%, var(--wall-bg, #020617) 70%, transparent 100%); }
.wall-spotpanel.is-in { transform: none; opacity: 1; }
.wall-next { position: absolute; left: 0; right: 0; bottom: 2%; text-align: center; font-size: 14px; font-weight: 800; letter-spacing: .08em; color: #94a3b8; }
.wall-rings { transition: transform 1s cubic-bezier(.2,.8,.2,1); }

/* Spotlight */
.wall-spot { position: relative; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 8px 12px; perspective: 1200px; }
.wall-spot__beam { position: absolute; left: 50%; top: -12%; width: 140%; height: 125%; transform: translateX(-50%); pointer-events: none;
  background: conic-gradient(from 180deg at 50% 0%, transparent 160deg, color-mix(in srgb, var(--track, #f97316) 26%, transparent) 172deg, rgba(255,255,255,.10) 180deg, color-mix(in srgb, var(--track, #f97316) 26%, transparent) 188deg, transparent 200deg);
  filter: blur(6px); }
.wall-spot__card { position: relative; animation: spot-in 1.1s cubic-bezier(.16,.9,.25,1.05) both; filter: drop-shadow(0 30px 40px rgba(0,0,0,.7)) drop-shadow(0 0 30px color-mix(in srgb, var(--ed) 45%, transparent)); }
@keyframes spot-in { from { opacity: 0; transform: translate3d(0, 40px, -500px) rotateY(-70deg) scale(.7); } to { opacity: 1; transform: none; } }
.wall-burst { position: absolute; inset: -30%; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, color-mix(in srgb, var(--ed) 70%, white) 0%, color-mix(in srgb, var(--ed) 35%, transparent) 30%, transparent 62%);
  animation: burst 1.6s ease-out both; }
@keyframes burst { 0% { opacity: 0; transform: scale(.3); } 25% { opacity: 1; } 100% { opacity: 0; transform: scale(1.4); } }
.wall-spot__name { position: relative; text-align: center; animation: name-in .8s .35s ease-out both; }
@keyframes name-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
.wall-spot__new { display: inline-block; margin-bottom: 6px; padding: 3px 12px; border-radius: 99px; font-size: 12px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; color: #fff; background: #dc2626; box-shadow: 0 0 20px rgba(220,38,38,.55); }
.wall-spot__nick { font-size: clamp(26px, 2.6vw, 40px); font-weight: 900; line-height: 1.05; }
.wall-spot__role { font-size: 17px; font-weight: 600; color: #cbd5e1; }
.wall-spot__code { margin-top: 4px; font-size: 10px; font-weight: 700; letter-spacing: .12em; color: #475569; }
.wall-spot__dip { margin-top: 2px; font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #64748b; }
.wall-ghost { display: flex; align-items: center; justify-content: center; border-radius: 16px; border: 2px dashed rgba(255,255,255,.25); background: rgba(255,255,255,.03); color: #64748b; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; font-size: 13px; }

/* Gallery */
.wall-stage { position: relative; height: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; perspective: 2600px; perspective-origin: 50% 30%; overflow: hidden; }
.wall-stage--empty { color: #475569; font-weight: 700; }
.wall-stage--empty p { position: relative; }
.wall-floor { position: absolute; left: 5%; right: 5%; bottom: 2%; height: 30%; pointer-events: none;
  background: radial-gradient(50% 50% at 50% 50%, rgba(249,115,22,.14), rgba(220,38,38,.06) 55%, transparent 75%);
  transform: perspective(600px) rotateX(70deg); filter: blur(4px); }
.wall-rings { position: relative; width: 100%; transform-origin: 50% 50%; display: flex; flex-direction: column; transform-style: preserve-3d; }
.wall-ringslot { position: relative; transform-style: preserve-3d; }
.wall-ring { position: absolute; left: 50%; top: 0; width: 0; height: 100%; transform-style: preserve-3d; will-change: transform; }
.wall-slot { position: absolute; top: 0; transform-style: preserve-3d; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.wall-shade { position: absolute; inset: -2px; background: var(--wall-bg, #020617); pointer-events: none; border-radius: 12px; }
.wall-empty { border-radius: 10px; border: 1px dashed rgba(255,255,255,.08); }
.wall-fog { position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(90deg, var(--wall-bg, #020617) 0%, transparent 16%, transparent 84%, var(--wall-bg, #020617) 100%); }

.wall-mini { display: flex; flex-direction: column; align-items: stretch; }
.wall-mini__card { padding: 3px; border-radius: 9px; box-shadow: 0 10px 22px rgba(0,0,0,.6); }
.wall-mini__card--legend { box-shadow: 0 0 22px 4px color-mix(in srgb, var(--ed) 65%, transparent), 0 10px 22px rgba(0,0,0,.6); animation: legend 2.4s ease-in-out infinite; }
@keyframes legend { 50% { box-shadow: 0 0 34px 9px color-mix(in srgb, var(--ed) 85%, transparent), 0 10px 22px rgba(0,0,0,.6); } }
.wall-mini__pic { position: relative; aspect-ratio: 2 / 3; border-radius: 6px; overflow: hidden; }
.wall-mini__pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.wall-mini__ph { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 8%; text-align: center; font-weight: 900; font-size: 12px; line-height: 1.1; text-transform: uppercase; }
.wall-mini__sheen { position: absolute; inset: 0; background: linear-gradient(115deg, transparent 35%, rgba(255,255,255,.18) 48%, transparent 60%); mix-blend-mode: screen; }
.wall-mini__plate { margin-top: 6px; padding: 4px 6px; border-radius: 6px; border-top: 2px solid; background: rgba(15,23,42,.92); text-align: center; overflow: hidden; }
.wall-mini__plate b { display: block; font-size: 13px; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wall-mini__plate span { display: block; font-size: 9px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: .02em; }

.wall-legend { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 22px; padding: 6px 24px 16px; font-size: 13px; font-weight: 700; color: #cbd5e1; }
.wall-legend span { display: inline-flex; align-items: center; gap: 8px; }
.wall-legend i { width: 10px; height: 10px; border-radius: 50%; }
.wall-error { position: absolute; bottom: 10px; right: 20px; font-size: 12px; font-weight: 700; color: #fbbf24; }
.wall-root--light { --wall-bg: #f8fafc; color: #0f172a; }
.wall-root--light .wall-sky { background: #f8fafc; }
.wall-root--light .wall-sky::after { opacity: .10; background-image: radial-gradient(circle, #64748b 1px, transparent 1px); }
.wall-root--light .wall-brand, .wall-root--light .wall-sub, .wall-root--light .wall-stat span { color: #64748b; }
.wall-root--light .wall-title { background: linear-gradient(90deg, #dc2626, #ea580c, #f97316); -webkit-background-clip: text; background-clip: text; }
.wall-root--light .wall-stat { background: #fff; border-color: #e2e8f0; box-shadow: 0 4px 14px rgba(15,23,42,.06); }
.wall-root--light .wall-spot__role { color: #334155; }
.wall-root--light .wall-spot__dip { color: #94a3b8; }
.wall-root--light .wall-spot__beam { opacity: .35; }
.wall-root--light .wall-spot__card { filter: drop-shadow(0 30px 34px rgba(15,23,42,.35)); }
.wall-root--light .wall-mini__card { box-shadow: 0 12px 20px rgba(15,23,42,.28); }
.wall-root--light .wall-mini__plate { background: #fff; box-shadow: 0 2px 8px rgba(15,23,42,.10); }
.wall-root--light .wall-mini__plate b { color: #0f172a; }
.wall-root--light .wall-floor { background: radial-gradient(50% 50% at 50% 50%, rgba(15,23,42,.16), rgba(15,23,42,.05) 55%, transparent 75%); }
.wall-root--light .wall-legend { color: #334155; }
.wall-root--light .wall-ghost { border-color: #cbd5e1; background: #fff; color: #94a3b8; }
@media (max-width: 820px) {
  .wall-root { overflow-y: auto; }
  .wall-main { flex: none; display: flex; }
  .wall-main--narrow .wall-stage { height: 440px; }
  .wall-main--narrow .wall-scenes { height: 440px; }
  .wall-main { flex-direction: column; }
  .wall-spotpanel { position: static; width: auto; transform: none; background: none; display: none; }
  .wall-spotpanel.is-in { display: block; order: -1; }
  .wall-spot { height: auto; padding: 16px 12px 8px; }
  .wall-head { padding: 16px 16px 0; }
  .wall-stats { width: 100%; }
  .wall-stat { flex: 1; min-width: 0; }
}
`;

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <style>{css + WALL_BOARD_CSS}</style>
    <div className="h-[100dvh] w-full overflow-hidden bg-slate-950 font-sans">
      <Wall />
    </div>
  </React.StrictMode>,
);
