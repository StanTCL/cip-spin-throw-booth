import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { ArrowRight, SkipForward, ImageIcon, WifiOff, Move, Eye } from 'lucide-react';
import { Question, QuestionType } from '../types';
import { resolveMedia, isLocalMedia } from '../lib/media';

interface QuestionModalProps {
  question: Question;
  onAnswer: (answer: string) => void;
  onSkip: () => void;
  onUpdateQuestion?: (id: string, updates: Partial<Question>) => void;
  theme?: 'dark' | 'light' | 'transparent';
  isInline?: boolean; // Used for preview mode
  // Passed by App.tsx but not used yet; declared so the project type-checks.
  qZoom?: number;
  oZoom?: number;
  onUpdateZoom?: (type: 'q' | 'o', zoom: number) => void;
}

const QuestionModal: React.FC<QuestionModalProps> = ({ 
  question, 
  onAnswer, 
  onSkip, 
  onUpdateQuestion,
  theme, 
  isInline 
}) => {
  const [inputValue, setInputValue] = useState('');
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [imageError, setImageError] = useState(false);
  const isLight = theme === 'light';
  const isTransparent = theme === 'transparent';

  // Dragging state for image position adjustment
  const [isDragging, setIsDragging] = useState(false);
  const [currentPos, setCurrentPos] = useState(question.imagePosition || { x: 50, y: 50 });
  const dragRef = useRef<{ startX: number; startY: number; startPosX: number; startPosY: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync internal position state if the question prop changes externally
  useEffect(() => {
    if (question.imagePosition) {
      setCurrentPos(question.imagePosition);
    }
  }, [question.imagePosition]);

  useEffect(() => {
    const handleStatus = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);
    return () => {
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
    };
  }, []);

  // Choosing an answer: ◀ / ▶ (or ▲ / ▼, a joystick, or the panel's left / right buttons) move
  // the highlight; A–D jump to that answer; ENTER (the OK button) confirms the highlighted one.
  // Nothing is highlighted at first, so a stray ENTER can't answer by accident.
  const [sel, setSel] = useState<number | null>(null);
  const [locked, setLocked] = useState<number | null>(null);
  const optionCount = question.options?.length ?? 0;
  // Fit: shrink the question and answers a step at a time until everything fits (down to 60%),
  // so long answers never get cut off. Starts again for each question and when the window resizes.
  const scrollRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  useEffect(() => {
    setFit(1);
    const onResize = () => setFit(1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [question.id, question.text, question.options]);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || fit <= 0.6) return;
    if (el.scrollHeight > el.clientHeight + 2) setFit((f) => Math.max(0.6, +(f - 0.06).toFixed(2)));
  });
  useEffect(() => {
    setSel(null);
    setLocked(null);
  }, [question.id]);
  const confirm = (i: number) => {
    if (isInline || locked !== null || !question.options?.[i]) return;
    setSel(i);
    setLocked(i);
    // A short "locked in" flash, then the answer.
    window.setTimeout(() => onAnswer(question.options![i]), 220);
  };
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isInline || question.type !== QuestionType.MCQ || !optionCount || locked !== null) return;
      const key = e.key.toLowerCase();
      const step = key === 'arrowright' || key === 'arrowdown' ? 1 : key === 'arrowleft' || key === 'arrowup' ? -1 : 0;
      if (step) {
        e.preventDefault();
        setSel((v) => (v === null ? (step > 0 ? 0 : optionCount - 1) : (v + step + optionCount) % optionCount));
        return;
      }
      const keyMap: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5 };
      if (key in keyMap && keyMap[key] < optionCount) {
        e.preventDefault();
        setSel(keyMap[key]);
        return;
      }
      if (key === 'enter' && sel !== null) {
        e.preventDefault();
        e.stopPropagation();
        confirm(sel);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Drag Handlers for Image Positioning
  const handlePointerDown = (e: React.PointerEvent) => {
    if (!isInline || !shouldShowImage) return;
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPosX: currentPos.x,
      startPosY: currentPos.y
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !dragRef.current || !containerRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    
    const rect = containerRef.current.getBoundingClientRect();
    const sensitivityX = 100 / rect.width;
    const sensitivityY = 100 / rect.height;

    const nextX = Math.max(0, Math.min(100, dragRef.current.startPosX - dx * sensitivityX * 0.5));
    const nextY = Math.max(0, Math.min(100, dragRef.current.startPosY - dy * sensitivityY * 0.5));
    
    setCurrentPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    if (onUpdateQuestion) {
      onUpdateQuestion(question.id, { imagePosition: currentPos });
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isInline) return;
    if (!inputValue.trim() && question.type === QuestionType.TEXT) return;
    onAnswer(inputValue);
  };

  // Use the downloaded copy when there is one; it shows even with Wi-Fi off.
  const imageSrc = resolveMedia(question.imageUrl);
  const shouldShowImage = imageSrc && (isLocalMedia(imageSrc) || !isOffline) && !imageError;
  const positionClass = isInline ? 'absolute inset-0 z-0' : 'fixed inset-0 z-50';

  return (
    <div className={`${positionClass} flex items-center justify-center p-0 ${isLight ? 'bg-white/95' : isTransparent ? 'bg-black/40' : 'bg-slate-950/95'} backdrop-blur-3xl animate-in fade-in duration-300`}>
      <div className={`relative w-full max-w-[98vw] h-full ${isInline ? 'md:h-full' : 'md:h-[96vh]'} flex flex-col md:flex-row ${isLight ? 'bg-white border-slate-200 shadow-2xl' : isTransparent ? 'bg-white/10 border-white/20 shadow-2xl' : 'bg-slate-900 border-slate-800 shadow-2xl'} border rounded-3xl md:rounded-[3rem] overflow-hidden`}>
        
        {/* Left Side: Image (38% on desktop) */}
        {shouldShowImage && (
          <div 
            ref={containerRef}
            className={`relative w-full md:w-[38%] h-48 md:h-full flex-shrink-0 animate-in slide-in-from-left duration-500 overflow-hidden select-none ${isInline ? 'cursor-move' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            <img 
              src={imageSrc}
              className="w-full h-full object-cover transition-none pointer-events-none" 
              style={{ objectPosition: `${currentPos.x}% ${currentPos.y}%` }}
              alt="Visual Prompt" 
              onError={() => setImageError(true)}
            />
            
            {isInline && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity pointer-events-none">
                <div className="bg-black/80 backdrop-blur-md px-6 py-3 rounded-full border border-white/20 flex items-center gap-3 shadow-2xl">
                  <Move className="w-5 h-5 text-white" />
                  <span className="text-xs font-black uppercase text-white tracking-widest">Move Crop</span>
                </div>
              </div>
            )}
            
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
          </div>
        )}

        {/* Right Side: Question Content (62% on desktop) */}
        <div className="flex-1 flex flex-col p-6 md:p-8 lg:p-12 min-h-0 overflow-hidden">
          <div className="flex items-center justify-between mb-4 md:mb-6">
            <div className="flex items-center gap-4">
              {isInline && (
                <div className="flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full text-blue-400 text-[10px] font-black uppercase">
                  <Eye className="w-3.5 h-3.5" /> Live Preview
                </div>
              )}
              <span className={`text-[10px] md:text-xs font-black uppercase tracking-[0.5em] ${isLight ? 'text-slate-400' : 'text-slate-500'}`}>
                {question.type === QuestionType.MCQ ? '• Objective' : '• System Input'}
              </span>
              {isOffline && (
                <div className="flex items-center gap-2 px-3 py-1 bg-orange-500/10 border border-orange-500/20 rounded-full text-orange-500 text-[10px] font-black uppercase">
                  <WifiOff className="w-3 h-3" /> Offline
                </div>
              )}
            </div>
            {!isInline && (
              <button onClick={onSkip} className="flex items-center gap-3 text-xs md:text-sm font-black uppercase hover:text-red-500 transition-all active:scale-90">
                <SkipForward className="w-4 h-4" /> Skip <span className="opacity-40 text-[10px] font-bold">[ESC]</span>
              </button>
            )}
          </div>

          <div className="flex-1 flex flex-col min-h-0">
            <h2 style={{ fontSize: `calc(${fit} * clamp(1.25rem, 2.6vw, 2.25rem))` }} className={`font-black mb-4 md:mb-6 tracking-tight leading-snug ${isLight ? 'text-slate-900' : 'text-white'} drop-shadow-sm`}>
              {question.text || "New Question"}
            </h2>

            <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-hide pb-4 -mx-2">
              {question.type === QuestionType.MCQ ? (
                <>
                <div className={`grid gap-3 md:gap-4 p-2 ${optionCount > 2 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
                  {(question.options || []).map((opt, idx) => {
                    const on = sel === idx;
                    const done = locked === idx;
                    return (
                    <button
                      key={idx}
                      ref={(el) => {
                        // Keep the highlighted answer in view when there are many long ones.
                        if (el && on) el.scrollIntoView({ block: 'nearest' });
                      }}
                      onClick={() => confirm(idx)}
                      onMouseEnter={() => !isInline && locked === null && setSel(idx)}
                      aria-pressed={on}
                      style={{ padding: `${Math.round(12 + 8 * fit)}px` }} className={`group flex items-center gap-4 min-w-0 h-full text-left rounded-2xl border-2 md:border-4 transition-[background-color,border-color,box-shadow,transform] duration-150 ${isInline ? 'cursor-default' : 'active:scale-[0.98]'} ${
                        done
                          ? 'bg-red-600 border-red-500 shadow-[0_0_0_4px_rgba(239,68,68,.35)]'
                          : on
                            ? isLight ? 'bg-white border-red-500 shadow-[0_0_0_4px_rgba(239,68,68,.25)]' : 'bg-white/10 border-red-500 shadow-[0_0_0_4px_rgba(239,68,68,.3)]'
                            : isLight ? 'bg-slate-50 border-slate-100' : 'bg-white/5 border-white/5'
                      }`}
                    >
                      <span className={`w-10 h-10 md:w-14 md:h-14 flex-shrink-0 rounded-full flex items-center justify-center font-black text-lg md:text-2xl border-2 md:border-4 transition-colors ${
                        on || done ? 'bg-red-600 border-red-600 text-white' : isLight ? 'border-orange-300 text-orange-600' : 'border-orange-500/50 text-orange-300 bg-orange-500/10'
                      }`}>
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span style={{ fontSize: `calc(${fit} * clamp(1.05rem, 1.75vw, 1.5rem))` }} className={`flex-1 min-w-0 break-words font-black tracking-tight leading-snug py-0.5 ${done ? 'text-white' : isLight ? 'text-slate-800' : 'text-slate-100'}`}>
                        {opt || `[Option ${String.fromCharCode(65 + idx)}]`}
                      </span>
                    </button>
                    );
                  })}
                </div>
                {!isInline && (
                  <p className={`mt-3 px-2 text-xs md:text-sm font-bold uppercase tracking-[0.2em] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    <span className="text-red-500">◀ ▶</span> choose · <span className="text-red-500">[ENTER]</span> {sel === null ? 'confirm' : `confirm ${String.fromCharCode(65 + sel)}`}
                  </p>
                )}
                </>
              ) : (
                <div className="space-y-6 md:space-y-8">
                   <div className="relative">
                     <input
                      disabled={isInline}
                      autoFocus={!isInline}
                      type="text"
                      value={isInline ? (Array.isArray(question.answer) ? question.answer[0] : (question.answer || 'Answer Content')) : inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.stopPropagation(); // CRITICAL: Stop propagation to prevent global Enter listener from firing
                          e.preventDefault();
                          handleSubmit();
                        }
                      }}
                      placeholder={isInline ? "" : "Identify sequence..."}
                      className={`w-full p-6 md:p-10 lg:p-12 text-xl md:text-4xl lg:text-5xl font-black rounded-2xl md:rounded-[2.5rem] border-4 md:border-8 outline-none transition-all ${isLight ? 'bg-slate-50 border-slate-100 focus:border-red-600 shadow-inner' : 'bg-white/5 border-white/10 focus:border-red-600 text-white shadow-inner'} ${isInline ? 'opacity-40 select-none' : ''}`}
                     />
                     {isInline && (
                       <div className="absolute top-2 left-6 md:top-4 md:left-8 text-[8px] md:text-xs font-black uppercase text-red-500 tracking-widest">
                         Live Sync Mode
                       </div>
                     )}
                   </div>
                   
                   <button 
                    onClick={() => handleSubmit()}
                    disabled={isInline || (!inputValue.trim() && !isInline)}
                    className={`w-full py-6 md:py-10 lg:py-12 bg-red-600 hover:bg-red-500 disabled:opacity-30 rounded-2xl md:rounded-[2.5rem] text-white font-black uppercase italic tracking-tighter text-xl md:text-3xl lg:text-4xl flex items-center justify-center gap-6 transition-all shadow-xl active:scale-95`}
                   >
                     {isInline ? 'Preview' : 'Lock In Result'} <ArrowRight className="w-8 h-8 md:w-12 md:h-12" />
                     {!isInline && <span className="opacity-40 text-xs font-bold ml-2">[ENTER]</span>}
                   </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuestionModal;