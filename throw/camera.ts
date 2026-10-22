/** Webcam helpers. 640x480 keeps tracking fast; 60 fps is asked for and taken if the camera offers it. */
export async function openCamera(deviceId?: string): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      deviceId: deviceId ? { exact: deviceId } : undefined,
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 60 },
    },
  });
}

export async function listCameras(): Promise<MediaDeviceInfo[]> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((d) => d.kind === 'videoinput');
}

export function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((t) => t.stop());
}

/** A plain-language message for the common camera errors. */
export function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError') return 'Camera access was blocked. Click the camera icon in Chrome\'s address bar, allow it, then reload.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera found. Plug in the webcam, then reload.';
  if (name === 'NotReadableError') return 'The camera is in use by another app (Teams, Zoom, Camera). Close it, then reload.';
  return `The camera could not start (${err instanceof Error ? err.message : String(err)}).`;
}
