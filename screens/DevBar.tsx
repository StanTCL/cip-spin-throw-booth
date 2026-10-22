import React, { useEffect, useState } from 'react';
import { useSession } from '../session/SessionContext';
import { STAGES } from '../session/session';
import { STORAGE_KEY } from '../constants';

/**
 * Developer menu, toggled with the ` key (top-left of the keyboard). The button
 * panel can't send that key, so visitors can't open it. Lets you jump between
 * stages, switch freeplay/challenge, and reload the bank from the project files.
 */
const DevBar: React.FC = () => {
  const { state, dispatch } = useSession();
  const [open, setOpen] = useState(false);
  const { session, config } = state;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '`') setOpen((o) => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!open) return null;

  const reloadFromFiles = () => {
    if (!window.confirm('Replace the question bank and layout saved in this browser with the project files (content/)? Export first if you want to keep your edits.')) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    window.location.reload();
  };

  const chip = 'px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors';

  return (
    <div
      className="fixed bottom-4 left-4 z-[1000] w-[min(92vw,560px)] rounded-2xl border border-white/10 bg-slate-900/95 backdrop-blur-xl p-4 text-white shadow-2xl font-sans"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-black uppercase tracking-[0.25em] text-red-400">Developer menu</p>
        <p className="text-[11px] text-slate-500">press ` to hide</p>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {STAGES.map((s) => (
          <button
            key={s}
            onClick={() => dispatch({ type: 'goto', stage: s })}
            className={`${chip} ${s === session.stage ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3 text-[12px] text-slate-300">
        <span className="text-slate-500">Mode</span>
        {(['freeplay', 'challenge'] as const).map((m) => (
          <button
            key={m}
            onClick={() => dispatch({ type: 'setMode', mode: m })}
            className={`${chip} ${config.mode === m ? 'bg-emerald-600 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`}
          >
            {m}
          </button>
        ))}
        <span className="ml-auto text-slate-400">
          {session.questionIds.length}/{config.questionsPerPlayer} answered · {session.correct} correct · players: {state.playersServed}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => dispatch({ type: 'reset' })} className={`${chip} bg-white/5 hover:bg-white/10`}>
          Reset session
        </button>
        <button onClick={reloadFromFiles} className={`${chip} bg-white/5 hover:bg-white/10`}>
          Reload content from project files
        </button>
      </div>
    </div>
  );
};

export default DevBar;
