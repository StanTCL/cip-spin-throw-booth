import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RotateCw, ChevronRight } from 'lucide-react';
import confetti from 'canvas-confetti';
import { GameContent, GameState } from './types';
import { INITIAL_CONTENT, STORAGE_KEY, DEFAULT_LOGO_URL } from './constants';
import { resolveMedia } from './lib/media';
import { checkAnswer } from './lib/answers';
import Wheel from './components/Wheel';
import QuestionModal from './components/QuestionModal';
import ResultOverlay from './components/ResultOverlay';
import MediaPlayer from './components/MediaPlayer';
import Background from './components/Background';
import ArcadeFace from './components/ArcadeFace';
import { arrange, useArrange, ArrangeHandles, ArrangeBar } from './screens/arrange';
import { Halo, type VisualizerStyle } from './components/visualizers';
import { useMusicShown } from './components/music';

type WheelPart = 'logo' | 'title' | 'subtitle' | 'wheel' | 'spin' | 'musicPlayer' | 'lyrics' | 'visualizer';
const WHEEL_PARTS: WheelPart[] = ['logo', 'title', 'subtitle', 'wheel', 'spin', 'musicPlayer', 'lyrics', 'visualizer'];
/** Layers, back to front, as the screen has always looked (the wheel and SPIN at the back). */
const DEFAULT_LAYERS: WheelPart[] = ['wheel', 'spin', 'logo', 'title', 'subtitle', 'visualizer', 'lyrics', 'musicPlayer'];
/** z-index of layer 1; all layers stay below the question (50) and result (60) screens. */
const LAYER_BASE = 11;
function layerOrder(saved?: string[]): WheelPart[] {
  const known = (saved ?? []).filter((p): p is WheelPart => (WHEEL_PARTS as string[]).includes(p));
  const seen = new Set(known);
  return [...new Set([...known, ...DEFAULT_LAYERS.filter((p) => !seen.has(p))])];
}

interface AppProps {
  /** Called once per answered question (used by the session controller). */
  onAnswered?: (questionId: string, isCorrect: boolean) => void;
  /** Called when the result screen is closed (Enter or Continue). */
  onResultClosed?: () => void;
  /** Music visualizer style (staff menu → Wheel). */
  visualizerStyle?: VisualizerStyle;
  /** This station may play music (staff menu → Sound → Full). */
  musicAllowed?: boolean;
}

const App: React.FC<AppProps> = ({ onAnswered, onResultClosed, visualizerStyle = 'halo', musicAllowed = true }) => {
  const showViz = useMusicShown().viz;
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

  // --- Moving and resizing the parts (staff menu → Arrange the wheel screen) ---
  const { arranging } = useArrange();
  const partKeys = (id: WheelPart) => [`${id}Position`, `${id}Scale`] as const;
  const partOf = (id: WheelPart) => {
    const [pk, sk] = partKeys(id);
    const pos = (content[pk as keyof GameContent] as { x: number; y: number } | undefined) ?? { x: 0, y: 0 };
    return { x: pos.x, y: pos.y, s: (content[sk as keyof GameContent] as number) || 1 };
  };
  const setPart = (id: WheelPart, p: { x?: number; y?: number; s?: number }) => {
    if (arrange.locked) return;
    const [pk, sk] = partKeys(id);
    setContent((prev) => {
      const old = (prev[pk as keyof GameContent] as { x: number; y: number } | undefined) ?? { x: 0, y: 0 };
      const next: Record<string, unknown> = { ...prev };
      if (p.x !== undefined || p.y !== undefined) next[pk] = { x: p.x ?? old.x, y: p.y ?? old.y };
      if (p.s !== undefined) next[sk] = p.s;
      return next as unknown as GameContent;
    });
  };
  const resetPart = (id: WheelPart) => {
    const [pk, sk] = partKeys(id);
    const d = INITIAL_CONTENT as unknown as Record<string, unknown>;
    const pos = (d[pk] as { x: number; y: number } | undefined) ?? { x: 0, y: 0 };
    setPart(id, { x: pos.x, y: pos.y, s: (d[sk] as number) || 1 });
  };
  const resetAllParts = () => {
    WHEEL_PARTS.forEach(resetPart);
    if (!arrange.locked) setContent((prev) => ({ ...prev, layerOrder: [...DEFAULT_LAYERS] }));
  };
  // Layers (like PowerPoint): which part sits in front of which.
  const layers = layerOrder(content.layerOrder);
  const zOf = (id: WheelPart) => LAYER_BASE + layers.indexOf(id);
  const moveLayer = (id: WheelPart, dir: 1 | -1) => {
    if (arrange.locked) return;
    setContent((prev) => {
      const order = layerOrder(prev.layerOrder);
      const i = order.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= order.length) return prev;
      [order[i], order[j]] = [order[j], order[i]];
      return { ...prev, layerOrder: order };
    });
  };
  const layerOf = (id: WheelPart) => ({
    n: layers.indexOf(id) + 1,
    total: layers.length,
    forward: () => moveLayer(id, 1),
    backward: () => moveLayer(id, -1),
  });
  /** The dashed outline and label while arranging (same as the other screens). */
  const handles = (id: WheelPart, label: string, align: 'left' | 'right' = 'left') => {
    if (!arranging) return null;
    const p = partOf(id);
    return (
      <ArrangeHandles
        label={label}
        x={p.x}
        y={p.y}
        s={p.s}
        min={0.3}
        max={4}
        onMove={(x, y) => setPart(id, { x, y })}
        onScale={(s) => setPart(id, { s })}
        onReset={() => resetPart(id)}
        align={align}
        layer={layerOf(id)}
      />
    );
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

  const [spinPressed, setSpinPressed] = useState(false);
  const [spinHeld, setSpinHeld] = useState(false);

  const spinWheel = useCallback(() => {
    if (gameState.isSpinning || gameState.currentQuestion || gameState.lastResult || gameState.isAdminOpen) return;
    if (arrange.on) return; // staff are arranging the screen
    // The SPIN button dips as if pressed, whether by mouse, touch or [ENTER] / the OK button.
    setSpinPressed(true);
    window.setTimeout(() => setSpinPressed(false), 170);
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

  return (
    <div className={`relative w-screen h-screen overflow-hidden flex flex-col transition-colors duration-500 ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-white'} selection:bg-red-500/30`}>
      <Background videoUrl={resolveMedia(content.backgroundVideoUrl) || ''} customBg={content.customBackground} theme={content.theme} />

      {/* 1. Draggable Logo */}
      <div
        className="fixed p-4 rounded-3xl"
        style={{ 
          zIndex: zOf('logo'),
          left: content.logoPosition?.x, 
          top: content.logoPosition?.y,
          transform: `scale(${content.logoScale || 1})`,
          transformOrigin: 'top left'
        }}
      >
        {handles('logo', 'Logo')}
        <img 
          src={resolveMedia(content.logoUrl || DEFAULT_LOGO_URL)}
          alt="SOI Logo" 
          className="h-10 md:h-14 w-auto object-contain select-none pointer-events-none"
        />
      </div>

      {/* 2. Draggable Title */}
      <div
        className="fixed p-4 rounded-3xl"
        style={{ 
          zIndex: zOf('title'),
          left: content.titlePosition?.x, 
          top: content.titlePosition?.y,
          transform: `scale(${content.titleScale || 1})`,
          transformOrigin: 'top left'
        }}
      >
        {handles('title', 'Title')}
        <h1 className="text-2xl md:text-4xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none select-none pointer-events-none">
          Common ICT Programme
        </h1>
      </div>

      {/* 3. Draggable Subtitle */}
      <div
        className="fixed p-4 rounded-3xl"
        style={{ 
          zIndex: zOf('subtitle'),
          left: content.subtitlePosition?.x, 
          top: content.subtitlePosition?.y,
          transform: `scale(${content.subtitleScale || 1})`,
          transformOrigin: 'top left'
        }}
      >
        {handles('subtitle', 'Subtitle')}
        <div className="flex items-center gap-2 select-none pointer-events-none">
           <div className="h-[2px] w-8 bg-red-600 rounded-full" />
           <p className={`${isLight ? 'text-slate-600' : 'text-slate-400'} font-bold tracking-[0.3em] uppercase text-[9px] md:text-[10px]`}>
             Spin & Throw Computhink Quest
           </p>
        </div>
      </div>

      {/* 4. The wheel's old settings buttons (theme, Game Admin, hide) were here. They now live in
          the booth's staff menu (the ` key): Wheel → Wheel admin, which also sets the theme. */}

      {/* Main Gameplay Content */}
      {/* (No z-index here, so the wheel and SPIN can be layered with the other parts.) */}
      <main className="relative flex-1 w-full flex flex-col lg:flex-row items-center justify-center p-4 md:p-12 gap-8 lg:gap-24 overflow-hidden">
        <div className="relative flex-1 w-full max-w-[min(90vw,70vh)] aspect-square flex justify-center items-center pointer-events-none">
          <div
            className="w-full h-full relative touch-none pointer-events-auto"
            style={{
              zIndex: zOf('wheel'),
              transform: `translate(${content.wheelPosition?.x || 0}px, ${content.wheelPosition?.y || 0}px) scale(${content.wheelScale || 1})`,
            }}
          >
             {handles('wheel', 'Wheel', 'right')}
             {/* Music visualizer "Wheel halo": behind and around the wheel, moving with it */}
             {visualizerStyle === 'halo' && showViz && <Halo />}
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
          className="relative flex flex-col items-center gap-6 md:gap-8 flex-shrink-0 p-6 rounded-full"
          style={{ zIndex: zOf('spin'),
            transform: `translate(${content.spinPosition?.x || 0}px, ${content.spinPosition?.y || 0}px) scale(${content.spinScale || 1})`
          }}
        >
          {handles('spin', 'SPIN button')}
          {/* Arcade-style SPIN button: a concave (dished) cap in a black bezel, like an arcade A/B
              button, that sinks when pressed. */}
          {(() => {
            const disabled = gameState.isSpinning || !!gameState.currentQuestion || !!gameState.lastResult;
            const down = spinPressed || spinHeld;
            const depth = down ? 2 : gameState.isSpinning ? 4 : 11; // the cap's visible side, in px
            return (
              <button
                onMouseDown={(e) => { e.stopPropagation(); if (!disabled) setSpinHeld(true); }}
                onMouseUp={() => setSpinHeld(false)}
                onMouseLeave={() => setSpinHeld(false)}
                onTouchStart={() => { if (!disabled) setSpinHeld(true); }}
                onTouchEnd={() => setSpinHeld(false)}
                onClick={spinWheel}
                disabled={disabled}
                aria-label="Spin"
                className="group/btn relative w-36 h-36 md:w-48 md:h-48 rounded-full disabled:cursor-not-allowed"
              >
                <ArcadeFace plain colour="orange" depth={depth} finger={down} dim={disabled && !gameState.isSpinning} glow={!disabled} chrome={isLight ? '#cbd5e1' : '#475569'}>
                  {gameState.isSpinning ? (
                    <RotateCw className="w-10 h-10 md:w-14 md:h-14 animate-spin text-white/90" />
                  ) : (
                    <>
                      <ChevronRight className="w-8 h-8 md:w-10 md:h-10 text-white/95 transition-transform group-hover/btn:translate-x-1.5" style={{ filter: 'drop-shadow(0 -1px 0 rgba(120,30,5,.7))' }} />
                      <span className="text-lg md:text-2xl font-black tracking-tighter uppercase italic text-white/95" style={{ textShadow: '0 -1px 0 rgba(120,30,5,.75), 0 1px 0 rgba(255,237,213,.35)' }}>
                        Spin
                      </span>
                    </>
                  )}
                </ArcadeFace>
              </button>
            );
          })()}
          <div className={`hidden sm:block text-xs font-bold uppercase tracking-[0.3em] text-center max-w-[250px] relative cip-glass ${isLight ? 'cip-glass--light text-slate-600' : 'text-white/70'} py-3 px-5 rounded-full`}>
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
      
      <ArrangeBar screen="wheel screen" prefix="wheel." onResetAll={resetAllParts} />

      {/* Music: player, lyrics, visualizer */}
      <MediaPlayer 
        lyrics={content.lyrics} 
        audioUrl={resolveMedia(content.themeSongUrl) || ''}
        theme={content.theme} 
        playerPos={content.musicPlayerPosition || { x: 0, y: 0 }}
        playerScale={content.musicPlayerScale || 1}
        lyricsPos={content.lyricsPosition || { x: 0, y: 0 }}
        lyricsScale={content.lyricsScale || 1}
        visualizerPos={content.visualizerPosition || { x: 0, y: 0 }}
        visualizerScale={content.visualizerScale || 1}
        arranging={arranging}
        visualizerStyle={visualizerStyle}
        musicAllowed={musicAllowed}
        layers={{ player: zOf('musicPlayer'), lyrics: zOf('lyrics'), visualizer: zOf('visualizer') }}
        layerInfo={{ player: layerOf('musicPlayer'), lyrics: layerOf('lyrics'), visualizer: layerOf('visualizer') }}
        onResetPart={(type) => resetPart(type === 'player' ? 'musicPlayer' : type)}
        onUpdatePos={(type, pos) => setPart(type === 'player' ? 'musicPlayer' : type, pos)}
        onUpdateScale={(type, scale) => setPart(type === 'player' ? 'musicPlayer' : type, { s: scale })}
      />
    </div>
  );
};

export default App;