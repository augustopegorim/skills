'use strict';
// Modelo de teste de MATRIZ DE AUTORIZAÇÃO (papel × rota → status). Exemplo completo: zima/testes/212-matriz-autorizacao.js.
// Copie para zima/testes/NNN-matriz-<assunto>.js quando criar um módulo/rota nova: cada célula proibida espera 401/403/404
// (e o dado NÃO muda), cada célula permitida espera 2xx, e as respostas dos papéis sem privilégio não trazem segredo nem custo.
const { req, ok, ca, B, D, run, cookie } = require('./lib');
const { PRESETS } = require('/app/perms.js');
// fetch com corpo em texto (para procurar valores) e cabeçalho X-Empresa opcional (seletor 🏢: id, 'all' ou nada)
const reqE = async (c, m, p, b, emp) => { const r = await fetch(B + p, { method: m, redirect: 'manual', headers: { ...(c ? { cookie: c } : {}), 'content-type': 'application/json', ...(emp ? { 'X-Empresa': String(emp) } : {}) }, body: b ? JSON.stringify(b) : undefined });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { s: r.status, j, t }; };
const ok2 = s => s >= 200 && s < 300, negado = s => [401, 403, 404].includes(s);
const CUSTO = /(^|_)(cost|unit_cost|custo|profit|lucro|margin|margem)($|_|s$)/i, SEGREDO = /(^|_)(password|cred_pass|win_pass|totp_secret|secret|hash|api_key)($|_)/i;
const chaves = (o, re, pre = '', out = new Set(), d = 0) => { if (!o || typeof o !== 'object' || d > 8) return out;
  for (const [k, v] of Object.entries(o)) { const kp = Array.isArray(o) ? pre : (pre ? pre + '.' : '') + k; if (!Array.isArray(o) && re.test(k) && v != null && v !== '' && typeof v !== 'boolean') out.add(kp); chaves(v, re, kp, out, d + 1); } return out; };
run(async () => {
  const tag = String(Date.now() % 1e6), criados = [];
  // papéis: use os modelos prontos de perms.js (o que o Augusto escolhe na tela) + um sob medida para o caso
  const usuario = (nome, perms) => { D.prepare('DELETE FROM users WHERE username = ?').run(nome);
    const id = D.prepare('INSERT INTO users (username,name,password,is_admin,active,perms,totp_enabled) VALUES (?,?,?,0,1,?,1)').run(nome, nome, 'x', JSON.stringify(perms)).lastInsertRowid; criados.push(id); return cookie(id); };
  const P = { anon: null, adm: ca, tec: usuario('mm-tec-' + tag, PRESETS.tecnico.perms), cons: usuario('mm-cons-' + tag, PRESETS.consulta.perms) };

  // dado de teste (com um valor de custo "canário" fácil de achar no texto)
  const cli = (await req(ca, 'POST', '/api/clients', { name: 'Cliente Modelo Matriz ' + tag })).j;

  // [método, caminho, corpo, { papel: 'ok' | 'nao' }] — papel ausente = não chamado (ex.: apagar com quem PODE apagaria o dado)
  const MATRIZ = [
    ['GET', '/api/clients/' + cli.id, null, { adm: 'ok', tec: 'ok', cons: 'ok' }],
    ['DELETE', '/api/clients/' + cli.id, null, { cons: 'nao' }],
    ['GET', '/api/finance/invoices', null, { adm: 'ok', tec: 'nao', cons: 'nao' }],
  ];
  const erradas = [], corpos = [];
  for (const [m, p, b, esp] of MATRIZ) {
    const a = await reqE(null, m, p, b); if (![401, 403].includes(a.s)) erradas.push(`sem login ${m} ${p} → ${a.s}`);
    // proibidos primeiro: se um passar, o dado ainda está lá para conferir
    for (const papel of Object.keys(esp).sort((x, y) => (esp[x] === 'nao' ? 0 : 1) - (esp[y] === 'nao' ? 0 : 1))) {
      const r = await reqE(P[papel], m, p, b);
      if (esp[papel] === 'nao' && !negado(r.s)) erradas.push(`${papel} ${m} ${p} → ${r.s} (esperado 401/403/404)`);
      if (esp[papel] === 'ok' && !ok2(r.s)) erradas.push(`${papel} ${m} ${p} → ${r.s} (esperado 2xx)`);
      if (m === 'GET' && ok2(r.s) && papel !== 'adm') corpos.push({ papel, rota: p, j: r.j, t: r.t });
    }
  }
  if (erradas.length) console.log('     fora do esperado:\n       ' + erradas.join('\n       '));
  ok(erradas.length === 0, `matriz: cada papel recebe o esperado nas ${MATRIZ.length} rotas`);
  ok(D.prepare('SELECT 1 FROM clients WHERE id = ?').get(cli.id), 'a tentativa proibida de apagar não apagou');
  const vaz = corpos.flatMap(c => [...chaves(c.j, SEGREDO), ...chaves(c.j, CUSTO)].map(k => `${c.papel} ${c.rota} → ${k}`));
  ok(vaz.length === 0, 'papéis sem privilégio não recebem segredo nem custo/lucro' + (vaz.length ? ': ' + vaz.join('; ') : ''));
  // controle positivo: o administrador (ou quem tem Estoque) RECEBE o campo — senão o teste acima não provaria nada
  // vizinhos: o mesmo pedido proibido com id-1 / id+1 / 999999999 também dá 403 (não revela se existe)

  for (const id of criados) { D.prepare('DELETE FROM sessions WHERE user_id = ?').run(id); D.prepare('DELETE FROM users WHERE id = ?').run(id); }
});
