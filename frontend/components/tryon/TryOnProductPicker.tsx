"use client";

import Image from "next/image";

import type { Product } from "@/lib/types";

export function TryOnProductPicker({
  products,
  selectedId,
  onSelect,
}: {
  products: Product[];
  selectedId: string | null;
  onSelect: (product: Product) => void;
}) {
  if (products.length === 0) {
    return (
      <p className="text-sm text-ink/50">
        No products have a try-on image yet. Add one via the admin panel or
        the seed data.
      </p>
    );
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {products.map((p) => (
        <button
          key={p._id}
          onClick={() => onSelect(p)}
          className={`flex shrink-0 flex-col items-center gap-1 rounded-lg border p-2 ${
            selectedId === p._id ? "border-ink" : "border-border"
          }`}
        >
          <div className="relative h-14 w-14 overflow-hidden rounded bg-cream">
            {p.image_urls[0] && (
              <Image src={p.image_urls[0]} alt={p.name} fill className="object-cover" />
            )}
          </div>
          <span className="max-w-[70px] truncate text-xs text-ink/70">{p.name}</span>
        </button>
      ))}
    </div>
  );
}
