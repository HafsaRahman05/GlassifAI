"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import type { Product } from "@/lib/types";

export interface ProductFormValues {
  name: string;
  description: string;
  price: string;
  discount_price: string;
  category: string;
  gender: string;
  frame_shape: string;
  frame_width: string;
  frame_color: string;
  material: string;
  style: string;
  brand: string;
  stock: string;
  image_urls: string;
  tryon_image_url: string;
  tryon_model_url: string;
}

function toFormValues(product?: Product): ProductFormValues {
  return {
    name: product?.name ?? "",
    description: product?.description ?? "",
    price: product ? String(product.price) : "",
    discount_price: product?.discount_price ? String(product.discount_price) : "",
    category: product?.category ?? "sunglasses",
    gender: product?.gender ?? "unisex",
    frame_shape: product?.frame_shape ?? "round",
    frame_width: product?.frame_width ?? "medium",
    frame_color: product?.frame_color ?? "",
    material: product?.material ?? "",
    style: product?.style ?? "",
    brand: product?.brand ?? "Eynak Studio",
    stock: product ? String(product.stock) : "",
    image_urls: product?.image_urls.join(", ") ?? "",
    tryon_image_url: product?.tryon_image_url ?? "",
    tryon_model_url: product?.tryon_model_url ?? "",
  };
}

export function ProductForm({ product }: { product?: Product }) {
  const { token } = useAuth();
  const router = useRouter();
  const isEdit = Boolean(product);

  const [values, setValues] = useState<ProductFormValues>(toFormValues(product));
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingAsset, setIsUploadingAsset] = useState(false);

  function set<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function uploadImages(files: FileList | null, target: "product" | "tryon") {
    if (!files?.length) return;
    setError(null);
    setIsUploadingAsset(true);

    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append(
          "image_type",
          target === "product" ? "product_image" : "tryon_image"
        );
        const result = await apiRequest<{ secure_url: string }>("/admin/images", {
          method: "POST",
          token,
          body: formData,
        });

        if (target === "product") {
          setValues((current) => {
            const currentUrls = current.image_urls
              .split(",")
              .map((url) => url.trim())
              .filter(Boolean);
            return {
              ...current,
              image_urls: [...new Set([...currentUrls, result.secure_url])].join(", "),
            };
          });
        } else {
          set("tryon_image_url", result.secure_url);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not upload image.");
    } finally {
      setIsUploadingAsset(false);
    }
  }

  async function uploadModel(file: File | undefined) {
    if (!file) return;
    setError(null);
    setIsUploadingAsset(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const result = await apiRequest<{ secure_url: string }>("/admin/models", {
        method: "POST",
        token,
        body: formData,
      });
      set("tryon_model_url", result.secure_url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not upload 3D model.");
    } finally {
      setIsUploadingAsset(false);
    }
  }

  function removeProductImage(urlToRemove: string) {
    set(
      "image_urls",
      values.image_urls
        .split(",")
        .map((url) => url.trim())
        .filter((url) => url && url !== urlToRemove)
        .join(", ")
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (isUploadingAsset) {
      setError("Wait for uploads to finish before saving.");
      return;
    }

    const price = parseFloat(values.price);
    if (isNaN(price) || price <= 0) {
      setError("Price must be a positive number.");
      return;
    }
    const stock = parseInt(values.stock, 10);
    if (isNaN(stock) || stock < 0) {
      setError("Stock must be zero or a positive whole number.");
      return;
    }

    const body = {
      name: values.name,
      description: values.description,
      price,
      discount_price: values.discount_price ? parseFloat(values.discount_price) : null,
      category: values.category,
      gender: values.gender,
      frame_shape: values.frame_shape,
      frame_width: values.frame_width,
      frame_color: values.frame_color,
      material: values.material,
      style: values.style,
      brand: values.brand,
      stock,
      image_urls: values.image_urls
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      tryon_image_url: values.tryon_image_url || null,
      tryon_model_url: values.tryon_model_url || null,
    };

    setIsSubmitting(true);
    try {
      if (isEdit && product) {
        await apiRequest(`/products/${product._id}`, { method: "PUT", token, body });
      } else {
        await apiRequest("/products", { method: "POST", token, body });
      }
      router.push("/admin/products");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save product.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      <div className="rounded-card border border-border bg-cream p-5">
        <h2 className="mb-4 font-display text-sm text-ink">Basic Details</h2>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm text-clay">Name</label>
            <input
              required
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">Description</label>
            <textarea
              required
              rows={3}
              value={values.description}
              onChange={(e) => set("description", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">Brand</label>
            <input
              required
              value={values.brand}
              onChange={(e) => set("brand", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
          </div>
        </div>
      </div>

      <div className="rounded-card border border-border bg-cream p-5">
        <h2 className="mb-4 font-display text-sm text-ink">Pricing & Inventory</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm text-clay">Price ($)</label>
            <input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={values.price}
              onChange={(e) => set("price", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">Discount Price (optional)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={values.discount_price}
              onChange={(e) => set("discount_price", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">Stock</label>
            <input
              required
              type="number"
              min="0"
              step="1"
              value={values.stock}
              onChange={(e) => set("stock", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
          </div>
        </div>
      </div>

      <div className="rounded-card border border-border bg-cream p-5">
        <h2 className="mb-4 font-display text-sm text-ink">Attributes</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm text-clay">Category</label>
            <select
              value={values.category}
              onChange={(e) => set("category", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            >
              <option value="sunglasses">Sunglasses</option>
              <option value="eyeglasses">Eyeglasses</option>
              <option value="accessories">Accessories</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">Gender</label>
            <select
              value={values.gender}
              onChange={(e) => set("gender", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            >
              <option value="unisex">Unisex</option>
              <option value="men">Men</option>
              <option value="women">Women</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">Frame Shape</label>
            <select
              value={values.frame_shape}
              onChange={(e) => set("frame_shape", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            >
              {["round", "square", "rectangle", "oval", "cat_eye", "aviator"].map((s) => (
                <option key={s} value={s}>
                  {s.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">Frame Width</label>
            <select
              value={values.frame_width}
              onChange={(e) => set("frame_width", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            >
              <option value="narrow">Narrow</option>
              <option value="medium">Medium</option>
              <option value="wide">Wide</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">Frame Color</label>
            <input
              required
              value={values.frame_color}
              onChange={(e) => set("frame_color", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">Material</label>
            <input
              required
              value={values.material}
              onChange={(e) => set("material", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
          </div>
          <div className="col-span-2">
            <label className="mb-1 block text-sm text-clay">Style</label>
            <input
              required
              value={values.style}
              onChange={(e) => set("style", e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
          </div>
        </div>
      </div>

      <div className="rounded-card border border-border bg-cream p-5">
        <h2 className="mb-4 font-display text-sm text-ink">Images</h2>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm text-clay">
              Product Images
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={isUploadingAsset}
              onChange={(e) => {
                void uploadImages(e.currentTarget.files, "product");
                e.currentTarget.value = "";
              }}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
            <p className="mt-1 text-xs text-clay">
              JPEG, PNG, or WebP; up to 10 MB per image. Files upload to Cloudinary.
            </p>
            <ul className="mt-3 space-y-2">
              {values.image_urls
                .split(",")
                .map((url) => url.trim())
                .filter(Boolean)
                .map((url, index) => (
                  <li
                    key={`${url}-${index}`}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border p-3 text-xs"
                  >
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all text-clay underline"
                    >
                      Image {index + 1}: {url}
                    </a>
                    <button
                      type="button"
                      onClick={() => removeProductImage(url)}
                      className="shrink-0 text-clay"
                    >
                      Remove
                    </button>
                  </li>
                ))}
            </ul>
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">
              Try-On Image (optional, transparent PNG)
            </label>
            <input
              type="file"
              accept="image/png"
              disabled={isUploadingAsset}
              onChange={(e) => {
                void uploadImages(e.currentTarget.files, "tryon");
                e.currentTarget.value = "";
              }}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
            {values.tryon_image_url && (
              <div className="mt-2 flex items-start justify-between gap-3 rounded-lg border border-border p-3 text-xs">
                <a
                  href={values.tryon_image_url}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-clay underline"
                >
                  {values.tryon_image_url}
                </a>
                <button
                  type="button"
                  onClick={() => set("tryon_image_url", "")}
                  className="shrink-0 text-clay"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          <div>
            <label className="mb-1 block text-sm text-clay">
              3D Try-On Model (.glb)
            </label>
            <input
              type="file"
              accept=".glb,model/gltf-binary,application/octet-stream"
              disabled={isUploadingAsset}
              onChange={(e) => {
                void uploadModel(e.currentTarget.files?.[0]);
                e.currentTarget.value = "";
              }}
              className="w-full rounded-lg border border-border bg-cream px-4 py-2.5 text-ink"
            />
            <p className="mt-1 text-xs text-clay">
              GLB files up to 10 MB are uploaded to Cloudinary. Larger models are optimized during the catalog import.
            </p>
            {values.tryon_model_url && (
              <div className="mt-2 flex items-start justify-between gap-3 rounded-lg border border-border p-3 text-xs">
                <a
                  href={values.tryon_model_url}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-clay underline"
                >
                  {values.tryon_model_url}
                </a>
                <button
                  type="button"
                  onClick={() => set("tryon_model_url", "")}
                  className="shrink-0 text-clay"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          {isUploadingAsset && (
            <p className="text-sm text-clay">Uploading file to Cloudinary…</p>
          )}
        </div>
      </div>

      {error && <p className="text-sm text-clay">{error}</p>}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-cream hover:bg-ink/90 disabled:opacity-60"
      >
        {isSubmitting ? "Saving…" : isEdit ? "Save Changes" : "Publish Product"}
      </button>
    </form>
  );
}
