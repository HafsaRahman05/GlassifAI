import Link from "next/link";

import { ProductCard } from "@/components/product/ProductCard";
import { apiRequest } from "@/lib/api";
import type { ProductListResponse } from "@/lib/types";

const CATEGORY_TILES = [
  {
    code: "01 // OPTICAL",
    label: "Eyeglasses",
    href: "/shop?category=eyeglasses",
  },
  {
    code: "02 // SOLAR",
    label: "Sunglasses",
    href: "/shop?category=sunglasses",
  },
  {
    code: "03 // ATELIER",
    label: "Accessories",
    href: "/shop?category=accessories",
  },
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

async function getHomepageHeroUrl() {
  try {
    const asset = await apiRequest<{ url: string | null }>("/site-assets/homepage-hero");
    return asset.url;
  } catch {
    return null;
  }
}

export default async function Home() {
  const [newArrivals, heroImageUrl] = await Promise.all([
    getNewArrivals(),
    getHomepageHeroUrl(),
  ]);

  return (
    <main className="bg-[#F8F9FA] text-[#0B1325]">
      {/* ================= HERO SECTION ================= */}
      <section
        className="relative -mt-24 min-h-[88vh] w-full overflow-hidden border-b border-[#D5DEEC] bg-[#F4F1EA] bg-cover bg-center pt-24"
        style={
          heroImageUrl
            ? { backgroundImage: `url("${heroImageUrl}")` }
            : undefined
        }
      >
        <div className="relative z-10 mx-auto flex min-h-[calc(88vh-6rem)] max-w-[1400px] flex-col justify-between px-6 pb-8 pt-12 md:px-16 md:pt-20">
          {/* Main Left Editorial Copy */}
          <div className="max-w-xl">
            <h1 className="font-display text-[44px] font-semibold uppercase leading-[1.05] tracking-[-0.03em] text-[#0B1325] sm:text-[60px] lg:text-[74px]">
              SEE THINGS
              <br />
              DIFFERENTLY.
            </h1>

            <p className="mt-6 max-w-[380px] font-sans text-base leading-relaxed text-[#0B1325]/80 md:text-[18px]">
              A smarter perspective on finding eyewear that feels like you.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href="/try-on"
                className="group inline-flex items-center gap-3 rounded-full bg-[#0B1325] px-7 py-3.5 font-sans text-sm font-medium text-white shadow-[0_12px_28px_rgba(11,19,37,0.22)] transition-all duration-300 hover:bg-[#2554D7]"
              >
                <span>Find Your Perspective</span>
                <span
                  aria-hidden
                  className="transition-transform duration-300 group-hover:translate-x-1"
                >
                  →
                </span>
              </Link>
            </div>
          </div>

          {/* Bottom Technical Spec Metadata Strip (Matches Reference Image) */}
          {/* <div className="mt-16 flex flex-wrap items-center justify-between gap-4 pt-6 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0B1325]/70">
            <span>[SPATIAL OPTICS // 2026 EDITION]</span>
            <span>[INTUITIVE PERSPECTIVE // 2026 EDITION]</span>
          </div> */}
        </div>
      </section>

      {/* ================= SHOP BY CATEGORY ================= */}
      <section className="mx-auto max-w-[1400px] px-6 py-16 md:px-16">
        <div className="mb-8 flex items-end justify-between border-b border-[#D5DEEC] pb-4">
          <div>
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-[#556480]">
              CURATED ARCHIVE
            </p>
            <h2 className="mt-1 font-display text-3xl font-medium tracking-[-0.02em] text-[#0B1325] md:text-4xl">
              Shop by Category
            </h2>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {CATEGORY_TILES.map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="group flex flex-col justify-between rounded-[4px] border border-[#D5DEEC] bg-white p-7 transition-colors hover:border-[#2554D7] hover:bg-[#EAF0F9]/40"
            >
              <span className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-[#556480]">
                {tile.code}
              </span>
              <div className="mt-8 flex items-center justify-between">
                <span className="font-display text-2xl font-medium text-[#0B1325]">
                  {tile.label}
                </span>
                <span
                  aria-hidden
                  className="text-lg text-[#0B1325] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#2554D7]"
                >
                  →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ================= NEW ARRIVALS ================= */}
      <section className="mx-auto max-w-[1400px] px-6 pb-20 md:px-16">
        <div className="mb-8 flex items-end justify-between border-b border-[#D5DEEC] pb-4">
          <div>
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-[#556480]">
              LATEST RELEASES
            </p>
            <h2 className="mt-1 font-display text-3xl font-medium tracking-[-0.02em] text-[#0B1325] md:text-4xl">
              New Arrivals
            </h2>
          </div>
          <Link
            href="/shop?sort=newest"
            className="font-sans text-xs font-bold uppercase tracking-[0.12em] text-[#0B1325] hover:text-[#2554D7]"
          >
            View All →
          </Link>
        </div>

        {newArrivals && newArrivals.items.length > 0 ? (
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {newArrivals.items.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-[4px] border border-[#D5DEEC] bg-[#F4F1EA] p-8 text-center">
            <p className="font-sans text-sm text-[#556480]">
              No products to show yet — run the seed script and refresh.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}