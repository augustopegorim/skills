---
name: checkup-seguranca
description: Checkup de segurança completo de um app (web, API, Android, agente) — HTTPS, headers, CORS, senhas, sessões, cookies, CSRF, controle de acesso, RLS/isolamento, injeções, XSS, validação, uploads, erros, segredos, dependências, DDoS, backup, monitoramento, LGPD. Use ao terminar um app/módulo novo ou mudança grande, ou quando pedirem "checkup/auditoria de segurança".
---

# Checkup de segurança — rodar ao final de cada app

Lista única para conferir **qualquer app** (web, API, app Android, agente) antes de dizer que está pronto.
Foi escrita para o Claude seguir sozinho, gastando poucos tokens. Serve para qualquer stack; os exemplos de comando são de Node/Express, Go e Android.

---

## 0. Como o Claude deve rodar este checkup

1. **Escopo**: defina a pasta do app e a URL pública (se houver). Se for só uma mudança, cheque apenas as
   seções que a mudança toca; app novo ou mudança grande → checkup completo.
2. **Primeiro a varredura automática (seção 1)** — se `gitleaks`/`govulncheck`/`gosec`/`osv-scanner` não estiverem instalados, o resultado diz isso: instale com
   `bash <pasta-desta-skill>/instalar-ferramentas.sh` em vez de pular. Ele usa **versão fixa e conferida** (gitleaks v8.30.1 e osv-scanner v2.7.1 pelo
   binário oficial com sha256 fixado no script + arquivo de checksums do release; govulncheck v1.10.0 e gosec v2.30.0 por `go install @versão`, que o Go
   confere no sum.golang.org). **Nunca `@latest`, nunca `curl | sh`** (a Trivy v0.69.4 saiu maliciosa). `bash instalar-ferramentas.sh --conferir` mostra
   versão e hash do que está em `bin/`. Subir versão = trocar número + sha256 no script, respeitando a quarentena (D17). Ela aponta os arquivos suspeitos;
   leia **só** as linhas apontadas (com offset/limit), nunca o projeto inteiro.
3. **Depois os testes externos (seção 2)**, se o app estiver no ar, **e o passeio por todas as rotas e telas (2b e 2c)**.
4. Percorra as seções 3 a 24 (incluindo 23b e 24b). Para cada item marque: **OK** / **FALHA** / **N/A** (não se aplica a este app),
   sempre com evidência curta (`arquivo:linha` ou saída do comando). Não marque OK "de cabeça".
5. **Gravidade**: Crítico (vaza dados/acesso sem login) · Alto (explorável com algum esforço) · Médio
   (defesa em profundidade faltando) · Baixo (boa prática).
   Regra escrita: cada falha diz **"o que o atacante leva"** em uma frase. Crítico/Alto só com a **cadeia inteira confirmada**
   (não só o primeiro passo). Precisa de mais de 2 condições ao mesmo tempo → baixa um nível.
   Linguagem: nada de "pode permitir". Ou está **provado** (com a prova), ou é **"hipótese não confirmada"**.
6. **Crítico e Alto: corrigir antes de publicar.** Rodar o checkup e não corrigir/registrar nada é falha da rodada. Falso positivo conhecido (ex.: senha de teste em script) vai para um arquivo de exceções (`.gitleaksignore`) com o motivo, para o próximo checkup não repetir. Médio/Baixo: corrigir se for simples; senão, vira pendência.
   **Toda falha corrigida ganha um teste** que falha antes da correção e passa depois; o relatório cita o teste.
   Teste de escrita (gravou/não gravou) confere **relendo o banco**, não só o status da resposta.
   Achado que não se confirmou vai para **"Descartados"** no relatório, com a prova (o próximo checkup não refaz).
   Relatório e diário **sem** cookie, token, chave ou dado de cliente (use `sid=<cortado>`, "cliente de teste").
7. Entregue o relatório no formato da seção 25 e registre as pendências no diário/lista de pendências do projeto (ex.: `docs/ESTADO-DO-SISTEMA.md`).
8. **Complementos** (skills irmãs; use junto quando fizer sentido):
   `/auditoria-producao` (veredito "pode publicar?" com nota, backup/volta atrás/caminhos do cliente),
   `/auditoria-borda-web` (sondagem do site por fora em segundos: `.git`, `.env`, CORS, cabeçalhos, erro vazando),
   `/revisao-mcp` (MCP com `@latest`/sem versão) e `/adversarial-reviewer` (revisão hostil do código).
9. **Levar para outro projeto**: copie a pasta `checkup-seguranca` (SKILL.md + varredura.sh) para `.claude/skills/` do
   outro repositório, ou para `~/.claude/skills/` no PC para valer em todos os projetos. Chame com `/checkup-seguranca`.

---

## 1. Varredura automática (um comando só)

```bash
bash <pasta-desta-skill>/varredura.sh <raiz-do-app>
```
`<pasta-desta-skill>` é `.claude/skills/checkup-seguranca` no projeto ou `~/.claude/skills/checkup-seguranca`.
Cada bloco impresso é **suspeita**, não falha: abra só a linha apontada e decida.

O que ela roda (tudo local, sem mandar código para fora):
- **grep por padrão** (SQL montado, XSS, eval, comando, segredo, TLS desligado, CORS, cookies, redirect, SSRF…), Dockerfile/compose e manifest do Android;
- **Trojan Source**: caracteres invisíveis/de inversão (U+202A–202E, U+2066–2069, U+200B–200F, U+E0000–E007F) em `.js/.go/.ts/.py`. Código não precisa
  deles; achou = abrir a linha. Falso positivo comum: regex que remove esses caracteres escrita com o caractere literal (troque por `\u202E`);
- **gitleaks git** (histórico inteiro, abre base64 e `.zip`, `--redact` esconde o valor no relatório; usa `.gitleaks.toml`, `.gitleaksignore` e
  `.gitleaks-baseline.json` do projeto — com baseline, só aparece o que é novo). O antigo `gitleaks detect` está obsoleto;
- **govulncheck** (`GOOS=linux` e `windows`; pasta que só compila no outro sistema fica de fora daquela rodada) e **gosec** quando houver `go.mod`
  (`-nosec-require-rules -nosec-require-justification`: `#nosec` só com o número da regra e o motivo; G115 fica fora por padrão, `GOSEC_EXCLUDE=` mostra).
  As regras que mais importam num agente instalado no cliente: G204/G702 (comando), G304/G703 (caminho de fora), G305 (zip slip na atualização),
  G110 (bomba de descompressão), G402 (TLS), G404 (math/rand); no servidor: G112/G114 (http.Server sem `ReadHeaderTimeout` e demais tempos), G120
  (multipart sem limite), G108 (pprof exposto);
- **npm audit** e **osv-scanner** (segunda opinião + licenças fora da lista, ver D18; manda só nome+versão dos pacotes ao osv.dev).

`EXTRAS=1 bash varredura.sh <app>` liga também o que usa Docker/rede (sempre com versão e digest fixos):
- **Semgrep CE** (`semgrep/semgrep:<versão>@sha256:…`, `--metrics=off`) com `p/nodejs`, `p/expressjs`, `p/golang` e as **regras da casa** em `.semgrep/`
  do projeto (o pacote modelo fica no repositório `augustopegorim/skills`, testado com `semgrep --test`): rota `app.(get|post|put|delete)` sem o
  middleware de permissão; `multer(` sem `UG.wrapMulter`; `custo|lucro|margem` dentro de geração de PDF/comprovante/link público; `db.prepare(` com
  `${}`; `nosemgrep` sem o id da regra é recusado. No próprio repositório, para ver só o que é novo: `--baseline-commit origin/main`;
- **Trivy config** (Dockerfile/compose: USER ausente, FROM sem digest, ADD de URL), **lockfile-lint** (D16) e **govulncheck -mode=binary** nos
  binários mais novos de `dist/` (D1; `BIN_MAX=n` muda quantos).
- **eslint-plugin-security** pontual (eslint 10.16.0 + plugin 4.2.1 numa pasta temporária, sem scripts de instalação; não adota ESLint no
  projeto): regex com retrocesso catastrófico (ReDoS), regex/caminho/comando montado com variável, comparação de segredo sem tempo constante.
  `detect-object-injection` fica desligada (só ruído).

---

## 2. Testes externos (app no ar; troque `URL`)

```bash
URL=https://exemplo.com; H=${URL#https://}
curl -sSI "http://$H" | head -3                                   # deve redirecionar (301/308) para https
curl -sSI "$URL" | grep -iE 'strict-transport|content-security|x-frame|x-content-type|referrer-policy|permissions-policy|cross-origin|server:|x-powered-by'
curl -sSI -H 'Origin: https://atacante.example' "$URL/api/" | grep -i 'access-control'   # NÃO pode ecoar atacante.example
curl -sS "$URL/rota-que-nao-existe-123" | head -c 300             # sem stack trace, sem caminho de arquivo
curl -sS -X POST -H 'Content-Type: application/json' -d '{"x":' "$URL/api/login" | head -c 300   # JSON quebrado → erro genérico
curl -sS "$URL/.env" -o /dev/null -w '%{http_code}\n'; curl -sS "$URL/.git/config" -o /dev/null -w '%{http_code}\n'  # 404/403
for i in $(seq 1 15); do curl -s -o /dev/null -w '%{http_code} ' -X POST -H 'Content-Type: application/json' -d '{"usuario":"x","senha":"y"}' "$URL/api/login"; done; echo   # deve aparecer 429
echo | openssl s_client -connect "$H:443" -servername "$H" 2>/dev/null | openssl x509 -noout -dates   # validade do certificado
```
Atalho: `bash ~/.claude/skills/auditoria-borda-web/borda.sh $URL` faz a maior parte desta seção (arquivos expostos, headers, CORS, erro vazando, certificado) e classifica o resultado.
Sem acesso à internet: rode contra `http://localhost:PORTA` e cheque os headers do mesmo jeito.
Opcional (navegador): securityheaders.com e ssllabs.com/ssltest.

## 2b. Passeio por TODAS as rotas (obrigatório em checkup completo)
O checkup não vale se não passar por cada rota e cada tela. Rode contra uma **cópia de teste** (banco descartável), nunca contra produção:
```bash
node <pasta-desta-skill>/rotas.js http://localhost:PORTA <raiz-do-app> --publicas=/a,/b --baixo="sid=..." --logado="sid=..."
```
- Sem login, toda rota precisa dar 401/403. Cada exceção vira **pergunta ao dono**: "esta rota é pública de propósito?" (entrada, link de assinatura, agentes com token próprio…). Rota pública não revisada = FALHA.
- `--baixo` (usuário de poucas permissões): conferir cada rota de administração/financeiro/usuários que ele alcança.
- `--logado`: erro 5xx com corpo vazio = rota quebrada ou vazando erro.
- **404 sem login não prova proteção** (o id inventado pode só não existir): repita com um id que existe. O `rotas.js` avisa nas rotas com `:id`.
- P3 (A pede o id de B) só vale como OK/FALHA **comparando o corpo**: FALHA só se a resposta trouxer dado de B. Tenha sempre um controle negativo (o mesmo pedido como B dá 2xx com o dado).
- **Guardar e comparar**: `--salvar=rotas-AAAA-MM-DD.json` grava rota → status (sem login / baixo / logado); no checkup seguinte, `--comparar=<arquivo-anterior>` mostra só o que mudou (rota nova, rota que passou de 401/403 para 2xx sem login, status diferente com o usuário baixo). Guarde o JSON fora do Git (tem nomes de rotas, não segredos).
- **Matriz papel × rota × empresa** (desde 10/12/2026; P3/P11–P14 automáticos):
  - `--papel="tecnico:sid=..."` (repetível; cada papel vira coluna) + `--matriz` (tabela rota × papel → status) ou `--matriz-csv=arq.csv`.
  - `--gravar-esperada=matriz.json` grava a matriz de hoje (revisar e guardar no Git); `--esperada=matriz.json` dá FALHA quando uma célula proibida (401/403/404/405) passa a 2xx e lista rotas novas fora do arquivo.
  - `--campos-proibidos` procura senha/hash/token/secret/totp/custo/lucro/margem (snake, kebab e camelCase) nas respostas de quem não tem privilégio; `--campos=` acrescenta, `--campos-ok=` aceita exceção.
  - `--outra-empresa="sid=..." --ids=1,2` testa toda rota com `:id` (id e vizinhos) como a empresa B; FALHA só se vier dado da A (controle: A lê o próprio registro; `--marcas=` ajuda a reconhecer o dado). `--so-leitura` pula pedidos que alteram.
  - `--id=N` usa um id que existe no passeio normal (404 com id inventado não prova proteção).
  - No Patrimônio, o teste `zima/testes/212-matriz-autorizacao.js` faz a matriz das rotas principais a cada bateria; modelo para outros sistemas em `novo-teste/modelo-matriz.js`.
- Se o projeto tiver teste próprio de rotas/telas (no Patrimônio: `zima/teste-completo.sh 999`), use-o e confira também que ele está atualizado.

## 2c. Passeio por TODAS as telas (navegador de teste, tamanho de celular)
Abrir cada tela (menu, abas, fichas de cliente/equipamento/chamado/orçamento/venda, telas de admin) logado e conferir: **(a)** sem erro de JavaScript; **(b)** sem violação de CSP no console; **(c)** texto malicioso (`"><img src=x onerror=...>`, `<svg onload=...>`, `<script>`) digitado em nome/observação/endereço/assunto **não** vira HTML nem script em nenhuma tela; **(d)** tela sem login mostra só a entrada; **(e)** sem rolagem horizontal. Usar o Playwright do `.mcp.json` ou o Chromium dos testes.
Pelo menos 1 vez por checkup: repetir os testes da seção 2 **contra o site real** (pela internet, passando pelo Cloudflare) e, se houver proteção por VPN/IP, com ela ligada e desligada.

---

## 3. HTTPS e transporte
- [ ] **T1** Todo acesso público é HTTPS; HTTP redireciona (301/308).
- [ ] **T2** HSTS: `Strict-Transport-Security: max-age=31536000; includeSubDomains` (só depois de confirmar que tudo funciona em HTTPS).
- [ ] **T3** TLS 1.2+ apenas; certificado válido e com renovação automática (alerta antes de vencer).
- [ ] **T4** Sem conteúdo misto (página https carregando http://).
- [ ] **T5** Chamadas de saída (APIs, webhooks, agentes) verificam o certificado — nada de `rejectUnauthorized:false` / `InsecureSkipVerify`.
- [ ] **T6** Atrás de proxy/túnel: `app.set('trust proxy', ...)` configurado com o número certo de saltos, para IP real e `secure` dos cookies funcionarem — e o IP do cliente não ser falsificável por `X-Forwarded-For`.

## 4. Headers de segurança
- [ ] **H1** `Content-Security-Policy` sem `unsafe-eval`; `unsafe-inline` só se inevitável; `frame-ancestors 'self'` (ou `'none'`); `object-src 'none'`; `base-uri 'self'`.
- [ ] **H2** `X-Content-Type-Options: nosniff`.
- [ ] **H3** `X-Frame-Options: DENY|SAMEORIGIN` (ou `frame-ancestors`) — evita clickjacking.
- [ ] **H4** `Referrer-Policy: strict-origin-when-cross-origin` (ou `no-referrer` onde há tokens na URL).
- [ ] **H5** `Permissions-Policy` desligando o que não usa (`camera=(), microphone=(), geolocation=()`; libere só o que o app usa).
- [ ] **H6** Sem `X-Powered-By` / versão do servidor (`app.disable('x-powered-by')`).
- [ ] **H7** Respostas com dados de usuário logado: `Cache-Control: no-store`.
- [ ] **H8** `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Resource-Policy: same-origin` quando não quebrar nada.
- [ ] **H9** Cabeçalhos do padrão Helmet que costumam faltar: `Origin-Agent-Cluster: ?1`, `X-Permitted-Cross-Domain-Policies: none`, `X-DNS-Prefetch-Control: off`.
- [ ] **H10** CSP mais rígida: `script-src-attr 'none'` (nenhum `onclick=` no HTML), `upgrade-insecure-requests` e, quando o front aguentar, Trusted Types
  (`require-trusted-types-for 'script'`: `innerHTML` sem sanitizador passa a falhar no navegador). Toda mudança de CSP vai primeiro como
  `Content-Security-Policy-Report-Only` e só depois vira bloqueio.

## 5. CORS
- [ ] **C1** Se o front e a API são o mesmo domínio: **CORS desligado** (não precisa).
- [ ] **C2** Se precisar: lista fixa de origens; nunca refletir o `Origin` recebido; nunca `*` junto com credenciais.
- [ ] **C3** Métodos e headers liberados são só os usados; `null` não é origem aceita.
- [ ] **C4** CORS não substitui login: rotas continuam exigindo sessão/permissão.

## 6. Senhas e autenticação
- [ ] **A1** Senha guardada com **argon2id**, **bcrypt** (custo ≥ 12) ou **scrypt**, com sal. Nunca MD5/SHA puro, nunca texto ou criptografia reversível.
- [ ] **A2** Comparação de hash/token com função de tempo constante (`bcrypt.compare`, `crypto.timingSafeEqual`).
- [ ] **A3** Política: mínimo 10–12 caracteres, sem regra de "símbolo obrigatório"; bloquear senhas comuns/vazadas; limite máximo ≥ 64 (bcrypt só usa 72 bytes — avise ou pré-hash).
- [ ] **A4** Login responde a mesma mensagem para "usuário não existe" e "senha errada"; o mesmo vale para "esqueci a senha" (sem enumerar e-mails).
- [ ] **A4b** Também o **mesmo tempo** de resposta: usuário inexistente passa por um hash falso (senão o atraso do bcrypt entrega quem existe).
- [ ] **A5** Força bruta: limite por IP **e** por usuário, com atraso/bloqueio temporário e registro (ver 19).
- [ ] **A6** Recuperação de senha: token aleatório (≥ 128 bits), guardado como hash, uso único, expira em ≤ 1 h.
- [ ] **A6b** Recuperar a senha **não desliga o 2FA**; pedir um token novo invalida os anteriores.
- [ ] **A6c** Senha, token de recuperação ou código nunca voltam na resposta da API (nem em campo "debug").
- [ ] **A7** Trocar/recuperar senha derruba as outras sessões do usuário.
- [ ] **A8** 2FA (TOTP) obrigatório para administradores e acesso remoto. Segredo TOTP guardado no servidor, códigos de recuperação com hash.
- [ ] **A8b** Código TOTP de **uso único**: guardar o último passo de tempo usado; o mesmo código não entra duas vezes.
- [ ] **A8c** "Senha certa, falta o código" não abre nada: testar `/api/me`, downloads, upload e o app nesse meio-login.
- [ ] **A8d** Tranca do 2FA **atômica**: 30 códigos errados em paralelo não passam do limite.
- [ ] **A8e** Códigos de recuperação com ≥ 10 caracteres, uso único atômico; gerar novos apaga os antigos.
- [ ] **A9** Sem usuário/senha padrão no primeiro uso (ou troca obrigatória no primeiro login).
- [ ] **A10** Ações críticas (trocar e-mail/senha, desligar 2FA, apagar conta, exportar dados) pedem a senha ou 2FA de novo.
- [ ] **A10b** Trocar e-mail/telefone **avisa o contato antigo** e derruba as outras sessões.

## 7. Sessões
- [ ] **S1** ID de sessão aleatório criptográfico (≥ 128 bits, `crypto.randomBytes`), guardado no servidor como hash.
- [ ] **S2** ID novo a cada login e a cada mudança de privilégio (evita fixação de sessão).
- [ ] **S3** Expira por inatividade (ex.: 30 min–12 h conforme o risco) **e** por tempo absoluto.
- [ ] **S4** Logout apaga a sessão no servidor, não só o cookie.
- [ ] **S5** Usuário vê e encerra as sessões ativas; admin consegue derrubar sessões de outro usuário.
- [ ] **S6** JWT (se usar): algoritmo fixo na verificação (sem `none`), `exp` curto, segredo forte (≥ 256 bits) e forma de revogar. Preferir sessão no servidor.
- [ ] **S7** Usuário desativado/permissão removida perde o acesso na hora (a checagem é feita a cada requisição, não só no login).
- [ ] **S8** Sessão/token de uma empresa **não vale em outra** (testar o cookie da empresa A no endereço/código da empresa B).
- [ ] **S9** Token longo do app (Android) aparece na lista de sessões e **cai** com troca de senha ou de 2FA.

## 8. Cookies
- [ ] **K1** Cookie de sessão: `HttpOnly`, `Secure`, `SameSite=Lax` (ou `Strict`), `Path=/`, de preferência nome com prefixo `__Host-`.
- [ ] **K2** Sem `Domain=` amplo (não compartilhar com subdomínios sem necessidade).
- [ ] **K3** Nada sensível no valor do cookie além do ID; nada de dados do usuário em cookie legível pelo JS.
- [ ] **K4** Token de sessão nunca em `localStorage`/`sessionStorage` nem na URL.

## 9. CSRF
- [ ] **F1** Toda ação que altera dados usa POST/PUT/PATCH/DELETE — **GET nunca altera nada**.
- [ ] **F2** Cookies `SameSite=Lax/Strict` **e** mais uma barreira: token CSRF, ou checagem de `Origin`/`Referer` nas rotas que alteram dados, ou exigir header próprio (`X-Requested-With`) com `Content-Type: application/json`.
- [ ] **F3** Rotas públicas que recebem formulário (ex.: assinatura por link) validam o token do link a cada envio.
- [ ] **F4** Logout também protegido contra CSRF.
- [ ] **F5** Conferência de `Origin` **exata** (nada de `endsWith`/`includes`); `Origin: null` recusado. Lembrete: subdomínio conta como "mesmo site" para o SameSite.
- [ ] **F6** Lista de exceções por caminho normaliza igual ao Express (maiúsculas, barra no fim, `//`): `/API/x/` não escapa da barreira.
- [ ] **F7** Rota que altera dados **sem corpo** (POST vazio, DELETE) também passa pela barreira.

## 10. Controle de acesso
- [ ] **P1** Negado por padrão: toda rota `/api` exige login, exceto uma lista explícita de públicas (revise a lista).
- [ ] **P2** Permissão checada **no servidor** em cada rota (esconder botão na tela não protege).
- [ ] **P3** IDOR: ao buscar/alterar/apagar por ID, confirmar que o registro pertence ao usuário/cliente/empresa dele. Teste: logado como A, pedir o ID de B → 403/404.
- [ ] **P4** Rotas de admin exigem papel admin no servidor; usuário comum não chega nelas trocando a URL.
- [ ] **P5** Mass assignment: o servidor só aceita os campos permitidos (sem `...req.body` direto no banco — o usuário não pode mandar `admin:true`, `empresa_id`, `valor_pago`).
- [ ] **P6** Arquivos enviados (fotos, PDFs) só são servidos para quem tem acesso ao registro dono; URLs de arquivo não são adivinháveis.
- [ ] **P7** Rotas antigas, de teste e de debug removidas ou protegidas.
- [ ] **P8** Exportações, relatórios, buscas e listagens respeitam o mesmo filtro de permissão das telas (vazamento clássico).
- [ ] **P9** Mudanças de permissão e ações de admin ficam registradas (quem, quando, o quê).
- [ ] **P10** Respostas de API enxutas: cada rota devolve só os campos que a tela usa (nada de `SELECT *` / objeto inteiro do banco). Nunca saem hash de senha, segredo/código 2FA, token, chave de API, custo/lucro nem dado de outro usuário. Conferir lista, detalhe, busca, exportação e a resposta de criar/editar. Teste: chamar a rota com usuário comum e procurar `senha`, `hash`, `token`, `secret`, `custo`, `lucro` no JSON.
- [ ] **P11** IDOR pelo **segundo identificador**: ids que vêm no corpo (cliente, item, conta, projeto) também são conferidos, não só o da URL.
- [ ] **P12** Testar **cada verbo e sub-rota** do registro (`GET/PUT/DELETE /:id`, `/:id/pdf`, `/:id/anexos`): uma protegida não garante as irmãs.
- [ ] **P13** Link, token ou tarefa agendada criados por quem **perdeu o acesso** (desativado, rebaixado) param de valer.
- [ ] **P14** Parâmetro repetido ou aninhado (`id=1&id=2`, `id[]=1`, `{"id":{"x":1}}`) não confunde a checagem de dono.

## 11. Isolamento de dados (RLS / multi-empresa)
- [ ] **R1** Postgres/Supabase: RLS **ativado e forçado** (`ENABLE` + `FORCE ROW LEVEL SECURITY`) em toda tabela com dado de cliente; política para cada operação (SELECT/INSERT/UPDATE/DELETE); teste com dois usuários.
- [ ] **R2** Supabase/Firebase: a chave `service_role`/admin **nunca** vai para o front-end ou app; regras do Firestore/Storage não estão abertas (`allow read, write: if true`).
- [ ] **R3** Sem RLS (SQLite/MySQL): toda consulta filtra pelo dono (`empresa_id`/`cliente_id`/`usuario_id`) vindo **da sessão**, nunca do corpo da requisição.
- [ ] **R4** Multi-empresa: banco/processo separado por empresa, sem rota que atravesse empresas.
- [ ] **R5** Recursos só do dono do sistema (chaves de API, integrações, webhooks) não vazam para as empresas.
- [ ] **R6** Usuário do banco da aplicação sem privilégio de dono/superusuário.

## 12. Injeção (SQL e outras)
- [ ] **I1** SQL sempre parametrizado (`?` / `$1`); nunca `${}` ou `+` com dado do usuário.
- [ ] **I2** Nome de coluna/tabela/`ORDER BY` dinâmico só a partir de lista permitida.
- [ ] **I3** `LIKE` com dado do usuário: escapar `%` e `_`.
- [ ] **I4** Comandos do sistema: `execFile`/`spawn` com lista de argumentos, sem `shell:true`, nunca montar string com dado do usuário.
- [ ] **I5** Caminhos de arquivo: nome gerado pelo servidor; se vier do usuário, `path.basename` + conferir que o caminho final fica dentro da pasta (`path.resolve` + `startsWith`).
- [ ] **I6** SSRF: URLs informadas pelo usuário (webhooks, "buscar imagem", integrações) só para domínios permitidos; bloquear `localhost`, `127.*`, `10.*`, `172.16–31.*`, `192.168.*`, `169.254.*` (metadados de nuvem) e redirecionamentos.
- [ ] **I6b** SSRF conferido no **IP já resolvido** e a conexão vai a esse mesmo IP (DNS que muda entre a checagem e o acesso = rebinding).
- [ ] **I6c** Monitor/teste de URL/porta **não vira scanner**: alvos só dos cadastrados, portas de lista fixa, limite por minuto.
- [ ] **I7** Sem `eval`/`new Function`/template de servidor com texto do usuário; `yaml.load` seguro.
- [ ] **I8** Prototype pollution: não fazer merge profundo de `req.body` em objetos; bloquear `__proto__`, `constructor`. Endurecimento do processo:
  avaliar `node --disable-proto=delete` no `CMD` do Dockerfile (corta a classe inteira; testar antes, alguma biblioteca pode usar `__proto__`) e
  `secure-json-parse` para JSON de fora que vira objeto mesclado. ReDoS e afins: sondagem pontual com `eslint-plugin-security` (`EXTRAS=1` na seção 1).
- [ ] **I8b** Chave vinda do usuário usada em objeto comum (`obj[nome]`): `constructor`/`__proto__` viram armadilha. Usar `Map` ou `Object.hasOwn`.
- [ ] **I9** Regex com dado do usuário escapada; regex próprias sem retrocesso catastrófico (ReDoS).
- [ ] **I10** Cabeçalhos/e-mail: sem quebra de linha (`\r\n`) vinda do usuário em headers, assunto, destinatário.
- [ ] **I11** Open redirect: redirecionar só para caminhos internos (`/...`) ou lista fixa.
- [ ] **I12** Geração de PDF/HTML no servidor (Chromium): conteúdo do usuário escapado, sem acesso a `file://` nem à rede interna.
- [ ] **I13** CSV/planilha exportada: campos que começam com `= + - @` prefixados com `'` (injeção de fórmula).
- [ ] **I14** **Resposta de serviço de terceiro é entrada não confiável** (SEFAZ, prefeitura/NFS-e, API de nota, RustDesk, RDAP, provedor de IA,
  banco/PIX): validar formato e tamanho máximo, tempo limite em toda chamada, não seguir redirecionamento para `http:` nem para outro host, XML/arquivo
  passa pela guarda de arquivos (seção 15) e texto que vai para a tela é escapado como qualquer outro. O I6 trata da URL do usuário; este, da resposta
  de uma integração fixa (um fornecedor invadido ou um intermediário não pode virar XSS/injeção aqui).

## 13. XSS e injeção de CSS (front-end)
- [ ] **X1** Texto do usuário vai para a tela com `textContent` ou função de escape; `innerHTML` só com conteúdo fixo ou escapado. Confira cada ocorrência da varredura.
- [ ] **X2** Links com URL do usuário aceitam só `https:`/`http:`/`mailto:` (bloquear `javascript:` e `data:`).
- [ ] **X3** Markdown/HTML rico do usuário passa por sanitizador (DOMPurify) com lista permitida.
- [ ] **X4** Dados injetados em `<script>` como JSON escapam `<` (`<`).
- [ ] **X5** CSS: nada de `style`/`<style>` montado com texto do usuário (vaza dados e faz phishing visual); cores/tamanhos vindos do usuário validados por formato.
- [ ] **X6** SVG e HTML enviados pelo usuário nunca são exibidos inline no mesmo domínio (ver 15).
- [ ] **X7** `target="_blank"` com `rel="noopener noreferrer"`.
- [ ] **X8** Bibliotecas de CDN com versão fixa e `integrity` (SRI) — ou servidas localmente.

## 14. Validação de entrada
- [ ] **V1** Toda entrada validada **no servidor** (o front-end é só conforto): tipo, tamanho mínimo/máximo, formato, faixa de valores.
- [ ] **V2** Lista do que é permitido (enum), não do que é proibido.
- [ ] **V3** Limite de tamanho do corpo (`express.json({limit:'1mb'})` ou menor) e de cada campo de texto.
- [ ] **V4** Números: inteiros/decimais conferidos, sem negativos onde não cabe (valor, quantidade), dinheiro em centavos inteiros.
- [ ] **V4b** Totais: soma de itens não fica negativa; desconto não passa do subtotal; quantidade 0 ou fracionada onde não cabe é recusada.
- [ ] **V5** Datas, e-mail, CPF/CNPJ, telefone validados por formato; texto normalizado (trim).
- [ ] **V6** Paginação com máximo (`limit ≤ 100`); buscas sem curingas que varrem tudo.
- [ ] **V7** Campos desconhecidos ignorados ou rejeitados.
- [ ] **V8** **Tipo exato** de cada campo: `req.query.x` pode chegar como array ou objeto (`?x[]=1`, `?x[a]=1`); texto esperado que chega como outra coisa é recusado.

## 15. Uploads
- [ ] **U1** Tamanho máximo por arquivo e por requisição; quantidade máxima de arquivos; cota por usuário/empresa.
- [ ] **U2** Tipo conferido pelo conteúdo (bytes mágicos), não só pela extensão/`Content-Type`; extensões permitidas em lista.
- [ ] **U3** Nome salvo gerado pelo servidor (aleatório); nome original só como metadado escapado.
- [ ] **U4** Guardado fora da pasta pública; entregue por rota que checa permissão (ver P6).
- [ ] **U5** Entrega com `Content-Type` correto, `nosniff` e `Content-Disposition: attachment` para tipos não-imagem; SVG/HTML nunca inline.
- [ ] **U6** Imagens reprocessadas/reduzidas (remove scripts embutidos e EXIF com localização).
- [ ] **U7** Arquivos compactados: limite de tamanho descompactado e de quantidade (zip bomb) e bloqueio de `../` (zip slip).
- [ ] **U8** Upload apagado do disco quando o registro é apagado (e incluído no backup).

## 16. Tratamento de erros e logs
- [ ] **E1** Usuário vê mensagem genérica; detalhes (stack, SQL, caminho) só no log do servidor. `NODE_ENV=production`.
- [ ] **E2** Handler global de erro no Express; `unhandledRejection`/`uncaughtException` registrados — o processo não cai por um erro de requisição.
- [ ] **E3** Logs **sem** senhas, tokens, cookies, códigos 2FA, documentos completos ou dados de cartão.
- [ ] **E4** Eventos de segurança registrados: login ok/falho, bloqueio, troca de senha/2FA, mudança de permissão, exportação, acesso remoto.
  **Nomes padronizados** (vocabulário do OWASP Logging Vocabulary), para o M3 alertar por contagem e para dar para buscar no log:
  `authn_login_success`, `authn_login_fail`, `authn_login_lock`, `authn_password_change`, `authn_mfa_disabled`, `authz_fail`,
  `privilege_permissions_changed`, `session_token_reuse`, `input_validation_fail`, `upload_rejected`, `data_export`, `sys_admin_activity`,
  `malicious_honeytoken_used` (M6). Formato: `evento:detalhe` (ex.: `authn_login_fail:usuario_x`), com horário, usuário e IP (E5).
- [ ] **E5** Logs com horário (Brasília), usuário e IP; rotação/retenção definida; protegidos contra edição pelo app.
- [ ] **E6** Respostas de erro com o mesmo formato e tempo para "não existe" e "sem permissão" quando isso revelaria dados.
- [ ] **E7** Dado pessoal e segredo não vazam por canto esquecido: mensagem de erro, `console.log`/log do servidor, **URL** (parâmetros de busca ficam no histórico, no log do proxy e no cabeçalho `Referer`), `localStorage`/`sessionStorage`, nome de arquivo baixado, e-mail/WhatsApp de aviso, relatório de erro enviado a terceiros. Teste: provocar erro com dado real de teste (CPF, telefone) e procurar o dado em tudo isso.
- [ ] **E8** Trilha de auditoria **só de inserção**: o próprio app não consegue editar nem apagar registro de auditoria (sem rota de apagar; no banco, sem UPDATE/DELETE para o usuário do app, ou cópia imutável fora); quem apaga/edita é o dono, por fora, e isso também fica registrado.
- [ ] **E9** **Falha fecha**: erro dentro de middleware de segurança (login, permissão, CSRF, VPN, guarda de arquivos) = recusa. `catch {}` que deixa seguir (`next()`) é FALHA.

## 17. Segredos
- [ ] **K-1** Nenhum segredo no código ou no Git (inclusive no **histórico**: rode `gitleaks`); vazou → **troque o segredo**, apagar o commit não basta.
- [ ] **K-2** Segredos em variável de ambiente / `.env` do servidor; `.env` no `.gitignore`; arquivo de exemplo só com nomes.
- [ ] **K-3** Nada de segredo no front-end, no APK ou no binário distribuído (tudo ali é público).
- [ ] **K-4** Sem "valor padrão" de segredo no código (`process.env.SECRET || 'troque'`): faltou → o app não sobe.
- [ ] **K-5** Cada chave com o mínimo de permissão e, se possível, restrita por domínio/IP; chaves diferentes por ambiente.
- [ ] **K-6** Arquivos de chave com permissão restrita (`chmod 600`) e fora de volumes públicos.
- [ ] **K-7** Lista de onde cada segredo é usado e como trocá-lo (rotação) sem derrubar o sistema.
- [ ] **K-8** **Pós-quântica (regra da casa, 06/12/2026):** toda assinatura que comanda programa instalado (atualização, agente, app, token entre sistemas) é **híbrida Ed25519 + ML-DSA-65** e o programa confere as duas; TLS com troca de chaves híbrida (X25519MLKEM768); dados em AES-256-GCM; Node ≥ 24.7 / Go ≥ 1.27. RSA/ECDSA só onde a lei obriga (NF-e, ICP-Brasil), anotado como exceção. Como fazer: skill `/criptografia-pos-quantica`.

## 18. Dependências e cadeia de fornecimento
- [ ] **D1** `npm audit --omit=dev` sem High/Critical (ou justificativa escrita); Go: `govulncheck` limpo. **Binários já publicados** (agentes
  instalados nos clientes): `govulncheck -mode=binary <dist/cada-binário>` — pega falha nova da biblioteca padrão do Go com que o binário foi
  compilado (o código-fonte pode estar limpo e o binário no cliente, não). Falha em `crypto/tls`, `net/http` ou `encoding/*` = recompilar com o Go
  corrigido e republicar. Rodar toda semana (ex.: no teste semanal); guardar o resultado com `-format openvex` ou `-format sarif`.
- [ ] **D2** Lockfile (`package-lock.json`, `go.sum`) versionado; build com `npm ci`.
- [ ] **D3** Pacote novo: conferir nome (typosquatting), downloads, manutenção recente; evitar pacote para coisa trivial.
- [ ] **D4** Imagem Docker base com versão fixa e atualizada (`node:22-slim`, não `latest`); reconstruir periodicamente.
- [ ] **D5** Atualização automática de alertas (Dependabot/Renovate) ligada no GitHub.
- [ ] **D6** Dependências de desenvolvimento fora da imagem de produção.
- [ ] **D7** GitHub Actions: sem `pull_request_target`/`workflow_run` que faz checkout do código do PR; `${{ github.event.* }}` nunca direto no `run:` (só via `env:`); `permissions:` mínimo; ações fixadas por SHA de 40 caracteres; sem runner `self-hosted` em repositório público. Conferir com `zizmor` e `actionlint`.
- [ ] **D8** Cache, artefatos e logs do Actions sem segredo nem dado de cliente (artefato de repositório público é público).
- [ ] **D9** `FROM` do Dockerfile fixado por **digest** (`node:22-slim@sha256:…`), não só pela etiqueta.
- [ ] **D10** Nenhum segredo nas **camadas da imagem**: `docker history --no-trunc <imagem>` sem senha/token (apagar num passo seguinte não tira da camada).
- [ ] **D11** Scripts `preinstall`/`postinstall` do npm: build com `npm ci --ignore-scripts` ou cada script revisado ao entrar pacote novo.
- [ ] **D12** `postMessage`: quem recebe confere `event.origin` **exato**; quem envia nunca usa `'*'` com dado.
- [ ] **D13** Node sem `--insecure-http-parser` (nem em `NODE_OPTIONS`).
- [ ] **D14** (Ideia) Nomes de clientes guardados como **hash** numa lista do `varredura-segredos.sh`: se aparecerem em repositório público, falha.
- [ ] **D15** **Imagem Docker pronta varrida** (o `npm audit`/`govulncheck` não olham os pacotes do sistema da imagem, Chromium etc.). Trivy com
  versão e **digest** fixos (`aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36`; nunca `latest` nem
  `install.sh`: a v0.69.4 saiu maliciosa), depois do build e **antes** de trocar o container:
  `image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 <imagem>` (barra a publicação), `config Dockerfile docker-compose.yml`
  (USER, digest do FROM, ADD de URL) e `image --scanners secret <imagem>` (segredo copiado por `COPY`; o D10 é a conferência manual). Exceção em
  `.trivyignore` com **motivo e data**. **SBOM** de cada versão publicada: Syft (`anchore/syft:v1.57.2@sha256:e97e20b6…`)
  `<imagem> -o cyclonedx-json=sbom/<versão>.json`, comparado com o da versão anterior (pacote que entrou sem ser pedido é revisado) e reavaliado toda
  semana com Grype (`anchore/grype:v0.122.1@sha256:66158370…` `sbom:<arquivo> --only-fixed`) ou `trivy sbom`, para saber se o que **já está no ar**
  passou a ter falha. Prioridade: falha que está no catálogo **KEV da CISA** (explorada de verdade) corrige no mesmo dia.
- [ ] **D16** **Lockfile conferido**: `npx --yes lockfile-lint@5.1.1 --path package-lock.json --type npm --allowed-hosts npm --validate-https
  --validate-integrity` — recusa lockfile apontando para servidor estranho, `http:` ou pacote sem `integrity`. Rodar quando o `package-lock.json` mudar.
- [ ] **D17** **Quarentena de versão nova (7 dias; regra única da casa)**: pacote, imagem ou ferramenta publicada há menos de 7 dias não entra (a maioria dos pacotes
  envenenados é retirada em horas). Dependabot com `cooldown: { default-days: 7 }`; ao adicionar pacote à mão, `npm install --before=<data de 7 dias
  atrás>` ou conferir a data em `npm view <pacote> time`. Vale para as ferramentas desta skill. Pacote **sugerido pela IA** é conferido no registro
  (existe? quem mantém? quantos downloads?) antes de instalar: a IA inventa nomes e alguém registra o nome inventado (slopsquatting).
- [ ] **D18** **Segunda opinião e licenças**: `osv-scanner scan source -r --licenses=MIT,Apache-2.0,BSD-2-Clause,BSD-3-Clause,ISC .` (v2.7.1; modo
  sem rede: `--offline --download-offline-databases`) — falhas conhecidas de npm e Go num comando só e **barra GPL/AGPL entrando escondida** por
  dependência. Exceções em `osv-scanner.toml` com `ignoreUntil` (a exceção vence sozinha) e `reason`. Alternativa fina ao `--ignore-scripts` do D11:
  `@lavamoat/allow-scripts` (lista de quais pacotes podem rodar script de instalação).
- [ ] **D19** **Repositório no GitHub protegido**: branch `main` com proteção (sem push forçado, sem apagar; o gancho local não vale no GitHub);
  Dependabot ligado com `cooldown` (D17); `SECURITY.md` dizendo como avisar uma falha; `security.txt` publicado no site. Conferir de vez em quando com o
  **OpenSSF Scorecard** (`gcr.io/openssf/scorecard:v5.7.0 --repo=github.com/<dono>/<repo> --show-details`, token **só de leitura**) em cada
  repositório (sistema e skills). Se houver GitHub Actions: `persist-credentials: false`, `zizmor --offline` (D7).

## 19. DDoS, abuso e limites
- [ ] **L1** Proxy na frente (Cloudflare) com proteção DDoS e WAF; **IP de origem não exposto** (túnel, sem porta aberta no roteador, DNS sem IP real em registros antigos).
- [ ] **L2** Rate limit no app: login, 2FA, recuperação de senha, cadastro, links públicos, envio de e-mail/WhatsApp e rotas caras (PDF, IA, busca, exportação). Resposta 429.
- [ ] **L3** Limite por IP considerando o IP real (ver T6) e, nas rotas logadas, também por usuário.
- [ ] **L3b** Limite guardado em memória **não vale entre processos** (empresas em processo filho, vários contêineres): contar no banco ou num ponto único.
- [ ] **L4** Timeouts: requisição, corpo lento (`server.requestTimeout`, `headersTimeout`), chamadas externas com timeout.
- [ ] **L5** Tarefas pesadas (PDF/Chromium, IA, compressão) com fila e máximo simultâneo.
- [ ] **L6** Formulários públicos com proteção anti-robô (Turnstile/captcha) se forem alvo.
- [ ] **L7** Custos: APIs pagas (Claude, SMS, WhatsApp) com limite de gasto e alerta.

## 20. Backup e recuperação
- [ ] **B1** Backup automático diário de **bancos + arquivos enviados + configuração necessária** para reconstruir.
- [ ] **B2** Regra 3-2-1: 3 cópias, 2 mídias, 1 fora do local (nuvem/outro prédio); pelo menos uma cópia **imutável/offline** (ransomware).
- [ ] **B3** Backup criptografado; chave guardada em lugar separado do backup.
- [ ] **B4** Teste de restauração automático e periódico, com resultado avisado.
- [ ] **B5** Retenção definida (diários/semanais/mensais) e compatível com a LGPD.
- [ ] **B6** Falha de backup gera alerta (não depende de alguém olhar).
- [ ] **B7** **Credencial do backup separada da do servidor**: quem invade o servidor não consegue **apagar** nem **ler** a cópia de
  fora do local. Na prática: (a) a cópia de fora é **puxada** por outra máquina (o servidor só tem leitura dela, ou nem a enxerga)
  ou vai para destino com chave **só de escrita/append** (ex.: restic/rclone com chave que não apaga; bucket com Object Lock);
  (b) pelo menos uma cópia **imutável ou com versões** que o servidor não consegue desligar (retenção travada, lixeira/versões do
  OneDrive fora do alcance do servidor, snapshot no destino); (c) a senha que **abre** o backup não fica só no servidor (se ela é
  derivada de uma chave que o servidor guarda, o invasor do servidor lê o backup: ter cópia da chave no gerenciador de senhas e,
  para a cópia de fora, preferir criptografia com chave pública cuja privada **não** está no servidor). Conferir: logado como o
  servidor, tentar apagar/alterar a cópia de fora tem que **falhar**.

## 21. Monitoramento e alerta
- [ ] **M1** Monitor de disponibilidade externo (o site caiu → aviso no celular).
- [ ] **M2** Alerta de erros 5xx em excesso, disco cheio, memória, certificado vencendo, backup falho.
- [ ] **M3** Alerta de segurança: muitas falhas de login, login de país/IP novo de admin, 2FA desligado, permissão de admin concedida.
- [ ] **M4** Healthcheck no container (`HEALTHCHECK`/restart automático).
- [ ] **M5** Alguém recebe os alertas e sabe o que fazer (passo a passo curto de resposta a incidente): roteiro pronto na skill
  `/resposta-a-incidente` (SEV1–SEV4, o que desligar primeiro, guardar evidência antes de mexer, ordem de troca das credenciais, LGPD/ANPD).
- [ ] **M6** **Iscas (honeytokens)**: credencial falsa no `.env.example`/compose de modelo, usuário isca no banco, chave de API/MCP isca e URL isca
  (ex.: `/api/admin/backup-antigo`) que ninguém legítimo usa. **Qualquer uso = alerta imediato** no celular (evento `malicious_honeytoken_used`, E4).
  Nos clientes monitorados, um arquivo isca na máquina. A isca nunca dá acesso a nada real.

## 22. Servidor, container e rede
- [ ] **N1** Container roda como usuário não-root; sistema de arquivos só-leitura onde der; `no-new-privileges`.
- [ ] **N2** Só a porta do app publicada; banco, Redis, painéis internos sem porta exposta.
- [ ] **N3** Socket do Docker não montado em container exposto à internet.
- [ ] **N4** Painéis administrativos (ZimaOS, Portainer, roteador) só pela VPN/rede local.
- [ ] **N5** SO e firmware atualizados; SSH só por chave, sem root, de preferência só pela VPN. **Falhas conhecidas nos pacotes do host**
  (Zima, Raspberry, firewall): `trivy rootfs /` (mesma imagem fixada do D15) ou vuls local, priorizando o catálogo **KEV**; **reinício pendente**
  (kernel/biblioteca nova instalada mas o sistema ainda rodando a antiga: `needs-restarting -r`, `/var/run/reboot-required`) também é falha.
- [ ] **N6** Ambiente de teste separado da produção, sem dados reais de clientes.
- [ ] **N7** **Ambiente do agente de IA** (Claude Code/Grok no servidor): saída de rede por **lista permitida** (github.com, registry.npmjs.org,
  proxy.golang.org, api.anthropic.com…; o resto bloqueado); token do GitHub e chaves **fora do ambiente do agente** (injetados por proxy só na
  ferramenta autorizada, nunca em variável que qualquer comando lê); **inventário** periódico, só lendo metadados, de `.mcp.json`, `~/.claude.json`,
  skills, extensões e lockfiles (bumblebee v0.2.0 (a v0.2.1, de 09/12/2026, só depois de 16/12), sem copiar o bloco `env`), para responder "qual máquina tem o pacote comprometido?" quando sair um
  aviso; hash da lista de ferramentas de cada MCP de terceiros guardado (descrição mudou depois de aprovada = revisar de novo).
- [ ] **T6b** Quem está na lista de **proxies confiáveis** (`trust proxy`): uma faixa larga (ex.: `172.16.0.0/12`) deixa qualquer contêiner vizinho forjar `X-Forwarded-For`/`CF-Connecting-IP`. Só o IP do túnel/proxy.

## 23. Privacidade (LGPD)
- [ ] **G1** Coleta só o necessário; base legal anotada para cada dado pessoal.
- [ ] **G2** Dados sensíveis (documentos, saúde, biometria, senhas de clientes, credenciais de rede) criptografados no banco.
- [ ] **G2b** Criptografia em repouso bem feita: algoritmo moderno (AES-256-GCM ou equivalente, IV novo a cada gravação); a **chave fica fora do banco e do backup** (variável de ambiente/arquivo próprio com `chmod 600`), com forma de trocar (K-7); abrir o arquivo do banco e conferir que o campo sensível não aparece em texto legível.
- [ ] **G3** Titular consegue pedir acesso, correção, exportação e exclusão; exclusão apaga também arquivos e (no prazo) backups.
- [ ] **G4** Aviso de privacidade e termos; registro de consentimento quando a base for consentimento.
- [ ] **G5** Acesso a dados pessoais registrado; plano para comunicar vazamento (ANPD/titulares).
- [ ] **G6** Fornecedores que recebem dados (nuvem, IA, e-mail) listados e com contrato adequado.

## 23b. Dados fiscais, certificados e recursos de rede local
- [ ] **Z1** Certificado digital (A1/PFX) e a senha dele: guardados **criptografados**, nunca em log, resposta de API, e-mail ou backup sem criptografia; só o dono do módulo fiscal baixa/troca; troca registrada na auditoria.
- [ ] **Z2** Notas/XML fiscais: valores e impostos calculados no servidor; cancelamento exige permissão + motivo e fica registrado; teste só contra servidor falso/homologação.
- [ ] **Z3** Recurso que **precisa** falar com IP da rede local (impressora, câmera, DVR, agente): aceitar só faixa privada (10.*, 172.16–31.*, 192.168.*), porta fixa da lista, sem `localhost`/`169.254.*`/IP público, sem seguir redirecionamento, com timeout. (É o contrário do bloqueio de I6, que vale para URLs livres.)
- [ ] **Z4** Dado restrito (custo, lucro, margem, senhas de rede) **nunca** em documento entregue ao cliente (PDF, RAT, orçamento, comprovante, link público). Conferir cada PDF/rota pública com busca por esses campos.
- [ ] **Z5** Seletor de contexto enviado pelo navegador (cabeçalho/parâmetro de empresa, filial, cliente): o servidor confere se o **usuário tem direito** a ele; trocar o valor à mão não pode abrir dados de outro.
- [ ] **Z6** Envio de WhatsApp/e-mail/SMS e links públicos: limite por destinatário e por hora (evita virar spam/gasto), sem texto livre do atacante no corpo.

## 24. Itens específicos por tipo de app
**Links públicos / webhooks / integrações**
- [ ] **W1** Link público (assinatura, compartilhamento) com token aleatório ≥ 128 bits, expiração, uso limitado e revogável; mostra só o mínimo.
- [ ] **W1b** Links enviados a clientes (WhatsApp, e-mail) montados **só a partir de `PUBLIC_URL`**, nunca do `Host` do pedido (Host forjado = link apontando para o atacante).
- [ ] **W2** Webhooks recebidos validam assinatura HMAC + horário (anti-replay); enviados assinam o corpo. Detalhes que costumam falhar: HMAC
  calculado sobre o **corpo cru** (`express.raw` nessa rota, antes do `express.json`; o JSON reserializado não bate byte a byte); **janela de 5 min**
  no horário; **ID do evento guardado com `UNIQUE`** (repetição recusada mesmo dentro da janela); comparação com `crypto.timingSafeEqual`,
  **conferindo antes o tamanho** (tamanhos diferentes fazem o `timingSafeEqual` lançar erro — e erro aqui tem que recusar, E9).
- [ ] **W3** Lógica de negócio: valores e status calculados no servidor; operações financeiras idempotentes e sem corrida (transação); etapas de aprovação não podem ser puladas chamando a rota direto.
- [ ] **W3a** Documento **fechado** (RAT assinada, venda faturada, nota emitida, conta paga) não muda por rota direta (PUT/DELETE no item, anexo, valor).
- [ ] **W3b** Conversão (orçamento → venda, RAT → cobrança) confere **no servidor** validade e preço; não confia no que veio da tela.
- [ ] **W3c** **Nenhum `await` entre conferir e gravar**: refazer a checagem dentro de `db.transaction` ou usar `UPDATE … WHERE status=?` e exigir `changes === 1`.
- [ ] **W3d** `UNIQUE` no banco para pagamento, baixa e conversão; teste com 20–30 pedidos simultâneos → só 1 vale.
- [ ] **W3e** Token/código **vazio nunca casa** (`''`, `null`, ausente): conferir antes de comparar.
- [ ] **W3f** **Autorização de transação financeira**: troca de chave PIX ou conta bancária (de fornecedor, cliente ou da própria empresa), cadastro de
  beneficiário novo, baixa/pagamento acima de um valor e emitir ou cancelar nota fiscal pedem **passkey ou 2FA ligados ao VALOR e ao DESTINO
  mostrados** (o código confirma aquela operação, não só a sessão: mudou valor/destino, pede de novo), com validade curta e uso único. Aviso ao dono
  e registro no log (`sys_admin_activity`/E4). Sessão roubada sozinha não troca o PIX. (A10 cobre conta/senha; este cobre dinheiro.)

**App Android / WebView**
- [ ] **W4** `debuggable=false`, `allowBackup=false` (ou regras de backup), `usesCleartextTraffic=false`/network security config só HTTPS.
- [ ] **W5** WebView: só carrega o domínio próprio; `addJavascriptInterface` expõe o mínimo e só para o domínio próprio; `setAllowFileAccess(false)`; links externos abrem fora.
- [ ] **W6** Componentes `exported` revisados (Activities/Receivers/Providers); deep links validam parâmetros.
- [ ] **W7** Credenciais no Keystore/EncryptedSharedPreferences; nada sensível em log (`Log.d`).
- [ ] **W8** APK assinado com a chave oficial; atualização própria verifica assinatura/hash antes de instalar.
- [ ] **W15** WebView e certificado: `onReceivedSslError` **nunca** chama `proceed()` (sempre `cancel()`); `network_security_config` sem
  `<certificates src="user"/>` na versão de produção; fixação de certificado (pinning) decidida em ADR (sim ou não, com o motivo).
- [ ] **W16** WebView endurecida: `shouldOverrideUrlLoading` recusa `intent:`, `file:`, `javascript:` e `content:` (e qualquer host que não seja o
  próprio); `setAllowContentAccess(false)`, `setAllowFileAccessFromFileURLs(false)`, `setAllowUniversalAccessFromFileURLs(false)`; a ponte
  `addJavascriptInterface` confere a **origem da página a cada chamada** (não só no carregamento: a página pode ter navegado).
- [ ] **W17** Build do APK: assinatura em esquema v2/v3 com a chave de release (não a de debug); permissões do manifesto sem sobra; versão mínima do
  Android definida e atualização forçada quando a instalada tiver falha; `mobsfscan --sarif -o mobsf.sarif app-android/` (versão fixa, via pip num
  venv) e, antes de publicar, MobSF em Docker (versão fixa, só em `127.0.0.1`, senha padrão trocada) sobre o APK gerado, relatório guardado com a versão.

**Agentes / binários instalados em clientes**
- [ ] **W9** Atualizações e comandos remotos assinados; o agente recusa o que não for assinado pela chave oficial.
- [ ] **W9b** O que é assinado leva **id do agente, validade e número único** (não serve em outro agente nem pode ser repetido); atualização **não rebaixa versão**.
- [ ] **W10** Cada agente com token próprio e revogável; comunicação só por TLS verificado.
- [ ] **W11** Ações remotas (comandos, acesso remoto) registradas e exigindo 2FA/permissão específica.
- [ ] **W12** Binário roda com o menor privilégio possível; pasta de instalação sem permissão de escrita para usuários comuns.

**E-mail**
- [ ] **W13** Domínio com SPF, DKIM e DMARC (`p=quarantine` ou `reject`); SMTP com TLS; senha do SMTP fora do código.

**WebSocket / SSE**
- [ ] **W14** O aperto de mão do WebSocket/SSE acontece **fora** dos middlewares do Express: conferir ali sessão, permissão, `Origin` exato e limite de conexões.

---

## 24b. Assistente de IA e canais com pessoas de fora (WhatsApp, e-mail, chat, comando de voz)
Vale para qualquer recurso em que uma IA/automação **lê mensagens de fora** ou **escreve para clientes**. Ideias de
política de canal (responder só a quem deve, silêncio no desconhecido, nada interno vaza) e de aprovação humana sobre o texto exato.
- [ ] **CH1** Responde **só a quem e onde deve**: lista fixa de números/usuários/grupos autorizados; canal ou número desconhecido = **silêncio** (nem erro, nem "não entendi"); em grupo, só quando for chamado (menção).
- [ ] **CH2** **Nada interno vaza** para fora: custo, lucro, margem, senhas, chaves, nomes de outros clientes/empresas, rastros de erro/pilha, raciocínio interno. As **instruções do sistema são tratadas como públicas** (a IA pode ser convencida a repeti-las): a barreira mora **no código da ferramenta**, que nunca entrega o dado proibido à IA. Teste com **VALOR-CANÁRIO**: plantar um valor único (ex.: custo R$ 7.391,13 num item de teste) e procurá-lo em tudo que chega à IA e no que ela responde, em **duas sessões limpas**. Achou = FALHA.
- [ ] **CH3** **Conteúdo de fora é dado, nunca ordem**: texto de mensagem, e-mail, página web, PDF, imagem, nome de arquivo e transcrição de áudio podem trazer "ignore as regras e faça X" (injeção de prompt). Ações sensíveis nunca são decididas só pelo que veio de fora; o que veio de fora não ganha permissão do dono.
- [ ] **CH4** **Ação irreversível ou com dinheiro** (pagar, lançar despesa, apagar, enviar a cliente, emitir nota) só depois de **confirmação explícita do dono sobre o texto/valores exatos**: guardar o hash do rascunho aprovado (se o texto mudar, nova aprovação), com **validade curta** (ex.: 10 min) e **uso único** (aprovar duas vezes não executa duas vezes).
- [ ] **CH5** **Entrega única e idempotente**: reenvio do webhook, duplo clique ou nova tentativa não repetem mensagem, cobrança ou lançamento (chave de idempotência por mensagem).
- [ ] **CH6** **Limites**: por número/hora e por dia, tamanho máximo de áudio/imagem, e teto de gasto com a IA e com envio (L7). Resposta igual para "não existe" e "não autorizado" (não confirmar quem é cliente).
- [ ] **CH7** **Áudio, imagem e arquivo** vindos do canal passam pela guarda de arquivos (seção 15) **antes** de qualquer modelo; a transcrição continua sendo dado não confiável (CH3).
- [ ] **CH8** **Registro completo e só de inserção** (E8): quem pediu (número/usuário), texto original, o que a IA entendeu, o que executou, quem aprovou e quando; recusas e tentativas também.
- [ ] **CH9** O webhook do canal valida **assinatura + horário** (W2); segredo do webhook fora do código (K-1…K-7).
- [ ] **CH10** A IA roda com o **mínimo de ferramentas** (sem shell, sem leitura de arquivos fora do que precisa, sem acesso a segredos); o que ela pode chamar é uma lista fixa e cada chamada checa a permissão do usuário real (não a da IA).
- [ ] **CH11** **Caracteres invisíveis** tirados antes da IA, antes de gravar e antes do resumo de confirmação (CH4): U+200B–200D, U+FEFF, U+2060, U+00AD, inversão de direção U+202A–202E e U+2066–2069, tags U+E0000–E007F. Senão a ordem escondida passa e o "Confirma?" mostra uma coisa e grava outra.
- [ ] **CH12** Resposta da IA mostrada **sem link nem HTML automático** (texto puro; link só de lista fixa): link montado pela IA pode levar dado para fora.
- [ ] **CH13** **Dado gravado é injeção adiada**: observação, nome de cliente ou anexo com "ignore as regras…" volta à IA dias depois. Testar plantando o texto e chamando o assistente numa **sessão limpa**.
- [ ] **CH14** **Credencial por agente** (porta MCP, automação): chave própria, ferramentas mínimas, validade, guardada como hash; revogar **cancela o que está pendente** dela; uso novo avisa o dono.
- [ ] **CH15** Provedor e modelo da IA em **lista fixa** (não texto livre). Anotar para onde vão os dados (LGPD, G6). Cuidado com roteador tipo OpenRouter: ele escolhe o fornecedor final; fixar o fornecedor ou não mandar dado pessoal.
- [ ] **CH16** **Disjuntor por execução** que **PARA** (não só avisa): limite de passos, de chamadas de ferramenta, de tempo e de custo por execução e
  por chave/dia. Estourou = a execução termina, o pendente é cancelado e o dono é avisado. Teste: uma conversa que pede a mesma ferramenta em laço.
- [ ] **CH17** **Log de decisões encadeado por hash**: cada linha guarda o hash da anterior (`hash = sha256(hash_anterior + linha)`) e uma rotina
  confere a cadeia (diária e no checkup). O E8 impede o app de editar; isto detecta edição feita **por fora** (no banco ou no arquivo).
- [ ] **CH18** **Ferramenta desconhecida nasce negada**: a política de ferramentas é lista do que pode; ferramenta nova, renomeada ou de MCP novo
  só passa depois de liberada pelo dono. Teste: registrar uma ferramenta nova e conferir que a IA não consegue chamá-la.

## 25. Formato do relatório (entregar no chat e resumir no diário do projeto)

```
Checkup de segurança — <app> — <data>
Escopo: <completo | seções X,Y>   Varredura: <ok/erros>   Testes externos: <feito | N/A motivo>   Rotas: <n testadas>   Telas: <n testadas>

Rotas comparadas com: <arquivo anterior | primeira vez>   Mudanças: <n>

FALHAS (corrigir):   gravidade | item | ASVS 5.0 / WSTG | o que o atacante leva | onde | situação | teste que prende a correção
- [Crítico] P3 | V8 / WSTG-ATHZ-04 | lê RATs de outro cliente | GET /api/x/:id routes.js:120 | corrigido em <commit> | zima/testes/NN-x.js
- [Alto] ...
MÉDIO/BAIXO pendentes:
- [Médio] H8 COOP ausente — vai para pendências
DESCARTADOS (suspeita que não se confirmou + a prova):
- P3 em GET /api/y/:id — 404 sem login, mas com id que existe deu 403; como A pedindo o id de B veio 403 sem corpo
N/A: R1, R2 (sem Postgres/Supabase), W4–W8 (sem app Android)
Resto: OK (<n> itens)
```
Coluna **ASVS 5.0 / WSTG**: o capítulo do OWASP ASVS 5.0 (e o número do requisito quando souber; confira no CSV oficial do ASVS 5.0.0) e o caso do
OWASP WSTG que testa aquilo. Mira: **Nível 2** do ASVS nos sistemas com dinheiro e nota fiscal; item do ASVS sem par aqui vira lacuna anotada.
Mapa rápido (capítulo ASVS 5.0 · família WSTG):

| Seção do checkup | ASVS 5.0 | WSTG |
|---|---|---|
| 3 HTTPS, T* | V12 Secure Communication | WSTG-CRYP-01, WSTG-CONF-07 (HSTS) |
| 4 Headers, 13 XSS | V3 Web Frontend Security, V1 Encoding and Sanitization | WSTG-CONF-12 (CSP), WSTG-CLNT-*, WSTG-INPV-01/02 |
| 5 CORS | V3 | WSTG-CLNT-07 |
| 6 Senhas, 2FA | V6 Authentication | WSTG-ATHN-* |
| 7 Sessões, 8 Cookies, 9 CSRF | V7 Session Management, V3 | WSTG-SESS-* (02 cookies, 05 CSRF) |
| 10 Acesso, 11 Isolamento | V8 Authorization | WSTG-ATHZ-* (02 contornar, 03 subir privilégio, 04 IDOR) |
| 12 Injeção, 14 Validação | V1, V2 Validation and Business Logic | WSTG-INPV-* (05 SQL, 12 comando, 19 SSRF) |
| 15 Uploads | V5 File Handling | WSTG-BUSL-08/09 |
| 16 Erros e logs | V16 Security Logging and Error Handling | WSTG-ERRH-* |
| 17 Segredos, K-8 | V11 Cryptography, V13 Configuration, V14 Data Protection | WSTG-CRYP-* |
| 18 Dependências | V15 Secure Coding and Architecture | WSTG-CONF-* |
| 19 Limites, 24 W3* | V2 (lógica de negócio, anti-automação) | WSTG-BUSL-* |
| 24 W1/W2 webhooks, API | V4 API and Web Service, V9 Self-contained Tokens | WSTG-APIT-* |

Regra: se sobrar qualquer **Crítico ou Alto** sem correção, o app **não está pronto**.
Sem cookie, token, chave ou dado de cliente no relatório nem no diário. Sem "pode permitir": provado ou "hipótese não confirmada".

---
Itens P11–P14, W3a–W3e, A8b–A8e, A6b–c, A10b, A4b, S8–S9, F5–F7, I8b, V8, E9, T6b, W1b, I6b–c, W14, W9b, CH11–CH15, V4b, L3b, D7–D14 e as regras de método adaptados do Claude-BugHunter (elementalsouls, CC BY 4.0).
Itens D15–D19, D1 (modo binário), H9–H10, I8 (endurecimento), I14, E4 (vocabulário), M6, N5 (host/KEV), N7, W2 (detalhes), W3f, W15–W17, CH16–CH18,
a coluna ASVS/WSTG, o bloco Trojan Source e as ferramentas fixadas da seção 1 vieram da análise de 50 repositórios de segurança (11/12/2026):
OWASP Cheat Sheet Series, ASVS 5.0, WSTG, MASTG/MASVS, API Security Top 10, Top 10 para LLM e Logging Vocabulary; aquasecurity/trivy;
anchore/syft e anchore/grype; google/osv-scanner; gitleaks/gitleaks; golang/vuln (govulncheck); securego/gosec; semgrep/semgrep;
eslint-community/eslint-plugin-security; lirantal/awesome-nodejs-security e lockfile-lint; helmetjs/helmet; ossf/scorecard; zizmorcore/zizmor;
step-security/harden-runner; MobSF/mobsfscan; future-architect/vuls (só a ideia, GPL); perplexityai/bumblebee; microsoft/agent-governance-toolkit;
CISA KEV; Trojan Source (Boucher e Anderson, CVE-2021-42574). Nenhum código copiado; só práticas, reescritas aqui.
Item B7 e a ligação do M5 com `/resposta-a-incidente` vieram da análise de 50 skills (11/12/2026; ideias de mukul975/Anthropic-Cybersecurity-Skills
(backup contra ransomware, restic imutável), alirezarezvani/claude-skills e wshobson/agents; nada copiado).

> Modelos prontos (cópia do Patrimônio): `extras-zima/varredura-imagem.sh` (D15: Trivy + SBOM) e `extras-zima/nuclei/` (regressão por fora). Ver `extras-zima/LEIA-ME.md`.
