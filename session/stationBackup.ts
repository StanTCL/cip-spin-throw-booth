import { STORAGE_KEY } from '../constants';

/**
 * Station backup: everything this laptop has been set up with, copied to a file in the project
 * folder (station-data/backup.json) by the local booth server, so it survives a restart even if
 * Chrome's saved data is cleared, a different browser opens, or the address changes.
 *
 *  - At start-up, anything missing from the browser is put back from the file (never overwrites).
 *  - It's saved to the file when the layout is locked, when the staff menu closes, and every
 *    30 seconds if something changed.
 *  - Staff can also download it and load it on another laptop (that laptop keeps its own station
 *    number and camera).
 */

export const BACKUP_KEYS = [
  STORAGE_KEY, // the wheel: questions, look, and where each part sits and its size
  'cipBoothSettings_v1', // staff menu settings, incl. screen size
  'cipScreenLayout_v1', // throw screen arrangement
  'cipLayoutLock_v1', // the layout lock
  'cipScreenLayers_v1', // which part sits in front on the throw screen (layers)
  'cipPlayZone',
  'cipTrackerEngine_v2',
  'cipGestureParams_v1',
  'cipThrowParams_v3',
  'cipCameraId',
  'cipQuizQuestionsPrev_v1', // the questions before "Update questions", for Undo
  'cipQuizQuestionsSeen_v1', // which project question set this laptop took or skipped
] as const;

/** Kept per laptop when a backup from another laptop is loaded. */
const THIS_LAPTOP_ONLY = new Set<string>(['cipCameraId', 'cipTrackerEngine_v2']);

export interface StationBackup {
  app: 'cip-spin-throw';
  version: 1;
  savedAt: string;
  data: Record<string, string>;
}

const ENDPOINT = '/__staff/station-backup';

export function collectBackup(): StationBackup {
  const data: Record<string, string> = {};
  for (const k of BACKUP_KEYS) {
    try {
      const v = localStorage.getItem(k);
      if (v !== null) data[k] = v;
    } catch {
      /* ignore */
    }
  }
  return { app: 'cip-spin-throw', version: 1, savedAt: new Date().toISOString(), data };
}

export function isBackup(b: unknown): b is StationBackup {
  const o = b as StationBackup;
  return !!o && typeof o === 'object' && o.app === 'cip-spin-throw' && !!o.data && typeof o.data === 'object';
}

// ---- status, for the staff menu ----
export interface BackupStatus {
  /** The file could be read at start-up (so autosaving is safe). */
  ready: boolean;
  /** The local booth server isn't there (e.g. a built copy): the browser's own storage only. */
  unavailable: boolean;
  lastSaved: string | null;
  restored: string[];
  error: string | null;
}
let status: BackupStatus = { ready: false, unavailable: false, lastSaved: null, restored: [], error: null };
const subs = new Set<() => void>();
const setStatus = (p: Partial<BackupStatus>) => {
  status = { ...status, ...p };
  subs.forEach((f) => f());
};
export const backupStatus = {
  get: () => status,
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};

let lastJson = '';
const dataJson = (b: StationBackup) => JSON.stringify(b.data);

/**
 * Start-up: put back anything the browser is missing from the file. Call before the app loads
 * its settings. Never waits more than ~2 s. `skip` keys are left alone (e.g. ?reset=1).
 */
export async function restoreMissing(skip: string[] = []): Promise<string[]> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 2000);
  try {
    const r = await fetch(ENDPOINT, { cache: 'no-store', signal: ctrl.signal });
    if (r.status === 404 && r.headers.get('x-cip-staff') === '1') {
      // Server is there, no file yet: fine, autosave will create it.
      setStatus({ ready: true });
      return [];
    }
    if (!r.ok || r.headers.get('x-cip-staff') !== '1') {
      setStatus({ unavailable: true });
      return [];
    }
    const b = await r.json();
    if (!isBackup(b)) {
      setStatus({ ready: true, error: 'The backup file was not readable; a new one will be saved.' });
      return [];
    }
    const restored: string[] = [];
    for (const [k, v] of Object.entries(b.data)) {
      if (!(BACKUP_KEYS as readonly string[]).includes(k) || skip.includes(k) || typeof v !== 'string') continue;
      try {
        if (localStorage.getItem(k) === null) {
          localStorage.setItem(k, v);
          restored.push(k);
        }
      } catch {
        /* ignore */
      }
    }
    if (!restored.length) lastJson = dataJson(b);
    setStatus({ ready: true, lastSaved: b.savedAt, restored });
    return restored;
  } catch {
    setStatus({ unavailable: true });
    return [];
  } finally {
    clearTimeout(t);
  }
}

/** Save to the file now (if anything changed, unless `force`). */
export async function saveBackupFile(force = false): Promise<boolean> {
  if (!status.ready) return false;
  const b = collectBackup();
  const json = dataJson(b);
  if (!force && json === lastJson) return true;
  try {
    const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    if (!r.ok) throw new Error(await r.text());
    lastJson = json;
    setStatus({ lastSaved: b.savedAt, error: null });
    return true;
  } catch (err) {
    setStatus({ error: `Couldn't save the backup file: ${(err as Error)?.message || err}` });
    return false;
  }
}

/** Every 30 s, save if something changed. Returns the clean-up. */
export function startAutoBackup(): () => void {
  const id = window.setInterval(() => void saveBackupFile(), 30_000);
  const onHide = () => {
    if (document.visibilityState === 'hidden') void saveBackupFile();
  };
  document.addEventListener('visibilitychange', onHide);
  return () => {
    clearInterval(id);
    document.removeEventListener('visibilitychange', onHide);
  };
}

/** Download the backup as a file (to copy to another laptop or keep on a USB stick). */
export function downloadBackup(station: number) {
  const b = collectBackup();
  const blob = new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `cip-station-${station}-layout-${b.savedAt.slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/**
 * Load a downloaded backup into this browser (overwrites). This laptop keeps its own station
 * number, camera and hand-tracking engine. The page then reloads.
 */
export function applyBackup(b: StationBackup): void {
  for (const k of BACKUP_KEYS) {
    if (THIS_LAPTOP_ONLY.has(k)) continue;
    const v = b.data[k];
    try {
      if (k === 'cipBoothSettings_v1' && typeof v === 'string') {
        const mine = JSON.parse(localStorage.getItem(k) || '{}');
        const theirs = JSON.parse(v);
        localStorage.setItem(k, JSON.stringify({ ...theirs, station: mine.station ?? 1 }));
      } else if (typeof v === 'string') localStorage.setItem(k, v);
      else localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  }
}
