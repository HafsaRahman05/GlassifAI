"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { useAuth } from "@/context/AuthContext";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  // This is a UX guard only — it hides the dashboard and redirects
  // non-admins. The actual security boundary is server-side: every
  // /admin/* backend route requires get_current_admin, which is what
  // really prevents a non-admin from reading or changing admin data.
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && (!user || user.role !== "admin")) {
      router.replace("/");
    }
  }, [isLoading, user, router]);

  if (isLoading || !user || user.role !== "admin") {
    return (
      <div className="flex h-screen items-center justify-center bg-cream text-sm text-ink/50">
        {isLoading ? "Loading…" : "Redirecting…"}
      </div>
    );
  }

  return (
    <div className="flex bg-cream">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto p-8">{children}</main>
    </div>
  );
}
