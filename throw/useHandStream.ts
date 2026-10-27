import { useEffect, useRef, useState } from 'react';
import { getHandTracker, HandTracker, TrackerInfo } from './handTracker';
import { cameraErrorMessage, listCameras, openCamera, stopStream } from './camera';
import { CountRate, RateCounter } from './pinch';
import { centredZone, cropToZone, toFullFrame, Zone } from './playZone';
import { replayTimeline } from './recording';
import type { Replay } from './lab';
import { HandFrame } from './types';

/**
 * Hands, frame by frame, from the webcam or from a saved hand-data file.
 * Both go through the same callback, so a replay exercises exactly the code a
 * live player does. The camera is on only while this hook is mounted, the tab is
 * visible and no replay is running.
 */

export interface StreamFrame {
  t: number;
  hands: HandFrame[];
  zone: Zone;
  aspect: number;
  source: 'camera' | 'replay';
}

export interface StreamStats {
  trackFps: number;
  cameraFps: number;
  inferMs: number;
  width: number;
  height: number;
}

export interface ReplayProgress {
  done: number; // 0-1
  finished: boolean;
}

const CAMERA_KEY = 'cipCameraId';

interface Options {
  zoneSize: number;
  replay: Replay | null;
  onFrame: (f: StreamFrame) => void;
}

export function useHandStream({ zoneSize, replay, onFrame }: Options) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackerRef = useRef<HandTracker | null>(null);
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;
  // Read by the frame loop without restarting the camera when the zone changes.
  const zoneRef = useRef<Zone>(centredZone(zoneSize));
  zoneRef.current = centredZone(zoneSize);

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
  const [cameraLabel, setCameraLabel] = useState<string | undefined>();
  const [stats, setStats] = useState<StreamStats | null>(null);
  const [progress, setProgress] = useState<ReplayProgress | null>(null);
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');

  // Switch the camera off while this tab is hidden or minimised, and back on when it returns.
  useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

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

  // Live camera.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !visible || replay) return;
    setProgress(null);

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
      if (presentedFrames !== undefined) cameraRate.sample(now, presentedFrames);
      else frameRate.tick(now);

      const tracker = trackerRef.current;
      const zone = zoneRef.current;
      const aspect = (video.videoWidth || 4) / (video.videoHeight || 3);
      if (!tracker || video.readyState < 2) return;
      const t0 = performance.now(); // includes the crop, which is part of the cost
      const source = cropToZone(video, zone, cropCanvas);
      const hands = tracker
        .detect(source, now)
        .map((hand) => ({ ...hand, landmarks: hand.landmarks.map((p) => toFullFrame(p, zone)) }));
      const ms = performance.now() - t0;
      inferAvg = inferAvg ? inferAvg * 0.9 + ms * 0.1 : ms;
      trackRate.tick(now);
      onFrameRef.current({ t: now, hands, zone, aspect, source: 'camera' });

      if (now - lastUi > 250) {
        lastUi = now;
        setStats({
          trackFps: trackRate.perSecond,
          cameraFps: presentedFrames !== undefined ? cameraRate.perSecond : frameRate.perSecond,
          inferMs: inferAvg,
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
        setCameraLabel(stream.getVideoTracks()[0]?.label);
        video.srcObject = stream;
        await video.play();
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
  }, [deviceId, visible, replay]);

  // Replay of a saved file, at the speed it was recorded.
  useEffect(() => {
    if (!replay) return;
    const frames = replayTimeline(replay.file);
    if (!frames.length) return;
    const total = frames[frames.length - 1].t;
    let i = 0;
    let start = -1;
    let rafId = 0;
    let lastUi = 0;
    const rate = new RateCounter();
    setCameraError(null);
    setProgress({ done: 0, finished: false });

    const tick = (now: number) => {
      if (start < 0) start = now - frames[0].t;
      const elapsed = now - start;
      while (i < frames.length && frames[i].t <= elapsed) {
        const f = frames[i++];
        rate.tick(f.t);
        onFrameRef.current({ t: f.t, hands: f.hands, zone: f.zone, aspect: f.aspect, source: 'replay' });
      }
      if (now - lastUi > 250 || i >= frames.length) {
        lastUi = now;
        setProgress({ done: total ? Math.min(1, elapsed / total) : 1, finished: i >= frames.length });
        setStats({
          trackFps: rate.perSecond,
          cameraFps: rate.perSecond,
          inferMs: 0,
          width: replay.file.camera.width,
          height: replay.file.camera.height,
        });
      }
      if (i < frames.length) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [replay]);

  const chooseCamera = (id: string) => {
    setDeviceId(id || undefined);
    try {
      if (id) localStorage.setItem(CAMERA_KEY, id);
      else localStorage.removeItem(CAMERA_KEY);
    } catch {
      /* ignore */
    }
  };

  return { videoRef, info, modelError, cameraError, cameras, deviceId, cameraLabel, chooseCamera, stats, progress };
}
