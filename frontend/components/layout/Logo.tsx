"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { apiRequest } from "@/lib/api";

/**
 * Recreates the original design's icon: two round lenses joined by a
 * bridge, echoing the "e" and "o" of the wordmark. Wordmark text is kept
 * exactly as it appeared in the source design ("eynak onliine").
 */
export function Logo({ className = "" }: { className?: string }) {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ url: string | null }>("/site-assets/logo")
      .then((asset) => setLogoUrl(asset.url))
      .catch(() => setLogoUrl(null));
  }, []);

  return (
    <Link
      href="/"
      className={`flex flex-col items-center gap-1 ${className}`}
      aria-label="Eynak Onliine — home"
    >
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt=""
          width={40}
          height={20}
          unoptimized
          className="h-5 w-10 object-contain"
        />
      ) : (
        <svg
          width="40"
          height="20"
          viewBox="0 0 60 30"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden
        >
          <circle cx="16" cy="15" r="13" stroke="#221C15" strokeWidth="2.2" />
          <circle cx="44" cy="15" r="13" stroke="#221C15" strokeWidth="2.2" />
          <path
            d="M29 15h2M1 12l-1-2m59 2 1-2"
            stroke="#221C15"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      )}
      <span className="font-logo text-lg leading-none tracking-tight text-[#221C15]">
        eynak online
      </span>
    </Link>
  );
}
