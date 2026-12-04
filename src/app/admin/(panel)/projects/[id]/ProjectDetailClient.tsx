"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatRupiah, formatDate, KAS_PERCENT } from "@/lib/admin/format";
import { isPayoutExpense } from "@/lib/admin/finance";

type Project = {
  id: string;
  name: string;
  client_name: string | null;
  description: string | null;
  total_value: number;
  status: string;
  created_at: string;
  completed_at: string | null;
  attachments?: Attachment[] | string | null;
};

type Member = {
  pm_id: number;
  member_id: number | null;
  name: string;
  role: string | null;
  avatar_url?: string | null;
  contribution_percent: number;
  amount: number | null;
  tugas: string | null;
};

type AllMember = { id: number; name: string; role: string };
type AccountInfo = { code: number; name: string; type: string };

type TxRow = { id: string; date: string; type: string; amount: number; source: string; description: string; reference: string; account_code?: number | null; status?: string };
type PayoutRow = { id: string; date: string; total_amount: number; orders_fee: number; net_amount: number; status: string; kas_optional_amount: number; expense_amount: number };
type ActivityRow = { id: number; user_name: string; action: string; entity_name: string; details: unknown; created_at: string };
type Attachment = { name: string; url: string; size: number; uploaded_at: string };
type InstallmentRow = { id: number; installment_no: number; amount: number; date: string; note: string | null; status: string; payout_id: number | null };
type TaskRow = { id: string; title: string; description: string | null; status: string; due_date: string | null; priority: string; assigned_to: number | null };

type Props = {
  project: Project;
  members: Member[];
  allMembers: AllMember[];
  accounts: AccountInfo[];
  currentUserId: number;
  isAdmin: boolean;
  statusLabel: Record<string, string>;
  statusColor: Record<string, string>;
  transactions: TxRow[];
  payouts: PayoutRow[];
  activities: ActivityRow[];
  installments: InstallmentRow[];
  tasks: TaskRow[];
  sisaTagihan: number;
  paidKlien: number;
  totalIncome: number;
  totalExpense: number;
  unallocatedExpense: number;
  totalPaidPayout: number;
  pendingPayout: number;
  dist: {
    total: number;
    expenseAmount: number;
    kasAmount: number;
    distributable: number;
    totalPercent: number;
  };
};

const inputCls = "w-full px-4 py-2.5 rounded-lg border border-white/10 bg-[#0d0d0d] text-white placeholder:text-white/25 focus:border-[#D97A2B] focus:ring-2 focus:ring-[#D97A2B]/20 outline-none transition";
const selectCls = "w-full px-4 py-2.5 rounded-lg border border-white/10 bg-[#0d0d0d] text-white focus:border-[#D97A2B] focus:ring-2 focus:ring-[#D97A2B]/20 outline-none transition";

type Tab = "ringkasan" | "keuangan" | "anggota" | "produksi" | "dokumen" | "aktivitas";
type ProductionTrack = "persiapan" | "infinite-book" | "piala" | "medali" | "stiker" | "target" | "handover" | "publikasi" | "other";

const productionTracks: { key: ProductionTrack; label: string; badge: string }[] = [
  { key: "persiapan", label: "Persiapan", badge: "border-white/10 bg-white/5 text-white/70" },
  { key: "infinite-book", label: "Infinite Book", badge: "border-[#D97A2B]/30 bg-[#D97A2B]/10 text-[#E9A64E]" },
  { key: "piala", label: "Piala", badge: "border-blue-500/20 bg-blue-500/10 text-blue-300" },
  { key: "medali", label: "Medali", badge: "border-amber-500/20 bg-amber-500/10 text-amber-300" },
  { key: "stiker", label: "Stiker", badge: "border-violet-500/20 bg-violet-500/10 text-violet-300" },
  { key: "target", label: "Target Harian", badge: "border-orange-500/20 bg-orange-500/10 text-orange-300" },
  { key: "handover", label: "Serah Terima", badge: "border-emerald-500/20 bg-emerald-500/10 text-emerald-300" },
  { key: "publikasi", label: "Publikasi Setelah Pengiriman", badge: "border-white/10 bg-white/5 text-white/50" },
  { key: "other", label: "Tugas Lain", badge: "border-white/10 bg-white/5 text-white/50" },
];

const documentationRules = [
  "Minimal 1 foto setiap tahap yang berlaku; tahap penting juga menyertakan video pendek.",
  "Dokumentasi diambil saat proses berlangsung, bukan dikumpulkan di akhir.",
  "Pengambilan gambar dari posisi aman, tidak menghalangi operator, dan tidak membuka pelindung alat.",
  "Berkas disimpan lokal dengan nama YYYYMMDD_KODE-PRODUKSI_NomorTahap_nama.jpg.",
  "Live report cukup Story kegiatan oleh Given, dengan caption singkat.",
  "Upload lengkap ke web dan Drive dilakukan setelah clean up, dikelompokkan per tahap.",
];

const documentationNotes = [
  "Marlon hanya QC dan tidak ditugaskan mengambil dokumentasi, memperbaiki, mengemas, atau membersihkan.",
  "Jika Given menjadi pelaksana utama, Aldy mengambil dokumentasi tahap tersebut; jika Aldy menjadi pelaksana utama, Given mengambil dokumentasi.",
  "Video wajib pada tahap persiapan bahan, cacah, sitpress/oven, pemotongan, penjilidan/pemasangan baut, dan QC.",
  "Urutan Piala pada project ini: kemas → clean up → upload. SOP Piala global belum diubah.",
];

const productionStatusLabel: Record<string, string> = {
  pending: "Menunggu",
  active: "Berjalan",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

const productionStatusClass: Record<string, string> = {
  pending: "bg-gray-500/10 text-gray-400",
  active: "bg-blue-500/10 text-blue-400",
  completed: "bg-emerald-500/10 text-emerald-400",
  cancelled: "bg-red-500/10 text-red-400",
};

function getProductionTrack(title: string): ProductionTrack {
  if (/^Persiapan\b/i.test(title)) return "persiapan";
  if (/^Infinite Book\b/i.test(title)) return "infinite-book";
  if (/^Piala\b/i.test(title)) return "piala";
  if (/^Medali\b/i.test(title)) return "medali";
  if (/^Stiker\b/i.test(title)) return "stiker";
  if (/^Target Harian\b/i.test(title)) return "target";
  if (/^Serahkan\b/i.test(title)) return "handover";
  if (/^Publikasi\b/i.test(title)) return "publikasi";
  return "other";
}

function getStageCode(title: string): string | null {
  const match = title.match(/^(?:Persiapan|Infinite Book|Piala|Medali|Stiker|Target Harian|Serahkan|Publikasi)\s+(\d+)\s+-\s+/i);
  if (match) return match[1];
  if (/^Piala\s*-\s*Kemas/i.test(title)) return "PACK";
  return null;
}

function extractSection(description: string | null, label: string): string | null {
  if (!description) return null;
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = description.match(
    new RegExp(`(?:^|\\n)${escaped}:\\s*([\\s\\S]*?)(?=\\n(?:Pelaksana|Dokumentasi|QC tahap):|$)`)
  );
  return match?.[1].trim() || null;
}

export default function ProjectDetailClient({
  project: initialProject,
  members: initialMembers,
  allMembers,
  accounts,
  currentUserId,
  isAdmin,
  statusLabel,
  statusColor,
  transactions: initialTx,
  payouts: initialPayouts,
  activities: initialActivities,
  installments: initialInstallments,
  tasks,
  sisaTagihan,
  paidKlien,
  totalIncome,
  totalExpense,
  unallocatedExpense,
  totalPaidPayout,
  pendingPayout,
  dist,
}: Props) {
  const router = useRouter();
  const [project, setProject] = useState(initialProject);
  const [members, setMembers] = useState(initialMembers);
  const [taskRows, setTaskRows] = useState(tasks);
  const [taskUpdating, setTaskUpdating] = useState<string | null>(null);
  const tx = initialTx;
  const [payouts] = useState(initialPayouts);
  const [activities] = useState(initialActivities);
  const [activeTab, setActiveTab] = useState<Tab>("ringkasan");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: initialProject.name,
    client_name: initialProject.client_name ?? "",
    description: initialProject.description ?? "",
    total_value: String(initialProject.total_value),
    status: initialProject.status,
  });
  const [addingMember, setAddingMember] = useState(false);
  const [addType, setAddType] = useState<"member" | "external">("member");
  const [newMemberId, setNewMemberId] = useState("");
  const [newName, setNewName] = useState("");
  const [newPercent, setNewPercent] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newTugas, setNewTugas] = useState("");
  const [editingTugas, setEditingTugas] = useState<{ pm_id: number; value: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>(() => {
    try {
      const value = initialProject.attachments;
      const parsed = typeof value === "string" ? JSON.parse(value) : value ?? [];
      return Array.isArray(parsed) ? parsed.filter((a: { removed_at?: string | null }) => !a.removed_at) : [];
    } catch { return []; }
  });
  const [uploading, setUploading] = useState(false);
  const [instAmount, setInstAmount] = useState("");
  const [instDate, setInstDate] = useState(new Date().toISOString().slice(0, 10));
  const [instNote, setInstNote] = useState("");
  const [instLoading, setInstLoading] = useState<string | null>(null);
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [expenseSource, setExpenseSource] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAccount, setExpenseAccount] = useState(String(accounts[0]?.code ?? 5119));
  const [expenseLoading, setExpenseLoading] = useState(false);
  const installments = initialInstallments;

  function showError(msg: string) { setError(msg); setSuccess(null); }
  function showSuccess(msg: string) { setSuccess(msg); setError(null); }

  async function completeTask(task: TaskRow) {
    if (!confirm(`Tandai "${task.title}" selesai?`)) return;
    setTaskUpdating(task.id);
    const res = await fetch("/api/admin/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, status: "completed" }),
    });
    const data = await res.json();
    setTaskUpdating(null);
    if (!res.ok || !data.ok) {
      showError(data.error ?? "Gagal menandai tugas selesai.");
      return;
    }
    setTaskRows((prev) => prev.map((row) => (row.id === task.id ? { ...row, status: "completed" } : row)));
    showSuccess("Tugas ditandai selesai.");
    router.refresh();
  }

  async function saveProject() {
    setLoading(true);
    setError(null);
    const value = form.total_value === "" ? 0 : Number(form.total_value);
    if (!form.name.trim()) { showError("Nama project wajib diisi."); setLoading(false); return; }
    if (isNaN(value) || value < 0) { showError("Nilai project tidak boleh negatif."); setLoading(false); return; }
    const res = await fetch("/api/admin/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: project.id, name: form.name.trim(), client_name: form.client_name.trim() || null, description: form.description.trim() || null, total_value: value, status: form.status }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) { showError("Gagal menyimpan: " + (data.error ?? "unknown")); setLoading(false); return; }
    setProject((p) => ({ ...p, ...form, total_value: value, completed_at: form.status === "active" ? null : (p.completed_at ?? new Date().toISOString()) }));
    setEditing(false);
    showSuccess("Project berhasil diperbarui.");
    setLoading(false);
    router.refresh();
  }

  async function addMemberRow() {
    setError(null);
    const memberId = addType === "member" ? Number(newMemberId) : null;
    const memberName = addType === "external" ? newName.trim() : "";
    if (!memberId && !memberName) { showError(addType === "member" ? "Pilih anggota terlebih dahulu." : "Isi nama kontributor terlebih dahulu."); return; }
    if (!newPercent || Number(newPercent) <= 0) { showError("Persentase kontribusi harus lebih dari 0."); return; }
    const currentTotal = members.reduce((s, m) => s + m.contribution_percent, 0);
    if (currentTotal + Number(newPercent) > 100) { showError(`Total kontribusi melebihi 100% (sekarang ${currentTotal}% + ${newPercent}%).`); return; }
    const res = await fetch("/api/admin/project-members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project_id: project.id, member_id: memberId, name: addType === "external" ? memberName : undefined, contribution_percent: Number(newPercent), amount: newAmount === "" ? null : Number(newAmount), tugas: newTugas.trim() || undefined }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) { showError("Gagal menambahkan kontributor: " + (data.error ?? "unknown")); return; }
    const chosen = memberId ? allMembers.find((m) => m.id === memberId) : null;
    setMembers((prev) => [...prev, { pm_id: Date.now(), member_id: memberId, name: chosen?.name ?? memberName, role: chosen?.role ?? null, avatar_url: chosen ? undefined : null, contribution_percent: Number(newPercent), amount: newAmount === "" ? null : Number(newAmount), tugas: newTugas.trim() || null }]);
    setNewMemberId(""); setNewName(""); setNewPercent(""); setNewAmount(""); setNewTugas(""); setAddType("member"); setAddingMember(false);
    showSuccess("Kontributor ditambahkan.");
    router.refresh();
  }

  async function removeMember(pmId: number, memberName: string) {
    if (!confirm(`Keluarkan ${memberName} dari project ini? Anggota bisa ditambahkan kembali nanti.`)) return;
    const res = await fetch("/api/admin/project-members", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: pmId }) });
    const data = await res.json();
    if (!res.ok || !data.ok) { showError("Gagal menghapus: " + (data.error ?? "unknown")); return; }
    setMembers((prev) => prev.filter((m) => m.pm_id !== pmId));
    showSuccess(`${memberName} dihapus dari project.`);
    router.refresh();
  }

  async function saveTugas(pmId: number) {
    const value = editingTugas?.value.trim() ?? "";
    setError(null);
    const res = await fetch("/api/admin/project-members", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: pmId, tugas: value || null }) });
    const data = await res.json();
    if (!res.ok || !data.ok) { showError("Gagal menyimpan tugas: " + (data.error ?? "unknown")); return; }
    setMembers((prev) => prev.map((m) => (m.pm_id === pmId ? { ...m, tugas: value || null } : m)));
    setEditingTugas(null);
    showSuccess("Tugas diperbarui.");
    router.refresh();
  }

  async function deleteProject() {
    if (!confirm("Arsipkan project ini? Semua data (transaksi, anggota, lampiran) tetap tersimpan dan tidak dihapus.")) return;
    const res = await fetch("/api/admin/projects", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: project.id }) });
    const data = await res.json();
    if (!res.ok || !data.ok) { showError("Gagal menghapus: " + (data.error ?? "unknown")); return; }
    router.push("/admin/projects");
    router.refresh();
  }

  async function uploadAttachment() {
    const input = document.createElement("input");
    input.type = "file";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setUploading(true);
      const res = await fetch(`/api/admin/projects/${project.id}/attachments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, url: "", size: file.size }),
      });
      const data = await res.json();
      setUploading(false);
      if (!res.ok || !data.ok) { showError("Gagal upload: " + (data.error ?? "unknown")); return; }
      setAttachments(data.attachments ?? []);
      showSuccess("File ditambahkan.");
    };
    input.click();
  }

  async function removeAttachment(index: number) {
    if (!confirm("Hapus file ini dari daftar lampiran? File tetap tersimpan di penyimpanan dan audit tercatat.")) return;
    const res = await fetch(`/api/admin/projects/${project.id}/attachments`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ index }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) { showError("Gagal menghapus: " + (data.error ?? "unknown")); return; }
    setAttachments(data.attachments ?? []);
    showSuccess("File dihapus.");
  }

  const availableNewMembers = allMembers.filter((m) => !members.some((mm) => mm.member_id === m.id));

  async function addInstallment() {
    const amount = Number(instAmount);
    if (!amount || amount <= 0 || isNaN(amount)) { showError("Nominal cicilan harus lebih dari 0."); return; }
    setInstLoading("add");
    setError(null);
    const res = await fetch(`/api/admin/projects/${project.id}/installments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, date: instDate, note: instNote.trim() || undefined }),
    });
    const data = await res.json();
    setInstLoading(null);
    if (!res.ok || !data.ok) { showError("Gagal menambah cicilan: " + (data.error ?? "unknown")); return; }
    setInstAmount(""); setInstNote("");
    if (data.lunas) setProject((p) => ({ ...p, status: "paid", completed_at: p.completed_at ?? new Date().toISOString() }));
    showSuccess(data.message ?? "Cicilan dicatat.");
    router.refresh();
  }

  async function distributeInstallment(inst: InstallmentRow) {
    if (!confirm(`Bagikan Cicilan ${inst.installment_no} senilai ${formatRupiah(inst.amount)} ke tim sekarang?\n\nFee Kas Baciraro 10% dihitung dari bruto, lalu pengeluaran project yang belum tertutup ikut dipotong. Akan dibuat 1 payout yang tinggal diproses.`)) return;
    setInstLoading(String(inst.id));
    setError(null);
    const res = await fetch(`/api/admin/projects/${project.id}/installments/${inst.id}/distribute`, { method: "POST" });
    const data = await res.json();
    setInstLoading(null);
    if (!res.ok || !data.ok) { showError("Gagal membagikan: " + (data.error ?? "unknown")); return; }
    showSuccess(data.message ?? "Cicilan dibagikan ke tim.");
    router.refresh();
  }

  async function voidInstallment(inst: InstallmentRow) {
    if (!confirm(`Batalkan Cicilan ${inst.installment_no} senilai ${formatRupiah(inst.amount)}?\n\nPemasukan kas ikut dibatalkan (netral) dan sisa tagihan kembali. Riwayat tetap tersimpan.`)) return;
    setInstLoading(`v${inst.id}`);
    setError(null);
    const res = await fetch(`/api/admin/projects/${project.id}/installments`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: inst.id }),
    });
    const data = await res.json();
    setInstLoading(null);
    if (!res.ok || !data.ok) { showError("Gagal membatalkan: " + (data.error ?? "unknown")); return; }
    if (data.status) setProject((p) => ({ ...p, status: data.status }));
    showSuccess(data.message ?? "Cicilan dibatalkan.");
    router.refresh();
  }

  async function addExpense() {
    const amount = Number(expenseAmount);
    if (!expenseSource.trim()) { showError("Keterangan pengeluaran wajib diisi."); return; }
    if (!amount || isNaN(amount) || amount <= 0) { showError("Nominal pengeluaran harus lebih dari 0."); return; }
    setExpenseLoading(true);
    setError(null);
    const res = await fetch("/api/admin/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: expenseDate,
        type: "expense",
        amount,
        source: expenseSource.trim(),
        description: expenseDescription.trim(),
        project_id: project.id,
        account_code: Number(expenseAccount) || 5119,
      }),
    });
    const data = await res.json();
    setExpenseLoading(false);
    if (!res.ok || !data.ok) { showError("Gagal menambah pengeluaran: " + (data.error ?? "unknown")); return; }
    setExpenseSource("");
    setExpenseAmount("");
    setExpenseDescription("");
    showSuccess(`Pengeluaran dicatat (${data.reference}).`);
    router.refresh();
  }

  async function voidExpense(row: TxRow) {
    if (!confirm(`Batalkan pengeluaran "${row.source}" senilai ${formatRupiah(row.amount)}?`)) return;
    setExpenseLoading(true);
    setError(null);
    const res = await fetch("/api/admin/transactions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id }),
    });
    const data = await res.json();
    setExpenseLoading(false);
    if (!res.ok || !data.ok) { showError("Gagal membatalkan pengeluaran: " + (data.error ?? "unknown")); return; }
    showSuccess("Pengeluaran dibatalkan.");
    router.refresh();
  }

  const expenseRows = tx.filter(
    (row) => row.type === "expense" && row.status !== "void" && !isPayoutExpense(row)
  );
  const accountMap = new Map(accounts.map((account) => [account.code, account.name]));
  const remainingFunds = totalIncome - totalExpense - totalPaidPayout;
  const memberNameById = new Map(allMembers.map((member) => [member.id, member.name]));
  const productionGroups = productionTracks
    .map((track) => ({
      ...track,
      tasks: taskRows.filter((task) => getProductionTrack(task.title) === track.key),
    }))
    .filter((track) => track.tasks.length > 0);
  const completedProductionTasks = taskRows.filter((task) => task.status === "completed").length;
  const videoProductionTasks = taskRows.filter((task) => /video/i.test(task.description ?? "")).length;
  const isBiieProject = project.name === "Annual Games 2026 PT BIIE" && project.client_name === "PT BIIE";
  const projectDocumentationRules = isBiieProject ? [
    "Minimal 1 foto proses dan hasil setiap tahap/batch; tahap penting juga direkam sebagai video pendek.",
    "Given mendokumentasikan proses. Aldy mendokumentasikan pekerjaan Given hanya saat tidak menjadi operator.",
    "Saat dokumentator tidak tersedia, pilih anggota yang tidak menjadi operator atau atur jeda pengambilan yang aman.",
    "Simpan berkas mentah per tanggal, produk, tahap, dan batch; jangan merekam sambil mengoperasikan alat.",
    "Editing, artikel web, carousel, Reels, serta upload Instagram/TikTok/Facebook menyusul setelah barang dikirim.",
  ] : documentationRules;
  const projectDocumentationNotes = isBiieProject ? [
    "Given sendiri mengerjakan pilah, cuci, jemur, dan seluruh pembelian ke luar. Marlon fokus QC dan pemeriksaan ulang.",
    "Aldy mengoperasikan injeksi. Owen menangani pendinginan, pelepasan mould, dan perapian medali. Calvin melubangi medali.",
    "Owen memotong papan hasil oven sesuai pola desain final yang disetujui, bukan ukuran usulan.",
    "9 November: sampel dan penyesuaian ukuran Owen, lalu file ukuran fix/pola Given dan persetujuan klien sebelum potong massal.",
    "Stiker: desain 9-10 November, pesan 11 November, terima/uji/pasang dan QC per batch 12 November. Percetakan harus mengonfirmasi selesai paling lambat tanggal 12 pagi.",
    "Target kumulatif siap stiker: 10 November 9 rakitan piala/150 badan medali; 11 November 27 rakitan/285 badan. Produk lengkap, QC dan packing tanggal 12; diterima ekspedisi tanggal 13.",
    "Target wajib diuji terhadap kapasitas nyata. Jangan melewati pengeringan, pendinginan, waktu kering finishing, atau QC; operator tidak dijadwalkan pada dua mesin bersamaan.",
  ] : documentationNotes;

  const tabs: { key: Tab; label: string }[] = [
    { key: "ringkasan", label: "Ringkasan" },
    { key: "keuangan", label: "Keuangan" },
    { key: "anggota", label: "Anggota" },
    ...(taskRows.length > 0 ? [{ key: "produksi" as Tab, label: "Produksi" }] : []),
    { key: "dokumen", label: "Dokumen" },
    { key: "aktivitas", label: "Aktivitas" },
  ];

  return (
    <>
      {/* Header */}
      <div className="mb-6">
        <button onClick={() => router.push("/admin/projects")} className="text-sm text-white/50 hover:text-[#E9A64E] transition flex items-center gap-1 mb-3">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Semua Project
        </button>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-bold text-white">{project.name}</h1>
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${statusColor[project.status]}`}>{statusLabel[project.status] ?? project.status}</span>
            </div>
            <p className="text-white/50 mt-1">{project.client_name ? `Klien: ${project.client_name} · ` : ""}Dibuat {formatDate(project.created_at)}</p>
          </div>
          <div className="flex gap-2">
            {isAdmin && (
              <>
                {project.status === "paid" && !installments.some((inst) => inst.status !== "void") && !payouts.some((p) => p.status !== "cancelled") && (
                  <button onClick={() => router.push(`/admin/payouts?project=${project.id}`)} className="px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition">Buat Payout</button>
                )}
                <button onClick={() => { setEditing(!editing); setError(null); }} className="px-4 py-2.5 rounded-lg border border-white/10 text-white/60 text-sm font-medium hover:bg-white/5 transition">
                  {editing ? "Tutup Edit" : "Edit"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {error && <div className="mb-4 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">{error}</div>}
      {success && <div className="mb-4 text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-4 py-3">{success}</div>}

      {/* Edit Form */}
      {editing && isAdmin && (
        <div className="bg-[#151515] rounded-xl border border-white/10 p-6 mb-6 space-y-4">
          <h2 className="font-semibold text-white">Edit Project</h2>
          <div><label className="block text-sm font-medium text-white/70 mb-1">Nama Project</label><input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-sm font-medium text-white/70 mb-1">Klien</label><input type="text" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-sm font-medium text-white/70 mb-1">Deskripsi</label><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} /></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-sm font-medium text-white/70 mb-1">Nilai Total (Rp)</label><input type="number" min="0" value={form.total_value} onChange={(e) => setForm({ ...form, total_value: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-sm font-medium text-white/70 mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={selectCls}>
                <option value="active">Aktif</option><option value="completed">Selesai</option><option value="paid">Dibayar</option>
              </select>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={saveProject} disabled={loading} className="px-5 py-2.5 rounded-lg bg-[#D97A2B] text-white font-semibold hover:opacity-90 transition disabled:opacity-50">{loading ? "Menyimpan..." : "Simpan Perubahan"}</button>
            <button onClick={deleteProject} className="px-5 py-2.5 rounded-lg border border-red-500/30 text-red-400 font-medium hover:bg-red-500/10 transition ml-auto">Arsipkan Project</button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 mb-6 border-b border-white/10 overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition whitespace-nowrap ${activeTab === t.key ? "border-[#D97A2B] text-white" : "border-transparent text-white/40 hover:text-white/60"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: Ringkasan */}
      {activeTab === "ringkasan" && (
        <div className="space-y-6">
          <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
            <h3 className="text-sm font-semibold text-white/70 mb-3">Tentang Project</h3>
            {project.description ? <p className="text-sm text-white/60 mb-4 whitespace-pre-wrap">{project.description}</p> : <p className="text-sm text-white/30 mb-4 italic">Tidak ada deskripsi</p>}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div><p className="text-xs text-white/40">Klien</p><p className="text-sm font-medium text-white">{project.client_name || "-"}</p></div>
              <div><p className="text-xs text-white/40">Nilai Total</p><p className="text-sm font-medium text-white">{formatRupiah(project.total_value)}</p></div>
              <div><p className="text-xs text-white/40">Status</p><p className="text-sm font-medium text-white">{statusLabel[project.status]}</p></div>
              <div><p className="text-xs text-white/40">Selesai</p><p className="text-sm font-medium text-white">{project.completed_at ? formatDate(project.completed_at) : "-"}</p></div>
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[#151515] rounded-xl border border-white/10 p-5">
              <p className="text-xs font-medium text-white/50 uppercase">Total Pendapatan</p>
              <p className="text-base sm:text-xl font-bold text-blue-400 mt-1">{formatRupiah(totalIncome)}</p>
            </div>
            <div className="bg-[#151515] rounded-xl border border-white/10 p-5">
              <p className="text-xs font-medium text-white/50 uppercase">Pengeluaran Project</p>
              <p className="text-base sm:text-xl font-bold text-red-400 mt-1">{formatRupiah(totalExpense)}</p>
              <p className="text-[11px] text-white/40 mt-1">Belum termasuk pencairan payout</p>
            </div>
            <div className="bg-[#151515] rounded-xl border border-white/10 p-5">
              <p className="text-xs font-medium text-white/50 uppercase">Sudah Dibayar</p>
              <p className="text-base sm:text-xl font-bold text-amber-400 mt-1">{formatRupiah(totalPaidPayout)}</p>
            </div>
            <div className="bg-[#151515] rounded-xl border border-white/10 p-5">
              <p className="text-xs font-medium text-white/50 uppercase">Sisa Dana</p>
              <div className="flex items-center gap-2 mt-1">
                {pendingPayout > 0 ? (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-400">Proses</span>
                ) : (
                  <p className={`text-base sm:text-xl font-bold ${remainingFunds >= 0 ? "text-emerald-400" : "text-red-400"}`}>{formatRupiah(remainingFunds)}</p>
                )}
              </div>
              {pendingPayout > 0 && <p className="text-[11px] text-white/40 mt-1">Menunggu pencairan payout</p>}
            </div>
            <div className="bg-[#151515] rounded-xl border border-white/10 p-5">
              <p className="text-xs font-medium text-white/50 uppercase">Sisa Tagihan Klien</p>
              {sisaTagihan > 0 ? (
                <>
                  <p className="text-base sm:text-xl font-bold text-[#E9A64E] mt-1">{formatRupiah(sisaTagihan)}</p>
                  <p className="text-[11px] text-white/40 mt-1">{formatRupiah(paidKlien)} dari {formatRupiah(project.total_value)} masuk</p>
                </>
              ) : (
                <>
                  <p className="text-base sm:text-xl font-bold text-emerald-400 mt-1">Lunas</p>
                  <p className="text-[11px] text-white/40 mt-1">{formatRupiah(paidKlien)} dari {formatRupiah(project.total_value)} masuk</p>
                </>
              )}
            </div>
          </div>
          <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
            <h3 className="text-sm font-semibold text-white/70 mb-3">Ringkasan Bagi Hasil</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white/5 rounded-lg p-4"><p className="text-sm text-white/50">Nilai Total</p><p className="text-xl font-bold text-white mt-1">{formatRupiah(dist.total)}</p></div>
              <div className="bg-red-500/10 rounded-lg p-4"><p className="text-sm text-red-400">Pengeluaran Project</p><p className="text-xl font-bold text-red-400 mt-1">{formatRupiah(dist.expenseAmount)}</p></div>
              <div className="bg-[#D97A2B]/10 rounded-lg p-4"><p className="text-sm text-[#E9A64E]">Kas Baciraro ({KAS_PERCENT}%)</p><p className="text-xl font-bold text-[#E9A64E] mt-1">{formatRupiah(dist.kasAmount)}</p></div>
              <div className="bg-emerald-500/10 rounded-lg p-4"><p className="text-sm text-emerald-400">Dibagikan ke Anggota</p><p className="text-xl font-bold text-emerald-400 mt-1">{formatRupiah(dist.distributable)}</p></div>
            </div>
            {unallocatedExpense > 0 && (
              <p className="text-xs text-amber-400 mt-3">
                Pengeluaran yang belum tertutup payout: {formatRupiah(unallocatedExpense)}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Tab: Keuangan */}
      {activeTab === "keuangan" && (
        <div className="space-y-6">
          <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-sm font-semibold text-white/70">Cicilan Pembayaran</h3>
              <div className="flex items-center gap-3 text-xs text-white/50">
                <span>Tagihan <span className="text-white font-semibold">{formatRupiah(project.total_value)}</span></span>
                <span>Masuk <span className="text-blue-400 font-semibold">{formatRupiah(paidKlien)}</span></span>
                <span>Sisa <span className={`font-semibold ${sisaTagihan > 0 ? "text-[#E9A64E]" : "text-emerald-400"}`}>{sisaTagihan > 0 ? formatRupiah(sisaTagihan) : "Lunas"}</span></span>
              </div>
            </div>

            {/* Progress pembayaran klien */}
            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden mb-5">
              <div
                className="h-full bg-gradient-to-r from-[#C44A3A] to-[#D97A2B] rounded-full transition-all"
                style={{ width: `${Math.min(100, project.total_value > 0 ? (paidKlien / project.total_value) * 100 : 0)}%` }}
              />
            </div>

            {/* Form tambah cicilan */}
            {isAdmin && sisaTagihan > 0 && project.status !== "archived" && (
              <div className="flex flex-col sm:flex-row gap-2 mb-5">
                <div className="relative sm:w-56">
                  <input
                    type="number" min={1} max={sisaTagihan} step="any"
                    value={instAmount}
                    onChange={(e) => setInstAmount(e.target.value)}
                    placeholder={`Nominal (maks ${sisaTagihan.toLocaleString("id-ID")})`}
                    className={inputCls + " text-sm pr-14"}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-xs">Rp</span>
                </div>
                <input type="date" value={instDate} onChange={(e) => setInstDate(e.target.value)} className={inputCls + " text-sm sm:w-44"} />
                <input
                  type="text" value={instNote}
                  onChange={(e) => setInstNote(e.target.value)}
                  placeholder="Catatan (opsional)"
                  maxLength={300}
                  className={inputCls + " text-sm sm:flex-1"}
                />
                <button
                  onClick={addInstallment}
                  disabled={instLoading === "add"}
                  className="shrink-0 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#C44A3A] to-[#D97A2B] text-white text-sm font-semibold hover:opacity-90 transition disabled:opacity-60"
                >
                  {instLoading === "add" ? "Menyimpan..." : "Tambah Cicilan"}
                </button>
              </div>
            )}

            {/* Riwayat cicilan */}
            {installments.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-white/50 border-b border-white/10">
                      <th className="px-3 py-2 font-medium">Ke</th>
                      <th className="px-3 py-2 font-medium">Tanggal</th>
                      <th className="px-3 py-2 font-medium text-right">Nominal</th>
                      <th className="px-3 py-2 font-medium">Catatan</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {installments.map((inst) => {
                      const isVoid = inst.status === "void";
                      return (
                        <tr key={inst.id} className={`border-b border-white/5 hover:bg-white/5 ${isVoid ? "opacity-50" : ""}`}>
                          <td className="px-3 py-2 text-white/60">#{inst.installment_no}</td>
                          <td className="px-3 py-2 text-white/60 whitespace-nowrap">{formatDate(inst.date)}</td>
                          <td className={`px-3 py-2 text-right font-semibold ${isVoid ? "text-white/40 line-through" : "text-white"}`}>{formatRupiah(inst.amount)}</td>
                          <td className="px-3 py-2 text-white/60">{inst.note || "-"}</td>
                          <td className="px-3 py-2">
                            {isVoid ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-500/10 text-red-400">Dibatalkan</span>
                            ) : inst.payout_id ? (
                              <Link href="/admin/payouts" className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 hover:underline">Dibagikan →</Link>
                            ) : project.status !== "paid" ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-white/5 text-white/40">Menunggu lunas</span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-400">Belum dibagikan</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {isAdmin && !isVoid && (
                              <div className="inline-flex items-center gap-2">
                                {project.status === "paid" && !inst.payout_id && (
                                  <button
                                    onClick={() => distributeInstallment(inst)}
                                    disabled={instLoading === String(inst.id)}
                                    className="px-2.5 py-1 rounded-lg border border-emerald-500/30 text-emerald-400 text-xs font-medium hover:bg-emerald-500/10 transition disabled:opacity-60"
                                  >
                                    {instLoading === String(inst.id) ? "Membagikan..." : "Bagikan ke Tim"}
                                  </button>
                                )}
                                {!inst.payout_id && (
                                  <button
                                    onClick={() => voidInstallment(inst)}
                                    disabled={instLoading === `v${inst.id}`}
                                    className="px-2.5 py-1 rounded-lg border border-white/15 text-white/50 text-xs font-medium hover:bg-white/5 hover:text-red-400 transition disabled:opacity-60"
                                  >
                                    Batalkan
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-white/40">
                Belum ada cicilan. Klien bayar sekaligus? Biarkan — pakai tombol <span className="text-white/70">Tandai Dibayar</span> di daftar project,
                atau catat sekali cicilan senilai penuh di sini. Pembagian ke tim baru tersedia setelah project lunas.
              </p>
            )}
          </div>
          <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-semibold text-white/70">Pengeluaran Project</h3>
              <div className="flex items-center gap-3 text-xs text-white/50">
                <span>Total <span className="text-red-400 font-semibold">{formatRupiah(totalExpense)}</span></span>
                {unallocatedExpense > 0 && (
                  <span>Belum tertutup <span className="text-amber-400 font-semibold">{formatRupiah(unallocatedExpense)}</span></span>
                )}
              </div>
            </div>

            {isAdmin && project.status !== "archived" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 mb-2">
                  <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className={inputCls + " text-sm"} />
                  <input type="text" value={expenseSource} onChange={(e) => setExpenseSource(e.target.value)} placeholder="Keterangan pengeluaran" maxLength={200} className={inputCls + " text-sm xl:col-span-2"} />
                  <div className="relative">
                    <input type="number" min={1} step="any" value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} placeholder="Nominal" className={inputCls + " text-sm pr-10"} />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-xs">Rp</span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 mb-5">
                  <select value={expenseAccount} onChange={(e) => setExpenseAccount(e.target.value)} className={selectCls + " text-sm sm:w-56"}>
                    {accounts.map((account) => (
                      <option key={account.code} value={account.code}>{account.code} — {account.name}</option>
                    ))}
                  </select>
                  <input type="text" value={expenseDescription} onChange={(e) => setExpenseDescription(e.target.value)} placeholder="Catatan (opsional)" maxLength={300} className={inputCls + " text-sm sm:flex-1"} />
                  <button onClick={addExpense} disabled={expenseLoading} className="shrink-0 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#C44A3A] to-[#D97A2B] text-white text-sm font-semibold hover:opacity-90 transition disabled:opacity-60">
                    {expenseLoading ? "Menyimpan..." : "Tambah Pengeluaran"}
                  </button>
                </div>
              </>
            )}

            {expenseRows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-white/50 border-b border-white/10">
                      <th className="px-3 py-2 font-medium">Tanggal</th>
                      <th className="px-3 py-2 font-medium">Keterangan</th>
                      <th className="px-3 py-2 font-medium">Akun</th>
                      <th className="px-3 py-2 font-medium text-right">Jumlah</th>
                      <th className="px-3 py-2 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenseRows.map((row) => (
                      <tr key={row.id} className="border-b border-white/5 hover:bg-white/5">
                        <td className="px-3 py-2 text-white/60 whitespace-nowrap">{formatDate(row.date)}</td>
                        <td className="px-3 py-2 text-white">
                          {row.source}
                          {row.description && <p className="text-xs text-white/40">{row.description}</p>}
                        </td>
                        <td className="px-3 py-2 text-white/50 text-xs">
                          {row.account_code ? `${row.account_code} — ${accountMap.get(Number(row.account_code)) ?? "Unknown"}` : "-"}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-red-400">-{formatRupiah(row.amount)}</td>
                        <td className="px-3 py-2 text-right">
                          {isAdmin && (
                            <button onClick={() => voidExpense(row)} disabled={expenseLoading} className="px-2.5 py-1 rounded-lg border border-white/15 text-white/50 text-xs font-medium hover:bg-white/5 hover:text-red-400 transition disabled:opacity-60">
                              Batalkan
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-white/40">Belum ada pengeluaran project.</p>
            )}
          </div>
          {tx.length > 0 && (
            <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-white/70">Transaksi</h3>
                <a href="/admin/transactions" className="text-xs text-[#E9A64E] hover:underline">Lihat semua →</a>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-white/50 border-b border-white/10">
                    <th className="px-3 py-2 font-medium">Tanggal</th><th className="px-3 py-2 font-medium">REF</th><th className="px-3 py-2 font-medium">Jenis</th><th className="px-3 py-2 font-medium">Keterangan</th><th className="px-3 py-2 font-medium text-right">Jumlah</th>
                  </tr></thead>
                  <tbody>{tx.map((t) => (
                    <tr key={t.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="px-3 py-2 text-white/60 whitespace-nowrap">{formatDate(t.date)}</td>
                      <td className="px-3 py-2 font-mono text-xs text-white/50">{t.reference || "-"}</td>
                      <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${t.type === "income" ? "bg-blue-500/10 text-blue-400" : "bg-red-500/10 text-red-400"}`}>{t.type === "income" ? "Masuk" : "Keluar"}</span></td>
                      <td className="px-3 py-2 text-white">
                        {t.source}
                        {t.status === "void" && (
                          <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-500/10 text-red-400">DIBATALKAN</span>
                        )}
                      </td>
                      <td className={`px-3 py-2 text-right font-semibold ${t.type === "income" ? "text-blue-400" : "text-red-400"}`}>{t.type === "income" ? "+" : "-"}{formatRupiah(t.amount)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}
          {payouts.length > 0 && (
            <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-white/70">Riwayat Payout</h3>
                <a href="/admin/payouts" className="text-xs text-[#E9A64E] hover:underline">Lihat semua →</a>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-white/50 border-b border-white/10">
                    <th className="px-3 py-2 font-medium">Tanggal</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 font-medium text-right">Pengeluaran</th><th className="px-3 py-2 font-medium text-right">Kas</th><th className="px-3 py-2 font-medium text-right">Net</th>
                  </tr></thead>
                  <tbody>{payouts.map((p) => (
                    <tr key={p.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="px-3 py-2 text-white/60 whitespace-nowrap">{formatDate(p.date)}</td>
                      <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${p.status === "paid" ? "bg-emerald-500/10 text-emerald-400" : p.status === "processing" ? "bg-blue-500/10 text-blue-400" : "bg-amber-500/10 text-amber-400"}`}>{p.status === "paid" ? "Dibayar" : p.status === "processing" ? "Diproses" : "Menunggu"}</span></td>
                      <td className="px-3 py-2 text-right text-red-400">{p.expense_amount > 0 ? formatRupiah(p.expense_amount) : "-"}</td>
                      <td className="px-3 py-2 text-right text-amber-400">{formatRupiah(p.orders_fee)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-white">{formatRupiah(p.net_amount)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}
          {tx.length === 0 && payouts.length === 0 && <p className="text-center py-8 text-white/40 text-sm">Belum ada data keuangan.</p>}
        </div>
      )}

      {/* Tab: Anggota */}
      {activeTab === "anggota" && (
        <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white/70">Anggota & Kontribusi</h3>
            {isAdmin && (
              <button onClick={() => setAddingMember(!addingMember)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D97A2B]/40 text-[#E9A64E] text-sm font-medium hover:bg-[#D97A2B]/10 transition">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                {addingMember ? "Tutup" : "Tambah Anggota"}
              </button>
            )}
          </div>
          {addingMember && isAdmin && (
            <div className="mb-4 p-4 bg-[#D97A2B]/5 rounded-lg">
              <div className="flex gap-2 mb-3">
                <button type="button" onClick={() => setAddType("member")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${addType === "member" ? "bg-[#D97A2B] text-white" : "border border-white/15 text-white/60 hover:bg-white/5"}`}>Anggota</button>
                <button type="button" onClick={() => setAddType("external")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${addType === "external" ? "bg-[#D97A2B] text-white" : "border border-white/15 text-white/60 hover:bg-white/5"}`}>Orang Luar</button>
              </div>
              <div className="flex flex-col md:flex-row gap-3">
                {addType === "member" ? (
                  <select value={newMemberId} onChange={(e) => setNewMemberId(e.target.value)} className={selectCls + " flex-1"}>
                    <option value="">Pilih anggota...</option>
                    {availableNewMembers.map((m) => (<option key={m.id} value={m.id}>{m.name} · {m.role}</option>))}
                  </select>
                ) : (
                  <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nama kontributor luar..." className={inputCls + " flex-1"} />
                )}
                <div className="flex items-center gap-2"><input type="number" min="0" max="100" value={newPercent} onChange={(e) => setNewPercent(e.target.value)} placeholder="%" className="w-24 px-4 py-2.5 rounded-lg border border-white/10 bg-[#0d0d0d] text-white placeholder:text-white/25 focus:border-[#D97A2B] outline-none transition" /><span className="text-white/50">%</span></div>
                <input type="number" min="0" value={newAmount} onChange={(e) => setNewAmount(e.target.value)} placeholder="Nominal (opsional)" className={inputCls + " flex-1"} />
                <input type="text" value={newTugas} onChange={(e) => setNewTugas(e.target.value)} placeholder="Tugas / peran..." className={inputCls + " flex-1"} />
                <button onClick={addMemberRow} className="px-4 py-2.5 rounded-lg bg-[#D97A2B] text-white text-sm font-semibold hover:opacity-90 transition">Tambah</button>
              </div>
            </div>
          )}
          {members.length === 0 ? (
            <div className="text-center py-8 text-white/40 text-sm border border-dashed border-white/20 rounded-lg">Belum ada kontributor di project ini.</div>
          ) : (
            <div className="space-y-3">
              {members.map((m) => {
                const amount = dist.totalPercent > 0 ? (dist.distributable * m.contribution_percent) / dist.totalPercent : 0;
                return (
                  <div key={m.pm_id} className="flex items-center gap-3">
                    {m.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.avatar_url} alt={m.name} className="w-10 h-10 rounded-full object-cover shrink-0" />
                  ) : (<div className="w-10 h-10 rounded-full bg-[#D97A2B]/20 text-[#E9A64E] flex items-center justify-center text-xs font-semibold shrink-0">{m.name.slice(0, 2).toUpperCase()}</div>)}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white">{m.name}</p>
                      <p className="text-xs text-white/50">{m.member_id ? (m.role ?? "Anggota") : "Kontributor luar"}{m.amount != null && ` · nominal ${formatRupiah(m.amount)}`}</p>
                      {editingTugas?.pm_id === m.pm_id ? (
                        <div className="flex items-center gap-2 mt-1">
                          <input type="text" autoFocus value={editingTugas.value} onChange={(e) => setEditingTugas({ pm_id: m.pm_id, value: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") saveTugas(m.pm_id); if (e.key === "Escape") setEditingTugas(null); }} placeholder="Tugas / peran di project..." className="w-full max-w-xs px-2 py-1 text-xs rounded border border-white/10 bg-[#0d0d0d] text-white focus:border-[#D97A2B] outline-none" />
                          <button onClick={() => saveTugas(m.pm_id)} className="p-1 text-emerald-400 hover:bg-emerald-500/10 rounded" aria-label="Simpan"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg></button>
                          <button onClick={() => setEditingTugas(null)} className="p-1 text-white/40 hover:bg-white/10 rounded" aria-label="Batal"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
                        </div>
                      ) : m.tugas && (<p className="text-xs text-[#E9A64E] mt-1 flex items-center gap-1"><svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>{m.tugas}</p>)}
                    </div>
                    <div className="w-32 hidden md:block"><div className="h-2 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-[#C44A3A] to-[#D97A2B] rounded-full" style={{ width: `${m.contribution_percent}%` }} /></div></div>
                    <span className="w-14 text-right text-sm font-medium text-white">{m.contribution_percent}%</span>
                    <span className="w-32 text-right text-sm font-semibold text-white hidden sm:block">{formatRupiah(amount)}</span>
                    {isAdmin && (<>
                      <button onClick={() => setEditingTugas(editingTugas?.pm_id === m.pm_id ? null : { pm_id: m.pm_id, value: m.tugas ?? "" })} className="p-1.5 text-white/30 hover:text-[#E9A64E] transition" aria-label="Edit tugas"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg></button>
                      <button onClick={() => removeMember(m.pm_id, m.name)} className="p-1.5 text-white/30 hover:text-red-400 transition" aria-label="Keluarkan dari project"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                    </>)}
                  </div>
                );
              })}
            </div>
          )}
          {members.length > 0 && (
            <div className={`mt-4 flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium ${dist.totalPercent === 100 ? "bg-emerald-500/10 text-emerald-400" : "bg-[#D97A2B]/10 text-[#E9A64E]"}`}>
              <span>Total kontribusi</span>
              <span>{dist.totalPercent}% {dist.totalPercent === 100 ? "✓" : `(kurang ${(100 - dist.totalPercent).toFixed(1)}%)`}</span>
            </div>
          )}
        </div>
      )}

      {/* Tab: Produksi */}
      {activeTab === "produksi" && (
        <div className="space-y-5" id="production-content">
          <style>{`
            @media print {
              @page { size: A4 portrait; margin: 12mm; }
              body { background: #fff !important; }
              body * { visibility: hidden; }
              #production-content, #production-content * { visibility: visible; }
              #production-content { position: absolute; left: 0; top: 0; width: 100%; background: #fff !important; }
              #production-content * { color: #111 !important; background: transparent !important; border-color: #d1d5db !important; box-shadow: none !important; text-shadow: none !important; }
              #production-content .print-accent { color: #c44a3a !important; }
              #production-content .no-print { display: none !important; }
              #production-content article { break-inside: avoid; page-break-inside: avoid; border: 1px solid #d1d5db !important; }
            }
          `}</style>
          <div className="hidden print:block border-b border-gray-300 pb-4">
            <p className="print-accent text-xs font-semibold uppercase tracking-[0.2em]">BACIRARO · SOP Produksi</p>
            <h1 className="mt-1 text-2xl font-bold">{project.name}</h1>
            <p className="mt-1 text-sm">
              Rencana dokumentasi {taskRows.length} tugas produksi
              {project.client_name ? ` · ${project.client_name}` : ""}
            </p>
            <p className="mt-1 text-xs">Dicetak dari Admin Baciraro</p>
          </div>
          <div className="no-print flex justify-end">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#C44A3A] to-[#D97A2B] text-white text-sm font-semibold shadow-lg shadow-orange-500/20 hover:opacity-90 transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Cetak / PDF
            </button>
          </div>
          {productionGroups.length === 0 ? (
            <div className="bg-[#151515] rounded-xl border border-dashed border-white/20 p-10 text-center text-white/40">
              <p className="text-sm">Belum ada tahap produksi pada project ini.</p>
            </div>
          ) : (
            <>
              <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white/70">SOP & Dokumentasi Produksi</h3>
                    <p className="text-xs text-white/40 mt-1">
                      Rencana dokumentasi mengikuti tahap dan PIC yang sudah tercatat pada tugas project.
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                      <p className="text-white/40">Tahap</p>
                      <p className="mt-1 text-base font-bold text-white">{taskRows.length}</p>
                    </div>
                    <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2">
                      <p className="text-emerald-300/70">Selesai</p>
                      <p className="mt-1 text-base font-bold text-emerald-300">{completedProductionTasks}</p>
                    </div>
                    <div className="rounded-lg border border-[#D97A2B]/20 bg-[#D97A2B]/10 px-3 py-2">
                      <p className="text-[#E9A64E]/70">Wajib video</p>
                      <p className="mt-1 text-base font-bold text-[#E9A64E]">{videoProductionTasks}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-white/5 bg-[#0d0d0d] p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-white/40">Aturan Dokumentasi Umum</h4>
                    <ul className="mt-3 space-y-2 text-sm text-white/60">
                      {projectDocumentationRules.map((rule) => (
                        <li key={rule} className="flex gap-2.5">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D97A2B]" />
                          <span className="leading-relaxed">{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#0d0d0d] p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-white/40">Penegasan</h4>
                    <ul className="mt-3 space-y-2 text-sm text-white/60">
                      {projectDocumentationNotes.map((note) => (
                        <li key={note} className="flex gap-2.5">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E9A64E]" />
                          <span className="leading-relaxed">{note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {productionGroups.map((track) => (
                <div key={track.key} className="bg-[#151515] rounded-xl border border-white/10 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${track.badge}`}>{track.label}</span>
                      <span className="text-xs text-white/40">{track.tasks.length} tahap</span>
                    </div>
                    <span className="text-xs text-white/40">Dokumentasi per tahap</span>
                  </div>

                  <div className="space-y-3">
                    {track.tasks.map((task) => {
                      const stageCode = getStageCode(task.title);
                      const executor = extractSection(task.description, "Pelaksana");
                      const documentation = extractSection(task.description, "Dokumentasi");
                      const qc = extractSection(task.description, "QC tahap");
                      const assignedName = task.assigned_to ? memberNameById.get(task.assigned_to) : null;
                      const hasVideo = /video/i.test(task.description ?? "");
                      const hasStructuredSections = Boolean(executor || documentation || qc);

                      return (
                        <article key={task.id} className="rounded-xl border border-white/10 bg-[#111] p-4 md:p-5">
                          <div className="flex gap-4">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#C44A3A] to-[#D97A2B] text-xs font-bold text-white">
                              {stageCode ?? "•"}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-base font-semibold text-white">{task.title}</h4>
                                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${productionStatusClass[task.status] ?? productionStatusClass.pending}`}>
                                  {productionStatusLabel[task.status] ?? task.status}
                                </span>
                                {hasVideo && (
                                  <span className="rounded-full border border-[#D97A2B]/30 bg-[#D97A2B]/10 px-2 py-0.5 text-[11px] font-medium text-[#E9A64E]">
                                    Video
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-white/40">
                                {task.due_date && <span>📅 {formatDate(task.due_date)}</span>}
                                {assignedName && <span>PIC: {assignedName}</span>}
                              </div>

                              <div className="mt-4 grid gap-3 md:grid-cols-2">
                                {executor && (
                                  <div className="rounded-lg border border-white/5 bg-[#0d0d0d] p-3 md:col-span-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-white/30">Pelaksanaan</p>
                                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-white/60">{executor}</p>
                                  </div>
                                )}
                                {documentation && (
                                  <div className="rounded-lg border border-[#D97A2B]/20 bg-[#D97A2B]/5 p-3 md:col-span-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#E9A64E]/70">Dokumentasi</p>
                                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-white/70">{documentation}</p>
                                  </div>
                                )}
                                {qc && (
                                  <div className="rounded-lg border border-white/5 bg-[#0d0d0d] p-3">
                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-white/30">QC Tahap</p>
                                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-white/60">{qc}</p>
                                  </div>
                                )}
                                {!hasStructuredSections && task.description && (
                                  <div className="rounded-lg border border-white/5 bg-[#0d0d0d] p-3 md:col-span-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-white/30">Detail</p>
                                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-white/60">{task.description}</p>
                                  </div>
                                )}
                              </div>
                              {isAdmin && task.status !== "completed" && task.status !== "cancelled" && (!task.assigned_to || task.assigned_to === currentUserId) && (
                                <div className="mt-4 flex justify-end">
                                  <button
                                    onClick={() => completeTask(task)}
                                    disabled={taskUpdating === task.id}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
                                  >
                                    {taskUpdating === task.id ? "Menyimpan..." : "✓ Tandai selesai"}
                                  </button>
                                </div>
                              )}
                              {isAdmin && task.status !== "completed" && task.status !== "cancelled" && task.assigned_to && task.assigned_to !== currentUserId && (
                                <p className="mt-3 text-[11px] text-white/30">Hanya PIC yang bisa menandai tugas ini selesai.</p>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* Tab: Dokumen */}
      {activeTab === "dokumen" && (
        <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white/70">Dokumen & Lampiran</h3>
            {isAdmin && (
              <button onClick={uploadAttachment} disabled={uploading} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D97A2B]/40 text-[#E9A64E] text-sm font-medium hover:bg-[#D97A2B]/10 transition disabled:opacity-50">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                {uploading ? "Mengupload..." : "Tambah File"}
              </button>
            )}
          </div>
          {attachments.length === 0 ? (
            <div className="text-center py-8 text-white/40 text-sm border border-dashed border-white/20 rounded-lg">Belum ada dokumen.</div>
          ) : (
            <div className="space-y-2">
              {attachments.map((a, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition">
                  <svg className="w-5 h-5 text-white/40 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  <div className="min-w-0 flex-1">
                    {a.url && (/^https?:\/\//i.test(a.url) || (a.url.startsWith("/") && !a.url.startsWith("//"))) ? (
                      <a href={a.url} target="_blank" rel="noopener noreferrer" className="block text-sm text-[#E9A64E] hover:underline truncate" title="Buka atau cetak dokumen">{a.name}</a>
                    ) : (
                      <p className="text-sm text-white truncate">{a.name}</p>
                    )}
                    <p className="text-xs text-white/40">{a.size ? `${(a.size / 1024).toFixed(1)} KB` : ""} {a.uploaded_at ? `· ${formatDate(a.uploaded_at)}` : ""}</p>
                  </div>
                  {isAdmin && (
                    <button onClick={() => removeAttachment(i)} className="p-1.5 text-white/30 hover:text-red-400 transition" aria-label="Hapus lampiran"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Aktivitas */}
      {activeTab === "aktivitas" && (
        <div className="bg-[#151515] rounded-xl border border-white/10 p-6">
          <h3 className="text-sm font-semibold text-white/70 mb-4">Aktivitas Terbaru</h3>
          {activities.length === 0 ? (
            <p className="text-center py-8 text-white/40 text-sm">Belum ada aktivitas.</p>
          ) : (
            <div className="space-y-3">
              {activities.map((a) => (
                <div key={a.id} className="flex items-start gap-3 px-3 py-2.5 rounded-lg hover:bg-white/5 transition">
                  <div className="w-2 h-2 rounded-full bg-[#D97A2B] mt-2 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-white/70">
                      <span className="font-medium text-white">{a.user_name}</span> {a.action} <span className="text-[#E9A64E]">{a.entity_name}</span>
                    </p>
                    <p className="text-xs text-white/30 mt-0.5">{formatDate(a.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
