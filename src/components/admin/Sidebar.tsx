"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import Icon from "@/components/ui/Icon";
import { SPACES, getActiveSpace, getActiveSub } from "@/lib/admin/nav";

// Props lama diterima sementara agar layout lama tetap kompilasi; dihapus di T-10.
type LegacyProps = { name?: string; role?: string; isAdmin?: boolean; avatarUrl?: string | null };

export default function Sidebar(_props: LegacyProps) {
  const pathname = usePathname();
  const active = getActiveSpace(pathname);
  const activeSub = active ? getActiveSub(active, pathname) : null;

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col gap-6 border-r border-line bg-sidebar px-3.5 py-5 sticky top-0 h-screen overflow-y-auto">
      <Link href="/admin" className="flex items-center gap-3 rounded-[10px] px-2 py-1 text-ink no-underline">
        <span aria-hidden className="bg-terrazzo h-10 w-10 shrink-0 rounded-[10px] border border-line-2" />
        <span className="font-wide text-lg font-extrabold tracking-tight">Baciraro</span>
      </Link>
      <nav aria-label="Menu utama" className="flex flex-col gap-0.5">
        {SPACES.map((s) => {
          const on = active?.key === s.key;
          return (
            <div key={s.key}>
              <Link
                href={s.href}
                aria-current={on && (!activeSub || s.subs.length === 0) ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] transition",
                  on ? "bg-ink text-canvas font-semibold" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                )}
              >
                <Icon name={s.icon} className="h-5 w-5" strokeWidth={1.8} />
                {s.label}
              </Link>
              {on && s.subs.length > 0 && (
                <div className="flex flex-col gap-px py-1">
                  {s.subs.map((sub) => {
                    const subOn = activeSub?.href === sub.href;
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        aria-current={subOn ? "page" : undefined}
                        className={cn(
                          "flex h-9 items-center rounded-lg pl-11 pr-3 text-sm transition",
                          subOn ? "bg-surface-sunk font-semibold text-ink" : "text-ink-2 hover:text-ink"
                        )}
                      >
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
