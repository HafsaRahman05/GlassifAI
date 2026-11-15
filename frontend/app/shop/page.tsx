import { Pagination } from "@/components/product/Pagination";
import { ProductCard } from "@/components/product/ProductCard";
import { ShopFilters } from "@/components/product/ShopFilters";
import { apiRequest } from "@/lib/api";
import type { ProductListResponse } from "@/lib/types";

interface ShopPageProps {
  searchParams: Record<string, string | undefined>;
}

async function getProducts(searchParams: ShopPageProps["searchParams"]) {
  const page = Number(searchParams.page ?? "1");
  try {
    const data = await apiRequest<ProductListResponse>("/products", {
      params: {
        category: searchParams.category,
        frame_shape: searchParams.frame_shape,
        frame_color: searchParams.frame_color,
        gender: searchParams.gender,
        search: searchParams.search,
        sort: searchParams.sort ?? "newest",
        page,
        page_size: 12,
      },
    });
    return { ...data, error: null as string | null };
  } catch {
    return {
      items: [],
      total: 0,
      page,
      page_size: 12,
      error: "We couldn't load products right now. Please try again shortly.",
    };
  }
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const { items, total, page, page_size, error } = await getProducts(searchParams);
  const totalPages = Math.max(Math.ceil(total / page_size), 1);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="mb-8 font-display text-3xl text-ink">Shop All Eyewear</h1>

      <div className="flex flex-col gap-8 md:flex-row">
        <ShopFilters />

        <div className="flex-1">
          {error ? (
            <p className="rounded-card border border-border bg-white p-6 text-sm text-ink/60">
              {error}
            </p>
          ) : items.length === 0 ? (
            <p className="rounded-card border border-border bg-white p-6 text-sm text-ink/60">
              No products match these filters. Try clearing a filter or
              browsing all products.
            </p>
          ) : (
            <>
              <p className="mb-4 text-sm text-ink/50">{total} products</p>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                {items.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
              <Pagination page={page} totalPages={totalPages} />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
