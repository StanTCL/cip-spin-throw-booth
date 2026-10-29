import React from 'react';
import { INITIAL_CONTENT, STORAGE_KEY } from '../constants';
import { resolveMedia } from '../lib/media';
import type { LyricLine } from '../types';
import { glassCard, LyricsBody, musicShown, PlayerBody, useMusicShown, useSong } from '../components/music';
import { BoxVisualizer, type VisualizerStyle } from '../components/visualizers';
import { Arrangeable, useArrange } from './arrange';
import { readBoothLook } from './boothLook';

/**
 * The music on the dart page: the same player and lyrics as the wheel screen, showing the same
 * song (the booth's one shared song, so it simply carries on from the wheel). Each part can be
 * moved, resized and layered with staff menu → Arrange the throw screen. When the visualizer style sits
 * in a box (Dots or Bars) it shows here too; Halo is drawn round the dartboard instead.
 */

function wheelSong(): { url: string; lyrics: LyricLine[] } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return {
      url: resolveMedia(saved?.themeSongUrl || INITIAL_CONTENT.themeSongUrl) || '',
      lyrics: Array.isArray(saved?.lyrics) ? saved.lyrics : INITIAL_CONTENT.lyrics ?? [],
    };
  } catch {
    return { url: resolveMedia(INITIAL_CONTENT.themeSongUrl) || '', lyrics: INITIAL_CONTENT.lyrics ?? [] };
  }
}

const ThrowMusic: React.FC<{ visualizerStyle: VisualizerStyle; musicAllowed: boolean }> = ({ visualizerStyle, musicAllowed }) => {
  const [{ url, lyrics }] = React.useState(wheelSong);
  const song = useSong(url, musicAllowed);
  const show = useMusicShown();
  const { arranging } = useArrange();
  const [look] = React.useState(readBoothLook);
  const isLight = look.theme === 'light';
  const glass = glassCard(isLight);
  const hasLine = lyrics.some((l) => song.time >= l.startTime && song.time <= l.endTime);

  return (
    <>
      {/* Lyrics: top middle, between the title and the board */}
      {((show.lyrics && hasLine) || arranging) && (
        <Arrangeable id="throw.lyrics" label="Lyrics" origin="top center" className="absolute top-5 inset-x-0 mx-auto w-[min(440px,40vw)]">
          <div className={`px-5 py-3 rounded-2xl md:rounded-3xl ${glass}`}>
            <LyricsBody lyrics={lyrics} time={song.time} isLight={isLight} placeholder />
          </div>
        </Arrangeable>
      )}

      {/* Visualizer box (Dots or Bars) */}
      {visualizerStyle !== 'halo' && (show.viz || arranging) && (
        <Arrangeable id="throw.visualizer" label="Music visualizer" origin="bottom left" className="absolute left-8 bottom-[104px] w-[min(360px,30vw)] h-16 md:h-20">
          <div className="w-full h-full px-3 pt-3 pb-2.5">
            <BoxVisualizer style={visualizerStyle} isLight={isLight} />
          </div>
        </Arrangeable>
      )}

      {/* Music player: bottom left */}
      <Arrangeable id="throw.music" label="Music player" origin="bottom left" className="absolute left-8 bottom-5 w-[min(420px,36vw)]">
        <div className={`rounded-2xl md:rounded-3xl p-3 flex items-center gap-3 ${glass}`}>
          <PlayerBody
            song={song}
            isLight={isLight}
            showLyrics={show.lyrics}
            onShowLyrics={(on) => musicShown.set({ lyrics: on })}
            showViz={show.viz}
            onShowViz={(on) => musicShown.set({ viz: on })}
          />
        </div>
      </Arrangeable>
    </>
  );
};

export default ThrowMusic;
