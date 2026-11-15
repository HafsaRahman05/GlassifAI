"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="font-body" style={{ backgroundColor: "#F6F2EA", color: "#221C15" }}>
        <main className="mx-auto flex max-w-lg flex-col items-center px-6 py-24 text-center">
          <p className="font-display text-2xl">Something went wrong</p>
          <p className="mt-2 text-sm opacity-70">
            An unexpected error occurred. You can try again, or head back to
            the homepage.
          </p>
          <button
            onClick={reset}
            className="mt-6 rounded-full px-6 py-3 text-sm font-medium"
            style={{ backgroundColor: "#221C15", color: "#F6F2EA" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
