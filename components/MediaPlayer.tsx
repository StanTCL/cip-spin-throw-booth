
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, Volume2, Music, Move, Plus, Minus } from 'lucide-react';
import { LyricLine } from '../types';

interface MediaPlayerProps {
  lyrics: LyricLine[];
  audioUrl: string;
  theme?: 'dark' | 'light' | 'transparent';
  playerPos: { x: number, y: number };
  playerScale: number;
  lyricsPos: { x: number, y: number };
  lyricsScale: number;
  onUpdatePos: (type: 'player' | 'lyrics', pos: { x: number, y: number }) => void;
  onUpdateScale: (type: 'player' | 'lyrics', scale: number) => void;
}

const MediaPlayer: React.FC<MediaPlayerProps> = ({ 
  lyrics, 
  audioUrl, 
  theme, 
  playerPos, 
  playerScale,
  lyricsPos, 
  lyricsScale,
  onUpdatePos,
  onUpdateScale
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.5);
  const [showLyrics, setShowLyrics] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  const isLight = theme === 'light';
  const isTransparent = theme === 'transparent';

  // State for internal dragging
  const [activeDrag, setActiveDrag] = useState<'player' | 'lyrics' | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const initialPosRef = useRef({ x: 0, y: 0 });

  const startDragging = (e: React.MouseEvent | React.TouchEvent, type: 'player' | 'lyrics') => {
    setActiveDrag(type);
    const clientX = 'touches' in e ? (e as React.TouchEvent).touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as React.TouchEvent).touches[0].clientY : (e as React.MouseEvent).clientY;
    dragStartRef.current = { x: clientX, y: clientY };
    initialPosRef.current = type === 'player' ? playerPos : lyricsPos;
  };

  const handleDrag = useCallback((e: MouseEvent | TouchEvent) => {
    if (!activeDrag) return;
    const clientX = 'touches' in e ? (e as TouchEvent).touches[0].clientX : (e as MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as TouchEvent).touches[0].clientY : (e as MouseEvent).clientY;
    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;
    
    onUpdatePos(activeDrag, {
      x: initialPosRef.current.x + dx,
      y: initialPosRef.current.y + dy
    });
  }, [activeDrag, onUpdatePos]);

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

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) audioRef.current.pause();
      else audioRef.current.play();
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) setDuration(audioRef.current.duration);
  };

  const currentLyric = lyrics.find(l => currentTime >= l.startTime && currentTime <= l.endTime);

  const ControlOverlay = ({ type }: { type: 'player' | 'lyrics' }) => {
    const currentScale = type === 'player' ? playerScale : lyricsScale;
    return (
      <div className="absolute -top-12 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all bg-red-600 rounded-full p-1.5 flex items-center gap-1.5 shadow-xl border border-white/20 z-[100] pointer-events-auto">
        <button 
          onMouseDown={(e) => { e.stopPropagation(); onUpdateScale(type, Math.max(0.3, currentScale - 0.1)); }} 
          className="p-1.5 hover:bg-white/20 rounded-full text-white transition-colors cursor-pointer"
        >
          <Minus className="w-3 h-3" strokeWidth={3} />
        </button>
        <div className="w-[1px] h-3 bg-white/20" />
        <div className="p-1 rounded-full text-white">
          <Move className="w-3 h-3" strokeWidth={3} />
        </div>
        <div className="w-[1px] h-3 bg-white/20" />
        <button 
          onMouseDown={(e) => { e.stopPropagation(); onUpdateScale(type, Math.min(4.0, currentScale + 0.1)); }} 
          className="p-1.5 hover:bg-white/20 rounded-full text-white transition-colors cursor-pointer"
        >
          <Plus className="w-3 h-3" strokeWidth={3} />
        </button>
      </div>
    );
  };

  return (
    <>
      <audio 
        ref={audioRef} 
        src={audioUrl} 
        onTimeUpdate={handleTimeUpdate} 
        onLoadedMetadata={handleLoadedMetadata} 
        onEnded={() => setIsPlaying(false)} 
        loop 
      />

      {/* Draggable Lyric Display */}
      {showLyrics && currentLyric && (
        <div 
          onMouseDown={(e) => startDragging(e, 'lyrics')}
          onTouchStart={(e) => startDragging(e, 'lyrics')}
          style={{ 
            transform: `translate(${lyricsPos.x}px, ${lyricsPos.y}px) scale(${lyricsScale})`,
            transformOrigin: 'bottom right'
          }}
          className={`fixed bottom-24 right-4 md:bottom-32 md:right-8 z-40 w-[calc(100%-2rem)] md:w-full max-w-[420px] ${isLight ? 'bg-white/80 border-slate-200' : isTransparent ? 'bg-black/40 border-white/10' : 'bg-slate-900/60 border-slate-700/50'} backdrop-blur-xl border p-3 md:p-5 rounded-2xl md:rounded-3xl shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-300 cursor-grab active:cursor-grabbing group`}
        >
          <ControlOverlay type="lyrics" />
          <p className={`text-base md:text-xl font-black italic tracking-tighter text-center text-transparent bg-clip-text bg-gradient-to-r ${isLight ? 'from-red-600 to-orange-600' : 'from-red-400 to-orange-400'} select-none pointer-events-none`}>
            {currentLyric.text}
          </p>
        </div>
      )}

      {/* Draggable Music Player Bar */}
      <div 
        onMouseDown={(e) => startDragging(e, 'player')}
        onTouchStart={(e) => startDragging(e, 'player')}
        style={{ 
          transform: `translate(${playerPos.x}px, ${playerPos.y}px) scale(${playerScale})`,
          transformOrigin: 'bottom right'
        }}
        className={`fixed bottom-4 right-4 md:bottom-8 md:right-8 z-40 w-[calc(100%-2rem)] md:w-full max-w-[420px] ${isLight ? 'bg-white border-slate-200 shadow-xl' : isTransparent ? 'bg-white/10 border-white/10 shadow-2xl' : 'bg-slate-900/80 border-slate-700 shadow-2xl'} backdrop-blur-2xl border rounded-2xl md:rounded-3xl p-3 md:p-4 flex items-center gap-3 md:gap-4 cursor-grab active:cursor-grabbing group transition-transform duration-75`}
      >
        <ControlOverlay type="player" />
        
        <button 
          onMouseDown={(e) => e.stopPropagation()} 
          onClick={togglePlay} 
          className="flex-shrink-0 w-10 h-10 md:w-12 md:h-12 bg-red-600 hover:bg-red-500 rounded-full flex items-center justify-center transition-all active:scale-90 text-white shadow-lg shadow-red-600/20 cursor-pointer"
        >
          {isPlaying ? <Pause className="w-5 h-5 md:w-6 md:h-6" /> : <Play className="w-5 h-5 md:w-6 md:h-6 fill-current" />}
        </button>
        
        <div className="flex-1 flex flex-col gap-1 min-w-0 select-none pointer-events-none">
          <div className="flex justify-between items-center px-1">
            <span className={`text-[8px] md:text-[10px] font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'} uppercase tracking-widest truncate`}>CIP Theme Song</span>
            <button 
              onMouseDown={(e) => e.stopPropagation()} 
              onClick={() => setShowLyrics(!showLyrics)} 
              className={`pointer-events-auto ${isLight ? 'text-slate-400 hover:text-slate-900' : 'text-slate-500 hover:text-white'} transition-colors ml-2 cursor-pointer`}
            >
              <Music className={`w-3 h-3 md:w-3.5 md:h-3.5 ${showLyrics ? 'text-red-500' : ''}`} />
            </button>
          </div>
          <div className={`relative h-1 md:h-1.5 w-full ${isLight ? 'bg-slate-200' : 'bg-slate-800'} rounded-full overflow-hidden`}>
            <div className="absolute h-full bg-red-600 transition-all duration-300" style={{ width: `${(currentTime / duration) * 100 || 0}%` }} />
          </div>
        </div>

        <div 
          onMouseDown={(e) => e.stopPropagation()}
          className="hidden sm:flex items-center gap-2 group relative"
        >
          <Volume2 className={`w-4 h-4 md:w-5 h-5 ${isLight ? 'text-slate-600' : 'text-slate-400'} group-hover:text-red-600 transition-colors`} />
          <input type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => setVolume(parseFloat(e.target.value))} className="w-12 md:w-16 h-1 bg-slate-300 dark:bg-slate-800 rounded-full appearance-none cursor-pointer accent-red-600" />
        </div>
      </div>
    </>
  );
};

export default MediaPlayer;
