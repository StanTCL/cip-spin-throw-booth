import { useSyncExternalStore } from 'react';
import { DEFAULT_GESTURE, GestureParams } from './gesture';
import { DEFAULT_THROW, ThrowParams } from './throwModel';
import type { HandDataFile } from './recording';

/**
 * Small shared store for the Part 2 testing tools, so the staff menu and the throw
 * screen can talk without going through the session: the gesture settings (saved in
 * this browser), whether the tuning panel is open, and a hand-data file being replayed.
 */

export const PARAMS_KEY = 'cipGestureParams_v1';
// v3: the throw model changed again on 22 Oct (power is now forward approach speed),
// so values saved by earlier versions no longer apply.
export const THROW_KEY = 'cipThrowParams_v3';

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

export interface ThrowSlider {
  key: keyof ThrowParams;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
}

export const THROW_SLIDERS: ThrowSlider[] = [
  { key: 'onsetSpeed', label: 'Throw starts above', hint: 'forward speed; the aim circle turns orange', min: 0.5, max: 4, step: 0.1 },
  { key: 'minPower', label: 'Weakest throw', hint: 'below this, letting go just returns the dart', min: 0.5, max: 5, step: 0.1 },
  { key: 'bandLow', label: 'Sweet spot from', hint: 'power that lands where aimed…', min: 0.5, max: 8, step: 0.1 },
  { key: 'bandHigh', label: 'Sweet spot to', hint: '…up to this; wider = easier', min: 1, max: 10, step: 0.1 },
  { key: 'dropPerPower', label: 'Drop / rise off the sweet spot', hint: 'mm per unit of power too soft or too hard', min: 0, max: 150, step: 5 },
  { key: 'sideGain', label: 'Sideways push', hint: 'how far a sideways flick moves the dart', min: 0, max: 200, step: 5 },
  { key: 'scatter', label: 'Base scatter (mm)', hint: 'plan: kids 8 · visitor 12 · challenge 20', min: 0, max: 40, step: 1 },
  { key: 'jitterK', label: 'Wobble penalty', hint: 'extra scatter for a shaky aim', min: 0, max: 4, step: 0.1 },
];

export function normalizeThrow(raw: unknown): ThrowParams {
  const p = { ...DEFAULT_THROW };
  if (raw && typeof raw === 'object') {
    for (const s of THROW_SLIDERS) {
      const v = (raw as Record<string, unknown>)[s.key];
      if (typeof v === 'number' && Number.isFinite(v)) p[s.key] = Math.min(s.max, Math.max(s.min, v));
    }
  }
  if (p.bandLow < p.minPower) p.bandLow = p.minPower;
  if (p.bandHigh < p.bandLow + 0.5) p.bandHigh = p.bandLow + 0.5;
  return p;
}

function loadThrow(): ThrowParams {
  try {
    const s = localStorage.getItem(THROW_KEY);
    return normalizeThrow(s ? JSON.parse(s) : null);
  } catch {
    return { ...DEFAULT_THROW };
  }
}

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
  throwParams: ThrowParams;
  tuningOpen: boolean;
  replay: Replay | null;
  /** Staff testing: unlimited darts instead of the darts earned in the quiz (not saved). */
  practice: boolean;
}

let state: LabState = { params: loadParams(), throwParams: loadThrow(), tuningOpen: false, replay: null, practice: false };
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
  setThrowParams(patch: Partial<ThrowParams>): void {
    const throwParams = normalizeThrow({ ...state.throwParams, ...patch });
    try {
      localStorage.setItem(THROW_KEY, JSON.stringify(throwParams));
    } catch {
      /* ignore */
    }
    set({ throwParams });
  },
  resetThrowParams(): void {
    try {
      localStorage.removeItem(THROW_KEY);
    } catch {
      /* ignore */
    }
    set({ throwParams: { ...DEFAULT_THROW } });
  },
  /** Use the settings a hand-data file was recorded with. */
  useFileParams(file: HandDataFile): void {
    lab.setParams(file.params);
    if (file.throwParams) lab.setThrowParams(file.throwParams);
  },
  setPractice(on: boolean): void {
    set({ practice: on });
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
