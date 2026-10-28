import React, { useEffect, useRef } from 'react';
import { animate, stagger } from 'animejs';
import { ArrowRight } from 'lucide-react';
import { ArcadePill } from '../components/ArcadeFace';
import { Arrangeable, ArrangeBar } from './arrange';
import AnimeBackground from './AnimeBackground';

/**
 * The start screen: the title, tagline, steps and "Press to start" on the left, over a slowly
 * soft drifting colour background with anime.js-style motion (AnimeBackground: a rippling dot
 * grid and floating shapes). DOM + transforms only, so it is light on the laptop.
 * Enter (the OK button) starts.
 */

const CSS = `
@keyframes attract-tilt {
  0%   { transform: rotateX(10deg) rotateY(-14deg) translateY(0); }
  25%  { transform: rotateX(4deg)  rotateY(-4deg)  translateY(-8px); }
  50%  { transform: rotateX(8deg)  rotateY(10deg)  translateY(0); }
  75%  { transform: rotateX(14deg) rotateY(2deg)   translateY(6px); }
  100% { transform: rotateX(10deg) rotateY(-14deg) translateY(0); }
}
@keyframes attract-shadow {
  0%, 100% { transform: translateX(-4%) scaleX(1); opacity: .8; }
  50%      { transform: translateX(5%) scaleX(1.06); opacity: .65; }
}
@keyframes attract-blob-a { 0%,100% { transform: translate(0,0) scale(1); } 33% { transform: translate(12vw,8vh) scale(1.15); } 66% { transform: translate(-6vw,14vh) scale(.9); } }
@keyframes attract-blob-b { 0%,100% { transform: translate(0,0) scale(1); } 40% { transform: translate(-14vw,-6vh) scale(1.2); } 70% { transform: translate(6vw,-12vh) scale(.95); } }
@keyframes attract-blob-c { 0%,100% { transform: translate(0,0) scale(1.05); } 50% { transform: translate(10vw,-10vh) scale(.85); } }
@keyframes attract-blob-d { 0%,100% { transform: translate(0,0) scale(.9); } 50% { transform: translate(-10vw,10vh) scale(1.15); } }
@media (prefers-reduced-motion: reduce) { .attract-tilt, .attract-shadow, .attract-blob { animation: none !important; } }
`;


const STEP_ICONS = ['🎡', '🎯', '🃏'];

const AttractScreen: React.FC<{
  eyebrow: string;
  title: string;
  tagline?: string;
  body?: React.ReactNode;
  steps?: { word: string; what: string }[];
  hint: string;
  onContinue: () => void;
}> = ({
  eyebrow,
  title,
  tagline,
  body,
  steps,
  hint,
  onContinue,
}) => {
  // Entrance: the lines rise in one after another with a little spring (anime.js).
  const textRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const parts = textRef.current?.querySelectorAll('[data-enter]');
    if (!parts?.length || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const a = animate(parts, {
      y: [40, 0],
      opacity: [0, 1],
      duration: 900,
      delay: stagger(110, { start: 150 }),
      ease: 'outElastic(1, .8)',
    });
    return () => {
      a.revert();
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 text-white flex items-center justify-center">
      <style>{CSS}</style>
      {/* Fluid background: big soft colour clouds in the CIP colours (and a hint of the diploma
          colours) drifting slowly, like a lava lamp. Plain gradients moved with transforms, so cheap. */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {[
          { c: 'rgba(239,68,68,.22)', pos: 'left-[-15%] top-[-20%]', size: 'w-[55vw] h-[55vw]', anim: 'attract-blob-a 34s' },
          { c: 'rgba(249,115,22,.2)', pos: 'right-[-20%] bottom-[-30%]', size: 'w-[60vw] h-[60vw]', anim: 'attract-blob-b 40s' },
          { c: 'rgba(168,85,247,.12)', pos: 'left-[20%] bottom-[-35%]', size: 'w-[45vw] h-[45vw]', anim: 'attract-blob-c 46s' },
        ].map((b, i) => (
          <div
            key={i}
            className={`attract-blob absolute rounded-full ${b.pos} ${b.size}`}
            style={{ background: `radial-gradient(closest-side, ${b.c}, transparent 70%)`, animation: `${b.anim} ease-in-out infinite`, willChange: 'transform' }}
          />
        ))}
      </div>

      <AnimeBackground />
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '30px 30px' }}
      />

      {/* Everything is sized from one unit that follows the screen (the smaller of width and height,
          for a 16:9 screen), so the whole layout scales up or down together on any display.
          Staff can also move and resize the two parts (staff menu → Arrange the start screen). */}
      <div
        className="relative w-full h-full flex items-center justify-center"
        style={{ ['--u' as string]: 'min(1vw, 1.78vh)', gap: 'calc(var(--u) * 5)', padding: '0 calc(var(--u) * 4)' } as React.CSSProperties}
      >
        {/* Each line is its own part: staff can move and resize them one by one
            (staff menu → Arrange the start screen). */}
        <div ref={textRef} className="relative z-10 flex flex-col items-start text-left mr-auto" style={{ gap: 'calc(var(--u) * 1.6)', maxWidth: 'calc(var(--u) * 58)', marginLeft: 'calc(var(--u) * 4)' }}>
          <Arrangeable id="start.eyebrow" label="Programme name" origin="left center">
            <div data-enter className="flex items-center gap-3">
              <div className="h-[2px] rounded-full bg-red-600" style={{ width: 'calc(var(--u) * 2.4)' }} />
              <p className="text-slate-400 font-bold uppercase" style={{ fontSize: 'calc(var(--u) * 0.85)', letterSpacing: '0.3em' }}>{eyebrow}</p>
            </div>
          </Arrangeable>
          <Arrangeable id="start.title" label="Title" origin="left center">
            <h1
              data-enter
              className="font-black italic uppercase tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none pb-2 pl-[0.05em] pr-[0.18em]"
              style={{ fontSize: 'calc(var(--u) * 8.4)' }}
            >
              {title}
            </h1>
          </Arrangeable>
          {tagline && (
            <Arrangeable id="start.tagline" label="Tagline" origin="left center">
              <p data-enter className="font-bold tracking-tight text-slate-200" style={{ fontSize: 'calc(var(--u) * 1.9)', marginTop: 'calc(var(--u) * -0.8)' }}>
                {tagline}
              </p>
            </Arrangeable>
          )}
          {body && (
            <Arrangeable id="start.body" label="Description" origin="left center">
              <div data-enter className="font-medium text-slate-400 tracking-tight" style={{ fontSize: 'calc(var(--u) * 1.25)', maxWidth: 'calc(var(--u) * 42)' }}>
                {body}
              </div>
            </Arrangeable>
          )}
          {steps && (
            <Arrangeable id="start.steps" label="Steps" origin="left center">
              <div data-enter className="flex flex-col items-start" style={{ gap: 'calc(var(--u) * 0.35)', fontSize: 'calc(var(--u) * 1.0)' }}>
                {steps.map((st, i) => (
                  <span key={st.word} className="flex items-center" style={{ gap: '0.45em' }}>
                    <span className="leading-none opacity-80" style={{ fontSize: '1.15em' }}>{STEP_ICONS[i] ?? '•'}</span>
                    <span className="font-black uppercase tracking-wide text-orange-300/90">{st.word}</span>
                    <span className="font-medium text-slate-500">{st.what}</span>
                  </span>
                ))}
              </div>
            </Arrangeable>
          )}
          <Arrangeable id="start.button" label="Start button" origin="left center">
            <div data-enter style={{ fontSize: 'calc(var(--u) * 1.45)', marginTop: 'calc(var(--u) * 0.8)' }}>
              <ArcadePill onClick={onContinue} className="!gap-[0.6em]">
                <span className="flex items-center gap-[0.6em]" style={{ padding: '0.9em 1.8em' }}>
                  {hint} <ArrowRight style={{ width: '1.1em', height: '1.1em' }} />
                  <span className="opacity-70 font-bold not-italic" style={{ fontSize: '0.5em' }}>[ENTER]</span>
                </span>
              </ArcadePill>
            </div>
          </Arrangeable>
        </div>

      </div>
      <ArrangeBar screen="start screen" prefix="start." />
    </div>
  );
};

export default AttractScreen;
