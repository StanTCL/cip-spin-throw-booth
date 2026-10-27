import { HandFrame, Point3 } from './types';

/**
 * A simple, hand-shaped set of 21 landmarks, for tests and demo recordings.
 * Hand upright, palm to the camera. `open` = 0 (tips touching) … 1 (wide open);
 * the pinch ratio comes out as about 0.8 × open. Coordinates are 0-1 of the picture.
 * `tilt` 0 … 1 tips the fingers towards the camera (as in a dart flick): everything
 * above the wrist is foreshortened, so the hand looks shorter on camera.
 */
export function syntheticHand(cx: number, cy: number, size: number, open: number, aspect = 4 / 3, tilt = 0): Point3[] {
  const sx = size / aspect; // horizontal offsets, scaled so the hand looks right on a 4:3 picture
  const P = (x: number, y: number): Point3 => ({ x: cx + x * sx, y: cy + y * size, z: 0 });
  const lerp = (a: Point3, b: Point3, k: number): Point3 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: 0 });

  const pinchAt = P(-0.45, -0.55);
  const gap = Math.max(0, open) * 0.8 * size;
  const thumbTip = { x: pinchAt.x, y: pinchAt.y + gap / 2, z: 0 };
  const indexTip = { x: pinchAt.x, y: pinchAt.y - gap / 2, z: 0 };

  const wrist = P(0, 1);
  const thumbBase = P(-0.35, 0.75);
  const indexKnuckle = P(-0.25, 0.05);
  const middleKnuckle = P(0, 0);
  const ringKnuckle = P(0.22, 0.03);
  const pinkyKnuckle = P(0.42, 0.12);

  const lm: Point3[] = new Array(21);
  lm[0] = wrist;
  lm[1] = thumbBase;
  lm[2] = lerp(thumbBase, thumbTip, 0.4);
  lm[3] = lerp(thumbBase, thumbTip, 0.72);
  lm[4] = thumbTip;
  lm[5] = indexKnuckle;
  lm[6] = lerp(indexKnuckle, indexTip, 0.4);
  lm[7] = lerp(indexKnuckle, indexTip, 0.72);
  lm[8] = indexTip;
  const finger = (base: Point3, len: number, i: number) => {
    lm[i] = base;
    lm[i + 1] = { x: base.x, y: base.y - len * 0.45 * size, z: 0 };
    lm[i + 2] = { x: base.x, y: base.y - len * 0.75 * size, z: 0 };
    lm[i + 3] = { x: base.x, y: base.y - len * size, z: 0 };
  };
  finger(middleKnuckle, 0.85, 9);
  finger(ringKnuckle, 0.78, 13);
  finger(pinkyKnuckle, 0.6, 17);
  if (tilt) for (let i = 1; i < 21; i++) lm[i] = { ...lm[i], y: wrist.y + (lm[i].y - wrist.y) * (1 - tilt) };
  return lm;
}

/**
 * A scripted session: the hand moves around and pinches/releases `releases` times.
 * Returns frames at ~30 fps with small jitter, plus the times each pinch should
 * close and open. Used by tests and to make a demo recording.
 */
export function syntheticSession(releases: number, seed = 1, fps = 30) {
  let s = seed;
  const rand = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const frames: { t: number; hands: HandFrame[] }[] = [];
  const dt = 1000 / fps;
  let t = 1000;
  // 0.5 s with no hand, then the hand appears.
  for (let i = 0; i < 15; i++, t += dt) frames.push({ t, hands: [] });
  for (let r = 0; r < releases; r++) {
    const cx = 0.4 + rand() * 0.2;
    const cy = 0.45 + rand() * 0.1;
    // open 0.6 s, close and aim 1.2 s (drifting), open 0.6 s
    const phases: [number, number][] = [
      [18, 1],
      [36, 0.05],
      [18, 1],
    ];
    let drift = 0;
    for (const [n, open] of phases) {
      for (let i = 0; i < n; i++, t += dt) {
        if (open < 0.5) drift += 0.002;
        const jitter = () => (rand() - 0.5) * 0.004;
        const lm = syntheticHand(cx + drift + jitter(), cy + jitter(), 0.18, open);
        frames.push({ t, hands: [{ t, landmarks: lm, handedness: 'Right', score: 0.98 }] });
      }
    }
  }
  for (let i = 0; i < 15; i++, t += dt) frames.push({ t, hands: [] });
  return frames;
}
