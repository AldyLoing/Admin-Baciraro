"use client";

import { confirmDialog, toast } from "@/lib/feedback";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

type EventQr = {
  id: number;
  code: string;
  event_name: string | null;
  event_points: number;
  claimed_at: string | null;
  revoked_at: string | null;
  created_at: string;
  claim_url: string;
  used: boolean;
  claimed_by: { name: string; phone: string } | null;
};

function QrImage({ value }: { value: string }) {
  const [src, setSrc] = useState<string>("");
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, { width: 320, margin: 2, color: { dark: "#0b0b0b", light: "#ffffff" } })
      .then((u) => { if (active) setSrc(u); })
      .catch(() => {});
    return () => { active = false; };
  }, [value]);
  if (!src) return <div className="w-full max-w-[320px] aspect-square bg-surface-sunk animate-pulse rounded-lg" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="QR Code" className="w-full max-w-[320px] aspect-square rounded-lg" />;
}

export default function QrEventClient() {
  const [qrs, setQrs] = useState<EventQr[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [points, setPoints] = useState("50");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [refreshingId, setRefreshingId] = useState<number | null>(null);
  const [refreshPoints, setRefreshPoints] = useState("");
  const [preview, setPreview] = useState<EventQr | null>(null);

  const load = async () => {
    setLoading(true);
    const res = await fetch("/api/admin/event-qr");
    const data = await res.json();
    setQrs(data.qrs || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");
    setCreating(true);
    const res = await fetch("/api/admin/event-qr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, points: Number(points) }),
    });
    const data = await res.json();
    setCreating(false);
    if (!res.ok) { setCreateError(data.error || "Gagal membuat QR."); return; }
    setName("");
    setPreview(data.qr);
    await load();
  };

  const handleDelete = async (id: number) => {
    if (!(await confirmDialog("Cabut QR ini? QR tidak akan bisa diklaim lagi, tetapi tetap tersimpan di riwayat."))) return;
    const res = await fetch("/api/admin/event-qr", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) await load();
  };

  const handleRefresh = async (id: number) => {
    const newPoints = refreshPoints.trim() ? Number(refreshPoints) : undefined;
    if (!(await confirmDialog("Buat QR baru dengan nama & poin yang sama? QR lama tetap tersimpan di riwayat."))) return;
    setRefreshingId(id);
    const res = await fetch("/api/admin/event-qr", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, points: newPoints }),
    });
    const data = await res.json();
    setRefreshingId(null);
    if (!res.ok) { toast.error(data.error || "Gagal membuat QR baru."); return; }
    setRefreshPoints("");
    setPreview(data.qr);
    await load();
  };

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-ink mb-1">QR Koin Event</h1>
      <p className="text-ink-2 mb-6 text-sm">
        Tentukan jumlah koin, lalu generate QR sekali pakai. Customer wajib login untuk klaim.
      </p>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-surface border border-line rounded-2xl p-6">
          <h2 className="font-semibold text-ink mb-4">Generate QR Baru</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm text-ink-2 mb-1">Nama Event (opsional)</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="mis. Lokawaya 2026"
                className="w-full px-4 py-3 rounded-lg bg-surface-2 border border-line focus:border-brand outline-none text-ink"
              />
            </div>
            <div>
              <label className="block text-sm text-ink-2 mb-1">Jumlah Koin</label>
              <input
                type="number" min={1}
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="w-full px-4 py-3 rounded-lg bg-surface-2 border border-line focus:border-brand outline-none text-ink"
                required
              />
            </div>
            {createError && <p className="text-bad text-sm">{createError}</p>}
            <button
              type="submit" disabled={creating}
              className="w-full py-3 rounded-lg bg-brand font-semibold text-on-brand disabled:opacity-50"
            >
              {creating ? "Membuat..." : "Generate QR"}
            </button>
          </form>
        </div>

        <div className="bg-surface border border-line rounded-2xl p-6 flex flex-col items-center justify-center min-h-[200px]">
          {preview ? (
            <>
              <QrImage value={preview.claim_url} />
              <p className="text-ink font-semibold mt-4">{preview.event_name || "Baciraro Event"}</p>
              <p className="text-brand text-2xl font-bold">+{preview.event_points} koin</p>
              <p className={`text-xs mt-1 ${preview.used ? "text-bad" : "text-ok"}`}>
                {preview.used
                  ? `Terpakai${preview.claimed_by ? ` oleh ${preview.claimed_by.name}` : ""}`
                  : "Belum terpakai"}
              </p>
              <div className="flex flex-wrap gap-2 mt-3 justify-center items-center">
                <QrDownload value={preview.claim_url} code={preview.code} />
                <a href={preview.claim_url} target="_blank"
                  className="px-3 py-2 rounded-lg bg-surface-sunk text-sm text-ink hover:bg-line">
                  Buka
                </a>
                <input
                  type="number" min={1}
                  value={refreshPoints}
                  onChange={(e) => setRefreshPoints(e.target.value)}
                  placeholder="Poin baru?"
                  className="w-24 px-3 py-2 rounded-lg bg-surface-2 border border-line text-sm text-ink placeholder:text-ink-2 focus:border-brand outline-none"
                />
                <button
                  onClick={() => handleRefresh(preview.id)}
                  disabled={refreshingId === preview.id}
                  className="px-3 py-2 rounded-lg bg-blue-500/15 text-sm text-info hover:bg-blue-500/25 disabled:opacity-50">
                  {refreshingId === preview.id ? "..." : "Refresh"}
                </button>
              </div>
              <p className="text-ink-2 text-xs mt-3 text-center break-all">{preview.claim_url}</p>
            </>
          ) : (
            <p className="text-ink-2 text-sm text-center">
              QR yang baru dibuat akan tampil di sini untuk diprint &amp; dipajang.
            </p>
          )}
        </div>
      </div>

      <div className="mt-10">
        <h2 className="font-semibold text-ink mb-4">Riwayat QR Event</h2>
        {loading ? (
          <p className="text-ink-2 text-sm">Memuat...</p>
        ) : qrs.length === 0 ? (
          <p className="text-ink-2 text-sm">Belum ada QR event.</p>
        ) : (
          <div className="grid gap-3">
            {qrs.map((qr) => (
              <div key={qr.id} className="bg-surface border border-line rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-ink font-medium truncate">{qr.event_name || "Baciraro Event"}</p>
                  <p className="text-brand font-bold">+{qr.event_points} koin</p>
                  <p className="text-xs text-ink-2 mt-1">
                    {qr.revoked_at ? (
                      <span className="text-ink-2">Dicabut</span>
                    ) : qr.used ? (
                      <span className="text-bad">Terpakai{qr.claimed_by ? ` oleh ${qr.claimed_by.name}` : ""}</span>
                    ) : (
                      <span className="text-ok">Belum terpakai</span>
                    )}
                    {" · "}{new Date(qr.created_at).toLocaleString("id-ID")}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setPreview(qr)}
                    className="px-3 py-2 rounded-lg bg-surface-sunk text-sm text-ink hover:bg-line">
                    Lihat
                  </button>
                  {!qr.used && !qr.revoked_at && (
                    <button onClick={() => handleDelete(qr.id)}
                      className="px-3 py-2 rounded-lg bg-red-500/15 text-sm text-bad hover:bg-red-500/25">
                      Cabut
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function QrDownload({ value, code }: { value: string; code: string }) {
  const [href, setHref] = useState<string>("#");
  useEffect(() => {
    QRCode.toDataURL(value, { width: 360, margin: 2, color: { dark: "#0b0b0b", light: "#ffffff" } })
      .then(setHref).catch(() => {});
  }, [value]);
  return (
    <a href={href} download={`qr-${code}.png`}
      className="px-3 py-2 rounded-lg bg-surface-sunk text-sm text-ink hover:bg-line">
      Download
    </a>
  );
}
