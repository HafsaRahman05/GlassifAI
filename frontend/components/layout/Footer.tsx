import Link from "next/link";
import { Logo } from "@/components/layout/Logo";

const COLUMNS = [
  {
    title: "Customer Service",
    links: [
      { href: "/faq", label: "FAQs" },
      { href: "/shipping", label: "Shipping Guide" },
      { href: "/returns", label: "Return Policy" },
      { href: "/orders", label: "Track Order" },
    ],
  },
  {
    title: "Quick Links",
    links: [
      { href: "/about", label: "About Us" },
      { href: "/contact", label: "Contact Us" },
      { href: "/blog", label: "Blog" },
    ],
  },
  {
    title: "Categories",
    links: [
      { href: "/shop?category=eyeglasses", label: "Eyeglasses" },
      { href: "/shop?category=sunglasses", label: "Sunglasses" },
      { href: "/shop?sort=newest", label: "New Arrivals" },
      { href: "/shop?category=accessories", label: "Accessories" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border bg-cream">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-6 py-12 md:grid-cols-4">
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h3 className="mb-3 font-display text-sm font-medium text-ink">
              {col.title}
            </h3>
            <ul className="space-y-2">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-ink/70 hover:text-ink"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <Logo className="items-start" />
          <p className="mt-3 text-sm text-ink/70">
            Online eyewear, chosen for a better view — quality and authenticity
            you can trust.
          </p>
        </div>
      </div>
    </footer>
  );
}
