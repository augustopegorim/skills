'use strict';
// Trecho de tela (JS puro, sem JavaScript inline: funciona com CSP "script-src 'self'"). Origem: Patrimônio (public/app.js e public/passkey.js).
// Precisa estar num arquivo carregado ANTES do login (a tela de login usa pkGet).
const pkOk = () => !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
const pkB64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const pkBuf = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), c => c.charCodeAt(0)).buffer;
const pkErr = e => (e && e.name === 'NotAllowedError' ? 'Cancelado ou sem resposta do aparelho.' : e && e.name === 'InvalidStateError' ? 'Este aparelho já está cadastrado.' : (e && e.message) || 'Erro');
async function pkGet(o) {
  const c = await navigator.credentials.get({ publicKey: { ...o, challenge: pkBuf(o.challenge), allowCredentials: (o.allowCredentials || []).map(x => ({ ...x, id: pkBuf(x.id) })) } });
  const r = c.response;
  return { id: c.id, rawId: pkB64(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults ? c.getClientExtensionResults() : {},
    response: { clientDataJSON: pkB64(r.clientDataJSON), authenticatorData: pkB64(r.authenticatorData), signature: pkB64(r.signature), userHandle: r.userHandle ? pkB64(r.userHandle) : undefined } };
}
async function pkCreate(o) {
  const c = await navigator.credentials.create({ publicKey: { ...o, challenge: pkBuf(o.challenge), user: { ...o.user, id: pkBuf(o.user.id) }, excludeCredentials: (o.excludeCredentials || []).map(x => ({ ...x, id: pkBuf(x.id) })) } });
  const r = c.response;
  return { id: c.id, rawId: pkB64(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults ? c.getClientExtensionResults() : {},
    response: { clientDataJSON: pkB64(r.clientDataJSON), attestationObject: pkB64(r.attestationObject), transports: r.getTransports ? r.getTransports() : [] } };
}
const postJson = async (u, b) => { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Erro ' + r.status); return j; };

// ---- Tela de login: <button type="button" id="pkbtn">🔐 Entrar com digital ou rosto</button> (só mostre se pkOk()) ----
function ligarBotaoLogin(form, aoEntrar) {
  const b = form.querySelector('#pkbtn'); if (!b) return;
  if (!pkOk()) { b.hidden = true; return; }
  b.addEventListener('click', async () => {
    const erro = form.querySelector('#lerr'); erro.textContent = ''; b.disabled = true;
    try {
      const extra = form.company ? { company: form.company.value.trim().toUpperCase() } : {}; // multiempresa: o código vai junto
      const o = await postJson('/api/login/passkey/options', extra);
      let resp; try { resp = await pkGet(o); } catch (e) { throw new Error(pkErr(e)); }
      await postJson('/api/login/passkey/verify', { ...extra, response: resp });
      aoEntrar();
    } catch (e) { erro.textContent = e.message; } finally { b.disabled = false; }
  });
}

// ---- Minha conta → Segurança: "Cadastrar este aparelho" (reconfirma a senha e, se tiver, o código do 2FA) ----
async function pkNomeAparelho() {
  const ua = navigator.userAgent;
  const br = /EdgA?\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Navegador';
  let os = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : 'Aparelho';
  let model = '';
  try { if (navigator.userAgentData) model = (await navigator.userAgentData.getHighEntropyValues(['model'])).model || ''; } catch {}
  if (os === 'Android' && /SM-[TPX]|Tab|Pad/i.test(model)) os = 'Tablet Android';
  return `${model ? os + ' ' + model : os} — ${br}`.slice(0, 60);
}
async function cadastrarEsteAparelho({ password, code, name }) {
  const o = await postJson('/api/me/passkeys/register/options', { password, code });
  let resp; try { resp = await pkCreate(o); } catch (e) { throw new Error(pkErr(e)); }
  await postJson('/api/me/passkeys/register/verify', { name: name || await pkNomeAparelho(), response: resp });
}

// ---- Remover um aparelho: pede a senha (ou o código do 2FA) e o servidor derruba as sessões abertas com ele ----
async function removerAparelho(id, { password, code }) {
  const r = await fetch('/api/me/passkeys/' + id, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password, code }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Erro ' + r.status);
}
// ---- Trocar a senha: pergunte "Remover também a digital/rosto dos aparelhos?" já MARCADO e mande drop_passkeys ----
