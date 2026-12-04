import Link from "next/link";
import { formatRupiah } from "@/lib/admin/format";
import type { PhaseColumn } from "@/lib/admin/project-board";
import ProjectChip from "@/components/ui/ProjectChip";
import ProgressBar from "@/components/ui/ProgressBar";

export default function ProjectBoard({ columns }: { columns: PhaseColumn[] }) {
  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex min-w-min items-start gap-3.5">
        {columns.map((col) => (
          <section key={col.phase} aria-label={col.label} className="flex w-[260px] shrink-0 flex-col gap-3 rounded-[14px] bg-surface-sunk p-3.5">
            <header className="px-1">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-bold text-ink">{col.label}</h2>
                <span className="font-semiwide text-lg font-bold text-ink">{col.projects.length}</span>
              </div>
              <p className="text-[13px] text-ink-2">{col.hint}</p>
            </header>
            {col.projects.length === 0 ? (
              <p className="px-1 text-[13px] text-ink-2">Tidak ada project.</p>
            ) : (
              col.projects.map((p) => (
                <Link
                  key={p.id}
                  href={`/admin/projects/${p.id}`}
                  className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 text-ink no-underline hover:border-line-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <ProjectChip color={p.color} />
                      <span className="truncate font-semibold">{p.name}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[13px] text-ink-2">{p.clientName ?? "Tanpa klien"}</p>
                  </div>
                  {(p.phase === "produksi" || p.phase === "siap_serah") && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[13px]">
                        <span className="text-ink-2">Tugas</span>
                        <span className="text-ink">{`${p.tasksDone} dari ${p.tasksTotal} selesai`}</span>
                      </div>
                      <ProgressBar value={p.tasksTotal ? (p.tasksDone / p.tasksTotal) * 100 : 0} tone={p.phase === "siap_serah" ? "ok" : "ink"} label="Progres tugas" />
                    </div>
                  )}
                  {p.phase === "menagih" && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[13px]">
                        <span className="text-ink-2">Terbayar</span>
                        <span className="text-ink">{formatRupiah(p.paidKlien)}</span>
                      </div>
                      <ProgressBar value={p.totalValue ? (p.paidKlien / p.totalValue) * 100 : 0} tone="brand" label="Pembayaran" />
                      <div className="flex justify-between text-[13px]">
                        <span className="text-ink-2">Sisa</span>
                        <span className="font-semibold text-ink">{formatRupiah(p.sisaTagihan)}</span>
                      </div>
                    </div>
                  )}
                  {p.phase === "bagi_hasil" && <p className="text-[13px] font-semibold text-brand-ink">Payout menunggu finalisasi</p>}
                  {p.phase === "baru" && <p className="text-[13px] text-ink-2">Belum ada tugas produksi</p>}
                  <p className="font-semibold">{formatRupiah(p.totalValue)}</p>
                </Link>
              ))
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
