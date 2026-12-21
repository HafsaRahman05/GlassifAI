"use client";

import { Heart, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Logo } from "@/components/layout/Logo";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

const NAV_LINKS = [
  { href: "/shop", label: "Shop" },
  { href: "/shop?category=eyeglasses", label: "Eyeglasses" },
  { href: "/shop?category=sunglasses", label: "Sunglasses" },
  { href: "/try-on", label: "Virtual Try-On" },
];

export function Header() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="relative z-30 w-full bg-transparent text-ink">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-6 md:px-16">
        {/* Left: Brand Logo */}
        <div className="flex items-center">
          <Logo />
        </div>

        {/* Center: Clean Uppercase Nav */}
        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="font-sans text-[12px] font-medium uppercase tracking-[0.14em] text-ink/85 transition-colors hover:text-clay"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right: Minimal Icons & Auth */}
        <div className="flex items-center gap-5">
          <Link
            href="/shop?focus=search"
            aria-label="Search"
            className="text-ink/85 transition-colors hover:text-clay"
          >
            <Search size={19} strokeWidth={1.75} />
          </Link>

          <Link
            href="/wishlist"
            aria-label="Wishlist"
            className="text-ink/85 transition-colors hover:text-clay"
          >
            <Heart size={19} strokeWidth={1.75} />
          </Link>

          <Link
            href="/cart"
            aria-label="Cart"
            className="relative text-ink/85 transition-colors hover:text-clay"
          >
            <ShoppingBag size={19} strokeWidth={1.75} />
            {itemCount > 0 && (
              <span className="absolute -right-2 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-ink text-[10px] font-semibold text-cream">
                {itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="hidden items-center gap-3 border-l border-border pl-4 md:flex">
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className="text-[11px] font-bold uppercase tracking-wider text-clay hover:underline"
                >
                  Admin
                </Link>
              )}
              <Link
                href="/profile"
                className="rounded-full border border-border bg-cream/80 px-3.5 py-1.5 text-xs font-medium text-ink backdrop-blur-sm hover:border-ink"
              >
                {user.name.split(" ")[0]}
              </Link>
              <button
                onClick={logout}
                className="text-xs text-clay hover:text-ink"
              >
                Out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              aria-label="Account"
              className="hidden items-center gap-1.5 rounded-full border border-border bg-cream/70 px-3.5 py-1.5 text-xs font-medium text-ink backdrop-blur-sm transition hover:border-ink md:flex"
            >
              <User size={14} />
              <span>Sign in</span>
            </Link>
          )}

          {/* Mobile Hamburger */}
          <button
            className="rounded p-1.5 text-ink md:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {menuOpen && (
        <nav className="flex flex-col gap-4 border-b border-border bg-cream/95 px-6 py-6 backdrop-blur-md md:hidden">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-xs font-semibold uppercase tracking-[0.14em] text-ink"
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-2 border-t border-border pt-4">
            {user ? (
              <div className="flex items-center justify-between">
                <Link
                  href="/profile"
                  className="text-sm font-medium text-ink"
                  onClick={() => setMenuOpen(false)}
                >
                  {user.name} ({user.role})
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                  }}
                  className="text-xs text-clay"
                >
                  Log out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-block rounded-full bg-ink px-5 py-2 text-xs font-medium text-cream"
                onClick={() => setMenuOpen(false)}
              >
                Log in
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}