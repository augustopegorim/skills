# Origem

Criada em **30/11/2026** no projeto Patrimônio (Pegorim Serviços), a pedido do Augusto, a partir de `passkeys.js`
(fonte da verdade: raiz do repositório `augustopegorim/Patrimonio`; tela em `public/passkey.js` e `public/app.js`; app Android
`app-android` 0.7.0; teste `zima/testes/197-passkey.js`; decisão `docs/adr/0016-login-por-passkey.md`).
Dependência de terceiros: `@simplewebauthn/server` **14.1.0** (MIT), versão fixada. No Android: `androidx.credentials` 1.5.0 e
`androidx.webkit` 1.14.0.

`modulo/passkeys.js` é a versão genérica (sem as amarras do Patrimônio: empresas, `sec.logLogin`, `audit`). Mudou no Patrimônio?
Leve a correção para cá e confira com `node --check modulo/passkeys.js`.

Itens adaptados do Claude-BugHunter (elementalsouls, CC BY 4.0) em 06/12/2026: desafio consumido de forma atômica antes de qualquer await (teste com 20 asserções paralelas) e o mesmo para o contador da tranca; userHandle conferido com o dono da credencial e sessão criada a partir do dono no banco; contador gravado só se subir.
