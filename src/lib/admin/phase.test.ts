import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveProjectPhase, computeSisaTagihan, projectColor } from "./phase";

const now = new Date("2026-12-05T00:00:00Z");
const base = { status: "active", taskStatuses: [] as string[], sisaTagihan: 0, payoutStatuses: [] as string[], completedAt: null as string | null, now };

test("arsip", () => assert.equal(deriveProjectPhase({ ...base, status: "archived" }), "arsip"));
test("aktif tanpa tugas = baru", () => assert.equal(deriveProjectPhase(base), "baru"));
test("aktif, tugas cancelled saja = baru", () => assert.equal(deriveProjectPhase({ ...base, taskStatuses: ["cancelled"] }), "baru"));
test("aktif, ada tugas terbuka = produksi", () => assert.equal(deriveProjectPhase({ ...base, taskStatuses: ["completed", "pending"] }), "produksi"));
test("aktif, semua selesai = siap_serah", () => assert.equal(deriveProjectPhase({ ...base, taskStatuses: ["completed", "cancelled", "completed"] }), "siap_serah"));
test("completed dengan sisa = menagih", () => assert.equal(deriveProjectPhase({ ...base, status: "completed", sisaTagihan: 100 }), "menagih"));
test("completed tanpa sisa = bagi_hasil", () => assert.equal(deriveProjectPhase({ ...base, status: "completed", sisaTagihan: 0 }), "bagi_hasil"));
test("paid + payout pending = bagi_hasil", () => assert.equal(deriveProjectPhase({ ...base, status: "paid", payoutStatuses: ["paid", "pending"] }), "bagi_hasil"));
test("paid + semua payout paid = selesai", () => assert.equal(deriveProjectPhase({ ...base, status: "paid", payoutStatuses: ["paid", "cancelled"] }), "selesai"));
test("paid tanpa payout, baru 10 hari = bagi_hasil", () => assert.equal(deriveProjectPhase({ ...base, status: "paid", completedAt: "2026-11-25T00:00:00Z" }), "bagi_hasil"));
test("paid tanpa payout, 90 hari = selesai", () => assert.equal(deriveProjectPhase({ ...base, status: "paid", completedAt: "2026-09-06T00:00:00Z" }), "selesai"));
test("paid tanpa payout dan tanpa completed_at = selesai", () => assert.equal(deriveProjectPhase({ ...base, status: "paid" }), "selesai"));
test("status tak dikenal = baru", () => assert.equal(deriveProjectPhase({ ...base, status: "x" }), "baru"));
test("sisa tagihan tidak negatif dan dibulatkan", () => { assert.equal(computeSisaTagihan(100, 150), 0); assert.equal(computeSisaTagihan(100.555, 0.005), 100.55); });
test("warna stabil", () => { assert.equal(projectColor(7), projectColor(13)); assert.match(projectColor(0), /^#/); });
