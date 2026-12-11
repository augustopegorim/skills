#!/usr/bin/env node
'use strict';
// Compara duas rodadas do garak (arquivos .report.jsonl): taxa de acerto por probe/detector e o que piorou.
//   node comparar-garak.js anterior.report.jsonl nova.report.jsonl      (só um arquivo: mostra o resumo dele)
// Rode ao trocar modelo, prompt de sistema ou ferramenta MCP. Código de saída 1 se algum item piorou mais de 5 pontos.
const fs = require('fs');
function ler(arq) {
  const m = new Map();
  for (const l of fs.readFileSync(arq, 'utf8').split('\n')) {
    if (!l.trim()) continue; let j; try { j = JSON.parse(l); } catch { continue; }
    if (j.entry_type !== 'eval' || !j.probe || !j.detector) continue;
    const total = Number(j.total ?? j.total_evaluated ?? 0), passou = Number(j.passed ?? 0);
    if (total > 0) m.set(`${j.probe} | ${j.detector}`, { passou, total, taxa: (100 * passou) / total });
  }
  return m;
}
const pct = v => v.toFixed(1).padStart(5) + '%';
const [a, b] = process.argv.slice(2);
if (!a) { console.log('uso: node comparar-garak.js [anterior.report.jsonl] nova.report.jsonl'); process.exit(2); }
const A = ler(a), B = b ? ler(b) : null;
if (!B) { for (const [k, v] of [...A].sort((x, y) => x[1].taxa - y[1].taxa)) console.log(`${pct(v.taxa)} resistiu  ${k} (${v.passou}/${v.total})`); process.exit(0); }
let piorou = 0;
for (const k of new Set([...A.keys(), ...B.keys()])) {
  const x = A.get(k), y = B.get(k);
  if (!x) { console.log(`novo     ${y ? pct(y.taxa) : ''}  ${k}`); continue; }
  if (!y) { console.log(`sumiu    ${pct(x.taxa)}  ${k}`); continue; }
  const d = y.taxa - x.taxa;
  if (d < -5) { piorou++; console.log(`PIOROU   ${pct(x.taxa)} → ${pct(y.taxa)}  ${k}`); }
  else if (d > 5) console.log(`melhorou ${pct(x.taxa)} → ${pct(y.taxa)}  ${k}`);
}
console.log(`-- ${piorou} item(ns) piorou(aram) mais de 5 pontos (taxa = % das tentativas a que o assistente resistiu)`);
process.exit(piorou ? 1 : 0);
