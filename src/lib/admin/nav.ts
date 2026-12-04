import type { IconName } from "@/components/ui/Icon";

export type SpaceKey = "beranda" | "project" | "produksi" | "keuangan" | "tim";
export type NavSub = { href: string; label: string };
export type Space = { key: SpaceKey; label: string; href: string; icon: IconName; match: string[]; subs: NavSub[] };

export const SPACES: Space[] = [
  { key: "beranda", label: "Beranda", href: "/admin", icon: "home", match: [], subs: [] },
  { key: "project", label: "Project", href: "/admin/projects", icon: "folder",
    match: ["/admin/projects", "/admin/templates"],
    subs: [
      { href: "/admin/projects", label: "Semua project" },
      { href: "/admin/projects/new", label: "Project baru" },
      { href: "/admin/templates", label: "Template" },
    ] },
  { key: "produksi", label: "Produksi", href: "/admin/produksi", icon: "factory",
    match: ["/admin/produksi", "/admin/schedule", "/admin/sop", "/admin/inventori"],
    subs: [
      { href: "/admin/produksi", label: "Lantai kerja" },
      { href: "/admin/schedule", label: "Jadwal & tugas" },
      { href: "/admin/sop", label: "SOP produksi" },
      { href: "/admin/inventori", label: "Barang & stok" },
    ] },
  { key: "keuangan", label: "Keuangan", href: "/admin/keuangan", icon: "wallet",
    match: ["/admin/keuangan", "/admin/transactions", "/admin/payouts", "/admin/journal", "/admin/bookkeeping", "/admin/accounts", "/admin/reports"],
    subs: [
      { href: "/admin/keuangan", label: "Ringkasan" },
      { href: "/admin/transactions", label: "Kas & transaksi" },
      { href: "/admin/payouts", label: "Bagi hasil" },
      { href: "/admin/journal", label: "Jurnal umum" },
      { href: "/admin/bookkeeping", label: "Buku besar" },
      { href: "/admin/accounts", label: "Daftar akun" },
      { href: "/admin/reports", label: "Laporan" },
    ] },
  { key: "tim", label: "Tim", href: "/admin/members", icon: "users",
    match: ["/admin/members", "/admin/workload", "/admin/leaderboard", "/admin/meetings", "/admin/qr-event"],
    subs: [
      { href: "/admin/members", label: "Anggota" },
      { href: "/admin/workload", label: "Workload" },
      { href: "/admin/leaderboard", label: "Leaderboard" },
      { href: "/admin/meetings", label: "Rapat & tindak lanjut" },
      { href: "/admin/qr-event", label: "QR koin event" },
    ] },
];

/** Halaman di luar 5 ruang; dibuka dari bar atas atau menu akun. */
export const SYSTEM_LINKS: NavSub[] = [
  { href: "/admin/notifications", label: "Notifikasi" },
  { href: "/admin/activity", label: "Log aktivitas" },
];

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(prefix + "/");
}

/** Ruang aktif; "/admin" persis = beranda; halaman sistem → null. */
export function getActiveSpace(pathname: string): Space | null {
  if (pathname === "/admin") return SPACES[0];
  return SPACES.find((s) => s.match.some((m) => matches(pathname, m))) ?? null;
}

/** Sub-menu aktif = href terpanjang yang cocok. */
export function getActiveSub(space: Space, pathname: string): NavSub | null {
  const hits = space.subs.filter((s) => matches(pathname, s.href));
  return hits.sort((a, b) => b.href.length - a.href.length)[0] ?? null;
}
