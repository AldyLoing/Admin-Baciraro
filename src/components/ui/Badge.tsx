import { cn } from "@/lib/utils";

export type BadgeTone = "blue" | "amber" | "green" | "red" | "purple" | "orange" | "gray";

const tones: Record<BadgeTone, string> = {
  blue: "bg-info/15 text-info",
  amber: "bg-warn-soft text-warn",
  green: "bg-ok-soft text-ok",
  red: "bg-bad-soft text-bad",
  purple: "bg-violet/15 text-violet",
  orange: "bg-brand-soft text-brand-ink",
  gray: "bg-surface-sunk text-ink-2",
};

export default function Badge({
  tone = "gray",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
