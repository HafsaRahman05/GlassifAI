"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex max-w-lg flex-col items-center px-6 py-24 text-center">
      <p className="font-display text-2xl text-ink">Something went wrong</p>
      <p className="mt-2 text-sm text-ink/60">
        An unexpected error occurred loading this page. You can try again.
      </p>
      <button
        onClick={reset}
        className="mt-6 rounded-full bg-ink px-6 py-3 text-sm font-medium text-cream hover:bg-ink/90"
      >
        Try again
      </button>
    </main>
  );
}
