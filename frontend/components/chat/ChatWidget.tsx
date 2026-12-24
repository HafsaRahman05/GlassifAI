"use client";

import {
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Send,
  VolumeX,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import {
  createSpeechRecognition,
  type SpeechRecognitionLike,
  type VoiceLanguage,
} from "@/lib/speechRecognition";
import { speak, stopSpeaking } from "@/lib/tts";

interface ChatProduct {
  _id: string;
  name: string;
  price: number;
  discount_price: number | null;
  image_url: string | null;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  products?: ChatProduct[];
}

const WELCOME: ChatMessage = {
  role: "assistant",
  text:
    "Hi! I can help you find glasses, check your order status, or answer questions about returns. What are you looking for?",
};

export function ChatWidget({ tryOnMode = false }: { tryOnMode?: boolean }) {
  const { token } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguage>("en-US");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const chatOpenRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef("");
  const recognitionErrorRef = useRef(false);
  const discardTranscriptRef = useRef(false);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, isOpen, voiceDraft]);

  useEffect(
    () => () => {
      discardTranscriptRef.current = true;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    },
    []
  );

  async function sendMessage(text: string, speakReply = false) {
    if (!text || isSending) return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    setIsSending(true);

    try {
      const data = await apiRequest<{ reply: string; products: ChatProduct[] }>(
        "/chat/message",
        {
          method: "POST",
          token,
          body: { message: text, language: voiceLanguage },
        }
      );
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: data.reply, products: data.products },
      ]);
      if (speakReply && chatOpenRef.current) {
        speak(data.reply, {
          lang: voiceLanguage,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
          onError: (message) => {
            setIsSpeaking(false);
            setVoiceError(message);
          },
        });
      }
    } catch (err) {
      const message =
        err instanceof ApiError
          ? "The AI assistant is temporarily unavailable. Please try again."
          : "Something went wrong. Please try again.";
      setMessages((prev) => [...prev, { role: "assistant", text: message }]);
    } finally {
      setIsSending(false);
    }
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || isSending) return;
    setInput("");
    void sendMessage(text);
  }

  function startListening() {
    if (isSending) return;
    const recognition = createSpeechRecognition(voiceLanguage);
    if (!recognition) {
      setVoiceError(
        "Voice input isn't supported in this browser. Try the latest Chrome or Edge."
      );
      return;
    }

    stopSpeaking();
    setIsSpeaking(false);
    setVoiceError(null);
    setVoiceDraft("");
    finalTranscriptRef.current = "";
    recognitionErrorRef.current = false;
    discardTranscriptRef.current = false;

    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let interimTranscript = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0].transcript;
        if (result.isFinal) {
          finalTranscriptRef.current += `${transcript} `;
        } else {
          interimTranscript += transcript;
        }
      }
      setVoiceDraft(
        `${finalTranscriptRef.current}${interimTranscript}`.trim()
      );
    };
    recognition.onerror = (event) => {
      recognitionErrorRef.current = true;
      setIsListening(false);
      setVoiceError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone access is blocked. In site settings beside the address bar, allow Microphone for this address, reload, and try again."
          : event.error === "no-speech"
            ? "No speech detected. Tap the microphone and try again."
            : event.error === "network"
              ? "Speech recognition needs a network connection. Please try again."
              : "Voice recognition failed. Please try again."
      );
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
      if (discardTranscriptRef.current) {
        discardTranscriptRef.current = false;
        setVoiceDraft("");
        return;
      }

      const transcript = finalTranscriptRef.current.trim();
      setVoiceDraft("");
      if (transcript) {
        setVoiceError(null);
        void sendMessage(transcript, true);
      } else if (!recognitionErrorRef.current) {
        setVoiceError("No speech detected. Tap the microphone and try again.");
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setVoiceError("Could not start voice input. Please try again.");
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
  }

  function closeAssistant() {
    chatOpenRef.current = false;
    if (recognitionRef.current) {
      discardTranscriptRef.current = true;
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    stopSpeaking();
    setIsListening(false);
    setIsSpeaking(false);
    setIsOpen(false);
  }

  function openAssistant() {
    chatOpenRef.current = true;
    setIsOpen(true);
  }

  return (
    <div className={`fixed right-5 z-50 ${tryOnMode ? "bottom-52" : "bottom-5"}`}>
      {isOpen && (
        <div
          className={`mb-3 flex ${
            tryOnMode
              ? "h-[min(480px,calc(100svh-16rem))]"
              : "h-[min(480px,calc(100svh-8rem))]"
          } w-[min(340px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-card border border-border bg-cream shadow-[0_16px_40px_rgba(3,22,120,0.12)]`}
        >
          <div className="flex items-center justify-between border-b border-border bg-cream px-4 py-3">
            <p className="font-display text-sm text-ink">Shopping Assistant</p>
            <div className="flex items-center gap-3">
              <label className="sr-only" htmlFor="voice-language">Voice language</label>
              <select
                id="voice-language"
                value={voiceLanguage}
                onChange={(event) => {
                  setVoiceLanguage(
                    event.target.value === "ur-PK" ? "ur-PK" : "en-US"
                  );
                  setVoiceError(null);
                }}
                disabled={isListening}
                className="rounded-full border border-border bg-cream px-2 py-1 text-xs text-ink"
              >
                <option value="en-US">English</option>
                <option value="ur-PK">Urdu</option>
              </select>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setIsSpeaking(false);
                  }}
                  aria-label="Stop voice playback"
                >
                  <VolumeX size={17} className="text-clay" />
                </button>
              )}
              <button onClick={closeAssistant} aria-label="Close chat">
                <X size={18} className="text-clay" />
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "text-right" : "text-left"}>
                <p
                  className={`inline-block max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                    m.role === "user"
                      ? "bg-ink text-cream"
                      : "bg-cream text-ink"
                  }`}
                >
                  {m.text}
                </p>
                {m.products && m.products.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {m.products.map((p) => (
                      <Link
                        key={p._id}
                        href={`/products/${p._id}`}
                        className="flex items-center gap-3 rounded-lg border border-border bg-cream p-2 text-left hover:border-ink/40"
                      >
                        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-cream">
                          {p.image_url && (
                            <Image src={p.image_url} alt={p.name} fill className="object-cover" />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-medium text-ink">{p.name}</p>
                          <p className="text-xs text-clay">
                            ${(p.discount_price ?? p.price).toFixed(0)}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {isSending && <p className="text-xs text-clay">Thinking…</p>}
            {isListening && (
              <p className="text-xs text-clay" aria-live="polite">
                Listening… {voiceDraft}
              </p>
            )}
          </div>

          <form onSubmit={handleSend} className="flex gap-2 border-t border-border p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isListening ? "Listening…" : "Ask about products, orders, returns…"}
              className="flex-1 rounded-full border border-border bg-cream px-4 py-2 text-sm text-ink"
              maxLength={500}
              disabled={isListening}
            />
            <button
              type="button"
              onClick={isListening ? stopListening : startListening}
              disabled={isSending}
              className={`rounded-full p-2 text-cream disabled:opacity-50 ${
                isListening ? "bg-clay" : "bg-ink"
              }`}
              aria-label={isListening ? "Stop recording and send" : "Start voice input"}
              title={isListening ? "Stop and send" : "Speak"}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
            <button
              type="submit"
              disabled={isSending || isListening || !input.trim()}
              className="rounded-full bg-ink p-2 text-cream disabled:opacity-50"
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </form>
          {voiceError && (
            <p className="px-4 pb-3 text-xs text-red-700" role="status">
              {voiceError}
            </p>
          )}
        </div>
      )}

      <button
        onClick={() => (isOpen ? closeAssistant() : openAssistant())}
        className="ml-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink text-cream shadow-[0_12px_28px_rgba(3,22,120,0.2)] hover:bg-ink/90"
        aria-label={isOpen ? "Close shopping assistant" : "Open shopping assistant"}
      >
        {isSending ? <Loader2 className="animate-spin" size={20} /> : <MessageCircle size={22} />}
      </button>
    </div>
  );
}
