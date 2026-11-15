"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { apiRequest, ApiError } from "@/lib/api";
import type { Order } from "@/lib/types";

export default function CheckoutPage() {
  const { user, token, isLoading: authLoading } = useAuth();
  const { items, subtotal, refresh } = useCart();
  const router = useRouter();

  const [form, setForm] = useState({
    label: "Home",
    line1: "",
    city: "",
    postal_code: "",
    phone: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!authLoading && !user) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16 text-center">
        <h1 className="font-display text-2xl text-ink">Checkout</h1>
        <p className="mt-3 text-ink/60">
          Please{" "}
          <Link href="/login" className="text-clay hover:underline">
            log in
          </Link>{" "}
          to check out.
        </p>
      </main>
    );
  }

  if (!authLoading && items.length === 0) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16 text-center">
        <h1 className="font-display text-2xl text-ink">Checkout</h1>
        <p className="mt-3 text-ink/60">
          Your cart is empty.{" "}
          <Link href="/shop" className="text-clay hover:underline">
            Continue shopping
          </Link>
          .
        </p>
      </main>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const order = await apiRequest<Order>("/orders", {
        method: "POST",
        token,
        body: { shipping_address: form },
      });
      await refresh();
      router.push(`/orders/${order._id}?confirmed=1`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not place your order.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="mb-8 font-display text-3xl text-ink">Checkout</h1>
      <div className="grid gap-8 md:grid-cols-3">
        <form onSubmit={handleSubmit} className="space-y-4 md:col-span-2">
          <h2 className="font-display text-lg text-ink">Shipping Address</h2>
          <div>
            <label className="mb-1 block text-sm text-ink/70">Address label</label>
            <input
              required
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder="Home, Office, etc."
              className="w-full rounded-lg border border-border bg-white px-4 py-2.5 text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-ink/70">Street address</label>
            <input
              required
              value={form.line1}
              onChange={(e) => setForm({ ...form, line1: e.target.value })}
              className="w-full rounded-lg border border-border bg-white px-4 py-2.5 text-ink"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm text-ink/70">City</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-lg border border-border bg-white px-4 py-2.5 text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-ink/70">Postal code</label>
              <input
                required
                value={form.postal_code}
                onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
                className="w-full rounded-lg border border-border bg-white px-4 py-2.5 text-ink"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm text-ink/70">Phone</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-border bg-white px-4 py-2.5 text-ink"
            />
          </div>
          {error && <p className="text-sm text-clay">{error}</p>}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-ink px-6 py-3 text-sm font-medium text-cream hover:bg-ink/90 disabled:opacity-60"
          >
            {isSubmitting ? "Placing order…" : "Place Order"}
          </button>
        </form>

        <div className="h-fit rounded-card border border-border bg-white p-6">
          <h2 className="mb-4 font-display text-lg text-ink">Order Summary</h2>
          <ul className="space-y-2 text-sm text-ink/70">
            {items.map((item) => (
              <li key={item.product_id} className="flex justify-between">
                <span>
                  {item.name} × {item.quantity}
                </span>
                <span>${item.line_total.toFixed(0)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between border-t border-border pt-4 font-medium text-ink">
            <span>Total</span>
            <span>${subtotal.toFixed(0)}</span>
          </div>
        </div>
      </div>
    </main>
  );
}
