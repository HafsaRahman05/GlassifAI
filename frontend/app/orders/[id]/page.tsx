"use client";

import { CheckCircle2, Circle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import type { Order, OrderStatus } from "@/lib/types";

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "processing", label: "Processing" },
  { key: "shipped", label: "Shipped" },
  { key: "out_for_delivery", label: "Out for Delivery" },
  { key: "delivered", label: "Delivered" },
];

export default function OrderDetailPage({ params }: { params: { id: string } }) {
  const { token, isLoading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const justConfirmed = searchParams.get("confirmed") === "1";

  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      if (!authLoading) setIsLoading(false);
      return;
    }
    apiRequest<Order>(`/orders/${params.id}`, { token })
      .then(setOrder)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load this order.")
      )
      .finally(() => setIsLoading(false));
  }, [token, authLoading, params.id]);

  if (isLoading || authLoading) {
    return <main className="mx-auto max-w-3xl px-6 py-16 text-sm text-ink/50">Loading…</main>;
  }

  if (error || !order) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16 text-center">
        <p className="text-ink/60">{error ?? "Order not found."}</p>
        <Link href="/orders" className="mt-4 inline-block text-clay hover:underline">
          Back to My Orders
        </Link>
      </main>
    );
  }

  const currentStepIndex = STEPS.findIndex((s) => s.key === order.status);

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      {justConfirmed && (
        <div className="mb-6 rounded-card border border-olive/30 bg-olive/10 p-4 text-sm text-olive">
          Your order has been placed successfully.
        </div>
      )}

      <p className="text-sm text-ink/50">Order #{order._id.slice(-8)}</p>
      <h1 className="mt-1 font-display text-3xl text-ink">Order Tracking</h1>

      <div className="mt-8 flex items-center justify-between rounded-card border border-border bg-white p-6">
        {STEPS.map((step, i) => (
          <div key={step.key} className="flex flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              {i > 0 && (
                <div
                  className={`h-0.5 flex-1 ${i <= currentStepIndex ? "bg-olive" : "bg-border"}`}
                />
              )}
              {i <= currentStepIndex ? (
                <CheckCircle2 size={22} className="shrink-0 text-olive" />
              ) : (
                <Circle size={22} className="shrink-0 text-border" />
              )}
              {i < STEPS.length - 1 && (
                <div
                  className={`h-0.5 flex-1 ${i < currentStepIndex ? "bg-olive" : "bg-border"}`}
                />
              )}
            </div>
            <p
              className={`mt-2 text-xs ${
                i <= currentStepIndex ? "font-medium text-ink" : "text-ink/40"
              }`}
            >
              {step.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-card border border-border bg-white p-5">
          <h2 className="mb-3 font-display text-sm text-ink">Items</h2>
          <ul className="space-y-2 text-sm text-ink/70">
            {order.items.map((item) => (
              <li key={item.product_id} className="flex justify-between">
                <span>
                  {item.name} × {item.quantity}
                </span>
                <span>${(item.price * item.quantity).toFixed(0)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-border pt-3 text-sm font-medium text-ink">
            <span>Total</span>
            <span>${order.total_amount.toFixed(0)}</span>
          </div>
        </div>

        <div className="rounded-card border border-border bg-white p-5">
          <h2 className="mb-3 font-display text-sm text-ink">Shipping Address</h2>
          <p className="text-sm text-ink/70">
            {order.shipping_address.label}
            <br />
            {order.shipping_address.line1}
            <br />
            {order.shipping_address.city}, {order.shipping_address.postal_code}
            <br />
            {order.shipping_address.phone}
          </p>
        </div>
      </div>
    </main>
  );
}
