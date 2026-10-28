import React, { useEffect, useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import Wheel from '../components/Wheel';
import { ArcadePill } from '../components/ArcadeFace';
import { INITIAL_CONTENT, STORAGE_KEY } from '../constants';
import { GameContent } from '../types';

/**
 * The start screen: the title and "Press to start", with the booth's wheel beside it, turning
 * slowly and gently tilting in 3D (CSS only, so it costs the laptop almost nothing).
 * Enter (the OK button) starts.
 */

const CSS = `
@keyframes attract-tilt {
  0%   { transform: rotateX(10deg) rotateY(-14deg) translateY(0); }
  25%  { transform: rotateX(4deg)  rotateY(-4deg)  translateY(-8px); }
  50%  { transform: rotateX(8deg)  rotateY(10deg)  translateY(0); }
  75%  { transform: rotateX(14deg) rotateY(2deg)   translateY(6px); }
  100% { transform: rotateX(10deg) rotateY(-14deg) translateY(0); }
}
@keyframes attract-shadow {
  0%, 100% { transform: translateX(-4%) scaleX(1); opacity: .8; }
  50%      { transform: translateX(5%) scaleX(1.06); opacity: .65; }
}
@media (prefers-reduced-motion: reduce) { .attract-tilt, .attract-shadow { animation: none !important; } }
`;

function wheelLook(): Pick<GameContent, 'segments' | 'theme'> {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved?.segments?.length) return { segments: saved.segments, theme: saved.theme ?? 'transparent' };
  } catch {
    /* ignore */
  }
  return { segments: INITIAL_CONTENT.segments, theme: 'transparent' };
}

const STEP_ICONS = ['🎡', '🎯', '🃏'];

const AttractScreen: React.FC<{
  eyebrow: string;
  title: string;
  tagline?: string;
  body?: React.ReactNode;
  steps?: { word: string; what: string }[];
  hint: string;
  onContinue: () => void;
}> = ({
  eyebrow,
  title,
  tagline,
  body,
  steps,
  hint,
  onContinue,
}) => {
  const look = useMemo(wheelLook, []);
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
    <div className="relative w-full h-full overflow-hidden bg-slate-950 text-white flex items-center justify-center">
      <style>{CSS}</style>
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '30px 30px' }}
      />
      {/* Warm glow behind the wheel */}
      <div className="absolute right-[4%] top-1/2 -translate-y-1/2 w-[min(80vh,52vw)] aspect-square rounded-full pointer-events-none" style={{ background: 'radial-gradient(closest-side, rgba(249,115,22,.18), transparent)' }} />

      <div className="relative w-full h-full max-w-[1500px] grid grid-cols-1 md:grid-cols-[1fr_auto] items-center gap-6 px-10">
        <div className="relative flex flex-col items-center md:items-start text-center md:text-left gap-6 z-10">
          <div className="flex items-center gap-3">
            <div className="h-[2px] w-8 bg-red-600 rounded-full" />
            <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs">{eyebrow}</p>
            <div className="h-[2px] w-8 bg-red-600 rounded-full md:hidden" />
          </div>
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none pb-2 pl-[0.05em] pr-[0.18em]">
            {title}
          </h1>
          {tagline && <p className="-mt-3 text-2xl md:text-4xl font-black tracking-tight text-white">{tagline}</p>}
          {body && <div className="text-lg md:text-xl font-semibold text-slate-400 tracking-tight max-w-xl">{body}</div>}
          {/* The three parts at a glance: spin → throw → career card */}
          {steps && (
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              {steps.map((st, i) => (
                <React.Fragment key={st.word}>
                  {i > 0 && <span className="text-orange-400/80 text-2xl font-black leading-none">›</span>}
                  <span className="flex items-center gap-2.5 rounded-2xl border border-orange-400/30 bg-orange-500/10 pl-3 pr-4 py-2">
                    <span className="text-2xl leading-none">{STEP_ICONS[i] ?? '•'}</span>
                    <span className="flex flex-col leading-tight text-left">
                      <span className="text-base md:text-lg font-black uppercase italic tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-300 pr-1">{st.word}</span>
                      <span className="text-[11px] md:text-xs font-bold text-slate-400">{st.what}</span>
                    </span>
                  </span>
                </React.Fragment>
              ))}
            </div>
          )}
          <ArcadePill onClick={onContinue} className="mt-4 px-10 py-5 text-xl">
            {hint} <ArrowRight className="w-6 h-6" />
            <span className="opacity-70 text-xs font-bold not-italic">[ENTER]</span>
          </ArcadePill>
        </div>

        {/* The wheel, slowly turning and gently tilting */}
        <div className="relative hidden md:block w-[min(72vh,44vw)] aspect-square" style={{ perspective: '1400px' }}>
          <div
            className="attract-shadow absolute left-[8%] right-[8%] -bottom-[9%] h-[10%] rounded-[50%] pointer-events-none"
            style={{ background: 'radial-gradient(closest-side, rgba(0,0,0,.65), transparent)', filter: 'blur(8px)', animation: 'attract-shadow 14s ease-in-out infinite' }}
          />
          <div className="attract-tilt absolute inset-0" style={{ transformStyle: 'preserve-3d', animation: 'attract-tilt 14s ease-in-out infinite', willChange: 'transform' }}>
            <Wheel rotation={0} segments={look.segments} isSpinning={false} theme={look.theme} idle />
            {/* The wheel's pointer, like on the wheel screen */}
            <div className="absolute -top-[4%] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
              <div className="w-10 h-14 bg-red-600 rounded-b-3xl shadow-2xl shadow-red-600/50 flex items-center justify-center border-t-4 border-white/20">
                <div className="w-3 h-6 bg-white/30 rounded-full" />
              </div>
              <div className="w-4 h-4 bg-red-800 rotate-45 -mt-2 shadow-lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AttractScreen;
