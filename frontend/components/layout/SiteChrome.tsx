"use client";

import { usePathname } from "next/navigation";

import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ChatWidget } from "@/components/chat/ChatWidget";

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");
  const isTryOn = pathname === "/try-on";

  if (isAdmin) {
    // Admin routes render their own sidebar/topbar shell (see
    // app/admin/layout.tsx) — the storefront header, footer, and shopping
    // assistant don't belong in the admin dashboard.
    return <>{children}</>;
  }

  return (
    <>
      <Header />
      {children}
      {!isTryOn && <Footer />}
      {!isTryOn && <ChatWidget />}
    </>
  );
}
