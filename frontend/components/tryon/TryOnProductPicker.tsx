"use client";

import Image from "next/image";

import { ModelPreview } from "@/components/product/ModelPreview";
import type { Product } from "@/lib/types";

export function TryOnProductPicker({
  products,
  selectedId,
  onSelect,
  overlay = false,
}: {
  products: Product[];
  selectedId: string | null;
  onSelect: (product: Product) => void;
  overlay?: boolean;
}) {
  if (products.length === 0) {
    return (
      <p className="text-sm text-clay">
        No products have a try-on image yet. Add one via the admin panel or
        the seed data.
      </p>
    );
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {products.map((p) => (
        <button
          key={p._id}
          onClick={() => onSelect(p)}
          className={`flex shrink-0 flex-col items-center gap-1 rounded-lg border p-2 transition ${
            overlay
              ? selectedId === p._id
                ? "border-white bg-white/20"
                : "border-white/25 bg-black/20 hover:border-white/60"
              : selectedId === p._id
                ? "border-ink"
                : "border-border"
          }`}
        >
          <div className={`relative h-14 w-14 overflow-hidden rounded ${overlay ? "bg-white/10" : "bg-cream"}`}>
            {p.image_urls[0] ? (
              <Image src={p.image_urls[0]} alt={p.name} fill className="object-cover" />
            ) : p.tryon_model_url ? (
              <ModelPreview
                url={p.tryon_model_url}
                label={p.name}
                className="h-full w-full"
                interactive={false}
                lazy
              />
            ) : null}
          </div>
          <span className={`max-w-[70px] truncate text-xs ${overlay ? "text-white/90" : "text-clay"}`}>{p.name}</span>
        </button>
      ))}
    </div>
  );
}
