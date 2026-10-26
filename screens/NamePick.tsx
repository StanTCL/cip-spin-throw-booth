import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, PencilLine, RefreshCw } from 'lucide-react';
import { suggestNames } from '../cards/words';
import { nicknameProblem, tidyNickname } from '../cards/nickname';

/**
 * Before the wheel: every player gets a fun player name automatically (e.g. "Neon Falcon"),
 * which goes with their card to the big screen. No typing needed:
 *   [ENTER] play with this name   [A] give me another name   [D] type my own (keyboard)
 * If nobody presses anything, the game starts with the given name after a few seconds.
 */

interface Props {
  onNamed: (nickname: string) => void;
  autoStartSeconds?: number;
}

const NamePick: React.FC<Props> = ({ onNamed, autoStartSeconds = 12 }) => {
  const [name, setName] = useState(() => suggestNames(1)[0]);
  const [spin, setSpin] = useState(0); // re-runs the name animation
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const [left, setLeft] = useState(autoStartSeconds);
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  const go = (n: string) => {
    if (done.current) return;
    done.current = true;
    onNamed(n);
  };
  const another = () => {
    setName((old) => suggestNames(3).find((n) => n !== old) ?? old);
    setSpin((x) => x + 1);
    setLeft(autoStartSeconds);
  };
  const submitTyped = () => {
    const n = tidyNickname(typed);
    const why = nicknameProblem(n);
    if (why) setProblem(why);
    else go(n);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || done.current) return;
      const k = e.key.toLowerCase();
      if (typing) {
        if (k === 'escape') {
          setTyping(false);
          setProblem('');
          setLeft(autoStartSeconds);
        }
        return; // the text box handles the rest
      }
      if (k === 'enter') {
        e.preventDefault();
        go(name);
      } else if (k === 'a' || k === 'b' || k === 'c') {
        e.preventDefault();
        another();
      } else if (k === 'd') {
        e.preventDefault();
        setTyping(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (typing) window.setTimeout(() => input.current?.focus(), 30);
  }, [typing]);

  // Nobody pressing anything: start with the given name (not while someone is typing).
  useEffect(() => {
    if (typing || !autoStartSeconds) return;
    if (left <= 0) {
      go(name);
      return;
    }
    const id = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, typing, name, autoStartSeconds]);

  const keyChip = (k: string) => <span className="opacity-60 text-xs font-bold not-italic">[{k}]</span>;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-white flex items-center justify-center">
      <style>{'@keyframes name-in { 0% { transform: translateY(-30px) scale(.9); opacity: 0; filter: blur(6px) } 100% { transform: none; opacity: 1; filter: none } }'}</style>
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '30px 30px' }}
      />
      <div className="relative w-full flex flex-col items-center text-center gap-6 px-8 max-w-4xl">
        <div className="flex items-center gap-3">
          <div className="h-[2px] w-8 bg-red-600 rounded-full" />
          <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs">Your player name</p>
          <div className="h-[2px] w-8 bg-red-600 rounded-full" />
        </div>

        {!typing ? (
          <>
            <h1
              key={spin}
              className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none pb-2 pl-[0.05em] pr-[0.18em]"
              style={{ animation: 'name-in 450ms cubic-bezier(.2,.9,.3,1.2) both' }}
            >
              {name}
            </h1>
            <p className="text-xl md:text-2xl font-bold text-slate-300 tracking-tight">This name goes on the big screen with your career card.</p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
              <button
                onClick={() => go(name)}
                className="flex items-center gap-4 px-10 py-5 bg-red-600 hover:bg-red-500 rounded-2xl text-xl font-black uppercase italic tracking-tighter shadow-xl shadow-red-600/30 transition-all active:scale-95"
              >
                Let's play <ArrowRight className="w-6 h-6" /> {keyChip('ENTER')}
              </button>
              <button onClick={another} className="flex items-center gap-3 px-6 py-5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-lg font-black uppercase italic tracking-tighter">
                <RefreshCw className="w-5 h-5" /> Another name {keyChip('A')}
              </button>
              <button onClick={() => setTyping(true)} className="flex items-center gap-3 px-6 py-5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-lg font-black uppercase italic tracking-tighter">
                <PencilLine className="w-5 h-5" /> Type my own {keyChip('D')}
              </button>
            </div>
            {autoStartSeconds > 0 && <p className="text-sm font-semibold text-slate-500 tabular-nums">Starting in {left}s…</p>}
          </>
        ) : (
          <form
            className="w-full max-w-xl flex flex-col items-center gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              submitTyped();
            }}
          >
            <input
              ref={input}
              id="player-name"
              value={typed}
              maxLength={16}
              onChange={(e) => {
                setTyped(e.target.value);
                setProblem('');
              }}
              placeholder="Your nickname"
              autoComplete="off"
              spellCheck={false}
              className="w-full bg-slate-900 border-2 border-white/15 focus:border-red-500 outline-none rounded-2xl px-6 py-5 text-4xl font-black text-center text-white placeholder:text-slate-700"
            />
            {problem ? (
              <p className="text-lg font-bold text-amber-300">{problem}</p>
            ) : (
              <p className="text-base font-semibold text-slate-500">A nickname, not your full name · up to 16 letters</p>
            )}
            <div className="flex items-center gap-4">
              <button type="submit" className="flex items-center gap-3 px-8 py-4 bg-red-600 hover:bg-red-500 rounded-2xl text-lg font-black uppercase italic tracking-tighter shadow-xl shadow-red-600/30">
                That's me <ArrowRight className="w-5 h-5" /> {keyChip('ENTER')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTyping(false);
                  setLeft(autoStartSeconds);
                }}
                className="text-sm font-bold text-slate-400 hover:text-white"
              >
                Use {name} instead [ESC]
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default NamePick;
