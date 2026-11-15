"use client";

import { useEffect, useState } from "react";

import { ProductForm } from "@/components/admin/ProductForm";
import { apiRequest, ApiError } from "@/lib/api";
import type { Product } from "@/lib/types";

export default function EditProductPage({ params }: { params: { id: string } }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    apiRequest<Product>(`/products/${params.id}`)
      .then(setProduct)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load product."))
      .finally(() => setIsLoading(false));
  }, [params.id]);

  return (
    <div>
      <h1 className="mb-6 font-display text-2xl text-ink">Edit Product</h1>
      {isLoading && <p className="text-sm text-ink/50">Loading…</p>}
      {error && <p className="text-sm text-clay">{error}</p>}
      {product && <ProductForm product={product} />}
    </div>
  );
}
