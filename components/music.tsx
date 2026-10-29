import React, { useEffect, useRef, useState } from 'react';
import { animate, stagger, utils } from 'animejs';
import { Play, Pause, Volume2, VolumeX, Music2, AudioLines, Tv } from 'lucide-react';
import { LyricLine } from '../types';
import { trackMusic } from '../lib/musicBus';
import { boothAudio, useBoothAudio, useFollowsTv } from '../lib/boothAudio';

/**
 * The music player and lyrics, as pieces any booth screen can place (the wheel screen and the
 * dart page use them):
 *  - useSong: the song itself. Normally the booth's one shared song (lib/boothAudio.ts), so it
 *    carries on from screen to screen; in free-play mode (no booth music) the player has its own.
 *  - PlayerCard: play / pause, song progress (click to jump), time, lyrics and visualizer
 *    on/off, volume.
 *  - LyricsCard: the line being sung, word by word, with a bar showing how long the line lasts
 *    and the next line underneath.
 */

export const fmt = (s: number) => {
  if (!isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The liquid-glass card the player and lyrics share (styles.css → .cip-glass). */
export const glassCard = (isLight: boolean) => (isLight ? 'cip-glass cip-glass--light text-slate-900' : 'cip-glass text-white');

// ---------------------------------------------------------------------------------------------
export interface Song {
  playing: boolean;
  time: number;
  duration: number;
  volume: number;
  /** False when this station's sound is set to Effects only / Silent: play is switched off. */
  allowed: boolean;
  /** The TV is playing the song: this player follows it (no sound here; play / pause are off). */
  followsTv: boolean;
  toggle: () => void;
  seekTo: (fraction: number) => void;
  setVolume: (v: number) => void;
}

/**
 * The song a player shows. `ownUrl` is only used when there is no shared booth song (free-play).
 * `allowed`: this station may play music (staff menu → Sound → Full).
 */
export function useSong(ownUrl: string, allowed = true, external?: HTMLAudioElement | null): Song {
  const booth = useBoothAudio();
  // The TV passes its own song (`external`); the booth screens use the booth's shared song.
  const shared = external !== undefined ? external : booth;
  const tvLeads = useFollowsTv();
  const followsTv = external === undefined && !!shared && tvLeads;
  const [own, setOwn] = useState<HTMLAudioElement | null>(null);
  const el = shared ?? own;
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVol] = useState(0.5);

  // Free-play: no booth song, so this player has its own.
  useEffect(() => {
    if (shared || external !== undefined || !ownUrl) {
      setOwn(null);
      return;
    }
    const a = new Audio(ownUrl);
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0.5;
    const untrack = trackMusic(a);
    setOwn(a);
    return () => {
      a.pause();
      untrack();
    };
  }, [shared, ownUrl]);

  // Follow the song.
  useEffect(() => {
    if (!el) return;
    const sync = () => {
      setPlaying(!el.paused);
      setTime(el.currentTime);
      setDuration(isFinite(el.duration) ? el.duration : 0);
      setVol(el.volume);
    };
    sync();
    const onTime = () => setTime(el.currentTime);
    const onMeta = () => setDuration(isFinite(el.duration) ? el.duration : 0);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onVol = () => setVol(el.volume);
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onMeta);
    el.addEventListener('durationchange', onMeta);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('volumechange', onVol);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onMeta);
      el.removeEventListener('durationchange', onMeta);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('volumechange', onVol);
    };
  }, [el]);

  // Sound switched off at this station: a free-play player stops too.
  useEffect(() => {
    if (!allowed && own && !own.paused) own.pause();
  }, [allowed, own]);

  return {
    playing,
    time,
    duration,
    volume,
    allowed,
    followsTv,
    toggle: () => {
      if (!el || !allowed || followsTv) return;
      if (el.paused) {
        boothAudio.userPaused = false;
        el.play().catch(() => setPlaying(false));
      } else {
        boothAudio.userPaused = true;
        el.pause();
      }
    },
    seekTo: (f) => {
      if (!el || !duration || followsTv) return;
      el.currentTime = Math.max(0, Math.min(1, f)) * duration;
    },
    setVolume: (v) => {
      if (el) el.volume = Math.max(0, Math.min(1, v));
      setVol(v);
    },
  };
}

// ---------------------------------------------------------------------------------------------
/** Lyrics: the current line arrives word by word. */
const LyricLineView: React.FC<{ line: LyricLine; next?: LyricLine; isLight: boolean; big?: boolean }> = ({ line, next, isLight, big }) => {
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
      <p ref={words} className={`${big ? 'text-3xl md:text-5xl' : 'text-base md:text-xl'} font-black italic tracking-tight leading-snug text-center select-none pointer-events-none`}>
        {line.text.split(/\s+/).map((w, i) => (
          <span
            key={`${line.startTime}-${i}`}
            data-w
            className={`inline-block mr-[0.3em] last:mr-0 ${isLight ? 'text-slate-900' : 'text-white'}`}
            style={isLight ? undefined : { textShadow: big ? '0 2px 4px rgba(0,0,0,.6), 0 4px 24px rgba(0,0,0,.75)' : '0 2px 10px rgba(0,0,0,.45)' }}
          >
            {w}
          </span>
        ))}
      </p>
      <div className={`${big ? 'mt-3 h-1 max-w-[60%] mx-auto' : 'mt-2 h-[3px]'} w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
        <div ref={bar} className="h-full w-full origin-left rounded-full bg-red-600" style={{ transform: 'scaleX(0)' }} />
      </div>
      {next && (
        <p
          className={`${big ? 'mt-2 text-lg md:text-2xl' : 'mt-1.5 text-[11px] md:text-sm'} font-bold text-center truncate select-none ${isLight ? 'text-slate-400' : 'text-white/35'}`}
          style={big && !isLight ? { textShadow: '0 2px 12px rgba(0,0,0,.8)' } : undefined}
        >
          {next.text}
        </p>
      )}
    </>
  );
};

/** The line being sung, at `time` seconds into the song. */
export function currentLine(lyrics: LyricLine[], time: number) {
  const i = lyrics.findIndex((l) => time >= l.startTime && time <= l.endTime);
  return { line: i >= 0 ? lyrics[i] : undefined, next: i >= 0 ? lyrics[i + 1] : undefined };
}

/** The lyrics card's inside (the screen gives it its glass card and place). */
export const LyricsBody: React.FC<{ lyrics: LyricLine[]; time: number; isLight: boolean; placeholder?: boolean; big?: boolean }> = ({ lyrics, time, isLight, placeholder, big }) => {
  const { line, next } = currentLine(lyrics, time);
  if (line) return <LyricLineView line={line} next={next} isLight={isLight} big={big} />;
  return placeholder ? <p className="text-base md:text-xl font-black italic text-center opacity-50 select-none">Lyrics show here while the song plays</p> : null;
};

// ---------------------------------------------------------------------------------------------
/** A few small bars by the title that dance while the song plays. */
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

/** The player card's inside (the screen gives it its glass card and place). */
export const PlayerBody: React.FC<{
  song: Song;
  isLight: boolean;
  showLyrics: boolean;
  onShowLyrics: (on: boolean) => void;
  showViz: boolean;
  onShowViz: (on: boolean) => void;
  /** No visualizer on this screen (the TV): hide its button. */
  noViz?: boolean;
  /** Shown under the title when the song can't play (e.g. no internet). */
  problem?: string;
}> = ({ song, isLight, showLyrics, onShowLyrics, showViz, onShowViz, noViz, problem }) => {
  const progress = song.duration ? (song.time / song.duration) * 100 : 0;
  const muted = isLight ? 'text-slate-500' : 'text-slate-400';
  return (
    <>
      <button
        data-music-control
        onMouseDown={(e) => e.stopPropagation()}
        onClick={song.toggle}
        disabled={!song.allowed || song.followsTv}
        aria-label={song.followsTv ? 'Playing on the TV' : song.playing ? 'Pause music' : 'Play music'}
        title={song.followsTv ? 'The TV is playing the music; this laptop follows along quietly' : song.allowed ? undefined : 'Music is off at this station (staff menu → Sound)'}
        className={`flex-shrink-0 w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center text-white transition-all active:scale-90 shadow-lg cursor-pointer disabled:cursor-not-allowed ${
          song.followsTv ? 'bg-red-600/80 shadow-red-600/20' : 'bg-red-600 hover:bg-red-500 disabled:bg-slate-600 shadow-red-600/20'
        }`}
      >
        {song.followsTv ? (
          <Tv className="w-5 h-5 md:w-6 md:h-6" />
        ) : song.playing ? (
          <Pause className="w-5 h-5 md:w-6 md:h-6 fill-current" />
        ) : (
          <Play className="w-5 h-5 md:w-6 md:h-6 fill-current translate-x-[1px]" />
        )}
      </button>

      <div className="flex-1 flex flex-col gap-1.5 min-w-0 select-none">
        <div className="flex items-center gap-2 px-0.5">
          <MiniEq on={song.playing} />
          <span className={`text-[9px] md:text-[10px] font-black uppercase tracking-[0.2em] whitespace-nowrap ${muted}`}>CIP Theme Song</span>
          {problem && <span className="text-[9px] md:text-[10px] font-bold whitespace-nowrap text-amber-400">· {problem}</span>}
          {song.followsTv && <span className="text-[9px] md:text-[10px] font-black uppercase tracking-[0.15em] whitespace-nowrap text-red-500">· on the TV</span>}
        </div>
        <div className="flex items-center gap-2">
          {/* Progress: click to jump */}
          <div
            data-music-control
            onMouseDown={(e) => {
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              song.seekTo((e.clientX - r.left) / r.width);
            }}
            role="slider"
            aria-label="Song position"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            className={`relative flex-1 h-3 flex items-center group/seek ${song.followsTv ? '' : 'cursor-pointer'}`}
            title={song.followsTv ? 'Following the TV' : 'Click to jump'}
          >
            <div className={`relative h-1.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
              <div className="absolute inset-y-0 left-0 rounded-full bg-red-600" style={{ width: `${progress}%` }} />
            </div>
            <span className="absolute w-3 h-3 -ml-1.5 rounded-full bg-white shadow opacity-0 group-hover/seek:opacity-100 transition-opacity" style={{ left: `${progress}%`, boxShadow: '0 0 8px rgba(220,38,38,.8)' }} />
          </div>
          <span className={`flex-shrink-0 text-[9px] md:text-[10px] font-bold tabular-nums whitespace-nowrap ${muted}`}>
            {fmt(song.time)} / {fmt(song.duration)}
          </span>
        </div>
      </div>

      <div data-music-control onMouseDown={(e) => e.stopPropagation()} className="flex items-center gap-1 md:gap-1.5">
        <button
          onClick={() => onShowLyrics(!showLyrics)}
          title={showLyrics ? 'Hide the lyrics' : 'Show the lyrics'}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${showLyrics ? 'text-red-500' : `${muted} hover:text-red-500`}`}
        >
          <Music2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
        </button>
        {!noViz && <button
          onClick={() => onShowViz(!showViz)}
          title={showViz ? 'Hide the music visualizer' : 'Show the music visualizer'}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${showViz ? 'text-red-500' : `${muted} hover:text-red-500`}`}
        >
          <AudioLines className="w-3.5 h-3.5 md:w-4 md:h-4" />
        </button>}
        <div className={`${song.followsTv ? 'hidden' : 'hidden sm:flex'} items-center gap-1.5 ml-1`}>
          <button onClick={() => song.setVolume(song.volume > 0 ? 0 : 0.5)} className={`cursor-pointer ${muted} hover:text-red-500`} title="Mute">
            {song.volume > 0 ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={song.volume}
            onChange={(e) => song.setVolume(parseFloat(e.target.value))}
            aria-label="Volume"
            className="w-14 md:w-16 h-1 rounded-full appearance-none cursor-pointer accent-red-600"
            style={{ background: `linear-gradient(90deg, #dc2626 ${song.volume * 100}%, ${isLight ? '#e2e8f0' : 'rgba(255,255,255,.12)'} ${song.volume * 100}%)` }}
          />
        </div>
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------------------------
/** Lyrics on / off and visualizer on / off, shared by every screen (so they stay as set). */
let shown = { lyrics: true, viz: true };
const showSubs = new Set<() => void>();
export const musicShown = {
  get: () => shown,
  set(p: Partial<typeof shown>) {
    shown = { ...shown, ...p };
    showSubs.forEach((f) => f());
  },
  subscribe(f: () => void) {
    showSubs.add(f);
    return () => {
      showSubs.delete(f);
    };
  },
};
export function useMusicShown() {
  return React.useSyncExternalStore(musicShown.subscribe, musicShown.get, musicShown.get);
}
