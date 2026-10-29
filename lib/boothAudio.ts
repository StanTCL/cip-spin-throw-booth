import { useSyncExternalStore } from 'react';

/**
 * The one theme song the booth plays (screens/BoothMusic.tsx owns it), shared by every
 * screen's music player and lyrics, so the song carries on from the wheel to the dart page
 * without restarting, and every player shows the same song.
 *
 * `userPaused`: someone pressed pause on a player. The booth music then stays paused (it
 * doesn't start again on the next key press) until someone presses play.
 */

type Listener = () => void;
let el: HTMLAudioElement | null = null;
let userPaused = false;
let followsTv = false;
const subs = new Set<Listener>();
const emit = () => subs.forEach((f) => f());

export const boothAudio = {
  get el() {
    return el;
  },
  set(next: HTMLAudioElement | null) {
    if (el === next) return;
    el = next;
    emit();
  },
  /** The TV is playing the song: this laptop follows it silently (play / pause are off). */
  get followsTv() {
    return followsTv;
  },
  setFollowsTv(v: boolean) {
    if (followsTv === v) return;
    followsTv = v;
    emit();
  },
  get userPaused() {
    return userPaused;
  },
  set userPaused(v: boolean) {
    userPaused = v;
  },
  subscribe(f: Listener) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};

/** True while this laptop follows the TV's song silently. */
export function useFollowsTv(): boolean {
  return useSyncExternalStore(boothAudio.subscribe, () => followsTv, () => false);
}

/** The shared booth song, or null when there is none (e.g. free-play mode). */
export function useBoothAudio(): HTMLAudioElement | null {
  return useSyncExternalStore(boothAudio.subscribe, () => el, () => null);
}
