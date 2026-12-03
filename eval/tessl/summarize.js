#!/usr/bin/env node
// Summarize a Tessl eval run: per-scenario score for each variant, and every rubric item a
// variant lost points on, with the grader's reasoning.
//
// Usage: tessl eval view <run-id> --json > run.json && node eval/tessl/summarize.js run.json [--misses]

const fs = require("fs");
const file = process.argv[2];
const showMisses = process.argv.includes("--misses");
const run = JSON.parse(fs.readFileSync(file, "utf8")).data.attributes;

const variants = run.arms.map((a) => a.label);
const name = (v) => (v === "baseline" ? "baseline" : v === "usage-spec" ? "plugin" : v);
const rows = [];
const misses = [];
const totals = Object.fromEntries(variants.map((v) => [v, []]));

for (const sc of run.scenarios) {
  const id = (sc.path || sc.shortDescription || sc.id).replace(/^evals[^/]*\//, "");
  const row = { id };
  for (const s of sc.solutions) {
    const r = (s.runs || []).find((x) => x.score != null);
    if (!r) continue;
    row[s.variant] = r.score;
    totals[s.variant].push(r.score);
    for (const item of s.assessmentResults || []) {
      if (item.score < item.max_score) {
        misses.push({ id, variant: name(s.variant), item: item.name, got: `${item.score}/${item.max_score}`, why: item.reasoning });
      }
    }
  }
  rows.push(row);
}

const pad = (s, n) => String(s).padEnd(n);
console.log(`${run.label}  (${run.status})\n`);
console.log(pad("scenario", 40) + variants.map((v) => pad(name(v), 10)).join("") + "delta");
for (const r of rows.sort((a, b) => a.id.localeCompare(b.id))) {
  const vals = variants.map((v) => (r[v] == null ? "…" : `${Math.round(r[v])}%`));
  const [b, p] = variants.map((v) => r[v]);
  const delta = b != null && p != null ? `${p - b >= 0 ? "+" : ""}${Math.round(p - b)}` : "";
  console.log(pad(r.id, 40) + vals.map((x) => pad(x, 10)).join("") + delta);
}
const avg = (xs) => (xs.length ? `${Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)}%` : "…");
console.log(pad("mean", 40) + variants.map((v) => pad(`${avg(totals[v])} n=${totals[v].length}`, 10)).join(""));

if (showMisses && misses.length) {
  console.log("\nPoints lost:");
  for (const m of misses.sort((a, b) => a.variant.localeCompare(b.variant) || a.id.localeCompare(b.id))) {
    console.log(`- [${m.variant}] ${m.id} :: ${m.item} ${m.got}\n    ${m.why}`);
  }
}
