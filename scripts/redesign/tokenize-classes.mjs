// Pakai: node scripts/redesign/tokenize-classes.mjs          (coba, tidak menulis)
//        node scripts/redesign/tokenize-classes.mjs --apply  (menulis perubahan)
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const APPLY = process.argv.includes("--apply");
const DIRS = ["src/app", "src/components"];
const EXCLUDE = [/[\\/]api[\\/]/, /payouts[\\/]InvoicePrint\.tsx$/, /payouts[\\/]\[id\][\\/]invoice[\\/]/];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const L = "(?<=^|[\\s\"'`{(:])";      // batas kiri; ':' supaya varian (hover:, focus:) ikut terganti
const R = "(?=$|[\\s\"'`})])";       // batas kanan; '/' tidak termasuk, jadi text-white tidak mengenai text-white/55

// Urutan penting: yang lebih spesifik dulu.
const LITERAL = [
  ["bg-gradient-to-r from-[#C44A3A] to-[#D97A2B]", "bg-brand"],
  ["hover:text-white/80", "hover:text-ink"], ["hover:text-white/70", "hover:text-ink"],
  ["hover:text-white/60", "hover:text-ink"], ["hover:text-white/50", "hover:text-ink-2"],
  ["text-white/80", "text-ink"], ["text-white/70", "text-ink-2"], ["text-white/60", "text-ink-2"],
  ["text-white/55", "text-ink-2"], ["text-white/50", "text-ink-2"], ["text-white/40", "text-ink-3"],
  ["text-white/30", "text-ink-3"], ["text-white/25", "text-ink-3"], ["text-white/20", "text-ink-3"],
  ["hover:bg-white/5", "hover:bg-surface-2"], ["bg-white/5", "bg-surface-2"],
  ["hover:bg-white/10", "hover:bg-surface-sunk"], ["bg-white/10", "bg-surface-sunk"],
  ["hover:bg-white/20", "hover:bg-line"], ["bg-white/20", "bg-line"],
  ["bg-white/[0.02]", "bg-surface-2"], ["bg-white/[0.03]", "bg-surface-2"], ["bg-white/[0.04]", "bg-surface-2"],
  ["bg-white/[0.06]", "bg-surface-2"], ["hover:bg-white/[0.08]", "hover:bg-surface-sunk"], ["bg-white/[0.08]", "bg-line-soft"],
  ["border-white/5", "border-line-soft"], ["border-white/10", "border-line"], ["border-white/15", "border-line-2"],
  ["border-white/20", "border-line-2"], ["border-white/30", "border-line-2"], ["divide-white/5", "divide-line-soft"],
  ["bg-[#151515]", "bg-surface"], ["bg-[#111111]", "bg-surface"], ["bg-[#111]", "bg-surface"], ["bg-[#0d0d0d]", "bg-field"],
  ["bg-[#0b0b0b]", "bg-canvas"], ["bg-[#1a1a1a]", "bg-surface-2"], ["bg-[#17171a]", "bg-surface-2"], ["bg-[#26262b]", "bg-surface-sunk"],
  ["text-[#E9A64E]/70", "text-brand-ink"], ["text-[#E9A64E]", "text-brand-ink"], ["hover:border-[#E9A64E]/40", "hover:border-brand/40"],
  ["bg-[#E9A64E]", "bg-brand"], ["bg-[#D97A2B]/10", "bg-brand/10"], ["bg-[#D97A2B]/5", "bg-brand/5"],
  ["border-[#D97A2B]/40", "border-brand/40"], ["border-[#D97A2B]/30", "border-brand/30"], ["border-[#D97A2B]/20", "border-brand/20"],
  ["ring-[#D97A2B]/20", "ring-brand/20"], ["border-[#D97A2B]", "border-brand"], ["bg-[#D97A2B]", "bg-brand"],
  ["text-[#C44A3A]", "text-bad"], ["bg-[#2e1414]", "bg-bad-soft"], ["bg-[#2b220c]", "bg-warn-soft"], ["bg-[#0f2a1a]", "bg-ok-soft"],
  ["border-[#1c4a2e]", "border-ok/30"], ["text-[#c4b5fd]", "text-violet"], ["text-[#c4c4cc]", "text-ink-2"],
  ["border-[#1f1f23]", "border-line-soft"], ["border-[#52525b]", "border-line-2"],
].map(([from, to]) => ({ name: from, re: new RegExp(L + esc(from) + R, "g"), to }));

const PATTERNS = [
  ["placeholder:text-white/*", "placeholder:text-white\\/\\d+", "placeholder:text-ink-3"],
  ["text-(emerald|green)-(300|400)", "text-(?:emerald|green)-(?:300|400)(?:\\/\\d+)?", "text-ok"],
  ["text-red-(300|400)", "text-red-(?:300|400)(?:\\/\\d+)?", "text-bad"],
  ["text-(amber|yellow)-(300|400)", "text-(?:amber|yellow)-(?:300|400)(?:\\/\\d+)?", "text-warn"],
  ["text-orange-(300|400)", "text-orange-(?:300|400)(?:\\/\\d+)?", "text-brand-ink"],
  ["text-blue-(300|400)", "text-blue-(?:300|400)(?:\\/\\d+)?", "text-info"],
  ["text-purple-(300|400)", "text-purple-(?:300|400)(?:\\/\\d+)?", "text-violet"],
  ["text-pink-(300|400)", "text-pink-(?:300|400)(?:\\/\\d+)?", "text-pink"],
].map(([name, src, to]) => ({ name, re: new RegExp(L + src + R, "g"), to }));

export const SOLID_BG = new RegExp(L + "(?:bg-(?:red|rose|emerald|green|blue|indigo|violet|purple|pink|amber|orange|yellow|sky|teal)-(?:5|6|7|8|9)00|bg-black|bg-brand|bg-\\[#[0-9A-Fa-f]{6}\\]|from-\\[#[0-9A-Fa-f]{6}\\])" + R);
const WHITE = [
  { name: "hover:text-white", re: new RegExp(L + "hover:text-white" + R, "g"), to: "hover:text-ink" },
  { name: "text-white", re: new RegExp(L + "text-white" + R, "g"), to: "text-ink" },
];

function files(dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (p.endsWith(".tsx") && !EXCLUDE.some((x) => x.test(p))) out.push(p);
  }
  return out;
}

const counts = new Map();
const kept = [];
const bump = (k, n) => counts.set(k, (counts.get(k) ?? 0) + n);
let changedFiles = 0;

for (const file of DIRS.flatMap(files)) {
  const src = readFileSync(file, "utf8");
  const out = src.split("\n").map((line, idx) => {
    let l = line;
    for (const r of [...LITERAL, ...PATTERNS]) {
      const m = l.match(r.re);
      if (m) { bump(r.name, m.length); l = l.replace(r.re, r.to); }
    }
    const solid = SOLID_BG.test(l);
    for (const r of WHITE) {
      const m = l.match(r.re);
      if (!m) continue;
      if (solid) { kept.push(`${file}:${idx + 1}: ${l.trim().slice(0, 140)}`); continue; }
      bump(r.name, m.length); l = l.replace(r.re, r.to);
    }
    return l;
  }).join("\n");
  if (out !== src) { changedFiles++; if (APPLY) writeFileSync(file, out); }
}

for (const [k, v] of [...counts].sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(5), k);
console.log(`\n${changedFiles} file ${APPLY ? "DIUBAH" : "akan diubah (mode coba)"}.`);
console.log(`\ntext-white dipertahankan (latar pekat di baris yang sama): ${kept.length}`);
for (const k of kept) console.log("  " + k);
