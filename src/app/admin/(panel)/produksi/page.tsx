import { redirect } from "next/navigation";
import { requireAdmin } from "@/utils/admin";
import { createAdminClient } from "@/utils/supabase/admin";
import { projectColor } from "@/lib/admin/phase";
import ProduksiClient, { type ProduksiTask } from "./ProduksiClient";

export const revalidate = 0;

export default async function ProduksiPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin/login");
  const supabase = createAdminClient();

  const { data: tasks } = await supabase
    .from("tasks")
    .select("id, title, status, due_date, project_id")
    .eq("assigned_to", admin.id)
    .in("status", ["pending", "active"])
    .order("due_date", { ascending: true, nullsFirst: false });

  const rows = (tasks ?? []) as Array<{ id: number; title: string | null; due_date: string | null; project_id: number | null }>;
  const projectIds = Array.from(new Set(rows.map((t) => t.project_id).filter((v): v is number => v != null)));
  const nameById = new Map<number, string>();
  if (projectIds.length > 0) {
    const { data: projects } = await supabase.from("projects").select("id, name").in("id", projectIds);
    for (const p of projects ?? []) nameById.set(Number(p.id), String(p.name));
  }

  const list: ProduksiTask[] = rows.map((t) => {
    const projectId = t.project_id == null ? null : Number(t.project_id);
    return {
      id: Number(t.id),
      title: t.title || "Tanpa judul",
      dueDate: t.due_date ? String(t.due_date).slice(0, 10) : null,
      projectId,
      projectName: projectId != null ? nameById.get(projectId) ?? null : null,
      color: projectId != null ? projectColor(projectId) : null,
    };
  });

  return <ProduksiClient tasks={list} />;
}
