"use client";

import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import type { Order, OrderStatus } from "@/lib/types";

const STATUS_SEQUENCE: OrderStatus[] = ["processing", "shipped", "out_for_delivery", "delivered"];
const TABS: { value: OrderStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
];

export default function AdminOrdersPage() {
  const { token } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  function load() {
    if (!token) return;
    setIsLoading(true);
    apiRequest<Order[]>("/admin/orders", {
      token,
      params: filter === "all" ? undefined : { status: filter },
    })
      .then(setOrders)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load orders."))
      .finally(() => setIsLoading(false));
  }

  useEffect(load, [token, filter]);

  async function advanceStatus(order: Order) {
    const currentIndex = STATUS_SEQUENCE.indexOf(order.status);
    const next = STATUS_SEQUENCE[currentIndex + 1];
    if (!next) return;

    setUpdatingId(order._id);
    try {
      await apiRequest(`/orders/${order._id}/status`, {
        method: "PATCH",
        token,
        body: { status: next },
      });
      load();
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Could not update order status.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div>
      <h1 className="mb-6 font-display text-2xl text-ink">Orders</h1>

      <div className="mb-4 flex gap-2 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setFilter(tab.value)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm ${
              filter === tab.value ? "border-ink bg-ink text-cream" : "border-border text-ink/70"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading && <p className="text-sm text-ink/50">Loading…</p>}
      {error && <p className="text-sm text-clay">{error}</p>}

      {!isLoading && !error && orders.length === 0 && (
        <p className="text-sm text-ink/50">No orders in this category.</p>
      )}

      {!isLoading && orders.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-border bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-cream text-left text-ink/60">
                <th className="px-4 py-3 font-normal">Order</th>
                <th className="px-4 py-3 font-normal">Date</th>
                <th className="px-4 py-3 font-normal">Items</th>
                <th className="px-4 py-3 font-normal">Total</th>
                <th className="px-4 py-3 font-normal">Status</th>
                <th className="px-4 py-3 font-normal text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const nextStatus = STATUS_SEQUENCE[STATUS_SEQUENCE.indexOf(o.status) + 1];
                return (
                  <tr key={o._id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 text-ink">#{o._id.slice(-8)}</td>
                    <td className="px-4 py-3 text-ink/60">
                      {new Date(o.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-ink/60">{o.items.length}</td>
                    <td className="px-4 py-3 text-ink/60">${o.total_amount.toFixed(0)}</td>
                    <td className="px-4 py-3 capitalize text-ink">{o.status.replace("_", " ")}</td>
                    <td className="px-4 py-3 text-right">
                      {nextStatus ? (
                        <button
                          onClick={() => advanceStatus(o)}
                          disabled={updatingId === o._id}
                          className="rounded-full border border-border px-3 py-1 text-xs text-ink/70 hover:border-ink/40 disabled:opacity-40"
                        >
                          Mark as {nextStatus.replace("_", " ")}
                        </button>
                      ) : (
                        <span className="text-xs text-olive">Complete</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
