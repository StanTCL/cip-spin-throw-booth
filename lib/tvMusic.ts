import type { CardStore, TvMusic } from '../cards/store';

/**
 * Following the TV's theme song (booth laptops). The TV (wall page) notes in the database when
 * it plays, pauses and each time the song starts over. From that, a laptop works out where the
 * TV's song is right now, so it can run its own copy silently at the same place (lyrics,
 * visualizer and player in step with the TV, and only the TV is heard).
 *
 * The TV is "leading" while its last note says playing and is no older than one song plus a
 * little (it notes every time the song starts over). If the TV is closed, paused or loses its
 * connection, that runs out and the laptop plays the music itself again.
 */

let last: TvMusic | null = null;
/** This laptop's clock minus the database's clock (ms), from fresh notes. */
let offset = 0;
let offsetKnown = false;
let first = true;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Small extra for the time the note takes to travel (seconds). */
const TRAVEL_S = 0.15;

export function onTvNote(s: TvMusic | null) {
  // The first note after starting to watch is an old one (sent minutes ago): it can't tell us
  // the clock difference. Every note after that arrives within moments of being sent.
  if (s && s.live && !first) {
    const sample = s.receivedAt - s.at;
    if (Math.abs(sample) < 10 * 60 * 1000 && (!offsetKnown || sample < offset)) {
      offset = sample;
      offsetKnown = true;
    }
  }
  first = false;
  last = s;
  emit();
}

/** Where the TV's song is now (seconds), or null when the TV isn't playing. */
export function tvPosition(now = Date.now(), note = last, clock = offset): number | null {
  if (!note || !note.playing || !(note.dur > 0)) return null;
  const age = now - clock - note.at;
  if (age < -5000 || age > note.dur * 1000 + 45000) return null; // stale: the TV stopped noting
  return (((note.pos + age / 1000 + TRAVEL_S) % note.dur) + note.dur) % note.dur;
}

export const tvMusic = {
  position: (now?: number) => tvPosition(now),
  leading: (now?: number) => tvPosition(now) !== null,
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};

/** Start following the TV (booth). Returns the clean-up. */
export function watchTv(store: CardStore): () => void {
  first = true;
  return store.watchTvMusic(onTvNote);
}
