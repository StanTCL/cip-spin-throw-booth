import { Point3 } from './types';

/**
 * Play zone: the part of the camera picture the tracker looks at.
 *
 * MediaPipe shrinks whatever it is given to a small square before looking for a
 * palm. Giving it only the centre of the picture makes the player's hand bigger in
 * that square, so it is found faster and lost less often (and people at the edges
 * are ignored). The zone is centred and keeps the camera's shape.
 */
export interface Zone {
  x: number; // left edge, 0-1 of the full picture
  y: number; // top edge, 0-1
  w: number; // width, 0-1
  h: number; // height, 0-1
}

/** Choices offered in the webcam check: share of the picture's width and height. */
export const ZONE_SIZES = [1, 0.8, 0.65, 0.5] as const;

/**
 * Default, chosen after testing on the booth laptop (22 Oct): no speed difference on
 * the GPU, but the centre half shuts out people moving around the edges of the picture.
 */
export const DEFAULT_ZONE_SIZE = 0.5;

export function centredZone(size: number): Zone {
  const s = Math.min(1, Math.max(0.2, size));
  return { x: (1 - s) / 2, y: (1 - s) / 2, w: s, h: s };
}

/** Map a landmark found inside the zone back to full-picture coordinates. */
export function toFullFrame(p: Point3, zone: Zone): Point3 {
  return { x: zone.x + p.x * zone.w, y: zone.y + p.y * zone.h, z: p.z * zone.w };
}

/**
 * Copy the zone out of the video into `out` at the camera's own pixel size (no
 * scaling), ready for the tracker. Returns the canvas, or the video itself when the
 * zone is the whole picture.
 */
export function cropToZone(
  video: HTMLVideoElement,
  zone: Zone,
  out: HTMLCanvasElement,
): HTMLVideoElement | HTMLCanvasElement {
  if (zone.w >= 1 && zone.h >= 1) return video;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const sx = Math.round(zone.x * vw);
  const sy = Math.round(zone.y * vh);
  const sw = Math.round(zone.w * vw);
  const sh = Math.round(zone.h * vh);
  if (out.width !== sw || out.height !== sh) {
    out.width = sw;
    out.height = sh;
  }
  out.getContext('2d')?.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);
  return out;
}
