import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import DatabaseSection from './DatabaseSection';
import { BigScreenSection, OfflineMediaSection, WheelAdminButton } from './StaffExtras';
import { arrange } from './arrange';
import { useSession } from '../session/SessionContext';
import { STAGES } from '../session/session';
import { BoothSettings, BUTTON_ACTIONS, ButtonAction, CHOICES, DEFAULT_SETTINGS, tidySiteUrl } from '../session/settings';
import { describeBinding, InputSeen, learnNext, onInput } from '../input/buttons';
import { STORAGE_KEY } from '../constants';
import { handDataFileName, handRecorder, parseHandData, recorderInfo } from '../throw/recording';
import { lab, useLab } from '../throw/lab';

/**
 * Staff menu, toggled with the ` key (top-left of the keyboard). The button panel
 * can't send that key, so visitors can't open it. It only changes the game flow
 * around the wheel, never the wheel itself. Changes are saved at once.
 */

const ACTION_LABEL: Record<ButtonAction, string> = { ok: 'OK / Spin', a: 'A', b: 'B', c: 'C', d: 'D' };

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
      if (e.key === '`') setOpen((o) => !o);
      if (e.key === 'Escape') setLearning([]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => (open ? onInput(setLastInput) : undefined), [open]);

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
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    window.location.reload();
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
        <WheelAdminButton onGoToWheel={() => { setOpen(false); dispatch({ type: 'goto', stage: 'spin' }); }} />
      </Section>

      <Section title="Screen size and layout">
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
              dispatch({ type: 'goto', stage: 'spin' });
            }}
            className={small}
          >
            Arrange the wheel screen
          </button>
        </div>
        <p className="text-[11px] text-slate-500 leading-snug">
          Throw screen: drag the dashed boxes (title, dartboard, side panel) and use − / + to resize; press Done. Wheel screen: drag and resize its parts on the wheel itself, as before.
        </p>
      </Section>

      <Section title="Game flow">
        <Seg
          label="Mode"
          hint={s.mode === 'freeplay' ? 'the wheel on its own' : 'wheel → darts → throw'}
          value={s.mode}
          options={[
            { value: 'challenge', label: 'Challenge' },
            { value: 'freeplay', label: 'Freeplay' },
          ]}
          onChange={(v) => set({ mode: v })}
        />
        <Seg
          label="Wheel questions per player"
          hint="= most darts: 1 per correct answer"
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
            {tuningOpen ? 'Hide' : 'Show'} tuning panel (T)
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
