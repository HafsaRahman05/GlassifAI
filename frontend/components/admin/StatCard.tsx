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
    <div className="rounded-card border border-border bg-white p-5">
      <p className="text-sm text-ink/50">{label}</p>
      <p className="mt-1 font-display text-2xl text-ink">{value}</p>
      {sublabel && <p className="mt-1 text-xs text-ink/40">{sublabel}</p>}
    </div>
  );
}
