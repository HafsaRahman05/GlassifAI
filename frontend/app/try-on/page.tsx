"use client";

import { AlertTriangle, Camera, Loader2, Sparkles, Volume2, VolumeX } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";

import { TryOnAssistant } from "@/components/tryon/TryOnAssistant";
import { TryOnProductPicker } from "@/components/tryon/TryOnProductPicker";
import { computeGlassesTransform, type NormalizedLandmark } from "@/lib/faceTryOn";
import { analyzeFace } from "@/lib/faceShape";
import { Glasses3D } from "@/lib/glasses3d";
import { loadFaceLandmarker, resetFaceLandmarkerLoad } from "@/lib/faceLandmarker";
import { isTTSSupported, speak, stopSpeaking } from "@/lib/tts";
import { apiRequest, ApiError } from "@/lib/api";
import type { Product, ProductListResponse } from "@/lib/types";

type Status =
  | "camera_starting"
  | "model_loading"
  | "camera_timeout"
  | "model_timeout"
  | "camera_denied"
  | "camera_unavailable"
  | "model_unavailable"
  | "tracking"
  | "no_face"
  | "multiple_faces";

const STATUS_MESSAGES: Record<Status, string | null> = {
  camera_starting: null,
  model_loading: null,
  camera_timeout:
    "Camera permission is taking too long. Allow access in your browser, then try again.",
  model_timeout:
    "The try-on model is taking too long to download. Check your internet connection, then try again.",
  camera_denied:
    "Camera access is unavailable. Please allow camera permission in your browser and try again.",
  camera_unavailable:
    "We couldn't access a camera. Check that one is connected and open this page on localhost or HTTPS.",
  model_unavailable:
    "The try-on AI is temporarily unavailable. Check your internet connection and try again.",
  tracking: null,
  no_face: "No face detected. Please position your face in front of the camera.",
  multiple_faces: "Multiple faces detected. Please make sure only one person is in frame.",
};

/** Model URL, also accepting a .glb pasted into the image field by mistake. */
function getModelUrl(p?: Product | null): string | null {
  if (!p) return null;
  if (p.tryon_model_url) return p.tryon_model_url;
  const img = p.tryon_image_url?.split("?")[0].toLowerCase();
  return img && (img.endsWith(".glb") || img.endsWith(".gltf")) ? p.tryon_image_url : null;
}

export default function TryOnPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-3xl px-6 py-10 text-sm text-ink/50">Loading…</main>}>
      <TryOnContent />
    </Suspense>
  );
}

function TryOnContent() {
  const searchParams = useSearchParams();
  const preselectedId = searchParams.get("product");

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const glassesImgRef = useRef<HTMLImageElement | null>(null);
  const canvas3dRef = useRef<HTMLCanvasElement>(null);
  const glasses3dRef = useRef<Glasses3D | null>(null);

  const [status, setStatus] = useState<Status>("camera_starting");
  const [setupAttempt, setSetupAttempt] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoadError, setProductsLoadError] = useState(false);
  const [productsLoadAttempt, setProductsLoadAttempt] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const lastLandmarksRef = useRef<NormalizedLandmark[] | null>(null);

  const [stylistState, setStylistState] = useState<"idle" | "loading" | "error">("idle");
  const [stylistResult, setStylistResult] = useState<{
    compatibility: string;
    explanation: string;
  } | null>(null);
  const [stylistError, setStylistError] = useState<string | null>(null);
  const [voiceState, setVoiceState] = useState<"idle" | "speaking" | "unsupported" | "error">("idle");
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Load candidate products (only ones with a try-on image) once.
  useEffect(() => {
    apiRequest<ProductListResponse>("/products", { params: { page_size: 48 } })
      .then((data) => {
        const eligible = data.items.filter((p) => p.tryon_image_url || p.tryon_model_url);
        setProducts(eligible);
        setProductsLoadError(false);
        const preselected = eligible.find((p) => p._id === preselectedId);
        setSelectedProduct(preselected ?? eligible[0] ?? null);
      })
      .catch((error: unknown) => {
        console.error("Failed to load try-on products:", error);
        setProducts([]);
        setProductsLoadError(true);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productsLoadAttempt]);

  // 3D renderer: created once, reused across products.
  useEffect(() => {
    const c = canvas3dRef.current;
    if (!c) return;
    let g: Glasses3D | null = null;
    try {
      g = new Glasses3D(c);
      glasses3dRef.current = g;
    } catch {
      glasses3dRef.current = null; // WebGL unavailable -> PNG fallback
    }
    return () => {
      g?.dispose();
      glasses3dRef.current = null;
    };
  }, []);

  // Load the 3D model (if the product has one) when the selection changes.
  useEffect(() => {
    const g = glasses3dRef.current;
    const url = getModelUrl(selectedProduct);
    setModelError(null);
    if (!g) return;
    if (!url) {
      // Product has no 3D model: remove the previous one so the flat PNG is used.
      g.unload();
      return;
    }
    let stale = false;
    g.loadModel(url).catch((err) => {
      if (stale) return;
      g.clear();
      console.error("3D model failed to load:", url, err);
      setModelError(url);
    });
    return () => {
      stale = true;
    };
  }, [selectedProduct]);

  // Load the glasses PNG whenever the selected product changes.
  useEffect(() => {
    setImageLoadFailed(false);
    setStylistResult(null);
    setStylistError(null);
    setStylistState("idle");
    setVoiceState("idle");
    setVoiceError(null);
    stopSpeaking();
    if (!selectedProduct?.tryon_image_url || getModelUrl(selectedProduct) === selectedProduct.tryon_image_url) {
      glassesImgRef.current = null;
      return;
    }
    // A 3D model does not need the flat image, so skip it and its error.
    const img = new window.Image();
    img.src = selectedProduct.tryon_image_url;
    img.onload = () => {
      glassesImgRef.current = img;
    };
    img.onerror = () => {
      glassesImgRef.current = null;
      setImageLoadFailed(true);
    };
  }, [selectedProduct]);

  // Camera + model setup, and the detection loop. Runs on mount and retry.
  useEffect(() => {
    let cancelled = false;

    async function start() {
      setStatus("camera_starting");

      // 1. Camera
      let stream: MediaStream;
      let cameraTimedOut = false;
      let cameraTimeoutId: number | undefined;
      try {
        const cameraRequest = navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: 640, height: 480 },
          audio: false,
        });
        cameraRequest.then((lateStream) => {
          if (cameraTimedOut || cancelled) {
            lateStream.getTracks().forEach((track) => track.stop());
          }
        }, () => undefined);
        stream = await Promise.race([
          cameraRequest,
          new Promise<MediaStream>((_, reject) => {
            cameraTimeoutId = window.setTimeout(() => {
              cameraTimedOut = true;
              reject(new DOMException("Camera permission timed out", "TimeoutError"));
            }, 30000);
          }),
        ]);
      } catch (err) {
        if (cancelled) return;
        const name = (err as DOMException)?.name;
        setStatus(
          name === "TimeoutError"
            ? "camera_timeout"
            : name === "NotFoundError" || name === "NotReadableError" ||
                name === "NotSupportedError" || err instanceof TypeError
              ? "camera_unavailable"
              : "camera_denied"
        );
        return;
      } finally {
        if (cameraTimeoutId !== undefined) window.clearTimeout(cameraTimeoutId);
      }
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        video.srcObject = null;
        if (!cancelled) setStatus("camera_unavailable");
        return;
      }

      // 2. Model
      setStatus("model_loading");
      let landmarker: FaceLandmarker;
      let modelTimeoutId: number | undefined;
      try {
        landmarker = await Promise.race([
          loadFaceLandmarker(),
          new Promise<FaceLandmarker>((_, reject) => {
            modelTimeoutId = window.setTimeout(() => {
              resetFaceLandmarkerLoad();
              reject(new DOMException("Try-on model load timed out", "TimeoutError"));
            }, 60000);
          }),
        ]);
      } catch (err) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        video.srcObject = null;
        if (!cancelled) {
          setStatus(
            (err as DOMException)?.name === "TimeoutError"
              ? "model_timeout"
              : "model_unavailable"
          );
        }
        return;
      } finally {
        if (modelTimeoutId !== undefined) window.clearTimeout(modelTimeoutId);
      }
      if (cancelled) return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      // 3. Detection loop
      function renderLoop() {
        if (cancelled || !video || !canvas || !landmarker) return;

        if (video.readyState >= 2) {
          if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
          if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;

          const result = landmarker.detectForVideo(video, performance.now());
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            if (result.faceLandmarks.length === 0) {
              glasses3dRef.current?.render(null, null, canvas.width, canvas.height);
              setStatus("no_face");
            } else if (result.faceLandmarks.length > 1) {
              setStatus("multiple_faces");
            } else {
              setStatus("tracking");
              lastLandmarksRef.current = result.faceLandmarks[0];
              const g3d = glasses3dRef.current;
              const pose = result.facialTransformationMatrixes?.[0]?.data;
              if (g3d && g3d.hasModel() && pose) {
                g3d.render(pose, result.faceLandmarks[0], canvas.width, canvas.height);
              } else {
                g3d?.render(null, null, canvas.width, canvas.height);
                const transform = computeGlassesTransform(result.faceLandmarks[0]);
                const img = glassesImgRef.current;
                if (transform && img) {
                  const w = transform.width * canvas.width;
                  const h = w * (img.height / img.width);
                  ctx.save();
                  ctx.translate(transform.centerX * canvas.width, transform.centerY * canvas.height);
                  ctx.rotate(transform.angle);
                  ctx.drawImage(img, -w / 2, -h / 2, w, h);
                  ctx.restore();
                }
              }
            }
          }
        }

        rafRef.current = requestAnimationFrame(renderLoop);
      }

      renderLoop();
    }

    start();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      stopSpeaking();
    };
  }, [setupAttempt]);

  const message = STATUS_MESSAGES[status];
  const isSetupPhase = status === "camera_starting" || status === "camera_timeout" ||
    status === "camera_denied" || status === "camera_unavailable" ||
    status === "model_timeout" || status === "model_unavailable";
  const canRetry = status === "camera_timeout" || status === "camera_denied" ||
    status === "camera_unavailable" || status === "model_timeout" ||
    status === "model_unavailable";

  async function handleAskStylist() {
    if (!selectedProduct) return;
    const landmarks = lastLandmarksRef.current;
    if (!landmarks) {
      setStylistState("error");
      setStylistError("We need a clear view of your face first — make sure you're centered in frame.");
      return;
    }
    const analysis = analyzeFace(landmarks);
    if (!analysis) {
      setStylistState("error");
      setStylistError("Couldn't read enough of your face to analyze it. Try adjusting your position or lighting.");
      return;
    }

    setStylistState("loading");
    setStylistError(null);
    try {
      const result = await apiRequest<{ compatibility: string; explanation: string }>(
        "/stylist/analyze",
        {
          method: "POST",
          body: {
            face_shape: analysis.faceShape,
            face_width: analysis.faceWidth,
            product_id: selectedProduct._id,
          },
        }
      );
      setStylistResult(result);
      setStylistState("idle");

      if (!isTTSSupported()) {
        setVoiceState("unsupported");
      } else {
        speak(result.explanation, {
          onStart: () => setVoiceState("speaking"),
          onEnd: () => setVoiceState("idle"),
          onError: (msg) => {
            setVoiceState("error");
            setVoiceError(msg);
          },
        });
      }
    } catch (err) {
      setStylistState("error");
      setStylistError(
        err instanceof ApiError
          ? "The AI stylist is temporarily unavailable. Please try again."
          : "Something went wrong. Please try again."
      );
    }
  }

  const compatibilityColor: Record<string, string> = {
    High: "text-[#c7d9a8]",
    Medium: "text-[#f4c989]",
    Low: "text-[#f0a99b]",
  };

  return (
    <main className="relative h-[calc(100svh-90px)] overflow-hidden bg-ink text-white">
      <div className="absolute inset-0 bg-ink">
        <div className="absolute inset-0 h-full w-full [transform:scaleX(-1)]">
          <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" muted playsInline />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-cover" />
          <canvas ref={canvas3dRef} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
          {(status === "camera_starting" || status === "model_loading") && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/50 p-6 text-center text-white">
              <Loader2 className="animate-spin" size={28} />
              <p className="text-sm">
                {status === "camera_starting"
                  ? "Waiting for camera permission…"
                  : "Camera ready. Loading the try-on model…"}
              </p>
            </div>
          )}
          {canRetry && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/70 p-6 text-center">
              <AlertTriangle className="text-clay" size={28} />
              <p className="max-w-sm text-sm text-white">{message}</p>
              <button
                onClick={() => setSetupAttempt((attempt) => attempt + 1)}
                className="rounded-full bg-cream px-5 py-2 text-sm font-medium text-ink hover:bg-white"
              >
                Try again
              </button>
            </div>
          )}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/55 to-transparent" />
        <div className="absolute left-4 right-4 top-4 flex items-start justify-between gap-3 text-white sm:left-6 sm:right-6 sm:top-6">
          <div>
            <h1 className="font-display text-xl sm:text-2xl">Virtual Try-On</h1>
            <p className="mt-1 max-w-md text-xs text-white/75 sm:text-sm">
              Preview the fit live. Lighting and camera angle can affect accuracy.
            </p>
          </div>
          {!isSetupPhase && (
            <span className="rounded-full border border-white/25 bg-black/25 px-3 py-1.5 text-[11px] font-medium backdrop-blur-sm">
              {status === "tracking"
                ? "Live try-on"
                : status === "multiple_faces"
                  ? "Multiple faces"
                  : status === "no_face"
                    ? "No face detected"
                    : "Camera"}
            </span>
          )}
        </div>

        {!isSetupPhase && (modelError || (imageLoadFailed && selectedProduct && !getModelUrl(selectedProduct))) && (
          <p className="absolute left-1/2 top-24 z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-black/65 px-4 py-2 text-center text-xs text-white shadow-lg backdrop-blur-md sm:top-28">
            <AlertTriangle size={14} className="shrink-0 text-clay" />
            {modelError
              ? "3D model could not be loaded. Check that the product link opens a .glb file."
              : `Try-on image isn’t available for “${selectedProduct?.name}” yet.`}
          </p>
        )}

        {stylistState === "error" && stylistError && (
          <p className="absolute bottom-36 left-4 right-4 z-10 flex items-center gap-2 rounded-xl bg-black/75 p-3 text-xs text-white backdrop-blur-md sm:bottom-32 sm:left-auto sm:right-6 sm:max-w-sm">
            <AlertTriangle size={14} className="shrink-0 text-clay" /> {stylistError}
          </p>
        )}

        {stylistResult && (
          <div className="absolute bottom-36 left-4 right-4 z-10 rounded-xl border border-white/15 bg-black/75 p-4 text-white shadow-lg backdrop-blur-md sm:bottom-32 sm:left-auto sm:right-6 sm:w-80">
            <div className="flex items-start justify-between gap-3">
              <p className={`text-sm font-medium ${compatibilityColor[stylistResult.compatibility] ?? "text-ink"}`}>
                {stylistResult.compatibility} match
              </p>
              {voiceState !== "unsupported" && (
                <button
                  onClick={() => {
                    if (voiceState === "speaking") {
                      stopSpeaking();
                      setVoiceState("idle");
                    } else {
                      speak(stylistResult.explanation, {
                        onStart: () => setVoiceState("speaking"),
                        onEnd: () => setVoiceState("idle"),
                        onError: (msg) => {
                          setVoiceState("error");
                          setVoiceError(msg);
                        },
                      });
                    }
                  }}
                  className="flex shrink-0 items-center gap-1 text-xs text-white/70 hover:text-white"
                  aria-label={voiceState === "speaking" ? "Stop voice playback" : "Play voice explanation"}
                >
                  {voiceState === "speaking" ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  {voiceState === "speaking" ? "Stop" : "Listen"}
                </button>
              )}
            </div>
            <p className="mt-2 text-sm text-white/80">{stylistResult.explanation}</p>
            {voiceState === "unsupported" && (
              <p className="mt-3 text-xs text-white/50">
                Voice playback isn&apos;t supported in this browser — showing text only.
              </p>
            )}
            {voiceState === "error" && voiceError && (
              <p className="mt-3 text-xs text-clay">{voiceError}</p>
            )}
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/60 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-12 sm:px-6 sm:pb-6">
          <div className="flex items-end gap-3 sm:gap-6">
            <div className="min-w-0 flex-1">
              <h2 className="mb-2 text-xs font-medium text-white/85">Choose a frame</h2>
              {productsLoadError ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
                  <span>Couldn’t load frames. Check that the backend and MongoDB are running.</span>
                  <button
                    onClick={() => setProductsLoadAttempt((attempt) => attempt + 1)}
                    className="rounded-full border border-white/40 px-3 py-1 font-medium text-white hover:bg-white/10"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <TryOnProductPicker
                  products={products}
                  selectedId={selectedProduct?._id ?? null}
                  onSelect={setSelectedProduct}
                  overlay
                />
              )}
            </div>
            <button
              onClick={handleAskStylist}
              disabled={status !== "tracking" || !selectedProduct || stylistState === "loading"}
              className="mb-1 flex shrink-0 items-center gap-1.5 rounded-full border border-white/30 bg-white px-3.5 py-2 text-xs font-semibold text-ink shadow-lg transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-50 sm:gap-2 sm:px-4"
            >
              {stylistState === "loading" ? (
                <Loader2 className="animate-spin" size={14} />
              ) : (
                <Sparkles size={14} />
              )}
              {stylistState === "loading" ? "Analyzing…" : "AI Stylist"}
            </button>
          </div>
          <p className="mt-2 hidden text-[10px] text-white/50 sm:block">
            AI style suggestions are a second opinion, not an exact fit measurement.
          </p>
        </div>
      </div>
      <TryOnAssistant />
    </main>
  );
}