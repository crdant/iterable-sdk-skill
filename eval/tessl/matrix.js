#!/usr/bin/env node
// Summarize a model matrix run whose variants are labelled <agent>-<model>-plugin and
// <agent>-<model>-none: one row per model with mean score and mean cost per solve for
// each arm, the lift, and the cost ratio. Sorted by plugin score, then plugin cost.
//
// Usage: tessl eval view <run-id> --json > run.json && node eval/tessl/matrix.js run.json [--md]

const fs = require("fs");
const run = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).data.attributes;
const md = process.argv.includes("--md");

const cells = {}; // model -> arm -> {scores:[], costs:[]}
let pending = 0;
for (const sc of run.scenarios) {
  for (const s of sc.solutions) {
    const m = /^(.*)-(plugin|none)$/.exec(s.variant);
    if (!m) continue;
    const [, model, arm] = m;
    const cell = ((cells[model] ||= {})[arm] ||= { scores: [], costs: [] });
    for (const r of s.runs || []) {
      if (r.score == null) { pending++; continue; }
      cell.scores.push(r.score);
      if (r.costUsd != null) cell.costs.push(r.costUsd);
    }
  }
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const rows = Object.entries(cells).map(([model, arms]) => {
  const p = arms.plugin || { scores: [], costs: [] };
  const n = arms.none || { scores: [], costs: [] };
  return {
    model,
    pScore: mean(p.scores), nScore: mean(n.scores),
    pCost: mean(p.costs), nCost: mean(n.costs),
    nP: p.scores.length, nN: n.scores.length,
  };
});
rows.sort((a, b) => (b.pScore ?? -1) - (a.pScore ?? -1) || (a.pCost ?? 9e9) - (b.pCost ?? 9e9));

const pct = (x) => (x == null ? "…" : `${Math.round(x)}%`);
const usd = (x) => (x == null ? "…" : `$${x.toFixed(3)}`);
const lift = (r) => (r.pScore == null || r.nScore == null ? "" : `${r.pScore - r.nScore >= 0 ? "+" : ""}${Math.round(r.pScore - r.nScore)}`);
const ratio = (r) => (r.pCost && r.nCost ? `${(r.pCost / r.nCost).toFixed(1)}×` : "");

console.log(`${run.label} (${run.status})${pending ? `, ${pending} solves not scored yet` : ""}\n`);
if (md) {
  console.log("| Model | No plugin | Plugin | Lift | Cost/solve no plugin | Cost/solve plugin | Cost ratio |");
  console.log("|---|---|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.model} | ${pct(r.nScore)} | ${pct(r.pScore)} | ${lift(r)} | ${usd(r.nCost)} | ${usd(r.pCost)} | ${ratio(r)} |`);
} else {
  const pad = (s, w) => String(s).padEnd(w);
  console.log(pad("model", 40) + pad("none", 7) + pad("plugin", 8) + pad("lift", 6) + pad("$none", 9) + pad("$plugin", 9) + "ratio");
  for (const r of rows) console.log(pad(r.model, 40) + pad(pct(r.nScore), 7) + pad(pct(r.pScore), 8) + pad(lift(r), 6) + pad(usd(r.nCost), 9) + pad(usd(r.pCost), 9) + ratio(r));
}
