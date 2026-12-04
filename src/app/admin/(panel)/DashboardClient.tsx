"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { formatRupiah } from "@/lib/admin/format";
import { cn } from "@/lib/utils";
import { useTodayIso } from "@/lib/admin/use-today";
import type { OpenBill } from "@/lib/admin/project-board";
import DashboardCharts from "@/components/admin/DashboardCharts";
import MyTasksCard, { type MyTaskGroup } from "@/components/admin/MyTasksCard";
import Card from "@/components/ui/Card";
import ProjectChip from "@/components/ui/ProjectChip";
import { buttonClass } from "@/components/ui/Button";

type MonthlyRow = { month: string; income: number; expense: number };
type StatusRow = { name: string; value: number; color: string };
type KategoriRow = { name: string; value: number };
type ClientRow = { name: string; value: number };
type MemberPayoutRow = { name: string; amount: number };
type TaskAssigneeRow = { name: string; pending: number; active: number; total: number };
type AttentionItem = { id: number; title: string; due_date?: string; project_name?: string };
type PhaseCol = { phase: string; label: string; hint: string; total: number; projects: { id: number; name: string; color: string }[] };

type Props = {
  firstName: string;
  kasRiil: number;
  monthIncome: number;
  monthExpense: number;
  monthly: MonthlyRow[];
  statusData: StatusRow[];
  expenseByKategori: KategoriRow[];
  expenseColors: string[];
  incomeByClient: ClientRow[];
  payoutByMember: MemberPayoutRow[];
  taskByAssignee: TaskAssigneeRow[];
  pendingPayouts: AttentionItem[];
  openBills: OpenBill[];
  phaseColumns: PhaseCol[];
  myTaskGroups: MyTaskGroup[];
};

const RANGES = [
  { key: "1m", label: "1 bln", months: 1 },
  { key: "3m", label: "3 bln", months: 3 },
  { key: "6m", label: "6 bln", months: 6 },
] as const;
type RangeKey = (typeof RANGES)[number]["key"] | "custom";

const noop = () => () => {};
/** Tanggal hari ini dalam kata ("Sabtu, 5 Desember"); kosong saat render server. */
function useTodayLabel(): string {
  return useSyncExternalStore(
    noop,
    () => new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" }).format(new Date()),
    () => ""
  );
}

function joinParts(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return parts.slice(0, -1).join(", ") + " dan " + parts[parts.length - 1];
}

export default function DashboardClient({
  firstName,
  kasRiil,
  monthIncome,
  monthExpense,
  monthly,
  statusData,
  expenseByKategori,
  expenseColors,
  incomeByClient,
  payoutByMember,
  taskByAssignee,
  pendingPayouts,
  openBills,
  phaseColumns,
  myTaskGroups,
}: Props) {
  const today = useTodayIso();
  const todayLabel = useTodayLabel();

  const [range, setRange] = useState<RangeKey>("6m");
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 5);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));

  function pickRange(key: (typeof RANGES)[number]["key"], months: number) {
    const d = new Date();
    d.setMonth(d.getMonth() - (months - 1));
    setDateFrom(d.toISOString().slice(0, 10));
    setDateTo(new Date().toISOString().slice(0, 10));
    setRange(key);
  }

  const filteredMonthly = useMemo(() => {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const from = new Date(dateFrom);
    const to = new Date(dateTo);
    const months: MonthlyRow[] = [];
    const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
    while (cursor <= to) {
      const monthTx = monthly.find((m) => {
        const mIdx = monthNames.indexOf(m.month);
        return mIdx === cursor.getMonth();
      }) || { month: monthNames[cursor.getMonth()], income: 0, expense: 0 };
      months.push(monthTx);
      cursor.setMonth(cursor.getMonth() + 1);
    }
    if (months.length === 0) return monthly;
    return months;
  }, [dateFrom, dateTo, monthly]);

  // Ringkasan satu kalimat di pembuka
  const late = today
    ? myTaskGroups.reduce(
        (n, g) => n + g.tasks.filter((t) => t.status !== "completed" && t.dueDate && t.dueDate.slice(0, 10) < today).length,
        0
      )
    : 0;
  const parts = [
    late > 0 ? `${late} tugas Anda lewat tenggat` : "",
    pendingPayouts.length > 0 ? `${pendingPayouts.length} payout menunggu finalisasi` : "",
    openBills.length > 0 ? `${openBills.length} project masih punya sisa tagihan` : "",
  ].filter(Boolean);
  const ringkasan = parts.length === 0 ? "Tidak ada yang mendesak hari ini." : "Hari ini: " + joinParts(parts) + ".";

  return (
    <div className="flex flex-col gap-6">
      {/* Pembuka */}
      <section className="bg-terrazzo rounded-[20px] border border-line-2 p-3 md:p-7">
        <div className="flex max-w-[660px] flex-col gap-3.5 rounded-2xl bg-surface p-6 md:p-8">
          <p className="min-h-[1.5rem] text-[15px] text-ink-2">{todayLabel}</p>
          <h1 className="font-wide text-4xl font-extrabold leading-none tracking-tight md:text-[46px]">Halo, {firstName}.</h1>
          <p className="text-lg leading-relaxed text-ink-2">{ringkasan}</p>
          <div className="flex flex-wrap gap-2.5">
            <a href="#tugas" className={buttonClass("primary")}>Lihat tugas saya</a>
            <Link href="/admin/projects" className={buttonClass("secondary")}>Buka papan project</Link>
          </div>
        </div>
      </section>

      {/* Tugas saya + Menunggu Anda + Kas */}
      <div className="flex flex-wrap items-start gap-6">
        <div id="tugas" className="min-w-0 flex-[2_1_560px]">
          <MyTasksCard groups={myTaskGroups} />
        </div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <Card>
            <h2 className="mb-2 text-[22px] font-bold text-ink">Menunggu Anda</h2>
            {pendingPayouts.length === 0 && openBills.length === 0 ? (
              <p className="py-3 text-[15px] text-ink-2">Tidak ada yang menunggu Anda.</p>
            ) : (
              <ul>
                {pendingPayouts.map((p) => (
                  <li key={`payout-${p.id}`} className="flex items-center gap-3 border-t border-line-soft py-3">
                    <span className="min-w-0 flex-1 text-[15px] text-ink">Payout {p.project_name} belum difinalisasi</span>
                    <Link href="/admin/payouts" className={buttonClass("secondary", "sm")}>Finalisasi</Link>
                  </li>
                ))}
                {openBills.map((b) => (
                  <li key={`bill-${b.projectId}`} className="flex items-center gap-3 border-t border-line-soft py-3">
                    <ProjectChip color={b.color} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-ink">{b.name}</span>
                      <span className="block text-[13px] text-ink-2">Sisa {formatRupiah(b.sisaTagihan)}</span>
                    </span>
                    <Link href={`/admin/projects/${b.projectId}`} className={buttonClass("secondary", "sm")}>Buka project</Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[22px] font-bold text-ink">Kas</h2>
              <Link href="/admin/keuangan" className="text-[13px] font-semibold text-brand-ink hover:underline">Keuangan</Link>
            </div>
            <p className={cn("font-semiwide text-[32px] font-bold tracking-tight text-ink", kasRiil < 0 && "text-bad")}>{formatRupiah(kasRiil)}</p>
            <dl className="mt-4 flex flex-col gap-1.5 text-[15px]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Masuk bulan ini</dt>
                <dd className="font-semibold text-ok">{formatRupiah(monthIncome)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Keluar bulan ini</dt>
                <dd className="font-semibold text-ink">{formatRupiah(monthExpense)}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>

      {/* Project berjalan */}
      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-[22px] font-bold text-ink">Project berjalan</h2>
          <Link href="/admin/projects" className="text-[13px] font-semibold text-brand-ink hover:underline">Buka papan project</Link>
        </div>
        <div className="flex flex-wrap gap-3">
          {phaseColumns.map((c) => (
            <div key={c.phase} className="flex-[1_1_170px] rounded-xl bg-surface-2 p-3.5">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span className="text-[15px] font-bold text-ink">{c.label}</span>
                <span className="font-semiwide text-xl font-bold text-ink">{c.total}</span>
              </div>
              {c.projects.length === 0 ? (
                <p className="text-[13px] text-ink-2">Tidak ada</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {c.projects.map((p) => (
                    <li key={p.id}>
                      <Link href={`/admin/projects/${p.id}`} className="flex items-center gap-2 text-[13px] text-ink no-underline hover:underline">
                        <ProjectChip color={p.color} size={10} />
                        <span className="truncate">{p.name}</span>
                      </Link>
                    </li>
                  ))}
                  {c.total > 4 && <li className="text-[13px] text-ink-2">+{c.total - 4} lainnya</li>}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Grafik */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[22px] font-bold text-ink">Grafik</h2>
          <div role="group" aria-label="Rentang data grafik" className="flex rounded-[10px] border border-line-2 bg-surface p-[3px]">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={range === r.key}
                onClick={() => pickRange(r.key, r.months)}
                className={cn(
                  "h-9 rounded-[7px] px-3 text-sm transition",
                  range === r.key ? "bg-ink font-semibold text-canvas" : "font-medium text-ink-2 hover:text-ink"
                )}
              >
                {r.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={range === "custom"}
              onClick={() => setRange("custom")}
              className={cn(
                "h-9 rounded-[7px] px-3 text-sm transition",
                range === "custom" ? "bg-ink font-semibold text-canvas" : "font-medium text-ink-2 hover:text-ink"
              )}
            >
              Kustom
            </button>
          </div>
        </div>
        {range === "custom" && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3">
            <label className="flex items-center gap-2 text-[13px] text-ink-2">
              Dari
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-lg border border-line-2 bg-field px-3 py-2 text-sm text-ink outline-none focus:border-brand"
              />
            </label>
            <label className="flex items-center gap-2 text-[13px] text-ink-2">
              Sampai
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-lg border border-line-2 bg-field px-3 py-2 text-sm text-ink outline-none focus:border-brand"
              />
            </label>
          </div>
        )}
        <DashboardCharts
          monthly={filteredMonthly}
          statusData={statusData}
          expenseByKategori={expenseByKategori}
          expenseColors={expenseColors}
          incomeByClient={incomeByClient}
          payoutByMember={payoutByMember}
          taskByAssignee={taskByAssignee}
        />
      </Card>
    </div>
  );
}
