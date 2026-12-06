#!/usr/bin/env node
'use strict';
// CONFERIR LINKS DA DOCUMENTAÇÃO (skill novo-sistema; ideia do links.py do icm-architect, MIT, reescrita em Node).
// Percorre os .md de um repositório e acusa o que aponta para arquivo que NÃO existe:
//   1) link markdown relativo: [texto](docs/x.md)  ->  docs/x.md existe?
//   2) caminho entre crases que pareça arquivo do repositório: `zima/deploy.sh` (tem "/" e termina em extensão conhecida)
// O caminho vale se existir relativo ao próprio .md, relativo à raiz do repositório, ou como final do caminho de algum
// arquivo do repositório (ex.: `cmd/x/main.go` citado num README de subprojeto e que está em `agente/cmd/x/main.go`).
// Ignora: blocos de código cercados (``` ou ~~~), URLs (http:, mailto:...), âncoras (#...), curingas (*),
// marcadores (<NOME>, {nome}), caminhos absolutos (/data/...), da pasta pessoal (~/) e com variável ($X).
// Só lê arquivos; não usa rede; só biblioteca padrão do Node.
//   node conferir-links.js                    confere a pasta atual
//   node conferir-links.js --raiz=/caminho    confere outro repositório
// Arquivo opcional na raiz: .conferir-links-ignorar  (um por linha: um .md inteiro a pular, ex. docs/ESTADO-DO-SISTEMA.md,
// ou "arquivo.md → caminho" para liberar um achado só; linhas com # são comentário)
// Saída: "arquivo:linha → caminho", um por linha. Código de saída 1 se houver achado; 0 se tudo certo.
const fs = require('fs'), path = require('path');

const arg = process.argv.slice(2).find(a => a.startsWith('--raiz='));
const raiz = path.resolve(arg ? arg.slice(7) : process.cwd());
if (!fs.existsSync(raiz) || !fs.statSync(raiz).isDirectory()) { console.error('Pasta não encontrada: ' + raiz); process.exit(2); }

const PULAR_PASTAS = new Set(['node_modules', '.git', 'dist']);
const EXTENSOES = /\.(js|md|sh|go|json|ya?ml|html|css|py|ts|sql)$/i;

// lista de ignorados
const ignorar = new Set();
try {
  for (const l of fs.readFileSync(path.join(raiz, '.conferir-links-ignorar'), 'utf8').split('\n')) {
    const t = l.trim(); if (t && !t.startsWith('#')) ignorar.add(t.replace(/\s*->\s*/, ' → '));
  }
} catch { /* sem lista: tudo bem */ }

function listarMd(dir, saida = []) {
  let itens; try { itens = fs.readdirSync(dir, { withFileTypes: true }); } catch { return saida; }
  for (const it of itens) {
    if (it.isDirectory()) { if (!PULAR_PASTAS.has(it.name)) listarMd(path.join(dir, it.name), saida); }
    else if (it.isFile() && /\.md$/i.test(it.name)) saida.push(path.join(dir, it.name));
  }
  return saida;
}

// todos os arquivos do repositório (para aceitar caminho citado a partir de uma subpasta)
const todos = [];
(function andar(dir) {
  let itens; try { itens = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const it of itens) {
    const p = path.join(dir, it.name);
    if (it.isDirectory()) { if (!PULAR_PASTAS.has(it.name)) andar(p); }
    else todos.push('/' + path.relative(raiz, p).split(path.sep).join('/'));
  }
})(raiz);
const existeComoFinal = alvo => !alvo.startsWith('../') && todos.some(f => f.endsWith('/' + alvo.replace(/^\.\//, '')));

const existe = (dirDoMd, alvo) => {
  if (alvo.startsWith('/')) return fs.existsSync(path.join(raiz, alvo)); // "/docs/x.md" = a partir da raiz
  return fs.existsSync(path.resolve(dirDoMd, alvo)) || fs.existsSync(path.resolve(raiz, alvo)) || existeComoFinal(alvo);
};
const ehMarcador = s => /[*<>{}]|\$|\.\.\.|…/.test(s);
const ehUrl = s => /^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('//');

const achados = [];
for (const arq of listarMd(raiz).sort()) {
  const rel = path.relative(raiz, arq).split(path.sep).join('/');
  if (ignorar.has(rel)) continue;
  const dirDoMd = path.dirname(arq);
  let texto; try { texto = fs.readFileSync(arq, 'utf8'); } catch { continue; }
  let cerca = null; // { ch, n } enquanto dentro de bloco cercado
  texto.split('\n').forEach((linha, i) => {
    const m = linha.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (cerca) { if (m && m[1][0] === cerca.ch && m[1].length >= cerca.n && /^\s*[`~]+\s*$/.test(linha)) cerca = null; return; }
    if (m) { cerca = { ch: m[1][0], n: m[1].length }; return; }
    const acusar = alvo => {
      const chave = `${rel} → ${alvo}`;
      if (!ignorar.has(chave)) achados.push(`${rel}:${i + 1} → ${alvo}`);
    };
    // separa trechos entre crases do resto da linha
    const codigos = [];
    const semCodigo = linha.replace(/(`+)([^`]+?)\1/g, (_, __, c) => { codigos.push(c); return ' '; });
    // 1) links markdown [texto](alvo) e ![img](alvo)
    for (const l of semCodigo.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g)) {
      let alvo = l[1];
      if (ehUrl(alvo) || alvo.startsWith('#') || ehMarcador(alvo)) continue;
      alvo = alvo.replace(/[#?].*$/, '');
      if (!alvo) continue;
      try { alvo = decodeURIComponent(alvo); } catch { /* fica como está */ }
      if (!existe(dirDoMd, alvo)) acusar(alvo);
    }
    // 2) caminhos entre crases
    for (let c of codigos) {
      c = c.trim();
      if (/\s/.test(c) || !c.includes('/') || ehUrl(c) || c.includes('://') || ehMarcador(c)) continue;
      if (c.startsWith('/') || c.startsWith('~')) continue; // absoluto/pasta pessoal: fora do repositório
      c = c.replace(/(#L?\d+(-L?\d+)?|:\d+(-\d+)?)$/, ''); // server.js:120, x.js#L10
      if (!EXTENSOES.test(c)) continue;
      if (!existe(dirDoMd, c.replace(/^\.\//, ''))) acusar(c);
    }
  });
}

for (const a of achados) console.log(a);
console.log(achados.length ? `\n${achados.length} caminho(s) que não existem.` : 'Links e caminhos da documentação: tudo certo.');
process.exit(achados.length ? 1 : 0);
