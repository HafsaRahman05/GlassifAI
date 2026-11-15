"use client";

import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";

interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  order_count: number;
  total_spent: number;
}

export default function AdminCustomersPage() {
  const { token } = useAuth();
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiRequest<CustomerSummary[]>("/admin/customers", { token })
      .then(setCustomers)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load customers."))
      .finally(() => setIsLoading(false));
  }, [token]);

  return (
    <div>
      <h1 className="mb-6 font-display text-2xl text-ink">Customers</h1>

      {isLoading && <p className="text-sm text-ink/50">Loading…</p>}
      {error && <p className="text-sm text-clay">{error}</p>}
      {!isLoading && !error && customers.length === 0 && (
        <p className="text-sm text-ink/50">No customers have registered yet.</p>
      )}

      {customers.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-border bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-cream text-left text-ink/60">
                <th className="px-4 py-3 font-normal">Name</th>
                <th className="px-4 py-3 font-normal">Email</th>
                <th className="px-4 py-3 font-normal">Orders</th>
                <th className="px-4 py-3 font-normal">Total Spent</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 text-ink">{c.name}</td>
                  <td className="px-4 py-3 text-ink/60">{c.email}</td>
                  <td className="px-4 py-3 text-ink/60">{c.order_count}</td>
                  <td className="px-4 py-3 text-ink/60">${c.total_spent.toFixed(0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
