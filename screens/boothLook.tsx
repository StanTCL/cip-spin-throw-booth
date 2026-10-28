import React from 'react';
import { DEFAULT_LOGO_URL, INITIAL_CONTENT, STORAGE_KEY } from '../constants';
import { resolveMedia } from '../lib/media';
import { AUTO_COLORS } from '../lib/segments';

/**
 * The wheel's look, shared with the other booth screens (the throw screen in particular) so
 * Part 1 and Part 2 feel like one game: the same logo and title, the wheel's colours and its
 * theme (dark, light or glass). Read from the wheel's saved settings; the wheel is unchanged.
 */

export type WheelTheme = 'dark' | 'light' | 'transparent';

export interface BoothLook {
  logoUrl: string;
  theme: WheelTheme;
  /** The wheel's segment colours, in order. */
  colours: string[];
}

export function readBoothLook(): BoothLook {
  let saved: { logoUrl?: string; theme?: WheelTheme; segments?: { color?: string }[] } | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    saved = null;
  }
  const segColours = (saved?.segments ?? INITIAL_CONTENT.segments).map((s) => s.color).filter((c): c is string => !!c);
  const colours = [...new Set(segColours)];
  return {
    logoUrl: resolveMedia(saved?.logoUrl || INITIAL_CONTENT.logoUrl || DEFAULT_LOGO_URL) || '',
    theme: saved?.theme ?? INITIAL_CONTENT.theme ?? 'dark',
    colours: colours.length >= 4 ? colours : AUTO_COLORS,
  };
}

/** The wheel's top-left header: SOI logo, "Common ICT Programme" and a small subtitle line. */
export const BoothHeader: React.FC<{ subtitle: string; look: BoothLook; right?: React.ReactNode }> = ({ subtitle, look, right }) => {
  const [logoOk, setLogoOk] = React.useState(true);
  return (
    <header className="relative z-10 flex items-start gap-4 px-8 pt-5 pb-2 min-w-0">
      {logoOk && look.logoUrl && (
        <img src={look.logoUrl} alt="School of Infocomm" onError={() => setLogoOk(false)} className="h-10 md:h-12 w-auto object-contain select-none flex-shrink-0" />
      )}
      <div className="min-w-0">
        <h1 className="text-2xl md:text-3xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none pb-0.5 select-none">
          Common ICT Programme
        </h1>
        <div className="mt-1.5 flex items-center gap-2 select-none">
          <div className="h-[2px] w-8 bg-red-600 rounded-full flex-shrink-0" />
          <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-[9px] md:text-[10px] truncate">{subtitle}</p>
        </div>
      </div>
      {right && <div className="ml-auto min-w-0">{right}</div>}
    </header>
  );
};

/** Glass panel styles that match the wheel's theme (CIP red-orange accents, like the wheel's hub and SPIN button). */
export function panelTone(theme: WheelTheme) {
  return theme === 'transparent'
    ? { panel: 'border border-white/10 bg-white/[0.04] backdrop-blur-xl', accent: 'orange', glow: 'rgba(249,115,22,0.4)', ring: 'border-white/20 bg-gradient-to-b from-orange-500 to-red-600' }
    : { panel: 'border border-white/10 bg-white/5 backdrop-blur-xl', accent: 'red', glow: 'rgba(220,38,38,0.45)', ring: 'border-slate-900 bg-red-600' };
}
