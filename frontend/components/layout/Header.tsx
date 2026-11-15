"use client";

import { Heart, Menu, ShoppingBag, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { Logo } from "@/components/layout/Logo";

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
    <header className="border-b border-border bg-cream">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <Link href="/cart" aria-label="Cart" className="relative text-ink/80 hover:text-ink">
            <ShoppingBag size={20} />
            {itemCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-clay text-[10px] text-cream">
                {itemCount}
              </span>
            )}
          </Link>
          <Link href="/wishlist" aria-label="Wishlist" className="text-ink/80 hover:text-ink">
            <Heart size={20} />
          </Link>
          {user ? (
            <div className="flex items-center gap-2">
              {user.role === "admin" && (
                <Link href="/admin" className="text-sm text-clay hover:underline">
                  Admin
                </Link>
              )}
              <Link
                href="/orders"
                className="text-sm text-ink/70 hover:text-ink"
              >
                My Orders
              </Link>
              <Link href="/profile" className="rounded-full border border-border bg-white px-4 py-2 text-sm text-ink/80 hover:text-ink">
                {user.name.split(" ")[0]}
              </Link>
              <button
                onClick={logout}
                className="text-sm text-ink/50 hover:text-ink"
              >
                Log out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-sm text-ink/80 hover:text-ink"
            >
              <User size={16} />
              Log in
            </Link>
          )}
        </div>

        <Logo />

        <button
          className="rounded-lg bg-ink p-2 text-cream md:hidden"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          <Menu size={18} />
        </button>

        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-ink/80 hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      {menuOpen && (
        <nav className="flex flex-col gap-3 border-t border-border px-6 py-4 md:hidden">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-ink/80 hover:text-ink"
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
