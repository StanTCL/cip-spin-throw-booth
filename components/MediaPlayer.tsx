import React, { useState, useRef, useEffect } from 'react';
import { animate, stagger, utils } from 'animejs';
import { Play, Pause, Volume2, VolumeX, Music2, AudioLines } from 'lucide-react';
import { LyricLine } from '../types';
import { trackMusic } from '../lib/musicBus';
import { ArrangeHandles } from '../screens/arrange';
import { BoxVisualizer, type VisualizerStyle } from './visualizers';

/**
 * The wheel screen's music, as three separate parts. Each one can be dragged and resized on
 * its own (staff menu → Arrange the wheel screen), like the other screens' parts:
 *  1. Music player: play / pause, song progress (click to jump), time, volume.
 *  2. Lyrics: the line being sung, word by word, with a bar showing how long the line lasts
 *     and the next line waiting underneath.
 *  3. Music visualizer: bars in the wheel's colours that bounce with the music, with a pulse
 *     on each beat. It moves with the wheel player or the booth's background music.
 * Motion by anime.js. The ♪ and bars buttons on the player hide or show parts 2 and 3.
 */

export type MediaPart = 'player' | 'lyrics' | 'visualizer';

interface MediaPlayerProps {
  lyrics: LyricLine[];
  audioUrl: string;
  theme?: 'dark' | 'light' | 'transparent';
  playerPos: { x: number; y: number };
  playerScale: number;
  lyricsPos: { x: number; y: number };
  lyricsScale: number;
  visualizerPos?: { x: number; y: number };
  visualizerScale?: number;
  onUpdatePos: (type: MediaPart, pos: { x: number; y: number }) => void;
  onUpdateScale: (type: MediaPart, scale: number) => void;
  /** Staff menu → Arrange the wheel screen: show the dashed outlines. */
  arranging?: boolean;
  onResetPart?: (type: MediaPart) => void;
  /** Layers: each part's z-index, and its layer controls for Arrange. */
  layers?: Record<MediaPart, number>;
  layerInfo?: Record<MediaPart, { n: number; total: number; forward: () => void; backward: () => void }>;
  /** Which visualizer style (staff menu). "halo" is drawn around the wheel, so no box here. */
  visualizerStyle?: VisualizerStyle;
  /** The bars button on the player shows / hides the visualizer (whichever style). */
  showViz?: boolean;
  onShowViz?: (on: boolean) => void;
}

const fmt = (s: number) => {
  if (!isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The liquid-glass card the player and lyrics share (styles.css → .cip-glass). */
const card = (isLight: boolean) => (isLight ? 'cip-glass cip-glass--light text-slate-900' : 'cip-glass text-white');

// ---------------------------------------------------------------------------------------------
// 2. Lyrics: the current line arrives word by word.
const LyricLineView: React.FC<{ line: LyricLine; next?: LyricLine; isLight: boolean }> = ({ line, next, isLight }) => {
  const words = useRef<HTMLParagraphElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const p = words.current;
    const b = bar.current;
    if (!p || !b) return;
    if (reducedMotion()) return;
    const ws = p.querySelectorAll<HTMLElement>('[data-w]');
    const a1 = animate(ws, {
      opacity: [{ from: 0, to: 1 }],
      y: [{ from: 16, to: 0 }],
      scale: [{ from: 0.85, to: 1 }],
      duration: 520,
      ease: 'outBack(1.8)',
      delay: stagger(70),
    });
    const length = Math.max(0.6, line.endTime - line.startTime) * 1000;
    const a2 = animate(b, { scaleX: [{ from: 0, to: 1 }], duration: length, ease: 'linear' });
    return () => {
      a1.pause();
      a2.pause();
    };
  }, [line]);
  return (
    <>
      <p ref={words} className="text-base md:text-xl font-black italic tracking-tight leading-snug text-center select-none pointer-events-none">
        {line.text.split(/\s+/).map((w, i) => (
          <span
            key={`${line.startTime}-${i}`}
            data-w
            className={`inline-block mr-[0.3em] last:mr-0 ${isLight ? 'text-slate-900' : 'text-white'}`}
            style={isLight ? undefined : { textShadow: '0 2px 10px rgba(0,0,0,.45)' }}
          >
            {w}
          </span>
        ))}
      </p>
      <div className={`mt-2 h-[3px] w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
        <div ref={bar} className="h-full w-full origin-left rounded-full bg-red-600" style={{ transform: 'scaleX(0)' }} />
      </div>
      {next && <p className={`mt-1.5 text-[11px] md:text-sm font-bold text-center truncate select-none ${isLight ? 'text-slate-400' : 'text-white/35'}`}>{next.text}</p>}
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// 1. Player: a few small bars by the title dance while it plays.
const MiniEq: React.FC<{ on: boolean }> = ({ on }) => {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const bars = el.current?.querySelectorAll<HTMLElement>('i');
    if (!bars) return;
    if (!on || reducedMotion()) {
      const a = animate(bars, { scaleY: 0.25, duration: 300 });
      return () => void a.pause();
    }
    let alive = true;
    let a: { pause: () => unknown } | null = null;
    const step = () => {
      if (!alive) return;
      a = animate(bars, { scaleY: () => utils.random(25, 100) / 100, duration: 240, ease: 'inOutSine', onComplete: step });
    };
    step();
    return () => {
      alive = false;
      a?.pause();
    };
  }, [on]);
  return (
    <span ref={el} className="inline-flex items-end gap-[2px] h-3 w-4" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <i key={i} className="block flex-1 h-full rounded-sm origin-bottom bg-red-500" style={{ transform: 'scaleY(.25)' }} />
      ))}
    </span>
  );
};

// ---------------------------------------------------------------------------------------------
const MediaPlayer: React.FC<MediaPlayerProps> = ({
  lyrics,
  audioUrl,
  theme,
  playerPos,
  playerScale,
  lyricsPos,
  lyricsScale,
  visualizerPos = { x: 0, y: 0 },
  visualizerScale = 1,
  onUpdatePos,
  onUpdateScale,
  arranging = false,
  onResetPart,
  layers,
  layerInfo,
  visualizerStyle = 'halo',
  showViz = true,
  onShowViz,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.5);
  const [showLyrics, setShowLyrics] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playBtn = useRef<HTMLButtonElement>(null);

  const isLight = theme === 'light';
  const isTransparent = theme === 'transparent';

  // Report to the visualizer when this player plays.
  useEffect(() => (audioRef.current ? trackMusic(audioRef.current) : undefined), []);

  const handles = (part: MediaPart, label: string, pos: { x: number; y: number }, scale: number) =>
    arranging ? (
      <ArrangeHandles
        label={label}
        x={pos.x}
        y={pos.y}
        s={scale}
        min={0.3}
        max={4}
        onMove={(x, y) => onUpdatePos(part, { x, y })}
        onScale={(sc) => onUpdateScale(part, sc)}
        onReset={() => onResetPart?.(part)}
        layer={layerInfo?.[part]}
      />
    ) : null;

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);


  const togglePlay = () => {
    const a = audioRef.current;
    if (!a) return;
    if (isPlaying) a.pause();
    else a.play().catch(() => setIsPlaying(false));
    setIsPlaying(!isPlaying);
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const a = audioRef.current;
    if (!a || !duration) return;
    const r = e.currentTarget.getBoundingClientRect();
    a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duration;
  };

  const lineIndex = lyrics.findIndex((l) => currentTime >= l.startTime && currentTime <= l.endTime);
  const currentLyric = lineIndex >= 0 ? lyrics[lineIndex] : undefined;
  const nextLyric = lineIndex >= 0 ? lyrics[lineIndex + 1] : undefined;
  const progress = duration ? (currentTime / duration) * 100 : 0;
  const glass = card(isLight);
  const muted = isLight ? 'text-slate-500' : 'text-slate-400';

  return (
    <>
      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={() => audioRef.current && setCurrentTime(audioRef.current.currentTime)}
        onLoadedMetadata={() => audioRef.current && setDuration(audioRef.current.duration)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        loop
      />

      {/* 3. Music visualizer (bottom left, under the wheel, by default) */}
      {visualizerStyle !== 'halo' && (showViz || arranging) && (
        <div
          style={{ zIndex: layers?.visualizer ?? 40, transform: `translate(${visualizerPos.x}px, ${visualizerPos.y}px) scale(${visualizerScale})`, transformOrigin: 'bottom left' }}
          className={`fixed bottom-4 left-4 md:bottom-8 md:left-8 w-[min(360px,calc(100%-2rem))] h-16 md:h-20 rounded-2xl md:rounded-3xl px-3 pt-3 pb-2.5`}
          aria-label="Music visualizer"
        >
          {handles('visualizer', 'Music visualizer', visualizerPos, visualizerScale)}
          <BoxVisualizer style={visualizerStyle} isLight={isLight} />
        </div>
      )}

      {/* 2. Lyrics */}
      {((showLyrics && currentLyric) || arranging) && (
        <div
          style={{ zIndex: layers?.lyrics ?? 40, transform: `translate(${lyricsPos.x}px, ${lyricsPos.y}px) scale(${lyricsScale})`, transformOrigin: 'bottom right' }}
          className={`fixed bottom-24 right-4 md:bottom-32 md:right-8 w-[calc(100%-2rem)] md:w-full max-w-[420px] px-4 py-3 md:px-6 md:py-4 rounded-2xl md:rounded-3xl overflow-visible ${glass}`}
        >
          {handles('lyrics', 'Lyrics', lyricsPos, lyricsScale)}
          {currentLyric ? (
            <LyricLineView line={currentLyric} next={nextLyric} isLight={isLight} />
          ) : (
            <p className="text-base md:text-xl font-black italic text-center opacity-50 select-none">Lyrics show here while the song plays</p>
          )}
        </div>
      )}

      {/* 1. Music player */}
      <div
        style={{ zIndex: layers?.player ?? 40, transform: `translate(${playerPos.x}px, ${playerPos.y}px) scale(${playerScale})`, transformOrigin: 'bottom right' }}
        className={`fixed bottom-4 right-4 md:bottom-8 md:right-8 w-[calc(100%-2rem)] md:w-full max-w-[420px] rounded-2xl md:rounded-3xl p-3 md:p-4 flex items-center gap-3 md:gap-4 ${glass}`}
      >
        {handles('player', 'Music player', playerPos, playerScale)}

        <button
          ref={playBtn}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause music' : 'Play music'}
          className="flex-shrink-0 w-10 h-10 md:w-12 md:h-12 bg-red-600 hover:bg-red-500 rounded-full flex items-center justify-center text-white transition-all active:scale-90 shadow-lg shadow-red-600/20 cursor-pointer"
        >
          {isPlaying ? <Pause className="w-5 h-5 md:w-6 md:h-6 fill-current" /> : <Play className="w-5 h-5 md:w-6 md:h-6 fill-current translate-x-[1px]" />}
        </button>

        <div className="flex-1 flex flex-col gap-1.5 min-w-0 select-none">
          <div className="flex items-center gap-2 px-0.5">
            <MiniEq on={isPlaying} />
            <span className={`text-[9px] md:text-[10px] font-black uppercase tracking-[0.2em] whitespace-nowrap ${muted}`}>CIP Theme Song</span>
          </div>
          {/* Progress: click to jump */}
          <div className="flex items-center gap-2">
          <div onMouseDown={seek} role="slider" aria-label="Song position" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="relative flex-1 h-3 flex items-center cursor-pointer group/seek" title="Click to jump">
            <div className={`relative h-1.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
              <div className="absolute inset-y-0 left-0 rounded-full bg-red-600" style={{ width: `${progress}%` }} />
            </div>
            <span className="absolute w-3 h-3 -ml-1.5 rounded-full bg-white shadow opacity-0 group-hover/seek:opacity-100 transition-opacity" style={{ left: `${progress}%`, boxShadow: '0 0 8px rgba(220,38,38,.8)' }} />
          </div>
            <span className={`flex-shrink-0 text-[9px] md:text-[10px] font-bold tabular-nums whitespace-nowrap ${muted}`}>
              {fmt(currentTime)} / {fmt(duration)}
            </span>
          </div>
        </div>

        <div onMouseDown={(e) => e.stopPropagation()} className="flex items-center gap-1 md:gap-1.5">
          <button
            onClick={() => setShowLyrics((v) => !v)}
            title={showLyrics ? 'Hide the lyrics' : 'Show the lyrics'}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${showLyrics ? 'text-red-500' : `${muted} hover:text-red-500`}`}
          >
            <Music2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
          </button>
          <button
            onClick={() => onShowViz?.(!showViz)}
            title={showViz ? 'Hide the music visualizer' : 'Show the music visualizer'}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${showViz ? 'text-red-500' : `${muted} hover:text-red-500`}`}
          >
            <AudioLines className="w-3.5 h-3.5 md:w-4 md:h-4" />
          </button>
          <div className="hidden sm:flex items-center gap-1.5 ml-1">
            <button onClick={() => setVolume((v) => (v > 0 ? 0 : 0.5))} className={`cursor-pointer ${muted} hover:text-red-500`} title="Mute">
              {volume > 0 ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              aria-label="Volume"
              className="w-14 md:w-16 h-1 rounded-full appearance-none cursor-pointer accent-red-600"
              style={{ background: `linear-gradient(90deg, #dc2626 ${volume * 100}%, ${isLight ? '#e2e8f0' : 'rgba(255,255,255,.12)'} ${volume * 100}%)` }}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default MediaPlayer;
