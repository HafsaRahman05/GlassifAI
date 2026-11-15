"use client";

import { Star } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import type { Review } from "@/lib/types";

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5 text-clay">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14} fill={n <= rating ? "currentColor" : "none"} />
      ))}
    </div>
  );
}

export function ReviewsSection({ productId }: { productId: string }) {
  const { user, token } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function loadReviews() {
    apiRequest<Review[]>(`/products/${productId}/reviews`)
      .then(setReviews)
      .finally(() => setIsLoading(false));
  }

  useEffect(() => {
    loadReviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const alreadyReviewed = user && reviews.some((r) => r.user_id === user._id);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await apiRequest(`/products/${productId}/reviews`, {
        method: "POST",
        token,
        body: { rating, comment },
      });
      setComment("");
      setRating(5);
      loadReviews();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit your review.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mt-16">
      <h2 className="mb-6 font-display text-2xl text-ink">
        Reviews {reviews.length > 0 && `(${reviews.length})`}
      </h2>

      {isLoading && <p className="text-sm text-ink/50">Loading reviews…</p>}
      {!isLoading && reviews.length === 0 && (
        <p className="mb-6 text-sm text-ink/50">No reviews yet — be the first.</p>
      )}

      <div className="mb-8 space-y-4">
        {reviews.map((review) => (
          <div key={review._id} className="rounded-card border border-border bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="font-medium text-ink">{review.user_name}</p>
              <StarRow rating={review.rating} />
            </div>
            <p className="mt-2 text-sm text-ink/70">{review.comment}</p>
            <p className="mt-2 text-xs text-ink/40">
              {new Date(review.created_at).toLocaleDateString()}
            </p>
          </div>
        ))}
      </div>

      {!user && (
        <p className="text-sm text-ink/50">Log in to leave a review.</p>
      )}

      {user && alreadyReviewed && (
        <p className="text-sm text-ink/50">You&apos;ve already reviewed this product.</p>
      )}

      {user && !alreadyReviewed && (
        <form onSubmit={handleSubmit} className="max-w-md space-y-3 rounded-card border border-border bg-white p-5">
          <h3 className="font-display text-sm text-ink">Leave a review</h3>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setRating(n)}
                className="text-clay"
                aria-label={`Rate ${n} stars`}
              >
                <Star size={20} fill={n <= rating ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
          <textarea
            required
            minLength={1}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your thoughts on this product…"
            className="w-full rounded-lg border border-border bg-white px-4 py-2.5 text-sm text-ink"
            rows={3}
          />
          {error && <p className="text-sm text-clay">{error}</p>}
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-full bg-ink px-5 py-2 text-sm font-medium text-cream hover:bg-ink/90 disabled:opacity-60"
          >
            {isSubmitting ? "Submitting…" : "Submit Review"}
          </button>
        </form>
      )}
    </section>
  );
}
