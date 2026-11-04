import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import ThrowMusic from '../screens/ThrowMusic';
import { Halo, type VisualizerStyle } from '../components/visualizers';
import { useMusicShown } from '../components/music';
import { AlertTriangle, ArrowRight, Flag, Hand, Loader2, Play, Square } from 'lucide-react';
import { GestureEngine, GesturePhase } from './gesture';
import { lab, useLab } from './lab';
import { handRecorder, recorderInfo } from './recording';
import { useHandStream, StreamFrame } from './useHandStream';
import { drawBoardOverlay, drawPreview, drawRatioGraph, Flight, HistoryPoint, Stuck } from './draw';
import { accuracyAt, DartResult, land, LiveThrow, PowerVerdict, ThrowEstimator, ThrowParams, turnResult } from './throwModel';
import { Star } from 'lucide-react';
import Dartboard from './Dartboard';
import { BoothHeader, panelTone, readBoothLook } from '../screens/boothLook';
import { Arrangeable, ArrangeBar } from '../screens/arrange';
import DartIcon from './DartIcon';
import { sfx } from './sfx';
import { Darts3D, webglAvailable } from './Darts3D';
import TuningPanel from './TuningPanel';

/**
 * Part 2, Phase 3: throw practice. Pinch to pick up a dart, aim, then flick towards the
 * board and open your fingers. Aim is taken when the flick starts; the flick's power
 * decides whether the dart drops low, lands on target or flies high; a sideways flick
 * pushes it sideways; a wobbly aim scatters it. A gentle let-go returns the dart.
 * Turns (darts earned in Part 1) and the 3D board come in Phase 4.
 *
 * While people play, the hand data from the last ~20 pinches is kept in memory, so staff
 * can save it from the staff menu for tuning. A saved file can be replayed here instead
 * of the camera (staff menu → Replay a file).
 */

const HISTORY = 150; // ~5 s of pinch-ratio graph at 30 fps
const MAX_STUCK = 12;
const TARGET_FPS = 25;
const FLIGHT_MS = 420;
const LOCK_MS = 300; // after landing, so one flick can't throw twice

interface Props {
  /** Darts this player earned in Part 1 (one per correct answer, minimum 1): the turn ends after these. */
  dartsEarned: number;
  zoneSize: number;
  onZoneChange: (size: number) => void;
  /** Called with the turn's total score when the turn is over (or staff skip it). */
  onContinue: (score: number) => void;
  /** Music visualizer style (staff menu → Wheel): Halo goes round the dartboard. */
  visualizerStyle?: VisualizerStyle;
  /** This station may play music (staff menu → Sound → Full). */
  musicAllowed?: boolean;
  /** Throw only (staff menu → Mode): no card at the end, just another round. */
  freePlay?: boolean;
  /** Throw only: changes for each new round, which clears the board (the camera stays on). */
  round?: number;
}

interface Turn {
  scores: DartResult[];
  thrown: number;
  finished: boolean;
}

const AUTO_CONTINUE_S = 10;

interface Counts {
  throws: number;
  returned: number;
  best: number;
}

interface LastThrow {
  power: number;
  verdict: PowerVerdict;
  label: string;
  accuracy: number;
  vx: number;
  vy: number;
  flick: number;
}

type Badge = GesturePhase | 'flicking';

const PHASE_TEXT: Record<Badge, { label: string; tone: string }> = {
  idle: { label: 'No hand in view', tone: 'bg-white/10 text-slate-300' },
  tracking: { label: 'Hand open: pinch to pick up', tone: 'bg-emerald-500/20 text-emerald-300' },
  aiming: { label: 'Holding a dart: aim, then throw', tone: 'bg-red-500/25 text-red-200' },
  flicking: { label: 'Throwing!', tone: 'bg-orange-500/30 text-orange-200' },
};

/** Power meter: grey = the dart returns, amber = too soft, green = on target, red = too hard. */
const PowerMeter: React.FC<{ p: ThrowParams; last: number | null; live: number | null }> = ({ p, last, live }) => {
  const max = Math.max(5, p.bandHigh * 1.4);
  const pct = (v: number) => `${(Math.min(max, Math.max(0, v)) / max) * 100}%`;
  return (
    <div className="relative h-4 rounded-full overflow-hidden bg-white/5">
      <div className="absolute inset-y-0 left-0 bg-slate-600/60" style={{ width: pct(p.minPower) }} />
      <div className="absolute inset-y-0 bg-amber-500/50" style={{ left: pct(p.minPower), width: `calc(${pct(p.bandLow)} - ${pct(p.minPower)})` }} />
      <div className="absolute inset-y-0 bg-emerald-500/70" style={{ left: pct(p.bandLow), width: `calc(${pct(p.bandHigh)} - ${pct(p.bandLow)})` }} />
      <div className="absolute inset-y-0 right-0 bg-red-500/50" style={{ left: pct(p.bandHigh) }} />
      {live !== null && <div className="absolute inset-y-0 w-0.5 bg-orange-300" style={{ left: pct(live) }} />}
      {last !== null && <div className="absolute -inset-y-0.5 w-1.5 -ml-0.5 rounded bg-white shadow" style={{ left: pct(last) }} />}
    </div>
  );
};

const ThrowTest: React.FC<Props> = ({ dartsEarned, zoneSize, onZoneChange, onContinue, visualizerStyle = 'halo', musicAllowed = true, freePlay = false, round = 0 }) => {
  const showViz = useMusicShown().viz;
  const [boothLook] = useState(readBoothLook);
  const { params, throwParams, tuningOpen, replay, practice: labPractice } = useLab();
  // Practice: unlimited darts (staff menu). A replay follows the same turn rules as live play.
  const practice = labPractice;
  const practiceRef = useRef(practice);
  practiceRef.current = practice;
  const dartsRef = useRef(dartsEarned);
  dartsRef.current = dartsEarned;
  const turnRef = useRef({ thrown: 0, landed: 0, total: 0, finished: false, accuracies: [] as number[] });
  const [turn, setTurn] = useState<Turn>({ scores: [], thrown: 0, finished: false });
  const confirmUntil = useRef(0);
  const engineRef = useRef<GestureEngine>(new GestureEngine(params));
  const estRef = useRef<ThrowEstimator>(new ThrowEstimator(throwParams));
  const historyRef = useRef<HistoryPoint[]>([]);
  const flightsRef = useRef<Flight[]>([]);
  const stuckRef = useRef<Stuck[]>([]);
  const lockUntilRef = useRef(0);
  const viewRef = useRef<{ phase: GesturePhase; aim: { x: number; y: number } | null; flicking: boolean; sigma: number }>({
    phase: 'idle',
    aim: null,
    flicking: false,
    sigma: throwParams.scatter,
  });
  const boardCanvas = useRef<HTMLCanvasElement>(null);
  const dartsCanvas = useRef<HTMLCanvasElement>(null);
  const darts3d = useRef<Darts3D | null>(null);
  const previewCanvas = useRef<HTMLCanvasElement>(null);
  const graphCanvas = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const throwRef = useRef(throwParams);
  throwRef.current = throwParams;

  const [counts, setCounts] = useState<Counts>({ throws: 0, returned: 0, best: 0 });
  const [readout, setReadout] = useState<{ phase: Badge; ratio: number | null; live: LiveThrow | null }>({ phase: 'idle', ratio: null, live: null });
  const [last, setLast] = useState<LastThrow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [marked, setMarked] = useState(false);
  const kept = useSyncExternalStore(
    (fn) => handRecorder.subscribe(fn),
    () => handRecorder.summary,
  );

  useEffect(() => engineRef.current.setParams(params), [params]);
  useEffect(() => {
    estRef.current.params = throwParams;
  }, [throwParams]);

  // A new replay (or going back to the camera) starts a clean board.
  useEffect(() => {
    engineRef.current.reset();
    estRef.current.reset();
    historyRef.current = [];
    flightsRef.current = [];
    stuckRef.current = [];
    darts3d.current?.clear();
    setCounts({ throws: 0, returned: 0, best: 0 });
    setLast(null);
    turnRef.current = { thrown: 0, landed: 0, total: 0, finished: false, accuracies: [] };
    setTurn({ scores: [], thrown: 0, finished: false });
  }, [replay?.run, labPractice, round]);

  // The board is drawn every animation frame, so darts fly smoothly whatever the camera rate.
  useEffect(() => {
    // 3D darts when the browser can draw WebGL; flat ones otherwise.
    if (dartsCanvas.current && webglAvailable()) {
      try {
        darts3d.current = new Darts3D(dartsCanvas.current);
      } catch {
        darts3d.current = null;
      }
    }
    let raf = 0;
    const draw = () => {
      const now = performance.now();
      darts3d.current?.render(now);
      const done = flightsRef.current.filter((f) => now - f.t0 >= f.dur);
      if (done.length) flightsRef.current = flightsRef.current.filter((f) => now - f.t0 < f.dur);
      if (boardCanvas.current)
        drawBoardOverlay(boardCanvas.current, { ...viewRef.current, flights: flightsRef.current, stuck: stuckRef.current, now, flatDarts: !darts3d.current });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      darts3d.current?.dispose();
      darts3d.current = null;
    };
  }, []);

  const noticeTimer = useRef<number | undefined>(undefined);
  const flash = (text: string) => {
    setNotice(text);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2200);
  };
  const flashRef = useRef(flash);
  flashRef.current = flash;

  // When the turn is over, move on by itself after a few seconds.
  useEffect(() => {
    if (!turn.finished) return;
    const id = window.setTimeout(() => onContinue(turnRef.current.total), AUTO_CONTINUE_S * 1000);
    return () => window.clearTimeout(id);
  }, [turn.finished, onContinue]);
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const lastUiRef = useRef(0);

  const lastSeenRef = useRef(0);
  const onFrame = (f: StreamFrame) => {
    // A hand in view counts as someone playing (the booth's idle reset), at most once a second.
    if (f.hands.length && f.source === 'camera' && f.t - lastSeenRef.current > 1000) {
      lastSeenRef.current = f.t;
      window.dispatchEvent(new Event('cip-activity'));
    }
    const p = paramsRef.current;
    const tp = throwRef.current;
    const st = engineRef.current.update(f.hands, f.t, f.aspect, f.zone);
    const { outcome, live } = estRef.current.update(st);
    const now = performance.now();
    const extra: { type: string; p?: number }[] = [];

    const tr = turnRef.current;
    const canThrow = !tr.finished && (practiceRef.current || tr.thrown < dartsRef.current);
    if (canThrow && st.events.some((e) => e.type === 'grab')) sfx.pickup();
    if (outcome && now >= lockUntilRef.current && canThrow) {
      extra.push({ type: outcome.kind, p: outcome.power });
      if (outcome.kind === 'throw') {
        tr.thrown++;
        setTurn((t) => ({ ...t, thrown: tr.thrown }));
        sfx.whoosh(FLIGHT_MS);
        const l = land(outcome, tp);
        const hit = accuracyAt(l.at);
        flightsRef.current.push({ from: outcome.from, to: l.at, t0: now, dur: FLIGHT_MS, verdict: l.verdict });
        darts3d.current?.throwDart(outcome.from, l.at, now, FLIGHT_MS);
        lockUntilRef.current = now + FLIGHT_MS + LOCK_MS;
        window.setTimeout(() => {
          stuckRef.current.push({ at: l.at, label: hit.word, points: hit.accuracy, verdict: l.verdict, t: performance.now() });
          if (stuckRef.current.length > MAX_STUCK) stuckRef.current.shift();
          sfx.thud(hit.tier === 'miss');
          sfx.score(hit.tier);
          const t = turnRef.current;
          t.landed++;
          t.accuracies.push(hit.accuracy);
          t.total = turnResult(t.accuracies).accuracy;
          setTurn((x) => ({ ...x, scores: [...x.scores, hit] }));
          // Last earned dart has landed: the turn is over (after a moment to see it).
          if (!practiceRef.current && t.landed >= dartsRef.current) {
            window.setTimeout(() => {
              t.finished = true;
              setTurn((x) => ({ ...x, finished: true }));
              sfx.turnEnd();
            }, 900);
          }
        }, FLIGHT_MS);
        setLast({ power: outcome.power, verdict: l.verdict, label: hit.word, accuracy: hit.accuracy, vx: outcome.vx, vy: outcome.vy, flick: outcome.flick });
        setCounts((c) => ({ ...c, throws: c.throws + 1, best: Math.max(c.best, hit.accuracy) }));
      } else {
        setCounts((c) => ({ ...c, returned: c.returned + 1 }));
        sfx.returned();
        flash(outcome.reason === 'gentle' ? 'Too gentle: the dart came back. Throw towards the screen!' : 'Lost your hand: the dart came back.');
      }
    }
    if (f.source === 'camera') handRecorder.frame(f.t, f.hands, st, { zone: f.zone, aspect: f.aspect }, extra);

    viewRef.current = {
      phase: st.phase,
      aim: st.aim,
      flicking: !!live?.flicking,
      sigma: tp.scatter + tp.jitterK * (live?.jitter ?? 0),
    };

    const hist = historyRef.current;
    hist.push({ ratio: st.ratio, phase: st.phase, event: st.events[0]?.type });
    if (hist.length > HISTORY) hist.shift();

    if (previewCanvas.current) drawPreview(previewCanvas.current, f.hands, f.zone, f.aspect, p);
    if (graphCanvas.current) drawRatioGraph(graphCanvas.current, hist, p, HISTORY);

    if (f.t - lastUiRef.current > 150 || f.t < lastUiRef.current || st.events.length || outcome) {
      lastUiRef.current = f.t;
      setReadout({ phase: live?.flicking ? 'flicking' : st.phase, ratio: st.ratio, live });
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
        // Practice, or the turn is over: carry on. Mid-turn, OK must be pressed twice, so a
        // stray press doesn't end someone's game.
        if (practiceRef.current || turnRef.current.finished || performance.now() < confirmUntil.current) {
          onContinue(turnRef.current.total);
        } else {
          confirmUntil.current = performance.now() + 3000;
          flashRef.current('Press [ENTER] again to end your turn now.');
        }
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
  const allThrown = !practice && turn.thrown >= dartsEarned;
  const result = turnResult(turn.scores.map((x) => x.accuracy));
  const phase = allThrown ? { label: 'All darts thrown', tone: 'bg-white/10 text-slate-300' } : PHASE_TEXT[readout.phase];
  const verdictText: Record<PowerVerdict, string> = { soft: 'too soft', good: 'on target', hard: 'too hard' };
  const loading = !replay && !info && !modelError && !cameraError;
  const problem = !replay && (modelError || cameraError);

  const look = boothLook;
  const tone = panelTone(look.theme);
  const Stat = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex flex-col items-center rounded-2xl bg-white/5 py-2.5">
      <span className="text-2xl font-black italic tracking-tighter tabular-nums leading-none pr-[0.1em]">{value}</span>
      <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500 mt-1">{label}</span>
    </div>
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 text-white flex flex-col">
      {/* The wheel's dot grid and a soft glow in the wheel's colours, so Part 2 looks like Part 1 */}
      <div className="absolute inset-0 opacity-[0.04] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '30px 30px' }} />
      <Arrangeable id="throw.header" label="Title" origin="top left" className="relative z-10">
      <BoothHeader
        look={look}
        subtitle={freePlay ? `Pinch & Throw · Free play · Round ${round + 1}` : `Spin & Throw · Part 2 · Pinch & Throw${practice ? ' · Practice' : ''}`}
        right={
          replay && (
          <div className="flex items-center gap-3 rounded-full border border-amber-400/40 bg-amber-400/10 pl-4 pr-1.5 py-1 min-w-0">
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
          )
        }
      />
      </Arrangeable>

      {/* The theme song's player and lyrics (the same song as on the wheel) */}
      <ThrowMusic visualizerStyle={visualizerStyle} musicAllowed={musicAllowed} />

      <main className="relative flex-1 min-h-0 flex flex-col lg:flex-row gap-5 px-8 pb-5">
        {tuningOpen && (
          <TuningPanel
            ref={graphCanvas}
            params={params}
            throwParams={throwParams}
            zoneSize={zoneSize}
            onZoneChange={onZoneChange}
            fileParams={replay?.file.params}
            liveRatio={readout.ratio}
          />
        )}

        {/* The board. The aim area is 4:3, the shape of the camera's play zone. */}
        <Arrangeable id="throw.board" label="Dartboard" className="flex-1 min-h-0 min-w-0 flex items-center justify-center" style={{ containerType: 'size' }}>
          <div className="relative aspect-[4/3]" style={{ width: 'min(100cqw, 100cqh * 4 / 3)' }}>
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 aspect-square h-[92%] rounded-full pointer-events-none"
              style={{ background: `conic-gradient(${look.colours.concat(look.colours[0]).join(',')})`, filter: 'blur(60px)', opacity: 0.22 }}
            />
            {/* Music visualizer "Halo": round the dartboard (the board's rim sits where the wheel's does) */}
            {visualizerStyle === 'halo' && showViz && (
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-full aspect-square pointer-events-none">
                <Halo />
              </div>
            )}
            <Dartboard className="absolute inset-0 w-full h-full drop-shadow-[0_0_40px_rgba(0,0,0,0.6)]" look={look} />
            <canvas ref={dartsCanvas} className="absolute inset-0 w-full h-full pointer-events-none" />
            <canvas ref={boardCanvas} className="absolute inset-0 w-full h-full pointer-events-none" />
            {!practice && (
              <div className="absolute right-0 top-0 flex flex-col items-end gap-1 pointer-events-none">
                <div className="flex items-end gap-1.5">
                  {Array.from({ length: dartsEarned }, (_, i) => (
                    <DartIcon key={i} used={i < turn.thrown} className="h-14 w-auto" />
                  ))}
                </div>
                <span className="flex items-center gap-2">
                  <span
                    className={`w-11 h-11 rounded-full border-[3px] ${tone.ring} flex items-center justify-center text-xl font-black italic tabular-nums`}
                    style={{ boxShadow: `0 0 24px ${tone.glow}` }}
                  >
                    {Math.max(0, dartsEarned - turn.thrown)}
                  </span>
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-300">{dartsEarned === 1 ? 'dart' : 'darts'} left</span>
                </span>
              </div>
            )}
            {turn.finished && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px]">
                <div className="flex flex-col items-center gap-4 rounded-3xl border border-white/10 bg-slate-900/90 px-10 py-8 shadow-2xl text-center">
                  <p className="text-xs font-black uppercase tracking-[0.3em] text-slate-400">All darts thrown!</p>
                  <div className="flex gap-1.5" aria-label={`${result.stars} of 3 stars`}>
                    {[0, 1, 2].map((i) => (
                      <Star key={i} className={`w-11 h-11 ${i < result.stars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`} strokeWidth={1.5} />
                    ))}
                  </div>
                  <p className="text-5xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 leading-none pb-1 pl-[0.05em] pr-[0.18em]">
                    Accuracy {result.accuracy}%
                  </p>
                  <p className="text-xs font-bold text-slate-400 -mt-2">100% = every dart in the bullseye</p>
                  <div className="flex flex-col gap-1.5 w-full min-w-[260px]">
                    {turn.scores.map((x, i) => (
                      <div key={i} className="flex items-center justify-between gap-6 rounded-xl bg-white/5 px-4 py-2 text-sm font-bold">
                        <span className="text-slate-400">Dart {i + 1}</span>
                        <span className={x.tier === 'miss' ? 'text-slate-500' : x.tier === 'bull' ? 'text-amber-300' : 'text-white'}>{x.word}</span>
                        <span className="tabular-nums text-slate-200 w-12 text-right">{x.accuracy}%</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-sm font-bold text-slate-300">{freePlay ? 'Press [ENTER] to play again' : 'Press [ENTER] to see your card'}</p>
                  <div className="w-48 h-1.5 rounded-full overflow-hidden bg-white/10">
                    <div className="h-full rounded-full origin-left bg-white/60" style={{ animation: `cip-countdown ${AUTO_CONTINUE_S}s linear forwards` }} />
                  </div>
                </div>
              </div>
            )}
            <div className="absolute left-0 top-0 pointer-events-none">
              <span className={`inline-block px-4 py-1.5 rounded-full text-sm font-black uppercase tracking-wider ${phase.tone}`}>{phase.label}</span>
            </div>
            {notice && !marked && (
              <div className="absolute left-0 bottom-0 px-4 py-2 rounded-full bg-slate-800/90 border border-white/10 text-sm font-bold text-slate-100">{notice}</div>
            )}
            {marked && (
              <div className="absolute left-0 bottom-0 flex items-center gap-2 px-4 py-2 rounded-full bg-amber-400 text-slate-900 text-sm font-black">
                <Flag className="w-4 h-4" /> Marked: we'll look at that one
              </div>
            )}
          </div>
        </Arrangeable>

        {/* Side panel */}
        <Arrangeable id="throw.panel" label="Side panel" origin="top right" className="w-full lg:w-[300px] flex-shrink-0 flex flex-col gap-3 min-h-0 overflow-y-auto scrollbar-hide">
          <div className={`rounded-3xl ${tone.panel} p-4 flex flex-col gap-3 flex-shrink-0`}>
            <div className="flex items-start gap-2">
              <Hand className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
              <p className="text-[13px] text-slate-300 leading-snug">
                <b className="text-white">Aim for the bullseye.</b> Pinch to pick up a dart, then throw towards the screen and open your fingers. Too soft drops low, too hard flies high.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {practice ? (
                <>
                  <Stat label="Throws" value={counts.throws} />
                  <Stat label="Returned" value={counts.returned} />
                  <Stat label="Best" value={`${counts.best}%`} />
                </>
              ) : (
                <>
                  <Stat label="Darts left" value={Math.max(0, dartsEarned - turn.thrown)} />
                  <Stat label="Accuracy" value={turn.scores.length ? `${result.accuracy}%` : '–'} />
                  <Stat label="Returned" value={counts.returned} />
                </>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Throw power</span>
                <span className="text-[12px] font-bold text-slate-300 tabular-nums">
                  {last ? `${last.power.toFixed(1)} · ${verdictText[last.verdict]}` : 'throw to see it'}
                </span>
              </div>
              <PowerMeter p={throwParams} last={last?.power ?? null} live={readout.live?.flicking ? readout.live.power : null} />
              {last && (
                <p className="text-[11px] text-slate-500 tabular-nums truncate">
                  {last.label} ({last.accuracy}%) · side {(last.vx / 400).toFixed(1)} · up {(-last.vy / 400).toFixed(1)}
                </p>
              )}
            </div>
          </div>

          {/* Camera preview, mirrored like a mirror */}
          <div className="relative aspect-[4/3] w-[78%] self-center rounded-3xl overflow-hidden border-[3px] border-white/15 bg-black flex-shrink-0" style={{ boxShadow: `0 0 40px ${tone.glow}` }}>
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

          <div className={`rounded-2xl ${tone.panel} px-4 py-2.5 text-[12px] font-semibold text-slate-400 flex flex-col gap-1`}>
            <div className="flex justify-between gap-3">
              <span>Tracking</span>
              <span className={stats ? fpsTone : ''}>{stats ? `${fps.toFixed(0)} fps` : '–'}</span>
            </div>
            {!replay && (
              // What the webcam delivers. Close to Tracking = the camera is the limit (add light);
              // well above Tracking = the laptop is the limit (tracking can't keep up).
              <div className="flex justify-between gap-3">
                <span>Camera</span>
                <span className="text-slate-300">{stats ? `${stats.cameraFps.toFixed(0)} fps · ${stats.width}×${stats.height}` : '–'}</span>
              </div>
            )}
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
            <p className="text-[11px] text-slate-500 leading-snug">Felt wrong? Press A (or M). Save data: staff menu (`). Tuning: T.</p>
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

          {(practice || turn.finished) && (
          <button
            onClick={() => onContinue(turnRef.current.total)}
            className="mt-auto flex items-center justify-center gap-3 px-6 py-3 bg-red-600 hover:bg-red-500 rounded-2xl text-lg font-black uppercase italic tracking-tighter shadow-lg shadow-red-600/30 transition-all active:scale-95 flex-shrink-0"
          >
            {turn.finished ? (freePlay ? 'Play again' : 'See my card') : 'Continue'} <ArrowRight className="w-5 h-5" />
            <span className="opacity-50 text-xs font-bold not-italic">[ENTER]</span>
          </button>
          )}
          {practice && <p className="text-[11px] text-slate-600 text-center -mt-1">Practice: darts are not counted</p>}
        </Arrangeable>
      </main>
      <ArrangeBar screen="throw screen" prefix="throw." />
    </div>
  );
};

export default ThrowTest;
