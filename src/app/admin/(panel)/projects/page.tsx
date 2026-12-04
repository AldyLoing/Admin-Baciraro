import Link from "next/link";
import { requireAdmin } from "@/utils/admin";
import { createAdminClient } from "@/utils/supabase/admin";
import { formatRupiah } from "@/lib/admin/format";
import { groupByPhase, loadProjectBoard } from "@/lib/admin/project-board";
import ProjectBoard from "@/components/admin/ProjectBoard";
import PageHeader from "@/components/ui/PageHeader";
import { buttonClass } from "@/components/ui/Button";
import ProjectsClient from "./ProjectsClient";

export const revalidate = 30;

function ViewToggle({ current }: { current: "papan" | "daftar" }) {
  const base = "inline-flex h-9 items-center rounded-[7px] px-3.5 text-sm font-semibold no-underline";
  return (
    <div role="group" aria-label="Tampilan" className="flex rounded-[10px] border border-line-2 bg-surface p-[3px]">
      <Link href="/admin/projects" aria-current={current === "papan" ? "page" : undefined} className={`${base} ${current === "papan" ? "bg-ink text-canvas" : "text-ink-2"}`}>
        Papan
      </Link>
      <Link href="/admin/projects?view=daftar" aria-current={current === "daftar" ? "page" : undefined} className={`${base} ${current === "daftar" ? "bg-ink text-canvas" : "text-ink-2"}`}>
        Daftar
      </Link>
    </div>
  );
}

export default async function AdminProjectsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const supabase = createAdminClient();

  if (view === "daftar") {
    const admin = await requireAdmin();

    const { data: projects } = await supabase
      .from("projects")
      .select("id, name, client_name, total_value, status, created_at")
      .order("created_at", { ascending: false });

    // Sisa tagihan per project = total_value − Σ income "Pembayaran klien%"
    const ids = (projects ?? []).map((p) => p.id);
    const paidMap = new Map<number, number>();
    if (ids.length > 0) {
      const { data: incomeRows } = await supabase
        .from("transactions")
        .select("project_id, amount, status")
        .eq("type", "income")
        .neq("status", "void")
        .like("source", "Pembayaran klien%")
        .in("project_id", ids);
      for (const r of incomeRows ?? []) {
        const pid = Number(r.project_id);
        paidMap.set(pid, (paidMap.get(pid) ?? 0) + (Number(r.amount) || 0));
      }
    }

    const isAdmin = admin?.is_admin ?? false;

    const normalizedProjects = (projects ?? []).map((p: any) => ({
      id: String(p.id),
      name: p.name,
      client_name: p.client_name,
      total_value: Number(p.total_value),
      status: p.status,
      created_at: p.created_at,
      sisa_tagihan: Math.max(0, Math.round(((Number(p.total_value) || 0) - (paidMap.get(Number(p.id)) ?? 0)) * 100) / 100),
    }));

    return (
      <>
        <div className="mb-4 flex justify-end">
          <ViewToggle current="daftar" />
        </div>
        <ProjectsClient projects={normalizedProjects} isAdmin={isAdmin} />
      </>
    );
  }

  const board = await loadProjectBoard(supabase);
  const columns = groupByPhase(board);
  const running = columns.reduce((s, c) => s + c.projects.length, 0);
  const totalValue = columns.reduce((s, c) => s + c.projects.reduce((a, p) => a + p.totalValue, 0), 0);

  return (
    <>
      <PageHeader
        title="Project"
        description={`${running} project berjalan, total nilai ${formatRupiah(totalValue)}. Fase dihitung dari status, tugas, dan pembayaran.`}
        actions={
          <>
            <ViewToggle current="papan" />
            <Link href="/admin/projects/new" className={buttonClass("primary")}>Project baru</Link>
          </>
        }
      />
      <ProjectBoard columns={columns} />
    </>
  );
}
