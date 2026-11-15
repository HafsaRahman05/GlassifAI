"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { ApiError } from "@/lib/api";
import type { Product } from "@/lib/types";

export function AddToCartControls({ product }: { product: Product }) {
  const { user } = useAuth();
  const { addItem } = useCart();
  const router = useRouter();

  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function handleAddToCart() {
    if (!user) {
      router.push("/login");
      return;
    }
    setStatus("loading");
    setMessage(null);
    try {
      await addItem(product._id, quantity);
      setStatus("done");
      setMessage("Added to cart.");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof ApiError ? err.message : "Could not add to cart.");
    }
  }

  if (product.stock === 0) {
    return (
      <button
        disabled
        className="w-full rounded-full bg-ink/20 px-6 py-3 text-sm font-medium text-ink/50"
      >
        Out of stock
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-full border border-border">
          <button
            className="px-3 py-2 text-ink/70"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="Decrease quantity"
          >
            −
          </button>
          <span className="w-6 text-center text-sm text-ink">{quantity}</span>
          <button
            className="px-3 py-2 text-ink/70"
            onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>
        <button
          onClick={handleAddToCart}
          disabled={status === "loading"}
          className="flex-1 rounded-full bg-ink px-6 py-3 text-sm font-medium text-cream hover:bg-ink/90 disabled:opacity-60"
        >
          {status === "loading" ? "Adding…" : "Add to Cart"}
        </button>
      </div>
      {message && (
        <p className={`text-sm ${status === "error" ? "text-clay" : "text-olive"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
