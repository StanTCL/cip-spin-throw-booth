import { GestureParams, GestureState } from './gesture';
import { normalizeParams, normalizeThrow } from './lab';
import type { ThrowParams } from './throwModel';
import { Zone } from './playZone';
import { HandFrame, Point3 } from './types';

/**
 * Hand data: what the tracker saw while someone played Part 2, kept so the pinch can
 * be tuned from real hands. The game keeps the last ~20 pinches in memory (nothing is
 * written to disk until staff press "Save hand data"); no camera pictures are kept,
 * only the 21 hand points per frame.
 *
 * A "segment" is one stretch with a hand in view. Times are ms from the segment start.
 */

export const HAND_DATA_FORMAT = 'cip-hand-data';
export const HAND_DATA_VERSION = 1;
export const KEEP_PINCHES = 20;
export const MAX_FRAMES = 6000; // about 3 minutes at 30 fps (~2.5 MB as a file)
/** A segment ends after this long without a hand. */
export const SEGMENT_GAP_MS = 1000;

export interface RecordedHand {
  h: 'L' | 'R';
  s: number;
  /** 21 points as x, y, z, x, y, z… (full camera picture, 0-1, not mirrored). */
  lm: number[];
}

export interface RecordedFrame {
  t: number;
  hands: RecordedHand[];
}

export interface RecordedEvent {
  type: string;
  t: number;
  p?: number;
}

export interface RecordedSegment {
  startedAt: string;
  zone: Zone;
  /** Camera width / height. */
  aspect: number;
  frames: RecordedFrame[];
  /** What the game decided live (with the settings below): grab, release, lost, throw, drop. p = throw power. */
  events: RecordedEvent[];
  /** Times the player marked "that one felt wrong" (A or M). */
  marks: number[];
}

export interface HandDataFile {
  format: typeof HAND_DATA_FORMAT;
  version: number;
  savedAt: string;
  camera: { width: number; height: number; label?: string };
  engine: { delegate?: string; renderer?: string };
  params: GestureParams;
  throwParams?: ThrowParams;
  segments: RecordedSegment[];
}

const r4 = (v: number) => Math.round(v * 10000) / 10000;

export function packHand(hand: HandFrame): RecordedHand {
  const lm: number[] = [];
  for (const p of hand.landmarks) lm.push(r4(p.x), r4(p.y), r4(p.z));
  return { h: hand.handedness === 'Left' ? 'L' : 'R', s: Math.round(hand.score * 100) / 100, lm };
}

export function unpackHand(h: RecordedHand, t: number): HandFrame {
  const landmarks: Point3[] = [];
  for (let i = 0; i + 2 < h.lm.length; i += 3) landmarks.push({ x: h.lm[i], y: h.lm[i + 1], z: h.lm[i + 2] });
  return { t, landmarks, handedness: h.h === 'L' ? 'Left' : 'Right', score: h.s };
}

export interface RecorderContext {
  zone: Zone;
  aspect: number;
}

export interface RecorderSummary {
  pinches: number;
  seconds: number;
  marks: number;
}

/** Keeps a rolling window of hand data in memory. */
export class HandRecorder {
  private segments: RecordedSegment[] = [];
  private open: RecordedSegment | null = null;
  private openStart = 0;
  private lastHandT = 0;
  private listeners = new Set<() => void>();
  private cached: RecorderSummary = { pinches: 0, seconds: 0, marks: 0 };

  frame(t: number, hands: HandFrame[], state: GestureState, ctx: RecorderContext, extra: { type: string; p?: number }[] = []): void {
    // Clock restarted (e.g. a new camera), or a long silence: start a new segment.
    if (this.open && (t < this.lastHandT || t - this.lastHandT > SEGMENT_GAP_MS)) this.close();
    if (hands.length) {
      if (!this.open) {
        this.open = { startedAt: new Date().toISOString(), zone: { ...ctx.zone }, aspect: Math.round(ctx.aspect * 10000) / 10000, frames: [], events: [], marks: [] };
        this.openStart = t;
        this.segments.push(this.open);
      }
      this.lastHandT = t;
    } else if (!this.open) {
      return;
    }
    const seg = this.open;
    const rt = Math.round(t - this.openStart);
    seg.frames.push({ t: rt, hands: hands.map(packHand) });
    for (const e of state.events) seg.events.push({ type: e.type, t: rt });
    for (const e of extra) seg.events.push(e.p === undefined ? { type: e.type, t: rt } : { type: e.type, t: rt, p: Math.round(e.p * 100) / 100 });

    if (!hands.length && t - this.lastHandT > SEGMENT_GAP_MS) this.close();
    this.trim();
    this.changed();
  }

  /** End the current segment, dropping its empty tail. */
  close(): void {
    const seg = this.open;
    if (!seg) return;
    while (seg.frames.length && !seg.frames[seg.frames.length - 1].hands.length) seg.frames.pop();
    this.open = null;
  }

  /**
   * "That one felt wrong": marks the latest pinch. If the hand has left (or only a
   * brief blip without a pinch is open), the mark goes to the last segment that had one.
   */
  mark(t: number): boolean {
    const hasPinch = (sg: RecordedSegment) => sg.events.some((e) => e.type === 'grab');
    let seg: RecordedSegment | undefined = this.open && hasPinch(this.open) ? this.open : undefined;
    if (!seg) seg = [...this.segments].reverse().find(hasPinch) ?? this.open ?? this.segments[this.segments.length - 1];
    if (!seg) return false;
    seg.marks.push(seg === this.open ? Math.round(t - this.openStart) : seg.frames.length ? seg.frames[seg.frames.length - 1].t : 0);
    this.changed();
    return true;
  }

  clear(): void {
    this.segments = [];
    this.open = null;
    this.changed();
  }

  get summary(): RecorderSummary {
    return this.cached;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  export(info: { camera: HandDataFile['camera']; engine: HandDataFile['engine']; params: GestureParams; throwParams?: ThrowParams }): HandDataFile {
    return {
      format: HAND_DATA_FORMAT,
      version: HAND_DATA_VERSION,
      savedAt: new Date().toISOString(),
      ...info,
      segments: this.segments
        .map((s) => {
          let n = s.frames.length;
          while (n && !s.frames[n - 1].hands.length) n--; // empty tail of a segment still open
          return { ...s, frames: s.frames.slice(0, n), events: [...s.events], marks: [...s.marks] };
        })
        .filter((s) => s.frames.length),
    };
  }

  private trim(): void {
    const pinches = (s: RecordedSegment) => s.events.filter((e) => e.type === 'grab').length;
    let totalPinches = this.segments.reduce((n, s) => n + pinches(s), 0);
    let totalFrames = this.segments.reduce((n, s) => n + s.frames.length, 0);
    while (this.segments.length > 1 && (totalPinches - pinches(this.segments[0]) >= KEEP_PINCHES || totalFrames > MAX_FRAMES)) {
      const old = this.segments.shift()!;
      totalPinches -= pinches(old);
      totalFrames -= old.frames.length;
    }
    // One very long segment: drop its oldest frames.
    const only = this.segments[0];
    if (only && only.frames.length > MAX_FRAMES) {
      const cut = only.frames.length - MAX_FRAMES;
      const firstT = only.frames[cut].t;
      only.frames.splice(0, cut);
      only.events = only.events.filter((e) => e.t >= firstT);
      only.marks = only.marks.filter((m) => m >= firstT);
    }
  }

  private changed(): void {
    let pinches = 0;
    let seconds = 0;
    let marks = 0;
    for (const s of this.segments) {
      pinches += s.events.filter((e) => e.type === 'grab').length;
      marks += s.marks.length;
      if (s.frames.length) seconds += (s.frames[s.frames.length - 1].t - s.frames[0].t) / 1000;
    }
    const prev = this.cached;
    if (prev.pinches !== pinches || prev.marks !== marks || Math.floor(prev.seconds) !== Math.floor(seconds)) {
      this.cached = { pinches, seconds, marks };
      this.listeners.forEach((l) => l());
    } else {
      this.cached = { pinches, seconds, marks };
    }
  }
}

/** The game's recorder: one per browser tab, kept across players. */
export const handRecorder = new HandRecorder();

/** Camera and engine details for the saved file, filled in by the throw screen. */
export const recorderInfo: { camera: HandDataFile['camera']; engine: HandDataFile['engine'] } = {
  camera: { width: 640, height: 480 },
  engine: {},
};

export function handDataFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `cip-hand-data-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

/** Read a saved file, with a plain-language error if it isn't one. */
export function parseHandData(text: string): HandDataFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('This is not a hand-data file (it is not JSON).');
  }
  const f = raw as Partial<HandDataFile>;
  if (!f || f.format !== HAND_DATA_FORMAT || !Array.isArray(f.segments)) {
    throw new Error('This is not a hand-data file from the Spin & Throw game.');
  }
  if ((f.version ?? 0) > HAND_DATA_VERSION) throw new Error('This file was saved by a newer version of the game.');
  const segments = f.segments.filter((s) => s && Array.isArray(s.frames) && s.zone && typeof s.aspect === 'number');
  if (!segments.length) throw new Error('This file has no hand data in it.');
  return {
    format: HAND_DATA_FORMAT,
    version: f.version ?? HAND_DATA_VERSION,
    savedAt: f.savedAt ?? '',
    camera: f.camera ?? { width: 640, height: 480 },
    engine: f.engine ?? {},
    params: normalizeParams(f.params),
    throwParams: f.throwParams ? normalizeThrow(f.throwParams) : undefined,
    segments: segments.map((s) => ({ ...s, events: s.events ?? [], marks: s.marks ?? [] })),
  };
}

export interface TimelineFrame {
  t: number;
  hands: HandFrame[];
  zone: Zone;
  aspect: number;
  segment: number;
}

/**
 * The file as one continuous run of frames for replay, with a short gap of empty
 * frames between segments so the gesture engine sees the hand leave.
 */
export function replayTimeline(file: HandDataFile, gapMs = 800): TimelineFrame[] {
  const out: TimelineFrame[] = [];
  let offset = 0;
  file.segments.forEach((seg, i) => {
    if (!seg.frames.length) return;
    const t0 = seg.frames[0].t;
    for (const f of seg.frames) {
      const t = offset + f.t - t0;
      out.push({ t, hands: f.hands.map((h) => unpackHand(h, t)), zone: seg.zone, aspect: seg.aspect, segment: i });
    }
    const end = offset + seg.frames[seg.frames.length - 1].t - t0;
    for (let g = 33; g <= gapMs; g += 33) out.push({ t: end + g, hands: [], zone: seg.zone, aspect: seg.aspect, segment: i });
    offset = end + gapMs + 33;
  });
  return out;
}
