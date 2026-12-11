#!/usr/bin/env node
'use strict';
// Passeio por TODAS as rotas do app (checkup de segurança, seção 2b).
// Uso:  node rotas.js <URL-de-TESTE> <raiz-do-código> [--baixo="sid=..."] [--logado="sid=..."] [--publicas=/a,/b] [--pausa=60]
//                      [--salvar=rotas.json] [--comparar=rotas-anterior.json]
//                      [--id=N] [--papel="tecnico:sid=..."]… [--matriz] [--matriz-csv=matriz.csv] [--esperada=matriz.json] [--gravar-esperada=matriz.json]
//                      [--campos-proibidos] [--campos=chave1,chave2] [--campos-ok=share_token]
//                      [--outra-empresa="sid=..." --ids=12,34 [--marcas=Nome da A,CNPJ] [--so-leitura]]
//  1. lê o código e monta a lista de rotas (app.get/post/put/delete/patch, router.*, api.*);
//  2. chama cada uma SEM login  → tudo que não for 401/403 e não estiver na lista de públicas é FALHA;
//  3. com --baixo (usuário de poucas permissões): mostra rotas que ele alcança (2xx) para você conferir se devia;
//  4. com --logado (admin): acusa rota que dá erro 5xx (quebra / vaza erro).
//  5. 404 sem login numa rota com :id NÃO prova proteção (o id 1 pode não existir): avisa para repetir com um id que existe;
//  6. --salvar grava rota → status (sem login / baixo / papéis / logado) em JSON; --comparar mostra só o que mudou desde aquele arquivo.
//  7. MATRIZ papel × rota: --papel="nome:sid=..." (pode repetir: técnico, só consulta, financeiro…) vira mais uma coluna.
//     --matriz imprime a tabela rota × papel → status; --matriz-csv grava a mesma tabela em CSV.
//     --gravar-esperada=matriz.json grava a matriz de HOJE como "esperada" (revise à mão e versione no Git);
//     --esperada=matriz.json compara: FALHA quando uma célula esperada "negado" (401/403/404/405) passou a responder 2xx.
//  8. --campos-proibidos: nas respostas 2xx de --baixo, dos --papel e da --outra-empresa procura chaves de JSON proibidas
//     (senha/password/hash/token/secret/totp/custo/cost/lucro/profit/margem/margin + as de --campos). Diz também se o
//     --logado recebe a mesma chave (o que o admin vê e o usuário comum não devia ver). --campos-ok=a,b: chaves que o dono
//     confirmou que podem sair (ex.: o token público do link de assinatura) não são acusadas.
//  9. --outra-empresa="sid=..." (usuário da empresa B) com --ids=… (ids REAIS de registros da empresa A) e --logado (usuário de A):
//     em TODA rota com :id troca o :id por cada id (e pelos vizinhos n-1/n+1) e chama como A (controle) e como B.
//     FALHA só se a resposta de B trouxer dado de A (as --marcas, ou textos tirados da resposta de A que não aparecem
//     numa resposta "id inexistente"). Controle negativo: se nem A recebe o dado, o id está errado e a rota sai em "SEM CONTROLE".
//     Ordem: leituras (GET), depois POST/PUT/PATCH, DELETE por último (2xx de B num verbo de alterar = SUSPEITA para conferir).
//     --so-leitura pula os verbos de alterar. Use --marcas (nome/CNPJ do registro de A) para o resultado mais confiável.
// SÓ rode contra uma cópia de teste (banco descartável): POST/PUT/DELETE são enviados de verdade.
// Sai com código 1 quando os modos 7 (--esperada), 8 ou 9 acham FALHA (dá para usar em teste automático); os modos antigos só imprimem.
const fs = require('fs'), path = require('path');
const [base, root = '.'] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const opt = n => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : ''; };
const optAll = n => process.argv.filter(x => x.startsWith('--' + n + '=')).map(a => a.slice(n.length + 3));
const flag = n => process.argv.includes('--' + n) || !!opt(n);
if (!base || !/^https?:\/\/(localhost|127\.|\[::1\])/.test(base)) { console.error('Informe uma URL local de TESTE (localhost). Não rode contra produção.'); process.exit(2); }
const publicas = new Set(opt('publicas').split(',').filter(Boolean)), pausa = Number(opt('pausa') || 60);
const files = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
  if (['node_modules', '.git', 'dist', 'public', 'zima', 'docs'].includes(f.name)) continue;
  const p = path.join(d, f.name); f.isDirectory() ? walk(p) : /\.js$/.test(f.name) && !/\.test\.js$/.test(f.name) && files.push(p); } })(root);
const rx = /\b(?:app|router|r|api|docs|a)\.(get|post|put|delete|patch)\(\s*(['"`])(\/[^'"`]*)\2/g, rotas = new Map();
for (const f of files) { const t = fs.readFileSync(f, 'utf8'); let m; while ((m = rx.exec(t))) {
  if (m[3].includes('${')) continue; rotas.set(m[1].toUpperCase() + ' ' + m[3], path.basename(f)); } }
const ehId = n => /id$|^n$|num/i.test(n);
// o 1º parâmetro de id recebe o id pedido (modo 9) ou o --id=N (um id que EXISTE: aí 404 deixa de enganar e o modo 8 enxerga o corpo);
// os outros continuam 1 / x1, como antes
const url = (p, id) => { let usado = false; if (id == null) id = opt('id') || null; return p.replace(/:(\w+)(\([^)]*\))?\??/g, (_, n) => (ehId(n) ? (id != null && !usado ? (usado = true, String(id)) : '1') : 'x1')); };
// devolve o status (como antes) e guarda o corpo (até 200 KB) em call.ultimo, para os modos que olham o conteúdo
const call = async (m, p, cookie, id) => { try { const r = await fetch(base + url(p, id), { method: m, redirect: 'manual', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: /POST|PUT|PATCH/.test(m) ? '{}' : undefined });
  call.ultimo = (await r.text()).slice(0, 200000); return r.status; } catch { call.ultimo = ''; return 0; } };
const espera = ms => new Promise(r => setTimeout(r, ms));
const chamar = async (m, p, c, id) => { let s = await call(m, p, c, id); if (s === 429) { await espera(1500); s = await call(m, p, c, id); } return { s, t: call.ultimo }; };
const ok2 = x => x >= 200 && x < 300, negado = x => [401, 403, 404, 405].includes(x);
// chaves de JSON que um usuário comum não devia receber (snake_case, kebab-case e camelCase)
const PROIBIDAS = new RegExp('(^|_|-)(' + ['senha', 'password', 'passwd', 'pass_hash', 'hash', 'token', 'secret', 'totp', 'custo', 'cost', 'lucro', 'profit', 'margem', 'margin', ...opt('campos').split(',').filter(Boolean)].join('|') + ')s?($|_|-)', 'i');
const camposOk = new Set(opt('campos-ok').split(',').filter(Boolean));
const chavesProibidas = t => { let j; try { j = JSON.parse(t); } catch { return []; } const out = new Set(), vis = (o, pre, d) => {
  if (!o || typeof o !== 'object' || d > 8) return; for (const [k, v] of Object.entries(o)) { const kp = Array.isArray(o) ? pre : (pre ? pre + '.' : '') + k;
    if (!Array.isArray(o) && PROIBIDAS.test(k.replace(/([a-z])([A-Z])/g, '$1_$2')) && !camposOk.has(k) && v != null && v !== '' && typeof v !== 'boolean') out.add(kp); vis(v, kp, d + 1); } }; vis(j, '', 0); return [...out]; };
// textos que identificam o dado de A numa resposta (para saber se B recebeu dado de A)
const marcasDe = t => { let j; try { j = JSON.parse(t); } catch { return []; } const out = new Set(), vis = (o, d) => {
  if (o == null || d > 6 || out.size > 40) return; if (typeof o === 'string') { if (o.length >= 8 && o.length <= 200 && !/^\d{4}-\d\d-\d\d|^https?:/i.test(o) && /[a-zà-ú]{3}/i.test(o)) out.add(o); return; }
  if (typeof o === 'object') for (const v of Object.values(o)) vis(v, d + 1); }; vis(j, 0); return [...out]; };
const papeis = optAll('papel').map(x => { const i = x.indexOf(':'); return { nome: x.slice(0, i), c: x.slice(i + 1) }; }).filter(p => p.nome && p.c);
let falhou = false;
(async () => {
  const sem = [], baixo = [], erro = [], av404 = [], res = {}, campos = []; let n = 0;
  for (const [k, f] of rotas) {
    const [m, p] = k.split(' '); n++;
    const { s } = await chamar(m, p);
    const r = res[k] = { sem: s }; let corpoLogado = '';
    if (s === 404 && /:\w/.test(p)) av404.push(`${m} ${p}  (${f})`);
    if (!(s === 401 || s === 403 || s === 404 || s === 405) && !publicas.has(p)) sem.push(`${s} ${m} ${p}  (${f})`);
    const olhar = [];
    if (opt('baixo')) { const b = await chamar(m, p, opt('baixo')); r.baixo = b.s; if (ok2(b.s)) baixo.push(`${b.s} ${m} ${p}  (${f})`); olhar.push(['baixo', b]); }
    for (const pa of papeis) { const b = await chamar(m, p, pa.c); r[pa.nome] = b.s; olhar.push([pa.nome, b]); }
    if (opt('logado')) { const l = await chamar(m, p, opt('logado')); r.logado = l.s; corpoLogado = l.t; if (l.s >= 500) erro.push(`${l.s} ${m} ${p}  (${f})`); }
    if (flag('campos-proibidos')) for (const [quem, b] of olhar) if (ok2(b.s)) for (const ch of chavesProibidas(b.t)) {
      const admin = ok2(r.logado) && chavesProibidas(corpoLogado).includes(ch);
      campos.push(`${quem.padEnd(10)} ${m} ${p}  → chave "${ch}"${admin ? '  (o logado também recebe)' : ''}  (${f})`); }
    await espera(pausa);
  }
  console.log(`Rotas encontradas: ${n}`);
  console.log(`\n== SEM LOGIN respondeu algo diferente de 401/403 (cada uma precisa ser pública DE PROPÓSITO): ${sem.length}`); sem.forEach(x => console.log('  ' + x));
  if (opt('baixo')) { console.log(`\n== Usuário de poucas permissões alcançou (2xx) — conferir se devia: ${baixo.length}`); baixo.forEach(x => console.log('  ' + x)); }
  if (opt('logado')) { console.log(`\n== Logado deu erro 5xx com corpo vazio: ${erro.length}`); erro.forEach(x => console.log('  ' + x)); }
  if (av404.length) { console.log(`\n== 404 sem login em rota com :id — 404 não prova proteção: repita com um id que existe: ${av404.length}`); av404.forEach(x => console.log('  ' + x)); }
  if (flag('campos-proibidos')) {
    console.log(`\n== Campos proibidos (senha/hash/token/segredo/custo/lucro/margem) entregues a quem não é o logado: ${campos.length}`); campos.forEach(x => console.log('  ' + x));
    if (campos.length) { falhou = true; console.log('  FALHA: tire a chave da resposta para esse papel, ou confirme com o dono que o papel PODE ver e acrescente a chave em --campos-ok.'); }
  }

  // ---------- 9. outra empresa: B pede, por id, os registros de A ----------
  if (opt('outra-empresa')) {
    const B = opt('outra-empresa'), A = opt('logado'), ids = opt('ids').split(',').map(Number).filter(x => x > 0);
    const marcasFixas = opt('marcas').split(',').map(x => x.trim()).filter(x => x.length >= 3);
    if (!ids.length) console.log('\n== Outra empresa: informe --ids=… (ids reais de registros da empresa A). Nada testado.');
    else if (!A && !marcasFixas.length) console.log('\n== Outra empresa: sem --logado (usuário de A) nem --marcas não há como saber o que é dado de A. Nada testado.');
    else {
      const comId = [...rotas.keys()].filter(k => /:(\w+)/.test(k.split(' ')[1]) && [...k.split(' ')[1].matchAll(/:(\w+)/g)].some(x => ehId(x[1])));
      const ordem = k => ({ GET: 0, POST: 1, PUT: 1, PATCH: 1, DELETE: 2 })[k.split(' ')[0]];
      const alvos = [...new Set(ids.flatMap(i => [i - 1, i, i + 1]).filter(i => i > 0))], FALSO = 987654321;
      const vazou = [], suspeita = [], semControle = [], marcasRota = {}; let fechadas = 0;
      for (const k of comId.sort((a, b) => ordem(a) - ordem(b))) {
        const [m, p] = k.split(' ');
        if (m !== 'GET' && flag('so-leitura')) continue;
        // textos genéricos da rota (aparecem até com id inexistente) não contam como dado de A
        if (m === 'GET' && !marcasFixas.length && !marcasRota[p]) { const g = (await chamar('GET', p, A, FALSO)).t + (await chamar('GET', p, B, FALSO)).t; marcasRota[p] = { g, porId: {} }; }
        for (const id of alvos) {
          let marcas = marcasFixas;
          if (!marcasFixas.length) {
            if (m === 'GET') { // controle: A lê o próprio registro (só em leitura: nunca alterar o dado de A de propósito)
              const a = await chamar(m, p, A, id), mr = marcasRota[p];
              marcas = ok2(a.s) ? marcasDe(a.t).filter(x => !mr.g.includes(x)) : []; mr.porId[id] = marcas;
              if (!marcas.length) { if (ids.includes(id)) semControle.push(`${a.s} ${m} ${url(p, id)}  (${rotas.get(k)})`); continue; }
            } else marcas = Object.values(marcasRota).flatMap(x => x.porId[id] || []); // verbos de alterar: o que A leu desse id em qualquer rota
          }
          const b = await chamar(m, p, B, id); res[k] = res[k] || {}; (res[k].outra = res[k].outra || {})[id] = b.s;
          const achou = ok2(b.s) && marcas.find(x => b.t.includes(x));
          if (achou) vazou.push(`${b.s} ${m} ${url(p, id)}  → trouxe "${achou.slice(0, 40)}"  (${rotas.get(k)})`);
          else if (m !== 'GET' && ok2(b.s)) suspeita.push(`${b.s} ${m} ${url(p, id)}  (${rotas.get(k)})`);
          else fechadas++;
          await espera(pausa);
        }
      }
      console.log(`\n== Outra empresa (B pedindo os ids ${alvos.join(',')} de A) — FALHA: resposta de B trouxe dado de A: ${vazou.length}`); vazou.forEach(x => console.log('  ' + x));
      console.log(`\n== Outra empresa — SUSPEITA: B recebeu 2xx num verbo de alterar (conferir se mexeu no registro de A): ${suspeita.length}`); suspeita.forEach(x => console.log('  ' + x));
      if (semControle.length) { console.log(`\n== Outra empresa — SEM CONTROLE: nem A recebeu um dado próprio (id errado, rota sem corpo JSON ou só texto genérico; o teste de B ali não prova nada): ${semControle.length}`); semControle.forEach(x => console.log('  ' + x)); }
      console.log(`\n== Outra empresa — chamadas de B sem dado de A na resposta: ${fechadas}`);
      if (vazou.length) falhou = true;
    }
  }

  // ---------- 7. matriz papel × rota ----------
  const cols = ['sem', ...(opt('baixo') ? ['baixo'] : []), ...papeis.map(p => p.nome), ...(opt('logado') ? ['logado'] : [])];
  const linhas = Object.entries(res).filter(([, r]) => r.sem != null);
  if (flag('matriz')) {
    const larg = Math.min(70, Math.max(4, ...linhas.map(([k]) => k.length)));
    console.log(`\n== Matriz rota × papel → status (${linhas.length} rotas)`); console.log('  ' + 'rota'.padEnd(larg) + cols.map(c => ' ' + c.slice(0, 9).padStart(9)).join(''));
    for (const [k, r] of linhas) console.log('  ' + k.slice(0, larg).padEnd(larg) + cols.map(c => ' ' + String(r[c] ?? '-').padStart(9)).join(''));
  }
  if (opt('matriz-csv')) { fs.writeFileSync(opt('matriz-csv'), ['metodo;rota;' + cols.join(';'), ...linhas.map(([k, r]) => k.replace(' ', ';') + ';' + cols.map(c => r[c] ?? '').join(';'))].join('\n') + '\n'); console.log(`\nMatriz gravada em ${opt('matriz-csv')}.`); }
  if (opt('gravar-esperada')) {
    const esp = {}; for (const [k, r] of linhas) { esp[k] = {}; for (const c of cols) if (r[c] != null) esp[k][c] = ok2(r[c]) ? '2xx' : negado(r[c]) ? 'negado' : String(r[c]); }
    fs.writeFileSync(opt('gravar-esperada'), JSON.stringify({ data: new Date().toISOString(), legenda: '2xx = pode; negado = 401/403/404/405. Revise à mão antes de versionar: o que estiver "2xx" e não devia, conserte o app.', rotas: esp }, null, 1));
    console.log(`\nMatriz esperada gravada em ${opt('gravar-esperada')} (revise e versione; nos próximos checkups use --esperada=${opt('gravar-esperada')}).`);
  }
  if (opt('esperada')) {
    let esp; try { esp = JSON.parse(fs.readFileSync(opt('esperada'), 'utf8')).rotas || {}; } catch (e) { console.error(`\nNão consegui ler ${opt('esperada')}: ${e.message}`); esp = null; falhou = true; }
    if (esp) {
      const abriu = [], novas = [];
      for (const [k, r] of linhas) {
        const e = esp[k]; if (!e) { novas.push(k); continue; }
        for (const c of cols) if (e[c] === 'negado' && r[c] != null && ok2(r[c])) abriu.push(`${c.padEnd(10)} ${k}  esperado negado, veio ${r[c]}  (${rotas.get(k)})`);
      }
      console.log(`\n== Matriz esperada (${opt('esperada')}) — FALHA: célula proibida passou a responder 2xx: ${abriu.length}`); abriu.forEach(x => console.log('  ' + x));
      if (novas.length) { console.log(`\n== Rotas novas sem linha na matriz esperada (acrescente o que cada papel PODE): ${novas.length}`); novas.forEach(x => console.log('  ' + x)); }
      if (abriu.length) falhou = true;
    }
  }

  if (opt('comparar')) {
    let old; try { old = JSON.parse(fs.readFileSync(opt('comparar'), 'utf8')).rotas || {}; } catch (e) { console.error(`\nNão consegui ler ${opt('comparar')}: ${e.message}`); old = null; }
    if (old) {
      const mud = [];
      for (const [k, r] of linhas) {
        const o = old[k];
        if (!o) { mud.push(`ROTA NOVA         ${k}  sem login=${r.sem}${r.baixo != null ? ' baixo=' + r.baixo : ''}  (${rotas.get(k)})`); continue; }
        if ((o.sem === 401 || o.sem === 403) && ok2(r.sem)) mud.push(`ABRIU SEM LOGIN   ${k}  ${o.sem} → ${r.sem}  (${rotas.get(k)})`);
        if (r.baixo != null && o.baixo != null && r.baixo !== o.baixo) mud.push(`USUÁRIO BAIXO     ${k}  ${o.baixo} → ${r.baixo}  (${rotas.get(k)})`);
        for (const pa of papeis) if (r[pa.nome] != null && o[pa.nome] != null && r[pa.nome] !== o[pa.nome]) mud.push(`PAPEL ${pa.nome.padEnd(11)} ${k}  ${o[pa.nome]} → ${r[pa.nome]}  (${rotas.get(k)})`);
      }
      for (const k of Object.keys(old)) if (!res[k]) mud.push(`ROTA SUMIU        ${k}`);
      console.log(`\n== Mudanças desde ${opt('comparar')}: ${mud.length}`); mud.forEach(x => console.log('  ' + x));
    }
  }
  if (opt('salvar')) {
    fs.writeFileSync(opt('salvar'), JSON.stringify({ data: new Date().toISOString(), base, rotas: res }, null, 1));
    console.log(`\nResultado salvo em ${opt('salvar')} (use --comparar=${opt('salvar')} no próximo checkup).`);
  }
  if (falhou) { console.log('\nRESULTADO: FALHA (veja os blocos marcados com FALHA acima).'); process.exitCode = 1; }
})();
