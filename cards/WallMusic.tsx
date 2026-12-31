import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import settings from '../content/settings.json';
import { loadStore, type CardStore } from './store';
import { DEMO_COUNT } from './wallDemo';
import { LOCAL_SONG, REMOTE_SONG } from './tvSong';
import { glassCard, LyricsBody, musicShown, PlayerBody, useMusicShown, useSong } from '../components/music';
import { Arrangeable, useArrange } from '../screens/arrange';

/**
 * The booth's theme song on the big screen (the wall), with the same music player as the booth
 * (play / pause, progress you can click to jump, time, lyrics on/off, volume) and the lyrics
 * coming in word by word, big and white with no box behind them. Browsers only allow sound
 * after a click, so staff press play once; it then loops. ?music=off hides the music.
 *
 * The player sits on the TV's settings screen (press ` on the TV); the lyrics show along the top
 * of the TV while it plays, and can be moved and resized (settings → Move and resize parts).
 *
 * While it plays, it tells the booth laptops (config/music in the database), so they go quiet
 * and only follow along: their lyrics, visualizer and player stay in step with the TV.
 */

interface Line {
  startTime: number;
  endTime: number;
  text: string;
}

const SONG: string = REMOTE_SONG; // (the backup copy on the TV's website takes over if this can't be reached)
const LYRICS: Line[] = ((settings as { lyrics?: Line[] }).lyrics ?? []).filter((l) => l && typeof l.text === 'string');
const OFF = new URLSearchParams(window.location.search).get('music') === 'off';

export const WallMusic: React.FC<{ light?: boolean; host?: HTMLElement | null }> = ({ light, host }) => {
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [failed, setFailed] = useState(false);
  const song = useSong('', !failed, audio);
  const show = useMusicShown();
  const { arranging } = useArrange();

  useEffect(() => {
    if (!SONG || OFF) return;
    // The song's usual address (od.lk) first. If it can't be reached (no internet, or od.lk is
    // down), switch to the backup copy on the TV's own website, carrying on from the same place
    // (and playing on if it was playing). "Save for offline" keeps that backup copy.
    let alive = true;
    let cleanup = start(REMOTE_SONG, (old, wasPlaying) => {
      const at = old.currentTime;
      cleanup();
      if (alive) cleanup = start(LOCAL_SONG, undefined, { at, play: wasPlaying });
    });
    return () => {
      alive = false;
      cleanup();
    };
  }, []);

  /** Start the song from this address; returns the clean-up. `onFail` tries the backup instead. */
  function start(
    src: string,
    onFail?: (a: HTMLAudioElement, wasPlaying: boolean) => void,
    from?: { at: number; play: boolean },
  ): () => void {
    const a = new Audio(src);
    a.loop = true;
    a.volume = 0.6;
    a.preload = 'auto';
    let wanted = false; // someone pressed play (and not pause)
    a.addEventListener('play', () => (wanted = true));
    a.addEventListener('pause', () => {
      if (!a.error) wanted = false;
    });
    a.addEventListener('error', () => (onFail ? onFail(a, wanted) : setFailed(true)));
    if (from) {
      if (from.at > 0) a.addEventListener('loadedmetadata', () => (a.currentTime = Math.min(from.at, Math.max(0, a.duration - 1))), { once: true });
      if (from.play) a.play().catch(() => {});
    }
    setFailed(false);
    setAudio(a);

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
    // (A demo wall, ?demo=…, never tells the laptops anything.)
    (DEMO_COUNT === null ? loadStore() : Promise.resolve(null))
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
      setAudio(null);
    };
  }

  if (!SONG || OFF) return null;
  const hasLine = LYRICS.some((l) => song.time >= l.startTime && song.time <= l.endTime);
  const player = (
    <div className={`rounded-2xl md:rounded-3xl p-3 flex items-center gap-3 w-full ${glassCard(!!light)}`}>
      <PlayerBody
        song={song}
        isLight={!!light}
        showLyrics={show.lyrics}
        onShowLyrics={(on) => musicShown.set({ lyrics: on })}
        showViz={show.viz}
        onShowViz={(on) => musicShown.set({ viz: on })}
        noViz
        problem={failed ? 'unavailable' : undefined}
      />
    </div>
  );

  return (
    <>
      {/* Lyrics: big and white, no box, along the top (on the TV, out of the way of the tree's cards) */}
      {((song.playing && show.lyrics && hasLine) || arranging) && (
        <Arrangeable id="wall.lyrics" label="Lyrics" origin="top center" className={`absolute top-[18px] inset-x-0 mx-auto w-[min(900px,50vw)] z-[3500] ${arranging ? '' : 'pointer-events-none'}`}>
          <div className="px-6 py-2">
            <LyricsBody lyrics={LYRICS} time={song.time} isLight={!!light} placeholder big />
          </div>
        </Arrangeable>
      )}

      {/* Music player: on the settings screen when there is one, else bottom left */}
      {host ? (
        createPortal(player, host)
      ) : (
        <Arrangeable id="wall.music" label="Music player" origin="bottom left" className="absolute left-5 bottom-[44px] w-[min(400px,30vw)]">
          {player}
        </Arrangeable>
      )}
    </>
  );
};

export default WallMusic;
