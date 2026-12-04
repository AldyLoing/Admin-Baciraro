"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/Icon";
import ThemeToggle from "@/components/admin/ThemeToggle";
import LogoutButton from "@/components/admin/LogoutButton";
import ChangePasswordModal from "@/components/admin/ChangePasswordModal";

export default function UserMenu({ name, role, avatarUrl }: { name: string; role: string; avatarUrl: string | null }) {
  const [open, setOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { setOpen(false); buttonRef.current?.focus(); }
    }
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || buttonRef.current?.contains(t)) return;
      setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  const initials = name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "A";

  return (
    <div className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Akun ${name}`}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-ink text-sm font-bold text-canvas"
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : initials}
      </button>
      {open && (
        <div ref={panelRef} role="menu" className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-line bg-surface p-2 shadow-[0_24px_48px_rgba(22,24,27,0.28)]">
          <div className="px-3 py-2.5">
            <p className="font-semibold text-ink">{name}</p>
            <p className="text-[13px] text-ink-2">{role}</p>
          </div>
          <div className="border-t border-line-soft pt-1">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => { setPwOpen(true); setOpen(false); }}
              className="flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] text-ink hover:bg-surface-2"
            >
              <Icon name="key" className="h-[18px] w-[18px]" />
              Ganti password
            </button>
            <Link
              href="/admin/activity"
              onClick={() => setOpen(false)}
              className="flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] text-ink no-underline hover:bg-surface-2"
            >
              <Icon name="history" className="h-[18px] w-[18px]" />
              Log aktivitas
            </Link>
          </div>
          <div className="border-t border-line-soft pt-1">
            <LogoutButton />
          </div>
        </div>
      )}
      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  );
}
