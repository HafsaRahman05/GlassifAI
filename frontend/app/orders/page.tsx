"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import type { Order } from "@/lib/types";

const STATUS_LABELS: Record<Order["status"], string> = {
  processing: "Processing",
  shipped: "Shipped",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
};

export default function OrdersPage() {
  const { user, token, isLoading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    apiRequest<Order[]>("/orders", { token })
      .then(setOrders)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load your orders.")
      )
      .finally(() => setIsLoading(false));
  }, [token]);

  if (!authLoading && !user) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16 text-center">
        <h1 className="font-display text-2xl text-ink">My Orders</h1>
        <p className="mt-3 text-ink/60">
          Please{" "}
          <Link href="/login" className="text-clay hover:underline">
            log in
          </Link>{" "}
          to view your orders.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="mb-8 font-display text-3xl text-ink">My Orders</h1>
      {isLoading && <p className="text-sm text-ink/50">Loading…</p>}
      {error && <p className="text-sm text-clay">{error}</p>}
      {!isLoading && !error && orders.length === 0 && (
        <p className="text-ink/60">
          You haven&apos;t placed any orders yet.{" "}
          <Link href="/shop" className="text-clay hover:underline">
            Start shopping
          </Link>
          .
        </p>
      )}
      <div className="space-y-4">
        {orders.map((order) => (
          <Link
            key={order._id}
            href={`/orders/${order._id}`}
            className="block rounded-card border border-border bg-white p-5 hover:border-ink/40"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-display text-ink">Order #{order._id.slice(-8)}</p>
                <p className="text-sm text-ink/50">
                  {new Date(order.created_at).toLocaleDateString()} ·{" "}
                  {order.items.length} item{order.items.length !== 1 ? "s" : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="font-medium text-ink">${order.total_amount.toFixed(0)}</p>
                <p className="text-sm text-olive">{STATUS_LABELS[order.status]}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
