'use strict';
// Entrar com digital ou rosto (passkey / WebAuthn / FIDO2) — módulo genérico para Express.
// Origem: Patrimônio (passkeys.js, 30/11/2026). Dependência: @simplewebauthn/server com VERSÃO FIXADA (ex.: "14.1.0", sem ^).
//
// Uso:
//   const passkeys = require('./passkeys')(app, {
//     store: require('./passkeys').sqliteStore(db),         // ou .pgStore(pool)
//     rpName: 'Minha Empresa', publicUrl: process.env.PUBLIC_URL,  // origem EXATA aceita (subdomínio NÃO vale)
//     extraOrigins: process.env.WEBAUTHN_ORIGINS,            // opcional: outras origens completas (https://…), separadas por vírgula
//     allowLocalhost: !process.env.PUBLIC_URL,               // só em teste (em produção, false)
//     androidCerts: () => ['AA:BB:…'],                       // SHA-256 da chave que assina o APK (as do assetlinks.json); [] sem app
//     limiter: { blocked: ip => bool, fail: ip => {}, ok: ip => {} },  // A MESMA tranca do login por senha
//     reauth: async (req, user, body) => '' | 'mensagem de erro',      // senha (+ código do 2FA, se ligado)
//     startSession: async (req, res, user, { app, credId }) => objetoParaResponder, // sessão marcada auth=passkey e pk_cred=credId
//     revokeCredSessions: async (userId, credId) => {},     // derruba as sessões (web e app) abertas com ESSE aparelho
//     revokePasskeySessions: async (userId) => {},          // derruba todas as sessões abertas com passkey do usuário
//     reauthOne: async (req, user, body) => "" | "erro",     // opcional: reconfirmação para REMOVER (senha OU código)
//     requireUser: (req, res, next) => …,  requireAdmin: (req, res, next) => …, // middlewares do sistema
//     log: (req, user, ok, motivo) => {}, audit: (req, texto, userId) => {},
//   });
//   Rotas de login: montadas na hora (registre ANTES do middleware de sessão). Rotas da conta: passkeys.account() DEPOIS.
const crypto = require('crypto');
const WA = require('@simplewebauthn/server');

const CHALLENGE_MS = 3 * 60e3;
const s = v => (v == null ? '' : String(v)).trim();

module.exports = function mountPasskeys(app, o) {
  const { store, limiter, reauth, startSession, log = () => {}, audit = () => {} } = o;

  // ---------- origens: lista EXATA (nada de endsWith: um XSS/serviço num subdomínio não pode pedir a passkey) ----------
  const originOf = u => { try { const x = new URL(s(u)); return x.origin === 'null' ? '' : x.origin.toLowerCase(); } catch { return ''; } };
  const ORIGINS = [...new Set([o.publicUrl, ...s(o.extraOrigins).split(',')].map(originOf).filter(x => /^https:\/\/[a-z0-9.-]+(:\d+)?$/.test(x)))];
  const ALLOW_LOCALHOST = !!o.allowLocalhost;
  const hostOf = u => { try { return new URL(u).hostname; } catch { return ''; } };
  const MAIN_RP = ORIGINS.length ? hostOf(ORIGINS[0]) : (ALLOW_LOCALHOST ? 'localhost' : '');
  // RP pelo cabeçalho Host (nunca X-Forwarded-Host, que o cliente controla), só se estiver na lista
  const rpFor = req => { const h = s(req.headers.host).toLowerCase().replace(/:\d+$/, ''); if (h === 'localhost') return ALLOW_LOCALHOST ? h : ''; return ORIGINS.some(x => hostOf(x) === h) ? h : ''; };
  const androidOrigins = () => (o.androidCerts ? o.androidCerts() : []).map(h => 'android:apk-key-hash:' + Buffer.from(String(h).replace(/:/g, ''), 'hex').toString('base64url'));
  function originOk(origin, rp) {
    if (!rp) return false;
    if (rp === MAIN_RP && androidOrigins().includes(origin)) return true;
    if (rp === 'localhost') return ALLOW_LOCALHOST && /^https?:\/\/localhost(:\d{1,5})?$/.test(origin);
    return ORIGINS.includes(origin) && hostOf(origin) === rp;
  }
  const noRp = res => res.status(400).json({ error: `Entrar com digital ou rosto só funciona pelo endereço oficial (${MAIN_RP}).` });

  // ---------- desafios de USO ÚNICO (memória; com vários processos/servidores, troque por Redis/tabela com validade) ----------
  const MAX_PER_IP = 20, MAX_PASSKEYS = 10;
  const challenges = new Map();
  const putChallenge = (ch, v) => { while (challenges.size > 5000) challenges.delete(challenges.keys().next().value); challenges.set(ch, { ...v, exp: Date.now() + CHALLENGE_MS }); };
  const pendingFor = ip => { let n = 0; const now = Date.now(); for (const c of challenges.values()) if (c.ip === ip && c.exp > now) n++; return n; };
  const tooMany = res => res.set('Retry-After', '60').status(429).json({ error: 'Muitos pedidos em andamento. Aguarde um minuto.' });
  const takeChallenge = ch => { const c = challenges.get(ch); challenges.delete(ch); return c && c.exp > Date.now() ? c : null; };
  setInterval(() => { const n = Date.now(); for (const [k, c] of challenges) if (c.exp < n) challenges.delete(k); }, 60e3).unref();
  const clientData = r => { try { return JSON.parse(Buffer.from(s(r && r.response && r.response.clientDataJSON), 'base64url').toString('utf8')); } catch { return null; } };
  const safe = fn => (req, res) => Promise.resolve(fn(req, res)).catch(e => { console.error(e); if (!res.headersSent) res.status(500).json({ error: 'Erro interno.' }); });

  // ---------- ENTRAR (sem sessão) ----------
  app.post(['/api/login/passkey/options', '/api/mobile/login/passkey/options'], safe(async (req, res) => {
    if (limiter.blocked(req.ip)) return res.status(429).json({ error: 'Muitas tentativas. Aguarde.' });
    const rp = rpFor(req); if (!rp) return noRp(res);
    if (pendingFor(req.ip) >= MAX_PER_IP) return tooMany(res);
    // sem allowCredentials: o aparelho mostra as contas (credencial "descobrível") e não revelamos quais usuários existem
    const opts = await WA.generateAuthenticationOptions({ rpID: rp, userVerification: 'required', timeout: 120000 });
    putChallenge(opts.challenge, { kind: 'auth', rp, ip: req.ip });
    res.set('Cache-Control', 'no-store').json(opts);
  }));
  async function verifyLogin(req, res, isApp) {
    if (limiter.blocked(req.ip)) return res.status(429).json({ error: 'Muitas tentativas. Aguarde.' });
    const deny = (u, why, count = true) => { if (count) limiter.fail(req.ip); log(req, u, false, 'passkey: ' + why); return res.status(401).json({ error: 'Não foi possível entrar com a digital ou o rosto. Tente de novo ou entre com usuário e senha.' }); };
    const resp = (req.body || {}).response, cd = clientData(resp);
    const ch = cd && takeChallenge(s(cd.challenge)); // sai na primeira tentativa, certa ou errada
    const rp = rpFor(req);
    if (!ch || ch.kind !== 'auth' || !rp || ch.rp !== rp) return deny(null, 'desafio inválido ou vencido', false); // não conta na tranca
    if (!originOk(s(cd.origin), rp)) return deny(null, 'origem não aceita');
    const cred = await store.getCred(s(resp.id));
    if (!cred) return deny(null, 'aparelho não cadastrado');
    const u = await store.getUser(cred.user_id);
    if (!u || !u.active) return deny(u, 'usuário desativado');
    if (cred.rp_id && cred.rp_id !== rp) return deny(u, 'outro domínio');
    const uh = resp.response && resp.response.userHandle;
    if (uh && cred.user_handle && uh !== cred.user_handle) return deny(u, 'usuário não confere');
    let v;
    try {
      v = await WA.verifyAuthenticationResponse({ response: resp, expectedChallenge: s(cd.challenge), expectedOrigin: s(cd.origin), expectedRPID: rp, requireUserVerification: true,
        credential: { id: cred.credential_id, publicKey: new Uint8Array(cred.public_key), counter: Number(cred.sign_count) || 0, transports: cred.transports ? cred.transports.split(',') : undefined } });
    } catch (e) { return deny(u, String(e.message || e).slice(0, 80)); }
    if (!v.verified || !v.authenticationInfo.userVerified) return deny(u, 'sem verificação do usuário');
    await store.touchCred(cred.id, v.authenticationInfo.newCounter, v.authenticationInfo.credentialBackedUp);
    limiter.ok(req.ip); log(req, u, true, 'passkey: ' + cred.name);
    res.set('Cache-Control', 'no-store').json(await startSession(req, res, u, { app: isApp, credId: cred.id }));
  }
  app.post('/api/login/passkey/verify', safe((req, res) => verifyLogin(req, res, false)));
  app.post('/api/mobile/login/passkey/verify', safe((req, res) => verifyLogin(req, res, true)));

  // ---------- CONTA (com sessão: req.user) ----------
  function account() {
    const { requireUser, requireAdmin } = o;
    // synced: guardada na conta Google/Apple/Microsoft (multiDevice) — aceita, mas mostrada na lista ("sincronizada" / "só neste aparelho")
    const row = r => ({ id: r.id, name: r.name, created_at: r.created_at, last_used_at: r.last_used_at, synced: r.device_type === 'multiDevice' || !!r.backed_up });
    app.get('/api/me/passkeys', requireUser, safe(async (req, res) => res.json({ passkeys: (await store.listCreds(req.user.id)).map(row), available: !!rpFor(req) })));
    app.post('/api/me/passkeys/register/options', requireUser, safe(async (req, res) => {
      const rp = rpFor(req); if (!rp) return noRp(res);
      if ((await store.listCreds(req.user.id)).length >= MAX_PASSKEYS) return res.status(400).json({ error: `Limite de ${MAX_PASSKEYS} aparelhos.` });
      if (pendingFor(req.ip) >= MAX_PER_IP) return tooMany(res);
      const u = await store.getUser(req.user.id);
      const err = await reauth(req, u, req.body || {}); // senha e, com 2FA ligado, o código
      if (err) return res.status(401).json({ error: err });
      let handle = await store.getHandle(u.id);
      if (!handle) { handle = crypto.randomBytes(32).toString('base64url'); await store.setHandle(u.id, handle); }
      const opts = await WA.generateRegistrationOptions({
        rpName: o.rpName || 'Sistema', rpID: rp, userName: u.username, userDisplayName: u.name || u.username,
        userID: Buffer.from(handle, 'base64url'), attestationType: 'none', timeout: 180000,
        excludeCredentials: (await store.listCreds(u.id)).map(c => ({ id: c.credential_id, transports: c.transports ? c.transports.split(',') : undefined })),
        authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
      });
      putChallenge(opts.challenge, { kind: 'reg', uid: u.id, rp, handle, ip: req.ip });
      res.set('Cache-Control', 'no-store').json(opts);
    }));
    app.post('/api/me/passkeys/register/verify', requireUser, safe(async (req, res) => {
      const b = req.body || {}, cd = clientData(b.response), ch = cd && takeChallenge(s(cd.challenge)), rp = rpFor(req);
      if (!ch || ch.kind !== 'reg' || ch.uid !== req.user.id || ch.rp !== rp) return res.status(400).json({ error: 'O pedido venceu. Tente de novo.' });
      if (!originOk(s(cd.origin), rp)) return res.status(400).json({ error: 'Endereço não aceito.' });
      let v;
      try { v = await WA.verifyRegistrationResponse({ response: b.response, expectedChallenge: s(cd.challenge), expectedOrigin: s(cd.origin), expectedRPID: rp, requireUserVerification: true }); }
      catch (e) { return res.status(400).json({ error: 'O aparelho não confirmou o cadastro.' }); }
      if (!v.verified || !v.registrationInfo.userVerified) return res.status(400).json({ error: 'Sem digital, rosto ou PIN.' });
      const ri = v.registrationInfo, c = ri.credential;
      if (await store.getCred(c.id)) return res.status(400).json({ error: 'Este aparelho já está cadastrado.' });
      const name = s(b.name).replace(/[\u0000-\u001f]/g, '').slice(0, 60) || 'Aparelho';
      await store.addCred({ user_id: req.user.id, credential_id: c.id, public_key: Buffer.from(c.publicKey), sign_count: c.counter || 0, transports: (c.transports || []).join(','),
        aaguid: s(ri.aaguid), name, rp_id: rp, backed_up: ri.credentialBackedUp ? 1 : 0, device_type: s(ri.credentialDeviceType), user_handle: ch.handle });
      audit(req, `Cadastrou digital/rosto no aparelho "${name}"`, req.user.id);
      res.json({ ok: true });
    }));
    app.put('/api/me/passkeys/:id', requireUser, safe(async (req, res) => {
      const name = s(req.body && req.body.name).replace(/[\u0000-\u001f]/g, '').slice(0, 60);
      if (!name) return res.status(400).json({ error: 'Informe o nome.' });
      res.status((await store.renameCred(Number(req.params.id) || 0, req.user.id, name)) ? 200 : 404).json({ ok: true });
    }));
    // remover pede reconfirmação (senha ou código; reauthOne decide) e derruba as sessões abertas com ESSE aparelho
    app.delete('/api/me/passkeys/:id', requireUser, safe(async (req, res) => {
      const id = Number(req.params.id) || 0;
      if (!(await store.listCreds(req.user.id)).some(c => c.id === id)) return res.status(404).json({ error: 'Aparelho não encontrado.' });
      const err = await (o.reauthOne || reauth)(req, await store.getUser(req.user.id), req.body || {});
      if (err) return res.status(401).json({ error: err });
      await store.delCred(id, req.user.id);
      if (o.revokeCredSessions) await o.revokeCredSessions(req.user.id, id);
      audit(req, 'Removeu a digital/rosto de um aparelho', req.user.id);
      res.json({ ok: true });
    }));
    // administrador: aparelho perdido. Derrube também as sessões abertas com passkey desse usuário (no seu sistema de sessões).
    app.delete('/api/users/:id/passkeys', requireUser, requireAdmin, safe(async (req, res) => {
      const n = await store.delAll(Number(req.params.id) || 0);
      if (o.revokePasskeySessions) await o.revokePasskeySessions(Number(req.params.id) || 0);
      audit(req, `Removeu a digital/rosto de ${n} aparelho(s) do usuário ${req.params.id}`, Number(req.params.id));
      res.json({ ok: true, removed: n });
    }));
  }
  // fakeOptions: multiempresa — pedido com código de empresa inexistente recebe um desafio igual ao verdadeiro (não revela códigos)
  const fakeOptions = async req => { const rp = rpFor(req); return rp ? WA.generateAuthenticationOptions({ rpID: rp, userVerification: 'required', timeout: 120000 }) : null; };
  // removeAll: chame também ao REDEFINIR a senha (administrador) e, por padrão, quando o usuário troca a própria senha
  return { account, removeAll: uid => store.delAll(uid), fakeOptions, ORIGINS, originOk, rpFor };
};

// ---------- armazenamento: SQLite (better-sqlite3) ----------
module.exports.sqliteStore = function sqliteStore(db, usersTable = 'users') {
  db.exec(`CREATE TABLE IF NOT EXISTS webauthn_credentials (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, credential_id TEXT NOT NULL UNIQUE,
    public_key BLOB NOT NULL, sign_count INTEGER NOT NULL DEFAULT 0, transports TEXT NOT NULL DEFAULT '', aaguid TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '',
    rp_id TEXT NOT NULL DEFAULT '', backed_up INTEGER NOT NULL DEFAULT 0, device_type TEXT NOT NULL DEFAULT '', user_handle TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), last_used_at TEXT NOT NULL DEFAULT '');
    CREATE INDEX IF NOT EXISTS idx_webauthn_user ON webauthn_credentials(user_id);`);
  try { db.exec(`ALTER TABLE ${usersTable} ADD COLUMN webauthn_handle TEXT DEFAULT ''`); } catch (e) { if (!/duplicate column/i.test(e.message)) throw e; }
  return {
    getUser: async id => db.prepare(`SELECT * FROM ${usersTable} WHERE id = ?`).get(id),
    getHandle: async id => (db.prepare(`SELECT webauthn_handle h FROM ${usersTable} WHERE id = ?`).get(id) || {}).h || '',
    setHandle: async (id, h) => db.prepare(`UPDATE ${usersTable} SET webauthn_handle = ? WHERE id = ?`).run(h, id),
    listCreds: async uid => db.prepare('SELECT * FROM webauthn_credentials WHERE user_id = ? ORDER BY id').all(uid),
    getCred: async cid => db.prepare('SELECT * FROM webauthn_credentials WHERE credential_id = ?').get(cid),
    addCred: async r => db.prepare('INSERT INTO webauthn_credentials (user_id,credential_id,public_key,sign_count,transports,aaguid,name,rp_id,backed_up,device_type,user_handle) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(r.user_id, r.credential_id, r.public_key, r.sign_count, r.transports, r.aaguid, r.name, r.rp_id, r.backed_up, r.device_type, r.user_handle),
    touchCred: async (id, counter, backedUp) => db.prepare('UPDATE webauthn_credentials SET sign_count = ?, backed_up = ?, last_used_at = ? WHERE id = ?').run(counter, backedUp ? 1 : 0, new Date().toISOString(), id),
    renameCred: async (id, uid, name) => db.prepare('UPDATE webauthn_credentials SET name = ? WHERE id = ? AND user_id = ?').run(name, id, uid).changes > 0,
    delCred: async (id, uid) => db.prepare('DELETE FROM webauthn_credentials WHERE id = ? AND user_id = ?').run(id, uid).changes > 0,
    delAll: async uid => db.prepare('DELETE FROM webauthn_credentials WHERE user_id = ?').run(uid).changes,
  };
};

// ---------- armazenamento: PostgreSQL (pg.Pool). Chame await store.init() na subida. ----------
module.exports.pgStore = function pgStore(pool, usersTable = 'users') {
  const q = async (sql, args) => (await pool.query(sql, args)).rows;
  return {
    init: async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS webauthn_credentials (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL, credential_id TEXT NOT NULL UNIQUE,
        public_key BYTEA NOT NULL, sign_count BIGINT NOT NULL DEFAULT 0, transports TEXT NOT NULL DEFAULT '', aaguid TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '',
        rp_id TEXT NOT NULL DEFAULT '', backed_up INTEGER NOT NULL DEFAULT 0, device_type TEXT NOT NULL DEFAULT '', user_handle TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_used_at TIMESTAMPTZ);
        CREATE INDEX IF NOT EXISTS idx_webauthn_user ON webauthn_credentials(user_id);
        ALTER TABLE ${usersTable} ADD COLUMN IF NOT EXISTS webauthn_handle TEXT DEFAULT '';`);
    },
    getUser: async id => (await q(`SELECT * FROM ${usersTable} WHERE id = $1`, [id]))[0],
    getHandle: async id => ((await q(`SELECT webauthn_handle h FROM ${usersTable} WHERE id = $1`, [id]))[0] || {}).h || '',
    setHandle: async (id, h) => q(`UPDATE ${usersTable} SET webauthn_handle = $1 WHERE id = $2`, [h, id]),
    listCreds: async uid => q('SELECT * FROM webauthn_credentials WHERE user_id = $1 ORDER BY id', [uid]),
    getCred: async cid => (await q('SELECT * FROM webauthn_credentials WHERE credential_id = $1', [cid]))[0],
    addCred: async r => q('INSERT INTO webauthn_credentials (user_id,credential_id,public_key,sign_count,transports,aaguid,name,rp_id,backed_up,device_type,user_handle) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
      [r.user_id, r.credential_id, r.public_key, r.sign_count, r.transports, r.aaguid, r.name, r.rp_id, r.backed_up, r.device_type, r.user_handle]),
    touchCred: async (id, counter, backedUp) => q('UPDATE webauthn_credentials SET sign_count = $1, backed_up = $2, last_used_at = now() WHERE id = $3', [counter, backedUp ? 1 : 0, id]),
    renameCred: async (id, uid, name) => (await pool.query('UPDATE webauthn_credentials SET name = $1 WHERE id = $2 AND user_id = $3', [name, id, uid])).rowCount > 0,
    delCred: async (id, uid) => (await pool.query('DELETE FROM webauthn_credentials WHERE id = $1 AND user_id = $2', [id, uid])).rowCount > 0,
    delAll: async uid => (await pool.query('DELETE FROM webauthn_credentials WHERE user_id = $1', [uid])).rowCount,
  };
};
