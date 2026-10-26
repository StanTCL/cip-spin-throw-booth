import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowRight } from 'lucide-react';
import HoloCard, { CARD_RATIO, HoloCardHandle } from '../cards/HoloCard';
import { CardData } from '../cards/params';
import { drawEdition, EDITION_STYLE, result } from '../cards/edition';
import { randomRole, roleById, TRACKS } from '../cards/roles';
import { sfx } from '../throw/sfx';
import { nextSerial, rememberCard } from '../cards/booth';
import { queueCard } from '../cards/outbox';

// Cards already numbered and recorded (React may run effects twice in development).
const recorded = new WeakSet<object>();

/**
 * The career card reveal (plan: Rewards). The card arrives face-down with a glow in its
 * edition's colour (building anticipation, longer for rarer cards), spins, and lands
 * face-up. Rare and up get a light burst; Epic and Legendary also get confetti.
 * Then it drifts gently so the holographic shine shows. [ENTER] moves on to the claim.
 */

interface Props {
  card: CardData | null;
  accuracy: number;
  correct: number;
  questions: number;
  /** The player's name: their card goes to the big screen with it. */
  nickname?: string;
  onDrawn: (card: CardData) => void;
  onContinue: () => void;
}

type Step = 'glow' | 'spin' | 'shown';
const AUTO_CONTINUE_S = 25;

function useCardWidth(): number {
  const calc = () => Math.round(Math.min((window.innerHeight * 0.74) / CARD_RATIO, window.innerWidth * 0.42));
  const [w, setW] = useState(calc);
  useEffect(() => {
    const on = () => setW(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

const CardReveal: React.FC<Props> = ({ card, accuracy, correct, questions, nickname, onDrawn, onContinue }) => {
  // Draw the card once (role at random, edition from the result) and keep it in the session.
  const [fresh] = useState<CardData>(() =>
    card ?? {
      roleId: randomRole().id,
      edition: drawEdition(result(accuracy, correct, questions)),
      serial: 0,
      accuracy,
      correct,
      questions,
    },
  );
  const drawn = card ?? fresh;
  useEffect(() => {
    // Number the card and keep it in the session and the booth's recent list (once).
    if (card || recorded.has(fresh)) return;
    recorded.add(fresh);
    const numbered = { ...fresh, serial: nextSerial() };
    onDrawn(numbered);
    rememberCard(numbered);
    queueCard(numbered, nickname); // to the card database and the big screen, when there is one
  }, [card, fresh, onDrawn, nickname]);

  const ed = EDITION_STYLE[drawn.edition];
  const role = roleById(drawn.roleId);
  const track = TRACKS[role.track];
  const rare = drawn.edition === 'rare' || drawn.edition === 'epic' || drawn.edition === 'legendary';
  const big = drawn.edition === 'epic' || drawn.edition === 'legendary';
  const width = useCardWidth();
  const cardRef = useRef<HoloCardHandle>(null);
  const [step, setStep] = useState<Step>('glow');

  // The sequence: glow builds, the card spins, then lands face-up.
  useEffect(() => {
    let alive = true;
    sfx.riser(ed.buildUpMs);
    const t = window.setTimeout(async () => {
      if (!alive) return;
      setStep('spin');
      sfx.whoosh(500);
      await cardRef.current?.spin(ed.spins, 700 + 450 * ed.spins);
      if (!alive) return;
      setStep('shown');
      sfx.reveal(drawn.edition);
      if (big) {
        const colours = [ed.colour, ed.colour2, '#ffffff', track.colour];
        confetti({ particleCount: drawn.edition === 'legendary' ? 220 : 120, spread: 100, startVelocity: 45, origin: { x: 0.35, y: 0.45 }, colors: colours });
      }
    }, ed.buildUpMs);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // [ENTER] once the card is face-up; moves on by itself after a while.
  useEffect(() => {
    if (step !== 'shown') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    const id = window.setTimeout(onContinue, AUTO_CONTINUE_S * 1000);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(id);
    };
  }, [step, onContinue]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-white flex items-center justify-center">
      <style>{`
        @keyframes cip-aura { 0% { transform: scale(0.6); opacity: 0 } 100% { transform: scale(1.15); opacity: 1 } }
        @keyframes cip-pulse { 0%,100% { transform: scale(1); opacity: .85 } 50% { transform: scale(1.08); opacity: 1 } }
        @keyframes cip-rays { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
        @keyframes cip-burst { 0% { transform: scale(.3); opacity: 1 } 100% { transform: scale(2.4); opacity: 0 } }
        @keyframes cip-card-in { 0% { transform: translateY(40px) scale(.7); opacity: 0 } 100% { transform: none; opacity: 1 } }
        @keyframes cip-text-in { 0% { transform: translateY(16px); opacity: 0 } 100% { transform: none; opacity: 1 } }
      `}</style>
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '30px 30px' }}
      />

      <div className="relative flex flex-col lg:flex-row items-center gap-10 lg:gap-16 px-8">
        {/* Card with its edition aura */}
        <div className="relative flex items-center justify-center" style={{ width: width * 1.5, height: width * CARD_RATIO * 1.15 }}>
          <div
            className="absolute rounded-full pointer-events-none"
            style={{
              width: width * 1.5,
              height: width * 1.5,
              background: `radial-gradient(circle, ${ed.colour}cc 0%, ${ed.colour2}55 35%, transparent 70%)`,
              filter: 'blur(10px)',
              animation: `cip-aura ${ed.buildUpMs}ms ease-out forwards${step === 'shown' ? `, cip-pulse 2.4s ease-in-out ${ed.buildUpMs}ms infinite` : ''}`,
            }}
          />
          {rare && step === 'shown' && (
            <>
              <div
                className="absolute pointer-events-none"
                style={{
                  width: width * 2.2,
                  height: width * 2.2,
                  background: `repeating-conic-gradient(from 0deg, ${ed.colour}40 0deg 8deg, transparent 8deg 22deg)`,
                  maskImage: 'radial-gradient(circle, black 20%, transparent 65%)',
                  WebkitMaskImage: 'radial-gradient(circle, black 20%, transparent 65%)',
                  animation: 'cip-rays 30s linear infinite',
                }}
              />
              <div
                className="absolute rounded-full pointer-events-none"
                style={{ width: width, height: width, background: `radial-gradient(circle, #ffffff 0%, ${ed.colour} 30%, transparent 65%)`, animation: 'cip-burst 900ms ease-out forwards' }}
              />
            </>
          )}
          <div style={{ animation: 'cip-card-in 600ms cubic-bezier(.2,1.2,.4,1) both' }}>
            <HoloCard ref={cardRef} card={drawn} width={width} startFlipped idle={step === 'shown'} tapToFlip={step === 'shown'} />
          </div>
        </div>

        {/* Words */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-4 max-w-md min-w-0">
          {step !== 'shown' ? (
            <>
              <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs">Your reward</p>
              <p className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none pr-[0.15em]">
                Your IT career card…
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center lg:items-start gap-4" style={{ animation: 'cip-text-in 500ms ease-out both' }}>
              <span
                className="px-4 py-1.5 rounded-full text-sm font-black uppercase tracking-[0.2em] text-slate-900"
                style={{ background: `linear-gradient(135deg, ${ed.colour}, ${ed.colour2})` }}
              >
                {ed.name} card
              </span>
              <p className="text-slate-300 font-bold text-xl">You could be a…</p>
              <p className="text-5xl md:text-6xl font-black italic uppercase tracking-tighter leading-[0.95] pb-1 pr-[0.15em]" style={{ color: track.colour, filter: 'brightness(1.3)' }}>
                {role.name}
              </p>
              <p className="text-lg font-semibold text-slate-300">{role.does}</p>
              <p className="text-sm font-bold text-slate-500 uppercase tracking-[0.2em]">{track.diploma}</p>
              <button
                onClick={onContinue}
                className="mt-2 flex items-center gap-4 px-8 py-4 bg-red-600 hover:bg-red-500 rounded-2xl text-lg font-black uppercase italic tracking-tighter shadow-xl shadow-red-600/30 transition-all active:scale-95"
              >
                Take it home <ArrowRight className="w-5 h-5" />
                <span className="opacity-50 text-xs font-bold not-italic">[ENTER]</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CardReveal;
