"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { StatCard } from "@/components/admin/StatCard";
import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import type { Order } from "@/lib/types";

interface DayPoint {
  label: string;
  revenue: number;
  orders: number;
}

interface AnalyticsSummary {
  total_revenue: number;
  total_orders: number;
  total_customers: number;
  low_stock_count: number;
  revenue_last_7_days: DayPoint[];
}

export default function AdminDashboardPage() {
  const { token } = useAuth();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      apiRequest<AnalyticsSummary>("/admin/analytics/summary", { token }),
      apiRequest<Order[]>("/admin/orders", { token }),
    ])
      .then(([summaryData, orders]) => {
        setSummary(summaryData);
        setRecentOrders(orders.slice(0, 5));
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load dashboard data.")
      )
      .finally(() => setIsLoading(false));
  }, [token]);

  if (isLoading) return <p className="text-sm text-clay">Loading…</p>;
  if (error) return <p className="text-sm text-clay">{error}</p>;
  if (!summary) return null;

  return (
    <div>
      <h1 className="mb-6 font-display text-2xl text-ink">Dashboard</h1>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total Revenue" value={`$${summary.total_revenue.toFixed(0)}`} sublabel="All time" />
        <StatCard label="Total Orders" value={String(summary.total_orders)} sublabel="All time" />
        <StatCard label="Customers" value={String(summary.total_customers)} sublabel="Registered" />
        <StatCard
          label="Low Stock"
          value={String(summary.low_stock_count)}
          sublabel="5 units or fewer"
        />
      </div>

      <div className="mt-6 rounded-card border border-border bg-cream p-5">
        <h2 className="mb-4 font-display text-sm text-ink">Revenue — last 7 days</h2>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={summary.revenue_last_7_days}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#A7B49A" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#A7B49A" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#031678CC", fontFamily: "var(--font-body)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 12, fill: "#031678CC", fontFamily: "var(--font-body)" }} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(value: number) => [`$${value}`, "Revenue"]}
              contentStyle={{ borderRadius: 8, border: "1px solid #A7B49A", backgroundColor: "#F0F1F0", color: "#031678", fontSize: 12, fontFamily: "var(--font-body)" }}
            />
            <Area type="monotone" dataKey="revenue" stroke="#A7B49A" fill="url(#revenueFill)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-6 rounded-card border border-border bg-cream p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-sm text-ink">Recent Orders</h2>
          <Link href="/admin/orders" className="text-xs text-clay hover:underline">
            View all
          </Link>
        </div>
        {recentOrders.length === 0 ? (
          <p className="text-sm text-clay">No orders yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-clay">
                <th className="pb-2 font-normal">Order</th>
                <th className="pb-2 font-normal">Date</th>
                <th className="pb-2 font-normal">Status</th>
                <th className="pb-2 font-normal text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((o) => (
                <tr key={o._id} className="border-b border-border last:border-0">
                  <td className="py-2 text-ink">#{o._id.slice(-8)}</td>
                  <td className="py-2 text-clay">{new Date(o.created_at).toLocaleDateString()}</td>
                  <td className="py-2 capitalize text-clay">{o.status.replace("_", " ")}</td>
                  <td className="py-2 text-right text-ink">${o.total_amount.toFixed(0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
