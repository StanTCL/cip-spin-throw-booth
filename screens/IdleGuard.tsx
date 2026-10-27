import React, { useEffect, useRef, useState } from 'react';

/**
 * Booth idle reset: if nobody presses anything (or, during Pinch and Throw, no hand is in
 * view) for `seconds`, ask "Still playing?" with a short countdown; any button carries on,
 * otherwise the booth goes back to the start screen for the next player.
 * Only on the stages that would otherwise wait for ever (the wheel, the tutorial, the throw).
 */

interface Props {
  active: boolean;
  seconds: number; // 0 = off
  onTimeout: () => void;
  warnSeconds?: number;
}

const IdleGuard: React.FC<Props> = ({ active, seconds, onTimeout, warnSeconds = 10 }) => {
  const last = useRef(Date.now());
  const [left, setLeft] = useState<number | null>(null); // seconds left in the warning
  const warning = useRef(false);
  warning.current = left !== null;

  useEffect(() => {
    last.current = Date.now();
    setLeft(null);
  }, [active, seconds]);

  useEffect(() => {
    if (!active || !seconds) return;
    const seen = (e: Event) => {
      last.current = Date.now();
      if (warning.current) {
        // The press that answers "Still playing?" shouldn't also do something in the game.
        if (e.type === 'keydown' || e.type === 'pointerdown') {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        setLeft(null);
      }
    };
    window.addEventListener('keydown', seen, true);
    window.addEventListener('pointerdown', seen, true);
    window.addEventListener('cip-activity', seen);
    const id = window.setInterval(() => {
      if (document.querySelector('[data-staff-menu]')) {
        last.current = Date.now(); // staff are working: never reset under them
        return;
      }
      const idle = (Date.now() - last.current) / 1000;
      if (idle >= seconds + warnSeconds) {
        setLeft(null);
        last.current = Date.now();
        onTimeout();
      } else if (idle >= seconds) setLeft(Math.ceil(seconds + warnSeconds - idle));
    }, 250);
    return () => {
      window.removeEventListener('keydown', seen, true);
      window.removeEventListener('pointerdown', seen, true);
      window.removeEventListener('cip-activity', seen);
      window.clearInterval(id);
    };
  }, [active, seconds, warnSeconds, onTimeout]);

  if (left === null) return null;
  return (
    <div className="fixed inset-0 z-[900] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm text-white">
      <div className="flex flex-col items-center gap-5 text-center px-8">
        <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs">Spin &amp; Throw</p>
        <h2 className="text-5xl md:text-7xl font-black italic uppercase tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none pb-2 pr-[0.18em]">
          Still playing?
        </h2>
        <p className="text-xl font-bold text-slate-300">Press any button to carry on.</p>
        <div className="relative w-28 h-28 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
            <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="#dc2626"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 44}
              strokeDashoffset={2 * Math.PI * 44 * (1 - left / warnSeconds)}
              style={{ transition: 'stroke-dashoffset 250ms linear' }}
            />
          </svg>
          <span className="text-4xl font-black tabular-nums">{left}</span>
        </div>
        <p className="text-sm font-semibold text-slate-500">Otherwise the game goes back to the start for the next player.</p>
      </div>
    </div>
  );
};

export default IdleGuard;
