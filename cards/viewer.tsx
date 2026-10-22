import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '../styles.css';
import HoloCard, { HoloCardHandle } from './HoloCard';
import { cardFromParams } from './params';
import { EDITION_STYLE } from './edition';
import { roleById, TRACKS } from './roles';

/**
 * The phone card page: what a player sees after scanning the QR code (Phase 7 links it to
 * their stored card; for now the card comes from the address). Drag to tilt, tap to turn
 * over, or tilt the phone itself after tapping "Tilt with your phone".
 */

function useWidth(): number {
  const calc = () => Math.round(Math.min(window.innerWidth * 0.86, window.innerHeight * 0.68 * (63 / 88), 460));
  const [w, setW] = useState(calc);
  useEffect(() => {
    const on = () => setW(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

const Viewer: React.FC = () => {
  const card = cardFromParams(new URLSearchParams(window.location.search));
  const role = roleById(card.roleId);
  const track = TRACKS[role.track];
  const ed = EDITION_STYLE[card.edition];
  const ref = useRef<HoloCardHandle>(null);
  const width = useWidth();
  const [gyro, setGyro] = useState<'off' | 'on' | 'unavailable'>('off');
  const hasMotion = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && window.matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    document.title = `${role.name} · ${ed.name} · My IT Career Card`;
  }, [role.name, ed.name]);

  return (
    <div className="min-h-[100dvh] w-full overflow-hidden bg-slate-950 text-white flex flex-col items-center justify-center gap-5 px-4 py-6">
      <div className="text-center">
        <p className="text-[11px] font-bold tracking-[0.3em] uppercase text-slate-500">CIP Spin &amp; Throw</p>
        <p className="text-xl font-black italic uppercase tracking-tight">My IT career card</p>
      </div>

      <div className="relative flex items-center justify-center">
        <div
          className="absolute rounded-full pointer-events-none"
          style={{ width: width * 1.3, height: width * 1.3, background: `radial-gradient(circle, ${ed.colour}66 0%, transparent 65%)`, filter: 'blur(8px)' }}
        />
        <HoloCard ref={ref} card={card} width={width} />
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={() => ref.current?.flip()} className="px-5 py-3 rounded-2xl bg-white/10 active:bg-white/20 text-sm font-black uppercase tracking-wider">
          Turn over
        </button>
        {hasMotion && gyro !== 'unavailable' && (
          <button
            onClick={async () => {
              if (gyro === 'on') return;
              const ok = await ref.current?.enableGyro();
              setGyro(ok ? 'on' : 'unavailable');
            }}
            className={`px-5 py-3 rounded-2xl text-sm font-black uppercase tracking-wider ${gyro === 'on' ? 'bg-emerald-500/25 text-emerald-200' : 'bg-red-600 active:bg-red-500'}`}
          >
            {gyro === 'on' ? 'Tilting with phone' : 'Tilt with your phone'}
          </button>
        )}
      </div>
      <p className="text-xs text-slate-500 text-center">
        Drag the card to tilt it · tap it to turn it over
        {gyro === 'unavailable' && <><br />Phone tilt isn't available here (it needs the secure link from the QR code).</>}
      </p>
      <p className="text-xs font-semibold text-center" style={{ color: track.colour }}>
        {track.name}
      </p>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Viewer />
  </React.StrictMode>,
);
