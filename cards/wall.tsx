import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import '../styles.css';
import HoloCard, { artSources, CARD_RATIO } from './HoloCard';
import { CardData } from './params';
import { EDITION_STYLE } from './edition';
import { roleById, TRACKS } from './roles';
import { errorText, loadStore, storeKind, today, WallCard } from './store';

/**
 * The participant wall, for a big screen at the booth (or any browser): /wall.html.
 *
 *  - Spotlight (left): one player's card, large, as the real 3D holographic card, with their
 *    nickname. A card that has just joined flies in and takes the spotlight; otherwise the
 *    spotlight moves through the latest cards so everyone gets a turn.
 *  - Gallery (right): everyone's cards on slowly turning rings in 3D, with a museum-style
 *    nickname plate under each. Cards facing away fade into the dark; the floor glows.
 *
 * Live from the card database; new cards appear within a second or two.
 */

/** The wall's name (change here): the title and its tag. */
export const WALL_TITLE = 'Future Me';
export const WALL_TAG = '#RP';
const WALL_SUBTITLE = 'Who will you be? Play Spin & Throw, scan your card and add a nickname to join.';

const SPOT_MS = 8000; // each card's turn in the spotlight
const NEW_MS = 12000; // a card that just joined stays this long
const RING_SECONDS = 110; // one full turn of the gallery
const MAX_IN_GALLERY = 84;

const toCardData = (c: WallCard): CardData => ({
  roleId: c.roleId,
  edition: c.edition,
  serial: c.serial,
  accuracy: c.accuracy,
  correct: c.correct,
  questions: c.questions,
});

// ------------------------------------------------------------------ gallery tile

const Mini: React.FC<{ card: WallCard; width: number }> = ({ card, width }) => {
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
        <b>{card.nickname}</b>
        <span style={{ color: track.colour }}>{role.name}</span>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ 3D gallery rings

const Gallery: React.FC<{ cards: WallCard[] }> = ({ cards }) => {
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
  const radius = Math.max(200, size.w * 0.5);
  const layout = (rows: number) => {
    const cardW = Math.max(70, Math.min(((size.h * 0.8) / rows - plate - 18) / 1.5, 200));
    const perRow = Math.max(8, Math.floor((2 * Math.PI * radius) / (cardW * 1.16)));
    return { rows, cardW, perRow };
  };
  let lay = layout(1);
  for (const r of [1, 2, 3]) {
    lay = layout(r);
    if (lay.rows * lay.perRow >= n) break;
  }
  const { rows, cardW, perRow } = lay;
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
      <div className="wall-rings" style={{ height: rows * rowH }}>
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
                    {card ? <Mini key={card.word} card={card} width={cardW} /> : <div className="wall-empty" style={{ width: cardW, height: cardW * 1.5 }} />}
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
  const kind = storeKind();
  const [cards, setCards] = useState<WallCard[] | null>(null);
  const [error, setError] = useState('');
  const [counts, setCounts] = useState<{ players: number; legendaries: number } | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const [spot, setSpot] = useState<{ word: string; isNew: boolean; until: number } | null>(null);
  const vp = useViewport();

  useEffect(() => {
    if (kind === 'none') return;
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
            const arrived = shown.find((c) => !seen.current!.has(c.word));
            if (arrived) setSpot({ word: arrived.word, isNew: true, until: Date.now() + NEW_MS });
          }
          seen.current = new Set(shown.map((c) => c.word));
          setCards(shown);
        },
        (e) => setError(errorText(e)),
      );
      function count() {
        return store!
          .countDay(today())
          .then(setCounts)
          .catch(() => {});
      }
      count();
      const id = window.setInterval(count, 60_000);
      const prev = stop;
      stop = () => {
        prev?.();
        window.clearInterval(id);
      };
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, [kind]);

  // Move the spotlight through the latest cards.
  useEffect(() => {
    if (!cards?.length) return;
    const id = window.setInterval(() => {
      setSpot((s) => {
        if (s && Date.now() < s.until) return s;
        const pool = cards.slice(0, 20);
        const at = s ? pool.findIndex((c) => c.word === s.word) : -1;
        const next = pool[(at + 1) % pool.length];
        return { word: next.word, isNew: false, until: Date.now() + SPOT_MS };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [cards]);

  const spotCard = useMemo(() => {
    if (!cards?.length) return null;
    return cards.find((c) => c.word === spot?.word) ?? cards[0];
  }, [cards, spot]);

  const narrow = vp.w < 820;
  const spotH = narrow ? Math.min(vp.h * 0.5, 420) : Math.min(vp.h * 0.6, (vp.w * 0.3) * CARD_RATIO);

  if (kind === 'none')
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
    <div className="wall-root">
      <div className="wall-sky" />
      <header className="wall-head">
        <div className="min-w-0">
          <p className="wall-brand">./level_upIT · School of Infocomm</p>
          <h1 className="wall-title">
            {WALL_TITLE} <span className="wall-tag">{WALL_TAG}</span>
          </h1>
          <p className="wall-sub">{WALL_SUBTITLE}</p>
        </div>
        <div className="wall-stats">
          {(
            [
              ['Players today', counts?.players],
              ['On the wall', cards?.length ?? 0],
              ['Legendary today', counts?.legendaries],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="wall-stat">
              <b data-stat={label}>{n ?? '–'}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </header>

      <main className={`wall-main ${narrow ? 'wall-main--narrow' : ''}`}>
        <Spotlight card={spotCard} isNew={!!spot?.isNew && spot.word === spotCard?.word && Date.now() < spot.until} height={spotH} />
        {cards && cards.length > 0 ? (
          <Gallery cards={cards} />
        ) : (
          <div className="wall-stage wall-stage--empty">
            <div className="wall-floor" />
            <p>{cards === null ? (error ? `Can't reach the wall: ${error}` : 'Loading…') : 'The gallery fills up as players join.'}</p>
          </div>
        )}
      </main>

      <footer className="wall-legend">
        {Object.values(TRACKS).map((t) => (
          <span key={t.id}>
            <i style={{ background: t.colour, boxShadow: `0 0 10px ${t.colour}` }} />
            {t.name}
          </span>
        ))}
      </footer>
      {error && cards !== null && <p className="wall-error">Reconnecting… ({error})</p>}
    </div>
  );
};

const css = `
.wall-root { position: relative; height: 100%; display: flex; flex-direction: column; overflow: hidden; color: #fff; }
.wall-sky { position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(60% 50% at 70% 62%, rgba(56, 189, 248, 0.10), transparent 70%),
    radial-gradient(40% 45% at 22% 55%, rgba(249, 115, 22, 0.10), transparent 70%),
    radial-gradient(1px 1px at 12% 18%, rgba(255,255,255,.5), transparent 2px),
    radial-gradient(1px 1px at 35% 8%, rgba(255,255,255,.35), transparent 2px),
    radial-gradient(1px 1px at 58% 22%, rgba(255,255,255,.4), transparent 2px),
    radial-gradient(1px 1px at 82% 12%, rgba(255,255,255,.35), transparent 2px),
    radial-gradient(1px 1px at 92% 34%, rgba(255,255,255,.3), transparent 2px),
    linear-gradient(180deg, #020617 0%, #050b1f 55%, #020617 100%); }
.wall-head { position: relative; z-index: 2; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 32px; padding: 22px 32px 0; }
.wall-brand { font-size: 12px; font-weight: 800; letter-spacing: .3em; text-transform: uppercase; color: #86efac; }
.wall-title { font-size: clamp(40px, 5.2vw, 76px); font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -0.04em; line-height: .95; padding: 0 .12em .06em 0;
  background: linear-gradient(90deg, #f97316, #fbbf24 45%, #a3e635); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 24px rgba(249,115,22,.35)); }
.wall-tag { font-style: normal; letter-spacing: -0.02em; background: linear-gradient(90deg, #a3e635, #4ade80); -webkit-background-clip: text; background-clip: text; color: transparent; }
.wall-sub { font-size: 15px; font-weight: 600; color: #94a3b8; }
.wall-stats { display: flex; gap: 10px; }
.wall-stat { min-width: 108px; padding: 8px 14px; border-radius: 16px; text-align: center; background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.1); backdrop-filter: blur(6px); }
.wall-stat b { display: block; font-size: 30px; font-weight: 900; font-variant-numeric: tabular-nums; }
.wall-stat span { font-size: 10px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; color: #94a3b8; }

.wall-main { position: relative; z-index: 1; flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 34fr) minmax(0, 66fr); align-items: center; }
.wall-main--narrow { grid-template-columns: 1fr; grid-template-rows: auto minmax(320px, 1fr); overflow-y: auto; }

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
.wall-spot__new { display: inline-block; margin-bottom: 6px; padding: 3px 12px; border-radius: 99px; font-size: 12px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; color: #052e16; background: #a3e635; box-shadow: 0 0 20px rgba(163,230,53,.6); }
.wall-spot__nick { font-size: clamp(26px, 2.6vw, 40px); font-weight: 900; line-height: 1.05; }
.wall-spot__role { font-size: 17px; font-weight: 600; color: #cbd5e1; }
.wall-spot__dip { margin-top: 2px; font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #64748b; }
.wall-ghost { display: flex; align-items: center; justify-content: center; border-radius: 16px; border: 2px dashed rgba(255,255,255,.25); background: rgba(255,255,255,.03); color: #64748b; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; font-size: 13px; }

/* Gallery */
.wall-stage { position: relative; height: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; perspective: 1500px; perspective-origin: 50% 30%; overflow: hidden; }
.wall-stage--empty { color: #475569; font-weight: 700; }
.wall-stage--empty p { position: relative; }
.wall-floor { position: absolute; left: 5%; right: 5%; bottom: 2%; height: 30%; pointer-events: none;
  background: radial-gradient(50% 50% at 50% 50%, rgba(56,189,248,.20), rgba(99,102,241,.08) 55%, transparent 75%);
  transform: perspective(600px) rotateX(70deg); filter: blur(4px); }
.wall-rings { position: relative; width: 100%; display: flex; flex-direction: column; transform-style: preserve-3d; }
.wall-ringslot { position: relative; transform-style: preserve-3d; }
.wall-ring { position: absolute; left: 50%; top: 0; width: 0; height: 100%; transform-style: preserve-3d; will-change: transform; }
.wall-slot { position: absolute; top: 0; transform-style: preserve-3d; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.wall-shade { position: absolute; inset: -2px; background: #020617; pointer-events: none; border-radius: 12px; }
.wall-empty { border-radius: 10px; border: 1px dashed rgba(255,255,255,.08); }
.wall-fog { position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(90deg, #020617 0%, transparent 16%, transparent 84%, #020617 100%); }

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

.wall-legend { position: relative; z-index: 2; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 22px; padding: 6px 24px 16px; font-size: 13px; font-weight: 700; color: #cbd5e1; }
.wall-legend span { display: inline-flex; align-items: center; gap: 8px; }
.wall-legend i { width: 10px; height: 10px; border-radius: 50%; }
.wall-error { position: absolute; bottom: 10px; right: 20px; font-size: 12px; font-weight: 700; color: #fbbf24; }
@media (max-width: 820px) {
  .wall-root { overflow-y: auto; }
  .wall-main { flex: none; display: block; }
  .wall-main--narrow .wall-stage { height: 440px; }
  .wall-spot { height: auto; padding: 16px 12px 8px; }
  .wall-head { padding: 16px 16px 0; }
  .wall-stats { width: 100%; }
  .wall-stat { flex: 1; min-width: 0; }
}
`;

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <style>{css}</style>
    <div className="h-[100dvh] w-full overflow-hidden bg-slate-950 font-sans">
      <Wall />
    </div>
  </React.StrictMode>,
);
