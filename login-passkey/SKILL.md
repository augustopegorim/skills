---
name: login-passkey
description: Login por passkey ("Entrar com digital ou rosto" — WebAuthn/FIDO2 com Windows Hello, Face ID/Touch ID, digital/rosto/PIN do Android) para sistemas Node/Express (SQLite ou PostgreSQL), com tela web sem JavaScript inline e app Android (WebView + Credential Manager + assetlinks.json). Use ao pedirem "entrar com digital", "login com biometria", "passkey", "WebAuthn", "sem senha" em qualquer sistema do Augusto (Patrimônio, Midermato, Lunamar, Armazém, Vidraçaria) ou ao revisar um login desse tipo.
---

# Login por passkey ("Entrar com digital ou rosto")

Feito no Patrimônio em 30/11/2026 (`passkeys.js`, ADR 0016, teste `zima/testes/197-passkey.js`). Esta skill tem o módulo **genérico**
(`modulo/passkeys.js`) para levar aos outros sistemas. Fale com o Augusto em português simples: "o celular confere a sua digital e
o sistema só recebe uma assinatura; a digital nunca sai do aparelho".

## Quando usar
- Sistema com login próprio (usuário + senha, de preferência já com 2FA/TOTP) que quer entrar mais rápido no celular/tablet/PC.
- Precisa de **HTTPS com domínio** (ou `localhost` para testar). Não funciona por IP nem por `http://` fora de localhost.

## Como funciona (para explicar)
1. **Cadastrar** (com sessão aberta + reconfirmação da senha e do código do 2FA): o aparelho cria um par de chaves só para aquele
   domínio; o servidor guarda **só a chave pública** (+ id, contador, apelido, datas). Biometria **não** chega ao servidor (LGPD).
2. **Entrar**: servidor manda um desafio aleatório (uso único, 3 min); o aparelho pede digital/rosto/PIN e assina; o servidor confere
   assinatura, origem, domínio (RP ID), verificação do usuário (UV) e contador, e cria a sessão marcada como "passkey".
3. Passkey com UV = **duas etapas** (aparelho + digital/rosto/PIN): pode cumprir o 2FA obrigatório. Senha + TOTP ficam de reserva.

## Passo a passo
1. **Biblioteca com versão fixada**: `npm view @simplewebauthn/server versions` → pegue a última estável, leia o changelog
   (GitHub MasterKale/SimpleWebAuthn, CHANGELOG.md) e instale **exata**: `npm install --save-exact @simplewebauthn/server@14.1.0`
   (Node ≥ 22). Rode `npm audit --omit=dev`. Se o npm der EACCES no cache, use `--cache /tmp/<pasta>`.
2. Copie `modulo/passkeys.js` para a raiz do sistema (e para o `COPY` do Dockerfile, se houver lista).
3. No `server.js`, **antes** do middleware que exige sessão:
   ```js
   const passkeys = require('./passkeys')(app, {
     store: require('./passkeys').sqliteStore(db),            // Postgres: const st = require('./passkeys').pgStore(pool); await st.init();
     rpName: 'Midermato', publicUrl: process.env.PUBLIC_URL, extraOrigins: process.env.WEBAUTHN_ORIGINS,
     allowLocalhost: !process.env.PUBLIC_URL,                  // localhost SÓ no teste
     androidCerts: () => ANDROID_CERTS,                        // as MESMAS impressões SHA-256 do assetlinks.json; [] se não há app
     limiter: { blocked: ip => throttled('ip:' + ip), fail: ip => fail('ip:' + ip), ok: ip => fails.delete('ip:' + ip) }, // a tranca do login por senha
     reauth: async (req, u, b) => !checkPw(b.password, u.password) ? 'Senha incorreta.' : (u.totp_enabled && !totpOk(u, b.code) ? 'Código do autenticador inválido.' : ''),
     startSession: async (req, res, u, { app, credId }) => app ? { token: novoTokenApp(u, req, 'passkey', credId), user: publico(u) }
       : (res.append('Set-Cookie', `sid=${novaSessao(u, req, 'passkey', credId)}; Path=/; HttpOnly; SameSite=Strict; Secure`), publico(u)),
     revokeCredSessions: (uid, credId) => db.prepare("DELETE FROM sessions WHERE user_id=? AND auth='passkey' AND pk_cred=?").run(uid, credId),
     revokePasskeySessions: uid => db.prepare("DELETE FROM sessions WHERE user_id=? AND auth='passkey'").run(uid),
     reauthOne: async (req, u, b) => (checkPw(b.password, u.password) || (u.totp_enabled && totpOk(u, b.code)) ? '' : 'Confirme com a senha ou o código.'),
     requireUser, requireAdmin, log: (req, u, ok, why) => logLogin(req, u, ok, why), audit: (req, txt, uid) => auditar(req, txt, uid),
   });
   ```
   e **depois** do middleware de sessão: `passkeys.account();`.
4. **Sessão marcada**: guarde `auth = 'passkey'` **e `pk_cred` (id da passkey)** na sessão (web e token do app) — remover o aparelho derruba as sessões dele; e, onde o sistema exige 2FA, aceite `req.viaPasskey` (ver `server.js` do
   Patrimônio: `currentUser` → `req.viaPasskey = row.auth === 'passkey'`; o bloqueio "ative o 2FA" deixa passar).
5. **Senha e administrador**: "zerar 2FA / perdeu o celular" → `passkeys.removeAll(uid)` + derrubar sessões. **Administrador redefinir a
   senha → apagar as passkeys** (e o "nova senha" do suporte em empresa). **Trocar a própria senha** → apagar por padrão (a tela pergunta,
   já marcado; `drop_passkeys:false` mantém). A sessão nova de quem trocou mantém o `auth` da atual (não cai na tela "ative o 2FA").
6. **Telas**: `exemplos/tela-passkey.js` (helpers base64url ↔ ArrayBuffer, botão do login, "Cadastrar este aparelho" com apelido
   automático tipo "Tablet Android SM-X200 — Chrome"). Sem `onclick=` inline (CSP). Só mostre o botão se `pkOk()`.
   Multiempresa com código da empresa no login: mande `company` junto no `/options` e no `/verify` (o roteador encaminha os dois).
7. **Android** (`exemplos/android-passkey.kt`): Credential Manager no login nativo, `setWebAuthenticationSupport(..., FOR_APP)` no
   WebView, `assetlinks.json` com `delegate_permission/common.get_login_creds` **e** `handle_all_urls`, mesma impressão da chave do
   APK (**nunca gere chave nova** do app). Suba `versionCode`/`versionName`.
8. **Variável** opcional `WEBAUTHN_RP_IDS` (outros domínios, ex.: Tailscale) no `docker-compose.yml` de modelo — a real vai no `.env`.
9. ADR + linha no documento de LGPD ("biometria não é tratada pelo sistema; fica no aparelho"), ajuda da tela, mapa do código.

## Checklist de segurança (confira todos)
- [ ] `userVerification: 'required'` no pedido **e** `requireUserVerification: true` na conferência (recusa passkey sem UV).
- [ ] Desafio guardado no **servidor**, uso único (apaga na primeira tentativa, certa ou errada), validade curta (≤ 5 min).
      Vários processos/servidores: troque o `Map` por tabela/Redis com validade.
- [ ] Desafio consumido de forma **ATÔMICA e antes de qualquer `await`**: pegar e apagar no mesmo passo (`Map.get`+`delete` sem
      `await` no meio; em banco: `DELETE ... WHERE challenge = ? RETURNING *` ou `UPDATE ... SET usado = 1 WHERE usado = 0` e conferir
      linhas afetadas; Redis: `GETDEL`). Teste: **20 asserções em paralelo com o mesmo desafio → só 1 entra**. Vale também para o
      contador da tranca (somar e conferir num passo só, senão 20 tentativas paralelas passam todas pela conferência).
- [ ] `userHandle` da asserção **igual** ao `user_handle` do dono da credencial (login sem `allowCredentials` sempre traz o
      `userHandle`: ausente = recusar). A sessão nasce do **dono no banco** (`cred.user_id`), nunca de id/usuário que o navegador mandou.
- [ ] Contador gravado só se subir (`UPDATE ... SET sign_count = ? WHERE id = ? AND sign_count <= ?`), para duas entradas
      simultâneas não fazerem o contador voltar.
- [ ] Origens em **lista EXATA** (`https://domínio` do PUBLIC_URL + WEBAUTHN_ORIGINS). **Nada de `endsWith`/subdomínio** (rustdesk., api., www.): XSS ou serviço de terceiro num subdomínio pediria a passkey. `localhost` **só em teste**. `android:apk-key-hash` só das chaves do app.
- [ ] RP ID = host do cabeçalho `Host` **se estiver na lista** (nunca `X-Forwarded-Host`). Passkey guarda o `rp_id` em que nasceu.
- [ ] App com servidor digitável: **lista fixa de domínios no código** e `rpId` conferido antes do Credential Manager (senão relay por servidor falso); WebView só liga o recurso nesse domínio.
- [ ] Máx. 20 desafios pendentes por IP; desafio vencido/repetido não conta na tranca. Máx. 10 passkeys por usuário.
- [ ] Remover aparelho pede senha ou código e derruba as sessões abertas com ele (inclusive token longo do app).
- [ ] Multiempresa: código de empresa inexistente recebe desafio **falso igual** ao verdadeiro (`fakeOptions`), sem 401 que revele.
- [ ] Passkey sincronizada (Google/Apple): aceitar é o padrão de mercado; registre `device_type` e mostre "sincronizada / só neste aparelho". Decida e documente num ADR.
- [ ] Contador: valor que volta é recusado (a biblioteca faz; passe o `sign_count` guardado).
- [ ] Mesma tranca por IP do login por senha (`429` com Retry-After) e registro no histórico de logins.
- [ ] Usuário desativado não entra (conferir a cada login). Passkey removida não entra.
- [ ] Cadastro só com sessão **e** reconfirmação (senha + código do 2FA se ligado). Avisar o usuário/administrador do cadastro.
- [ ] Login sem `allowCredentials` (credencial descobrível): não revela quais usuários existem; mensagem de erro genérica.
- [ ] Listagem nunca devolve a chave pública nem o `user_handle`; `user_handle` é aleatório (não é id nem e-mail).
- [ ] Multiempresa: a passkey fica no banco da empresa; a de uma não entra na outra (teste).
- [ ] Recuperação: senha + TOTP / códigos de recuperação continuam; administrador remove passkeys.

## Testes (modelo: `exemplos/teste-patrimonio-197.js`)
- **Autenticador de software em Node** (sem navegador): chave ES256 com `crypto.generateKeyPairSync('ec', {namedCurve:'P-256'})`,
  `attestationObject` CBOR `{fmt:'none', attStmt:{}, authData}` e asserção assinada sobre `authData || sha256(clientDataJSON)`.
  Permite testar: origem errada, RP errado, sem UV (flags `0x01`), contador voltando, desafio reaproveitado, assinatura falsa,
  **20 asserções paralelas com o mesmo desafio** (`Promise.all`; só 1 dá 200), `userHandle` de outro usuário e `userHandle` ausente.
- **IP inventado por pedido** (`X-Forwarded-For` de loopback confiável, com contador — não aleatório, para não repetir) para a tranca de um caso não travar os outros. O teste de tranca por senha também deve usar um IP inventado só dele (senão "localhost" alterna IPv4/IPv6 e depende de outros testes).
- **Produção sem subir outro servidor**: carregue o módulo com um `app` falso (`{post(){},get(){},…}`) e `publicUrl` de produção e confira `originOk`/`rpFor` (subdomínio, http, domínio parecido e localhost recusados).
- **Chromium com autenticador virtual (CDP)**:
  ```js
  const cdp = await page.createCDPSession();
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true,
    hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  ```
  Abra por `http://localhost:<porta>` (contexto seguro), cadastre pela tela, saia, entre pelo botão e confira `/api/me`; tela em 390 px sem rolagem lateral.
- Casos mínimos: cadastro sem senha/sem código recusado; entrar cria sessão sem senha; replay recusado; origem errada recusada;
  sem UV recusado; usuário desativado não entra; passkey removida não entra; administrador remove; limite por IP; empresa isolada; app (token) entra.

## Armadilhas
- `Buffer`/`Uint8Array`: a chave pública salva como BLOB/BYTEA; ao conferir passe `new Uint8Array(row.public_key)`.
- Passkeys sincronizadas (Google/Apple) costumam ter contador sempre 0: é normal (a biblioteca só recusa se algum for > 0 e não subir).
- O app WebView sem `setWebAuthenticationSupport` expõe `PublicKeyCredential` mas falha: trate `NotAllowedError` com mensagem clara.
- Domínio mudou = passkeys antigas param de valer (cadastrar de novo; senha continua).
- **Pendência do `modulo/passkeys.js` (06/12/2026):** o desafio já sai de forma atômica antes do primeiro `await` (ok num processo só),
  mas o `userHandle` só é comparado **quando vem** (ausente passa) e `touchCred` grava o contador sem conferir se subiu. Corrigir
  primeiro no Patrimônio (`passkeys.js`) e trazer para cá.
