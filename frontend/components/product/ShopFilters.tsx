"use client";

import { useRouter, useSearchParams } from "next/navigation";

const FRAME_SHAPES = ["round", "square", "rectangle", "oval", "cat_eye", "aviator"];
const FRAME_COLORS = ["black", "gold", "silver", "brown", "tortoise", "rose", "clear", "gunmetal", "amber"];
const CATEGORIES = ["eyeglasses", "sunglasses", "accessories"];

function label(value: string): string {
  return value
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

export function ShopFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete("page");
    router.push(`/shop?${params.toString()}`);
  }

  function isActive(key: string, value: string) {
    return searchParams.get(key) === value;
  }

  return (
    <aside className="w-full shrink-0 space-y-6 md:w-64">
      <div>
        <h3 className="mb-2 font-display text-sm text-ink">Category</h3>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => updateParam("category", isActive("category", c) ? null : c)}
              className={`rounded-full border px-3 py-1 text-xs ${
                isActive("category", c)
                  ? "border-ink bg-ink text-cream"
                  : "border-border text-ink/70"
              }`}
            >
              {label(c)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-display text-sm text-ink">Frame shape</h3>
        <div className="flex flex-wrap gap-2">
          {FRAME_SHAPES.map((shape) => (
            <button
              key={shape}
              onClick={() =>
                updateParam("frame_shape", isActive("frame_shape", shape) ? null : shape)
              }
              className={`rounded-full border px-3 py-1 text-xs ${
                isActive("frame_shape", shape)
                  ? "border-ink bg-ink text-cream"
                  : "border-border text-ink/70"
              }`}
            >
              {label(shape)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-display text-sm text-ink">Frame color</h3>
        <div className="flex flex-wrap gap-2">
          {FRAME_COLORS.map((color) => (
            <button
              key={color}
              onClick={() =>
                updateParam("frame_color", isActive("frame_color", color) ? null : color)
              }
              className={`rounded-full border px-3 py-1 text-xs ${
                isActive("frame_color", color)
                  ? "border-ink bg-ink text-cream"
                  : "border-border text-ink/70"
              }`}
            >
              {label(color)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-display text-sm text-ink">Sort by</h3>
        <select
          className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink"
          value={searchParams.get("sort") ?? "newest"}
          onChange={(e) => updateParam("sort", e.target.value)}
        >
          <option value="newest">Newest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="rating">Top Rated</option>
        </select>
      </div>

      <button
        onClick={() => router.push("/shop")}
        className="text-sm text-clay hover:underline"
      >
        Clear all filters
      </button>
    </aside>
  );
}
