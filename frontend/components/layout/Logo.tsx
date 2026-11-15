import Link from "next/link";

/**
 * Recreates the original design's icon: two round lenses joined by a
 * bridge, echoing the "e" and "o" of the wordmark. Wordmark text is kept
 * exactly as it appeared in the source design ("eynak onliine").
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`flex flex-col items-center gap-1 ${className}`}
      aria-label="Eynak Onliine — home"
    >
      <svg
        width="40"
        height="20"
        viewBox="0 0 60 30"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="16" cy="15" r="13" stroke="#221C15" strokeWidth="2.2" />
        <circle cx="44" cy="15" r="13" stroke="#221C15" strokeWidth="2.2" />
        <line x1="29" y1="15" x2="31" y2="15" stroke="#221C15" strokeWidth="2.2" />
        <line x1="1" y1="12" x2="0" y2="10" stroke="#221C15" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="59" y1="12" x2="60" y2="10" stroke="#221C15" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className="font-display text-lg leading-none tracking-tight text-ink">
        eynak online
      </span>
    </Link>
  );
}
