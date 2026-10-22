import React, { useEffect } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';

interface DartsEarnedProps {
  darts: number;
  marks: boolean[];
  /** Seconds before moving on by itself; 0 = wait for OK. */
  autoContinueSeconds: number;
  onContinue: () => void;
}

/** A simple dart, pointing up-right. */
const Dart: React.FC<{ delay: number }> = ({ delay }) => (
  <svg
    viewBox="0 0 64 64"
    className="w-20 h-20 md:w-28 md:h-28 drop-shadow-[0_10px_30px_rgba(239,68,68,0.45)]"
    style={{ animation: `cip-pop 450ms cubic-bezier(0.2, 1.4, 0.4, 1) ${delay}ms both` }}
    aria-hidden="true"
  >
    <path d="M58 6 L44 12 L52 20 Z" fill="#e2e8f0" />
    <rect x="22" y="23" width="26" height="6" rx="3" transform="rotate(-45 35 26)" fill="#ef4444" />
    <rect x="16" y="32" width="14" height="4" rx="2" transform="rotate(-45 23 34)" fill="#94a3b8" />
    <path d="M6 58 L16 40 L24 48 Z" fill="#f59e0b" />
    <path d="M2 50 L14 38 L12 46 Z M14 62 L26 50 L18 52 Z" fill="#fb923c" />
  </svg>
);

/** End of Part 1: how many darts the quiz earned. */
const DartsEarned: React.FC<DartsEarnedProps> = ({ darts, marks, autoContinueSeconds, onContinue }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    const timer = autoContinueSeconds ? setTimeout(onContinue, autoContinueSeconds * 1000) : undefined;
    return () => {
      window.removeEventListener('keydown', onKey);
      if (timer) clearTimeout(timer);
    };
  }, [onContinue, autoContinueSeconds]);

  const correct = marks.filter(Boolean).length;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-white flex items-center justify-center">
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '30px 30px' }}
      />
      <div className="relative flex flex-col items-center text-center gap-7 px-8 max-w-5xl">
        <div className="flex items-center gap-3">
          <div className="h-[2px] w-8 bg-red-600 rounded-full" />
          <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs">Part 1 complete</p>
          <div className="h-[2px] w-8 bg-red-600 rounded-full" />
        </div>

        <div className="flex items-center gap-3">
          {marks.map((ok, i) => (
            <div
              key={i}
              className={`w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center ${ok ? 'bg-emerald-500 shadow-lg shadow-emerald-500/30' : 'bg-white/10'}`}
            >
              {ok ? <Check className="w-7 h-7 text-white" strokeWidth={3} /> : <X className="w-6 h-6 text-slate-400" strokeWidth={3} />}
            </div>
          ))}
        </div>

        <h1 className="text-5xl md:text-8xl font-black italic uppercase tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none pb-2">
          {darts} {darts === 1 ? 'dart' : 'darts'}!
        </h1>

        <div className="flex items-center gap-2 md:gap-4 min-h-[7rem]">
          {Array.from({ length: darts }, (_, i) => (
            <Dart key={i} delay={200 + i * 180} />
          ))}
        </div>

        <p className="text-xl md:text-2xl font-bold text-slate-300 tracking-tight">
          {correct === 0
            ? 'No correct answers this time, but everyone gets a dart. Now throw it with your hand!'
            : `${correct} correct ${correct === 1 ? 'answer' : 'answers'} = ${darts} ${darts === 1 ? 'dart' : 'darts'}. Now throw ${darts === 1 ? 'it' : 'them'} with your hand!`}
        </p>

        <div className="flex flex-col items-center gap-3">
          <button
            onClick={onContinue}
            className="flex items-center gap-4 px-10 py-5 bg-red-600 hover:bg-red-500 rounded-2xl text-xl font-black uppercase italic tracking-tighter shadow-xl shadow-red-600/30 transition-all active:scale-95"
          >
            Let's throw <ArrowRight className="w-6 h-6" />
            <span className="opacity-50 text-xs font-bold not-italic">OK</span>
          </button>
          {autoContinueSeconds > 0 && (
            <div className="w-56 h-1.5 rounded-full overflow-hidden bg-white/10">
              <div className="h-full rounded-full origin-left bg-white/60" style={{ animation: `cip-countdown ${autoContinueSeconds}s linear forwards` }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DartsEarned;
