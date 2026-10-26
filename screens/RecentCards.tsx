import React, { useEffect, useState } from 'react';
import QrCode from '../cards/QrCode';
import { cardLink, recentCards, RECENT_MINUTES, RecentCard } from '../cards/booth';
import { formatCode } from '../cards/code';
import { storeKind } from '../cards/store';
import { displayWordCode } from '../cards/words';
import { EDITION_STYLE } from '../cards/edition';
import { roleById } from '../cards/roles';

/**
 * On the start screen: the last few cards handed out (for RECENT_MINUTES), so a player who
 * walked away before scanning can come back and scan theirs while the next player starts.
 */
const RecentCards: React.FC<{ siteUrl: string }> = ({ siteUrl }) => {
  const [list, setList] = useState<RecentCard[]>(() => recentCards());
  useEffect(() => {
    const id = window.setInterval(() => setList(recentCards()), 20_000);
    return () => window.clearInterval(id);
  }, []);
  if (!list.length) return null;
  const words = storeKind() !== 'none';

  return (
    <div className="absolute left-6 bottom-6 flex flex-col items-start gap-2 rounded-3xl border border-white/10 bg-slate-900/80 backdrop-blur px-4 py-3">
      <p className="text-[11px] font-black uppercase tracking-[0.25em] text-slate-400">Missed your card? Scan it here</p>
      <div className="flex gap-3">
        {list.map((c) => {
          const ed = EDITION_STYLE[c.edition];
          const mins = Math.max(0, Math.round((Date.now() - c.at) / 60000));
          return (
            <div key={c.code} className="flex flex-col items-center gap-1 w-[112px]">
              <div className="p-1 rounded-xl" style={{ background: ed.colour }}>
                <QrCode text={cardLink(c.code, siteUrl, words ? c.word : undefined)} size={100} />
              </div>
              <span className="text-[11px] font-bold text-slate-200 text-center leading-tight line-clamp-2">{roleById(c.roleId).name}</span>
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                {words && c.word ? displayWordCode(c.word) : formatCode(c.code)} · {mins ? `${mins} min ago` : 'just now'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RecentCards;
