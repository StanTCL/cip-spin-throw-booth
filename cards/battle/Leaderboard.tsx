import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { suggestNames } from '../words';
import { nicknameProblem, tidyNickname } from '../nickname';
import type { ShiftEntry } from '../store';
import { BOARD_CLOSES, BOARD_OPENS, boardName, boardOpen, fetchBoard, PRIZE_CARDS, setBoardName, submitShiftScore, type SubmitResult } from './shiftBoard';
import { MiniPack } from './polish';

/** The Endless shift's daily leaderboard: today's top 10, prizes for the top 3 at 8pm. */

const MEDAL = ['🥇', '🥈', '🥉'];

export const PrizeLine: React.FC = () => (
  <div className="flex justify-center gap-3 text-[11px] font-black text-slate-300">
    {PRIZE_CARDS.map((n, i) => (
      <span key={i} className="inline-flex items-center gap-1">
        {MEDAL[i]} <MiniPack size={16} /> {n} {n === 1 ? 'card' : 'cards'}
      </span>
    ))}
  </div>
);

export const ShiftBoard: React.FC<{ refresh?: number; compact?: boolean }> = ({ refresh = 0, compact }) => {
  const [data, setData] = useState<{ list: ShiftEntry[]; me: string | null } | null | 'loading'>('loading');
  useEffect(() => {
    let alive = true;
    fetchBoard()
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null));
    return () => {
      alive = false;
    };
  }, [refresh]);
  const open = boardOpen();
  const shown = data && data !== 'loading' ? (compact ? data.list.slice(0, 3) : data.list) : [];
  return (
    <div data-shift-board className="w-full rounded-3xl p-3 flex flex-col gap-2 text-left" style={{ background: 'linear-gradient(160deg, rgba(217,70,239,.16), rgba(2,6,23,.4))', boxShadow: 'inset 0 0 0 1px rgba(232,121,249,.35)' }}>
      <div className="flex items-center gap-2">
        <Trophy className="w-4 h-4 text-amber-300" strokeWidth={2.6} />
        <p className="flex-1 text-[11px] font-black uppercase tracking-[0.2em] text-fuchsia-100">Today’s leaderboard</p>
        <span className={`text-[10px] font-black rounded-full px-2 py-0.5 ${open ? 'bg-emerald-400/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`}>
          {open ? `Open till ${BOARD_CLOSES - 12}pm` : `Opens ${BOARD_OPENS}am`}
        </span>
      </div>
      <PrizeLine />
      {data === 'loading' && <p className="text-[12px] text-slate-400">Loading…</p>}
      {data === null && <p className="text-[12px] text-slate-400">Can’t reach the leaderboard right now (no internet?).</p>}
      {data && data !== 'loading' && shown.length === 0 && <p className="text-[12px] text-slate-400">No scores yet today. Be the first!</p>}
      {shown.length > 0 && (
        <ol className="flex flex-col gap-1">
          {shown.map((e, i) => {
            const mine = data && data !== 'loading' && e.p === data.me;
            return (
              <li
                key={e.id}
                data-mine={mine ? '1' : undefined}
                className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${mine ? 'bg-fuchsia-400/20 ring-1 ring-fuchsia-300/60' : i < 3 ? 'bg-white/[.06]' : ''}`}
              >
                <span className="w-6 text-center text-[13px] font-black">{i < 3 ? MEDAL[i] : i + 1}</span>
                <span className="flex-1 min-w-0 truncate text-[13px] font-black">
                  {e.name}
                  {mine && <span className="ml-1 text-[10px] font-black text-fuchsia-200">(you)</span>}
                </span>
                <span className="text-[13px] font-black tabular-nums text-amber-200">{e.best}</span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="text-[10px] font-bold text-slate-500 leading-snug">
        Your best shift of the day counts. At {BOARD_CLOSES - 12}pm the top 3 win packs: open Missions to collect.
      </p>
    </div>
  );
};

/** After a shift: put the score on today's board (asks for a name the first time). */
export const ShiftSubmit: React.FC<{ fixed: number }> = ({ fixed }) => {
  const [name, setName] = useState(boardName());
  const [draft, setDraft] = useState('');
  const [ideas] = useState(() => suggestNames(3));
  const [problem, setProblem] = useState('');
  const [result, setResult] = useState<SubmitResult | 'asking' | 'sending' | null>(fixed > 0 && boardOpen() ? (boardName() ? 'sending' : 'asking') : null);
  const [refresh, setRefresh] = useState(0);

  const send = async (n: string) => {
    setResult('sending');
    const r = await submitShiftScore(fixed, n);
    setResult(r);
    setRefresh((x) => x + 1);
  };
  useEffect(() => {
    if (result === 'sending' && name) send(name);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (raw: string) => {
    const n = tidyNickname(raw);
    const why = nicknameProblem(n);
    if (why) {
      setProblem(why);
      return;
    }
    setBoardName(n);
    setName(n);
    send(n);
  };

  if (fixed > 0 && !boardOpen())
    return (
      <div className="w-full flex flex-col gap-2">
        <p className="text-[12px] font-bold text-slate-400">The leaderboard is closed for today ({BOARD_CLOSES - 12}pm). It opens again at {BOARD_OPENS}am.</p>
        <ShiftBoard />
      </div>
    );
  if (result === 'asking')
    return (
      <div data-board-name className="w-full rounded-3xl p-3 flex flex-col gap-2 text-left" style={{ background: 'rgba(217,70,239,.12)', boxShadow: 'inset 0 0 0 1px rgba(232,121,249,.4)' }}>
        <p className="text-[15px] font-black">Put your score on today’s leaderboard!</p>
        <p className="text-[12px] font-bold text-slate-300">Pick a name (not your real name), or type your own.</p>
        <div className="flex flex-wrap gap-1.5">
          {ideas.map((n) => (
            <button key={n} onClick={() => choose(n)} className="rounded-full bg-white/10 active:bg-white/20 px-3 py-1.5 text-[13px] font-black">
              {n}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={draft}
            maxLength={16}
            onChange={(e) => {
              setDraft(e.target.value);
              setProblem('');
            }}
            placeholder="Or type a nickname"
            className="flex-1 min-w-0 bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-[15px] font-bold text-white placeholder:text-slate-500"
          />
          <button onClick={() => choose(draft)} disabled={!draft.trim()} className="rounded-xl bg-fuchsia-500 active:bg-fuchsia-400 disabled:opacity-40 px-4 text-[13px] font-black uppercase">
            Save
          </button>
        </div>
        {problem && <p className="text-[12px] font-bold text-amber-300">{problem}</p>}
      </div>
    );
  return (
    <div className="w-full flex flex-col gap-2">
      {result === 'saved' && <p className="text-[13px] font-black text-emerald-300">✓ On today’s leaderboard as {name}!</p>}
      {result === 'not-better' && fixed > 0 && <p className="text-[12px] font-bold text-slate-400">Your earlier shift today is still your best on the board.</p>}
      {result === 'offline' && <p className="text-[12px] font-bold text-amber-300">Couldn’t reach the leaderboard (no internet?). Your best still counts on this phone.</p>}
      <ShiftBoard refresh={refresh} />
    </div>
  );
};
