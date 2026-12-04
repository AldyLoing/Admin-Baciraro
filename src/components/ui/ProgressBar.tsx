import { cn } from "@/lib/utils";

export default function ProgressBar({ value, tone = "ink", label }: { value: number; tone?: "ink" | "brand" | "ok"; label: string }) {
  const v = Math.max(0, Math.min(100, Math.round(Number.isFinite(value) ? value : 0)));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} className="h-1.5 overflow-hidden rounded-full bg-line-soft">
      <div className={cn("h-full rounded-full", tone === "brand" ? "bg-brand" : tone === "ok" ? "bg-ok" : "bg-ink")} style={{ width: `${v}%` }} />
    </div>
  );
}
