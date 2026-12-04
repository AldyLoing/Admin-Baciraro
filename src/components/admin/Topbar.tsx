import Link from "next/link";
import NotificationBell from "@/components/admin/NotificationBell";
import UserMenu from "@/components/admin/UserMenu";

export default function Topbar({ name, role, avatarUrl, search }: { name: string; role: string; avatarUrl: string | null; search: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur md:px-8">
      <Link href="/admin" aria-label="Beranda" className="md:hidden">
        <span aria-hidden className="bg-terrazzo block h-9 w-9 rounded-lg border border-line-2" />
      </Link>
      <div className="min-w-0 flex-1">{search}</div>
      <NotificationBell />
      <UserMenu name={name} role={role} avatarUrl={avatarUrl} />
    </header>
  );
}
