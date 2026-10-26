import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { toBlob } from 'html-to-image';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '../styles.css';
import HoloCard, { HoloCardHandle } from './HoloCard';
import { CardData, cardFromParams } from './params';
import { decodeCard, encodeCard, formatCode, normaliseCode } from './code';
import { EDITION_STYLE } from './edition';
import { roleById, TRACKS } from './roles';

/**
 * The card website (the QR code's target). A static page: the card comes from the code in
 * the link (?c=K7Q29XMAP), so it needs no database and costs nothing to host.
 *
 *  - With a code: the 3D card (drag to tilt, tap to turn over, tilt with the phone), the
 *    code to keep, and "Save picture" to put the card in the phone's photos.
 *  - Without one: type a code (e.g. at home, from the code written down at the booth),
 *    and the cards already opened on this phone.
 */

const MY_CARDS = 'cipMyCards';

function myCards(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(MY_CARDS) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && decodeCard(x)) : [];
  } catch {
    return [];
  }
}

function keepCard(code: string): void {
  try {
    localStorage.setItem(MY_CARDS, JSON.stringify([code, ...myCards().filter((c) => c !== code)].slice(0, 50)));
  } catch {
    /* private browsing: nothing kept */
  }
}

function useWidth(): number {
  const calc = () => Math.round(Math.min(window.innerWidth * 0.84, window.innerHeight * 0.62 * (63 / 88), 440));
  const [w, setW] = useState(calc);
  useEffect(() => {
    const on = () => setW(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

function readAddress(): { card: CardData | null; badCode: boolean } {
  const p = new URLSearchParams(window.location.search);
  const c = p.get('c');
  if (c) {
    const card = decodeCard(c);
    return { card, badCode: !card };
  }
  if (p.has('r')) return { card: cardFromParams(p), badCode: false }; // older testing links
  return { card: null, badCode: false };
}

const Header: React.FC<{ title: string }> = ({ title }) => (
  <div className="text-center">
    <p className="text-[11px] font-bold tracking-[0.3em] uppercase text-slate-500">CIP Spin &amp; Throw</p>
    <h1 className="text-xl font-black italic uppercase tracking-tight">{title}</h1>
  </div>
);

const CardView: React.FC<{ card: CardData }> = ({ card }) => {
  const role = roleById(card.roleId);
  const track = TRACKS[role.track];
  const ed = EDITION_STYLE[card.edition];
  const code = encodeCard(card);
  const ref = useRef<HoloCardHandle>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const width = useWidth();
  const [gyro, setGyro] = useState<'off' | 'on' | 'unavailable'>('off');
  const [saving, setSaving] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const hasMotion = 'DeviceOrientationEvent' in window && window.matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    keepCard(code);
    document.title = `${role.name} · ${ed.name} card`;
  }, [code, role.name, ed.name]);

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
    <div className="flex flex-col items-center gap-5">
      <Header title={`${ed.name} card`} />
      <div ref={wrap} className="relative flex items-center justify-center">
        <div
          className="absolute rounded-full pointer-events-none"
          style={{ width: width * 1.3, height: width * 1.3, background: `radial-gradient(circle, ${ed.colour}66 0%, transparent 65%)`, filter: 'blur(8px)' }}
        />
        <HoloCard ref={ref} card={card} width={width} />
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={savePicture} disabled={saving === 'busy'} className={`${btn} bg-red-600 active:bg-red-500 disabled:opacity-60`}>
          {saving === 'busy' ? 'Saving…' : 'Save picture'}
        </button>
        <button onClick={() => ref.current?.flip()} className={`${btn} bg-white/10 active:bg-white/20`}>
          Turn over
        </button>
        {hasMotion && gyro !== 'unavailable' && (
          <button
            onClick={async () => {
              if (gyro === 'on') return;
              const ok = await ref.current?.enableGyro();
              setGyro(ok ? 'on' : 'unavailable');
            }}
            className={`${btn} ${gyro === 'on' ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/10 active:bg-white/20'}`}
          >
            {gyro === 'on' ? 'Tilting' : 'Tilt with phone'}
          </button>
        )}
      </div>
      {saving === 'done' && <p className="text-xs font-semibold text-emerald-300">Saved. Look in your photos or downloads.</p>}
      {saving === 'failed' && <p className="text-xs font-semibold text-amber-300">Couldn't save the picture here. Take a screenshot instead.</p>}

      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center">
        <p className="text-[11px] font-black uppercase tracking-[0.25em] text-slate-400">Your card code</p>
        <p className="text-2xl font-black tracking-[0.14em] tabular-nums select-all">{formatCode(code)}</p>
        <p className="text-xs text-slate-400 mt-1">Keep this page, or the code, to open your card again any time.</p>
      </div>
      <p className="text-xs text-slate-500 text-center">
        Drag the card to tilt it · tap it to turn it over
        {gyro === 'unavailable' && (
          <>
            <br />
            This phone didn't allow tilting. Dragging still works.
          </>
        )}
      </p>
      <p className="text-xs font-semibold text-center" style={{ color: track.colour }}>
        {track.name} · {role.does}
      </p>
      <a href="?" className="text-sm font-bold text-sky-400 underline underline-offset-4">
        All my cards
      </a>
    </div>
  );
};

const Home: React.FC<{ badCode: boolean }> = ({ badCode }) => {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState(badCode ? "That link's card code doesn't work. Type the code from the booth below." : '');
  const saved = myCards();

  const open = (e: React.FormEvent) => {
    e.preventDefault();
    const card = decodeCard(typed);
    if (!card) {
      setError(normaliseCode(typed).length !== 9 ? 'A card code has 9 letters and numbers, like K7Q-29X-MAP.' : "That code doesn't match a card. Check each letter and try again.");
      return;
    }
    window.location.search = `?c=${normaliseCode(typed)}`;
  };

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-sm">
      <Header title="My IT career cards" />
      <form onSubmit={open} className="w-full flex flex-col gap-2">
        <label htmlFor="code" className="text-sm font-bold text-slate-300">
          Card code from the booth
        </label>
        <div className="flex gap-2">
          <input
            id="code"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value.toUpperCase());
              setError('');
            }}
            placeholder="K7Q-29X-MAP"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="flex-1 min-w-0 bg-slate-900 border border-white/15 rounded-xl px-3 py-3 text-lg font-black tracking-[0.12em] text-white placeholder:text-slate-600"
          />
          <button type="submit" className="px-4 rounded-xl bg-red-600 active:bg-red-500 text-sm font-black uppercase">
            Open
          </button>
        </div>
        {error && <p className="text-sm font-semibold text-amber-300">{error}</p>}
      </form>

      {saved.length > 0 && (
        <div className="w-full flex flex-col gap-2">
          <p className="text-[11px] font-black uppercase tracking-[0.25em] text-slate-500">Cards on this phone</p>
          {saved.map((c) => {
            const card = decodeCard(c)!;
            const role = roleById(card.roleId);
            const ed = EDITION_STYLE[card.edition];
            return (
              <a key={c} href={`?c=${c}`} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 active:bg-white/10 px-4 py-3">
                <span className="min-w-0">
                  <span className="block font-bold truncate">{role.name}</span>
                  <span className="block text-xs text-slate-500 tabular-nums">{formatCode(c)}</span>
                </span>
                <span className="flex-shrink-0 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-900" style={{ background: ed.colour }}>
                  {ed.name}
                </span>
              </a>
            );
          })}
        </div>
      )}
      <p className="text-xs text-slate-500 text-center">Played Spin &amp; Throw at the Common ICT Programme booth? Your code is on the screen where you scanned the QR code.</p>
    </div>
  );
};

const App: React.FC = () => {
  const { card, badCode } = readAddress();
  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-slate-950 text-white flex flex-col items-center justify-center px-4 py-6">
      {card ? <CardView card={card} /> : <Home badCode={badCode} />}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
