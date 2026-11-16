"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import { apiRequest, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function SiteImagesPage() {
  const { token } = useAuth();
  const [heroUrl, setHeroUrl] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    apiRequest<{ url: string | null }>("/site-assets/homepage-hero")
      .then((asset) => setHeroUrl(asset.url))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load site images.")
      )
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    apiRequest<{ url: string | null }>("/site-assets/logo")
      .then((asset) => setLogoUrl(asset.url))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load site images.")
      );
  }, []);

  async function handleUpload(file: File | undefined, assetType: "hero" | "logo") {
    if (!file) return;
    setError(null);
    setIsUploading(true);

    const formData = new FormData();
    formData.append("file", file);
    try {
      const endpoint =
        assetType === "hero"
          ? "/admin/site-assets/homepage-hero"
          : "/admin/site-assets/logo";
      const asset = await apiRequest<{ secure_url: string }>(
        endpoint,
        { method: "POST", token, body: formData }
      );
      if (assetType === "hero") setHeroUrl(asset.secure_url);
      else setLogoUrl(asset.secure_url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not upload the hero image.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 font-display text-2xl text-ink">Site Images</h1>
      <section className="rounded-card border border-border bg-white p-5">
        <h2 className="mb-2 font-display text-sm text-ink">Homepage Hero</h2>
        <p className="mb-4 text-sm text-ink/60">
          Site images are stored in Cloudinary and their URLs are saved in the database.
        </p>
        {isLoading ? (
          <p className="text-sm text-ink/50">Loading current image…</p>
        ) : heroUrl ? (
          <div className="relative mb-4 aspect-[16/7] overflow-hidden rounded-lg bg-cream">
            <Image src={heroUrl} alt="Current homepage hero" fill className="object-cover" />
          </div>
        ) : (
          <p className="mb-4 text-sm text-ink/50">No homepage hero image has been uploaded.</p>
        )}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={isUploading}
          onChange={(event) => {
            void handleUpload(event.currentTarget.files?.[0], "hero");
            event.currentTarget.value = "";
          }}
          className="w-full rounded-lg border border-border bg-white px-4 py-2.5 text-ink"
        />
        {isUploading && <p className="mt-2 text-sm text-ink/50">Uploading to Cloudinary…</p>}
        {error && <p className="mt-3 text-sm text-clay">{error}</p>}
      </section>

      <section className="mt-6 rounded-card border border-border bg-white p-5">
        <h2 className="mb-2 font-display text-sm text-ink">Logo Image</h2>
        <p className="mb-4 text-sm text-ink/60">
          Replaces the logo mark; the wordmark text stays editable in the site code.
        </p>
        {logoUrl ? (
          <div className="mb-4 inline-flex rounded-lg border border-border bg-white p-4">
            <Image
              src={logoUrl}
              alt="Current logo mark"
              width={120}
              height={60}
              unoptimized
              className="h-12 w-24 object-contain"
            />
          </div>
        ) : (
          <p className="mb-4 text-sm text-ink/50">
            The default local logo mark is active until a Cloudinary logo is saved.
          </p>
        )}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={isUploading}
          onChange={(event) => {
            void handleUpload(event.currentTarget.files?.[0], "logo");
            event.currentTarget.value = "";
          }}
          className="w-full rounded-lg border border-border bg-white px-4 py-2.5 text-ink"
        />
      </section>
    </div>
  );
}
