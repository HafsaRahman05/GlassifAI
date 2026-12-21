import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { FACE_MESH_TRIANGLES } from "./faceMeshTriangles";
import { normalizeGlassesModel } from "./normalizeGlassesModel";

/**
 * Real 3D glasses overlay (Snapchat-style).
 *
 * How it stays accurate:
 *  - POSITION and SIZE come from the 2D face landmarks (the pupils). These are
 *    very precise on screen, so the glasses always land on the eyes and match
 *    the real face width, whatever the camera lens or distance.
 *  - ROTATION (turn / nod / tilt) comes from MediaPipe's head-pose matrix.
 *  - A hidden "head" shape hides the arms behind the face, like a real pair.
 *
 * The scene uses an orthographic camera in screen pixels, so there is no
 * guessing about camera field of view.
 */

// Real glasses are about 14 cm wide; every model is scaled to this.
const FRAME_WIDTH_CM = 14;
// Average distance between the two pupils.
// Outer corner of one eye to the outer corner of the other (average adult).
const OUTER_EYE_DISTANCE_CM = 8.8;
// How long (ms) glasses stay in place if tracking drops for a moment.
const GRACE_MS = 250;
// Lens glass is made almost clear so your eyes stay visible.
const LENS_MAX_OPACITY = 0.12;

/**
 * Fine-tuning (all in cm, in face space).
 *  LENS_Y:  + moves glasses UP, - moves them DOWN
 *  FRONT_Z: how far in front of the eyes the frame sits (+ = further out)
 *  SIZE:    1.0 = normal. 1.1 makes the glasses 10% bigger.
 */
export const TUNING = { LENS_Y: 0.3, FRONT_Z: 1.2, SIZE: 1.0 };
/**
 * The invisible face mask is pushed this far BACK (cm) so it never cuts the
 * glasses that sit on the nose. Raise it if the glasses look cut at the nose
 * bridge; lower it if the arms show through the face.
 */
const MASK_PUSH_BACK_CM = 0.9;
// Far-arm hiding. Head must be turned at least this much (0.12 is about 7 degrees).
const FAR_ARM_MIN_TURN = 0.12;
const FAR_ARM_SIDE_CM = 3.5; // only the outer part of the far side is cut
const FAR_ARM_BEHIND_CM = 1.4; // cut starts this far behind the frame front
/** Hides the arms behind the head. Set to false if it ever hides the lenses. */
export const OCCLUDER_ENABLED = true;

/** Use this as `tryon_model_url` to get a simple built-in frame (no .glb file needed). */
export const BUILTIN_DEMO = "builtin:demo";

/** A simple round-lens frame made from basic shapes, ~14 cm wide, front facing +Z. */
function buildDemoFrame(): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.7, roughness: 0.35 });
  const lens = new THREE.MeshStandardMaterial({
    color: 0x9fc4d8, transparent: true, opacity: 0.18, roughness: 0.05,
  });
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 12, 48), metal);
    ring.position.set(side * 3.4, 0, 0);
    g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), lens);
    disc.position.set(side * 3.4, 0, 0);
    g.add(disc);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 10), metal);
    arm.position.set(side * 6.1, 0.4, -5);
    g.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.18), metal);
  bridge.position.set(0, 0.5, 0);
  g.add(bridge);
  return g;
}

/** Face landmarks the 3D glasses need (normalised 0..1 image coordinates). */
export type Landmark = { x: number; y: number; z?: number };

/**
 * Time-based smoother: very steady when the head is still, but follows
 * instantly when the head moves fast (no lag, no jitter).
 *  tauRest  = how slow it settles when still (seconds)
 *  speedRef = movement speed (in `unit`s per second) at which smoothing halves
 */
class TimeSmoother {
  private value: number | null = null;
  constructor(private tauRest: number, private speedRef: number) {}
  reset() {
    this.value = null;
  }
  update(target: number, dt: number, unit: number): number {
    if (this.value === null) {
      this.value = target;
      return target;
    }
    const speed = Math.abs(target - this.value) / dt / (unit || 1);
    const tau = this.tauRest / (1 + speed / this.speedRef);
    const alpha = 1 - Math.exp(-dt / tau);
    this.value += (target - this.value) * alpha;
    return this.value;
  }
}

export class Glasses3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 5000);
  private anchor = new THREE.Group(); // sits on the pupils, follows head rotation
  private holder = new THREE.Group(); // lens-centre / front offset lives here
  private model: THREE.Object3D | null = null;
  private faceMask: THREE.Mesh;
  // Two planes whose overlap removes the FAR arm (the one behind the head).
  private farArmPlanes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e9), new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e9)];
  private maskPositions: Float32Array;
  private quat = new THREE.Quaternion();
  private hasPose = false;
  private lastSeen = 0;
  private lastTime = 0;
  private sx = new TimeSmoother(0.09, 5);
  private sy = new TimeSmoother(0.09, 5);
  private sz = new TimeSmoother(0.09, 5);
  private ss = new TimeSmoother(0.25, 0.6);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.localClippingEnabled = true;
    this.camera.position.set(0, 0, 2500);
    this.anchor.add(this.holder);
    this.holder.position.set(0, TUNING.LENS_Y, TUNING.FRONT_Z);
    this.scene.add(this.anchor);

    if (OCCLUDER_ENABLED) {
      // Invisible head: writes depth only, so the arms behind it disappear.
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(1, 32, 24),
        new THREE.MeshBasicMaterial({ colorWrite: false })
      );
      head.scale.set(7.4, 9.5, 8.5);
      head.position.set(0, -1.0, -10.0);
      head.renderOrder = -1;
      this.anchor.add(head);
    }

    // Invisible face surface built from the live landmarks (depth only).
    this.maskPositions = new Float32Array(468 * 3);
    const maskGeo = new THREE.BufferGeometry();
    maskGeo.setAttribute("position", new THREE.BufferAttribute(this.maskPositions, 3));
    maskGeo.setIndex(new THREE.BufferAttribute(FACE_MESH_TRIANGLES, 1));
    this.faceMask = new THREE.Mesh(
      maskGeo,
      new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })
    );
    this.faceMask.renderOrder = -2;
    this.faceMask.frustumCulled = false;
    this.faceMask.visible = false;
    this.scene.add(this.faceMask);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(20, 40, 60);
    this.scene.add(key);
  }

  /** Loads a .glb and normalises its size and front-facing orientation. */
  async loadModel(url: string): Promise<void> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const root =
      url === BUILTIN_DEMO ? buildDemoFrame() : (await loader.loadAsync(url)).scene;
    this.clearModel();
    normalizeGlassesModel(root, FRAME_WIDTH_CM);
    makeLensesClear(root);
    applyArmClipping(root, this.farArmPlanes);
    this.holder.add(root);
    this.model = root;
  }

  private clearModel() {
    if (!this.model) return;
    this.holder.remove(this.model);
    this.model.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.model = null;
  }

  /** Removes the current model so a product without a 3D model shows nothing in 3D. */
  unload(): void {
    this.clearModel();
    this.resetTracking();
    this.anchor.visible = false;
    this.faceMask.visible = false;
  }

  hasModel(): boolean {
    return this.model !== null;
  }

  private resetTracking() {
    this.hasPose = false;
    this.sx.reset();
    this.sy.reset();
    this.sz.reset();
    this.ss.reset();
    this.lastTime = 0;
  }

  /**
   * Draws one frame.
   * @param matrix    MediaPipe head-pose matrix (column-major 4x4), or null
   * @param landmarks the 478 face landmarks of the tracked face, or null
   */
  render(
    matrix: ArrayLike<number> | null,
    landmarks: Landmark[] | null,
    width: number,
    height: number
  ): void {
    const canvas = this.renderer.domElement;
    if (canvas.width !== width || canvas.height !== height) {
      this.renderer.setSize(width, height, false);
      this.camera.left = -width / 2;
      this.camera.right = width / 2;
      this.camera.top = height / 2;
      this.camera.bottom = -height / 2;
      this.camera.updateProjectionMatrix();
    }

    const now = performance.now();
    if (!this.model || !matrix || !landmarks || landmarks.length < 400) {
      // Face lost for a split second (fast head turn): keep the last pose for
      // a moment instead of flickering, then hide.
      if (!(this.model && this.hasPose && now - this.lastSeen < GRACE_MS)) {
        this.anchor.visible = false;
        this.faceMask.visible = false;
        this.resetTracking();
      }
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.lastSeen = now;

    const dt = Math.min(0.1, Math.max(1 / 120, this.lastTime ? (now - this.lastTime) / 1000 : 1 / 30));
    this.lastTime = now;

    // --- Rotation from the head-pose matrix, smoothed by speed ------------
    const m = new THREE.Matrix4().fromArray(Array.from(matrix));
    const q = new THREE.Quaternion();
    m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    if (!this.hasPose) {
      this.quat.copy(q);
      this.hasPose = true;
    } else {
      const angularSpeed = (2 * Math.acos(Math.min(1, Math.abs(this.quat.dot(q))))) / dt; // rad/s
      const tau = 0.07 / (1 + angularSpeed / 2.5);
      this.quat.slerp(q, 1 - Math.exp(-dt / tau));
    }

    // --- Position and size from the EYE CORNERS ---------------------------
    // Eye corners stay fixed to the head. (Pupils move when you look around,
    // which used to make the glasses wobble with your eyes.)
    const corners = [33, 133, 362, 263].map((i) => landmarks[i]);
    const cx = (corners[0].x + corners[1].x + corners[2].x + corners[3].x) / 4 * width;
    const cy = (corners[0].y + corners[1].y + corners[2].y + corners[3].y) / 4 * height;
    const cz = ((corners[0].z ?? 0) + (corners[1].z ?? 0) + (corners[2].z ?? 0) + (corners[3].z ?? 0)) / 4 * width;

    // Outer eye corner to outer eye corner: left edge of one eye to right
    // edge of the other. Use its true 3D length so size stays correct when
    // the head turns (depth is noisy, so it only corrects within a safe range).
    const o1 = landmarks[33], o2 = landmarks[263];
    const d2D = Math.hypot((o2.x - o1.x) * width, (o2.y - o1.y) * height);
    const dz = ((o2.z ?? 0) - (o1.z ?? 0)) * width;
    const d3D = Math.hypot(d2D, dz);
    const outerPx = Math.min(Math.max(d3D, d2D), d2D / 0.7);
    const rawPxPerCm = (outerPx / OUTER_EYE_DISTANCE_CM) * TUNING.SIZE;

    const sc = this.ss.update(rawPxPerCm, dt, rawPxPerCm);
    const sx = this.sx.update(cx, dt, sc);
    const sy = this.sy.update(cy, dt, sc);
    const sz = this.sz.update(cz, dt, sc);

    // z: closer to the camera = larger z.
    this.anchor.position.set(sx - width / 2, -(sy - height / 2), -sz);
    this.anchor.quaternion.copy(this.quat);
    this.anchor.scale.setScalar(sc);
    this.holder.position.set(0, TUNING.LENS_Y, TUNING.FRONT_Z);
    this.anchor.visible = true;
    this.anchor.updateMatrixWorld(true);
    this.updateFarArmClip();

    // The invisible face surface follows the SAME smoothed movement as the
    // glasses, otherwise the two would drift apart and cut the glasses wrongly.
    const offX = sx - cx;
    const offY = -(sy - cy);
    const offZ = -(sz - cz);
    const push = MASK_PUSH_BACK_CM * sc;
    const pos = this.maskPositions;
    for (let i = 0; i < 468; i++) {
      const p = landmarks[i];
      pos[i * 3] = p.x * width - width / 2 + offX;
      pos[i * 3 + 1] = -(p.y * height - height / 2) + offY;
      pos[i * 3 + 2] = -(p.z ?? 0) * width - push + offZ;
    }
    (this.faceMask.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.faceMask.visible = OCCLUDER_ENABLED;

    this.renderer.render(this.scene, this.camera);
  }

  /**
   * When the head is turned, the arm on the far side must disappear behind the
   * head. We cut away "far side AND behind the frame front", which removes that
   * arm completely but keeps both lenses and the short hinge stubs.
   */
  private updateFarArmClip(): void {
    const [planeSide, planeBack] = this.farArmPlanes;
    const xAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(this.quat);
    if (Math.abs(xAxis.z) < FAR_ARM_MIN_TURN) {
      // Looking almost straight: both arms are just tiny stubs. Cut nothing.
      planeSide.constant = 1e9;
      planeBack.constant = 1e9;
      return;
    }
    const farSign = xAxis.z > 0 ? -1 : 1; // which local side (+x / -x) faces away
    const zAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quat);
    const sidePoint = this.anchor.localToWorld(new THREE.Vector3(farSign * FAR_ARM_SIDE_CM, 0, 0));
    planeSide.setFromNormalAndCoplanarPoint(xAxis.clone().multiplyScalar(-farSign), sidePoint);
    const backPoint = this.anchor.localToWorld(new THREE.Vector3(0, 0, TUNING.FRONT_Z - FAR_ARM_BEHIND_CM));
    planeBack.setFromNormalAndCoplanarPoint(zAxis, backPoint);
  }

  clear(): void {
    this.anchor.visible = false;
    this.faceMask.visible = false;
    this.resetTracking();
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.clearModel();
    this.faceMask.geometry.dispose();
    this.renderer.dispose();
  }
}

/** Some models ship milky/grey lenses. Make any see-through part almost clear. */
function makeLensesClear(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats as THREE.MeshPhysicalMaterial[]) {
      const seeThrough = mat.transparent || mat.opacity < 1 || (mat.transmission ?? 0) > 0;
      if (!seeThrough) continue;
      if ((mat.transmission ?? 0) > 0) mat.transmission = 0;
      mat.transparent = true;
      mat.opacity = Math.min(mat.opacity, LENS_MAX_OPACITY);
      mat.depthWrite = false;
      mat.needsUpdate = true;
    }
  });
}

/** Lets the far arm be cut away (see Glasses3D.updateFarArmClip). */
function applyArmClipping(root: THREE.Object3D, planes: THREE.Plane[]): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      mat.clippingPlanes = planes;
      mat.clipIntersection = true;
      mat.needsUpdate = true;
    }
  });
}