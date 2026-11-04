import * as THREE from 'three';
import type { Pt } from './throwModel';
import { AREA_H } from './throwModel';

/**
 * 3D darts drawn over the 2D board (Phase 3 preview of the plan's Phase 4 Three.js scene).
 *
 * A perspective camera looks straight at the board plane (z = 0) with a 30° view, placed so
 * the board's 533 × 400 mm aim area fills the canvas exactly; the SVG board behind lines up
 * with it. Darts are small 3D models (steel point, gripped barrel, shaft, four-wing flight).
 * A throw flies nose-first along a gravity arc from below the screen (the player's hand),
 * without spinning, sticks into the board at the angle it arrived, wobbles briefly and casts
 * a soft shadow. Units are mm; three.js y points up, so board y (down) is negated.
 */

const FOV = 30;
const CAMERA_Z = AREA_H / 2 / Math.tan(((FOV / 2) * Math.PI) / 180); // ≈ 746 mm
const ENTRY_DEG = 12; // darts arrive dipping ~12° (a real dart sits at roughly 10-20°)
const START_Z = 430; // where the dart appears: ~0.3 m in front of the camera
const MAX_STUCK = 12;
const WOBBLE_MS = 380;
const EMBED = 6; // mm of the point inside the board

interface Flight {
  dart: THREE.Group;
  shadow: THREE.Mesh;
  p0: THREE.Vector3;
  v0: THREE.Vector3;
  /** Gravity for this flight (mm/s²), chosen so it arrives at ENTRY_DEG. */
  g: number;
  /** Each dart's own roll, so the flights don't all sit the same way. */
  roll: number;
  t0: number;
  dur: number;
  landed: boolean;
  landT: number;
  /** Orientation at impact. */
  q: THREE.Quaternion;
  wobbleAxis: THREE.Vector3;
}

const TAIL = new THREE.Vector3(0, 0, 1); // the model's tail points along +z; the point is at the origin

function flightShape(): THREE.Shape {
  // A standard flight: narrow at the shaft, flaring to a wide trailing edge (mm, y along the dart).
  const s = new THREE.Shape();
  s.moveTo(-1.6, 0);
  s.lineTo(-17, 22);
  s.lineTo(-16, 38);
  s.lineTo(16, 38);
  s.lineTo(17, 22);
  s.lineTo(1.6, 0);
  s.closePath();
  return s;
}

function makeDartModel(): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.55, roughness: 0.28 });
  const tungsten = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.6, roughness: 0.32 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.4, roughness: 0.5 });
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.1, roughness: 0.4 });
  const flightMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x7c2d12, emissiveIntensity: 0.25 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });

  // Point: z 0-26
  const point = new THREE.Mesh(new THREE.ConeGeometry(1.25, 26, 14), steel);
  point.rotation.x = -Math.PI / 2; // the cone's apex (+y) turned to -z: the point ends at the origin
  point.position.z = 13;
  g.add(point);

  // Barrel: a torpedo lathe, z 26-72, with knurled grip rings.
  const prof: THREE.Vector2[] = [];
  const pts: [number, number][] = [
    [0.1, 26],
    [2.3, 27],
    [3.4, 33],
    [3.7, 44],
    [3.6, 60],
    [2.9, 70],
    [1.7, 72],
  ];
  for (const [r, z] of pts) prof.push(new THREE.Vector2(r, z));
  const barrel = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), tungsten);
  barrel.rotation.x = Math.PI / 2; // lathe axis y → z
  g.add(barrel);
  for (let z = 38; z <= 58; z += 4) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.68, 0.42, 6, 24), grip);
    ring.position.z = z;
    g.add(ring);
  }

  // Shaft: z 72-112
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 40, 12), shaftMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 92;
  g.add(shaft);

  // Flight: two crossed wings (four fins), z 104-142
  const shapeGeo = new THREE.ShapeGeometry(flightShape());
  const edges = new THREE.EdgesGeometry(shapeGeo);
  for (let i = 0; i < 2; i++) {
    const holder = new THREE.Group();
    const wing = new THREE.Mesh(shapeGeo, flightMat);
    wing.rotation.x = Math.PI / 2; // shape y → dart z
    const edge = new THREE.LineSegments(edges, edgeMat);
    edge.rotation.x = Math.PI / 2;
    holder.add(wing, edge);
    holder.position.z = 104;
    holder.rotation.z = Math.PI / 4 + (i * Math.PI) / 2;
    g.add(holder);
  }
  return g;
}

function shadowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Darts3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 4 / 3, 10, 5000);
  private template = makeDartModel();
  private shadowMat: THREE.MeshBasicMaterial;
  private flights: Flight[] = [];
  /**
   * Draw only when something changed. The darts scene shares the graphics card with the
   * hand tracker, and redrawing an unchanged scene 60 times a second slows the tracker down.
   */
  private dirty = true;
  private wasMoving = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setClearColor(0x000000, 0);
    this.camera.position.set(0, 0, CAMERA_Z);
    this.camera.lookAt(0, 0, 0);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-400, 600, 900);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xfff1e0, 0.8);
    rim.position.set(500, -200, 300);
    this.scene.add(rim);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false });
  }

  private resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.renderer.getPixelRatio() !== dpr) {
      this.renderer.setPixelRatio(dpr);
      this.dirty = true;
    }
    const size = this.renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) {
      this.renderer.setSize(w, h, false);
      this.dirty = true;
    }
  }

  /**
   * Throw a dart from where the hand let go (board mm, used for the start's left-right) to a
   * landing point (board mm). `durMs` is the flight time.
   */
  throwDart(from: Pt, to: Pt, now: number, durMs: number): void {
    const dart = this.template.clone();
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.shadowMat.clone());
    shadow.position.z = 0.5;
    this.scene.add(shadow, dart);
    // Start a little below and to the side of the target, near the camera (the player's hand at
    // eye level), then arc into the board arriving at about ENTRY_DEG, nose first.
    const p1 = new THREE.Vector3(to.x, -to.y, -EMBED);
    const p0 = new THREE.Vector3(Math.max(-220, Math.min(220, to.x * 0.7 + from.x * 0.2 + 40)), p1.y - 70, START_Z);
    const T = durMs / 1000;
    const v0 = p1.clone().sub(p0).divideScalar(T);
    const entry = Math.tan((ENTRY_DEG * Math.PI) / 180) * Math.abs(v0.z);
    const g = (2 * (p1.y - p0.y + entry * T)) / (T * T);
    v0.y += 0.5 * g * T;
    const f: Flight = { dart, shadow, p0, v0, g, roll: Math.random() * Math.PI, t0: now, dur: durMs, landed: false, landT: 0, q: new THREE.Quaternion(), wobbleAxis: new THREE.Vector3(1, 0, 0) };
    this.place(f, 0);
    this.flights.push(f);
    // Keep the board tidy: the oldest stuck darts go.
    const stuck = this.flights.filter((x) => x.landed);
    if (stuck.length >= MAX_STUCK) this.remove(stuck[0]);
    this.dirty = true;
  }

  private place(f: Flight, tSec: number): THREE.Vector3 {
    const pos = f.p0.clone().addScaledVector(f.v0, tSec);
    pos.y -= 0.5 * f.g * tSec * tSec;
    const vel = f.v0.clone();
    vel.y -= f.g * tSec;
    f.dart.position.copy(pos);
    // Nose first: the tail points back along the velocity. A slow, slight roll only.
    f.dart.quaternion.setFromUnitVectors(TAIL, vel.clone().normalize().negate());
    f.dart.rotateZ(f.roll + tSec * 1.2);
    return vel;
  }

  private remove(f: Flight): void {
    this.scene.remove(f.dart, f.shadow);
    (f.shadow.material as THREE.Material).dispose();
    f.shadow.geometry.dispose();
    this.flights = this.flights.filter((x) => x !== f);
    this.dirty = true;
  }

  clear(): void {
    for (const f of [...this.flights]) this.remove(f);
  }

  render(now: number): void {
    this.resize();
    // A dart is in the air or still wobbling: keep drawing. Once everything is still, draw one
    // more frame (the final resting pose), then nothing until the next throw or a resize.
    const moving = this.flights.some((f) => !f.landed || now - f.landT < WOBBLE_MS);
    const settle = this.wasMoving && !moving;
    this.wasMoving = moving;
    if (!moving && !settle && !this.dirty) return;
    this.dirty = false;
    for (const f of this.flights) {
      const u = (now - f.t0) / f.dur;
      if (!f.landed) {
        if (u >= 1) {
          const vel = this.place(f, f.dur / 1000);
          f.landed = true;
          f.landT = now;
          f.q.copy(f.dart.quaternion);
          // Wobble about an axis across the direction it came in.
          f.wobbleAxis = new THREE.Vector3(0, 0, 1).cross(vel).normalize();
          if (f.wobbleAxis.lengthSq() < 1e-6) f.wobbleAxis.set(1, 0, 0);
        } else {
          this.place(f, Math.max(0, u) * (f.dur / 1000));
        }
      }
      if (f.landed) {
        const s = (now - f.landT) / 1000;
        const ang = s * 1000 < WOBBLE_MS ? (5 * Math.PI) / 180 * Math.exp(-s / 0.09) * Math.sin(2 * Math.PI * s / 0.07) : 0;
        f.dart.quaternion.copy(f.q);
        if (ang) f.dart.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(f.wobbleAxis, ang));
      }
      // Soft shadow on the board: offset away from the light, sharper and darker as the dart nears the board.
      const tip = f.dart.position;
      const tail = new THREE.Vector3(0, 0, 120).applyQuaternion(f.dart.quaternion).add(tip);
      const mid = tip.clone().lerp(tail, 0.5);
      const h = Math.max(0, mid.z);
      const near = Math.max(0, 1 - h / 500);
      f.shadow.position.set(mid.x + 0.25 * h + 3, mid.y - 0.35 * h - 4, 0.5);
      const sc = 16 + h * 0.12;
      f.shadow.scale.set(sc * 1.5, sc, 1);
      (f.shadow.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.4 * near;
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.clear();
    this.renderer.dispose();
  }
}

/** True if this browser can draw WebGL (the 3D darts); otherwise the screen falls back to flat markers. */
export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
