import { useEffect, useState } from 'react';
import { musicBus } from '../../lib/musicBus';

/** The visualizer styles, for the staff menu. Add a new style here and in index.tsx. */
import type { VisualizerStyle } from '../../session/settings';
export type { VisualizerStyle };
export const VISUALIZER_STYLES: { value: VisualizerStyle; label: string; hint: string }[] = [
  { value: 'halo', label: 'Halo', hint: 'flat dots running round the wheel, with floating shapes' },
  { value: 'dots', label: 'Dots', hint: 'a field of dots, with shapes popping on the beat' },
  { value: 'bars', label: 'Bars', hint: 'classic bouncing bars' },
];

/** True while the wheel player or the booth music is playing. */
export function useMusicPlaying(): boolean {
  const [on, setOn] = useState(musicBus.isPlaying());
  useEffect(() => musicBus.subscribe(() => setOn(musicBus.isPlaying())), []);
  return on;
}

export const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
