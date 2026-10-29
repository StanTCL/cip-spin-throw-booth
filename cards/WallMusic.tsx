import React, { useEffect, useRef, useState } from 'react';
import settings from '../content/settings.json';
import { loadStore, type CardStore } from './store';

/**
 * The booth's theme song and its lyrics, played by the big screen (the wall) instead of every
 * game station, so several stations side by side don't clash. Browsers only allow sound after
 * a click, so staff click "Play booth music" once; it then loops. ?music=off hides the button.
 *
 * While it plays, it tells the booth laptops (config/music in the database), so they go quiet
 * and only follow along: their lyrics, visualizer and player stay in step with the TV.
 */

interface Line {
  startTime: number;
  endTime: number;
  text: string;
}

const SONG: string = (settings as { themeSongUrl?: string }).themeSongUrl ?? '';
const LYRICS: Line[] = ((settings as { lyrics?: Line[] }).lyrics ?? []).filter((l) => l && typeof l.text === 'string');
const OFF = new URLSearchParams(window.location.search).get('music') === 'off';

export const WallMusic: React.FC<{ light?: boolean }> = ({ light }) => {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [line, setLine] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!SONG || OFF) return;
    const a = new Audio(SONG);
    a.loop = true;
    a.volume = 0.6;
    a.preload = 'auto';
    a.addEventListener('timeupdate', () => {
      const t = a.currentTime;
      setLine(LYRICS.find((l) => t >= l.startTime && t <= l.endTime)?.text ?? '');
    });
    a.addEventListener('play', () => setPlaying(true));
    a.addEventListener('pause', () => setPlaying(false));
    a.addEventListener('error', () => setFailed(true));
    audio.current = a;

    // Tell the booth laptops (through the database) whether the song is playing here and where,
    // so they go quiet and follow along: on play, pause, a jump, and each time the song starts
    // over (about every 3 minutes, so a few notes an hour).
    let store: CardStore | null = null;
    let lastSent = 0;
    let pending: number | undefined;
    let lastTime = 0;
    const note = () => {
      if (!store || !isFinite(a.duration) || a.duration <= 0) return;
      const wait = 1500 - (Date.now() - lastSent);
      window.clearTimeout(pending);
      if (wait > 0) {
        pending = window.setTimeout(note, wait);
        return;
      }
      lastSent = Date.now();
      store.setTvMusic({ playing: !a.paused, pos: a.currentTime, dur: a.duration }).catch(() => {});
    };
    loadStore()
      .then((st) => {
        store = st;
        if (!a.paused) note();
      })
      .catch(() => {});
    const onLoop = () => {
      // The song started over (it loops): note it, so the laptops stay in step.
      if (a.currentTime + 1 < lastTime) note();
      lastTime = a.currentTime;
    };
    a.addEventListener('play', note);
    a.addEventListener('pause', note);
    a.addEventListener('seeked', note);
    a.addEventListener('timeupdate', onLoop);
    // Closing the TV page: tell the laptops to play the music themselves again.
    const bye = () => {
      if (store && !a.paused) store.setTvMusic({ playing: false, pos: a.currentTime, dur: a.duration || 1 }).catch(() => {});
    };
    window.addEventListener('pagehide', bye);
    return () => {
      window.removeEventListener('pagehide', bye);
      window.clearTimeout(pending);
      bye();
      a.pause();
      audio.current = null;
    };
  }, []);

  if (!SONG || OFF) return null;
  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => setFailed(true));
    else a.pause();
  };

  return (
    <>
      {playing && line && (
        <div className="wall-lyrics" aria-live="off">
          <span key={line}>{line}</span>
        </div>
      )}
      <button onClick={toggle} className={`wall-music ${playing ? 'wall-music--on' : ''} ${light ? 'wall-music--light' : ''}`} title="Booth music (the theme song and its lyrics)">
        {failed ? '⚠️ Music unavailable' : playing ? '🔊 Music on' : '🔈 Play booth music'}
      </button>
      <style>{css}</style>
    </>
  );
};

const css = `
.wall-music { position: absolute; left: 18px; bottom: 46px; z-index: 5; border-radius: 999px; padding: 6px 14px; font: 800 12px/1 Inter, system-ui, sans-serif; color: #cbd5e1; background: rgba(15,23,42,.75); border: 1px solid rgba(255,255,255,.12); cursor: pointer; opacity: .55; transition: opacity .2s; }
.wall-music:hover, .wall-music--on { opacity: 1; }
.wall-music--on { opacity: .35; }
.wall-music--light { color: #334155; background: rgba(255,255,255,.8); border-color: rgba(15,23,42,.12); }
.wall-lyrics { position: absolute; left: 50%; bottom: 52px; transform: translateX(-50%); z-index: 4; max-width: 80%; text-align: center; pointer-events: none; }
.wall-lyrics span { display: inline-block; padding: 8px 22px; border-radius: 16px; background: rgba(2,6,23,.65); backdrop-filter: blur(6px); font: 900 italic 28px/1.25 Inter, system-ui, sans-serif; letter-spacing: -0.01em; color: #fff; text-shadow: 0 2px 10px rgba(0,0,0,.6); animation: wl-in .35s ease-out both; }
@keyframes wl-in { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
`;

export default WallMusic;
