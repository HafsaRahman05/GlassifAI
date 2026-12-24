"use client";

import { Loader2, Mic, MicOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import {
  createSpeechRecognition,
  type SpeechRecognitionLike,
  type VoiceLanguage,
} from "@/lib/speechRecognition";
import { speak, stopSpeaking } from "@/lib/tts";

type AssistantStatus = "idle" | "listening" | "thinking" | "speaking" | "error";

function AssistantFace({ speaking }: { speaking: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 120"
      className={`h-full w-full ${speaking ? "tryon-assistant-float" : ""}`}
    >
      <defs>
        <linearGradient id="assistant-bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#eadfcf" />
          <stop offset="100%" stopColor="#b6c1a8" />
        </linearGradient>
        <linearGradient id="assistant-hair" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#382d2a" />
          <stop offset="100%" stopColor="#171719" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="60" fill="url(#assistant-bg)" />
      <path
        d="M20 58c-4-27 12-47 39-48 24-1 42 17 42 43-8-7-15-17-19-26-13 12-32 19-62 19z"
        fill="url(#assistant-hair)"
      />
      <ellipse cx="60" cy="64" rx="33" ry="39" fill="#e9bfa5" />
      <path
        d="M28 52c10-4 19-13 25-23 13 13 27 19 42 20l5 8c-2-26-17-41-39-41-20 0-35 14-38 37z"
        fill="url(#assistant-hair)"
      />
      <path d="M41 63c5-4 10-4 15 0" fill="none" stroke="#382d2a" strokeWidth="3" strokeLinecap="round" />
      <path d="M65 63c5-4 10-4 15 0" fill="none" stroke="#382d2a" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="49" cy="70" rx="2.5" ry="3" fill="#241f20" />
      <ellipse cx="72" cy="70" rx="2.5" ry="3" fill="#241f20" />
      <path d="M60 71l-3 9 5 1" fill="none" stroke="#c58e78" strokeWidth="2" strokeLinecap="round" />
      <ellipse
        cx="60"
        cy="88"
        rx="7"
        ry="2.5"
        fill="#944f56"
        className={speaking ? "tryon-assistant-mouth-speaking" : ""}
      />
      <path d="M31 118c2-17 14-25 29-25s27 8 29 25" fill="#f3eee6" />
      <path d="M54 97l6 8 6-8" fill="none" stroke="#b6c1a8" strokeWidth="3" />
    </svg>
  );
}

export function TryOnAssistant() {
  const { token } = useAuth();
  const [language, setLanguage] = useState<VoiceLanguage>("en-US");
  const [status, setStatus] = useState<AssistantStatus>("idle");
  const [isActive, setIsActive] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef("");
  const activeRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      activeRef.current = false;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      stopSpeaking();
    },
    []
  );

  function scheduleListening() {
    if (!activeRef.current) return;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
    }
    restartTimerRef.current = window.setTimeout(() => {
      restartTimerRef.current = null;
      if (activeRef.current) startListening();
    }, 350);
  }

  async function sendTranscript(text: string) {
    setTranscript("");
    setReply("");
    setStatus("thinking");
    try {
      const data = await apiRequest<{ reply: string }>("/chat/message", {
        method: "POST",
        token,
        body: { message: text, language },
      });
      setReply(data.reply);
      if (!activeRef.current) return;

      speak(data.reply, {
        lang: language,
        onStart: () => setStatus("speaking"),
        onEnd: () => {
          setStatus("listening");
          scheduleListening();
        },
        onError: (message) => {
          setError(message);
          setStatus("listening");
          scheduleListening();
        },
      });
    } catch (err) {
      activeRef.current = false;
      setIsActive(false);
      setStatus("error");
      setError(
        err instanceof ApiError
          ? "I couldn't reach the shopping assistant. Please try again."
          : "Something went wrong. Please try again."
      );
    }
  }

  function startListening() {
    if (!activeRef.current) return;
    const recognition = createSpeechRecognition(language);
    if (!recognition) {
      activeRef.current = false;
      setIsActive(false);
      setStatus("error");
      setError("Voice input isn't supported here. Please use the latest Chrome or Edge.");
      return;
    }

    recognition.continuous = false;
    recognition.interimResults = true;
    finalTranscriptRef.current = "";
    recognition.onresult = (event) => {
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) {
          finalTranscriptRef.current += `${result[0].transcript} `;
        } else {
          interim += result[0].transcript;
        }
      }
      setTranscript(`${finalTranscriptRef.current}${interim}`.trim());
    };
    recognition.onerror = (event) => {
      if (event.error === "no-speech") return;
      activeRef.current = false;
      setIsActive(false);
      setStatus("error");
      setError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone access is blocked. Allow it in this site's browser settings, then try again."
          : event.error === "network"
            ? "Speech recognition needs a network connection."
            : "Voice recognition failed. Please try again."
      );
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      if (!activeRef.current) return;

      const text = finalTranscriptRef.current.trim();
      if (text) {
        void sendTranscript(text);
      } else {
        setTranscript("");
        scheduleListening();
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setStatus("listening");
    } catch {
      recognitionRef.current = null;
      activeRef.current = false;
      setIsActive(false);
      setStatus("error");
      setError("Couldn't start listening. Please try again.");
    }
  }

  function toggleAssistant() {
    if (activeRef.current) {
      activeRef.current = false;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      stopSpeaking();
      setIsActive(false);
      setStatus("idle");
      setTranscript("");
      return;
    }

    activeRef.current = true;
    setIsActive(true);
    setError(null);
    setReply("");
    startListening();
  }

  const statusText =
    status === "listening"
      ? transcript || "Listening — speak naturally"
      : status === "thinking"
        ? "Thinking…"
        : status === "speaking"
          ? "Speaking…"
          : status === "error"
            ? error
            : "Tap my face to talk";
  const isSpeaking = status === "speaking";

  return (
    <section className="absolute bottom-32 left-4 z-30 flex max-w-[min(260px,calc(100%-2rem))] flex-col items-start gap-2 sm:bottom-36 sm:left-6">
      {(isActive || error) && (
        <div
          className="max-h-28 max-w-[min(240px,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-white/15 bg-black/75 px-3 py-2 text-xs leading-relaxed text-white shadow-lg backdrop-blur-md"
          aria-live="polite"
          role="status"
        >
          <p>{statusText}</p>
          {(status === "speaking" || status === "listening") && reply && (
            <p className="mt-1 text-white/75">{reply}</p>
          )}
          {error && status !== "error" && (
            <p className="mt-1 text-clay">{error}</p>
          )}
        </div>
      )}

      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={toggleAssistant}
          aria-label={isActive ? "Pause virtual assistant" : "Start virtual assistant"}
          aria-pressed={isActive}
          className={`relative shrink-0 rounded-full border-2 border-white/80 bg-ink p-0.5 shadow-[0_8px_28px_rgba(0,0,0,0.4)] transition-all hover:scale-105 ${
            isActive ? "h-28 w-28 sm:h-32 sm:w-32" : "h-[72px] w-[72px] sm:h-[88px] sm:w-[88px]"
          } ${
            status === "listening" ? "ring-4 ring-clay/80 ring-offset-2 ring-offset-ink" : ""
          }`}
        >
          <AssistantFace speaking={isSpeaking} />
          <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-cream text-ink">
            {status === "thinking" ? (
              <Loader2 className="animate-spin" size={14} />
            ) : isActive ? (
              <Mic size={14} />
            ) : (
              <MicOff size={14} />
            )}
          </span>
        </button>

        <div className="mb-1 flex flex-col gap-1">
          <span className="rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur">
            {isActive ? statusText : "Virtual Stylist"}
          </span>
          <select
            value={language}
            onChange={(event) =>
              setLanguage(event.target.value === "ur-PK" ? "ur-PK" : "en-US")
            }
            disabled={isActive}
            aria-label="Assistant language"
            className="w-fit rounded-full border border-white/25 bg-black/65 px-2 py-1 text-[10px] text-white"
          >
            <option className="text-ink" value="en-US">English</option>
            <option className="text-ink" value="ur-PK">Urdu</option>
          </select>
        </div>

        {isActive && (
          <button
            type="button"
            onClick={toggleAssistant}
            className="mb-1 flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-black/65 text-white"
            aria-label="Stop virtual assistant"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </section>
  );
}
