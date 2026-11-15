"use client";

import Image from "next/image";
import Link from "next/link";

import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

export default function CartPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { items, subtotal, isLoading, error, updateQuantity, removeItem } = useCart();

  if (!authLoading && !user) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16 text-center">
        <h1 className="font-display text-2xl text-ink">Your cart</h1>
        <p className="mt-3 text-ink/60">
          Please{" "}
          <Link href="/login" className="text-clay hover:underline">
            log in
          </Link>{" "}
          to view your cart.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="mb-8 font-display text-3xl text-ink">Shopping Cart</h1>

      {isLoading && <p className="text-sm text-ink/50">Loading your cart…</p>}
      {error && <p className="text-sm text-clay">{error}</p>}

      {!isLoading && !error && items.length === 0 && (
        <div className="rounded-card border border-border bg-white p-10 text-center">
          <p className="text-ink/60">Your cart is empty.</p>
          <Link
            href="/shop"
            className="mt-4 inline-block rounded-full bg-ink px-6 py-2.5 text-sm text-cream hover:bg-ink/90"
          >
            Continue shopping
          </Link>
        </div>
      )}

      {items.length > 0 && (
        <div className="grid gap-8 md:grid-cols-3">
          <div className="space-y-4 md:col-span-2">
            {items.map((item) => (
              <div
                key={item.product_id}
                className="flex gap-4 rounded-card border border-border bg-white p-4"
              >
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-cream">
                  {item.image_url && (
                    <Image src={item.image_url} alt={item.name} fill className="object-cover" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="font-display text-ink">{item.name}</p>
                  <p className="text-sm text-ink/50">${item.unit_price.toFixed(0)} each</p>
                  {!item.in_stock && (
                    <p className="mt-1 text-xs font-medium text-clay">
                      Requested quantity exceeds available stock.
                    </p>
                  )}
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex items-center rounded-full border border-border">
                      <button
                        className="px-3 py-1 text-ink/70"
                        onClick={() =>
                          updateQuantity(item.product_id, Math.max(1, item.quantity - 1))
                        }
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-sm">{item.quantity}</span>
                      <button
                        className="px-3 py-1 text-ink/70"
                        onClick={() => updateQuantity(item.product_id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <button
                      onClick={() => removeItem(item.product_id)}
                      className="text-sm text-clay hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <p className="font-medium text-ink">${item.line_total.toFixed(0)}</p>
              </div>
            ))}
          </div>

          <div className="h-fit rounded-card border border-border bg-white p-6">
            <h2 className="mb-4 font-display text-lg text-ink">Order Summary</h2>
            <div className="flex justify-between text-sm text-ink/70">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(0)}</span>
            </div>
            <div className="mt-1 flex justify-between text-sm text-ink/70">
              <span>Shipping</span>
              <span>Free</span>
            </div>
            <div className="mt-4 flex justify-between border-t border-border pt-4 font-medium text-ink">
              <span>Total</span>
              <span>${subtotal.toFixed(0)}</span>
            </div>
            <Link
              href="/checkout"
              className="mt-6 block rounded-full bg-ink px-6 py-3 text-center text-sm font-medium text-cream hover:bg-ink/90"
            >
              Proceed to Checkout
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
