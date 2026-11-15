import type { NormalizedLandmark } from "@/lib/faceTryOn";

export type FaceShape = "oval" | "round" | "square" | "heart" | "oblong";
export type WidthCategory = "narrow" | "medium" | "wide";

export interface FaceAnalysis {
  faceShape: FaceShape;
  faceWidth: WidthCategory;
}

// Approximate MediaPipe face-mesh landmark indices for the measurements
// used below. These are well-known reference points for this kind of
// heuristic, not a precise anthropometric measurement — face shape
// classification is inherently approximate (see the disclaimer shown in
// the UI), so simple, explainable thresholds are appropriate here rather
// than a black-box model.
const FOREHEAD_LEFT = 103;
const FOREHEAD_RIGHT = 332;
const CHEEK_LEFT = 234;
const CHEEK_RIGHT = 454;
const JAW_LEFT = 172;
const JAW_RIGHT = 397;
const TOP = 10;
const CHIN = 152;

function dist(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

/**
 * Classifies face shape and relative face width from a single frame of
 * face landmarks, using simple, explainable ratio thresholds rather than
 * a trained model — appropriate for an "AI-powered recommendation" that's
 * explicitly not presented as an objective, precise measurement.
 */
export function analyzeFace(landmarks: NormalizedLandmark[]): FaceAnalysis | null {
  const forehead = [landmarks[FOREHEAD_LEFT], landmarks[FOREHEAD_RIGHT]];
  const cheek = [landmarks[CHEEK_LEFT], landmarks[CHEEK_RIGHT]];
  const jaw = [landmarks[JAW_LEFT], landmarks[JAW_RIGHT]];
  const vertical = [landmarks[TOP], landmarks[CHIN]];

  if ([...forehead, ...cheek, ...jaw, ...vertical].some((p) => !p)) return null;

  const foreheadWidth = dist(forehead[0], forehead[1]);
  const cheekWidth = dist(cheek[0], cheek[1]);
  const jawWidth = dist(jaw[0], jaw[1]);
  const faceLength = dist(vertical[0], vertical[1]);

  if (cheekWidth === 0 || faceLength === 0) return null;

  const lengthToWidth = faceLength / cheekWidth;
  const jawToCheek = jawWidth / cheekWidth;
  const foreheadToCheek = foreheadWidth / cheekWidth;

  let faceShape: FaceShape;
  if (lengthToWidth > 1.5) {
    faceShape = "oblong";
  } else if (jawToCheek > 0.95 && foreheadToCheek > 0.95 && lengthToWidth < 1.3) {
    faceShape = "square";
  } else if (jawToCheek < 0.85 && foreheadToCheek > 0.9) {
    faceShape = "heart";
  } else if (lengthToWidth < 1.25 && jawToCheek > 0.85) {
    faceShape = "round";
  } else {
    faceShape = "oval";
  }

  let faceWidth: WidthCategory;
  const widthToLength = cheekWidth / faceLength;
  if (widthToLength > 0.75) {
    faceWidth = "wide";
  } else if (widthToLength > 0.65) {
    faceWidth = "medium";
  } else {
    faceWidth = "narrow";
  }

  return { faceShape, faceWidth };
}
