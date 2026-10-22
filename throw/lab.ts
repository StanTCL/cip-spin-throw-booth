import { useSyncExternalStore } from 'react';
import { DEFAULT_GESTURE, GestureParams } from './gesture';
import type { HandDataFile } from './recording';

/**
 * Small shared store for the Part 2 testing tools, so the staff menu and the throw
 * screen can talk without going through the session: the gesture settings (saved in
 * this browser), whether the tuning panel is open, and a hand-data file being replayed.
 */

export const PARAMS_KEY = 'cipGestureParams_v1';

export interface Slider {
  key: keyof GestureParams;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
}

export const SLIDERS: Slider[] = [
  { key: 'closeRatio', label: 'Pinch closes below', hint: 'higher = easier to grab', min: 0.1, max: 0.45, step: 0.01 },
  { key: 'openRatio', label: 'Pinch opens above', hint: 'lower = lets go sooner', min: 0.2, max: 0.7, step: 0.01 },
  { key: 'closeFrames', label: 'Frames to grab', hint: 'higher = fewer accidental grabs', min: 1, max: 6, step: 1 },
  { key: 'openFrames', label: 'Frames to let go', hint: '1 = fastest release', min: 1, max: 4, step: 1 },
  { key: 'lostFrames', label: 'Frames before hand is lost', hint: 'higher = rides out dropouts', min: 1, max: 10, step: 1 },
  { key: 'minCutoff', label: 'Aim steadiness', hint: 'lower = steadier, more lag', min: 0.1, max: 5, step: 0.1 },
  { key: 'beta', label: 'Aim speed-up', hint: 'higher = less lag when moving', min: 0, max: 0.05, step: 0.001 },
  { key: 'aimSpan', label: 'Arm movement', hint: 'share of the play zone that covers the board', min: 0.4, max: 1, step: 0.05 },
];

export function normalizeParams(raw: unknown): GestureParams {
  const p = { ...DEFAULT_GESTURE };
  if (raw && typeof raw === 'object') {
    for (const s of SLIDERS) {
      const v = (raw as Record<string, unknown>)[s.key];
      if (typeof v === 'number' && Number.isFinite(v)) p[s.key] = Math.min(s.max, Math.max(s.min, v));
    }
  }
  for (const k of ['closeFrames', 'openFrames', 'lostFrames'] as const) p[k] = Math.round(p[k]);
  // The open threshold must stay above the close one, or the pinch would flicker.
  if (p.openRatio < p.closeRatio + 0.05) p.openRatio = Math.min(0.7, p.closeRatio + 0.05);
  return p;
}

function loadParams(): GestureParams {
  try {
    const s = localStorage.getItem(PARAMS_KEY);
    return normalizeParams(s ? JSON.parse(s) : null);
  } catch {
    return { ...DEFAULT_GESTURE };
  }
}

export interface Replay {
  file: HandDataFile;
  name: string;
  /** Changes on every start, so pressing Replay again restarts it. */
  run: number;
}

export interface LabState {
  params: GestureParams;
  tuningOpen: boolean;
  replay: Replay | null;
}

let state: LabState = { params: loadParams(), tuningOpen: false, replay: null };
const listeners = new Set<() => void>();
let runs = 0;

function set(patch: Partial<LabState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const lab = {
  get: (): LabState => state,
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  setParams(patch: Partial<GestureParams>): void {
    const params = normalizeParams({ ...state.params, ...patch });
    try {
      localStorage.setItem(PARAMS_KEY, JSON.stringify(params));
    } catch {
      /* ignore */
    }
    set({ params });
  },
  resetParams(): void {
    try {
      localStorage.removeItem(PARAMS_KEY);
    } catch {
      /* ignore */
    }
    set({ params: { ...DEFAULT_GESTURE } });
  },
  /** Use the settings a hand-data file was recorded with. */
  useFileParams(file: HandDataFile): void {
    lab.setParams(file.params);
  },
  toggleTuning(open?: boolean): void {
    set({ tuningOpen: open ?? !state.tuningOpen });
  },
  startReplay(file: HandDataFile, name: string): void {
    set({ replay: { file, name, run: ++runs } });
  },
  stopReplay(): void {
    set({ replay: null });
  },
};

export function useLab(): LabState {
  return useSyncExternalStore(lab.subscribe, lab.get);
}
