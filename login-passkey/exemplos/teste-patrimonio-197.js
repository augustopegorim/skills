'use strict';
// Entrar com digital ou rosto (passkey/WebAuthn — passkeys.js): cadastro só com reconfirmação; entrar cria sessão sem senha;
// desafio de uso único; origem errada, sem verificação do usuário (UV) e contador voltando são recusados; usuário desativado,
// passkey removida e passkey apagada pelo administrador não entram; remover/trocar senha derruba sessões e passkeys; limite por IP,
// 20 desafios pendentes por IP, 10 passkeys por usuário; origens exatas (subdomínio não); empresa independente isolada (sem revelar códigos);
// tela 390 px com o autenticador virtual do Chromium (CDP WebAuthn), sem rolagem lateral.
const crypto = require('crypto');
const { req, ok, run, wait, ca, ct, D, B } = require('./lib');
const puppeteer = require('/app/node_modules/puppeteer-core');

// ---------- autenticador de software (ES256), para montar respostas com origem/flags/contador à vontade ----------
const head = (mj, n) => (n < 24 ? Buffer.from([mj << 5 | n]) : n < 256 ? Buffer.from([mj << 5 | 24, n]) : Buffer.from([mj << 5 | 25, n >> 8, n & 255]));
const cbor = v => typeof v === 'number' ? (v >= 0 ? head(0, v) : head(1, -1 - v))
  : Buffer.isBuffer(v) ? Buffer.concat([head(2, v.length), v])
  : typeof v === 'string' ? Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)])
  : Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
const b64u = b => Buffer.from(b).toString('base64url');
const ORIGIN = 'http://localhost:3999', RP = 'localhost';
function softKey() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = publicKey.export({ format: 'jwk' });
  return { privateKey, id: crypto.randomBytes(32), counter: 0, cose: cbor(new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x, 'base64url')], [-3, Buffer.from(jwk.y, 'base64url')]])) };
}
const rpHash = (rp = RP) => crypto.createHash('sha256').update(rp).digest();
function attest(k, opts, { origin = ORIGIN } = {}) {
  const cd = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: opts.challenge, origin, crossOrigin: false }));
  const idLen = Buffer.alloc(2); idLen.writeUInt16BE(k.id.length);
  const authData = Buffer.concat([rpHash(opts.rp.id), Buffer.from([0x45]), Buffer.alloc(4), Buffer.alloc(16), idLen, k.id, k.cose]);
  const ao = cbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]));
  return { id: b64u(k.id), rawId: b64u(k.id), type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: b64u(cd), attestationObject: b64u(ao), transports: ['internal'] } };
}
function assertion(k, challenge, { origin = ORIGIN, flags = 0x05, counter, userHandle, rp = RP } = {}) {
  k.counter = counter ?? k.counter + 1;
  const cnt = Buffer.alloc(4); cnt.writeUInt32BE(k.counter);
  const authData = Buffer.concat([rpHash(rp), Buffer.from([flags]), cnt]);
  const cd = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge, origin, crossOrigin: false }));
  const sig = crypto.sign('sha256', Buffer.concat([authData, crypto.createHash('sha256').update(cd).digest()]), k.privateKey);
  return { id: b64u(k.id), rawId: b64u(k.id), type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: b64u(cd), authenticatorData: b64u(authData), signature: b64u(sig), userHandle } };
}
const post = async (p, body, { ip, cookie } = {}) => {
  const r = await fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(ip ? { 'x-forwarded-for': ip } : {}), ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body || {}) });
  let j = {}; try { j = await r.json(); } catch {}
  return { s: r.status, j, h: r.headers };
};
const cookiesOf = r => (r.h.getSetCookie ? r.h.getSetCookie() : [r.h.get('set-cookie') || '']).map(c => c.split(';')[0]).filter(c => /=./.test(c)).join('; ');
let ipSeq = 0; const ipN = () => { ipSeq++; return `198.18.${ipSeq >> 8}.${ipSeq & 255}`; }; // um IP inventado diferente por pedido (a tranca de um não atrapalha o outro)
// entra com a passkey (desafio novo a cada vez); devolve a resposta do /verify
async function pkLogin(k, { ip = ipN(), company, mobile, mod = {} } = {}) {
  const pre = mobile ? '/api/mobile/login/passkey' : '/api/login/passkey';
  const o = await post(pre + '/options', company ? { company } : {}, { ip });
  if (o.s !== 200) return o;
  return post(pre + '/verify', { ...(company ? { company } : {}), device: 'Teste', response: assertion(k, o.j.challenge, mod) }, { ip });
}
// usuário de teste com senha (e 2FA opcional; recuperação = códigos de uso único)
async function mkUser(tag, { totp = true, admin = true } = {}) {
  const user = 'pk' + tag + Math.random().toString(36).slice(2, 6), pw = 'Senha-Forte-' + Date.now() + '!x';
  await req(ca, 'POST', '/api/users', { username: user, name: 'Teste passkey ' + tag, password: pw, is_admin: admin });
  const id = D.prepare('SELECT id FROM users WHERE username = ?').get(user).id;
  const lg = await post('/api/login', { user, password: pw }, { ip: ipN() });
  const cookie = cookiesOf(lg);
  let recovery = [];
  if (totp) {
    const su = (await req(cookie, 'POST', '/api/me/totp/setup', { password: pw })).j;
    const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', dec = s => { let bits = 0, v = 0; const o = []; for (const c of s) { v = (v << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { o.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(o); };
    const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const h = crypto.createHmac('sha1', dec(su.secret)).update(m).digest(), off = h[h.length - 1] & 15;
    recovery = (await req(cookie, 'POST', '/api/me/totp/enable', { code: String((h.readUInt32BE(off) & 0x7fffffff) % 1e6).padStart(6, '0') })).j.recovery_codes || [];
  }
  return { user, pw, id, cookie, recovery };
}
async function register(u, k, code) {
  const o = await req(u.cookie, 'POST', '/api/me/passkeys/register/options', { password: u.pw, code });
  if (o.s !== 200) return o;
  return req(u.cookie, 'POST', '/api/me/passkeys/register/verify', { name: 'Autenticador de teste', response: attest(k, o.j) });
}

run(async () => {
  const u = await mkUser('a');
  ok(u.cookie && u.recovery.length === 8, 'usuário de teste com senha e 2FA');
  // ---------- cadastro exige reconfirmação ----------
  ok((await req(u.cookie, 'POST', '/api/me/passkeys/register/options', {})).s === 401, 'cadastrar sem a senha: recusado');
  ok((await req(u.cookie, 'POST', '/api/me/passkeys/register/options', { password: 'errada-123456' })).s === 401, 'cadastrar com senha errada: recusado');
  const noCode = await req(u.cookie, 'POST', '/api/me/passkeys/register/options', { password: u.pw });
  ok(noCode.s === 401 && noCode.j.need_totp, 'com 2FA ligado, a senha sozinha não basta (pede o código)');
  ok((await req(null, 'POST', '/api/me/passkeys/register/options', { password: u.pw })).s === 401, 'sem sessão: recusado');
  const k = softKey();
  const reg = await register(u, k, u.recovery[0]);
  ok(reg.s === 200, 'senha + código: aparelho cadastrado ' + JSON.stringify(reg.j));
  const opt2 = await req(u.cookie, 'POST', '/api/me/passkeys/register/options', { password: u.pw, code: u.recovery[1] });
  ok(opt2.s === 200 && opt2.j.authenticatorSelection.userVerification === 'required' && opt2.j.authenticatorSelection.residentKey === 'required' && opt2.j.excludeCredentials.some(c => c.id === b64u(k.id)), 'opções de cadastro: UV obrigatório, credencial descobrível e o aparelho já cadastrado na lista de exclusão');
  const wrongUserReg = await req(ct, 'POST', '/api/me/passkeys/register/verify', { name: 'x', response: attest(softKey(), opt2.j) });
  ok(wrongUserReg.s === 400, 'desafio de cadastro de um usuário não serve para outro');
  const lst = (await req(u.cookie, 'GET', '/api/me/passkeys')).j;
  ok(lst.passkeys.length === 1 && lst.passkeys[0].name === 'Autenticador de teste' && !('public_key' in lst.passkeys[0]), 'lista mostra o aparelho (sem a chave)');
  const row = D.prepare('SELECT * FROM webauthn_credentials WHERE user_id = ?').get(u.id);
  ok(row && row.rp_id === 'localhost' && row.public_key.length > 50 && row.user_handle, 'banco guarda só a chave pública, domínio e identificador do usuário');

  // ---------- entrar ----------
  const opts = await post('/api/login/passkey/options', {}, { ip: ipN() });
  ok(opts.s === 200 && opts.j.userVerification === 'required' && opts.j.rpId === 'localhost' && !(opts.j.allowCredentials || []).length, 'desafio de login: UV obrigatório, sem revelar contas (credencial descobrível)');
  const ip1 = ipN();
  const o1 = await post('/api/login/passkey/options', {}, { ip: ip1 });
  const a1 = assertion(k, o1.j.challenge);
  const v1 = await post('/api/login/passkey/verify', { response: a1 }, { ip: ip1 });
  const sid = cookiesOf(v1);
  ok(v1.s === 200 && v1.j.username === u.user && /sid=/.test(sid), 'entrou com a passkey, sem senha: sessão criada');
  const me = await req(sid, 'GET', '/api/me');
  ok(me.s === 200 && me.j.username === u.user && me.j.passkey_session === true && me.j.must_2fa === false, 'sessão vale (e vale como 2FA)');
  ok(!!D.prepare("SELECT 1 FROM login_log WHERE user_id = ? AND ok = 1 AND reason LIKE 'digital/rosto%'").get(u.id), 'login registrado no histórico');
  ok(D.prepare('SELECT sign_count FROM webauthn_credentials WHERE user_id = ?').get(u.id).sign_count === k.counter, 'contador guardado');
  const replay = await post('/api/login/passkey/verify', { response: a1 }, { ip: ipN() });
  ok(replay.s === 401, 'desafio reaproveitado (mesma resposta de novo): recusado');
  ok((await pkLogin(k, { mod: { origin: 'https://site-falso.example' } })).s === 401, 'origem errada: recusada');
  ok((await pkLogin(k, { mod: { origin: 'http://localhost.evil.example:3999' } })).s === 401, 'origem parecida (outro domínio): recusada');
  ok((await pkLogin(k, { mod: { rp: 'site-falso.example' } })).s === 401, 'domínio (RP ID) errado no autenticador: recusado');
  ok((await pkLogin(k, { mod: { flags: 0x01 } })).s === 401, 'sem verificação do usuário (sem digital/rosto/PIN): recusado');
  ok((await pkLogin(k, { mod: { counter: 1 } })).s === 401, 'contador voltando para trás (aparelho clonado): recusado');
  ok((await pkLogin(softKey())).s === 401, 'aparelho não cadastrado: recusado');
  const badSig = await (async () => { const ip = ipN(), o = await post('/api/login/passkey/options', {}, { ip }); const a = assertion(k, o.j.challenge); a.response.signature = b64u(crypto.randomBytes(70)); return post('/api/login/passkey/verify', { response: a }, { ip }); })();
  ok(badSig.s === 401, 'assinatura inválida: recusada');
  // app Android (Credential Manager): origem "android:apk-key-hash:" da chave do APK (as mesmas impressões do assetlinks.json)
  const al = await fetch(B + '/.well-known/assetlinks.json').then(r => r.json());
  ok(al[0].relation.includes('delegate_permission/common.get_login_creds') && al[0].relation.includes('delegate_permission/common.handle_all_urls'), 'assetlinks.json autoriza o app a usar as passkeys do site (get_login_creds)');
  const apkOrigin = h => 'android:apk-key-hash:' + Buffer.from(h.replace(/:/g, ''), 'hex').toString('base64url');
  ok((await pkLogin(k, { mobile: true, mod: { origin: apkOrigin(al[0].target.sha256_cert_fingerprints[0]) } })).s === 200, 'app com a chave do APK: aceito');
  ok((await pkLogin(k, { mobile: true, mod: { origin: apkOrigin(crypto.randomBytes(32).toString('hex')) } })).s === 401, 'app assinado com outra chave: recusado');
  const app = await pkLogin(k, { mobile: true });
  ok(app.s === 200 && /^pat_/.test(app.j.token || ''), 'app do celular: entra com a passkey e recebe o token');
  const meApp = await fetch(B + '/api/me', { headers: { authorization: 'Bearer ' + app.j.token } }).then(r => r.json());
  ok(meApp.username === u.user && meApp.passkey_session === true, 'token do app vale (sessão por digital/rosto)');

  // ---------- passkey cumpre o 2FA obrigatório (usuário sem código do aplicativo) ----------
  const u2 = await mkUser('b', { totp: false });
  ok((await req(u2.cookie, 'GET', '/api/clients')).s === 403, 'sem 2FA e entrando com senha: preso na tela de Segurança (2FA obrigatório)');
  const k2 = softKey();
  ok((await register(u2, k2)).s === 200, 'sem 2FA ligado: cadastra com a senha');
  const v2 = await pkLogin(k2), sid2 = cookiesOf(v2);
  ok(v2.s === 200 && (await req(sid2, 'GET', '/api/clients')).s === 200, 'entrando com a passkey, o sistema libera (passkey com UV = duas etapas)');
  ok((await req(sid2, 'GET', '/api/me')).j.must_2fa === false, 'tela não pede para ativar o 2FA');

  // ---------- usuário desativado, passkey removida, administrador remove ----------
  await req(ca, 'PUT', '/api/users/' + u2.id, { name: 'Teste passkey b', active: false });
  ok((await pkLogin(k2)).s === 401, 'usuário desativado não entra com a passkey');
  await req(ca, 'PUT', '/api/users/' + u2.id, { name: 'Teste passkey b', active: true });
  const back = await pkLogin(k2);
  ok(back.s === 200, 'reativado: volta a entrar');
  u2.cookie = cookiesOf(back); // desativar derrubou as sessões antigas
  const myId = (await req(u2.cookie, 'GET', '/api/me/passkeys')).j.passkeys[0].id;
  ok((await req(u.cookie, 'DELETE', '/api/me/passkeys/' + myId)).s === 404, 'ninguém remove a passkey de outra pessoa');
  ok((await req(u2.cookie, 'PUT', '/api/me/passkeys/' + myId, { name: 'Celular novo' })).s === 200 && D.prepare('SELECT name FROM webauthn_credentials WHERE id = ?').get(myId).name === 'Celular novo', 'renomear o aparelho');
  // remover pede reconfirmação e derruba as sessões abertas com ESSE aparelho (web e token do app); outra passkey continua
  const k2b = softKey(); ok((await register(u2, k2b)).s === 200, 'segundo aparelho cadastrado');
  const appK2 = await pkLogin(k2, { mobile: true }), webK2b = cookiesOf(await pkLogin(k2b));
  ok((await req(u2.cookie, 'DELETE', '/api/me/passkeys/' + myId, {})).s === 401, 'remover sem a senha: recusado (reconfirmação)');
  ok((await req(u2.cookie, 'DELETE', '/api/me/passkeys/' + myId, { password: 'errada-1234567' })).s === 401, 'remover com senha errada: recusado');
  ok((await req(u2.cookie, 'DELETE', '/api/me/passkeys/' + myId, { password: u2.pw })).s === 200, 'remover o próprio aparelho (com a senha)');
  ok((await pkLogin(k2)).s === 401, 'passkey removida não entra');
  ok((await req(u2.cookie, 'GET', '/api/me')).s === 401, 'a sessão aberta com o aparelho removido cai na hora');
  ok((await fetch(B + '/api/me', { headers: { authorization: 'Bearer ' + appK2.j.token } })).status === 401, 'o token do app (60 dias) aberto com ele também cai');
  ok((await req(webK2b, 'GET', '/api/me')).s === 200, 'a sessão de outro aparelho continua');
  u2.cookie = webK2b;
  // trocar a própria senha: por padrão as passkeys saem; quem entrou com digital/rosto não cai na tela "ative o 2FA"
  const pw2 = 'Outra-Senha-Forte-' + Date.now() + '!y';
  const chg = await post('/api/me/password', { current: u2.pw, password: pw2, drop_passkeys: false }, { cookie: u2.cookie });
  u2.pw = pw2; u2.cookie = cookiesOf(chg);
  ok(chg.s === 200 && chg.j.passkeys_removed === 0 && (await pkLogin(k2b)).s === 200, 'trocar a senha desmarcando "remover": a passkey continua');
  ok((await req(u2.cookie, 'GET', '/api/clients')).s === 200 && (await req(u2.cookie, 'GET', '/api/me')).j.must_2fa === false, 'a sessão nova (trocou a senha) continua valendo como duas etapas');
  const pw3 = 'Mais-Uma-Senha-Forte-' + Date.now() + '!z';
  const chg2 = await post('/api/me/password', { current: u2.pw, password: pw3 }, { cookie: u2.cookie });
  u2.pw = pw3; u2.cookie = cookiesOf(chg2);
  ok(chg2.s === 200 && chg2.j.passkeys_removed === 1 && (await pkLogin(k2b)).s === 401, 'trocar a senha (padrão): as passkeys saem');
  ok((await req(u2.cookie, 'GET', '/api/me')).j.must_2fa === false, 'e quem trocou continua dentro, sem cair na tela do 2FA');
  const k2c = softKey(); await register(u2, k2c);
  await req(ca, 'PUT', '/api/users/' + u2.id, { name: 'Teste passkey b', password: 'Senha-Do-Admin-' + Date.now() + '!w' });
  ok(!D.prepare('SELECT 1 FROM webauthn_credentials WHERE user_id = ?').get(u2.id) && (await pkLogin(k2c)).s === 401, 'administrador redefine a senha: as passkeys do usuário são apagadas');
  await req(ca, 'PUT', '/api/users/' + u2.id, { name: 'Teste passkey b', password: pw3 });
  u2.cookie = cookiesOf(await post('/api/login', { user: u2.user, password: pw3 }, { ip: ipN() }));
  const k3 = softKey(); await register(u2, k3);
  u2.cookie = cookiesOf(await pkLogin(k3)); // sessão aberta com a passkey (deve cair quando o administrador remover)
  ok((await req(ct, 'DELETE', `/api/users/${u2.id}/passkeys`)).s === 403, 'quem não é administrador não remove passkeys de outro usuário');
  const adm = await req(ca, 'DELETE', `/api/users/${u2.id}/passkeys`);
  ok(adm.s === 200 && adm.j.removed === 1 && (await pkLogin(k3)).s === 401, 'administrador remove as passkeys do usuário: não entra mais');
  ok((await req(u2.cookie, 'GET', '/api/me')).s === 401, 'e as sessões abertas com a passkey caem na hora');
  u2.cookie = cookiesOf(await post('/api/login', { user: u2.user, password: u2.pw }, { ip: ipN() })); // senha continua valendo (reserva)
  ok((await req(u2.cookie, 'GET', '/api/me')).s === 200, 'a senha continua como reserva');
  const k4 = softKey(); await register(u2, k4);
  await req(ca, 'POST', `/api/users/${u2.id}/reset-2fa`, {});
  ok(!D.prepare('SELECT 1 FROM webauthn_credentials WHERE user_id = ?').get(u2.id) && (await pkLogin(k4)).s === 401, '"zerar o 2FA" (perdeu o celular) também apaga as passkeys');

  // ---------- limite por IP (mesma tranca do login) ----------
  const ipL = ipN(); let last;
  for (let i = 0; i < 5; i++) last = await pkLogin(softKey(), { ip: ipL });
  const locked = await post('/api/login/passkey/options', {}, { ip: ipL });
  ok(locked.s === 429 && Number(locked.h.get('retry-after')) > 50, '5 tentativas erradas trancam o IP (429, ' + locked.h.get('retry-after') + ' s)');
  const lockedPw = await post('/api/login', { user: u.user, password: u.pw }, { ip: ipL });
  ok(lockedPw.s === 429, 'a tranca é a mesma do login por senha');
  ok((await pkLogin(k, { ip: ipN() })).s === 200, 'outro IP continua entrando');
  // desafio vencido/repetido não conta na tranca (quem demorou não é punido)
  const ipR = ipN(); const oR = await post('/api/login/passkey/options', {}, { ip: ipR }); const aR = assertion(k, oR.j.challenge);
  ok((await post('/api/login/passkey/verify', { response: aR }, { ip: ipR })).s === 200, 'entra');
  for (let i = 0; i < 6; i++) await post('/api/login/passkey/verify', { response: aR }, { ip: ipR });
  ok((await pkLogin(k, { ip: ipR })).s === 200, 'reenviar 6 vezes um desafio já usado não tranca o IP');
  // no máximo 20 desafios pendentes por IP
  const ipP = ipN(); let st = [];
  for (let i = 0; i < 21; i++) st.push((await post('/api/login/passkey/options', {}, { ip: ipP })).s);
  ok(st.slice(0, 20).every(x => x === 200) && st[20] === 429, 'o 21º desafio pendente do mesmo IP é recusado (429)');
  // no máximo 10 passkeys por usuário
  const u4 = await mkUser('d', { totp: false });
  for (let i = 0; i < 10; i++) await register(u4, softKey());
  const r11 = await req(u4.cookie, 'POST', '/api/me/passkeys/register/options', { password: u4.pw });
  ok(D.prepare('SELECT COUNT(*) n FROM webauthn_credentials WHERE user_id = ?').get(u4.id).n === 10 && r11.s === 400 && /Limite/.test(r11.j.error), 'máximo de 10 aparelhos por usuário');

  // ---------- origens exatas em produção (PUBLIC_URL definido): módulo carregado à parte, com app falso ----------
  ok((await pkLogin(k, { mod: { origin: 'http://evil.localhost:3999' } })).s === 401, 'origem de subdomínio (evil.localhost): recusada');
  {
    const noop = () => {};
    const fakeApp = { post: noop, get: noop, put: noop, delete: noop };
    const P = require('/app/passkeys.js')(fakeApp, { db: D, s: v => (v == null ? '' : String(v)).trim(), wrap: f => f, PUBLIC_URL: 'https://patrimoniocode.com', androidCerts: () => [] });
    const rp = h => P._rpFor({ headers: { host: h, 'x-forwarded-host': 'patrimoniocode.com' }, hostname: 'patrimoniocode.com' });
    ok(P._originOk('https://patrimoniocode.com', 'patrimoniocode.com'), 'produção: https://patrimoniocode.com aceito');
    ok(!['https://rustdesk.patrimoniocode.com', 'https://www.patrimoniocode.com', 'https://api.patrimoniocode.com', 'http://patrimoniocode.com', 'https://patrimoniocode.com.evil.com'].some(o => P._originOk(o, 'patrimoniocode.com')), 'produção: subdomínios, http e domínio parecido recusados');
    ok(rp('localhost:3000') === '' && !P._originOk('http://localhost:3000', 'localhost'), 'produção: localhost não vale');
    ok(rp('evil.example') === '' && rp('patrimoniocode.com') === 'patrimoniocode.com', 'domínio escolhido pelo Host (X-Forwarded-Host do cliente é ignorado)');
  }

  // ---------- empresa independente: banco próprio, mesmo domínio ----------
  const code = 'PK' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const tn = await req(ca, 'POST', '/api/tenants', { code, name: 'Empresa Passkey ' + code, modules: ['patrimonio'] });
  ok(tn.s === 200, 'empresa de teste criada');
  if (tn.s === 200) {
    const { user: tu, password: tp } = tn.j.admin;
    let tl; for (let i = 0; i < 40; i++) { tl = await post('/api/login', { company: code, user: tu, password: tp }, { ip: ipN() }); if (tl.s === 200) break; await wait(1000); }
    const tc = cookiesOf(tl);
    ok(tl.s === 200 && /pt=/.test(tc), 'entrou na empresa com senha');
    const kt = softKey();
    const to = await req(tc, 'POST', '/api/me/passkeys/register/options', { password: tp });
    const tr = to.s === 200 ? await req(tc, 'POST', '/api/me/passkeys/register/verify', { name: 'Empresa', response: attest(kt, to.j) }) : to;
    ok(tr.s === 200, 'cadastrou a passkey dentro da empresa');
    ok(!D.prepare('SELECT 1 FROM webauthn_credentials WHERE credential_id = ?').get(b64u(kt.id)), 'a passkey da empresa fica no banco da empresa (não no principal)');
    const tv = await pkLogin(kt, { company: code });
    ok(tv.s === 200 && /pt=/.test(cookiesOf(tv)), 'entrou na empresa com a passkey (código da empresa + digital/rosto)');
    const tme = await req(cookiesOf(tv), 'GET', '/api/me');
    ok(tme.s === 200 && tme.j.tenant && tme.j.tenant.code === code && tme.j.root === false, 'a sessão é da empresa');
    ok((await pkLogin(kt)).s === 401, 'a passkey da empresa não entra no escritório (sem código)');
    ok((await pkLogin(k, { company: code })).s === 401, 'a passkey do escritório não entra na empresa');
    const tapp = await pkLogin(kt, { company: code, mobile: true });
    ok(tapp.s === 200 && new RegExp('^pte_' + code + '_pat_').test(tapp.j.token || ''), 'app do celular entra na empresa com a passkey');
    const bad = await pkLogin(kt, { company: 'NAOEXISTE9' });
    ok(bad.s === 401 && /digital/.test(bad.j.error), 'empresa inexistente: mesma mensagem genérica');
    const oReal = await post('/api/login/passkey/options', { company: code }, { ip: ipN() }), oFake = await post('/api/login/passkey/options', { company: 'NAOEXISTE9' }, { ip: ipN() });
    ok(oReal.s === 200 && oFake.s === 200 && Object.keys(oReal.j).join() === Object.keys(oFake.j).join() && oFake.j.rpId === oReal.j.rpId && oFake.j.challenge !== oReal.j.challenge, 'código de empresa inexistente recebe um desafio igual ao de verdade (não revela quais empresas existem)');
    // "nova senha do admin" pelo suporte (portaria): a digital/rosto antiga sai junto
    const rs = await req(ca, 'POST', `/api/tenants/${code}/reset-admin`, { user: tu });
    ok(rs.s === 200 && (await pkLogin(kt, { company: code })).s === 401, 'nova senha do administrador da empresa: a passkey dele é apagada');
    await req(ca, 'PUT', '/api/tenants/' + code, { status: 'suspended' });
  }

  // ---------- telas (390 px) com o autenticador virtual do Chromium ----------
  const u3 = await mkUser('c');
  const br = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const pg = await br.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
    await pg.setViewport({ width: 390, height: 800 });
    const cdp = await pg.createCDPSession();
    await cdp.send('WebAuthn.enable');
    await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    await pg.setCookie({ name: 'sid', value: u3.cookie.replace(/^sid=/, ''), url: ORIGIN });
    await pg.goto(ORIGIN + '/#/security', { waitUntil: 'networkidle0' });
    for (let i = 0; i < 20 && !(await pg.$('#pkadd')); i++) await wait(500);
    ok(!!(await pg.$('#pkadd')), 'Minha conta → Segurança mostra "Cadastrar este aparelho"');
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= 391), 'tela de Segurança sem rolagem lateral em 390 px');
    await pg.click('#pkadd'); await wait(800);
    const auto = await pg.$eval('#dlg input[name=name]', e => e.value).catch(() => '');
    ok(/Chrome|Linux|Aparelho/.test(auto), 'apelido automático do aparelho: ' + auto);
    await pg.type('#dlg input[name=password]', u3.pw);
    await pg.type('#dlg input[name=code]', u3.recovery[0]);
    await pg.click('#fok');
    for (let i = 0; i < 20 && !(await pg.$('[data-pkdel]')); i++) await wait(500);
    ok(!!(await pg.$('[data-pkdel]')), 'cadastrou pelo navegador (autenticador virtual com UV)');
    // sai e entra de novo só com a digital/rosto
    await pg.evaluate(() => fetch('/api/logout', { method: 'POST' }));
    await pg.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
    for (let i = 0; i < 20 && !(await pg.$('#pkbtn')); i++) await wait(500);
    ok(!!(await pg.$('#pkbtn')), 'tela de login mostra "Entrar com digital ou rosto"');
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= 391), 'tela de login sem rolagem lateral em 390 px');
    await pg.click('#pkbtn');
    let meB = null; for (let i = 0; i < 20; i++) { await wait(500); meB = await pg.evaluate(() => fetch('/api/me').then(r => (r.ok ? r.json() : null))); if (meB) break; }
    ok(meB && meB.username === u3.user && meB.passkey_session, 'entrou pelo botão, sem digitar usuário nem senha');
    ok(await pg.evaluate(() => !document.getElementById('dlg').open), 'a janela de login fechou');
    ok(errs.length === 0, 'sem erros de script' + (errs.length ? ': ' + errs[0] : ''));
  } finally { await br.close(); }
});
