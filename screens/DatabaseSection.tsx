import React, { useEffect, useState } from 'react';
import { BoothDbStatus, boothHide, boothRelease, boothSignIn, boothSignOut, startBoothDb, watchBoothDb } from '../cards/outbox';
import { BOOTH_EMAIL, errorText, loadStore, type ShiftEntry } from '../cards/store';
import { DEFAULT_WALL_LAST_DAY, prettyDay, sgt, wallOpen } from '../cards/wallHours';
import { displayWordCode, parseWordCode } from '../cards/words';

/**
 * Staff menu → Database & wall: is the card database set up, is the booth signed in, are
 * cards waiting to be sent; sign in with the booth password; take a card off the wall.
 */

const small = 'px-3 py-2 rounded-lg text-[12px] font-bold bg-white/5 text-slate-200 hover:bg-white/10 transition-colors disabled:opacity-40';
const field = 'bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-[13px] font-semibold text-slate-200 min-w-0 flex-1';

/**
 * Phones may add a nickname to the wall from 8am to 8pm Singapore time. Staff can set the last
 * event day: after 8pm that day no phone can join the wall again (Firebase enforces both).
 */
const WallClosing: React.FC<{ signedIn: boolean }> = ({ signedIn }) => {
  const [day, setDay] = useState<string | null | undefined>(undefined);
  const [draft, setDraft] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let alive = true;
    loadStore()
      .then((s) => s?.wallLastDay() ?? null)
      .then((d) => {
        if (!alive) return;
        setDay(d);
        setDraft(d ?? '');
      })
      .catch((e) => alive && setMsg(errorText(e)));
    return () => {
      alive = false;
    };
  }, []);
  const save = async (next: string | null) => {
    setMsg('…');
    try {
      const s = await loadStore();
      if (!s) throw new Error('Database not set up');
      await s.setWallLastDay(next);
      setDay(next);
      setDraft(next ?? '');
      setMsg(next ? 'Saved.' : `Back to the built-in last day, ${prettyDay(DEFAULT_WALL_LAST_DAY)}.`);
      if (!next) {
        setDay(DEFAULT_WALL_LAST_DAY);
        setDraft(DEFAULT_WALL_LAST_DAY);
      }
    } catch (e) {
      setMsg(errorText(e));
    }
  };
  const now = day === undefined ? null : wallOpen(day);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Joining the wall from phones</span>
      <p className="text-[12px] text-slate-300 leading-snug">
        {now === null ? '…' : now === 'open' ? '🟢 Open now' : now === 'night' ? '🌙 Closed for the night' : '🔒 Closed for good'} · phones can add a name 8am–8pm (Singapore)
        {day ? `, until 8pm on ${prettyDay(day)}` : ''}. Booth cards save at any time.
      </p>
      <div className="flex gap-2 items-center">
        <span className="text-[11px] text-slate-400 whitespace-nowrap">Last event day</span>
        <input
          type="date"
          value={draft}
          min={sgt().day}
          onChange={(e) => {
            setDraft(e.target.value);
            setMsg('');
          }}
          onKeyDown={(e) => e.stopPropagation()}
          className={field}
          style={{ colorScheme: 'dark' }}
        />
        <button onClick={() => save(draft || null)} disabled={!signedIn || !draft || draft === day} className={small}>
          Save
        </button>
        {day && day !== DEFAULT_WALL_LAST_DAY && (
          <button onClick={() => save(null)} disabled={!signedIn} className={small} title={`Back to ${prettyDay(DEFAULT_WALL_LAST_DAY)}`}>
            Reset
          </button>
        )}
      </div>
      <span className="text-[11px] text-slate-500">After 8pm on this day, no phone can put a card on the wall again. Set to {prettyDay(DEFAULT_WALL_LAST_DAY)} 2027 already; change it here only if the event dates change.</span>
      {msg && <span className="text-[12px] font-semibold text-slate-300">{msg}</span>}
    </div>
  );
};

/** Today's Endless shift leaderboard (phones): staff can take a rude name or an odd score off it. */
const ShiftBoardStaff: React.FC<{ signedIn: boolean }> = ({ signedIn }) => {
  const [list, setList] = useState<ShiftEntry[] | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let stop: (() => void) | undefined;
    loadStore()
      .then((s) => {
        if (s) stop = s.watchShifts(sgt().day, 20, setList);
      })
      .catch((e) => setMsg(errorText(e)));
    return () => stop?.();
  }, []);
  const toggle = async (e: ShiftEntry) => {
    setMsg('…');
    try {
      const s = await loadStore();
      if (!s) throw new Error('Database not set up');
      await s.hideShift(e.id, !e.hidden);
      setMsg(e.hidden ? `${e.name} is back on the board.` : `${e.name} is off the board.`);
    } catch (err) {
      setMsg(errorText(err));
    }
  };
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Endless shift leaderboard today</span>
      {!list?.length && <span className="text-[12px] text-slate-500">{list ? 'No scores yet today.' : '…'}</span>}
      {list?.map((e, i) => (
        <div key={e.id} className={`flex items-center gap-2 text-[12px] ${e.hidden ? 'opacity-50' : ''}`}>
          <span className="w-6 text-slate-400 tabular-nums">{i + 1}.</span>
          <span className="flex-1 min-w-0 truncate font-bold text-slate-200">{e.name}</span>
          <span className="tabular-nums font-black text-amber-200">{e.best}</span>
          <button onClick={() => toggle(e)} disabled={!signedIn} className={small}>
            {e.hidden ? 'Put back' : 'Remove'}
          </button>
        </div>
      ))}
      <span className="text-[11px] text-slate-500">Removed entries can't win the top-3 prize. The board closes at 8pm.</span>
      {msg && <span className="text-[12px] font-semibold text-slate-300">{msg}</span>}
    </div>
  );
};

const DatabaseSection: React.FC<{ siteUrl: string }> = ({ siteUrl }) => {
  const [st, setSt] = useState<BoothDbStatus | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [hideCode, setHideCode] = useState('');
  const [hideMsg, setHideMsg] = useState('');
  const [freeCode, setFreeCode] = useState('');
  const [freeMsg, setFreeMsg] = useState('');

  useEffect(() => {
    startBoothDb();
    return watchBoothDb(setSt);
  }, []);
  if (!st) return null;

  const wallUrl = siteUrl ? `${siteUrl}/wall.html` : `${window.location.origin}/wall.html${st.kind === 'test' ? '?testdb=1' : ''}`;

  if (st.kind === 'none') {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-[12px] text-amber-300">
          Not set up. Cards still work with the QR code and the 9-character code; word codes (BRAVE-PENGUIN-42) and the participant wall need the free Firebase
          database. See README, "Card database and wall".
        </p>
        <p className="text-[11px] text-slate-500">Trying it on this laptop only: add ?testdb=1 to the booth address.</p>
      </div>
    );
  }

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await boothSignIn(password);
      setPassword('');
    } catch (err) {
      setMsg(errorText(err));
    }
    setBusy(false);
  };

  const hide = async (hidden: boolean) => {
    const word = parseWordCode(hideCode);
    if (!word) {
      setHideMsg('Type a word code, like BRAVE-PENGUIN-42.');
      return;
    }
    setHideMsg('…');
    try {
      await boothHide(word, hidden);
      setHideMsg(hidden ? `${displayWordCode(word)} is off the wall.` : `${displayWordCode(word)} is back on the wall.`);
      setHideCode('');
    } catch (err) {
      setHideMsg(errorText(err));
    }
  };

  const release = async () => {
    const word = parseWordCode(freeCode);
    if (!word) {
      setFreeMsg('Type a word code, like BRAVE-PENGUIN-42.');
      return;
    }
    setFreeMsg('…');
    try {
      await boothRelease(word);
      setFreeMsg(`${displayWordCode(word)} is free. The player can scan it again (or type the code) on their phone now.`);
      setFreeCode('');
    } catch (err) {
      setFreeMsg(errorText(err));
    }
  };

  const dot = (ok: boolean) => <span className={`inline-block w-2 h-2 rounded-full mr-2 ${ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="text-[13px] font-semibold text-slate-200 flex flex-col gap-1">
        <span>
          {dot(st.loaded)}
          {st.kind === 'test' ? 'Test database (this browser only)' : 'Firebase'}
          {!st.loaded && ': not connected'}
        </span>
        <span>
          {dot(st.signedIn)}
          {st.signedIn ? 'Booth signed in: cards are being saved' : 'Booth not signed in: cards wait here until it is'}
        </span>
        <span>
          {dot(st.pending === 0)}
          {st.pending === 0 ? 'All cards sent' : `${st.pending} card${st.pending === 1 ? '' : 's'} waiting to be sent${st.sending ? ' (sending…)' : ''}`}
        </span>
        {st.lastError && st.pending > 0 && <span className="text-[12px] text-amber-300">Last try: {st.lastError}</span>}
      </div>

      {st.loaded && !st.signedIn && (
        <form onSubmit={signIn} className="flex flex-col gap-1.5">
          <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Booth password</span>
          <div className="flex gap-2">
            <input
              id="booth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              autoComplete="current-password"
              className={field}
            />
            <button type="submit" disabled={busy || !password} className={small}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </div>
          <span className="text-[11px] text-slate-500">
            {st.kind === 'test' ? 'Test database: any password works.' : `The password of the ${BOOTH_EMAIL} user in Firebase. Stays signed in on this laptop.`}
          </span>
          {msg && <span className="text-[12px] font-semibold text-amber-300">{msg}</span>}
        </form>
      )}

      {st.loaded && <WallClosing signedIn={st.signedIn} />}

      {st.loaded && <ShiftBoardStaff signedIn={st.signedIn} />}

      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Take a card off the wall</span>
        <div className="flex gap-2">
          <input
            id="hide-code"
            value={hideCode}
            placeholder="BRAVE-PENGUIN-42"
            onChange={(e) => {
              setHideCode(e.target.value.toUpperCase());
              setHideMsg('');
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className={field}
          />
          <button onClick={() => hide(true)} disabled={!st.signedIn || !hideCode} className={small}>
            Hide
          </button>
          <button onClick={() => hide(false)} disabled={!st.signedIn || !hideCode} className={small} title="Put it back">
            Undo
          </button>
        </div>
        <span className="text-[11px] text-slate-500">For a rude nickname: the card's code shows in small print under the player's name in the wall's spotlight, on the booth's claim screen and on the player's phone.</span>
        {hideMsg && <span className="text-[12px] font-semibold text-slate-300">{hideMsg}</span>}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Release a card</span>
        <div className="flex gap-2">
          <input
            id="release-code"
            value={freeCode}
            placeholder="BRAVE-PENGUIN-42"
            onChange={(e) => {
              setFreeCode(e.target.value.toUpperCase());
              setFreeMsg('');
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className={field}
          />
          <button onClick={release} disabled={!st.signedIn || !freeCode} className={small}>
            Release
          </button>
        </div>
        <span className="text-[11px] text-slate-500">
          Each card can be collected by one phone only (the first to open it). If a player lost their phone, cleared their browser, or a friend scanned it first:
          release it here, then they open it again on their own phone.
        </span>
        {freeMsg && <span className="text-[12px] font-semibold text-slate-300">{freeMsg}</span>}
      </div>

      <div className="flex flex-wrap gap-2">
        <a href={wallUrl} target="_blank" rel="noreferrer" className={small}>
          Open the wall ↗
        </a>
        {st.signedIn && (
          <button onClick={() => boothSignOut()} className={small}>
            Sign out
          </button>
        )}
      </div>
    </div>
  );
};

export default DatabaseSection;
