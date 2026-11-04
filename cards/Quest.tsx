import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import HoloCard, { HoloCardHandle } from './HoloCard';
import { PASS_MARK, Question, quizFor } from './quiz';
import { roleById, TRACKS } from './roles';

/**
 * The home unlock quiz for one career: three questions, all three right unlocks its Explorer
 * card (with a spin reveal). Wrong answers show the right one, so every try teaches something;
 * a retry gets fresh questions.
 */

interface Props {
  roleId: number;
  onClose: () => void;
  onUnlocked: (roleId: number) => void;
}

const Quest: React.FC<Props> = ({ roleId, onClose, onUnlocked }) => {
  const role = roleById(roleId);
  const track = TRACKS[role.track];
  const [qs, setQs] = useState<Question[]>(() => quizFor(roleId));
  const [step, setStep] = useState(0); // 0..2 questions, 3 = result
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const cardRef = useRef<HoloCardHandle>(null);
  const passed = step === 3 && right >= PASS_MARK;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Unlocked: save it, then spin the new card face-up with a little confetti.
  useEffect(() => {
    if (!passed) return;
    onUnlocked(roleId);
    const t = window.setTimeout(async () => {
      await cardRef.current?.spin(2, 1400);
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.45 }, colors: ['#a5f3fc', '#22d3ee', '#f97316', '#ffffff'] });
    }, 350);
    return () => window.clearTimeout(t);
  }, [passed, roleId, onUnlocked]);

  const answer = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === qs[step].answer) setRight((n) => n + 1);
  };
  const next = () => {
    setPicked(null);
    setStep((s) => s + 1);
  };
  const retry = () => {
    setQs(quizFor(roleId));
    setStep(0);
    setPicked(null);
    setRight(0);
  };

  const q = step < 3 ? qs[step] : null;
  return (
    <div className="fixed inset-0 z-40 bg-slate-950 text-white overflow-y-auto">
      <div className="min-h-full max-w-md mx-auto px-4 pt-4 pb-8 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <button onClick={onClose} className="text-sm font-bold text-slate-400 active:text-white">
            ‹ Back
          </button>
          <div className="flex gap-1.5" aria-label={`Question ${Math.min(step + 1, 3)} of 3`}>
            {[0, 1, 2].map((i) => (
              <i key={i} className={`block w-8 h-1.5 rounded-full ${i < step ? 'bg-red-500' : i === step ? 'bg-white/60' : 'bg-white/15'}`} />
            ))}
          </div>
        </div>

        <div className="text-center">
          <p className="text-[11px] font-black uppercase tracking-[0.25em]" style={{ color: track.colour, filter: 'brightness(1.25)' }}>
            Unlock quiz · {track.abbr}
          </p>
          <h2 className="text-2xl font-black italic uppercase tracking-tight leading-none pr-[0.15em] pb-1 text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500">
            {role.name}
          </h2>
          {step < 3 && <p className="text-xs font-semibold text-slate-500">Get all 3 right to unlock the Explorer card</p>}
        </div>

        {q && (
          <div className="flex flex-col gap-3" key={step}>
            <p className="text-[11px] font-black uppercase tracking-[0.25em] text-slate-500">Question {step + 1} of 3</p>
            <p className="text-lg font-bold leading-snug">{q.prompt}</p>
            <div className="flex flex-col gap-2">
              {q.options.map((o, i) => {
                const isRight = i === q.answer;
                const state = picked === null ? 'idle' : isRight ? 'right' : i === picked ? 'wrong' : 'dim';
                return (
                  <button
                    key={o}
                    onClick={() => answer(i)}
                    disabled={picked !== null}
                    className={`text-left rounded-2xl border px-4 py-3 text-[15px] font-semibold leading-snug transition-colors ${
                      state === 'right'
                        ? 'border-emerald-400 bg-emerald-500/20 text-white'
                        : state === 'wrong'
                          ? 'border-red-500 bg-red-500/20 text-white'
                          : state === 'dim'
                            ? 'border-white/5 bg-white/[0.03] text-slate-500'
                            : 'border-white/10 bg-white/5 active:bg-white/10'
                    }`}
                  >
                    <span className="mr-2 font-black text-slate-400">{'ABCD'[i]}</span>
                    {o}
                    {state === 'right' && <span className="float-right text-emerald-300 font-black">✓</span>}
                    {state === 'wrong' && <span className="float-right text-red-300 font-black">✗</span>}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <>
                <p className={`rounded-xl px-3 py-2 text-sm leading-snug ${picked === q.answer ? 'bg-emerald-500/10 text-emerald-200' : 'bg-amber-500/10 text-amber-200'}`}>
                  <b>{picked === q.answer ? 'Correct! ' : 'Not quite. '}</b>
                  {q.explain}
                </p>
                <button onClick={next} className="py-3 rounded-2xl bg-orange-500 active:bg-orange-400 text-slate-950 text-sm font-black uppercase tracking-wider">
                  {step < 2 ? 'Next question' : 'See my result'}
                </button>
              </>
            )}
          </div>
        )}

        {step === 3 && passed && (
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-3xl font-black italic uppercase tracking-tight text-cyan-200">Unlocked!</p>
            <HoloCard ref={cardRef} card={{ roleId, edition: 'common', serial: 0, accuracy: 0, correct: 0, questions: 0 }} width={210} explorer startFlipped idle tapToFlip />
            <p className="text-sm text-slate-300">
              The <b className="text-white">{role.name}</b> Explorer card is in your set. Win it in a rarity edition by playing Spin &amp; Throw at the booth!
            </p>
            <div className="w-full flex gap-2">
              <button onClick={onClose} className="flex-1 py-3 rounded-2xl bg-orange-500 active:bg-orange-400 text-slate-950 text-sm font-black uppercase tracking-wider">
                See my set
              </button>
              <a href={`?x=${roleId}`} className="flex-1 py-3 rounded-2xl bg-white/10 active:bg-white/20 text-sm font-black uppercase tracking-wider text-center">
                Open the card
              </a>
            </div>
          </div>
        )}

        {step === 3 && !passed && (
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-5xl font-black tabular-nums">
              {right}
              <span className="text-slate-500">/3</span>
            </p>
            <p className="text-xl font-black">{right === 2 ? 'So close!' : 'Good try!'}</p>
            <p className="text-sm text-slate-400">You need all 3 to unlock it. Every try has new questions, and you've just learned the answers.</p>
            <div className="w-full flex gap-2">
              <button onClick={retry} className="flex-1 py-3 rounded-2xl bg-orange-500 active:bg-orange-400 text-slate-950 text-sm font-black uppercase tracking-wider">
                Try again
              </button>
              <button onClick={onClose} className="flex-1 py-3 rounded-2xl bg-white/10 active:bg-white/20 text-sm font-black uppercase tracking-wider">
                Later
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Quest;
