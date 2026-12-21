import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductCard } from "@/components/product/ProductCard";
import { AddToCartControls } from "@/components/product/AddToCartControls";
import { ReviewsSection } from "@/components/product/ReviewsSection";
import { ModelPreview } from "@/components/product/ModelPreview";
import { apiRequest, ApiError } from "@/lib/api";
import type { Product, ProductListResponse } from "@/lib/types";

async function getProduct(id: string): Promise<Product | null> {
  try {
    return await apiRequest<Product>(`/products/${id}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

async function getRelated(product: Product): Promise<Product[]> {
  try {
    const data = await apiRequest<ProductListResponse>("/products", {
      params: { frame_shape: product.frame_shape, page_size: 4 },
    });
    return data.items.filter((p) => p._id !== product._id);
  } catch {
    return [];
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const product = await getProduct(params.id);
  if (!product) notFound();

  const related = await getRelated(product);
  const hasDiscount =
    product.discount_price !== null && product.discount_price < product.price;

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <p className="mb-6 text-sm text-ink/50">
        <Link href="/shop" className="hover:text-ink">
          Shop
        </Link>{" "}
        / <span className="text-ink/70">{product.name}</span>
      </p>

      <div className="grid gap-10 md:grid-cols-2">
        <div className="space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-card border border-border bg-white">
            {product.tryon_model_url ? (
              <ModelPreview
                url={product.tryon_model_url}
                label={product.name}
                className="h-full w-full"
              />
            ) : product.image_urls[0] ? (
              <Image
                src={product.image_urls[0]}
                alt={product.name}
                fill
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-ink/40">
                No image yet
              </div>
            )}
          </div>
          {product.image_urls.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.image_urls.slice(1, 5).map((url) => (
                <div
                  key={url}
                  className="relative aspect-square overflow-hidden rounded-card border border-border bg-white"
                >
                  <Image src={url} alt={product.name} fill className="object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-ink/50">
            {product.brand}
          </p>
          <h1 className="mt-1 font-display text-3xl text-ink">{product.name}</h1>

          {product.rating_count > 0 && (
            <p className="mt-2 text-sm text-ink/60">
              ★ {product.rating_avg.toFixed(1)} ({product.rating_count} reviews)
            </p>
          )}

          <div className="mt-4 flex items-baseline gap-3">
            {hasDiscount ? (
              <>
                <span className="text-2xl font-medium text-ink">
                  ${(product.discount_price as number).toFixed(0)}
                </span>
                <span className="text-lg text-ink/40 line-through">
                  ${product.price.toFixed(0)}
                </span>
              </>
            ) : (
              <span className="text-2xl font-medium text-ink">
                ${product.price.toFixed(0)}
              </span>
            )}
          </div>

          <p className="mt-2 text-sm">
            {product.stock > 0 ? (
              <span className="text-olive">In stock</span>
            ) : (
              <span className="text-clay">Out of stock</span>
            )}
          </p>

          <p className="mt-6 text-ink/70">{product.description}</p>

          <dl className="mt-6 grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-ink/50">Frame shape</dt>
            <dd className="text-ink">{product.frame_shape.replace("_", " ")}</dd>
            <dt className="text-ink/50">Frame color</dt>
            <dd className="text-ink">{product.frame_color}</dd>
            <dt className="text-ink/50">Material</dt>
            <dd className="text-ink">{product.material}</dd>
            <dt className="text-ink/50">Style</dt>
            <dd className="text-ink">{product.style}</dd>
          </dl>

          <div className="mt-8">
            <AddToCartControls product={product} />
          </div>

          {(product.tryon_image_url || product.tryon_model_url) && (
            <Link
              href={`/try-on?product=${product._id}`}
              className="mt-3 block text-center text-sm text-clay hover:underline"
            >
              Try these on with your camera →
            </Link>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 font-display text-2xl text-ink">
            Similar products
          </h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      <ReviewsSection productId={product._id} />
    </main>
  );
}