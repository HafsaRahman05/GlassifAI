"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ProductCard } from "@/components/product/ProductCard";
import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import type { Product } from "@/lib/types";

export default function WishlistPage() {
  const { user, token, isLoading: authLoading } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    apiRequest<Product[]>("/wishlist", { token })
      .then(setProducts)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load your wishlist.")
      )
      .finally(() => setIsLoading(false));
  }, [token]);

  if (!authLoading && !user) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16 text-center">
        <h1 className="font-display text-2xl text-ink">Your wishlist</h1>
        <p className="mt-3 text-ink/60">
          Please{" "}
          <Link href="/login" className="text-clay hover:underline">
            log in
          </Link>{" "}
          to view your wishlist.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="mb-8 font-display text-3xl text-ink">Your Wishlist</h1>
      {isLoading && <p className="text-sm text-ink/50">Loading…</p>}
      {error && <p className="text-sm text-clay">{error}</p>}
      {!isLoading && !error && products.length === 0 && (
        <p className="text-ink/60">
          Nothing saved yet. Browse the{" "}
          <Link href="/shop" className="text-clay hover:underline">
            shop
          </Link>{" "}
          and tap the heart icon on anything you like.
        </p>
      )}
      {products.length > 0 && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p._id} product={p} />
          ))}
        </div>
      )}
    </main>
  );
}
