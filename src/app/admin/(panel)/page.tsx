import { redirect } from "next/navigation";
import { requireAdmin } from "@/utils/admin";
import { createAdminClient } from "@/utils/supabase/admin";
import DashboardClient from "./DashboardClient";
import type { MyTask, MyTaskGroup } from "@/components/admin/MyTasksCard";
import { loadProjectBoard, groupByPhase, openBillsFrom } from "@/lib/admin/project-board";
import { APP_TIME_ZONE } from "@/lib/admin/due";

export const revalidate = 30;

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin/login");

  const supabase = createAdminClient();

  const [
    { data: projects },
    { data: members },
    { data: transactions },
    { data: payoutMembers },
    { data: accounts },
    { data: journalLines },
    { data: tasks },
    { data: payouts },
  ] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, client_name, total_value, status, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("team_members")
      .select("id, name, role, photo_url")
      .order("name"),
    supabase
      .from("transactions")
      .select("date, type, amount, project_id, description, source")
      .eq("status", "active"),
    supabase
      .from("payout_members")
      .select("member_id, name, amount"),
    supabase
      .from("accounts")
      .select("code, name, type"),
    supabase
      .from("journal_entry_lines")
      .select("account_code, debit, credit, journal_entries!inner(status)")
      .eq("journal_entries.status", "active"),
    supabase
      .from("tasks")
      .select("id, title, status, assigned_to, priority, due_date, project_id")
      .neq("status", "cancelled"),
    supabase
      .from("payouts")
      .select("id, project_name, net_amount, status, kas_optional_amount, finalized_at"),
  ]);

  const board = await loadProjectBoard(supabase);
  const phaseColumns = groupByPhase(board).map((c) => ({
    ...c,
    projects: c.projects.slice(0, 4).map((p) => ({ id: p.id, name: p.name, color: p.color })),
    total: c.projects.length,
  }));
  const openBills = openBillsFrom(board).slice(0, 3);

  const allProjects = (projects ?? []) as any[];
  const allTx = transactions ?? [];
  const totalIncome = allTx.filter((t: any) => t.type === "income").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const totalExpense = allTx.filter((t: any) => t.type === "expense").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const kasRiil = totalIncome - totalExpense;

  // Pemasukan dan pengeluaran bulan ini (zona waktu aplikasi)
  const ym = new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE, year: "numeric", month: "2-digit" }).format(new Date()); // "2026-12"
  const thisMonthTx = allTx.filter((t: any) => String(t.date).startsWith(ym));
  const monthIncome = thisMonthTx.filter((t: any) => t.type === "income").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const monthExpense = thisMonthTx.filter((t: any) => t.type === "expense").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const accountList = (accounts ?? []) as any[];

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const now = new Date();
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const monthIdx = d.getMonth();
    const monthTx = allTx.filter((t: any) => {
      const td = new Date(t.date);
      return td.getMonth() === monthIdx && td.getFullYear() === d.getFullYear();
    });
    const income = monthTx.filter((t: any) => t.type === "income").reduce((s: number, t: any) => s + Number(t.amount), 0);
    const expense = monthTx.filter((t: any) => t.type === "expense").reduce((s: number, t: any) => s + Number(t.amount), 0);
    return { month: monthNames[monthIdx], income, expense };
  });

  const statusData = ["active", "completed", "paid"]
    .map((s) => ({
      name: s === "active" ? "Aktif" : s === "completed" ? "Selesai" : "Dibayar",
      value: allProjects.filter((p: any) => p.status === s).length,
      color: s === "active" ? "#60A5FA" : s === "completed" ? "#34D399" : "#10B981",
    }))
    .filter((s) => s.value > 0);

  const firstName = admin.name?.split(" ")[0] || "Admin";

  // --- Chart 1: Expense by Kategori (dynamic dari DB) ---
  const allLines = (journalLines ?? []) as any[];
  const lineByAccount = new Map<number, number>();
  for (const line of allLines) {
    if (line.debit > 0) {
      lineByAccount.set(line.account_code, (lineByAccount.get(line.account_code) || 0) + Number(line.debit));
    }
  }
  const expenseAccounts = accountList.filter((a: any) => a.type === "expense");
  const expenseByKategori = expenseAccounts
    .filter((a: any) => a.code !== 5119)
    .map((a: any) => ({ name: a.name, value: lineByAccount.get(a.code) || 0 }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);

  const EXPENSE_COLORS = ["#F59E0B", "#3B82F6", "#8B5CF6", "#10B981", "#EC4899", "#6366F1"];

  // --- Chart 2: Income by Client ---
  const incomeTxByProject = allTx.filter((t: any) => t.type === "income");
  const clientIncomeMap = new Map<string, number>();
  for (const tx of incomeTxByProject) {
    const project = allProjects.find((p: any) => p.id === tx.project_id);
    const client = project?.client_name || "Tanpa Klien";
    clientIncomeMap.set(client, (clientIncomeMap.get(client) || 0) + Number(tx.amount));
  }
  const incomeByClient = Array.from(clientIncomeMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  // --- Chart 3: Payout by Member (hanya amount > 0) ---
  const allPayoutMembers = (payoutMembers ?? []) as any[];
  const memberPayoutMap = new Map<string, { name: string; amount: number }>();
  for (const pm of allPayoutMembers) {
    if (!pm.amount || Number(pm.amount) <= 0) continue;
    const name = pm.name || "Unknown";
    const curr = memberPayoutMap.get(name) || { name, amount: 0 };
    curr.amount += Number(pm.amount) || 0;
    memberPayoutMap.set(name, curr);
  }
  const payoutByMember = Array.from(memberPayoutMap.values())
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);

  // --- Chart 4: Task by Assignee ---
  const allTasks = (tasks ?? []) as any[];
  const activeTasks = allTasks.filter((t: any) => t.status === "pending" || t.status === "active");
  const taskByAssigneeMap = new Map<number, { name: string; pending: number; active: number }>();
  for (const t of activeTasks) {
    if (!t.assigned_to) continue;
    const member = (members ?? []).find((m: any) => m.id === t.assigned_to);
    const name = member?.name || "Unknown";
    const curr = taskByAssigneeMap.get(t.assigned_to) || { name, pending: 0, active: 0 };
    if (t.status === "pending") curr.pending++;
    else curr.active++;
    taskByAssigneeMap.set(t.assigned_to, curr);
  }
  const taskByAssignee = Array.from(taskByAssigneeMap.values())
    .map((m) => ({ ...m, total: m.pending + m.active }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  // --- Menunggu Anda ---
  const allPayouts = (payouts ?? []) as any[];
  const pendingPayouts = allPayouts
    .filter((p: any) => p.status !== "paid" && !p.finalized_at)
    .map((p: any) => ({ id: Number(p.id), title: p.project_name || "Untitled", project_name: p.project_name }));

  // --- Tugas saya di project berjalan (untuk admin yang sedang login) ---
  const runningProjects = new Map<number, string>(
    allProjects.filter((p: any) => p.status === "active").map((p: any) => [Number(p.id), String(p.name)])
  );
  const myGroupMap = new Map<number, MyTaskGroup>();
  for (const t of allTasks) {
    if (Number(t.assigned_to) !== Number(admin.id)) continue;
    if (t.project_id == null || !runningProjects.has(Number(t.project_id))) continue;
    if (t.status !== "pending" && t.status !== "active" && t.status !== "completed") continue;
    const pid = Number(t.project_id);
    const group = myGroupMap.get(pid) ?? { projectId: pid, projectName: runningProjects.get(pid)!, tasks: [] };
    group.tasks.push({
      id: Number(t.id),
      title: t.title || "Tanpa judul",
      status: t.status,
      dueDate: t.due_date ? String(t.due_date).slice(0, 10) : null,
    } satisfies MyTask);
    myGroupMap.set(pid, group);
  }
  const openCount = (g: MyTaskGroup) => g.tasks.filter((t) => t.status !== "completed").length;
  const myTaskGroups = Array.from(myGroupMap.values())
    .map((g) => ({
      ...g,
      // belum selesai dulu (tenggat terdekat di atas), yang sudah selesai di bawah
      tasks: [...g.tasks].sort((a, b) => {
        const ac = a.status === "completed" ? 1 : 0;
        const bc = b.status === "completed" ? 1 : 0;
        if (ac !== bc) return ac - bc;
        return (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31");
      }),
    }))
    .sort((a, b) => openCount(b) - openCount(a) || a.projectName.localeCompare(b.projectName));

  return (
    <DashboardClient
      firstName={firstName}
      kasRiil={kasRiil}
      monthIncome={monthIncome}
      monthExpense={monthExpense}
      monthly={monthly}
      statusData={statusData}
      expenseByKategori={expenseByKategori}
      expenseColors={EXPENSE_COLORS}
      incomeByClient={incomeByClient}
      payoutByMember={payoutByMember}
      taskByAssignee={taskByAssignee}
      pendingPayouts={pendingPayouts}
      openBills={openBills}
      phaseColumns={phaseColumns}
      myTaskGroups={myTaskGroups}
    />
  );
}
