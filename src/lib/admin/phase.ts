export type ProjectPhase = "baru" | "produksi" | "siap_serah" | "menagih" | "bagi_hasil" | "selesai" | "arsip";

/** Urutan kolom papan; "selesai" dan "arsip" tidak tampil sebagai kolom. */
export const BOARD_PHASES: ProjectPhase[] = ["baru", "produksi", "siap_serah", "menagih", "bagi_hasil"];

export const PHASE_LABEL: Record<ProjectPhase, string> = {
  baru: "Baru", produksi: "Produksi", siap_serah: "Siap serah", menagih: "Menagih",
  bagi_hasil: "Bagi hasil", selesai: "Selesai", arsip: "Arsip",
};

export const PHASE_HINT: Record<ProjectPhase, string> = {
  baru: "Belum ada tugas",
  produksi: "Tugas produksi berjalan",
  siap_serah: "Semua tugas selesai",
  menagih: "Pekerjaan selesai, menunggu pembayaran",
  bagi_hasil: "Lunas, payout belum final",
  selesai: "Lunas dan sudah dibagi",
  arsip: "Diarsipkan",
};

/** Project 'paid' tanpa payout aktif dianggap masih "bagi_hasil" selama sekian hari setelah completed_at. */
export const BAGI_HASIL_WINDOW_DAYS = 60;

export const PROJECT_COLORS = ["#138A7E", "#2E62C9", "#E3B21F", "#D2467C", "#7A5AC8", "#4C9A3A"] as const;

export function projectColor(id: number): string {
  return PROJECT_COLORS[Math.abs(Math.trunc(id)) % PROJECT_COLORS.length];
}

export type PhaseInput = {
  status: string;                 // projects.status
  taskStatuses: string[];         // status semua tugas project ini (boleh berisi 'cancelled')
  sisaTagihan: number;            // hasil computeSisaTagihan
  payoutStatuses: string[];       // status payout project ini yang diketahui
  completedAt: string | null;     // projects.completed_at
  now?: Date;                     // untuk uji; default new Date()
};

export function computeSisaTagihan(totalValue: number, paidKlien: number): number {
  return Math.max(0, Math.round(((Number(totalValue) || 0) - (Number(paidKlien) || 0)) * 100) / 100);
}

export function deriveProjectPhase(i: PhaseInput): ProjectPhase {
  if (i.status === "archived") return "arsip";
  if (i.status === "active") {
    const live = i.taskStatuses.filter((s) => s !== "cancelled");
    if (live.length === 0) return "baru";
    return live.some((s) => s !== "completed") ? "produksi" : "siap_serah";
  }
  if (i.status === "completed") return i.sisaTagihan > 0 ? "menagih" : "bagi_hasil";
  if (i.status === "paid") {
    const live = i.payoutStatuses.filter((s) => s !== "cancelled");
    if (live.some((s) => s === "pending" || s === "processing")) return "bagi_hasil";
    if (live.length > 0) return "selesai";
    if (!i.completedAt) return "selesai";
    const ageDays = ((i.now ?? new Date()).getTime() - new Date(i.completedAt).getTime()) / 86_400_000;
    return ageDays <= BAGI_HASIL_WINDOW_DAYS ? "bagi_hasil" : "selesai";
  }
  return "baru";
}
