"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/feedback";
import { DUE_CLASS, addDaysIso, dueInfo } from "@/lib/admin/due";
import { useTodayIso } from "@/lib/admin/use-today";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import ProjectChip from "@/components/ui/ProjectChip";
import { buttonClass } from "@/components/ui/Button";

export type ProduksiTask = {
  id: number;
  title: string;
  dueDate: string | null;
  projectId: number | null;
  projectName: string | null;
  color: string | null;
};

export default function ProduksiClient({ tasks }: { tasks: ProduksiTask[] }) {
  const router = useRouter();
  const today = useTodayIso();
  const tomorrow = today ? addDaysIso(today, 1) : null;

  const [order, setOrder] = useState<number[]>(() => tasks.map((t) => t.id));
  const [doneIds, setDoneIds] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<number | null>(null);

  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  // Tugas yang dilewati pindah ke akhir antrean; sisanya urut tenggat (lewat tenggat dulu, tanpa tenggat terakhir).
  const visible = useMemo(() => {
    const open = order.filter((id) => !doneIds.has(id) && byId.has(id)).map((id) => byId.get(id)!);
    if (!today) return open;
    const rank = (t: ProduksiTask) => (t.dueDate ? (t.dueDate < today ? 0 : 1) : 2);
    const base = tasks.map((t) => t.id);
    const moved = order.filter((id, i) => base[i] !== id);
    if (moved.length === 0) {
      return [...open].sort((a, b) => rank(a) - rank(b) || (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
    }
    return open;
  }, [order, doneIds, byId, today, tasks]);

  const focus = visible[0];
  const rest = visible.slice(1, 11);

  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (refreshTimer.current) clearTimeout(refreshTimer.current); }, []);
  function scheduleRefresh() {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => router.refresh(), 1500);
  }

  function complete(task: ProduksiTask) {
    setBusy(task.id);
    setDoneIds((s) => new Set(s).add(task.id));
    fetch("/api/admin/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: task.id, status: "completed" }) })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d?.error || "Gagal menyelesaikan tugas.");
        toast.success(`Selesai: ${task.title}`);
        scheduleRefresh();
      })
      .catch((e) => {
        setDoneIds((s) => { const n = new Set(s); n.delete(task.id); return n; });
        toast.error(e instanceof Error ? e.message : "Gagal menyelesaikan tugas.");
      })
      .finally(() => setBusy(null));
  }

  function skip() {
    if (!focus) return;
    setOrder((o) => [...o.filter((id) => id !== focus.id), focus.id]);
  }

  const focusDue = focus ? dueInfo(focus.dueDate, today, tomorrow) : null;

  return (
    <>
      <section className="bg-terrazzo -mx-4 -mt-4 mb-5 px-4 pb-6 pt-4 md:mx-0 md:mt-0 md:rounded-[20px]">
        <div className="rounded-2xl bg-surface p-5">
          <h1 className="font-wide text-3xl font-extrabold">Lantai kerja</h1>
          <p className="mt-1 text-[15px] text-ink-2">{`${visible.length} tugas terbuka untuk Anda`}</p>
          <Link href="/admin/sop" className="mt-2 inline-block text-[13px] font-semibold text-brand-ink hover:underline">Buka SOP produksi</Link>
        </div>
      </section>

      {focus ? (
        <section aria-labelledby="fokus-judul" className="mb-5 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center gap-2 text-[15px]">
            {focus.projectId != null && focus.color ? (
              <>
                <ProjectChip color={focus.color} />
                <Link href={`/admin/projects/${focus.projectId}`} className="min-w-0 truncate font-semibold text-ink no-underline hover:underline">{focus.projectName ?? "Project"}</Link>
              </>
            ) : (
              <span className="text-ink-2">Tanpa project</span>
            )}
          </div>
          {focusDue && <p className={cn("text-sm font-semibold", DUE_CLASS[focusDue.tone])}>{focusDue.text}</p>}
          <h2 id="fokus-judul" className="font-wide text-[28px] font-extrabold leading-tight">{focus.title}</h2>
          <button className={buttonClass("primary", "md", "h-14 w-full text-[17px]")} disabled={busy === focus.id} onClick={() => complete(focus)}>
            Tandai selesai
          </button>
          {visible.length > 1 && (
            <button className={buttonClass("ghost", "md", "w-full")} onClick={skip}>Lewati dulu</button>
          )}
        </section>
      ) : (
        <Card className="mb-5">
          <p className="text-[15px] text-ink">Tidak ada tugas terbuka untuk Anda.</p>
          <Link href="/admin/schedule" className={buttonClass("secondary", "md", "mt-3")}>Buka Jadwal &amp; tugas</Link>
        </Card>
      )}

      {rest.length > 0 && (
        <Card>
          <h2 className="mb-2 text-[22px] font-bold text-ink">Berikutnya</h2>
          <ul>
            {rest.map((t) => {
              const info = dueInfo(t.dueDate, today, tomorrow);
              return (
                <li key={t.id}>
                  <label className="flex min-h-12 items-center gap-3.5 border-t border-line-soft py-1">
                    <input type="checkbox" className="h-5 w-5 accent-brand" checked={false} disabled={busy === t.id} onChange={() => complete(t)} />
                    <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{t.title}</span>
                    {info && <span className={cn("shrink-0 text-[13px] font-semibold", DUE_CLASS[info.tone])}>{info.text}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
