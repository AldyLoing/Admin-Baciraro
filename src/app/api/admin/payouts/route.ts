import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/utils/admin";
import { createAdminClient } from "@/utils/supabase/admin";
import { calculateDistribution } from "@/lib/admin/format";
import { auditMutation } from "@/lib/admin/audit";
import { getProjectExpenseState } from "@/lib/admin/finance";

type SelectedMember = {
  member_id: number | string | null;
  name: string | null;
  contribution_percent: number | string;
  tugas: string | null;
};

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { project_id, date, members } = await req.json();
  if (!project_id || !date) {
    return NextResponse.json({ error: "Pilih project dan tanggal payout." }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: project } = await supabase
    .from("projects")
    .select("id, name, status, total_value")
    .eq("id", project_id)
    .single();

  if (!project) return NextResponse.json({ error: "Project tidak ditemukan." }, { status: 404 });
  if (project.status !== "paid") {
    return NextResponse.json(
      { error: "Payout hanya bisa dibuat setelah project lunas (status Dibayar)." },
      { status: 400 }
    );
  }

  const nominal = Math.round((Number(project.total_value) || 0) * 100) / 100;
  if (nominal <= 0) {
    return NextResponse.json(
      { error: "Nilai total project belum diisi. Isi nilai project terlebih dahulu." },
      { status: 400 }
    );
  }

  const { data: existingPayout } = await supabase
    .from("payouts")
    .select("id, status")
    .eq("project_id", project.id)
    .neq("status", "cancelled")
    .limit(1);
  if (existingPayout && existingPayout.length > 0) {
    return NextResponse.json(
      { error: "Project ini sudah memiliki payout. Batalkan payout lama jika ingin membuat ulang." },
      { status: 400 }
    );
  }

  const { count: installmentCount } = await supabase
    .from("project_installments")
    .select("id", { count: "exact", head: true })
    .eq("project_id", project_id)
    .eq("status", "active");
  if ((installmentCount ?? 0) > 0) {
    return NextResponse.json(
      { error: "Project ini memakai cicilan — bagikan dari detail project setelah lunas." },
      { status: 400 }
    );
  }

  let selected: SelectedMember[] | null =
    Array.isArray(members) && members.length > 0 ? (members as SelectedMember[]) : null;

  if (!selected) {
    const { data: projectMembers } = await supabase
      .from("project_members")
      .select("member_id, name, contribution_percent, tugas")
      .eq("project_id", project_id)
      .is("removed_at", null);
    selected = (projectMembers ?? []).map((pm) => ({
      member_id: pm.member_id,
      name: pm.name ?? "Anggota",
      contribution_percent: Number(pm.contribution_percent),
      tugas: pm.tugas ?? null,
    }));
  }

  if (selected.length > 0) {
    const totalPercent = selected.reduce((s: number, m) => s + (Number(m.contribution_percent) || 0), 0);
    if (Math.round(totalPercent) !== 100) {
      return NextResponse.json(
        { error: `Total kontribusi harus 100% (sekarang ${totalPercent.toFixed(2)}%).` },
        { status: 400 }
      );
    }
  }

  const contribs = selected.map((m) => ({ percent: Number(m.contribution_percent) || 0 }));
  const expenseState = await getProjectExpenseState(supabase, project.id);
  const dist = calculateDistribution(nominal, contribs, 0, expenseState.unallocatedExpense);

  const insertData: Record<string, unknown> = {
    project_id: project.id,
    project_name: project.name,
    date,
    total_amount: Number(dist.total.toFixed(2)),
    orders_fee: Number(dist.kasAmount.toFixed(2)),
    net_amount: Number(dist.distributable.toFixed(2)),
    kas_optional_percent: 0,
    kas_optional_amount: 0,
    status: "pending",
    finalized_at: new Date().toISOString(),
    created_by: admin.id,
  };

  const { data: payout, error: err } = await supabase
    .from("payouts")
    .insert(insertData)
    .select("id")
    .single();

  if (err || !payout) {
    return NextResponse.json({ error: err?.message ?? "Gagal membuat payout." }, { status: 400 });
  }

  for (let i = 0; i < selected.length; i++) {
    const m = selected[i];
    const memberId = m.member_id ?? null;
    const name = m.name ?? "";
    const percent = Number(m.contribution_percent) || 0;

    let memberName = name;
    if (memberId && !name) {
      const { data: tm } = await supabase.from("team_members").select("name").eq("id", memberId).single();
      memberName = tm?.name ?? "Anggota";
    }

    const memberAmount = Number(dist.memberShares[i]?.amount ?? 0);

    const { error: merr } = await supabase.from("payout_members").insert({
      payout_id: payout.id,
      member_id: memberId,
      name: memberName,
      contribution_percent: percent,
      amount: Number(memberAmount.toFixed(2)),
      tugas: m.tugas === "" || m.tugas == null ? null : String(m.tugas).trim(),
    });
    if (merr) {
      return NextResponse.json(
        { error: "Payout dibuat, tapi gagal menyimpan sebagian rincian: " + merr.message },
        { status: 400 }
      );
    }
  }

  const ok = await auditMutation({
    supabase, admin, action: "create", entityType: "payout", entityId: payout.id,
    entityName: `${project.name} — ${date}`,
    after: { ...insertData, member_count: selected.length, nominal, expense_deducted: dist.expenseAmount },
  });
  if (!ok) return NextResponse.json({ error: "Payout dibuat, tetapi audit gagal. Periksa log server." }, { status: 500 });

  return NextResponse.json({ ok: true, id: payout.id, message: `Payout untuk "${project.name}" dibuat.` });
}

export async function DELETE(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await req.json();
  if (!id) return NextResponse.json({ error: "ID wajib diisi." }, { status: 400 });

  const supabase = createAdminClient();
  const { data: before } = await supabase.from("payouts").select("*").eq("id", id).single();
  if (!before) return NextResponse.json({ error: "Payout tidak ditemukan." }, { status: 404 });
  if (before.status === "cancelled") return NextResponse.json({ error: "Payout sudah dibatalkan." }, { status: 400 });
  if (before.status === "paid") {
    return NextResponse.json(
      { error: "Payout sudah dibayar (kas keluar tercatat) dan tidak bisa dibatalkan." },
      { status: 400 }
    );
  }

  const updates = { status: "cancelled" };
  const { error } = await supabase.from("payouts").update(updates).eq("id", id);
  if (error) return NextResponse.json({ error: "Gagal membatalkan: " + error.message }, { status: 400 });

  const ok = await auditMutation({
    supabase, admin, action: "cancel", entityType: "payout", entityId: Number(id),
    entityName: before ? `${before.project_name || "Payout"} — ${before.date}` : String(id),
    before, after: updates,
  });
  if (!ok) return NextResponse.json({ error: "Payout dibatalkan, tetapi audit gagal. Periksa log server." }, { status: 500 });

  return NextResponse.json({ ok: true });
}
