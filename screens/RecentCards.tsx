import React, { useEffect, useState } from 'react';
import QrCode from '../cards/QrCode';
import { cardLink, recentCards, RECENT_MINUTES, RecentCard } from '../cards/booth';
import { formatCode } from '../cards/code';
import { storeKind } from '../cards/store';
import { displayWordCode } from '../cards/words';
import { EDITION_STYLE } from '../cards/edition';
import { roleById } from '../cards/roles';
import { Arrangeable, useArrange } from './arrange';
import { useCollected } from '../cards/useCollected';

/**
 * On the start screen: the last few cards handed out (for RECENT_MINUTES), so a player who
 * walked away before scanning can come back and scan theirs while the next player starts.
 */
/**
 * One missed card: its QR code, role and code. Once a phone has collected it, it shrinks to a
 * small "Collected" tag (nothing left to scan).
 */
const RecentItem: React.FC<{ c: RecentCard; siteUrl: string; words: boolean }> = ({ c, siteUrl, words }) => {
  const collected = useCollected(words ? c.word : undefined);
  const ed = EDITION_STYLE[c.edition];
  if (collected)
    return (
      <div data-collected className="flex flex-col items-center gap-0.5 w-[112px] rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-2 py-1.5">
        <span className="text-[11px] font-black uppercase text-emerald-300">✓ Collected</span>
        <span className="text-[10px] font-bold text-slate-300 text-center leading-tight line-clamp-1">{roleById(c.roleId).name}</span>
      </div>
    );
  const mins = Math.max(0, Math.round((Date.now() - c.at) / 60000));
  return (
    <div className="flex flex-col items-center gap-1 w-[112px]">
      <div className="p-1 rounded-xl" style={{ background: ed.colour }}>
        <QrCode text={cardLink(c.code, siteUrl, words ? c.word : undefined)} size={100} />
      </div>
      <span className="text-[11px] font-bold text-slate-200 text-center leading-tight line-clamp-2">{roleById(c.roleId).name}</span>
      <span className="text-[10px] font-semibold text-slate-400 tabular-nums text-center break-all leading-tight">
        {words && c.word ? displayWordCode(c.word) : formatCode(c.code)}
      </span>
      <span className="text-[10px] font-semibold text-slate-500">{mins ? `${mins} min ago` : 'just now'}</span>
    </div>
  );
};

const RecentCards: React.FC<{ siteUrl: string }> = ({ siteUrl }) => {
  const [list, setList] = useState<RecentCard[]>(() => recentCards());
  useEffect(() => {
    const id = window.setInterval(() => setList(recentCards()), 20_000);
    return () => window.clearInterval(id);
  }, []);
  const { arranging } = useArrange();
  // While arranging, show a stand-in so the box can be placed before any card is handed out.
  if (!list.length && !arranging) return null;
  const words = storeKind() !== 'none';

  // Bottom-right by default, clear of the title; staff can move and resize it
  // (staff menu → Arrange the start screen → "Missed card QR").
  return (
    <div className="absolute right-6 bottom-6 z-20">
    <Arrangeable id="start.recent" label="Missed card QR" origin="bottom right">
    <div className="w-min flex flex-col items-start gap-2 rounded-3xl border border-white/10 bg-slate-900/85 backdrop-blur px-4 py-3">
      <p className="min-w-[112px] text-[11px] font-black uppercase tracking-[0.2em] leading-snug text-slate-400">Missed your card? Scan it here</p>
      {!list.length && <p className="text-[11px] font-semibold text-slate-500 w-[220px]">The last few players' QR codes show here for a few minutes after their game.</p>}
      <div className="flex gap-3 items-end">
        {list.map((c) => (
          <RecentItem key={c.code} c={c} siteUrl={siteUrl} words={words} />
        ))}
      </div>
    </div>
    </Arrangeable>
    </div>
  );
};

export default RecentCards;
