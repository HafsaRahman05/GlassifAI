export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

export interface GlassesTransform {
  /** Normalized [0,1] center point where the glasses bridge should sit. */
  centerX: number;
  centerY: number;
  /** Normalized [0,1] width the glasses image should be scaled to. */
  width: number;
  /** Rotation in radians, matching head tilt. */
  angle: number;
}

// MediaPipe Face Landmarker indices (468-point face mesh).
const LEFT_EYE_OUTER = 33;
const RIGHT_EYE_OUTER = 263;
const NOSE_BRIDGE = 6;

/**
 * Converts raw face landmarks into a simple transform (position, width,
 * rotation) for drawing a glasses PNG on a canvas. Kept as a pure function,
 * separate from any camera/canvas code, so the math itself can be reasoned
 * about and unit-tested independently of the browser APIs it's used with.
 */
export function computeGlassesTransform(
  landmarks: NormalizedLandmark[]
): GlassesTransform | null {
  const left = landmarks[LEFT_EYE_OUTER];
  const right = landmarks[RIGHT_EYE_OUTER];
  const bridge = landmarks[NOSE_BRIDGE];

  if (!left || !right || !bridge) return null;

  const dx = right.x - left.x;
  const dy = right.y - left.y;
  const eyeDistance = Math.sqrt(dx * dx + dy * dy);

  // Glasses are drawn wider than the outer-eye-corner distance to cover
  // the temples realistically; 2.1x is a reasonable starting ratio for
  // most transparent PNG glasses assets cropped close to the frame.
  const width = eyeDistance * 2.1;

  return {
    centerX: bridge.x,
    centerY: bridge.y,
    width,
    angle: Math.atan2(dy, dx),
  };
}
