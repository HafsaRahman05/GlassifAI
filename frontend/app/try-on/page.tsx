"use client";

import { AlertTriangle, Camera, Loader2, Sparkles, Volume2, VolumeX } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";

import { TryOnProductPicker } from "@/components/tryon/TryOnProductPicker";
import { computeGlassesTransform, type NormalizedLandmark } from "@/lib/faceTryOn";
import { analyzeFace } from "@/lib/faceShape";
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

  const [status, setStatus] = useState<Status>("camera_starting");
  const [setupAttempt, setSetupAttempt] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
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
        const eligible = data.items.filter((p) => p.tryon_image_url);
        setProducts(eligible);
        const preselected = eligible.find((p) => p._id === preselectedId);
        setSelectedProduct(preselected ?? eligible[0] ?? null);
      })
      .catch(() => setProducts([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load the glasses PNG whenever the selected product changes.
  useEffect(() => {
    setImageLoadFailed(false);
    setStylistResult(null);
    setStylistError(null);
    setStylistState("idle");
    setVoiceState("idle");
    setVoiceError(null);
    stopSpeaking();
    if (!selectedProduct?.tryon_image_url) {
      glassesImgRef.current = null;
      return;
    }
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
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;

          const result = landmarker.detectForVideo(video, performance.now());
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            if (result.faceLandmarks.length === 0) {
              setStatus("no_face");
            } else if (result.faceLandmarks.length > 1) {
              setStatus("multiple_faces");
            } else {
              setStatus("tracking");
              lastLandmarksRef.current = result.faceLandmarks[0];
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
    High: "text-olive",
    Medium: "text-clay",
    Low: "text-clay",
  };

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="mb-2 font-display text-3xl text-ink">Virtual Try-On</h1>
      <p className="mb-6 text-sm text-ink/60">
        A preview to help you get a feel for the fit — lighting, camera
        quality, and head angle can all affect accuracy. This isn&apos;t a
        guarantee of real-world fit.
      </p>

      <div className="relative aspect-[4/3] overflow-hidden rounded-card border border-border bg-ink/5">
        <div className="h-full w-full [transform:scaleX(-1)]">
          <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-cover" />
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
      </div>

      {!isSetupPhase && message && (
        <p className="mt-3 flex items-center gap-2 text-sm text-clay">
          <AlertTriangle size={14} /> {message}
        </p>
      )}

      {imageLoadFailed && selectedProduct && (
        <p className="mt-3 flex items-center gap-2 text-sm text-ink/50">
          <Camera size={14} /> Try-on image isn&apos;t available for &quot;{selectedProduct.name}&quot; yet.
        </p>
      )}

      <div className="mt-6">
        <h2 className="mb-2 font-display text-sm text-ink">Choose a frame</h2>
        <TryOnProductPicker
          products={products}
          selectedId={selectedProduct?._id ?? null}
          onSelect={setSelectedProduct}
        />
      </div>

      <div className="mt-6">
        <button
          onClick={handleAskStylist}
          disabled={status !== "tracking" || !selectedProduct || stylistState === "loading"}
          className="flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-cream hover:bg-ink/90 disabled:opacity-40"
        >
          <Sparkles size={16} />
          {stylistState === "loading" ? "Analyzing…" : "Ask AI Stylist"}
        </button>
        <p className="mt-2 text-xs text-ink/40">
          Face-shape matching is an AI-powered style suggestion, not an exact
          measurement — think of it as a second opinion, not a rule.
        </p>

        {stylistState === "error" && stylistError && (
          <p className="mt-3 flex items-center gap-2 text-sm text-clay">
            <AlertTriangle size={14} /> {stylistError}
          </p>
        )}

        {stylistResult && (
          <div className="mt-4 rounded-card border border-border bg-white p-5">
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
                  className="flex shrink-0 items-center gap-1 text-xs text-ink/60 hover:text-ink"
                  aria-label={voiceState === "speaking" ? "Stop voice playback" : "Play voice explanation"}
                >
                  {voiceState === "speaking" ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  {voiceState === "speaking" ? "Stop" : "Listen"}
                </button>
              )}
            </div>
            <p className="mt-2 text-sm text-ink/70">{stylistResult.explanation}</p>
            {voiceState === "unsupported" && (
              <p className="mt-3 text-xs text-ink/40">
                Voice playback isn&apos;t supported in this browser — showing text only.
              </p>
            )}
            {voiceState === "error" && voiceError && (
              <p className="mt-3 text-xs text-clay">{voiceError}</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
