import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/utils/admin";
import { createAdminClient } from "@/utils/supabase/admin";
import { ensureExpenseFromPayout } from "@/lib/admin/transactions";
import { auditMutation } from "@/lib/admin/audit";

export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, status } = await req.json();
  if (!id || !["pending", "processing", "paid", "cancelled"].includes(status)) {
    return NextResponse.json({ error: "Parameter status tidak valid." }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: before, error: beforeErr } = await supabase.from("payouts").select("*").eq("id", id).single();
  if (beforeErr || !before) {
    return NextResponse.json({ error: beforeErr?.message ?? "Payout tidak ditemukan." }, { status: 404 });
  }

  if (status === "paid" && !before.finalized_at) {
    return NextResponse.json(
      { error: "Isi total riil pendapatan dulu sebelum menandai payout dibayar." },
      { status: 400 }
    );
  }

  if (status === "paid" && before.project_id) {
    const { data: projectTasks, error: tasksErr } = await supabase
      .from("tasks")
      .select("title, status")
      .eq("project_id", before.project_id);
    if (tasksErr) {
      return NextResponse.json({ error: "Gagal memeriksa tugas project: " + tasksErr.message }, { status: 500 });
    }
    const incomplete = (projectTasks ?? []).filter(
      (task) => task.status !== "completed" && task.status !== "cancelled"
    );
    if (incomplete.length > 0) {
      const names = incomplete.slice(0, 3).map((task) => `"${task.title}"`).join(", ");
      const suffix = incomplete.length > 3 ? `, +${incomplete.length - 3} lainnya` : "";
      return NextResponse.json(
        { error: `Payout belum bisa dibayar. ${incomplete.length} tugas project belum selesai: ${names}${suffix}.` },
        { status: 400 }
      );
    }
  }

  const { data: payout, error: updErr } = await supabase
    .from("payouts")
    .update({ status })
    .eq("id", id)
    .select("id, project_id, project_name, net_amount, finalized_at")
    .single();

  if (updErr || !payout) {
    return NextResponse.json({ error: updErr?.message ?? "Gagal update status." }, { status: 400 });
  }

  let expenseRecorded = false;
  if (status === "paid") {
    try {
      expenseRecorded = await ensureExpenseFromPayout(supabase, payout, admin.id);
    } catch (e) {
      return NextResponse.json(
        { error: `Status payout tersimpan, tapi gagal mencatat pengeluaran: ${e instanceof Error ? e.message : "unknown"}` },
        { status: 400 }
      );
    }
  }

  const ok = await auditMutation({
    supabase, admin, action: "update", entityType: "payout", entityId: Number(id),
    entityName: `${payout.project_name || "Payout"} — ${payout.id}`,
    before: before ? { status: before.status } : null,
    after: { status },
    extra: { expense_recorded: expenseRecorded },
  });
  if (!ok) return NextResponse.json({ error: "Status tersimpan, tetapi audit gagal. Periksa log server." }, { status: 500 });

  return NextResponse.json({
    ok: true,
    expenseRecorded,
    message:
      status === "paid"
        ? expenseRecorded
          ? "Status payout diperbarui & dicatat sebagai pengeluaran di buku kas."
          : "Status payout diperbarui (transaksi expense sudah tercatat sebelumnya)."
        : `Status payout diperbarui menjadi ${status}.`,
  });
}
