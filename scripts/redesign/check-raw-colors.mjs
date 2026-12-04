// scripts/redesign/check-raw-colors.mjs — keluar 1 jika masih ada warna mentah.
// Baris yang memuat "redesign-allow" dilewati.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const DIRS = ["src/app", "src/components"];
const EXCLUDE = [/[\\/]api[\\/]/, /payouts[\\/]InvoicePrint\.tsx$/, /payouts[\\/]\[id\][\\/]invoice[\\/]/];
const L = "(?<=^|[\\s\"'`{(:])", R = "(?=$|[\\s\"'`})])";
const BAD = [
  new RegExp(L + "(?:text|bg|border|divide|ring|placeholder:text)-white\\/(?:\\d+|\\[[\\d.]+\\])" + R),
  new RegExp(L + "(?:bg|text|border|from|to|ring|fill|stroke)-\\[#[0-9A-Fa-f]{3,8}\\](?:\\/\\d+)?" + R),
  new RegExp(L + "text-(?:emerald|green|red|amber|yellow|orange|blue|purple|pink)-(?:300|400)" + R),
];
const WHITE = new RegExp(L + "text-white" + R);
const SOLID_BG = new RegExp(L + "(?:bg-(?:red|rose|emerald|green|blue|indigo|violet|purple|pink|amber|orange|yellow|sky|teal)-(?:5|6|7|8|9)00|bg-black|bg-brand|bg-\\[#[0-9A-Fa-f]{6}\\]|from-\\[#[0-9A-Fa-f]{6}\\])" + R);

function files(dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (p.endsWith(".tsx") && !EXCLUDE.some((x) => x.test(p))) out.push(p);
  }
  return out;
}

let hits = 0;
for (const f of DIRS.flatMap(files)) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (line.includes("redesign-allow")) return;
    const bad = BAD.some((r) => r.test(line)) || (WHITE.test(line) && !SOLID_BG.test(line));
    if (bad) { hits++; console.log(`${f}:${i + 1}: ${line.trim().slice(0, 160)}`); }
  });
}
console.log(hits ? `\n${hits} baris masih memakai warna mentah.` : "Bersih: tidak ada warna mentah.");
process.exit(hits ? 1 : 0);
