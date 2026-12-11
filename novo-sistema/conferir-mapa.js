#!/usr/bin/env node
'use strict';
// CONFERIR O MAPA DO CÓDIGO (11/12/2026; ideia do "drift report" do google/elephant-goldfish-model, reescrita em Node, sem dependências).
// Compara docs/MAPA-DO-CODIGO.md com o código de hoje e acusa o que ficou desatualizado:
//   1) módulo .js da raiz que NÃO aparece no mapa (módulo novo sem linha);
//   2) arquivo citado no mapa (entre crases) que não existe mais;
//   3) teste citado (ex.: `203-limpeza-segundo-a-segundo` ou 61-venda-custo.js) que não existe em zima/testes;
//   4) "arquivo.js:123" citado com uma linha que o arquivo nem tem mais (o número envelheceu);
//   5) rota citada (/api/..., /mon/v1/...) cujo último pedaço fixo não aparece em nenhum .js (amostra: rota que sumiu ou mudou de nome).
// SÓ LÊ arquivos; não usa rede. Saída curta (quem lê costuma ser uma IA).
//   node zima/conferir-mapa.js                          confere este repositório
//   node zima/conferir-mapa.js --raiz=/outro/sistema    outro repositório (mesmo formato: docs/MAPA-DO-CODIGO.md)
//   opções: --mapa=docs/MAPA-DO-CODIGO.md  --testes=zima/testes  --todos (lista todos os achados, sem cortar)
// Arquivo opcional na raiz: .conferir-mapa-ignorar (um por linha: o texto exato do achado ou só o caminho/rota; # = comentário).
// Código de saída: 1 se houver AVISO; 0 se OK. Quem chama (pre-revisao.js, teste-semanal.sh) trata como aviso, não reprova.
const fs = require('fs'), path = require('path');

const opt = (n, d) => { const a = process.argv.slice(2).find(x => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const raiz = path.resolve(opt('raiz', path.resolve(__dirname, '..')));
const mapaRel = opt('mapa', 'docs/MAPA-DO-CODIGO.md');
const todos = process.argv.includes('--todos');
const testesRel = opt('testes', ['zima/testes', 'tests', 'test', 'testes'].find(p => fs.existsSync(path.join(raiz, p))) || 'zima/testes');
const mapa = (() => { try { return fs.readFileSync(path.join(raiz, mapaRel), 'utf8'); } catch { return null; } })();
if (mapa === null) { console.log(`AVISO mapa do código: ${mapaRel} não existe em ${raiz}`); process.exit(1); }

const PULAR = new Set(['node_modules', '.git', 'dist', 'dist-linux', 'vendor', '.cache']);
// todos os arquivos do repositório (para achar "cmd/x/main.go" citado pelo final do caminho)
const arquivos = [];
(function anda(dir, rel) {
  let it; try { it = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of it) {
    if (PULAR.has(e.name)) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) anda(path.join(dir, e.name), r); else arquivos.push(r);
  }
})(raiz, '');
const existe = p => fs.existsSync(path.join(raiz, p));
const acha = p => existe(p) || arquivos.some(f => f === p || f.endsWith('/' + p));
const ignorar = new Set();
try { for (const l of fs.readFileSync(path.join(raiz, '.conferir-mapa-ignorar'), 'utf8').split('\n')) { const t = l.trim(); if (t && !t.startsWith('#')) ignorar.add(t); } } catch { /* sem lista */ }

let _codigo = null; // texto de todo o código (.js/.go), lido só se precisar
const codigoTxt = () => _codigo !== null ? _codigo : (_codigo = arquivos.filter(f => /\.(js|go|kt)$/.test(f) && !/^(zima|docs|node_modules)\//.test(f) && !/(\.test\.js|_test\.go)$/.test(f))
  .map(f => { try { return fs.readFileSync(path.join(raiz, f), 'utf8'); } catch { return ''; } }).join('\n'));
const codigoTem = p => codigoTxt().includes(path.basename(p));
const achados = []; // [tipo, texto, chave]
const acusa = (tipo, texto, chave) => { if (!ignorar.has(texto) && !ignorar.has(chave)) achados.push([tipo, texto]); };
const crases = [...mapa.matchAll(/`([^`\n]+)`/g)].map(m => m[1].trim());

// 1) módulos .js da raiz que não aparecem no mapa
const modulos = fs.readdirSync(raiz).filter(n => /^[\w.-]+\.js$/.test(n) && !/\.test\.js$/.test(n) && fs.statSync(path.join(raiz, n)).isFile());
const semLinha = modulos.filter(n => !new RegExp(`(^|[^\\w./-])${n.replace(/[.]/g, '\\.')}`).test(mapa));
for (const n of semLinha) acusa('módulo sem linha no mapa', n, n);

// 2) arquivos citados que não existem; 3) testes citados que não existem
const EXT = /\.(js|go|sh|md|json|ya?ml|html|css|txt|ps1|py|sql|kts?)$/i;
const testeDir = path.join(raiz, testesRel);
const testes = fs.existsSync(testeDir) ? fs.readdirSync(testeDir) : [];
let nArq = 0, nTeste = 0;
const vistos = new Set();
for (let c of crases) {
  // tira o que vem depois do arquivo: "finance.js:792", "x.js (algo)", "public/a.js, public/b.js"
  for (let p of c.split(/\s*[,;]\s*|\s+\+\s+|\s+\/\s+/)) {
    p = p.replace(/:\d+(-\d+)?$/, '').replace(/\s*\(.*$/, '').trim();
    if (!p || vistos.has(p)) continue; vistos.add(p);
    if (/[\s<>{}*$|=!?"'\\]/.test(p) || /^(\/|~|https?:|[A-Z]:|\.[a-z]+$)/.test(p) || p.includes('..')) continue;
    // teste pelo nome (com ou sem .js): 2 ou 3 dígitos, hífen, nome
    if (/^\d{2,3}-[\w-]+(\.js)?$/.test(p)) {
      nTeste++;
      const n = p.endsWith('.js') ? p : p + '.js';
      if (!testes.includes(n) && !acha(p)) acusa('teste citado que não existe', `${p} (em ${testesRel}/)`, p);
      continue;
    }
    if (p.endsWith('/') && /^[\w.-]+(\/[\w.-]+)*\/$/.test(p)) { nArq++; if (!existe(p)) acusa('pasta citada que não existe', p, p); continue; }
    if (!EXT.test(p) || !/^[\w.@-]+(\/[\w.@-]+)*$/.test(p)) continue;
    if (/^(\.env|docker-compose\.(zima|override)\.yml)$/.test(p)) continue;   // existem só no servidor, fora do Git
    if (!p.includes('/') && /^[a-z]+\.(js|json)$/i.test(p) && /^(package|tsconfig)\.json$/.test(p)) { nArq++; continue; }
    nArq++;
    if (!acha(p) && !codigoTem(p)) acusa('arquivo citado que não existe', p, p);   // codigoTem: arquivo gerado/servido pelo próprio código (ex.: assetlinks.json)
  }
}

// 4) "arquivo.js:123" com linha que o arquivo não tem
const linhas = new Map();
const nLinhas = f => { if (!linhas.has(f)) { try { linhas.set(f, fs.readFileSync(path.join(raiz, f), 'utf8').split('\n').length); } catch { linhas.set(f, 0); } } return linhas.get(f); };
let nRef = 0;
for (const m of mapa.matchAll(/(?<![\w/.-])((?:[\w-]+\/)*[\w.-]+\.(?:js|go)):(\d+)(?:-(\d+))?/g)) {
  const [, f, a, b] = m; const fim = Number(b || a);
  const real = existe(f) ? f : arquivos.filter(x => x.endsWith('/' + f) && !x.startsWith('zima/testes/'))[0];
  if (!real) continue; // o item 2 já acusa arquivo que sumiu
  nRef++;
  const n = nLinhas(real);
  if (n && fim > n) acusa('linha citada além do fim do arquivo', `${f}:${b ? a + '-' + b : a} (o arquivo tem ${n} linhas)`, `${f}:${a}`);
}

// 5) rotas citadas: o último pedaço fixo precisa aparecer em algum .js (servidor ou telas)
const codigo = codigoTxt();
const rotas = new Set();
for (const m of mapa.matchAll(/(?<![\w.])(\/(?:api|mon\/v1|wa|mcp|r|suporte|app)(?:\/[\w:.<>-]+)*)/g)) rotas.add(m[1].replace(/[.:]+$/, ''));
let nRota = 0;
for (const r of rotas) {
  const fixos = r.split('/').filter(s => s && !/^[:<]/.test(s) && !/[<>]/.test(s) && !/^\d+$/.test(s));
  const ult = fixos[fixos.length - 1];
  if (!ult || ult.length < 3 || ['api', 'v1', 'mon'].includes(ult)) continue;
  nRota++;
  const esc = ult.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
  if (!new RegExp(`[/'"\`]${esc}(?![\\w-])`).test(codigo)) acusa('rota citada que não aparece no código', r, r);
}

// ---------- saída ----------
const resumo = `${modulos.length} módulos da raiz, ${nArq} arquivos, ${nTeste} testes, ${nRef} referências "arquivo:linha", ${nRota} rotas`;
if (!achados.length) { console.log(`OK mapa do código confere com o código (${resumo})`); process.exit(0); }
console.log(`AVISO mapa do código: ${achados.length} ponto(s) desatualizado(s) em ${mapaRel} (${resumo})`);
const MAX = todos ? Infinity : 25;
achados.slice(0, MAX).forEach(([t, x]) => console.log(`  - ${t}: ${x}`));
if (achados.length > MAX) console.log(`  … e mais ${achados.length - MAX} (use --todos)`);
console.log('  Corrija o mapa (ou ponha o achado em .conferir-mapa-ignorar, se for de propósito).');
process.exit(1);
