/**
 * Booth settings: the game-flow choices staff may change on the day from the staff
 * menu (the ` key). They never change the wheel itself. Saved in this browser.
 */

/** challenge: the full flow. freeplay: the wheel on its own (Spin only). throwplay: darts on their own (Throw only). */
export type Mode = 'freeplay' | 'challenge' | 'throwplay';

export type ButtonAction = 'ok' | 'a' | 'b' | 'c' | 'd' | 'left' | 'right';
export type Binding = { kind: 'key'; key: string } | { kind: 'pad'; button: number };

export interface BoothSettings {
  /** challenge: start screen → wheel → darts → Part 2. freeplay: the wheel on its own, as before. */
  mode: Mode;
  /**
   * Wheel questions each player answers before Part 2: e.g. 5 on a slow day, 3 on a busy one.
   * One dart per correct answer (minimum 1), so this is also the most darts a player can throw.
   */
  questionsPerPlayer: number;
  /** Share of the camera picture tracked in Part 2 (see throw/playZone.ts). */
  playZone: number;
  /**
   * Extra inputs for each button, learned from the button panel. The keyboard keys
   * Enter and A-D always work as well.
   */
  buttons: Partial<Record<ButtonAction, Binding>>;
  /** Dart sound effects in Part 2 (the wheel keeps its own sounds). */
  sounds: boolean;
  /** Background music on the booth screens (the theme song), 0 = off. Not on phones or the wall. */
  musicVolume: number;
  /**
   * Sound at this station. 'full': music, lyrics and effects. 'effects': short sound effects
   * only (no theme song or lyrics; best when several stations stand side by side and the big
   * screen plays the music). 'silent': nothing.
   */
  sound: SoundMode;
  /** Music visualizer style on the wheel screen (staff menu → Wheel). */
  visualizerStyle: VisualizerStyle;
  /** Size of the booth screens other than the wheel (the wheel has its own sizes): 1 = 100%. */
  screenScale: number;
  /**
   * Seconds without a button press (or a hand in view, during Pinch and Throw) before the booth
   * asks "Still playing?" and then goes back to the start screen. 0 = never.
   */
  idleSeconds: number;
  /** How long the QR claim screen stays up (seconds); 0 = until [ENTER]. */
  claimSeconds: number;
  /**
   * This laptop's station number (1–9) when several game stations share one big screen.
   * Card numbers are kept apart per station (station 2's cards are #2-0001, #2-0002, …).
   */
  station: number;
  /** The card website the QR codes point to, e.g. https://yourname.github.io/cip-cards ('' = not set up yet). */
  cardSiteUrl: string;
}

export type SoundMode = 'full' | 'effects' | 'silent';
export type VisualizerStyle = 'halo' | 'dots' | 'bars';
export const VISUALIZER_STYLE_VALUES: VisualizerStyle[] = ['halo', 'dots', 'bars'];
export const SOUND_MODES: SoundMode[] = ['full', 'effects', 'silent'];

export const BUTTON_ACTIONS: ButtonAction[] = ['ok', 'a', 'b', 'c', 'd', 'left', 'right'];
/** The key each action stands for (what the wheel already listens to). */
export const ACTION_KEYS: Record<ButtonAction, string> = { ok: 'Enter', a: 'a', b: 'b', c: 'c', d: 'd', left: 'ArrowLeft', right: 'ArrowRight' };

export const CHOICES = {
  questionsPerPlayer: [1, 2, 3, 4, 5],
  playZone: [1, 0.8, 0.65, 0.5],
  claimSeconds: [45, 60, 90, 120, 0],
  idleSeconds: [30, 45, 60, 90, 0],
  musicVolume: [0, 0.15, 0.3, 0.5],
  station: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  screenScale: [0.8, 0.9, 1, 1.1, 1.25],
};

/** "cip-spin-throw.pages.dev/" → "https://cip-spin-throw.pages.dev"; '' if it isn't a web address. */
export function tidySiteUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let s = raw.trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (!u.hostname.includes('.')) return '';
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return '';
  }
}

export const DEFAULT_SETTINGS: BoothSettings = {
  mode: 'challenge',
  questionsPerPlayer: 3,
  playZone: 0.5,
  // Common default for USB arcade encoders that appear as a game controller.
  buttons: {
    ok: { kind: 'pad', button: 0 },
    a: { kind: 'pad', button: 1 },
    b: { kind: 'pad', button: 2 },
    c: { kind: 'pad', button: 3 },
    d: { kind: 'pad', button: 4 },
    // A controller's d-pad (standard layout); a joystick's left / right works too.
    left: { kind: 'pad', button: 14 },
    right: { kind: 'pad', button: 15 },
  },
  sounds: true,
  musicVolume: 0.3,
  sound: 'full',
  visualizerStyle: 'halo',
  screenScale: 1,
  // Kids may need a while to find a phone and scan; staff can shorten it on busy days.
  claimSeconds: 90,
  idleSeconds: 45,
  station: 1,
  cardSiteUrl: 'https://stantcl.github.io/level-upit-career',
};

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function validBinding(b: unknown): Binding | undefined {
  if (!b || typeof b !== 'object') return undefined;
  const o = b as Record<string, unknown>;
  if (o.kind === 'key' && typeof o.key === 'string' && o.key) return { kind: 'key', key: o.key };
  if (o.kind === 'pad' && Number.isInteger(o.button) && (o.button as number) >= 0) return { kind: 'pad', button: o.button as number };
  return undefined;
}

/** Fill in anything missing or invalid with the defaults (older saved settings are ignored safely). */
export function normalizeSettings(raw: unknown): BoothSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const buttons: BoothSettings['buttons'] = {};
  const rawButtons = (r.buttons && typeof r.buttons === 'object' ? r.buttons : d.buttons) as Record<string, unknown>;
  for (const a of BUTTON_ACTIONS) {
    // Left / right were added later: older saved settings get the defaults for them.
    const b = validBinding(rawButtons[a] ?? (a === 'left' || a === 'right' ? d.buttons[a] : undefined));
    if (b) buttons[a] = b;
  }
  return {
    mode: pick(r.mode, ['freeplay', 'challenge', 'throwplay'] as Mode[], d.mode),
    questionsPerPlayer: pick(r.questionsPerPlayer, CHOICES.questionsPerPlayer, d.questionsPerPlayer),
    playZone: pick(r.playZone, CHOICES.playZone, d.playZone),
    buttons,
    sounds: typeof r.sounds === 'boolean' ? r.sounds : d.sounds,
    musicVolume: pick(r.musicVolume, CHOICES.musicVolume, d.musicVolume),
    sound: pick(r.sound, SOUND_MODES, d.sound),
    visualizerStyle: pick(r.visualizerStyle, VISUALIZER_STYLE_VALUES, d.visualizerStyle),
    screenScale: pick(r.screenScale, CHOICES.screenScale, d.screenScale),
    claimSeconds: pick(r.claimSeconds, CHOICES.claimSeconds, d.claimSeconds),
    idleSeconds: pick(r.idleSeconds, CHOICES.idleSeconds, d.idleSeconds),
    station: pick(r.station, CHOICES.station, d.station),
    cardSiteUrl: r.cardSiteUrl === undefined ? d.cardSiteUrl : tidySiteUrl(r.cardSiteUrl),
  };
}

const SETTINGS_KEY = 'cipBoothSettings_v1';

export function loadSettings(): BoothSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) return normalizeSettings(JSON.parse(saved));
    // First run of this version: keep the play zone chosen in the Phase 0 webcam check.
    const zone = Number(localStorage.getItem('cipPlayZone'));
    return normalizeSettings({ ...DEFAULT_SETTINGS, playZone: zone || DEFAULT_SETTINGS.playZone });
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: BoothSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: settings last until the page is closed */
  }
}
