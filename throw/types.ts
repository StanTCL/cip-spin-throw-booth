/** One tracked hand in one camera frame (the HandFrame contract in the plan). */
export interface Point3 {
  x: number; // 0-1 across the camera image (not mirrored)
  y: number; // 0-1 down the camera image
  z: number; // relative depth, roughly the same scale as x
}

export interface HandFrame {
  t: number; // ms, performance.now()
  landmarks: Point3[]; // 21 points
  /** The player's real hand (MediaPipe's label is swapped for an unmirrored webcam; corrected here). */
  handedness: 'Left' | 'Right';
  score: number; // handedness confidence 0-1
}
