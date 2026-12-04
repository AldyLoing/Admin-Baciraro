"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/ui/Icon";
import { SPACES } from "@/lib/admin/nav";
import { cn } from "@/lib/utils";

type Item = { key: string; group: string; label: string; hint: string; href: string };
type Remote = { type: string; id: number; label: string; sub: string; href: string };

const ACTIONS: Item[] = [
  { key: "a1", group: "Aksi", label: "Buat project baru", hint: "Project", href: "/admin/projects/new" },
  { key: "a2", group: "Aksi", label: "Catat transaksi", hint: "Pemasukan atau pengeluaran", href: "/admin/transactions" },
  { key: "a3", group: "Aksi", label: "Buat tugas", hint: "Jadwal & tugas", href: "/admin/schedule" },
  { key: "a4", group: "Aksi", label: "Buat rapat", hint: "Rapat & tindak lanjut", href: "/admin/meetings" },
  { key: "a5", group: "Aksi", label: "Buka lantai kerja", hint: "Produksi", href: "/admin/produksi" },
];
const PAGES: Item[] = SPACES.flatMap((s) =>
  (s.subs.length ? s.subs : [{ href: s.href, label: s.label }]).map((sub) => ({
    key: "p" + sub.href, group: "Halaman", label: sub.label, hint: s.label, href: sub.href,
  }))
);
const TYPE_LABEL: Record<string, string> = {
  project: "Project", member: "Anggota", transaction: "Transaksi", task: "Tugas",
  meeting: "Rapat", payout: "Bagi hasil", product: "Barang",
};

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [remote, setRemote] = useState<Remote[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Pintasan global Ctrl/Cmd + K
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Fokus ke kolom ketik saat dialog terbuka
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open]);

  // Cari ke API setelah jeda 250 ms (hanya untuk 2 karakter atau lebih)
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) return;
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`/api/admin/search?q=${encodeURIComponent(term)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("gagal"))))
        .then((d) => { if (!cancelled) { setRemote(d.results ?? []); setFailed(false); } })
        .catch(() => { if (!cancelled) setFailed(true); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, open]);

  const items = useMemo<Item[]>(() => {
    const term = q.trim().toLowerCase();
    const local = term === ""
      ? [...ACTIONS, ...PAGES.slice(0, 6)]
      : [...ACTIONS, ...PAGES].filter((i) => i.label.toLowerCase().includes(term) || i.hint.toLowerCase().includes(term));
    const far = remote.map((r) => ({ key: r.type + r.id, group: TYPE_LABEL[r.type] ?? "Lainnya", label: r.label, hint: r.sub, href: r.href }));
    return [...local, ...far];
  }, [q, remote]);

  const groups = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, { item: Item; index: number }[]>();
    items.forEach((item, index) => {
      if (!map.has(item.group)) { map.set(item.group, []); order.push(item.group); }
      map.get(item.group)!.push({ item, index });
    });
    return order.map((g) => ({ group: g, rows: map.get(g)! }));
  }, [items]);

  function close() {
    setOpen(false); setQ(""); setRemote([]); setActive(0); setLoading(false); setFailed(false);
    triggerRef.current?.focus();
  }
  function go(href: string) {
    setOpen(false); setQ(""); setRemote([]); setActive(0); setLoading(false); setFailed(false);
    router.push(href);
    triggerRef.current?.focus();
  }
  function onChange(v: string) {
    setQ(v);
    setActive(0);
    setFailed(false);
    if (v.trim().length >= 2) setLoading(true);
    else { setRemote([]); setLoading(false); }
  }
  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, Math.max(items.length - 1, 0))); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); const it = items[active]; if (it) go(it.href); }
    else if (e.key === "Escape") { e.preventDefault(); close(); }
  }

  const term = q.trim();
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-11 w-full max-w-[520px] items-center gap-2.5 rounded-[10px] border border-line-2 bg-surface px-3.5 text-[15px] text-ink-2"
      >
        <Icon name="search" className="h-[18px] w-[18px]" strokeWidth={2} />
        <span className="hidden flex-1 text-left sm:inline">Cari project, anggota, atau ketik perintah</span>
        <span className="sm:hidden">Cari</span>
        <kbd className="ml-auto hidden rounded-md border border-line-2 px-1.5 text-xs font-semibold text-ink-2 sm:inline">Ctrl K</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-center bg-black/50 px-4 pt-[10vh]" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Cari atau jalankan perintah"
            className="flex max-h-[70vh] w-full max-w-[640px] flex-col self-start overflow-hidden rounded-2xl border border-line-2 bg-surface shadow-[0_24px_48px_rgba(22,24,27,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded="true"
              aria-controls="cp-list"
              aria-activedescendant={items[active] ? `cp-${active}` : undefined}
              aria-label="Cari atau ketik perintah"
              value={q}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Cari project, anggota, atau ketik perintah"
              className="h-14 border-b border-line bg-transparent px-4 text-[17px] text-ink outline-none placeholder:text-ink-3"
            />
            <ul id="cp-list" role="listbox" className="flex-1 overflow-y-auto p-2">
              {groups.map((g) => (
                <li key={g.group} role="presentation">
                  <p className="px-3 py-1.5 text-[13px] font-semibold text-ink-2">{g.group}</p>
                  <ul role="presentation">
                    {g.rows.map(({ item, index }) => (
                      <li
                        key={item.key}
                        id={`cp-${index}`}
                        role="option"
                        aria-selected={index === active}
                        onMouseEnter={() => setActive(index)}
                        onClick={() => go(item.href)}
                        className={cn("flex min-h-12 cursor-pointer flex-col justify-center rounded-[10px] px-3 py-1.5", index === active && "bg-surface-2")}
                      >
                        <span className="text-[15px] font-semibold text-ink">{item.label}</span>
                        <span className="text-[13px] text-ink-2">{item.hint}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <div aria-live="polite" className="px-4 text-[13px] text-ink-2">
              {loading ? <p className="py-2">Mencari…</p> : failed ? <p className="py-2">Pencarian gagal. Coba lagi.</p> : term.length >= 2 && items.length === 0 ? <p className="py-2">{`Tidak ada yang cocok dengan “${term}”.`}</p> : null}
            </div>
            <p className="border-t border-line px-4 py-2.5 text-[13px] text-ink-2">Enter untuk membuka · Esc untuk menutup</p>
          </div>
        </div>
      )}
    </>
  );
}
