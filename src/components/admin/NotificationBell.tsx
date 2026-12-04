"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";

export default function NotificationBell() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let alive = true;
    function load() {
      fetch("/api/admin/notifications")
        .then((r) => r.json())
        .then((d) => { if (alive && d?.ok) setCount(Number(d.unread_count) || 0); })
        .catch(() => { /* gagal: angka tidak tampil */ });
    }
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  return (
    <Link
      href="/admin/notifications"
      aria-label={count > 0 ? `Notifikasi, ${count} belum dibaca` : "Notifikasi"}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line-2 bg-surface text-ink"
    >
      <Icon name="bell" className="h-5 w-5" />
      {count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-xs font-bold text-on-brand">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
