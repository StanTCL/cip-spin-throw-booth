import { useEffect, useRef } from 'react';
import { INITIAL_CONTENT, STORAGE_KEY } from '../constants';
import { resolveMedia } from '../lib/media';
import { trackMusic } from '../lib/musicBus';
import { boothAudio } from '../lib/boothAudio';

/**
 * Background music for the booth screens: the theme song plays on through every stage
 * (start, name, wheel, darts, card, claim) without stopping between screens. It lives
 * outside the wheel, so the wheel itself is unchanged. Only the booth plays it: the phone
 * card website and the wall have no music.
 *
 * Browsers only allow sound after someone presses something, so it starts on the first key
 * or button press. It is the one song every screen's music player and lyrics show (lib/
 * boothAudio.ts), so it carries on from the wheel to the dart page. Pressing pause on a player
 * keeps it paused until someone presses play. Other music or video playing makes it step aside.
 */

function themeSongUrl(): string {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    const url = saved?.themeSongUrl || INITIAL_CONTENT.themeSongUrl;
    return resolveMedia(url) || '';
  } catch {
    return resolveMedia(INITIAL_CONTENT.themeSongUrl) || '';
  }
}

const BoothMusic: React.FC<{ volume: number }> = ({ volume }) => {
  const audio = useRef<HTMLAudioElement | null>(null);
  const others = useRef(new Set<HTMLMediaElement>()); // the wheel's player, when playing
  const unlocked = useRef(false);

  useEffect(() => {
    const src = themeSongUrl();
    if (!src) return;
    const a = new Audio(src);
    a.loop = true;
    a.preload = 'auto';
    audio.current = a;
    const untrack = trackMusic(a); // so the music visualizer moves with it
    boothAudio.set(a); // the wheel's and dart page's players and lyrics use this same song

    const start = (e: Event) => {
      unlocked.current = true;
      // A press on a music player's own buttons is left to the player (play / pause).
      if (e.target instanceof Element && e.target.closest('[data-music-control]')) return;
      if (boothAudio.userPaused) return; // someone paused it on a player
      if (a.paused && a.volume > 0 && others.current.size === 0) a.play().catch(() => {});
    };
    // Step aside while any other music or video plays (e.g. the wheel's own player).
    const onPlay = (e: Event) => {
      const el = e.target as HTMLMediaElement;
      if (el === a || el.muted) return;
      others.current.add(el);
      a.pause();
    };
    const onStop = (e: Event) => {
      const el = e.target as HTMLMediaElement;
      if (!others.current.delete(el)) return;
      if (others.current.size === 0 && unlocked.current && a.volume > 0 && !boothAudio.userPaused) a.play().catch(() => {});
    };
    window.addEventListener('keydown', start, true);
    window.addEventListener('pointerdown', start, true);
    document.addEventListener('play', onPlay, true);
    document.addEventListener('pause', onStop, true);
    document.addEventListener('ended', onStop, true);
    return () => {
      window.removeEventListener('keydown', start, true);
      window.removeEventListener('pointerdown', start, true);
      document.removeEventListener('play', onPlay, true);
      document.removeEventListener('pause', onStop, true);
      document.removeEventListener('ended', onStop, true);
      a.pause();
      untrack();
      if (boothAudio.el === a) boothAudio.set(null);
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    a.volume = Math.max(0, Math.min(1, volume));
    if (volume <= 0) a.pause();
    else if (unlocked.current && a.paused && others.current.size === 0 && !boothAudio.userPaused) a.play().catch(() => {});
  }, [volume]);

  return null;
};

export default BoothMusic;
