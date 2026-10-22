import React from 'react';
import { Check, X, ArrowRight, Lightbulb } from 'lucide-react';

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
  const isLight = theme === 'light';
  const isTransparent = theme === 'transparent';

  return (
    <div className={`fixed inset-0 z-[60] flex items-center justify-center p-3 md:p-6 ${isLight ? 'bg-white/95' : isTransparent ? 'bg-black/60' : 'bg-slate-950/90'} backdrop-blur-2xl animate-in fade-in duration-300`}>
      <div className="relative w-full max-w-4xl text-center flex flex-col gap-3 md:gap-10 animate-in slide-in-from-bottom-12 duration-500 overflow-y-auto max-h-[100dvh] py-4">
        
        <div className="flex flex-col items-center">
          <div className={`w-14 h-14 md:w-32 md:h-32 rounded-full flex items-center justify-center mb-2 md:mb-6 shadow-2xl ${result.isCorrect ? 'bg-emerald-500 shadow-emerald-500/40' : 'bg-red-500 shadow-red-500/40'}`}>
            {result.isCorrect ? <Check className="w-7 h-7 md:w-16 md:h-16 text-white" strokeWidth={3} /> : <X className="w-7 h-7 md:w-16 md:h-16 text-white" strokeWidth={3} />}
          </div>
          <h2 className={`text-2xl md:text-8xl font-black italic tracking-tighter uppercase ${result.isCorrect ? (isLight ? 'text-emerald-600' : 'text-emerald-400') : (isLight ? 'text-red-600' : 'text-red-400')}`}>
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

        <div className="flex flex-col items-center gap-3">
          <button onClick={onContinue} className={`group flex items-center justify-center gap-2 md:gap-4 px-8 md:px-16 py-3.5 md:py-6 ${isLight ? 'bg-slate-900 text-white hover:bg-black' : 'bg-white text-slate-950 hover:bg-slate-200'} rounded-xl md:rounded-3xl text-sm md:text-2xl font-black uppercase italic tracking-tighter transition-all active:scale-95 mx-auto shadow-2xl`}>
            Continue
            <ArrowRight className="w-4 h-4 md:w-8 md:h-8 group-hover:translate-x-2 transition-transform" />
            <span className="opacity-40 text-[10px] font-bold">[ENTER]</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResultOverlay;