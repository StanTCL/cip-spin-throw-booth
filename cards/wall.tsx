import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import '../styles.css';
import { EDITION_STYLE } from './edition';
import { roleById, TRACKS } from './roles';
import { errorText, loadStore, storeKind, today, WallCard } from './store';
import { displayWordCode } from './words';

/**
 * The participant wall: a big screen at the booth (or any browser) showing the cards players
 * put on the wall from their phones, newest first, live. Open the card website's /wall.html.
 * Track colours on each tile, a glow for Legendary cards, new cards slide in.
 */

function artFor(file: string): string[] {
  const base = `${import.meta.env.BASE_URL}cards/`;
  return [`${base}${file.replace(/\.png$/, '.webp')}`, `${base}${file}`];
}

const Art: React.FC<{ file: string; colour: string; label: string }> = ({ file, colour, label }) => {
  const [i, setI] = useState(0);
  const srcs = artFor(file);
  if (i >= srcs.length)
    return (
      <div className="w-full h-full flex items-center justify-center text-2xl font-black text-white/80" style={{ background: `radial-gradient(circle at 50% 35%, ${colour}aa, ${colour}22 70%)` }}>
        {label
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 3)}
      </div>
    );
  return <img src={srcs[i]} alt="" onError={() => setI(i + 1)} className="w-full h-full object-cover" style={{ objectPosition: '50% 38%' }} />;
};

const Tile: React.FC<{ card: WallCard; fresh: boolean }> = ({ card, fresh }) => {
  const role = roleById(card.roleId);
  const track = TRACKS[role.track];
  const ed = EDITION_STYLE[card.edition];
  const legendary = card.edition === 'legendary';
  return (
    <div
      className={`relative rounded-2xl p-[3px] ${fresh ? 'wall-in' : ''} ${legendary ? 'wall-legend' : ''}`}
      style={{ background: legendary ? `linear-gradient(135deg, ${ed.colour}, ${ed.colour2}, ${ed.colour})` : track.colour }}
      data-word={card.word}
    >
      <div className="h-full rounded-[13px] bg-slate-900 overflow-hidden flex flex-col">
        <div className="relative aspect-[4/3] overflow-hidden">
          <Art file={role.art} colour={track.colour} label={role.name} />
          <span
            className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-900 shadow"
            style={{ background: `linear-gradient(135deg, ${ed.colour}, ${ed.colour2})` }}
          >
            {ed.name}
          </span>
        </div>
        <div className="px-3 py-2 flex flex-col gap-0.5 min-w-0">
          <p className="text-lg font-black leading-tight truncate">{card.nickname}</p>
          <p className="text-[12px] font-bold leading-tight truncate" style={{ color: track.colour }}>
            {role.name}
          </p>
          <p className="text-[10px] font-semibold text-slate-600 tabular-nums truncate">{displayWordCode(card.word)}</p>
        </div>
      </div>
    </div>
  );
};

const Wall: React.FC = () => {
  const kind = storeKind();
  const [cards, setCards] = useState<WallCard[] | null>(null);
  const [error, setError] = useState('');
  const [counts, setCounts] = useState<{ players: number; legendaries: number } | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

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
          // Someone just joined: refresh the day's numbers too (soon, once).
          window.clearTimeout(countTimer);
          countTimer = window.setTimeout(() => count(), 1500);
          const shown = list.filter((c) => !c.hidden && c.showOnWall && c.nickname);
          // Cards that arrive after the wall opened slide in.
          if (seen.current) {
            const now = new Set(shown.filter((c) => !seen.current!.has(c.word)).map((c) => c.word));
            if (now.size) setFresh(now);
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

  // Players today also counts new cards between count refreshes.
  const onWall = cards?.length ?? 0;

  if (kind === 'none')
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-center px-6">
        <h1 className="text-3xl font-black italic uppercase">Participant wall</h1>
        <p className="text-slate-400 max-w-lg">
          The wall needs the free card database. Fill in content/firebase.json and build the card website again (README, "Card database and wall").
        </p>
      </div>
    );

  return (
    <div className="h-full flex flex-col">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 px-4 sm:px-8 pt-6 pb-4">
        <div>
          <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs">CIP Spin &amp; Throw</p>
          <h1 className="text-5xl font-black italic uppercase tracking-tighter leading-[0.95] pr-[0.15em] pb-1 text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500">
            Future IT Pros Wall
          </h1>
          <p className="text-sm font-semibold text-slate-400">Play, scan your card's QR code, and add a nickname to join!</p>
        </div>
        <div className="flex gap-2 sm:gap-3">
          {[
            ['Players today', counts?.players],
            ['On the wall', onWall],
            ['Legendary today', counts?.legendaries],
          ].map(([label, n]) => (
            <div key={label as string} className="rounded-2xl bg-white/5 border border-white/10 px-3 sm:px-5 py-2 text-center min-w-[96px] sm:min-w-[120px]">
              <p className="text-3xl font-black tabular-nums" data-stat={label as string}>
                {n ?? '–'}
              </p>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{label}</p>
            </div>
          ))}
        </div>
      </header>

      <div className="flex flex-wrap gap-x-5 gap-y-1 px-4 sm:px-8 pb-4">
        {Object.values(TRACKS).map((t) => (
          <span key={t.id} className="flex items-center gap-2 text-[12px] font-bold text-slate-300">
            <span className="w-3 h-3 rounded-full" style={{ background: t.colour }} />
            {t.name}
          </span>
        ))}
      </div>

      <main className="flex-1 min-h-0 overflow-y-auto scrollbar-hide px-4 sm:px-8 pb-8">
        {cards === null ? (
          <p className="text-slate-500 font-semibold">{error ? `Can't reach the wall: ${error}` : 'Loading…'}</p>
        ) : cards.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-2">
            <p className="text-2xl font-black">No one on the wall yet.</p>
            <p className="text-slate-400">Be the first: play, scan your card and add a nickname!</p>
          </div>
        ) : (
          <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
            {cards.map((c) => (
              <Tile key={c.word} card={c} fresh={fresh.has(c.word)} />
            ))}
          </div>
        )}
      </main>
      {error && cards !== null && <p className="absolute bottom-3 right-6 text-xs font-bold text-amber-400">Reconnecting… ({error})</p>}
      <style>{`
        @keyframes wall-in { from { opacity: 0; transform: translateY(-24px) scale(0.9); } to { opacity: 1; transform: none; } }
        .wall-in { animation: wall-in 0.7s cubic-bezier(.2,.9,.3,1.2) both; }
        .wall-in > div { box-shadow: 0 0 0 3px rgba(255,255,255,0.25); }
        @keyframes wall-legend { 0%,100% { box-shadow: 0 0 18px 2px rgba(253,224,71,0.45); } 50% { box-shadow: 0 0 34px 8px rgba(253,224,71,0.8); } }
        .wall-legend { animation: wall-legend 2.4s ease-in-out infinite; }
        .wall-legend.wall-in { animation: wall-in 0.7s cubic-bezier(.2,.9,.3,1.2) both, wall-legend 2.4s ease-in-out 0.7s infinite; }
      `}</style>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <div className="relative h-[100dvh] w-full overflow-hidden bg-slate-950 text-white font-sans">
      <div className="absolute inset-0 opacity-[0.04] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '30px 30px' }} />
      <div className="relative h-full">
        <Wall />
      </div>
    </div>
  </React.StrictMode>,
);
