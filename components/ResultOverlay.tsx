import React from 'react';
import { Check, X, ArrowRight, Lightbulb } from 'lucide-react';
import ArcadeFace from './ArcadeFace';

interface ResultOverlayProps {
  result: {
    isCorrect: boolean;
    correctAnswer: string;
    explanation: string;
  };
  onContinue: () => void;
  theme?: 'dark' | 'light' | 'transparent';
}

const formatRichText = (text: string, isLight: boolean) => {
  if (!text) return null;
  let formatted = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
  formatted = formatted.replace(/\[(.*?)\]\((.*?)\)/g, `<a href="$2" target="_blank" class="${isLight ? 'text-blue-600' : 'text-blue-400'} hover:underline decoration-blue-400/50">$1</a>`);
  formatted = formatted.replace(/^\s*-\s+(.*)/gm, '<li class="ml-4 list-disc">$1</li>');
  return formatted.split('\n').map((line, i) => (
    <p key={i} dangerouslySetInnerHTML={{ __html: line }} className="mb-1 md:mb-4 last:mb-0" />
  ));
};

const ResultOverlay: React.FC<ResultOverlayProps> = ({ result, onContinue, theme }) => {
  // Continue dips when [ENTER] / OK is pressed (the wheel handles the key itself).
  const [pressed, setPressed] = React.useState(false);
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => e.key === 'Enter' && setPressed(true);
    const up = (e: KeyboardEvent) => e.key === 'Enter' && setPressed(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);
  const isLight = theme === 'light';
  const isTransparent = theme === 'transparent';

  return (
    <div className={`fixed inset-0 z-[60] flex items-center justify-center p-3 md:p-6 ${isLight ? 'bg-white/95' : isTransparent ? 'bg-black/60' : 'bg-slate-950/90'} backdrop-blur-2xl animate-in fade-in duration-300`}>
      <div className="relative w-full max-w-4xl text-center flex flex-col gap-3 md:gap-10 animate-in slide-in-from-bottom-12 duration-500 overflow-y-auto max-h-[100dvh] py-4">
        
        <div className="flex flex-col items-center">
          {/* The same arcade-button look as SPIN, smaller: green ✓ or red ✗, popping in */}
          <div className="relative w-14 h-14 md:w-24 md:h-24 mb-3 md:mb-6" style={{ animation: 'result-pop 520ms cubic-bezier(.2,.9,.3,1.35) both' }}>
            <style>{'@keyframes result-pop { 0% { transform: scale(.2) rotate(-25deg); opacity: 0 } 70% { transform: scale(1.12) rotate(4deg); opacity: 1 } 100% { transform: scale(1) rotate(0) } }'}</style>
            <ArcadeFace colour={result.isCorrect ? 'green' : 'red'} depth={11} unit={0.45} glow chrome={isLight ? '#cbd5e1' : '#475569'}>
              {result.isCorrect ? (
                <Check className="w-6 h-6 md:w-10 md:h-10 text-white" strokeWidth={4} style={{ filter: 'drop-shadow(0 -1px 0 rgba(0,0,0,.45))' }} />
              ) : (
                <X className="w-6 h-6 md:w-10 md:h-10 text-white" strokeWidth={4} style={{ filter: 'drop-shadow(0 -1px 0 rgba(0,0,0,.45))' }} />
              )}
            </ArcadeFace>
          </div>
          <h2
            className={`text-3xl md:text-8xl font-black italic tracking-tighter uppercase pr-[0.12em] pb-1 text-transparent bg-clip-text ${
              result.isCorrect ? 'bg-gradient-to-r from-red-500 via-orange-400 to-amber-300' : 'bg-gradient-to-r from-red-600 to-red-400'
            }`}
            style={{ filter: 'drop-shadow(0 6px 18px rgba(0,0,0,.45))' }}
          >
            {result.isCorrect ? 'Outstanding!' : 'Not Quite!'}
          </h2>
        </div>

        <div className={`${isLight ? 'bg-slate-50 border-slate-200' : isTransparent ? 'bg-white/10 border-white/10 shadow-xl' : 'bg-slate-900/50 border-slate-800'} border rounded-[1.5rem] md:rounded-[3rem] p-4 md:p-14 text-left shadow-inner`}>
          {!result.isCorrect && (
            <div className={`mb-4 md:mb-12 p-3 md:p-8 ${isLight ? 'bg-red-50 border-red-100' : 'bg-red-500/10 border-red-500/20'} border rounded-xl md:rounded-3xl`}>
              <p className={`${isLight ? 'text-red-600' : 'text-red-400'} text-[8px] md:text-base font-black uppercase tracking-[0.2em] mb-1 md:mb-4`}>Correct Answer</p>
              <p className={`text-base md:text-6xl font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>{result.correctAnswer}</p>
            </div>
          )}
          
          <div className="flex flex-col md:flex-row gap-3 md:gap-8">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1.5 md:mb-4">
                 <Lightbulb className={`w-3.5 h-3.5 ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
                 <p className={`${isLight ? 'text-slate-500' : 'text-slate-400'} text-[8px] md:text-base font-black uppercase tracking-[0.2em]`}>Did you know?</p>
              </div>
              <div className={`text-[12px] sm:text-sm md:text-3xl leading-snug font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'} tracking-tight`}>
                {formatRichText(result.explanation, isLight)}
              </div>
            </div>
          </div>
        </div>

        {/* Room below and around for the button's raised edge, shadow and glow (else they get cut off). */}
        <div className="flex flex-col items-center gap-3 pb-12 px-6">
          {/* Same CIP-orange arcade style as SPIN: it sinks when clicked or when [ENTER] is pressed. */}
          <button
            onClick={onContinue}
            onMouseDown={() => setPressed(true)}
            onMouseUp={() => setPressed(false)}
            onMouseLeave={() => setPressed(false)}
            className="group relative flex items-center justify-center gap-2 md:gap-4 px-10 md:px-16 py-3.5 md:py-6 rounded-2xl md:rounded-3xl text-white text-sm md:text-2xl font-black uppercase italic tracking-tighter mx-auto"
            style={{
              background: 'linear-gradient(180deg, #fb923c 0%, #f97316 40%, #dc2626 100%)',
              transform: `translateY(${pressed ? 6 : 0}px)`,
              boxShadow: pressed
                ? '0 2px 0 #9a3412, 0 4px 10px rgba(0,0,0,.5), inset 0 2px 0 rgba(255,255,255,.35)'
                : '0 8px 0 #9a3412, 0 9px 0 #7c2d12, 0 18px 30px rgba(0,0,0,.5), 0 0 40px rgba(249,115,22,.35), inset 0 2px 0 rgba(255,255,255,.4)',
              transition: 'transform 80ms ease-out, box-shadow 80ms ease-out',
              textShadow: '0 2px 0 rgba(124,45,18,.7)',
            }}
          >
            <span className="pr-[0.12em]">Continue</span>
            <ArrowRight className="w-4 h-4 md:w-8 md:h-8 group-hover:translate-x-2 transition-transform" />
            <span className="opacity-70 text-[10px] md:text-xs font-bold not-italic">[ENTER]</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResultOverlay;