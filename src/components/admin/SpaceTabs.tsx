"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { getActiveSpace, getActiveSub } from "@/lib/admin/nav";

export default function SpaceTabs() {
  const pathname = usePathname();
  const space = getActiveSpace(pathname);
  if (!space || space.subs.length === 0) return null;
  const activeSub = getActiveSub(space, pathname);
  return (
    <nav aria-label={`Sub-menu ${space.label}`} className="md:hidden flex gap-2 overflow-x-auto px-4 pt-3">
      {space.subs.map((sub) => {
        const on = activeSub?.href === sub.href;
        return (
          <Link
            key={sub.href}
            href={sub.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "inline-flex h-9 items-center whitespace-nowrap rounded-full border px-3.5 text-sm",
              on ? "border-ink bg-ink text-canvas" : "border-line bg-surface text-ink-2"
            )}
          >
            {sub.label}
          </Link>
        );
      })}
    </nav>
  );
}
