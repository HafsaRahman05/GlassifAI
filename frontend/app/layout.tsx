import type { Metadata } from "next";
import { Bodoni_Moda, DM_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";

import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { SiteChrome } from "@/components/layout/SiteChrome";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500"],
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700"],
});

const logoFont = Bodoni_Moda({
  subsets: ["latin"],
  variable: "--font-logo",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "GlassifAI — Eyewear, seen clearly",
  description:
    "Shop glasses, try them on with your camera, and get styling advice powered by AI.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${playfair.variable} ${dmSans.variable} ${logoFont.variable} font-sans bg-cream text-body antialiased`}>
        <AuthProvider>
          <CartProvider>
            <SiteChrome>{children}</SiteChrome>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}