import React, { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';

interface StagePlaceholderProps {
  eyebrow: string;
  title: string;
  body?: React.ReactNode;
  hint: string;
  /** Which build phase replaces this placeholder with the real screen. */
  builtIn: string;
  onContinue: () => void;
}

/** A stand-in screen for a stage that a later phase builds. Enter (the OK button) continues. */
const StagePlaceholder: React.FC<StagePlaceholderProps> = ({ eyebrow, title, body, hint, builtIn, onContinue }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-white flex items-center justify-center">
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '30px 30px' }}
      />
      <div className="relative w-full flex flex-col items-center text-center gap-6 px-8 max-w-4xl">
        <div className="flex items-center gap-3">
          <div className="h-[2px] w-8 bg-red-600 rounded-full" />
          <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs">{eyebrow}</p>
          <div className="h-[2px] w-8 bg-red-600 rounded-full" />
        </div>
        <h1 className="text-5xl md:text-7xl font-black italic uppercase tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none pb-2 pl-[0.05em] pr-[0.18em]">
          {title}
        </h1>
        {body && <div className="text-xl md:text-2xl font-bold text-slate-300 tracking-tight">{body}</div>}
        <button
          onClick={onContinue}
          className="mt-4 flex items-center gap-4 px-10 py-5 bg-red-600 hover:bg-red-500 rounded-2xl text-xl font-black uppercase italic tracking-tighter shadow-xl shadow-red-600/30 transition-all active:scale-95"
        >
          {hint} <ArrowRight className="w-6 h-6" />
          <span className="opacity-50 text-xs font-bold not-italic">[ENTER]</span>
        </button>
      </div>
      <div className="absolute bottom-6 right-6 px-4 py-2 rounded-full border border-white/10 bg-white/5 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">
        Placeholder · built in {builtIn}
      </div>
    </div>
  );
};

export default StagePlaceholder;
