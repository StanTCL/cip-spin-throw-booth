import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AlertTriangle, ArrowRight, Flag, Hand, Loader2, Play, Square } from 'lucide-react';
import { GestureEngine, GesturePhase } from './gesture';
import { lab, useLab } from './lab';
import { handRecorder, recorderInfo } from './recording';
import { useHandStream, StreamFrame } from './useHandStream';
import { drawBoardOverlay, drawPreview, drawRatioGraph, HistoryPoint, Marker } from './draw';
import Dartboard from './Dartboard';
import TuningPanel from './TuningPanel';

/**
 * Part 2, Phase 2: pinch practice. Pinch to pick up a dart, move to aim, open to let go;
 * each release leaves a numbered marker on the board. No scoring or flight yet (Phase 3).
 *
 * While people play, the hand data from the last ~20 pinches is kept in memory, so staff
 * can save it from the staff menu for tuning. A saved file can be replayed here instead
 * of the camera (staff menu → Replay a file).
 */

const HISTORY = 150; // ~5 s of pinch-ratio graph at 30 fps
const MAX_MARKERS = 12;
const TARGET_FPS = 25;

interface Props {
  dartsEarned: number;
  zoneSize: number;
  onZoneChange: (size: number) => void;
  onContinue: () => void;
}

interface Counts {
  pinches: number;
  releases: number;
  lost: number;
}

const PHASE_TEXT: Record<GesturePhase, { label: string; tone: string }> = {
  idle: { label: 'No hand in view', tone: 'bg-white/10 text-slate-300' },
  tracking: { label: 'Hand open', tone: 'bg-emerald-500/20 text-emerald-300' },
  aiming: { label: 'Holding a dart', tone: 'bg-red-500/25 text-red-200' },
};

const ThrowTest: React.FC<Props> = ({ dartsEarned, zoneSize, onZoneChange, onContinue }) => {
  const { params, tuningOpen, replay } = useLab();
  const engineRef = useRef<GestureEngine>(new GestureEngine(params));
  const historyRef = useRef<HistoryPoint[]>([]);
  const markersRef = useRef<Marker[]>([]);
  const releasesRef = useRef(0);
  const boardCanvas = useRef<HTMLCanvasElement>(null);
  const previewCanvas = useRef<HTMLCanvasElement>(null);
  const graphCanvas = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [counts, setCounts] = useState<Counts>({ pinches: 0, releases: 0, lost: 0 });
  const [readout, setReadout] = useState<{ phase: GesturePhase; ratio: number | null }>({ phase: 'idle', ratio: null });
  const [marked, setMarked] = useState(false);
  const kept = useSyncExternalStore(
    (fn) => handRecorder.subscribe(fn),
    () => handRecorder.summary,
  );

  useEffect(() => engineRef.current.setParams(params), [params]);

  // A new replay (or going back to the camera) starts a clean board.
  useEffect(() => {
    engineRef.current.reset();
    historyRef.current = [];
    markersRef.current = [];
    releasesRef.current = 0;
    setCounts({ pinches: 0, releases: 0, lost: 0 });
  }, [replay?.run]);

  const lastUiRef = useRef(0);

  const onFrame = (f: StreamFrame) => {
    const p = paramsRef.current;
    const st = engineRef.current.update(f.hands, f.t, f.aspect, f.zone);
    if (f.source === 'camera') handRecorder.frame(f.t, f.hands, st, { zone: f.zone, aspect: f.aspect });

    const hist = historyRef.current;
    hist.push({ ratio: st.ratio, phase: st.phase, event: st.events[0]?.type });
    if (hist.length > HISTORY) hist.shift();

    if (st.events.length) {
      for (const e of st.events) {
        if (e.type === 'release') {
          markersRef.current.push({ aim: e.aim, n: ++releasesRef.current });
          if (markersRef.current.length > MAX_MARKERS) markersRef.current.shift();
        }
      }
      setCounts((c) => {
        const n = { ...c };
        for (const e of st.events) {
          if (e.type === 'grab') n.pinches++;
          else if (e.type === 'release') n.releases++;
          else n.lost++;
        }
        return n;
      });
    }

    if (boardCanvas.current) drawBoardOverlay(boardCanvas.current, st.phase, st.aim, markersRef.current);
    if (previewCanvas.current) drawPreview(previewCanvas.current, f.hands, f.zone, f.aspect, p);
    if (graphCanvas.current) drawRatioGraph(graphCanvas.current, hist, p, HISTORY);

    if (f.t - lastUiRef.current > 200 || f.t < lastUiRef.current || st.events.length) {
      lastUiRef.current = f.t;
      setReadout({ phase: st.phase, ratio: st.ratio });
    }
  };

  const { videoRef, info, modelError, cameraError, cameras, deviceId, cameraLabel, chooseCamera, stats, progress } = useHandStream({
    zoneSize,
    replay,
    onFrame,
  });

  useEffect(() => {
    recorderInfo.camera = { width: stats?.width || 640, height: stats?.height || 480, label: cameraLabel };
    recorderInfo.engine = { delegate: info?.delegate, renderer: info?.renderer };
  }, [stats?.width, stats?.height, cameraLabel, info]);

  // Keys: Enter (OK) continues; T shows tuning; A or M marks "that one felt wrong".
  useEffect(() => {
    let flash: number | undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      // Ignore typing in the staff menu's fields (sliders are fine).
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'SELECT' || target?.tagName === 'TEXTAREA') return;
      if (target?.tagName === 'INPUT' && (target as HTMLInputElement).type !== 'range') return;
      if (e.key === 'Enter') {
        e.preventDefault();
        onContinue();
      } else if (e.key === 't' || e.key === 'T') {
        lab.toggleTuning();
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'm' || e.key === 'M') {
        if (handRecorder.mark(performance.now())) {
          setMarked(true);
          window.clearTimeout(flash);
          flash = window.setTimeout(() => setMarked(false), 1500);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(flash);
    };
  }, [onContinue]);

  const fps = stats?.trackFps ?? 0;
  const fpsTone = fps >= TARGET_FPS ? 'text-emerald-400' : fps >= 15 ? 'text-amber-400' : 'text-red-400';
  const phase = PHASE_TEXT[readout.phase];
  const loading = !replay && !info && !modelError && !cameraError;
  const problem = !replay && (modelError || cameraError);

  const Stat = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex flex-col items-center rounded-2xl bg-white/5 py-2.5">
      <span className="text-2xl font-black tabular-nums leading-none">{value}</span>
      <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500 mt-1">{label}</span>
    </div>
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-white flex flex-col">
      <header className="flex items-center gap-3 px-8 pt-5 pb-3 min-w-0">
        <div className="h-[2px] w-8 bg-red-600 rounded-full flex-shrink-0" />
        <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs truncate">Part 2 · Pinch and Throw · Practice</p>
        {replay && (
          <div className="ml-auto flex items-center gap-3 rounded-full border border-amber-400/40 bg-amber-400/10 pl-4 pr-1.5 py-1 min-w-0">
            <Play className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
            <span className="text-[12px] font-bold text-amber-200 truncate">
              {progress?.finished ? 'Replay finished' : `Replaying ${Math.round((progress?.done ?? 0) * 100)}%`} · {replay.name}
            </span>
            <button onClick={() => lab.startReplay(replay.file, replay.name)} className="rounded-full bg-white/10 hover:bg-white/20 px-3 py-1 text-[11px] font-bold">
              Again
            </button>
            <button onClick={() => lab.stopReplay()} className="flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1 text-[11px] font-bold">
              <Square className="w-3 h-3" /> Camera
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-5 px-8 pb-5">
        {tuningOpen && (
          <TuningPanel
            ref={graphCanvas}
            params={params}
            zoneSize={zoneSize}
            onZoneChange={onZoneChange}
            fileParams={replay?.file.params}
            liveRatio={readout.ratio}
          />
        )}

        {/* The board. The aim area is 4:3, the shape of the camera's play zone. */}
        <div className="relative flex-1 min-h-0 min-w-0 flex items-center justify-center">
          <div className="relative aspect-[4/3]" style={{ width: 'min(100%, calc((100vh - 110px) * 4 / 3))' }}>
            <Dartboard className="absolute inset-0 w-full h-full" />
            <canvas ref={boardCanvas} className="absolute inset-0 w-full h-full pointer-events-none" />
            <div className="absolute left-0 top-0 pointer-events-none">
              <span className={`inline-block px-4 py-1.5 rounded-full text-sm font-black uppercase tracking-wider ${phase.tone}`}>{phase.label}</span>
            </div>
            {marked && (
              <div className="absolute left-0 bottom-0 flex items-center gap-2 px-4 py-2 rounded-full bg-amber-400 text-slate-900 text-sm font-black">
                <Flag className="w-4 h-4" /> Marked: we'll look at that one
              </div>
            )}
          </div>
        </div>

        {/* Side panel */}
        <aside className="w-full lg:w-[300px] flex-shrink-0 flex flex-col gap-3 min-h-0 overflow-y-auto scrollbar-hide">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Hand className="w-4 h-4 text-red-400" />
              <p className="text-sm font-black">Pinch to pick up a dart</p>
            </div>
            <p className="text-[13px] text-slate-300 leading-snug">
              Move to aim, then open your fingers to let go. Practise as often as you like. Throwing and scoring come next.
            </p>
            <div className="grid grid-cols-3 gap-2 mt-3">
              <Stat label="Pinches" value={counts.pinches} />
              <Stat label="Let go" value={counts.releases} />
              <Stat label="Lost" value={counts.lost} />
            </div>
          </div>

          {/* Camera preview, mirrored like a mirror */}
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-white/10 bg-black flex-shrink-0">
            <video ref={videoRef} playsInline muted className={`absolute inset-0 w-full h-full object-cover -scale-x-100 ${replay ? 'hidden' : ''}`} />
            <canvas ref={previewCanvas} className="absolute inset-0 w-full h-full -scale-x-100 pointer-events-none" />
            {loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60">
                <Loader2 className="w-7 h-7 animate-spin text-red-500" />
                <p className="text-[12px] font-bold text-slate-300">Loading the hand model…</p>
              </div>
            )}
            {problem && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-3 bg-black/75 text-center">
                <AlertTriangle className="w-6 h-6 text-amber-400" />
                <p className="text-[12px] font-black">{cameraError ? 'Camera problem' : 'Hand model did not load'}</p>
                <p className="text-[11px] text-slate-300">{cameraError ?? 'Run fetch-media.bat once with internet, then reload.'}</p>
              </div>
            )}
            {replay && <span className="absolute left-2 top-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-900">REPLAY</span>}
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-[12px] font-semibold text-slate-400 flex flex-col gap-1">
            <div className="flex justify-between gap-3">
              <span>Tracking</span>
              <span className={stats ? fpsTone : ''}>{stats ? `${fps.toFixed(0)} fps` : '–'}</span>
            </div>
            {!replay && (
              <div className="flex justify-between gap-3 min-w-0">
                <span>Engine</span>
                <span className="truncate">{info ? (info.delegate === 'GPU' ? 'Graphics card' : 'Processor') + ` · ${stats ? stats.inferMs.toFixed(0) : '–'} ms` : '–'}</span>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span>Hand data kept</span>
              <span className="text-slate-300">
                {kept.pinches} {kept.pinches === 1 ? 'pinch' : 'pinches'}
                {kept.marks > 0 && ` · ${kept.marks} marked`}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug pt-1">
              Felt wrong? Press A (or M) right after. Save the data from the staff menu (`). T shows the tuning panel.
            </p>
          </div>

          {!replay && cameras.length > 1 && (
            <select
              value={deviceId ?? ''}
              onChange={(e) => chooseCamera(e.target.value)}
              className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-[12px] font-semibold text-slate-200"
            >
              <option value="">Default camera</option>
              {cameras.map((c, i) => (
                <option key={c.deviceId || i} value={c.deviceId}>
                  {c.label || `Camera ${i + 1}`}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={onContinue}
            className="mt-auto flex items-center justify-center gap-3 px-6 py-4 bg-red-600 hover:bg-red-500 rounded-2xl text-lg font-black uppercase italic tracking-tighter shadow-xl shadow-red-600/30 transition-all active:scale-95 flex-shrink-0"
          >
            Continue <ArrowRight className="w-5 h-5" />
            <span className="opacity-50 text-xs font-bold not-italic">[ENTER]</span>
          </button>
          <p className="text-[11px] text-slate-600 text-center -mt-1">Darts earned: {dartsEarned} (used from Phase 4)</p>
        </aside>
      </main>
    </div>
  );
};

export default ThrowTest;
