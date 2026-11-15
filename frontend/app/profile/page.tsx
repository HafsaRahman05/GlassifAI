"use client";

import { Heart, Receipt, User } from "lucide-react";
import Link from "next/link";

import { useAuth } from "@/context/AuthContext";

export default function ProfilePage() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <main className="mx-auto max-w-2xl px-6 py-16 text-sm text-ink/50">Loading…</main>;
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16 text-center">
        <h1 className="font-display text-2xl text-ink">Profile</h1>
        <p className="mt-3 text-ink/60">
          Please{" "}
          <Link href="/login" className="text-clay hover:underline">
            log in
          </Link>{" "}
          to view your profile.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="mb-8 font-display text-3xl text-ink">Your Profile</h1>

      <div className="rounded-card border border-border bg-white p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-cream">
            <User size={22} className="text-ink/60" />
          </div>
          <div>
            <p className="font-display text-lg text-ink">{user.name}</p>
            <p className="text-sm text-ink/60">{user.email}</p>
          </div>
        </div>

        {user.addresses.length > 0 && (
          <div className="mt-6 border-t border-border pt-6">
            <h2 className="mb-3 font-display text-sm text-ink">Saved Addresses</h2>
            <div className="space-y-3">
              {user.addresses.map((addr, i) => (
                <div key={i} className="rounded-lg border border-border p-3 text-sm text-ink/70">
                  <p className="font-medium text-ink">{addr.label}</p>
                  <p>{addr.line1}</p>
                  <p>
                    {addr.city}, {addr.postal_code}
                  </p>
                  <p>{addr.phone}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Link
          href="/orders"
          className="flex items-center gap-3 rounded-card border border-border bg-white p-5 hover:border-ink/40"
        >
          <Receipt size={18} className="text-ink/50" />
          <span className="text-sm text-ink">My Orders</span>
        </Link>
        <Link
          href="/wishlist"
          className="flex items-center gap-3 rounded-card border border-border bg-white p-5 hover:border-ink/40"
        >
          <Heart size={18} className="text-ink/50" />
          <span className="text-sm text-ink">Wishlist</span>
        </Link>
      </div>
    </main>
  );
}
