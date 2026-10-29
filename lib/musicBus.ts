/**
 * Who is playing music right now, so the music visualizer can move with it.
 *
 * Both players report here: the wheel's music player and the booth's background music
 * (BoothMusic). The visualizer dances while either one plays and rests when both stop.
 *
 * Real sound levels: when the song is stored on this laptop (after "Download all media" it is
 * served from the booth itself), the visualizer listens to the actual music. When the song comes
 * from another website, browsers don't let a page read its sound, and trying would make it go
 * silent, so the visualizer then moves to a steady beat instead. Either way the music plays as
 * normal.
 */

type Listener = () => void;

const playing = new Set<HTMLMediaElement>();
const analysers = new WeakMap<HTMLMediaElement, AnalyserNode>();
const subs = new Set<Listener>();
let ctx: AudioContext | null = null;

const emit = () => subs.forEach((f) => f());

/** True if the browser lets this page read the sound of this address. */
export function canAnalyse(url: string | undefined | null): boolean {
  if (!url) return false;
  if (url.startsWith('data:') || url.startsWith('blob:')) return true;
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

function listenTo(el: HTMLMediaElement) {
  if (analysers.has(el) || !canAnalyse(el.currentSrc || el.src)) return;
  try {
    const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    const c = ctx;
    const hook = () => {
      // Only once the sound system is running: hooking up a paused one would mute the song.
      if (c.state !== 'running' || analysers.has(el)) return;
      const source = c.createMediaElementSource(el);
      const an = c.createAnalyser();
      an.fftSize = 512; // ~86 Hz per band: fine enough to hear the kick drum on its own
      an.smoothingTimeConstant = 0.6;
      source.connect(an);
      an.connect(c.destination);
      analysers.set(el, an);
      emit();
    };
    if (c.state === 'running') hook();
    else c.resume().then(hook).catch(() => {});
  } catch {
    /* the visualizer falls back to a steady beat */
  }
}

/** Report this player's play / pause to the visualizer. Returns the clean-up. */
export function trackMusic(el: HTMLMediaElement): () => void {
  const on = () => {
    playing.add(el);
    listenTo(el);
    emit();
  };
  const off = () => {
    if (playing.delete(el)) emit();
  };
  el.addEventListener('playing', on);
  el.addEventListener('play', on);
  el.addEventListener('pause', off);
  el.addEventListener('ended', off);
  if (!el.paused) on();
  return () => {
    el.removeEventListener('playing', on);
    el.removeEventListener('play', on);
    el.removeEventListener('pause', off);
    el.removeEventListener('ended', off);
    off();
  };
}

export const musicBus = {
  isPlaying: () => playing.size > 0,
  /** The sound levels of the music playing now, if the browser allows reading them. */
  analyser(): AnalyserNode | null {
    for (const el of playing) {
      const a = analysers.get(el);
      if (a) return a;
    }
    return null;
  },
  subscribe(f: Listener) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};
