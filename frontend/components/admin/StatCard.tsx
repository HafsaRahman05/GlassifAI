export function StatCard({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string;
  sublabel?: string;
}) {
  return (
    <div className="rounded-card border border-border bg-cream p-5">
      <p className="text-sm text-clay">{label}</p>
      <p className="mt-1 font-display text-2xl text-ink">{value}</p>
      {sublabel && <p className="mt-1 text-xs text-clay">{sublabel}</p>}
    </div>
  );
}
