import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/utils/admin";
import { createAdminClient } from "@/utils/supabase/admin";
import { formatDate, formatRupiah } from "@/lib/admin/format";
import { APP_TIME_ZONE } from "@/lib/admin/due";
import { loadProjectBoard, openBillsFrom } from "@/lib/admin/project-board";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import ProjectChip from "@/components/ui/ProjectChip";
import ProgressBar from "@/components/ui/ProgressBar";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export const revalidate = 30;

type Tx = { type: string; amount: number | string; date: string };
type RecentTx = { id: number; date: string; type: string; amount: number | string; source: string | null; description: string | null };
type PayoutRow = { id: number; project_name: string | null; net_amount: number | string };

export default async function KeuanganPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin/login");
  const supabase = createAdminClient();

  const [{ data: sums }, { data: recent }, { data: payouts }, board] = await Promise.all([
    supabase.from("transactions").select("type, amount, date").eq("status", "active"),
    supabase.from("transactions").select("id, date, type, amount, source, description, project_id").eq("status", "active").order("date", { ascending: false }).order("id", { ascending: false }).limit(8),
    supabase.from("payouts").select("id, project_name, net_amount, status, finalized_at").neq("status", "paid").is("finalized_at", null).order("id", { ascending: false }).limit(5),
    loadProjectBoard(supabase),
  ]);

  const all = (sums ?? []) as Tx[];
  const total = (rows: Tx[], type: string) => rows.filter((t) => t.type === type).reduce((s, t) => s + Number(t.amount), 0);
  const kas = total(all, "income") - total(all, "expense");

  const ym = new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE, year: "numeric", month: "2-digit" }).format(new Date());
  const thisMonth = all.filter((t) => String(t.date).startsWith(ym));
  const monthIncome = total(thisMonth, "income");
  const monthExpense = total(thisMonth, "expense");

  const bills = openBillsFrom(board);
  const billsTotal = bills.reduce((s, b) => s + b.sisaTagihan, 0);
  const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: APP_TIME_ZONE }).format(new Date());
  const recentRows = (recent ?? []) as RecentTx[];
  const payoutRows = (payouts ?? []) as PayoutRow[];

  return (
    <>
      <PageHeader
        title="Keuangan"
        description={monthLabel}
        actions={<Link href="/admin/transactions" className={buttonClass("primary")}>Catat transaksi</Link>}
      />

      <div className="mb-6 flex flex-wrap rounded-2xl border border-line bg-surface py-6">
        <div className="flex-[1_1_200px] px-6">
          <p className="text-sm text-ink-2">Kas sekarang</p>
          <p className={cn("font-semiwide text-[30px] font-bold tracking-tight text-ink", kas < 0 && "text-bad")}>{formatRupiah(kas)}</p>
          <p className="text-[13px] text-ink-2">Semua pemasukan dikurangi pengeluaran</p>
        </div>
        <div className="flex-[1_1_200px] border-l border-line px-6">
          <p className="text-sm text-ink-2">Masuk bulan ini</p>
          <p className="font-semiwide text-[30px] font-bold tracking-tight text-ok">{formatRupiah(monthIncome)}</p>
        </div>
        <div className="flex-[1_1_200px] border-l border-line px-6">
          <p className="text-sm text-ink-2">Keluar bulan ini</p>
          <p className="font-semiwide text-[30px] font-bold tracking-tight text-ink">{formatRupiah(monthExpense)}</p>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap items-start gap-6">
        <Card className="flex-[2_1_520px]">
          <h2 className="text-[22px] font-bold text-ink">Tagihan terbuka</h2>
          <p className="mb-3 mt-1 text-[15px] text-ink-2">{`Sisa ${formatRupiah(billsTotal)} dari ${bills.length} project`}</p>
          {bills.length === 0 ? (
            <p className="py-3 text-[15px] text-ink-2">Semua project sudah lunas.</p>
          ) : (
            <ul>
              {bills.map((b) => (
                <li key={b.projectId} className="flex flex-col gap-2 border-t border-line-soft py-3">
                  <div className="flex items-center gap-2">
                    <ProjectChip color={b.color} />
                    <Link href={`/admin/projects/${b.projectId}`} className="min-w-0 flex-1 truncate font-semibold text-ink no-underline hover:underline">{b.name}</Link>
                    <span className="text-[15px] font-semibold text-ink">{`Sisa ${formatRupiah(b.sisaTagihan)}`}</span>
                  </div>
                  <ProgressBar value={b.totalValue ? (b.paidKlien / b.totalValue) * 100 : 0} tone="brand" label={`Pembayaran ${b.name}`} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex-[1_1_320px]">
          <h2 className="mb-3 text-[22px] font-bold text-ink">Bagi hasil menunggu</h2>
          {payoutRows.length === 0 ? (
            <p className="py-3 text-[15px] text-ink-2">Tidak ada payout yang menunggu.</p>
          ) : (
            <ul>
              {payoutRows.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 border-t border-line-soft py-3">
                  <span className="min-w-0 truncate text-[15px] text-ink">{p.project_name || "Tanpa nama"}</span>
                  <span className="shrink-0 font-semibold text-ink">{formatRupiah(Number(p.net_amount) || 0)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/payouts" className="mt-3 inline-block text-[13px] font-semibold text-brand-ink hover:underline">Buka bagi hasil</Link>
        </Card>
      </div>

      <Card className="mb-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[22px] font-bold text-ink">Transaksi terakhir</h2>
          <Link href="/admin/transactions" className="text-[13px] font-semibold text-brand-ink hover:underline">Semua transaksi</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[15px]">
            <thead>
              <tr className="text-[13px] text-ink-2">
                <th scope="col" className="py-2 pr-3 font-semibold">Tanggal</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Keterangan</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Jenis</th>
                <th scope="col" className="py-2 text-right font-semibold">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {recentRows.map((t) => {
                const income = t.type === "income";
                return (
                  <tr key={t.id} className="border-t border-line-soft">
                    <td className="whitespace-nowrap py-3 pr-3 text-ink-2">{formatDate(t.date)}</td>
                    <td className="py-3 pr-3 text-ink">{t.description || t.source || "Transaksi"}</td>
                    <td className="py-3 pr-3 text-ink-2">{income ? "Masuk" : "Keluar"}</td>
                    <td className={cn("whitespace-nowrap py-3 text-right font-semibold", income ? "text-ok" : "text-ink")}>
                      {income ? "+" : "−"}{formatRupiah(Number(t.amount) || 0)}
                    </td>
                  </tr>
                );
              })}
              {recentRows.length === 0 && (
                <tr><td colSpan={4} className="py-4 text-ink-2">Belum ada transaksi.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <h2 className="text-[22px] font-bold text-ink">Pembukuan</h2>
        <p className="mb-4 mt-1 text-[15px] text-ink-2">Jurnal dibuat otomatis dari setiap transaksi.</p>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/admin/journal" className={buttonClass("secondary")}>Jurnal umum</Link>
          <Link href="/admin/bookkeeping" className={buttonClass("secondary")}>Buku besar</Link>
          <Link href="/admin/accounts" className={buttonClass("secondary")}>Daftar akun</Link>
          <Link href="/admin/reports" className={buttonClass("secondary")}>Laporan</Link>
        </div>
      </Card>
    </>
  );
}
