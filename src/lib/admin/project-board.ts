import type { SupabaseClient } from "@supabase/supabase-js";
import { BAGI_HASIL_WINDOW_DAYS, BOARD_PHASES, PHASE_HINT, PHASE_LABEL, computeSisaTagihan, deriveProjectPhase, projectColor, type ProjectPhase } from "./phase";

export type BoardProject = {
  id: number;
  name: string;
  clientName: string | null;
  totalValue: number;
  status: string;
  phase: ProjectPhase;
  paidKlien: number;      // Σ pembayaran klien
  sisaTagihan: number;
  tasksDone: number;      // hanya dihitung untuk status 'active'; selain itu 0
  tasksTotal: number;     // tugas non-cancelled; hanya untuk status 'active'; selain itu 0
  color: string;          // projectColor(id)
  createdAt: string;
};

/** Baca-saja. Tidak boleh ada insert/update/delete di file ini. */
export async function loadProjectBoard(supabase: SupabaseClient): Promise<BoardProject[]> {
  // Q1: semua project
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, client_name, total_value, status, created_at, completed_at")
    .order("created_at", { ascending: false });
  const list = (projects ?? []) as Array<{ id: number; name: string; client_name: string | null; total_value: number; status: string; created_at: string; completed_at: string | null }>;
  if (list.length === 0) return [];
  const ids = list.map((p) => Number(p.id));

  // Q2: pembayaran klien (aturan sama dengan projects/page.tsx)
  const { data: incomeRows } = await supabase
    .from("transactions")
    .select("project_id, amount")
    .eq("type", "income")
    .neq("status", "void")
    .like("source", "Pembayaran klien%")
    .in("project_id", ids);
  const paidMap = new Map<number, number>();
  for (const r of incomeRows ?? []) paidMap.set(Number(r.project_id), (paidMap.get(Number(r.project_id)) ?? 0) + (Number(r.amount) || 0));

  // Q3: tugas, hanya untuk project aktif (menghindari batas 1.000 baris)
  const activeIds = list.filter((p) => p.status === "active").map((p) => Number(p.id));
  const taskMap = new Map<number, string[]>();
  if (activeIds.length > 0) {
    const { data: taskRows } = await supabase.from("tasks").select("project_id, status").in("project_id", activeIds);
    for (const t of taskRows ?? []) {
      const pid = Number(t.project_id);
      taskMap.set(pid, [...(taskMap.get(pid) ?? []), String(t.status)]);
    }
  }

  // Q4a: payout yang belum final (semua project)
  // Q4b: semua payout milik project 'paid' yang completed_at-nya masih dalam jendela
  const cutoff = Date.now() - BAGI_HASIL_WINDOW_DAYS * 86_400_000;
  const recentPaidIds = list
    .filter((p) => p.status === "paid" && p.completed_at && new Date(p.completed_at).getTime() >= cutoff)
    .map((p) => Number(p.id));
  const payoutMap = new Map<number, string[]>();
  const [{ data: openPayouts }, recentRes] = await Promise.all([
    supabase.from("payouts").select("project_id, status").in("status", ["pending", "processing"]).not("project_id", "is", null),
    recentPaidIds.length > 0
      ? supabase.from("payouts").select("project_id, status").in("project_id", recentPaidIds)
      : Promise.resolve({ data: [] as Array<{ project_id: number; status: string }> }),
  ]);
  for (const r of [...(openPayouts ?? []), ...(recentRes.data ?? [])]) {
    const pid = Number(r.project_id);
    payoutMap.set(pid, [...(payoutMap.get(pid) ?? []), String(r.status)]);
  }

  return list.map((p) => {
    const id = Number(p.id);
    const paidKlien = paidMap.get(id) ?? 0;
    const sisaTagihan = computeSisaTagihan(Number(p.total_value), paidKlien);
    const statuses = taskMap.get(id) ?? [];
    const live = statuses.filter((s) => s !== "cancelled");
    return {
      id,
      name: p.name,
      clientName: p.client_name,
      totalValue: Number(p.total_value) || 0,
      status: p.status,
      phase: deriveProjectPhase({ status: p.status, taskStatuses: statuses, sisaTagihan, payoutStatuses: payoutMap.get(id) ?? [], completedAt: p.completed_at }),
      paidKlien,
      sisaTagihan,
      tasksDone: live.filter((s) => s === "completed").length,
      tasksTotal: live.length,
      color: projectColor(id),
      createdAt: p.created_at,
    };
  });
}

export type PhaseColumn = { phase: ProjectPhase; label: string; hint: string; projects: BoardProject[] };

export function groupByPhase(board: BoardProject[]): PhaseColumn[] {
  return BOARD_PHASES.map((phase) => ({
    phase,
    label: PHASE_LABEL[phase],
    hint: PHASE_HINT[phase],
    projects: board.filter((p) => p.phase === phase).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  }));
}

export type OpenBill = { projectId: number; name: string; color: string; sisaTagihan: number; paidKlien: number; totalValue: number };

/** Tagihan terbuka = fase 'menagih', ATAU status 'active' yang sudah dibayar sebagian. Urut sisa terbesar dulu. */
export function openBillsFrom(board: BoardProject[]): OpenBill[] {
  return board
    .filter((p) => p.phase === "menagih" || (p.status === "active" && p.paidKlien > 0 && p.sisaTagihan > 0))
    .sort((a, b) => b.sisaTagihan - a.sisaTagihan)
    .map((p) => ({ projectId: p.id, name: p.name, color: p.color, sisaTagihan: p.sisaTagihan, paidKlien: p.paidKlien, totalValue: p.totalValue }));
}
