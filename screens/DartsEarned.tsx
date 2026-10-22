import React, { useEffect, useId } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';

interface DartsEarnedProps {
  darts: number;
  marks: boolean[];
  /** Seconds before moving on by itself; 0 = wait for OK. */
  autoContinueSeconds: number;
  onContinue: () => void;
}

/** A steel-tip dart seen from the side, point up: needle point, gripped barrel, shaft, kite flights. */
const Dart: React.FC<{ delay: number; tilt: number }> = ({ delay, tilt }) => {
  const id = useId().replace(/:/g, '');
  return (
    <div style={{ animation: `cip-pop 450ms cubic-bezier(0.2, 1.4, 0.4, 1) ${delay}ms both` }}>
      <svg
        viewBox="0 0 40 130"
        className="h-36 md:h-52 w-auto drop-shadow-[0_10px_24px_rgba(239,68,68,0.35)]"
        style={{ transform: `rotate(${tilt}deg)` }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`steel${id}`} x1="0" x2="1">
            <stop offset="0" stopColor="#94a3b8" />
            <stop offset="0.45" stopColor="#f8fafc" />
            <stop offset="1" stopColor="#64748b" />
          </linearGradient>
          <linearGradient id={`barrel${id}`} x1="0" x2="1">
            <stop offset="0" stopColor="#475569" />
            <stop offset="0.4" stopColor="#cbd5e1" />
            <stop offset="1" stopColor="#334155" />
          </linearGradient>
          <linearGradient id={`flight${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f59e0b" />
            <stop offset="0.5" stopColor="#f97316" />
            <stop offset="1" stopColor="#dc2626" />
          </linearGradient>
        </defs>
        {/* flights (two side-on, one edge-on) */}
        <path d="M18.6 84 L4 110 L5.5 127 L18.6 123 Z" fill={`url(#flight${id})`} />
        <path d="M21.4 84 L36 110 L34.5 127 L21.4 123 Z" fill={`url(#flight${id})`} />
        <path d="M18.6 84 L8 104 M21.4 84 L32 104" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
        <rect x="19" y="83" width="2" height="43" rx="1" fill="#991b1b" />
        {/* shaft */}
        <rect x="18.2" y="57" width="3.6" height="30" rx="1.2" fill="#e2e8f0" />
        <rect x="18.2" y="57" width="1.2" height="30" fill="#ffffff" fillOpacity="0.5" />
        {/* barrel with grip rings */}
        <path d="M17.2 24 L22.8 24 L25.2 31 L25.2 52 L23.6 58 L16.4 58 L14.8 52 L14.8 31 Z" fill={`url(#barrel${id})`} />
        {[34, 38, 42, 46, 50].map((y) => (
          <rect key={y} x="14.8" y={y} width="10.4" height="1.4" fill="#1e293b" fillOpacity="0.55" />
        ))}
        {/* steel point */}
        <path d="M20 1 L21.5 24 L18.5 24 Z" fill={`url(#steel${id})`} />
      </svg>
    </div>
  );
};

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

        <h1 className="text-5xl md:text-8xl font-black italic uppercase tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none pb-2 pl-[0.05em] pr-[0.18em]">
          {darts} {darts === 1 ? 'dart' : 'darts'}!
        </h1>

        <div className="flex items-end gap-3 md:gap-6 min-h-[9rem] md:min-h-[13rem]">
          {Array.from({ length: darts }, (_, i) => (
            <Dart key={i} delay={200 + i * 180} tilt={(i - (darts - 1) / 2) * 6} />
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
            <span className="opacity-50 text-xs font-bold not-italic">[ENTER]</span>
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
