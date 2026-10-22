import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { HandFrame } from './types';

/** WebAssembly runtime, copied from node_modules by scripts/copy-mediapipe.mjs. */
export const WASM_PATH = '/mediapipe/wasm';
/** Hand model downloaded by `npm run fetch-media`. */
export const LOCAL_MODEL_PATH = '/models/hand_landmarker.task';
/** Used only if the local copy is missing (needs internet). Keep in step with scripts/fetch-media.mjs. */
export const ONLINE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export type Delegate = 'GPU' | 'CPU';
export type ModelSource = 'local' | 'online';

export interface TrackerInfo {
  delegate: Delegate;
  modelSource: ModelSource;
  loadMs: number;
  /** Start-up timing per engine tried, in ms per frame (empty when remembered or forced). */
  trial: Partial<Record<Delegate, number>>;
  /** Graphics chip as Chrome reports it ('' if hidden). */
  renderer: string;
  /** Why the engine was chosen, in plain words. */
  reason: string;
}

/** Frames timed per engine after the warm-up frame. */
const TRIAL_FRAMES = 4;
/** Software stand-ins Chrome uses when the graphics card is blocked or acceleration is off. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const ENGINE_KEY = 'cipTrackerEngine_v2';

export const HAND_CONNECTIONS: { start: number; end: number }[] = HandLandmarker.HAND_CONNECTIONS;

async function loadModel(): Promise<{ buffer?: Uint8Array; path?: string; source: ModelSource }> {
  try {
    const res = await fetch(LOCAL_MODEL_PATH);
    // A missing file in the dev server comes back as the app's index.html, so check the type too.
    const type = res.headers.get('content-type') || '';
    if (res.ok && !type.includes('text/html')) {
      return { buffer: new Uint8Array(await res.arrayBuffer()), source: 'local' };
    }
  } catch {
    /* fall through to online */
  }
  return { path: ONLINE_MODEL_URL, source: 'online' };
}

/** The graphics chip Chrome is drawing with, e.g. "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics ...)". */
export function graphicsRenderer(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return 'none';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  } catch {
    return '';
  }
}

/**
 * Which engines to try, and whether a remembered choice applies.
 *
 * The first time on each laptop both engines are timed and the faster one is
 * remembered together with the graphics chip it was measured on. If the chip
 * changes (new driver, acceleration switched on or off) the test runs again.
 * ?delegate=cpu or ?delegate=gpu forces one; ?delegate=auto re-runs the test.
 */
function engineChoice(renderer: string): { candidates: Delegate[]; remembered: boolean; reason: string } {
  const param = new URLSearchParams(window.location.search).get('delegate')?.toUpperCase();
  if (param === 'CPU' || param === 'GPU') return { candidates: [param], remembered: false, reason: 'forced in the address' };

  if (param !== 'AUTO') {
    try {
      const saved = JSON.parse(localStorage.getItem(ENGINE_KEY) || 'null');
      if (saved && (saved.engine === 'CPU' || saved.engine === 'GPU') && saved.renderer === renderer) {
        return { candidates: [saved.engine], remembered: true, reason: 'remembered from the first run' };
      }
    } catch {
      /* no usable saved choice */
    }
  }

  if (renderer === 'none' || SOFTWARE_RENDERER.test(renderer)) {
    // Chrome's software "GPU" can be 100x slower than the CPU engine: don't even try it.
    return { candidates: ['CPU'], remembered: false, reason: 'no hardware graphics available' };
  }
  return { candidates: ['GPU', 'CPU'], remembered: false, reason: 'faster in the start-up test' };
}

function rememberEngine(engine: Delegate, renderer: string): void {
  try {
    localStorage.setItem(ENGINE_KEY, JSON.stringify({ engine, renderer }));
  } catch {
    /* ignore */
  }
}

/**
 * Average ms per frame for one engine on a blank test frame. The first frame is a
 * warm-up and never counted: a GPU prepares its programs on first use, which can take
 * seconds the first time and says nothing about its real speed.
 */
function timeEngine(landmarker: HandLandmarker, probe: HTMLCanvasElement): number {
  let t = 1;
  landmarker.detectForVideo(probe, t++); // warm-up
  const s0 = performance.now();
  for (let i = 0; i < TRIAL_FRAMES; i++) landmarker.detectForVideo(probe, t++);
  return (performance.now() - s0) / TRIAL_FRAMES;
}

/**
 * Framework-free wrapper around MediaPipe's HandLandmarker (VIDEO mode).
 * Create it once and reuse it for every player: loading the model takes a second or two.
 */
export class HandTracker {
  private lastT = 0;

  private constructor(
    private readonly landmarker: HandLandmarker,
    readonly info: TrackerInfo,
  ) {}

  static async create(numHands = 1): Promise<HandTracker> {
    const started = performance.now();
    const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
    const model = await loadModel();
    const renderer = graphicsRenderer();

    let choice = engineChoice(renderer);
    let result = await HandTracker.pick(fileset, model, numHands, choice.candidates);
    if (!result.best && choice.remembered) {
      // The remembered engine no longer starts: test again.
      choice = { candidates: ['GPU', 'CPU'], remembered: false, reason: 'faster in the start-up test' };
      result = await HandTracker.pick(fileset, model, numHands, choice.candidates);
    }
    if (!result.best) throw result.error instanceof Error ? result.error : new Error(String(result.error));

    const tested = Object.keys(result.trial).length > 0;
    if (tested || choice.reason === 'no hardware graphics available') rememberEngine(result.best.delegate, renderer);

    return new HandTracker(result.best.landmarker, {
      delegate: result.best.delegate,
      modelSource: model.source,
      loadMs: performance.now() - started,
      trial: result.trial,
      renderer,
      reason: tested && Object.keys(result.trial).length === 1 ? 'the only engine that started' : choice.reason,
    });
  }

  private static async pick(
    fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
    model: Awaited<ReturnType<typeof loadModel>>,
    numHands: number,
    candidates: Delegate[],
  ) {
    const probe = document.createElement('canvas');
    probe.width = 640;
    probe.height = 480;
    const ctx = probe.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#556677';
      ctx.fillRect(0, 0, probe.width, probe.height);
    }

    const timing = candidates.length > 1;
    const trial: TrackerInfo['trial'] = {};
    let best: { landmarker: HandLandmarker; delegate: Delegate; ms: number } | null = null;
    let lastError: unknown;

    for (const delegate of candidates) {
      let landmarker: HandLandmarker;
      try {
        landmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: model.buffer
            ? { modelAssetBuffer: model.buffer, delegate }
            : { modelAssetPath: model.path, delegate },
          runningMode: 'VIDEO',
          numHands,
        });
      } catch (err) {
        lastError = err; // this engine is unavailable on this machine
        continue;
      }

      const ms = timing ? timeEngine(landmarker, probe) : 0;
      if (timing) trial[delegate] = Math.round(ms * 10) / 10;

      if (!best || ms < best.ms) {
        best?.landmarker.close();
        best = { landmarker, delegate, ms };
      } else {
        landmarker.close();
      }
    }

    return { best, trial, error: lastError };
  }

  /**
   * Track hands in a video frame, or a cropped copy of one (see playZone.ts). Points
   * come back as 0-1 of whatever was passed in. Timestamps must increase, so they are nudged if needed.
   */
  detect(video: HTMLVideoElement | HTMLCanvasElement, now: number): HandFrame[] {
    // Start above the timestamps the engine trial used.
    const t = Math.max(now, this.lastT + 1, TRIAL_FRAMES + 2);
    this.lastT = t;
    const result = this.landmarker.detectForVideo(video, t);
    return result.landmarks.map((landmarks, i) => {
      const category = result.handedness[i]?.[0];
      // MediaPipe labels hands as if the image were mirrored (selfie view). Webcam
      // frames are not mirrored, so its "Left" is the player's right hand.
      const reported = category?.categoryName === 'Left' ? 'Left' : 'Right';
      return {
        t,
        landmarks: landmarks.map(({ x, y, z }) => ({ x, y, z })),
        handedness: reported === 'Left' ? 'Right' : 'Left',
        score: category?.score ?? 0,
      };
    });
  }

  close(): void {
    this.landmarker.close();
  }
}

/**
 * How many hands to track. 1 is much faster: while it follows one hand, MediaPipe can
 * skip its "find a hand" step, which otherwise runs every frame looking for another.
 * Add ?hands=2 to the address to compare.
 */
export function maxHands(): number {
  return new URLSearchParams(window.location.search).get('hands') === '2' ? 2 : 1;
}

let shared: Promise<HandTracker> | null = null;

/** The app's single tracker, loaded on first use and kept for every later player. */
export function getHandTracker(): Promise<HandTracker> {
  if (!shared) {
    shared = HandTracker.create(maxHands()).catch((err) => {
      shared = null; // allow a retry
      throw err;
    });
  }
  return shared;
}
