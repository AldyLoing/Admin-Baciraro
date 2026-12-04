"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { SPACES, getActiveSpace } from "@/lib/admin/nav";

export default function BottomNav() {
  const active = getActiveSpace(usePathname());
  return (
    <nav aria-label="Menu utama" className="md:hidden fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-sidebar px-1.5 pt-1.5 pb-[max(10px,env(safe-area-inset-bottom))]">
      {SPACES.map((s) => {
        const on = active?.key === s.key;
        return (
          <Link
            key={s.key}
            href={s.href}
            aria-current={on ? "page" : undefined}
            className={cn("flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs", on ? "font-bold text-ink" : "text-ink-2")}
          >
            <span className={cn("flex h-7 w-[52px] items-center justify-center rounded-full", on && "bg-surface-sunk")}>
              <Icon name={s.icon} className="h-5 w-5" strokeWidth={1.8} />
            </span>
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}
