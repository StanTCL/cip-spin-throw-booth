import React, { useEffect, useState } from 'react';
import settings from '../content/settings.json';
import { loadStore, type CardStore } from './store';
import { DEMO_COUNT } from './wallDemo';
import { glassCard, LyricsBody, musicShown, PlayerBody, useMusicShown, useSong } from '../components/music';
import { Arrangeable, useArrange } from '../screens/arrange';

/**
 * The booth's theme song on the big screen (the wall), with the same music player as the booth
 * (play / pause, progress you can click to jump, time, lyrics on/off, volume) and the lyrics
 * coming in word by word, big and white with no box behind them. Browsers only allow sound
 * after a click, so staff press play once; it then loops. ?music=off hides the music.
 *
 * Both parts can be moved, resized and layered (press ` on the TV to arrange).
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
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [failed, setFailed] = useState(false);
  const song = useSong('', !failed, audio);
  const show = useMusicShown();
  const { arranging } = useArrange();

  useEffect(() => {
    if (!SONG || OFF) return;
    const a = new Audio(SONG);
    a.loop = true;
    a.volume = 0.6;
    a.preload = 'auto';
    a.addEventListener('error', () => setFailed(true));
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
  }, []);

  if (!SONG || OFF) return null;
  const hasLine = LYRICS.some((l) => song.time >= l.startTime && song.time <= l.endTime);

  return (
    <>
      {/* Lyrics: big and white, no box, along the bottom */}
      {((song.playing && show.lyrics && hasLine) || arranging) && (
        <Arrangeable id="wall.lyrics" label="Lyrics" origin="bottom center" className={`absolute bottom-[64px] inset-x-0 mx-auto w-[min(1100px,80vw)] ${arranging ? '' : 'pointer-events-none'}`}>
          <div className="px-6 py-2">
            <LyricsBody lyrics={LYRICS} time={song.time} isLight={!!light} placeholder big />
          </div>
        </Arrangeable>
      )}

      {/* Music player: bottom left */}
      <Arrangeable id="wall.music" label="Music player" origin="bottom left" className="absolute left-5 bottom-[44px] w-[min(400px,30vw)]">
        <div className={`rounded-2xl md:rounded-3xl p-3 flex items-center gap-3 ${glassCard(!!light)}`}>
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
      </Arrangeable>
    </>
  );
};

export default WallMusic;
