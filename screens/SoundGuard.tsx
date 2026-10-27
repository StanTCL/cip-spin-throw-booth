import { useEffect } from 'react';
import type { SoundMode } from '../session/settings';

/**
 * Keeps a station quiet when staff choose "Effects only" or "Silent" (staff menu → Sound), so
 * several stations side by side don't play over each other. The big screen plays the theme
 * song and its lyrics instead.
 *
 * It works from outside the wheel (the wheel's own music player is unchanged): any song that
 * starts is stopped at once, so its lyrics don't run either; videos keep playing, muted.
 */
const SoundGuard: React.FC<{ mode: SoundMode }> = ({ mode }) => {
  useEffect(() => {
    if (mode === 'full') return;
    const quiet = (el: HTMLMediaElement) => {
      if (el instanceof HTMLVideoElement) el.muted = true;
      else if (!el.paused) el.pause();
    };
    const onPlay = (e: Event) => {
      const el = e.target;
      if (el instanceof HTMLMediaElement && !el.muted) quiet(el);
    };
    document.querySelectorAll('audio, video').forEach((el) => quiet(el as HTMLMediaElement));
    document.addEventListener('play', onPlay, true);
    return () => document.removeEventListener('play', onPlay, true);
  }, [mode]);
  return null;
};

export default SoundGuard;
