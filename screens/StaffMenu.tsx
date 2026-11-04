import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import DatabaseSection from './DatabaseSection';
import { BigScreenSection, OfflineMediaSection, WheelAdminButton } from './StaffExtras';
import { arrange, useArrange } from './arrange';
import { VISUALIZER_STYLES } from '../components/visualizers/common';
import { applyBackup, backupStatus, downloadBackup, isBackup, saveBackupFile } from '../session/stationBackup';
import { useSession } from '../session/SessionContext';
import { STAGES } from '../session/session';
import { BoothSettings, BUTTON_ACTIONS, ButtonAction, CHOICES, DEFAULT_SETTINGS, tidySiteUrl } from '../session/settings';
import { describeBinding, InputSeen, learnNext, onInput } from '../input/buttons';
import { handDataFileName, handRecorder, parseHandData, recorderInfo } from '../throw/recording';
import { lab, useLab } from '../throw/lab';

/**
 * Staff menu, toggled with the ` key (top-left of the keyboard). The button panel
 * can't send that key, so visitors can't open it. It only changes the game flow
 * around the wheel, never the wheel itself. Changes are saved at once.
 */

const ACTION_LABEL: Record<ButtonAction, string> = { ok: 'OK / Spin', a: 'A', b: 'B', c: 'C', d: 'D', left: '◀ Left', right: 'Right ▶' };

interface SegProps<T> {
  label: string;
  hint?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}

function Seg<T extends string | number>({ label, hint, value, options, onChange }: SegProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">{label}</span>
        {hint && <span className="text-[11px] text-slate-500 text-right">{hint}</span>}
      </div>
      <div className="flex gap-1">
        {options.map((o) => (
          <button
            key={String(o.value)}
            onClick={() => onChange(o.value)}
            className={`flex-1 px-1.5 py-2 rounded-lg text-[12px] font-bold transition-colors ${
              o.value === value ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="flex flex-col gap-4 py-5 border-t border-white/10 first:border-0 first:pt-0">
    <h3 className="text-xs font-black uppercase tracking-[0.25em] text-red-400">{title}</h3>
    {children}
  </section>
);

const StaffMenu: React.FC = () => {
  const { state, dispatch } = useSession();
  const [open, setOpen] = useState(false);
  const [learning, setLearning] = useState<ButtonAction[]>([]);
  const [lastInput, setLastInput] = useState<InputSeen | null>(null);
  const { session, config: s } = state;
  const { tuningOpen, replay, params, throwParams, practice } = useLab();
  const kept = useSyncExternalStore(
    (fn) => handRecorder.subscribe(fn),
    () => handRecorder.summary,
  );
  const [fileError, setFileError] = useState<string | null>(null);
  const [siteDraft, setSiteDraft] = useState(s.cardSiteUrl);
  useEffect(() => setSiteDraft(s.cardSiteUrl), [s.cardSiteUrl]);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The ` ~ key (top-left, below Esc), with or without Shift.
      if (e.code === 'Backquote' || e.key === '`' || e.key === '~') setOpen((o) => !o);
      if (e.key === 'Escape') setLearning([]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => (open ? onInput(setLastInput) : undefined), [open]);

  // Layout lock and the station backup file.
  const { locked } = useArrange();
  const backup = useSyncExternalStore(backupStatus.subscribe, backupStatus.get);
  const backupInput = useRef<HTMLInputElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    // Closing the menu saves this laptop's setup to the backup file (if anything changed).
    if (wasOpen.current && !open) void saveBackupFile();
    wasOpen.current = open;
  }, [open]);

  // Learning: the next button press is recorded for the first button in the queue.
  const settingsRef = useRef(s);
  settingsRef.current = s;
  useEffect(() => {
    if (!learning.length) return;
    const [action, ...rest] = learning;
    return learnNext((binding) => {
      const buttons = { ...settingsRef.current.buttons };
      // One input can only mean one button.
      for (const a of BUTTON_ACTIONS) {
        const b = buttons[a];
        const same =
          b &&
          ((b.kind === 'pad' && binding.kind === 'pad' && b.button === binding.button) ||
            (b.kind === 'key' && binding.kind === 'key' && b.key === binding.key));
        if (same) delete buttons[a];
      }
      buttons[action] = binding;
      dispatch({ type: 'updateSettings', patch: { buttons } });
      setLearning(rest);
    });
  }, [learning, dispatch]);

  if (!open) return null;

  const set = (patch: Partial<BoothSettings>) => dispatch({ type: 'updateSettings', patch });

  const reloadFromFiles = () => {
    if (!window.confirm('Replace the question bank and layout saved in this browser with the project files (content/)? Export first if you want to keep your edits.')) return;
    // ?reset=1 clears it and stops the backup file from putting it straight back (index.tsx).
    const u = new URL(window.location.href);
    u.searchParams.set('reset', '1');
    window.location.href = u.toString();
  };

  const toggleLock = async () => {
    arrange.lock(!locked);
    await saveBackupFile(true);
  };

  const loadBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const b = JSON.parse(await file.text());
      if (!isBackup(b)) throw new Error('This is not a CIP station layout file.');
      if (!window.confirm(`Load the setup saved ${new Date(b.savedAt).toLocaleString()}? It replaces this laptop's wheel layout, questions, settings and throw screen layout. This laptop keeps its own station number (${s.station}) and camera.`)) return;
      applyBackup(b);
      await saveBackupFile(true);
      window.location.reload();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : String(err));
    }
  };

  const saveHandData = () => {
    const data = handRecorder.export({ ...recorderInfo, params, throwParams });
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = handDataFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const clearHandData = () => {
    if (window.confirm('Forget the hand data kept so far?')) handRecorder.clear();
  };

  const replayFile = async (file: File | undefined) => {
    if (!file) return;
    setFileError(null);
    try {
      const data = parseHandData(await file.text());
      lab.startReplay(data, file.name);
      dispatch({ type: 'goto', stage: 'throw' });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : String(err));
    }
  };

  const small = 'px-3 py-2 rounded-lg text-[12px] font-bold bg-white/5 text-slate-200 hover:bg-white/10 transition-colors';

  return (
    <div
      data-staff-menu
      className="fixed top-0 right-0 z-[1000] h-screen w-[min(100vw,420px)] overflow-y-auto scrollbar-hide border-l border-white/10 bg-slate-900/[0.97] backdrop-blur-xl px-6 py-6 text-white shadow-2xl font-sans"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between mb-5">
        <div>
          <p className="text-lg font-black uppercase tracking-tight">Staff menu</p>
          <p className="text-[12px] text-slate-400">
            Players today: {state.playersServed} · now: {session.stage}
            {s.mode === 'challenge' && session.stage === 'spin' && ` (${session.questionIds.length}/${s.questionsPerPlayer} answered)`}
          </p>
        </div>
        <button onClick={() => setOpen(false)} className="text-[12px] text-slate-400 hover:text-white">
          ` to close
        </button>
      </div>

      <Section title="Wheel">
        <WheelAdminButton onGoToWheel={() => { setOpen(false); dispatch({ type: 'goto', stage: 'spin' }); arrange.set(true); }} />
        <Seg
          label="Music visualizer"
          hint={VISUALIZER_STYLES.find((v) => v.value === s.visualizerStyle)?.hint}
          value={s.visualizerStyle}
          options={VISUALIZER_STYLES.map((v) => ({ value: v.value, label: v.label }))}
          onChange={(v) => set({ visualizerStyle: v })}
        />
      </Section>

      <Section title="Screen size and layout">
        <button
          onClick={toggleLock}
          className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors ${
            locked ? 'bg-emerald-500/15 ring-1 ring-emerald-400/60 hover:bg-emerald-500/20' : 'bg-amber-400/10 ring-1 ring-amber-400/50 hover:bg-amber-400/15'
          }`}
        >
          <span className="text-2xl leading-none">{locked ? '🔒' : '🔓'}</span>
          <span className="flex-1">
            <span className="block text-[13px] font-black">{locked ? 'Layout locked' : 'Layout unlocked'}</span>
            <span className="block text-[11px] text-slate-400 leading-snug">
              {locked
                ? 'Nothing on the wheel or throw screens can be moved or resized. Tap to unlock.'
                : 'Lay out the screens, then tap to lock them in place.'}
            </span>
          </span>
          <span className={`rounded-lg px-2.5 py-1.5 text-[11px] font-black ${locked ? 'bg-white/10 text-slate-200' : 'bg-amber-400 text-slate-950'}`}>{locked ? 'Unlock' : 'Lock'}</span>
        </button>
        <div className={locked ? 'opacity-40 pointer-events-none select-none' : undefined} aria-disabled={locked}>
          <div className="flex flex-col gap-4">
            <Seg
              label="Screen size"
              hint="all booth screens except the wheel (it has its own sizes)"
              value={s.screenScale}
              options={CHOICES.screenScale.map((v) => ({ value: v, label: `${Math.round(v * 100)}%` }))}
              onChange={(v) => set({ screenScale: v })}
            />
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  setOpen(false);
                  dispatch({ type: 'goto', stage: 'throw' });
                  arrange.set(true);
                }}
                className={small}
              >
                Arrange the throw screen
              </button>
              <button
                onClick={() => {
                  setOpen(false);
                  dispatch({ type: 'goto', stage: 'attract' });
                  arrange.set(true);
                }}
                className={small}
              >
                Arrange the start screen
              </button>
              <button
                onClick={() => {
                  setOpen(false);
                  dispatch({ type: 'goto', stage: 'spin' });
                  arrange.set(true);
                }}
                className={small}
              >
                Arrange the wheel screen
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Each screen works the same way: drag the dashed boxes, use − / + to resize, ↺ to put one back, then press Done. Unlock the layout first.
            </p>
          </div>
        </div>
        <div className="rounded-xl bg-white/5 px-3 py-2.5 flex flex-col gap-2">
          <p className="text-[11px] leading-snug text-slate-300">
            {backup.unavailable ? (
              <>💾 Saved in this browser only (start the booth with run.bat to also keep a backup file).</>
            ) : backup.lastSaved ? (
              <>
                💾 Remembered after a restart · backup file saved {new Date(backup.lastSaved).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                {backup.restored.length > 0 && <span className="text-emerald-300"> · restored from it at start-up</span>}
              </>
            ) : (
              <>💾 Remembered after a restart · the backup file is saved when you lock or close this menu.</>
            )}
          </p>
          {backup.error && <p className="text-[11px] text-red-300">{backup.error}</p>}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => downloadBackup(s.station)} className={small}>
              Download layout file
            </button>
            <button onClick={() => backupInput.current?.click()} className={small}>
              Load layout file…
            </button>
            <input ref={backupInput} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { void loadBackup(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            The file holds the wheel layout and questions, the throw screen layout, screen size, settings and the lock. Load it on another laptop to copy the setup (that laptop keeps its own station number and camera).
          </p>
        </div>
      </Section>

      <Section title="Game flow">
        <Seg
          label="Mode"
          hint={
            s.mode === 'freeplay'
              ? 'the wheel on its own: unlimited questions, no darts or card'
              : s.mode === 'throwplay'
                ? 'darts on their own: unlimited rounds, no wheel or card'
                : 'wheel → darts → card'
          }
          value={s.mode}
          options={[
            { value: 'challenge', label: 'Challenge' },
            { value: 'freeplay', label: 'Spin only' },
            { value: 'throwplay', label: 'Throw only' },
          ]}
          onChange={(v) => set({ mode: v })}
        />
        <Seg
          label={s.mode === 'throwplay' ? 'Darts per round' : 'Wheel questions per player'}
          hint={s.mode === 'throwplay' ? 'Throw only: darts in each round' : '= most darts: 1 per correct answer'}
          value={s.questionsPerPlayer}
          options={CHOICES.questionsPerPlayer.map((v) => ({ value: v, label: String(v) }))}
          onChange={(v) => set({ questionsPerPlayer: v })}
        />
        <Seg
          label="Idle reset"
          hint="no button press for this long → 'Still playing?', then back to start"
          value={s.idleSeconds}
          options={CHOICES.idleSeconds.map((v) => ({ value: v, label: v === 0 ? 'Off' : `${v}s` }))}
          onChange={(v) => set({ idleSeconds: v })}
        />
        <Seg
          label="Sound at this station"
          hint="several stations? use Effects only and let the big screen play the music"
          value={s.sound}
          options={[
            { value: 'full', label: 'Full' },
            { value: 'effects', label: 'Effects only' },
            { value: 'silent', label: 'Silent' },
          ]}
          onChange={(v) => set({ sound: v })}
        />
        <Seg
          label="Background music"
          hint="the theme song, on every booth screen (Full sound only)"
          value={s.musicVolume}
          options={CHOICES.musicVolume.map((v) => ({ value: v, label: v === 0 ? 'Off' : v <= 0.15 ? 'Low' : v <= 0.3 ? 'Medium' : 'High' }))}
          onChange={(v) => set({ musicVolume: v })}
        />
        <Seg
          label="Dart sounds (Part 2)"
          hint="the wheel keeps its own"
          value={s.sounds ? 'on' : 'off'}
          options={[
            { value: 'on', label: 'On' },
            { value: 'off', label: 'Off' },
          ]}
          onChange={(v) => set({ sounds: v === 'on' })}
        />
        <Seg
          label="Play zone (camera, Part 2)"
          hint="tracked share of the picture"
          value={s.playZone}
          options={CHOICES.playZone.map((v) => ({ value: v, label: v === 1 ? 'Off' : `${Math.round(v * 100)}%` }))}
          onChange={(v) => set({ playZone: v })}
        />
      </Section>

      <Section title="Buttons">
        <p className="text-[12px] text-slate-400 -mt-2">
          Enter and the A-D keys always work. To use a button panel, press <b>Learn all</b> and press each button when asked.
        </p>
        <div className="flex flex-col gap-1.5">
          {BUTTON_ACTIONS.map((a) => (
            <div key={a} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${learning[0] === a ? 'bg-amber-500/20 ring-1 ring-amber-400' : 'bg-white/5'}`}>
              <span className="w-20 text-sm font-black">{ACTION_LABEL[a]}</span>
              <span className="flex-1 text-[12px] text-slate-300">
                {learning[0] === a ? 'Press this button now…' : describeBinding(s.buttons[a])}
              </span>
              <button onClick={() => setLearning([a])} className="text-[11px] font-bold text-slate-300 hover:text-white">
                Learn
              </button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setLearning([...BUTTON_ACTIONS])} className={small}>
            Learn all
          </button>
          {learning.length > 0 && (
            <button onClick={() => setLearning([])} className={small}>
              Cancel (Esc)
            </button>
          )}
          <button onClick={() => set({ buttons: DEFAULT_SETTINGS.buttons })} className={small}>
            Reset buttons
          </button>
        </div>
        <p className="text-[12px] text-slate-500">
          Last press:{' '}
          {lastInput ? `${describeBinding(lastInput.binding)} → ${lastInput.action ? ACTION_LABEL[lastInput.action] : 'not assigned'}` : 'none yet'}
        </p>
      </Section>

      <Section title="Cards and QR codes">
        <Seg
          label="Station number"
          hint="each game laptop a different number when several share one big screen"
          value={s.station}
          options={CHOICES.station.map((v) => ({ value: v, label: String(v) }))}
          onChange={(v) => set({ station: v })}
        />
        <Seg
          label="Claim screen time"
          hint="how long the QR code stays up"
          value={s.claimSeconds}
          options={CHOICES.claimSeconds.map((v) => ({ value: v, label: v === 0 ? 'Until Enter' : v >= 120 ? `${v / 60} min` : `${v}s` }))}
          onChange={(v) => set({ claimSeconds: v })}
        />
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Card website</span>
          <input
            id="card-site-url"
            value={siteDraft}
            placeholder="e.g. yourname.github.io/cip-cards"
            onChange={(e) => setSiteDraft(e.target.value)}
            onBlur={() => set({ cardSiteUrl: tidySiteUrl(siteDraft) })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
                set({ cardSiteUrl: tidySiteUrl(siteDraft) });
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-[13px] font-semibold text-slate-200"
          />
          <span className={`text-[11px] ${s.cardSiteUrl ? 'text-emerald-400' : 'text-amber-300'}`}>
            {s.cardSiteUrl ? `QR codes open ${s.cardSiteUrl}` : 'Not set: QR codes only work on this laptop (testing). See README, "Card website".'}
          </span>
        </label>
      </Section>

      <Section title="Database and wall">
        <DatabaseSection siteUrl={s.cardSiteUrl} />
      </Section>

      <Section title="Big screen">
        <BigScreenSection siteUrl={s.cardSiteUrl} testDb={(() => { try { return localStorage.getItem('cipTestDb') !== null && new URLSearchParams(window.location.search).get('testdb') !== '0'; } catch { return false; } })()} />
      </Section>

      <Section title="Offline media">
        <OfflineMediaSection />
      </Section>

      <Section title="Pinch and Throw testing">
        <p className="text-[12px] text-slate-400 -mt-2">
          While people play Part 2, the hand points from the last ~20 pinches are kept (no pictures). Save them to send for tuning.
        </p>
        <p className="text-[13px] font-bold text-slate-200">
          Kept: {kept.pinches} {kept.pinches === 1 ? 'pinch' : 'pinches'} · {Math.round(kept.seconds)} s
          {kept.marks > 0 && ` · ${kept.marks} marked`}
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={saveHandData} disabled={kept.seconds === 0} className={`${small} disabled:opacity-40`}>
            Save hand data
          </button>
          <button onClick={clearHandData} disabled={kept.seconds === 0} className={`${small} disabled:opacity-40`}>
            Clear
          </button>
          <button onClick={() => fileInput.current?.click()} className={small}>
            Replay a file…
          </button>
          {replay && (
            <button onClick={() => lab.stopReplay()} className={small}>
              Stop replay
            </button>
          )}
          <button onClick={() => lab.setPractice(!practice)} className={`${small} ${practice ? 'ring-1 ring-amber-400 text-amber-200' : ''}`}>
            Practice (unlimited darts): {practice ? 'on' : 'off'}
          </button>
          <button onClick={() => lab.toggleTuning()} className={small}>
            {tuningOpen ? 'Hide' : 'Show'} tuning panel
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            replayFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {fileError && <p className="text-[12px] font-semibold text-amber-300">{fileError}</p>}
        <p className="text-[11px] text-slate-500">Saved files go to the Downloads folder.</p>
      </Section>

      <Section title="Tools">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => dispatch({ type: 'reset' })} className={small}>
            Restart this player
          </button>
          <button onClick={reloadFromFiles} className={small}>
            Reload content from files
          </button>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">Jump to screen (testing)</span>
          <div className="flex flex-wrap gap-1">
            {STAGES.map((st) => (
              <button
                key={st}
                onClick={() => dispatch({ type: 'goto', stage: st })}
                className={`px-2 py-1 rounded-md text-[11px] font-bold ${st === session.stage ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </Section>
    </div>
  );
};

export default StaffMenu;
