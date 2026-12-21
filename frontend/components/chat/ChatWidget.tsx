"use client";

import { MessageCircle, Send, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";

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

export function ChatWidget() {
  const { token } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, isOpen]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || isSending) return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setIsSending(true);

    try {
      const data = await apiRequest<{ reply: string; products: ChatProduct[] }>(
        "/chat/message",
        { method: "POST", token, body: { message: text } }
      );
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: data.reply, products: data.products },
      ]);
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

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {isOpen && (
        <div className="mb-3 flex h-[480px] w-[340px] flex-col overflow-hidden rounded-card border border-border bg-cream shadow-[0_16px_40px_rgba(3,22,120,0.12)]">
          <div className="flex items-center justify-between border-b border-border bg-cream px-4 py-3">
            <p className="font-display text-sm text-ink">Shopping Assistant</p>
            <button onClick={() => setIsOpen(false)} aria-label="Close chat">
              <X size={18} className="text-clay" />
            </button>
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
          </div>

          <form onSubmit={handleSend} className="flex gap-2 border-t border-border p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about products, orders, returns…"
              className="flex-1 rounded-full border border-border bg-cream px-4 py-2 text-sm text-ink"
              maxLength={500}
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="rounded-full bg-ink p-2 text-cream disabled:opacity-50"
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setIsOpen((v) => !v)}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-cream shadow-[0_12px_28px_rgba(3,22,120,0.2)] hover:bg-ink/90"
        aria-label="Open shopping assistant"
      >
        <MessageCircle size={22} />
      </button>
    </div>
  );
}
