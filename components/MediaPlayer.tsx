import React, { useState, useRef, useEffect, useCallback } from 'react';
import { animate, stagger, utils } from 'animejs';
import { Play, Pause, Volume2, VolumeX, Music2, AudioLines, Move, Plus, Minus } from 'lucide-react';
import { LyricLine } from '../types';
import { AUTO_COLORS } from '../lib/segments';
import { musicBus, trackMusic } from '../lib/musicBus';

/**
 * The wheel screen's music, as three separate parts. Each one can be dragged and resized on
 * its own (hover it for the − ✥ + pill), and all three follow the layout lock:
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
}

const fmt = (s: number) => {
  if (!isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The glass card all three parts share. */
const card = (isLight: boolean, isTransparent: boolean) =>
  isLight
    ? 'bg-white/85 border-slate-200 text-slate-900 shadow-xl'
    : isTransparent
      ? 'bg-slate-950/45 border-white/10 text-white'
      : 'bg-slate-900/80 border-white/10 text-white';

// ---------------------------------------------------------------------------------------------
// The − ✥ + pill shown on hover (same look and class names as the wheel's others, so the layout
// lock hides it).
const ControlOverlay: React.FC<{ scale: number; onScale: (s: number) => void }> = ({ scale, onScale }) => (
  <div className="absolute -top-12 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all bg-red-600 rounded-full p-1.5 flex items-center gap-1.5 shadow-xl border border-white/20 z-[100] pointer-events-auto">
    <button onMouseDown={(e) => { e.stopPropagation(); onScale(Math.max(0.3, +(scale - 0.1).toFixed(2))); }} className="p-1.5 hover:bg-white/20 rounded-full text-white transition-colors cursor-pointer">
      <Minus className="w-3 h-3" strokeWidth={3} />
    </button>
    <div className="w-[1px] h-3 bg-white/20" />
    <div className="p-1 rounded-full text-white">
      <Move className="w-3 h-3" strokeWidth={3} />
    </div>
    <div className="w-[1px] h-3 bg-white/20" />
    <button onMouseDown={(e) => { e.stopPropagation(); onScale(Math.min(4, +(scale + 0.1).toFixed(2))); }} className="p-1.5 hover:bg-white/20 rounded-full text-white transition-colors cursor-pointer">
      <Plus className="w-3 h-3" strokeWidth={3} />
    </button>
  </div>
);

// ---------------------------------------------------------------------------------------------
// 3. Music visualizer
const BARS = 29; // odd, so one bar sits in the middle
const VisualizerBars: React.FC<{ isLight: boolean }> = ({ isLight }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(musicBus.isPlaying());

  useEffect(() => musicBus.subscribe(() => setActive(musicBus.isPlaying())), []);

  useEffect(() => {
    const el = wrap.current;
    const pulse = ring.current;
    if (!el || !pulse) return;
    const bars = Array.from(el.querySelectorAll<HTMLElement>('[data-bar]'));
    const still = reducedMotion();
    const running: { pause: () => unknown }[] = [];
    let raf = 0;
    let alive = true;

    // A pulse that sweeps out on each beat (anime.js).
    const beat = (strength: number) => {
      running.push(
        animate(pulse, {
          scaleX: [{ from: 0.6, to: 1.25 }],
          opacity: [{ from: Math.min(0.9, 0.35 + strength), to: 0 }],
          duration: 520,
          ease: 'outExpo',
        }),
      );
      running.push(animate(bars, { filter: [{ from: 'brightness(1.6)', to: 'brightness(1)' }], duration: 380, ease: 'outQuad', delay: stagger(12, { from: 'center' }) }));
    };

    if (!active || still) {
      // Resting: bars settle low from the middle out, then breathe gently.
      running.push(
        animate(bars, {
          scaleY: 0.12,
          duration: 700,
          ease: 'outElastic(1, .7)',
          delay: stagger(18, { from: 'center' }),
          onComplete: () => {
            if (!alive || still) return;
            running.push(
              animate(bars, {
                scaleY: [{ to: 0.24 }, { to: 0.12 }],
                opacity: [{ to: 1 }, { to: 0.6 }],
                duration: 1400,
                ease: 'inOutSine',
                loop: true,
                delay: stagger(70, { from: 'center' }),
              }),
            );
          },
        }),
      );
      return () => {
        alive = false;
        running.forEach((r) => r.pause());
      };
    }

    // Playing: bars follow the music every frame; a beat sends a pulse.
    const levels = new Float32Array(BARS);
    let data: Uint8Array<ArrayBuffer> | null = null;
    let bassAvg = 0;
    let lastBeat = 0;
    const t0 = performance.now();
    bars.forEach((b) => (b.style.opacity = '1'));
    const frame = (now: number) => {
      if (!alive) return;
      const an = musicBus.analyser();
      const half = (BARS - 1) / 2;
      let bass = 0;
      if (an) {
        if (!data || data.length !== an.frequencyBinCount) data = new Uint8Array(an.frequencyBinCount);
        an.getByteFrequencyData(data);
        const usable = Math.floor(data.length * 0.7); // the top end is mostly empty
        for (let i = 0; i < BARS; i++) {
          const d = Math.abs(i - half) / half; // 0 in the middle (bass) → 1 at the ends (treble)
          const bin = Math.min(usable - 1, Math.floor(Math.pow(d, 1.6) * usable));
          const v = data[bin] / 255;
          levels[i] = levels[i] * 0.45 + Math.min(1, Math.max(0.08, Math.pow(v, 1.3) * (1 + d * 0.9))) * 0.55; // high notes are quieter: lift them
        }
        bass = (data[1] + data[2] + data[3]) / (3 * 255);
      } else {
        // No access to the sound (song from another website): a steady 120 bpm groove.
        const t = (now - t0) / 1000;
        const beatPhase = (t * 2) % 1;
        const kick = Math.pow(1 - beatPhase, 3);
        for (let i = 0; i < BARS; i++) {
          const d = Math.abs(i - half) / half;
          const wave = 0.5 + 0.5 * Math.sin(t * 5.3 + i * 0.7) * Math.cos(t * 2.1 - i * 0.33);
          const target = 0.12 + kick * (1 - d) * 0.65 + wave * 0.35 * (0.4 + d * 0.6);
          levels[i] = levels[i] * 0.6 + Math.min(1, target) * 0.4;
        }
        bass = kick;
      }
      for (let i = 0; i < BARS; i++) bars[i].style.transform = `scaleY(${levels[i].toFixed(3)})`;
      // Beat: the low end jumps well above its recent average.
      bassAvg = bassAvg * 0.92 + bass * 0.08;
      if (bass > 0.35 && bass > bassAvg * 1.35 && now - lastBeat > 280) {
        lastBeat = now;
        beat(bass - bassAvg);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      running.forEach((r) => r.pause());
    };
  }, [active]);

  return (
    <div ref={wrap} className="relative w-full h-full flex items-end justify-between gap-[3px] px-1">
      {/* Beat pulse behind the bars */}
      <div
        ref={ring}
        className="absolute left-[8%] right-[8%] bottom-0 h-2/3 rounded-[50%] pointer-events-none"
        style={{ opacity: 0, background: 'radial-gradient(closest-side, rgba(249,115,22,.55), rgba(236,72,153,.25) 60%, transparent)', filter: 'blur(8px)' }}
      />
      {Array.from({ length: BARS }, (_, i) => {
        const c = AUTO_COLORS[(i + 3) % AUTO_COLORS.length];
        return (
          <div
            key={i}
            data-bar
            className="relative flex-1 h-full rounded-full origin-bottom"
            style={{
              transform: 'scaleY(.12)',
              opacity: 0.6,
              background: `linear-gradient(180deg, ${isLight ? c : '#fff'} 0%, ${c} 22%, ${c} 100%)`,
              boxShadow: isLight ? 'none' : `0 0 10px ${c}66`,
              willChange: 'transform',
            }}
          />
        );
      })}
    </div>
  );
};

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
            className={`inline-block pr-[0.12em] mr-[0.18em] last:mr-0 text-transparent bg-clip-text bg-gradient-to-r ${isLight ? 'from-red-600 to-orange-600' : 'from-amber-300 via-orange-400 to-red-400'}`}
          >
            {w}
          </span>
        ))}
      </p>
      <div className={`mt-2 h-[3px] w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
        <div ref={bar} className="h-full w-full origin-left rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500" style={{ transform: 'scaleX(0)' }} />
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
        <i key={i} className="block flex-1 h-full rounded-sm origin-bottom bg-orange-400" style={{ transform: 'scaleY(.25)' }} />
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
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.5);
  const [showLyrics, setShowLyrics] = useState(true);
  const [showViz, setShowViz] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playBtn = useRef<HTMLButtonElement>(null);

  const isLight = theme === 'light';
  const isTransparent = theme === 'transparent';

  // Report to the visualizer when this player plays.
  useEffect(() => (audioRef.current ? trackMusic(audioRef.current) : undefined), []);

  // ---- dragging (same as before) ----
  const [activeDrag, setActiveDrag] = useState<MediaPart | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const initialPosRef = useRef({ x: 0, y: 0 });
  const posOf = (t: MediaPart) => (t === 'player' ? playerPos : t === 'lyrics' ? lyricsPos : visualizerPos);

  const startDragging = (e: React.MouseEvent | React.TouchEvent, type: MediaPart) => {
    setActiveDrag(type);
    const p = 'touches' in e ? e.touches[0] : (e as React.MouseEvent);
    dragStartRef.current = { x: p.clientX, y: p.clientY };
    initialPosRef.current = posOf(type);
  };

  const handleDrag = useCallback(
    (e: MouseEvent | TouchEvent) => {
      if (!activeDrag) return;
      const p = 'touches' in e ? e.touches[0] : e;
      onUpdatePos(activeDrag, {
        x: initialPosRef.current.x + (p.clientX - dragStartRef.current.x),
        y: initialPosRef.current.y + (p.clientY - dragStartRef.current.y),
      });
    },
    [activeDrag, onUpdatePos],
  );
  const stopDragging = useCallback(() => setActiveDrag(null), []);

  useEffect(() => {
    if (!activeDrag) return;
    window.addEventListener('mousemove', handleDrag);
    window.addEventListener('mouseup', stopDragging);
    window.addEventListener('touchmove', handleDrag, { passive: false });
    window.addEventListener('touchend', stopDragging);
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

  // A soft ring ripples out of the play button while the song plays.
  useEffect(() => {
    const b = playBtn.current;
    if (!b || !isPlaying || reducedMotion()) return;
    const r = b.querySelector<HTMLElement>('[data-ripple]');
    if (!r) return;
    const a = animate(r, { scale: [{ from: 1, to: 1.7 }], opacity: [{ from: 0.55, to: 0 }], duration: 1100, ease: 'outQuad', loop: true });
    return () => {
      a.pause();
      r.style.opacity = '0';
    };
  }, [isPlaying]);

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
  const glass = card(isLight, isTransparent);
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
      {showViz && (
        <div
          onMouseDown={(e) => startDragging(e, 'visualizer')}
          onTouchStart={(e) => startDragging(e, 'visualizer')}
          style={{ transform: `translate(${visualizerPos.x}px, ${visualizerPos.y}px) scale(${visualizerScale})`, transformOrigin: 'bottom left' }}
          className={`fixed bottom-4 left-4 md:bottom-8 md:left-8 z-40 w-[min(360px,calc(100%-2rem))] h-16 md:h-20 rounded-2xl md:rounded-3xl border backdrop-blur-xl px-3 pt-3 pb-2.5 cursor-grab active:cursor-grabbing group ${glass}`}
          aria-label="Music visualizer"
        >
          <ControlOverlay scale={visualizerScale} onScale={(s) => onUpdateScale('visualizer', s)} />
          <VisualizerBars isLight={isLight} />
        </div>
      )}

      {/* 2. Lyrics */}
      {showLyrics && currentLyric && (
        <div
          onMouseDown={(e) => startDragging(e, 'lyrics')}
          onTouchStart={(e) => startDragging(e, 'lyrics')}
          style={{ transform: `translate(${lyricsPos.x}px, ${lyricsPos.y}px) scale(${lyricsScale})`, transformOrigin: 'bottom right' }}
          className={`fixed bottom-24 right-4 md:bottom-32 md:right-8 z-40 w-[calc(100%-2rem)] md:w-full max-w-[420px] border backdrop-blur-xl px-4 py-3 md:px-6 md:py-4 rounded-2xl md:rounded-3xl cursor-grab active:cursor-grabbing group overflow-visible ${glass}`}
        >
          <ControlOverlay scale={lyricsScale} onScale={(s) => onUpdateScale('lyrics', s)} />
          {/* A warm glow on the left edge */}
          <span className="absolute left-0 top-3 bottom-3 w-1 rounded-full bg-gradient-to-b from-amber-400 via-orange-500 to-red-500" style={{ boxShadow: '0 0 12px rgba(249,115,22,.6)' }} />
          <LyricLineView line={currentLyric} next={nextLyric} isLight={isLight} />
        </div>
      )}

      {/* 1. Music player */}
      <div
        onMouseDown={(e) => startDragging(e, 'player')}
        onTouchStart={(e) => startDragging(e, 'player')}
        style={{ transform: `translate(${playerPos.x}px, ${playerPos.y}px) scale(${playerScale})`, transformOrigin: 'bottom right' }}
        className={`fixed bottom-4 right-4 md:bottom-8 md:right-8 z-40 w-[calc(100%-2rem)] md:w-full max-w-[420px] border backdrop-blur-2xl rounded-2xl md:rounded-3xl p-3 md:p-4 flex items-center gap-3 md:gap-4 cursor-grab active:cursor-grabbing group ${glass}`}
      >
        <ControlOverlay scale={playerScale} onScale={(s) => onUpdateScale('player', s)} />

        <button
          ref={playBtn}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause music' : 'Play music'}
          className="relative flex-shrink-0 w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center text-white transition-transform active:scale-90 cursor-pointer"
          style={{ background: 'linear-gradient(180deg, #fb923c 0%, #f97316 45%, #dc2626 100%)', boxShadow: 'inset 0 2px 0 rgba(255,255,255,.35), inset 0 -3px 6px rgba(124,45,18,.5)' }}
        >
          <span data-ripple className="absolute inset-0 rounded-full border-2 border-orange-400 pointer-events-none" style={{ opacity: 0 }} />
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
              <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500" style={{ width: `${progress}%` }} />
            </div>
            <span className="absolute w-3 h-3 -ml-1.5 rounded-full bg-white shadow opacity-0 group-hover/seek:opacity-100 transition-opacity" style={{ left: `${progress}%`, boxShadow: '0 0 8px rgba(249,115,22,.8)' }} />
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
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${showLyrics ? 'text-orange-400 bg-orange-500/10' : `${muted} hover:text-orange-400`}`}
          >
            <Music2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
          </button>
          <button
            onClick={() => setShowViz((v) => !v)}
            title={showViz ? 'Hide the music visualizer' : 'Show the music visualizer'}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${showViz ? 'text-orange-400 bg-orange-500/10' : `${muted} hover:text-orange-400`}`}
          >
            <AudioLines className="w-3.5 h-3.5 md:w-4 md:h-4" />
          </button>
          <div className="hidden sm:flex items-center gap-1.5 ml-1">
            <button onClick={() => setVolume((v) => (v > 0 ? 0 : 0.5))} className={`cursor-pointer ${muted} hover:text-orange-400`} title="Mute">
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
              className="w-14 md:w-16 h-1 rounded-full appearance-none cursor-pointer accent-orange-500"
              style={{ background: `linear-gradient(90deg, #f97316 ${volume * 100}%, ${isLight ? '#e2e8f0' : 'rgba(255,255,255,.12)'} ${volume * 100}%)` }}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default MediaPlayer;
