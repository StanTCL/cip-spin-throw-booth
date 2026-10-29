import React, { useEffect, useMemo } from 'react';
import { ArrowRight, Camera, Hand, PencilLine } from 'lucide-react';
import HoloCard from '../cards/HoloCard';
import QrCode from '../cards/QrCode';
import { CardData } from '../cards/params';
import { encodeCard, formatCode } from '../cards/code';
import { cardLink, RECENT_MINUTES, wordFor } from '../cards/booth';
import { storeKind } from '../cards/store';
import { displayWordCode } from '../cards/words';
import { EDITION_STYLE } from '../cards/edition';
import { roleById } from '../cards/roles';
import { useCollected } from '../cards/useCollected';

/**
 * Take your card home: a big QR code to the card website, and the card's code in large
 * letters for anyone without a phone to write down and type in later. Stays up for the
 * staff-chosen time (default 90 s) or until [ENTER]; the card also stays scannable from the
 * start screen for a while afterwards.
 */

interface Props {
  card: CardData;
  siteUrl: string;
  seconds: number; // 0 = until [ENTER]
  onDone: () => void;
}

const Claim: React.FC<Props> = ({ card, siteUrl, seconds, onDone }) => {
  const code = useMemo(() => encodeCard(card), [card]);
  // With the card database on, the easy word code (BRAVE-PENGUIN-42); otherwise the 9-character code.
  const word = useMemo(() => (storeKind() !== 'none' ? wordFor(card) : ''), [card]);
  const shown = word ? displayWordCode(word) : formatCode(code);
  const link = cardLink(code, siteUrl, word);
  const site = siteUrl.replace(/^https?:\/\//, '');
  const role = roleById(card.roleId);
  const ed = EDITION_STYLE[card.edition];
  const qr = Math.round(Math.min(window.innerHeight * 0.5, 380));
  // One card, one phone: once a phone has collected it, the QR code and code go away.
  const collected = useCollected(word);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    const id = seconds ? window.setTimeout(onDone, seconds * 1000) : undefined;
    return () => {
      window.removeEventListener('keydown', onKey);
      if (id) window.clearTimeout(id);
    };
  }, [seconds, onDone]);

  const Step = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
    <li className="flex items-start gap-3">
      <span className="flex-shrink-0 w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-red-400">{icon}</span>
      <span className="pt-1.5 text-lg font-bold text-slate-200 leading-snug">{children}</span>
    </li>
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 text-white flex items-center justify-center">
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '30px 30px' }}
      />
      <div className="relative flex flex-col lg:flex-row items-center gap-10 lg:gap-14 px-8 max-w-6xl">
        {/* QR and code */}
        <div className="flex flex-col items-center gap-4">
          <div className="p-3 rounded-3xl" style={{ background: `linear-gradient(135deg, ${ed.colour}, ${ed.colour2})` }}>
            {collected ? (
              <div data-collected className="rounded-2xl bg-slate-950 flex flex-col items-center justify-center gap-3 text-center px-6" style={{ width: qr, height: qr }}>
                <span className="w-20 h-20 rounded-full bg-emerald-500 flex items-center justify-center text-5xl font-black text-slate-950">✓</span>
                <p className="text-3xl font-black italic uppercase tracking-tight text-white">Collected!</p>
                <p className="text-base font-semibold text-slate-300 leading-snug">This card is now on its owner's phone.</p>
              </div>
            ) : (
              <QrCode text={link} size={qr} />
            )}
          </div>
          {!collected && (
          <div className="text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.3em] text-slate-500">Your card code</p>
            <p className={`${word ? 'text-3xl xl:text-4xl tracking-[0.04em]' : 'text-4xl xl:text-5xl tracking-[0.08em]'} font-black tabular-nums whitespace-nowrap`}>{shown}</p>
          </div>
          )}
        </div>

        {/* Words */}
        <div className="flex flex-col gap-5 max-w-md min-w-0">
          <div>
            <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs">Your {ed.name} card</p>
            <h1 className="text-5xl font-black italic uppercase tracking-tighter leading-[0.95] pr-[0.15em] whitespace-nowrap text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 pb-1">
              Take it home!
            </h1>
            <div className="mt-3 inline-flex flex-col gap-0.5 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-2">
              <p className="text-lg font-black italic uppercase tracking-wide text-amber-300">✦ An adventure awaits ✦</p>
              <p className="text-sm font-semibold text-slate-300">On your phone: explore careers, reach goals and play Missions.</p>
            </div>
          </div>
          <ol className="flex flex-col gap-3">
            <Step icon={<Camera className="w-5 h-5" />}>Open your phone camera and point it at the code.</Step>
            <Step icon={<Hand className="w-5 h-5" />}>
              Tap the link. Your {role.name} card appears: tilt it and tap it to turn it over.
              {word && ' Your card is on the big screen too!'}
            </Step>
            <Step icon={<PencilLine className="w-5 h-5" />}>
              No phone? Write down <b className="text-white whitespace-nowrap">{shown}</b>
              {site ? (
                <>
                  {' '}and type it in at <b className="text-white">{site}</b> later.
                </>
              ) : (
                ' and ask us for the card website.'
              )}
            </Step>
          </ol>
          <div className="flex items-center gap-4">
            <button
              onClick={onDone}
              className="flex items-center gap-3 px-6 py-3 bg-red-600 hover:bg-red-500 rounded-2xl text-base font-black uppercase italic tracking-tighter shadow-lg shadow-red-600/30 transition-all active:scale-95"
            >
              Done <ArrowRight className="w-5 h-5" />
              <span className="opacity-50 text-xs font-bold not-italic">[ENTER]</span>
            </button>
            <p className="text-xs font-semibold text-slate-500 leading-snug">
              Missed it? Your card stays on the start screen for {RECENT_MINUTES} minutes.
            </p>
          </div>
          {seconds > 0 && (
            <div className="w-full h-1.5 rounded-full overflow-hidden bg-white/10">
              <div className="h-full rounded-full origin-left bg-white/50" style={{ animation: `cip-countdown ${seconds}s linear forwards` }} />
            </div>
          )}
        </div>

        {/* The card, small */}
        <div className="hidden xl:block">
          <HoloCard card={card} width={210} idle tapToFlip />
        </div>
      </div>
      {!siteUrl && (
        <p className="absolute bottom-4 right-6 text-[11px] font-bold text-amber-400/80">
          Testing link: the card website isn't set yet (staff menu → Card website)
        </p>
      )}
    </div>
  );
};

export default Claim;
