import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Settings, RotateCcw, ChevronRight, Move, Maximize, Minimize, Moon, Sun, Ghost, Eye, EyeOff, Plus, Minus } from 'lucide-react';
import confetti from 'canvas-confetti';
import { GameContent, GameState } from './types';
import { INITIAL_CONTENT, STORAGE_KEY, DEFAULT_LOGO_URL } from './constants';
import { resolveMedia } from './lib/media';
import { checkAnswer } from './lib/answers';
import Wheel from './components/Wheel';
import QuestionModal from './components/QuestionModal';
import ResultOverlay from './components/ResultOverlay';
import AdminPanel from './components/AdminPanel';
import MediaPlayer from './components/MediaPlayer';
import Background from './components/Background';

type DraggableId = 'wheel' | 'logo' | 'title' | 'subtitle' | 'settings' | 'spin';

interface AppProps {
  /** Called once per answered question (used by the session controller). */
  onAnswered?: (questionId: string, isCorrect: boolean) => void;
  /** Called when the result screen is closed (Enter or Continue). */
  onResultClosed?: () => void;
}

const App: React.FC<AppProps> = ({ onAnswered, onResultClosed }) => {
  // --- Data & Persistence ---
  const [content, setContent] = useState<GameContent>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return { ...INITIAL_CONTENT, theme: 'transparent' };
      
      const data = JSON.parse(saved);
      const ensureKey = (key: keyof GameContent, fallback: any) => {
        if (data[key] === undefined) data[key] = fallback;
      };

      ensureKey('wheelPosition', INITIAL_CONTENT.wheelPosition);
      ensureKey('wheelScale', INITIAL_CONTENT.wheelScale);
      ensureKey('logoPosition', INITIAL_CONTENT.logoPosition);
      ensureKey('logoScale', INITIAL_CONTENT.logoScale);
      ensureKey('titlePosition', INITIAL_CONTENT.titlePosition);
      ensureKey('titleScale', INITIAL_CONTENT.titleScale);
      ensureKey('subtitlePosition', INITIAL_CONTENT.subtitlePosition);
      ensureKey('subtitleScale', INITIAL_CONTENT.subtitleScale);
      ensureKey('settingsPosition', INITIAL_CONTENT.settingsPosition);
      ensureKey('settingsScale', INITIAL_CONTENT.settingsScale);
      ensureKey('spinPosition', INITIAL_CONTENT.spinPosition);
      ensureKey('spinScale', INITIAL_CONTENT.spinScale);
      ensureKey('musicPlayerPosition', INITIAL_CONTENT.musicPlayerPosition);
      ensureKey('musicPlayerScale', INITIAL_CONTENT.musicPlayerScale);
      ensureKey('lyricsPosition', INITIAL_CONTENT.lyricsPosition);
      ensureKey('lyricsScale', INITIAL_CONTENT.lyricsScale);
      ensureKey('theme', 'transparent');
      ensureKey('defaultQZoom', 1.0);
      ensureKey('defaultOZoom', 1.0);

      return data;
    } catch (error) {
      console.error("Failed to load saved state:", error);
      return { ...INITIAL_CONTENT, theme: 'transparent' };
    }
  });

  const [isUiVisible, setIsUiVisible] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(content));
    } catch (e) {
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        console.error("Save failed: Storage quota exceeded.");
      }
    }
    
    document.documentElement.classList.remove('light-mode', 'transparent-mode');
    if (content.theme === 'light') {
      document.documentElement.classList.add('light-mode');
    } else if (content.theme === 'transparent') {
      document.documentElement.classList.add('transparent-mode');
    }
  }, [content]);

  // --- Game State ---
  const [gameState, setGameState] = useState<GameState>({
    currentQuestion: null,
    isSpinning: false,
    usedQuestionIds: [],
    recentSpinHistory: [],
    lastResult: null,
    isAdminOpen: false,
  });

  const [rotation, setRotation] = useState(0);
  const audioContextRef = useRef<AudioContext | null>(null);

  // --- Universal Dragging Controller ---
  const [activeDrag, setActiveDrag] = useState<DraggableId | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const initialPosRef = useRef({ x: 0, y: 0 });

  const startDragging = (e: React.MouseEvent | React.TouchEvent, type: DraggableId) => {
    if (gameState.isSpinning) return;
    setActiveDrag(type);
    const clientX = 'touches' in e ? (e as React.TouchEvent).touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as React.TouchEvent).touches[0].clientY : (e as React.MouseEvent).clientY;
    dragStartRef.current = { x: clientX, y: clientY };
    
    const pos = content[`${type}Position` as keyof GameContent] as { x: number, y: number } | undefined;
    initialPosRef.current = pos || { x: 0, y: 0 };
  };

  const handleDrag = useCallback((e: MouseEvent | TouchEvent) => {
    if (!activeDrag) return;
    const clientX = 'touches' in e ? (e as TouchEvent).touches[0].clientX : (e as MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as TouchEvent).touches[0].clientY : (e as MouseEvent).clientY;
    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;

    const posKey = `${activeDrag}Position` as keyof GameContent;
    setContent(prev => ({
      ...prev,
      [posKey]: { x: initialPosRef.current.x + dx, y: initialPosRef.current.y + dy }
    }));
  }, [activeDrag]);

  const stopDragging = useCallback(() => setActiveDrag(null), []);

  useEffect(() => {
    if (activeDrag) {
      window.addEventListener('mousemove', handleDrag);
      window.addEventListener('mouseup', stopDragging);
      window.addEventListener('touchmove', handleDrag, { passive: false });
      window.addEventListener('touchend', stopDragging);
    } else {
      window.removeEventListener('mousemove', handleDrag);
      window.removeEventListener('mouseup', stopDragging);
      window.removeEventListener('touchmove', handleDrag);
      window.removeEventListener('touchend', stopDragging);
    }
    return () => {
      window.removeEventListener('mousemove', handleDrag);
      window.removeEventListener('mouseup', stopDragging);
      window.removeEventListener('touchmove', handleDrag);
      window.removeEventListener('touchend', stopDragging);
    };
  }, [activeDrag, handleDrag, stopDragging]);

  const adjustScale = (type: DraggableId | 'musicPlayer' | 'lyrics', delta: number) => {
    const scaleKey = `${type}Scale` as keyof GameContent;
    setContent(prev => ({
      ...prev,
      [scaleKey]: Math.max(0.3, Math.min(4.0, ((prev[scaleKey] as number) || 1) + delta))
    }));
  };

  const toggleTheme = () => {
    const themes: ('dark' | 'light' | 'transparent')[] = ['dark', 'light', 'transparent'];
    const nextIndex = (themes.indexOf(content.theme || 'dark') + 1) % themes.length;
    setContent(prev => ({ ...prev, theme: themes[nextIndex] }));
  };

  const initAudio = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  const playSound = (type: 'spin' | 'correct' | 'incorrect' | 'stop') => {
    initAudio();
    const ctx = audioContextRef.current!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (type === 'spin') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.1);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'stop') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(100, now);
      osc.frequency.exponentialRampToValueAtTime(10, now + 0.2);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'correct') {
      const playTone = (freq: number, start: number, duration: number) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g);
        g.connect(ctx.destination);
        o.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.1, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + duration);
        o.start(start);
        o.stop(start + duration);
      };
      playTone(523.25, now, 0.1);
      playTone(659.25, now + 0.1, 0.1);
      playTone(783.99, now + 0.2, 0.4);
    } else if (type === 'incorrect') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(70, now + 0.5);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  };

  const spinWheel = useCallback(() => {
    if (gameState.isSpinning || gameState.currentQuestion || gameState.lastResult || gameState.isAdminOpen) return;
    initAudio();
    const extraRotations = 6 + Math.random() * 4;
    const newRotation = rotation + extraRotations * 360;
    setRotation(newRotation);
    setGameState(prev => ({ ...prev, isSpinning: true }));
    const tickCheck = setInterval(() => playSound('spin'), 120);
    setTimeout(() => {
      clearInterval(tickCheck);
      playSound('stop');
      setGameState(prev => {
        const history = prev.recentSpinHistory || [];
        let pool = content.questions;
        for (let i = 5; i > 0; i--) {
          const sub = pool.filter(q => !history.slice(-i).includes(q.id));
          if (sub.length > 0) { pool = sub; break; }
        }
        const unused = pool.filter(q => !prev.usedQuestionIds.includes(q.id));
        const used = pool.filter(q => prev.usedQuestionIds.includes(q.id));
        const selected = (unused.length > 0 && (Math.random() < 0.95 || used.length === 0)) 
          ? unused[Math.floor(Math.random() * unused.length)] 
          : (used.length > 0 ? used[Math.floor(Math.random() * used.length)] : pool[0]);
        return { 
          ...prev, 
          isSpinning: false, 
          currentQuestion: selected,
          recentSpinHistory: [...history, selected.id].slice(-5)
        };
      });
    }, 5000);
  }, [rotation, gameState, content]);

  const closeResult = useCallback(() => {
    setGameState(prev => ({ ...prev, lastResult: null }));
    onResultClosed?.();
  }, [onResultClosed]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        // 1. If result overlay is open, Enter continues
        if (gameState.lastResult) {
          e.preventDefault();
          closeResult();
          return;
        }
        
        // 2. If no question modal is active, Enter spins the wheel
        if (!gameState.currentQuestion && !gameState.isAdminOpen && !gameState.isSpinning) {
          if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
          e.preventDefault();
          spinWheel();
          return;
        }
      }

      if (e.key === 'Escape') {
        // 1. Escape skips current question
        if (gameState.currentQuestion) {
          e.preventDefault();
          setGameState(prev => ({ ...prev, currentQuestion: null }));
          return;
        }

        // 2. Escape closes admin panel
        if (gameState.isAdminOpen) {
          e.preventDefault();
          setGameState(prev => ({ ...prev, isAdminOpen: false }));
          return;
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [spinWheel, gameState, closeResult]);

  // The check, sounds and confetti now run outside the state updater. React's
  // StrictMode runs updaters twice in development, which played every sound twice
  // and would have counted every answer twice for the session.
  const handleAnswer = useCallback((userInput: string) => {
    const question = gameState.currentQuestion;
    if (!question) return;

    const isCorrect = checkAnswer(question, userInput);

    if (isCorrect) {
      playSound('correct');
      confetti({
        particleCount: 200,
        spread: 90,
        origin: { y: 0.5 },
        colors: ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#FFFFFF'],
        ticks: 400
      });
    } else {
      playSound('incorrect');
    }

    setGameState(prev => ({
      ...prev,
      currentQuestion: null,
      usedQuestionIds: [...new Set([...prev.usedQuestionIds, question.id])],
      lastResult: {
        isCorrect,
        correctAnswer: Array.isArray(question.answer) ? question.answer[0] : question.answer,
        explanation: question.explanation
      }
    }));
    onAnswered?.(question.id, isCorrect);
  }, [gameState.currentQuestion, onAnswered]);

  const handleUpdateZoom = (type: 'q' | 'o', zoom: number) => {
    setContent(prev => ({
      ...prev,
      [type === 'q' ? 'defaultQZoom' : 'defaultOZoom']: zoom
    }));
  };

  const isLight = content.theme === 'light';
  const isTransparent = content.theme === 'transparent';

  const ControlOverlay = ({ id, isLeft = false }: { id: DraggableId, isLeft?: boolean }) => (
    <div className={`absolute -top-12 ${isLeft ? 'left-0' : 'right-0'} opacity-0 group-hover:opacity-100 transition-all bg-red-600 rounded-full p-1.5 flex items-center gap-1.5 shadow-xl border border-white/20 z-[100] pointer-events-auto`}>
      <button 
        onMouseDown={(e) => { e.stopPropagation(); adjustScale(id, -0.1); }} 
        className="p-1.5 hover:bg-white/20 rounded-full text-white transition-colors"
      >
        <Minus className="w-3 h-3" strokeWidth={3} />
      </button>
      <div className="w-[1px] h-3 bg-white/20" />
      <div className="p-1 rounded-full text-white">
        <Move className="w-3 h-3" strokeWidth={3} />
      </div>
      <div className="w-[1px] h-3 bg-white/20" />
      <button 
        onMouseDown={(e) => { e.stopPropagation(); adjustScale(id, 0.1); }} 
        className="p-1.5 hover:bg-white/20 rounded-full text-white transition-colors"
      >
        <Plus className="w-3 h-3" strokeWidth={3} />
      </button>
    </div>
  );

  return (
    <div className={`relative w-screen h-screen overflow-hidden flex flex-col transition-colors duration-500 ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-white'} selection:bg-red-500/30`}>
      <Background videoUrl={resolveMedia(content.backgroundVideoUrl) || ''} customBg={content.customBackground} theme={content.theme} />

      {/* 1. Draggable Logo */}
      <div 
        onMouseDown={(e) => startDragging(e, 'logo')}
        onTouchStart={(e) => startDragging(e, 'logo')}
        className="fixed z-40 cursor-grab active:cursor-grabbing group p-4 rounded-3xl hover:bg-white/5 transition-all"
        style={{ 
          left: content.logoPosition?.x, 
          top: content.logoPosition?.y,
          transform: `scale(${content.logoScale || 1})`,
          transformOrigin: 'top left'
        }}
      >
        <ControlOverlay id="logo" />
        <img 
          src={resolveMedia(content.logoUrl || DEFAULT_LOGO_URL)}
          alt="SOI Logo" 
          className="h-10 md:h-14 w-auto object-contain select-none pointer-events-none"
        />
      </div>

      {/* 2. Draggable Title */}
      <div 
        onMouseDown={(e) => startDragging(e, 'title')}
        onTouchStart={(e) => startDragging(e, 'title')}
        className="fixed z-40 cursor-grab active:cursor-grabbing group p-4 rounded-3xl hover:bg-white/5 transition-all"
        style={{ 
          left: content.titlePosition?.x, 
          top: content.titlePosition?.y,
          transform: `scale(${content.titleScale || 1})`,
          transformOrigin: 'top left'
        }}
      >
        <ControlOverlay id="title" />
        <h1 className="text-2xl md:text-4xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none select-none pointer-events-none">
          Common ICT Programme
        </h1>
      </div>

      {/* 3. Draggable Subtitle */}
      <div 
        onMouseDown={(e) => startDragging(e, 'subtitle')}
        onTouchStart={(e) => startDragging(e, 'subtitle')}
        className="fixed z-40 cursor-grab active:cursor-grabbing group p-4 rounded-3xl hover:bg-white/5 transition-all"
        style={{ 
          left: content.subtitlePosition?.x, 
          top: content.subtitlePosition?.y,
          transform: `scale(${content.subtitleScale || 1})`,
          transformOrigin: 'top left'
        }}
      >
        <ControlOverlay id="subtitle" />
        <div className="flex items-center gap-2 select-none pointer-events-none">
           <div className="h-[2px] w-8 bg-red-600 rounded-full" />
           <p className={`${isLight ? 'text-slate-600' : 'text-slate-400'} font-bold tracking-[0.3em] uppercase text-[9px] md:text-[10px]`}>
             Spin & Throw Computhink Quest
           </p>
        </div>
      </div>

      {/* 4. Draggable Settings Cluster */}
      <div 
        onMouseDown={(e) => startDragging(e, 'settings')}
        onTouchStart={(e) => startDragging(e, 'settings')}
        className="fixed z-40 flex items-center gap-2 md:gap-4 cursor-grab active:cursor-grabbing group p-4 rounded-3xl hover:bg-white/5 transition-all"
        style={{ 
          right: content.settingsPosition?.x !== undefined ? Math.abs(content.settingsPosition.x) : 20, 
          top: content.settingsPosition?.y || 20,
          transform: `scale(${content.settingsScale || 1})`,
          transformOrigin: 'top right'
        }}
      >
        <ControlOverlay id="settings" isLeft />
        
        <div className={`flex items-center gap-2 md:gap-4 transition-all duration-500 ${!isUiVisible ? 'opacity-0 scale-90 -translate-x-10 pointer-events-none' : 'opacity-100 scale-100 translate-x-0'}`}>
          <button 
            onMouseDown={(e) => e.stopPropagation()}
            onClick={toggleTheme}
            className={`p-3 md:p-4 ${isLight ? 'bg-black/5 hover:bg-black/10 border-black/10 text-slate-700' : 'bg-white/5 hover:bg-white/10 border-white/10 text-white'} backdrop-blur-xl rounded-2xl border transition-all active:scale-90`}
          >
            {isLight ? <Sun className="w-6 h-6" /> : isTransparent ? <Ghost className="w-6 h-6 text-emerald-400" /> : <Moon className="w-6 h-6 text-amber-400" />}
          </button>
          
          <button 
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => { initAudio(); setGameState(prev => ({ ...prev, isAdminOpen: true })); }} 
            className={`p-3 md:p-4 ${isLight ? 'bg-black/5 hover:bg-black/10 border-black/10 text-slate-700' : 'bg-white/5 hover:bg-white/10 border-white/10 text-white'} backdrop-blur-xl rounded-2xl border transition-all active:scale-90 group/btn`}
          >
            <Settings className="w-6 h-6 group-hover/btn:rotate-90 transition-transform duration-500" />
          </button>
        </div>
        <button 
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => setIsUiVisible(!isUiVisible)}
          className={`p-3 md:p-4 ${isUiVisible ? 'bg-white/10 hover:bg-white/20' : 'bg-red-600 hover:bg-red-500 shadow-xl shadow-red-600/40'} backdrop-blur-xl rounded-2xl border border-white/10 text-white transition-all active:scale-90 flex items-center justify-center`}
        >
          {isUiVisible ? <EyeOff className="w-6 h-6" /> : <Eye className="w-6 h-6" />}
        </button>
      </div>

      {/* Main Gameplay Content */}
      <main className="relative flex-1 w-full flex flex-col lg:flex-row items-center justify-center p-4 md:p-12 z-10 gap-8 lg:gap-24 overflow-hidden">
        <div className="relative flex-1 w-full max-w-[min(90vw,70vh)] aspect-square flex justify-center items-center pointer-events-none">
          <div 
            onMouseDown={(e) => startDragging(e, 'wheel')}
            onTouchStart={(e) => startDragging(e, 'wheel')}
            className={`w-full h-full relative touch-none pointer-events-auto cursor-grab active:cursor-grabbing group`}
            style={{ 
              transform: `translate(${content.wheelPosition?.x || 0}px, ${content.wheelPosition?.y || 0}px) scale(${content.wheelScale || 1})`,
              transition: activeDrag === 'wheel' ? 'none' : 'transform 0.1s ease-out'
            }}
          >
             <ControlOverlay id="wheel" />
             <Wheel rotation={rotation} segments={content.segments} isSpinning={gameState.isSpinning} theme={content.theme} />
             <div className="absolute -top-[5%] left-1/2 -translate-x-1/2 z-10 flex flex-col items-center origin-bottom scale-75 md:scale-100 pointer-events-none">
               <div className="w-10 md:w-12 h-14 md:h-16 bg-red-600 rounded-b-3xl shadow-2xl shadow-red-600/50 flex items-center justify-center border-t-4 border-white/20">
                 <div className="w-3 md:w-4 h-6 md:h-8 bg-white/30 rounded-full animate-pulse" />
               </div>
               <div className="w-4 md:w-5 h-4 md:h-5 bg-red-800 rotate-45 -mt-2 shadow-lg" />
             </div>
          </div>
        </div>

        {/* 5. Draggable Spin Unit */}
        <div 
          onMouseDown={(e) => startDragging(e, 'spin')}
          onTouchStart={(e) => startDragging(e, 'spin')}
          className="flex flex-col items-center gap-6 md:gap-8 flex-shrink-0 z-20 cursor-grab active:cursor-grabbing group p-6 rounded-full hover:bg-white/5 transition-all"
          style={{ 
            transform: `translate(${content.spinPosition?.x || 0}px, ${content.spinPosition?.y || 0}px) scale(${content.spinScale || 1})`
          }}
        >
          <ControlOverlay id="spin" />
          <button
            onMouseDown={(e) => e.stopPropagation()}
            onClick={spinWheel}
            disabled={gameState.isSpinning || !!gameState.currentQuestion || !!gameState.lastResult}
            className={`group/btn relative flex items-center justify-center w-40 h-40 md:w-56 md:h-56 rounded-full border-[6px] md:border-[10px] ${isLight ? 'border-slate-200 bg-red-500 shadow-[0_0_80px_rgba(239,68,68,0.3)]' : isTransparent ? 'border-white/20 bg-emerald-600/60 backdrop-blur-md shadow-[0_0_80px_rgba(16,185,129,0.3)]' : 'border-slate-900 bg-red-600 shadow-[0_0_80px_rgba(220,38,38,0.5)]'} transition-all hover:scale-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed overflow-hidden`}
          >
            <div className="absolute inset-0 bg-gradient-to-tr from-black/40 via-transparent to-white/20 pointer-events-none" />
            <div className="flex flex-col items-center gap-1 z-10">
              <ChevronRight className={`w-12 h-12 md:w-16 md:h-16 transition-transform ${gameState.isSpinning ? 'scale-0 opacity-0' : 'group-hover/btn:translate-x-3'} text-white`} />
              <span className="text-xl md:text-3xl font-black tracking-tighter uppercase italic drop-shadow-lg text-white">Spin</span>
            </div>
            {gameState.isSpinning && <div className="absolute inset-0 bg-black/40 flex items-center justify-center animate-in fade-in"><RotateCcw className="w-14 h-14 md:w-20 md:h-20 animate-spin text-white" /></div>}
          </button>
          <div className={`hidden sm:block text-xs font-bold uppercase tracking-[0.3em] text-center max-w-[250px] ${isLight ? 'bg-black/5 border-black/5 text-slate-600' : isTransparent ? 'bg-white/5 border-white/10 text-white/60' : 'bg-slate-900/40 border-white/5 text-slate-500'} p-3 rounded-full backdrop-blur-sm border`}>
            Press <span className="text-red-500">[ENTER]</span>
          </div>
        </div>
      </main>

      {/* Modals & Overlays */}
      {gameState.currentQuestion && (
        <QuestionModal 
          question={gameState.currentQuestion} 
          onAnswer={handleAnswer} 
          onSkip={() => setGameState(prev => ({ ...prev, currentQuestion: null }))} 
          theme={content.theme}
          qZoom={content.defaultQZoom || 1.0}
          oZoom={content.defaultOZoom || 1.0}
          onUpdateZoom={handleUpdateZoom}
        />
      )}
      {gameState.lastResult && <ResultOverlay result={gameState.lastResult} onContinue={closeResult} theme={content.theme} />}
      {gameState.isAdminOpen && <AdminPanel content={content} onUpdate={setContent} onClose={() => setGameState(prev => ({ ...prev, isAdminOpen: false }))} />}
      
      {/* Draggable Media Components */}
      <MediaPlayer 
        lyrics={content.lyrics} 
        audioUrl={resolveMedia(content.themeSongUrl) || ''}
        theme={content.theme} 
        playerPos={content.musicPlayerPosition || { x: 0, y: 0 }}
        playerScale={content.musicPlayerScale || 1}
        lyricsPos={content.lyricsPosition || { x: 0, y: 0 }}
        lyricsScale={content.lyricsScale || 1}
        onUpdatePos={(type, pos) => setContent(prev => ({ ...prev, [type === 'player' ? 'musicPlayerPosition' : 'lyricsPosition']: pos }))}
        onUpdateScale={(type, scale) => setContent(prev => ({ ...prev, [type === 'player' ? 'musicPlayerScale' : 'lyricsScale']: scale }))}
      />
    </div>
  );
};

export default App;