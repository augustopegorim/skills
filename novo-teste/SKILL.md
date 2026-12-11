---
name: novo-teste
description: Cria um teste novo (API e/ou tela, inclusive em tamanho de celular) para o Patrimônio seguindo o padrão de zima/testes, com as lições já aprendidas. Use ao terminar qualquer funcionalidade ou tela nova.
---

# Novo teste do Patrimônio

Os testes ficam em `zima/testes/NN-assunto.js` (próximo número livre: `ls zima/testes | tail`). Rodam dentro de um contêiner descartável com cópia do banco real, **nunca na produção**.

**Como rodar:** só o seu — `zima/teste-completo.sh "NN-assunto"` (filtro por parte do nome; pula as etapas de unidade). Bateria inteira — `zima/teste-semanal.sh --sem-enviar` em segundo plano (cerca de 9 min). Comando `docker run/exec` direto não é liberado: use os scripts.

**Modelo:** `modelo-teste.js` (nesta pasta) — copie e adapte. Ele já traz `req/ok/ca/ct/run/wait` de `lib.js`, o `goto` correto e a conferência de rolagem lateral.

Regras que valem a pena lembrar (cada uma já deu trabalho):
- Texto de cada `ok(...)` em português, dizendo **o efeito** ("tocar no bloco abre o Financeiro na aba Despesas"), não o código.
- Mudar só o `#` da URL **não recarrega** a tela: use `pg.goto(...)` seguido de `pg.reload(...)`.
- O servidor de teste é construído **no início** da bateria: edições feitas durante a rodada não entram nela.
- Celular: `setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true })`. Rolagem lateral: compare `document.documentElement.scrollWidth` com **392** (não com `innerWidth`, que se amplia sozinho).
- `innerText` de `<input>` é vazio: leia `.value`. Tela que depende de dado: crie pela API antes (cliente, chamado, produto…).
- Usuários prontos: `ca` (administrador) e `ct` (técnico sem Estoque/Projetos/Financeiro): use o técnico para provar que a permissão barra.
- Fotos de tela: salve em `/tmp/shots` (aparecem depois em `/tmp/pat-shots`) e olhe com Read.
- Se a tela é nova, inclua-a na lista de `zima/testes/88-telas-celular.js` (varredura em 390 px).
- Custo/lucro: sempre teste que **não** aparecem em PDF, RAT, orçamento ou link público.
- Rodando junto com outra sessão: `teste-completo.sh --resumo` grava sempre no mesmo `/tmp/teste-completo-ultimo.log` e a cópia do banco passa por uma pasta única no contêiner de produção. Se der "a MASTER_KEY não confere" logo ao abrir o banco, é outra rodada ao mesmo tempo: espere `docker ps | grep pat-teste-completo` esvaziar e rode de novo (sem `--resumo`, com a saída num arquivo seu).

## Matriz de autorização (rota ou módulo novo)

Toda rota nova entra numa **matriz papel × rota → status** que vira teste de regressão (OWASP "Authorization Regression Testing"):
modelo em **`modelo-matriz.js`** (nesta pasta); exemplo completo em `zima/testes/212-matriz-autorizacao.js` — acrescente ali uma linha
por rota importante nova, ou copie o modelo para um teste do módulo.
- Papéis: sem login, administrador (`ca`), os modelos prontos de `perms.js` (`PRESETS.tecnico`, `PRESETS.consulta`, `escritorio`…) e um
  sob medida quando a regra depende de dois módulos (ex.: Vendas **sem** Estoque = não vê custo). Usuário desativado com sessão aberta = 401.
- Célula proibida espera **401/403/404** e **o dado não muda** (confira no banco depois); célula permitida espera **2xx** (senão o teste
  "passa" porque tudo quebrou). Rode os proibidos antes dos permitidos e **não** chame apagar com quem pode apagar.
- Respostas 2xx dos papéis sem privilégio: nenhuma chave de segredo (password, cred_pass, totp_secret, hash, secret) e, sem Estoque,
  nenhuma de custo (cost, unit_cost, profit, margin); procure também o **valor** canário (ex.: custo 1777,33) no texto. Tenha o
  **controle positivo**: o administrador recebe o campo na mesma rota.
- Ids: teste também o vizinho (n-1, n+1) e um inexistente — o proibido dá o mesmo 403, sem revelar se o registro existe.
- Duas empresas (`empresas.js`, ADR 0005): o cabeçalho `X-Empresa` só **filtra** (a lista com a empresa 2 não traz documento da 1) e
  **não abre** módulo que o papel não tem. Não é isolamento: isolamento total é o das empresas independentes (`tenants.js`).
- Fora dos testes, o passeio por **todas** as rotas com vários papéis é o `rotas.js` do `/checkup-seguranca`
  (`--papel="tecnico:sid=…" --matriz --gravar-esperada/--esperada --campos-proibidos --outra-empresa`).
