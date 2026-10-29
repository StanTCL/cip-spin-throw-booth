import React from 'react';
import { LyricLine } from '../types';
import { ArrangeHandles } from '../screens/arrange';
import { BoxVisualizer, type VisualizerStyle } from './visualizers';
import { glassCard, LyricsBody, musicShown, PlayerBody, useMusicShown, useSong } from './music';

/**
 * The wheel screen's music, as three separate parts. Each one can be moved, resized and layered
 * on its own (staff menu → Arrange the wheel screen):
 *  1. Music player, 2. Lyrics (both from components/music.tsx, shared with the dart page),
 *  3. Music visualizer, when its style sits in a box (Dots or Bars; Halo is drawn round the wheel).
 * The song is the booth's one shared song, so it carries on to the dart page.
 */

export type MediaPart = 'player' | 'lyrics' | 'visualizer';

interface MediaPlayerProps {
  lyrics: LyricLine[];
  audioUrl: string;
  theme?: 'dark' | 'light' | 'transparent';
  playerPos: { x: number; y: number };
  playerScale: number;
  lyricsPos: { x: number; y: number };
  lyricsScale: number;
  visualizerPos?: { x: number; y: number };
  visualizerScale?: number;
  onUpdatePos: (type: MediaPart, pos: { x: number; y: number }) => void;
  onUpdateScale: (type: MediaPart, scale: number) => void;
  /** Staff menu → Arrange the wheel screen: show the dashed outlines. */
  arranging?: boolean;
  onResetPart?: (type: MediaPart) => void;
  /** Layers: each part's z-index, and its layer controls for Arrange. */
  layers?: Record<MediaPart, number>;
  layerInfo?: Record<MediaPart, { n: number; total: number; forward: () => void; backward: () => void }>;
  /** Which visualizer style (staff menu). "halo" is drawn around the wheel, so no box here. */
  visualizerStyle?: VisualizerStyle;
  /** This station may play music (staff menu → Sound → Full). */
  musicAllowed?: boolean;
}

const MediaPlayer: React.FC<MediaPlayerProps> = ({
  lyrics,
  audioUrl,
  theme,
  playerPos,
  playerScale,
  lyricsPos,
  lyricsScale,
  visualizerPos = { x: 0, y: 0 },
  visualizerScale = 1,
  onUpdatePos,
  onUpdateScale,
  arranging = false,
  onResetPart,
  layers,
  layerInfo,
  visualizerStyle = 'halo',
  musicAllowed = true,
}) => {
  const song = useSong(audioUrl, musicAllowed);
  const show = useMusicShown();
  const isLight = theme === 'light';
  const glass = glassCard(isLight);
  const hasLine = lyrics.some((l) => song.time >= l.startTime && song.time <= l.endTime);

  const handles = (part: MediaPart, label: string, pos: { x: number; y: number }, scale: number) =>
    arranging ? (
      <ArrangeHandles
        label={label}
        x={pos.x}
        y={pos.y}
        s={scale}
        min={0.3}
        max={4}
        onMove={(x, y) => onUpdatePos(part, { x, y })}
        onScale={(sc) => onUpdateScale(part, sc)}
        onReset={() => onResetPart?.(part)}
        layer={layerInfo?.[part]}
      />
    ) : null;

  return (
    <>
      {/* 3. Music visualizer (bottom left, under the wheel, by default) */}
      {visualizerStyle !== 'halo' && (show.viz || arranging) && (
        <div
          style={{ zIndex: layers?.visualizer ?? 40, transform: `translate(${visualizerPos.x}px, ${visualizerPos.y}px) scale(${visualizerScale})`, transformOrigin: 'bottom left' }}
          className="fixed bottom-4 left-4 md:bottom-8 md:left-8 w-[min(360px,calc(100%-2rem))] h-16 md:h-20 rounded-2xl md:rounded-3xl px-3 pt-3 pb-2.5"
          aria-label="Music visualizer"
        >
          {handles('visualizer', 'Music visualizer', visualizerPos, visualizerScale)}
          <BoxVisualizer style={visualizerStyle} isLight={isLight} />
        </div>
      )}

      {/* 2. Lyrics */}
      {((show.lyrics && hasLine) || arranging) && (
        <div
          style={{ zIndex: layers?.lyrics ?? 40, transform: `translate(${lyricsPos.x}px, ${lyricsPos.y}px) scale(${lyricsScale})`, transformOrigin: 'bottom right' }}
          className={`fixed bottom-24 right-4 md:bottom-32 md:right-8 w-[calc(100%-2rem)] md:w-full max-w-[420px] px-4 py-3 md:px-6 md:py-4 rounded-2xl md:rounded-3xl overflow-visible ${glass}`}
        >
          {handles('lyrics', 'Lyrics', lyricsPos, lyricsScale)}
          <LyricsBody lyrics={lyrics} time={song.time} isLight={isLight} placeholder />
        </div>
      )}

      {/* 1. Music player */}
      <div
        style={{ zIndex: layers?.player ?? 40, transform: `translate(${playerPos.x}px, ${playerPos.y}px) scale(${playerScale})`, transformOrigin: 'bottom right' }}
        className={`fixed bottom-4 right-4 md:bottom-8 md:right-8 w-[calc(100%-2rem)] md:w-full max-w-[420px] rounded-2xl md:rounded-3xl p-3 md:p-4 flex items-center gap-3 md:gap-4 ${glass}`}
      >
        {handles('player', 'Music player', playerPos, playerScale)}
        <PlayerBody
          song={song}
          isLight={isLight}
          showLyrics={show.lyrics}
          onShowLyrics={(on) => musicShown.set({ lyrics: on })}
          showViz={show.viz}
          onShowViz={(on) => musicShown.set({ viz: on })}
        />
      </div>
    </>
  );
};

export default MediaPlayer;
