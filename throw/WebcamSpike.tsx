import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Loader2 } from 'lucide-react';
import { getHandTracker, HandTracker, HAND_CONNECTIONS, maxHands, TrackerInfo } from './handTracker';
import { cameraErrorMessage, listCameras, openCamera, stopStream } from './camera';
import { CountRate, INDEX_TIP, pinchRatio, RateCounter, THUMB_TIP } from './pinch';
import { centredZone, cropToZone, DEFAULT_ZONE_SIZE, toFullFrame, Zone, ZONE_SIZES } from './playZone';
import { HandFrame } from './types';

/**
 * Phase 0 webcam spike: camera feed + hand skeleton + live measurements.
 * Done when the tracking rate reads 25+ fps on the booth laptop.
 * Phase 4 replaces this screen with the dart game; the tracker and camera code carry over.
 */

const TARGET_FPS = 25;
// Starting thresholds from the plan (section 1); Phase 2 adds hysteresis and tuning sliders.
const PINCH_CLOSE = 0.25;
const PINCH_OPEN = 0.4;
const CAMERA_KEY = 'cipCameraId';
const ZONE_KEY = 'cipPlayZone';

interface HandReadout {
  handedness: 'Left' | 'Right';
  ratio: number;
}

interface Stats {
  trackFps: number;
  cameraFps: number;
  inferMs: number;
  hands: HandReadout[];
  width: number;
  height: number;
}

function pinchColour(r: number): string {
  if (r < PINCH_CLOSE) return '#ef4444'; // pinched
  if (r < PINCH_OPEN) return '#f59e0b'; // in between
  return '#10b981'; // open
}

function drawHands(canvas: HTMLCanvasElement, hands: HandFrame[], zone: Zone): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  const aspect = w / h;

  // Dim everything outside the play zone and outline it.
  if (zone.w < 1) {
    const zx = zone.x * w;
    const zy = zone.y * h;
    const zw = zone.w * w;
    const zh = zone.h * h;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.fillRect(0, 0, w, zy);
    ctx.fillRect(0, zy + zh, w, h - zy - zh);
    ctx.fillRect(0, zy, zx, zh);
    ctx.fillRect(zx + zw, zy, w - zx - zw, zh);
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.strokeRect(zx, zy, zw, zh);
    ctx.setLineDash([]);
  }

  for (const hand of hands) {
    const p = hand.landmarks;
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    for (const { start, end } of HAND_CONNECTIONS) {
      ctx.moveTo(p[start].x * w, p[start].y * h);
      ctx.lineTo(p[end].x * w, p[end].y * h);
    }
    ctx.stroke();

    for (const pt of p) {
      ctx.beginPath();
      ctx.arc(pt.x * w, pt.y * h, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
    }

    // Thumb tip to index tip, coloured by the pinch ratio.
    const colour = pinchColour(pinchRatio(p, aspect));
    ctx.lineWidth = 5;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.moveTo(p[THUMB_TIP].x * w, p[THUMB_TIP].y * h);
    ctx.lineTo(p[INDEX_TIP].x * w, p[INDEX_TIP].y * h);
    ctx.stroke();
    for (const i of [THUMB_TIP, INDEX_TIP]) {
      ctx.beginPath();
      ctx.arc(p[i].x * w, p[i].y * h, 8, 0, Math.PI * 2);
      ctx.fillStyle = colour;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }
}

interface WebcamSpikeProps {
  dartsEarned: number;
  onContinue: () => void;
}

const WebcamSpike: React.FC<WebcamSpikeProps> = ({ dartsEarned, onContinue }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackerRef = useRef<HandTracker | null>(null);

  const [info, setInfo] = useState<TrackerInfo | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem(CAMERA_KEY) || undefined;
    } catch {
      return undefined;
    }
  });
  const [stats, setStats] = useState<Stats | null>(null);
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');
  const [zoneSize, setZoneSize] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(ZONE_KEY));
      return (ZONE_SIZES as readonly number[]).includes(saved) && saved > 0 ? saved : DEFAULT_ZONE_SIZE;
    } catch {
      return DEFAULT_ZONE_SIZE;
    }
  });
  // Read by the frame loop without restarting the camera when the zone changes.
  const zoneRef = useRef<Zone>(centredZone(zoneSize));
  useEffect(() => {
    zoneRef.current = centredZone(zoneSize);
    try {
      localStorage.setItem(ZONE_KEY, String(zoneSize));
    } catch {
      /* ignore */
    }
  }, [zoneSize]);

  // Switch the camera off while this tab is hidden or minimised, and back on when it returns.
  useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Enter (the OK button) continues.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue]);

  // Load the hand model once (shared across players).
  useEffect(() => {
    let alive = true;
    getHandTracker()
      .then((t) => {
        if (!alive) return;
        trackerRef.current = t;
        setInfo(t.info);
      })
      .catch((err) => {
        if (alive) setModelError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      alive = false;
      trackerRef.current = null;
    };
  }, []);

  // Camera + per-frame tracking loop.
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !visible) return;

    let stream: MediaStream | null = null;
    let stopped = false;
    const cropCanvas = document.createElement('canvas');
    let vfcId: number | undefined;
    let rafId: number | undefined;

    const trackRate = new RateCounter();
    const frameRate = new RateCounter(); // fallback when presented-frame counts are unavailable
    const cameraRate = new CountRate();
    let inferAvg = 0;
    let lastUi = 0;
    let lastVideoTime = -1;

    const process = (now: number, presentedFrames?: number) => {
      // Camera rate: from presented-frame counts when available, so it shows the
      // camera's own speed even when tracking falls behind.
      if (presentedFrames !== undefined) cameraRate.sample(now, presentedFrames);
      else frameRate.tick(now);

      let hands: HandFrame[] = [];
      const tracker = trackerRef.current;
      const zone = zoneRef.current;
      if (tracker && video.readyState >= 2) {
        const t0 = performance.now(); // includes the crop, which is part of the cost
        const source = cropToZone(video, zone, cropCanvas);
        hands = tracker
          .detect(source, now)
          .map((hand) => ({ ...hand, landmarks: hand.landmarks.map((p) => toFullFrame(p, zone)) }));
        const ms = performance.now() - t0;
        inferAvg = inferAvg ? inferAvg * 0.9 + ms * 0.1 : ms;
        trackRate.tick(now);
      }
      drawHands(canvas, hands, zone);

      if (now - lastUi > 250) {
        lastUi = now;
        const aspect = canvas.width / canvas.height;
        setStats({
          trackFps: trackRate.perSecond,
          cameraFps: presentedFrames !== undefined ? cameraRate.perSecond : frameRate.perSecond,
          inferMs: inferAvg,
          hands: hands.map((h) => ({ handedness: h.handedness, ratio: pinchRatio(h.landmarks, aspect) })),
          width: video.videoWidth,
          height: video.videoHeight,
        });
      }
    };

    const onVideoFrame = (now: number, meta: VideoFrameCallbackMetadata) => {
      if (stopped) return;
      process(now, meta.presentedFrames);
      vfcId = video.requestVideoFrameCallback(onVideoFrame);
    };

    const onAnimationFrame = () => {
      if (stopped) return;
      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        process(performance.now());
      }
      rafId = requestAnimationFrame(onAnimationFrame);
    };

    (async () => {
      try {
        setCameraError(null);
        stream = await openCamera(deviceId);
        if (stopped) {
          stopStream(stream);
          return;
        }
        video.srcObject = stream;
        await video.play();
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        listCameras().then(setCameras).catch(() => {});
        if ('requestVideoFrameCallback' in video) vfcId = video.requestVideoFrameCallback(onVideoFrame);
        else rafId = requestAnimationFrame(onAnimationFrame);
      } catch (err) {
        if (stopped) return;
        const name = err instanceof DOMException ? err.name : '';
        if (deviceId && (name === 'OverconstrainedError' || name === 'NotFoundError')) {
          setDeviceId(undefined); // the saved camera is unplugged: use the default one
          return;
        }
        setCameraError(cameraErrorMessage(err));
      }
    })();

    return () => {
      stopped = true;
      if (vfcId !== undefined) video.cancelVideoFrameCallback(vfcId);
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      stopStream(stream);
      video.srcObject = null;
    };
  }, [deviceId, visible]);

  const chooseCamera = (id: string) => {
    setDeviceId(id || undefined);
    try {
      if (id) localStorage.setItem(CAMERA_KEY, id);
      else localStorage.removeItem(CAMERA_KEY);
    } catch {
      /* ignore */
    }
  };

  const fps = stats?.trackFps ?? 0;
  const fpsTone = !info ? 'text-slate-400' : fps >= TARGET_FPS ? 'text-emerald-400' : fps >= 15 ? 'text-amber-400' : 'text-red-400';
  const verdict = !info || !stats ? null : fps >= TARGET_FPS ? 'Fast enough for the game' : 'Below target: note this down';

  const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex items-baseline justify-between gap-4 py-2 border-b border-white/5 last:border-0">
      <span className="text-xs font-bold uppercase tracking-[0.15em] text-slate-500">{label}</span>
      <span className="min-w-0 text-sm font-bold text-slate-200 text-right">{value}</span>
    </div>
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-white flex flex-col">
      <header className="flex items-center gap-3 px-8 pt-6 pb-4">
        <div className="h-[2px] w-8 bg-red-600 rounded-full" />
        <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-xs">Part 2 · Throw · Phase 0 webcam check</p>
      </header>

      <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-6 px-8 pb-6">
        {/* Camera + skeleton, both mirrored so it moves like a mirror */}
        <div className="relative flex-1 min-h-0 min-w-0 flex items-center justify-center">
          <div
            className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-white/10 bg-black shadow-2xl"
            style={{ width: 'min(100%, calc((100vh - 130px) * 4 / 3))' }}
          >
            <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover -scale-x-100" />
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover -scale-x-100 pointer-events-none" />

            {!info && !modelError && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50">
                <Loader2 className="w-10 h-10 animate-spin text-red-500" />
                <p className="font-bold text-slate-300">Loading the hand model…</p>
              </div>
            )}
            {(modelError || cameraError) && (
              <div className="absolute inset-0 flex items-center justify-center p-8 bg-black/70">
                <div className="max-w-md text-center flex flex-col items-center gap-3">
                  <AlertTriangle className="w-10 h-10 text-amber-400" />
                  <p className="text-lg font-black">{cameraError ? 'Camera problem' : 'Hand model did not load'}</p>
                  <p className="text-slate-300 font-semibold">
                    {cameraError ??
                      'Run "npm run fetch-media" once on a computer with internet to save the model on this laptop, then reload.'}
                  </p>
                  {modelError && <p className="text-xs text-slate-500 break-all">{modelError}</p>}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Measurements */}
        <aside className="w-full lg:w-[340px] flex-shrink-0 flex flex-col gap-4 lg:overflow-y-auto scrollbar-hide">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Tracking rate</p>
            <p className={`text-6xl font-black tracking-tighter tabular-nums ${fpsTone}`}>
              {info && stats ? fps.toFixed(0) : '–'}
              <span className="text-2xl text-slate-500"> fps</span>
            </p>
            <p className="text-sm font-bold text-slate-400 mt-1">
              Target {TARGET_FPS}+{verdict && <span className={fpsTone}> · {verdict}</span>}
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 px-6 py-3">
            <Row label="Camera" value={stats ? `${stats.cameraFps.toFixed(0)} fps · ${stats.width}×${stats.height}` : '–'} />
            <Row label="Tracking time" value={info && stats ? `${stats.inferMs.toFixed(1)} ms per frame` : '–'} />
            <Row
              label="Engine"
              value={
                info ? (
                  <span className="flex flex-col items-end min-w-0">
                    <span>{info.delegate === 'GPU' ? 'Graphics card (GPU)' : 'Processor (CPU)'}</span>
                    <span className="text-xs text-slate-500">
                      {info.reason}
                      {Object.keys(info.trial).length > 1 &&
                        `: ${Object.entries(info.trial).map(([d, ms]) => `${d} ${ms} ms`).join(', ')}`}
                    </span>
                    {info.renderer && (
                      <span className="block text-[11px] text-slate-600 max-w-[190px] truncate" title={info.renderer}>
                        {info.renderer}
                      </span>
                    )}
                  </span>
                ) : (
                  '–'
                )
              }
            />
            <Row label="Model" value={info ? `${info.modelSource === 'local' ? 'On this laptop' : 'Online (needs Wi-Fi)'} · ${(info.loadMs / 1000).toFixed(1)} s load` : '–'} />
            <Row label="Hands tracked" value={`up to ${maxHands()}`} />
            <Row
              label="Hands"
              value={
                stats && stats.hands.length ? (
                  <span className="flex flex-col items-end gap-0.5">
                    {stats.hands.map((h, i) => (
                      <span key={i}>
                        {h.handedness} · pinch {h.ratio.toFixed(2)}{' '}
                        <span style={{ color: pinchColour(h.ratio) }}>
                          {h.ratio < PINCH_CLOSE ? 'pinched' : h.ratio < PINCH_OPEN ? 'closing' : 'open'}
                        </span>
                      </span>
                    ))}
                  </span>
                ) : (
                  'none in view'
                )
              }
            />
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 px-6 py-4 flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Play zone</span>
              <span className="text-xs font-semibold text-slate-400 text-right">
                {zoneSize === 1
                  ? 'whole picture tracked'
                  : `centre ${Math.round(zoneSize * 100)}%` +
                    (stats ? ` · ${Math.round(stats.width * zoneSize)}×${Math.round(stats.height * zoneSize)}` : '')}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {ZONE_SIZES.map((s) => (
                <button
                  key={s}
                  onClick={() => setZoneSize(s)}
                  className={`py-2 rounded-xl text-sm font-black transition-colors ${
                    s === zoneSize ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {s === 1 ? 'Off' : `${Math.round(s * 100)}%`}
                </button>
              ))}
            </div>
          </div>

          {cameras.length > 1 && (
            <label className="rounded-3xl border border-white/10 bg-white/5 px-6 py-4 flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Camera</span>
              <select
                value={deviceId ?? ''}
                onChange={(e) => chooseCamera(e.target.value)}
                className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-sm font-semibold text-slate-200"
              >
                <option value="">Default camera</option>
                {cameras.map((c, i) => (
                  <option key={c.deviceId || i} value={c.deviceId}>
                    {c.label || `Camera ${i + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}

          <p className="text-sm text-slate-400 font-semibold px-1">
            Pinch line: <span className="text-emerald-400">green</span> open,{' '}
            <span className="text-amber-400">amber</span> closing, <span className="text-red-400">red</span> pinched.
            Darts earned this session: {dartsEarned}. The dart game replaces this screen in Phase 4.
          </p>

          <button
            onClick={onContinue}
            className="mt-auto flex items-center justify-center gap-3 px-6 py-4 bg-red-600 hover:bg-red-500 rounded-2xl text-lg font-black uppercase italic tracking-tighter shadow-xl shadow-red-600/30 transition-all active:scale-95"
          >
            Continue <ArrowRight className="w-5 h-5" />
            <span className="opacity-50 text-xs font-bold not-italic">[ENTER]</span>
          </button>
        </aside>
      </main>
    </div>
  );
};

export default WebcamSpike;
