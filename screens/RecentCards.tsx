import React, { useEffect, useState } from 'react';
import QrCode from '../cards/QrCode';
import { cardLink, recentCards, RECENT_MINUTES, RecentCard } from '../cards/booth';
import { formatCode } from '../cards/code';
import { storeKind } from '../cards/store';
import { displayWordCode } from '../cards/words';
import { EDITION_STYLE } from '../cards/edition';
import { roleById } from '../cards/roles';
import { Arrangeable, useArrange } from './arrange';
import { useCollectedSet } from '../cards/useCollected';

/**
 * On the start screen: the last few cards handed out (for RECENT_MINUTES), so a player who
 * walked away before scanning can come back and scan theirs while the next player starts.
 */
/** One missed card: its QR code, career and code. */
const RecentItem: React.FC<{ c: RecentCard; siteUrl: string; words: boolean }> = ({ c, siteUrl, words }) => {
  const ed = EDITION_STYLE[c.edition];
  const mins = Math.max(0, Math.round((Date.now() - c.at) / 60000));
  return (
    <div className="flex flex-col items-center gap-1 min-w-[112px] max-w-[132px]">
      <div className="p-1 rounded-xl" style={{ background: ed.colour }}>
        <QrCode text={cardLink(c.code, siteUrl, words ? c.word : undefined)} size={100} />
      </div>
      <span className="text-[11px] font-bold text-slate-200 text-center leading-tight line-clamp-2">{roleById(c.roleId).name}</span>
      <span className="text-[10px] font-semibold text-slate-400 tabular-nums text-center whitespace-nowrap tracking-tight leading-tight">
        {words && c.word ? displayWordCode(c.word) : formatCode(c.code)}
      </span>
      <span className="text-[10px] font-semibold text-slate-500">{mins ? `${mins} min ago` : 'just now'}</span>
    </div>
  );
};

/** The word codes of these cards (stable order, for watching them). */
const recentWords = (list: RecentCard[]) => list.map((c) => c.word).filter((w): w is string => !!w);

const RecentCards: React.FC<{ siteUrl: string }> = ({ siteUrl }) => {
  const [list, setList] = useState<RecentCard[]>(() => recentCards());
  useEffect(() => {
    const id = window.setInterval(() => setList(recentCards()), 20_000);
    return () => window.clearInterval(id);
  }, []);
  const { arranging } = useArrange();
  const words = storeKind() !== 'none';
  // A card already collected on a phone has nothing left to scan: it leaves the box.
  const collected = useCollectedSet(words ? recentWords(list) : []);
  const waiting = list.filter((c) => !(words && c.word && collected.has(c.word)));
  // While arranging, show a stand-in so the box can be placed before any card is handed out.
  if (!waiting.length && !arranging) return null;

  // Bottom-right by default, clear of the title; staff can move and resize it
  // (staff menu → Arrange the start screen → "Missed card QR").
  return (
    <div className="absolute right-6 bottom-6 z-20">
    <Arrangeable id="start.recent" label="Missed card QR" origin="bottom right">
    <div className="w-min flex flex-col items-start gap-2 rounded-3xl border border-white/10 bg-slate-900/85 backdrop-blur px-4 py-3">
      <div className="whitespace-nowrap leading-tight">
        <p className="text-[12px] font-black uppercase tracking-[0.18em] text-slate-300">Missed your card?</p>
        <p className="text-[11px] font-semibold text-slate-500">Scan your QR here</p>
      </div>
      {!waiting.length && <p className="text-[11px] font-semibold text-slate-500 w-[180px] whitespace-normal">The last few players' QR codes show here for a few minutes, until they're collected.</p>}
      <div className="flex gap-3 self-center">
        {waiting.map((c) => (
          <RecentItem key={c.code} c={c} siteUrl={siteUrl} words={words} />
        ))}
      </div>
    </div>
    </Arrangeable>
    </div>
  );
};

export default RecentCards;
