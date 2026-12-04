import { useSyncExternalStore } from "react";

export const APP_TIME_ZONE = "Asia/Makassar";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "YYYY-MM-DD" menurut jam lokal perangkat. */
export function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return isoLocal(new Date(y, m - 1, d + days));
}
export function formatShortDate(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1] ?? ""}`;
}
export type DueTone = "late" | "today" | "soon" | "normal";

/** Label tenggat. today/tomorrow null saat render server → hanya tanggal. */
export function dueInfo(due: string | null, today: string | null, tomorrow: string | null): { text: string; tone: DueTone } | null {
  if (!due) return null;
  const d = due.slice(0, 10);
  if (today && d < today) {
    const days = Math.round((Date.parse(today) - Date.parse(d)) / 86_400_000);
    return { text: `Lewat ${days} hari`, tone: "late" };
  }
  if (today && d === today) return { text: "Hari ini", tone: "today" };
  if (tomorrow && d === tomorrow) return { text: "Besok", tone: "soon" };
  return { text: formatShortDate(d), tone: "normal" };
}
/** Kelas warna per nada (pakai token). */
export const DUE_CLASS: Record<DueTone, string> = { late: "text-bad", today: "text-warn", soon: "text-ink", normal: "text-ink-2" };

const noop = () => () => {};
/** "YYYY-MM-DD" hari ini di klien; null saat render server (hindari hydration mismatch). */
export function useTodayIso(): string | null {
  return useSyncExternalStore(noop, () => isoLocal(new Date()), () => null);
}
