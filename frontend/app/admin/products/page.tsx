"use client";

import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import type { Product, ProductListResponse } from "@/lib/types";

export default function AdminProductsPage() {
  const { token } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function load() {
    apiRequest<ProductListResponse>("/products", { params: { page_size: 48 } })
      .then((data) => setProducts(data.items))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load products."))
      .finally(() => setIsLoading(false));
  }

  useEffect(load, []);

  async function handleDelete(product: Product) {
    if (!confirm(`Delete "${product.name}"? This can't be undone.`)) return;
    setDeletingId(product._id);
    try {
      await apiRequest(`/products/${product._id}`, { method: "DELETE", token });
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Could not delete product.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-2xl text-ink">Products</h1>
        <Link
          href="/admin/products/new"
          className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm text-cream hover:bg-ink/90"
        >
          <Plus size={16} /> Add Product
        </Link>
      </div>

      {isLoading && <p className="text-sm text-ink/50">Loading…</p>}
      {error && <p className="text-sm text-clay">{error}</p>}

      {!isLoading && !error && (
        <div className="overflow-x-auto rounded-card border border-border bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-cream text-left text-ink/60">
                <th className="px-4 py-3 font-normal">Product</th>
                <th className="px-4 py-3 font-normal">Category</th>
                <th className="px-4 py-3 font-normal">Price</th>
                <th className="px-4 py-3 font-normal">Stock</th>
                <th className="px-4 py-3 font-normal">Status</th>
                <th className="px-4 py-3 font-normal text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p._id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 text-ink">{p.name}</td>
                  <td className="px-4 py-3 capitalize text-ink/60">{p.category}</td>
                  <td className="px-4 py-3 text-ink/60">${p.price.toFixed(0)}</td>
                  <td className="px-4 py-3 text-ink/60">{p.stock}</td>
                  <td className="px-4 py-3">
                    {p.stock === 0 ? (
                      <span className="text-clay">Out of stock</span>
                    ) : p.stock <= 5 ? (
                      <span className="text-clay">Low stock</span>
                    ) : (
                      <span className="text-olive">In stock</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/products/${p._id}/edit`}
                      className="mr-3 text-xs text-clay hover:underline"
                    >
                      Edit
                    </Link>
                    <button
                      onClick={() => handleDelete(p)}
                      disabled={deletingId === p._id}
                      className="text-ink/40 hover:text-clay disabled:opacity-40"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
