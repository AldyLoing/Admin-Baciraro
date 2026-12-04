import { BOARD_PHASES, PHASE_LABEL, type ProjectPhase } from "@/lib/admin/phase";
import { formatRupiah } from "@/lib/admin/format";
import { cn } from "@/lib/utils";
import Badge from "@/components/ui/Badge";
import Icon from "@/components/ui/Icon";
import ProgressBar from "@/components/ui/ProgressBar";

export default function ProjectSummaryHeader({
  phase,
  totalValue,
  sisaTagihan,
  sudahDibagi,
}: {
  phase: ProjectPhase;
  totalValue: number;
  sisaTagihan: number;
  sudahDibagi: number;
}) {
  const activeIdx = phase === "selesai" ? BOARD_PHASES.length : BOARD_PHASES.indexOf(phase);
  const dibayar = totalValue - sisaTagihan;
  const money = [
    { label: "Nilai project", value: totalValue },
    { label: "Sudah dibayar", value: dibayar },
    { label: "Sisa tagihan", value: sisaTagihan },
    { label: "Sudah dibagi", value: sudahDibagi },
  ];

  return (
    <section aria-label="Fase dan keuangan project" className="mb-6 rounded-2xl border border-line bg-surface p-6">
      {phase === "arsip" ? (
        <Badge tone="gray">Diarsipkan</Badge>
      ) : (
        <ol className="flex flex-wrap items-center gap-2.5">
          {BOARD_PHASES.map((p, i) => {
            const done = i < activeIdx;
            const current = i === activeIdx;
            return (
              <li key={p} aria-current={current ? "step" : undefined} className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold",
                    done && "bg-ink text-canvas",
                    current && "bg-brand text-on-brand",
                    !done && !current && "border border-line-2 bg-surface text-ink-2"
                  )}
                >
                  {done ? <Icon name="check" className="h-4 w-4" strokeWidth={2.4} /> : i + 1}
                </span>
                <span className={cn("text-[15px]", done && "font-semibold text-ink", current && "font-bold text-ink", !done && !current && "text-ink-2")}>
                  {PHASE_LABEL[p]}
                </span>
                {i < BOARD_PHASES.length - 1 && (
                  <span aria-hidden className={cn("h-0.5 w-6 min-w-4 flex-1", i < activeIdx ? "bg-ink" : "bg-line-2")} />
                )}
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-5 flex flex-wrap gap-5 border-t border-line-soft pt-5">
        {money.map((m) => (
          <div key={m.label} className="min-w-[140px]">
            <p className="text-sm text-ink-2">{m.label}</p>
            <p className="font-semiwide text-[22px] font-bold text-ink">{formatRupiah(m.value)}</p>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <ProgressBar value={totalValue ? (dibayar / totalValue) * 100 : 0} tone="brand" label="Pembayaran dari klien" />
      </div>
    </section>
  );
}
