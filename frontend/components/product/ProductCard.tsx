import Image from "next/image";
import Link from "next/link";

import type { Product } from "@/lib/types";

function formatPrice(value: number): string {
  return `$${value.toFixed(0)}`;
}

export function ProductCard({ product }: { product: Product }) {
  const hasDiscount =
    product.discount_price !== null && product.discount_price < product.price;
  const image = product.image_urls[0];

  return (
    <Link
      href={`/products/${product._id}`}
      className="group block overflow-hidden rounded-card border border-border bg-white"
    >
      <div className="relative aspect-square bg-cream">
        {image ? (
          <Image
            src={image}
            alt={product.name}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-ink/40">
            No image yet
          </div>
        )}
      </div>
      <div className="space-y-1 p-4">
        <p className="text-xs uppercase tracking-wide text-ink/50">
          {product.brand}
        </p>
        <h3 className="font-display text-base text-ink">{product.name}</h3>
        <div className="flex items-center gap-2 pt-1">
          {hasDiscount ? (
            <>
              <span className="font-medium text-ink">
                {formatPrice(product.discount_price as number)}
              </span>
              <span className="text-sm text-ink/40 line-through">
                {formatPrice(product.price)}
              </span>
            </>
          ) : (
            <span className="font-medium text-ink">
              {formatPrice(product.price)}
            </span>
          )}
        </div>
        {product.stock === 0 && (
          <p className="pt-1 text-xs font-medium text-clay">Out of stock</p>
        )}
      </div>
    </Link>
  );
}
