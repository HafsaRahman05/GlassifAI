import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

let cachedLandmarker: FaceLandmarker | null = null;
let loadingPromise: Promise<FaceLandmarker> | null = null;

/**
 * Loads the MediaPipe FaceLandmarker model. Cached across calls so
 * navigating away from and back to /try-on doesn't re-download the model.
 * Runs entirely in the browser — no server round trip, no API cost, which
 * is what keeps Virtual Try-On free per the project's free-first
 * requirement. Throws if the model or WASM runtime can't be fetched (e.g.
 * no internet on first load), which the caller turns into the
 * "AI model unavailable" error state.
 */
export async function loadFaceLandmarker(): Promise<FaceLandmarker> {
  if (cachedLandmarker) return cachedLandmarker;
  if (loadingPromise) return loadingPromise;

  const currentPromise = (async () => {
    const filesetResolver = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );
    const options = {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
      },
      outputFaceBlendshapes: false,
      // 3D head pose (position + rotation + scale) used by the 3D glasses.
      outputFacialTransformationMatrixes: true,
      runningMode: "VIDEO" as const,
      numFaces: 1,
      // Lower thresholds keep tracking alive when the head turns a lot
      // (and with scarf/mask, where the face is partly covered).
      minFaceDetectionConfidence: 0.3,
      minFacePresenceConfidence: 0.3,
      minTrackingConfidence: 0.3,
    };
    let landmarker: FaceLandmarker;
    try {
      landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
        ...options,
        baseOptions: { ...options.baseOptions, delegate: "GPU" },
      });
    } catch {
      landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
        ...options,
        baseOptions: { ...options.baseOptions, delegate: "CPU" },
      });
    }
    cachedLandmarker = landmarker;
    return landmarker;
  })();
  loadingPromise = currentPromise;

  try {
    return await currentPromise;
  } catch (error) {
    if (loadingPromise === currentPromise) loadingPromise = null;
    throw error;
  }
}

export function resetFaceLandmarkerLoad(): void {
  loadingPromise = null;
}