import Link from "next/link";

import { ProductCard } from "@/components/product/ProductCard";
import { apiRequest } from "@/lib/api";
import type { ProductListResponse } from "@/lib/types";

const CATEGORY_TILES = [
  { label: "Eyeglasses", href: "/shop?category=eyeglasses" },
  { label: "Sunglasses", href: "/shop?category=sunglasses" },
  { label: "Accessories", href: "/shop?category=accessories" },
];

async function getNewArrivals() {
  try {
    return await apiRequest<ProductListResponse>("/products", {
      params: { sort: "newest", page_size: 4 },
    });
  } catch {
    return null;
  }
}

export default async function Home() {
  const newArrivals = await getNewArrivals();

  return (
    <main>
      <section className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid items-center gap-8 rounded-card bg-sand/30 p-10 md:grid-cols-2">
          <div>
            <h1 className="font-display text-4xl font-medium leading-tight text-ink md:text-5xl">
              Eyewear that completes your style.
            </h1>
            <p className="mt-4 max-w-md text-ink/70">
              A curated collection of the best eyeglasses and sunglasses
              brands, designed with distinctive quality and craftsmanship.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-sm font-medium text-cream hover:bg-ink/90"
            >
              Shop the collection
            </Link>
          </div>
          <div className="aspect-[4/3] rounded-card bg-sand/60" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-14">
        <h2 className="mb-6 font-display text-2xl text-ink">
          Shop by category
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {CATEGORY_TILES.map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="flex items-center justify-between rounded-card border border-border bg-white px-6 py-8 text-ink hover:border-ink/40"
            >
              <span className="font-display text-lg">{tile.label}</span>
              <span aria-hidden>→</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-display text-2xl text-ink">New arrivals</h2>
          <Link href="/shop?sort=newest" className="text-sm text-ink/60 hover:text-ink">
            View all
          </Link>
        </div>
        {newArrivals && newArrivals.items.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {newArrivals.items.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink/50">
            No products to show yet — run the seed script and refresh.
          </p>
        )}
      </section>
    </main>
  );
}
