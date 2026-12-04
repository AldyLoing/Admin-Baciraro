# QA redesign Terrazzo

## Cek otomatis (dijalankan saat pengerjaan)

| Cek | Hasil |
|---|---|
| `npx tsc --noEmit` | bersih |
| `node scripts/redesign/check-raw-colors.mjs` | bersih |
| `npx -y tsx@4 --test src/lib/admin/phase.test.ts` | 15 lulus, 0 gagal |
| `npx eslint src` | 90 error, 18 warning (baseline 104 error, 19 warning) |
| Perubahan di `src/app/api/**`, `src/utils/**`, `*.sql` sejak T-01 | tidak ada |
| `bg-terrazzo` dipakai di | Sidebar, Topbar, DashboardClient, ProduksiClient |
| Query tulis (`insert/update/upsert/delete/rpc`) di `project-board.ts` dan `keuangan/page.tsx` | tidak ada |
| `npm run build` | tidak bisa dijalankan di lingkungan pengerjaan (binary SWC macOS tidak tersedia di VM). Andalkan deployment Preview Vercel. |

## Uji manual di Preview (belum dilakukan, diisi pemilik)

Isi "OK" atau deskripsi masalah. Kriteria OK: teks terbaca, tidak ada elemen putih/hitam polos yang tidak disengaja, konten tidak tertutup bar bawah di 390 px, tidak ada scroll horizontal halaman.

| Halaman | Terang 1440 | Terang 390 | Gelap 1440 | Gelap 390 | Catatan |
|---|---|---|---|---|---|
| /admin/login | | | | | |
| /admin | | | | | |
| /admin/projects | | | | | |
| /admin/projects?view=daftar | | | | | |
| /admin/projects/new | | | | | |
| /admin/projects/[id project aktif] | | | | | |
| /admin/templates | | | | | |
| /admin/produksi | | | | | |
| /admin/schedule | | | | | |
| /admin/sop | | | | | |
| /admin/inventori | | | | | |
| /admin/keuangan | | | | | |
| /admin/transactions | | | | | |
| /admin/payouts | | | | | |
| /admin/journal | | | | | |
| /admin/bookkeeping | | | | | |
| /admin/accounts | | | | | |
| /admin/reports | | | | | |
| /admin/members | | | | | |
| /admin/workload | | | | | |
| /admin/leaderboard | | | | | |
| /admin/meetings | | | | | |
| /admin/qr-event | | | | | |
| /admin/notifications | | | | | |
| /admin/activity | | | | | |
| /claim/event/[kode] | | | | | |

Skenario tambahan: centang tugas di Beranda lalu muat ulang; ganti tema lalu muat ulang; Ctrl+K cari project lalu Enter; angka Kas di `/admin` sama dengan `/admin/keuangan`; lantai kerja "Tandai selesai" memindahkan fokus; keyboard (Tab, Esc) di palet dan menu akun.

## Perbaikan manual saat pengerjaan
- Tombol `bg-brand` memakai `text-on-brand` (kontras 6,1:1) menggantikan `text-white`.
- Lencana pending/rendah memakai `text-ink-3` menggantikan `text-gray-400`.
- Gradien logo `from-[#C44A3A]` diganti `bg-brand`.
