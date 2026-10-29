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
/** A missed card's QR code, or a tick once a phone has collected it. */
const RecentQr: React.FC<{ link: string; word?: string }> = ({ link, word }) =>
  useCollected(word) ? (
    <div data-collected className="w-[100px] h-[100px] rounded-lg bg-slate-950 flex flex-col items-center justify-center gap-1">
      <span className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center text-xl font-black text-slate-950">✓</span>
      <span className="text-[11px] font-black uppercase text-white">Collected</span>
    </div>
  ) : (
    <QrCode text={link} size={100} />
  );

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
    <div className="flex flex-col items-start gap-2 rounded-3xl border border-white/10 bg-slate-900/85 backdrop-blur px-4 py-3">
      <p className="text-[11px] font-black uppercase tracking-[0.25em] text-slate-400">Missed your card? Scan it here</p>
      {!list.length && <p className="text-[11px] font-semibold text-slate-500 w-[220px]">The last few players' QR codes show here for a few minutes after their game.</p>}
      <div className="flex gap-3">
        {list.map((c) => {
          const ed = EDITION_STYLE[c.edition];
          const mins = Math.max(0, Math.round((Date.now() - c.at) / 60000));
          return (
            <div key={c.code} className="flex flex-col items-center gap-1 w-[112px]">
              <div className="p-1 rounded-xl" style={{ background: ed.colour }}>
                <RecentQr link={cardLink(c.code, siteUrl, words ? c.word : undefined)} word={words ? c.word : undefined} />
              </div>
              <span className="text-[11px] font-bold text-slate-200 text-center leading-tight line-clamp-2">{roleById(c.roleId).name}</span>
              <span className="text-[10px] font-semibold text-slate-400 tabular-nums text-center break-all leading-tight">
                {words && c.word ? displayWordCode(c.word) : formatCode(c.code)}
              </span>
              <span className="text-[10px] font-semibold text-slate-500">{mins ? `${mins} min ago` : 'just now'}</span>
            </div>
          );
        })}
      </div>
    </div>
    </Arrangeable>
    </div>
  );
};

export default RecentCards;
