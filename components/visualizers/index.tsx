import React from 'react';
import Bars from './Bars';
import Dots from './Dots';
import Halo from './Halo';
import type { VisualizerStyle } from './common';

export { VISUALIZER_STYLES, type VisualizerStyle } from './common';
export { Halo };

/**
 * The music visualizer styles (a small library: pick one in the staff menu → Wheel).
 * "Wheel halo" is drawn around the wheel itself; the others sit in their own movable box.
 */
export const BoxVisualizer: React.FC<{ style: VisualizerStyle; isLight?: boolean }> = ({ style, isLight }) =>
  style === 'bars' ? <Bars isLight={isLight} /> : <Dots isLight={isLight} />;
