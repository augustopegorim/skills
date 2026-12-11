---
name: novo-sistema
description: Começa ou reorganiza um sistema do Augusto (Balanço, Midermato, Lunamar, Armazém, Vidraçaria e os próximos) já no formato em que a IA trabalha bem — AGENTS.md que só roteia, diário, mapa do código com "se mudar isto, mexe em", decisões (ADR), contrato por pasta, modelos e conferências automáticas desde o dia 1. Use ao ouvir "sistema novo", "começar o projeto", "organizar o repositório para a IA", "estrutura do Balanço" (ou de outro sistema), "arrumar a documentação para o Claude/Grok".
---

# Sistema novo (ou reorganizado) no formato que a IA entende

**Para quê:** cada sessão da IA começa sem memória. O que ela acha nos primeiros arquivos decide se ela trabalha
bem ou se perde. Este é o método do Patrimônio (que já funciona) somado ao método ICM do icm-architect
(ver `ORIGEM.md`): **a estrutura de pastas e alguns arquivos curtos fazem o papel de "manual"**.

Fale com o Augusto em português simples, sobre o efeito ("a IA passa a saber onde fica o financeiro"),
não sobre código. Decida o que dá para decidir; pergunte só o que só ele sabe (ver "Perguntas" no fim).

## Regras que valem em tudo (do ICM)

- **Uma casa por fato.** Cada informação mora num lugar só; nos outros, um link. Cópia apodrece.
- **A entrada só roteia.** `AGENTS.md` diz onde está cada coisa e as regras que nunca se quebram; o conteúdo mora nos `docs/`.
- **Cada etapa termina numa conferência**: um teste, um script ou uma pessoa olhando. Sem conferência, não está pronto.
- **Não criar pasta para etapa que ainda não existe.** Três pastas de verdade valem mais que sete imaginadas.
- **Copiar de um modelo, não começar do zero** (`_templates/`).
- **Onde o ICM não serve:** a arquitetura do servidor (vários usuários ao mesmo tempo, tempo real, banco) continua
  sendo código normal (Express, banco, filas). O ICM vale para a **documentação e o contexto que a IA lê**.

## Modo: sistema novo ou já existente?

- **Novo:** siga os passos 1 a 7 em ordem, copiando de `modelos/`.
- **Já existe (reorganizar):** primeiro **inventário, sem mover nada**: liste as pastas, o que cada uma faz e
  **quem aponta para cada arquivo** (inclusive de FORA do repositório: `docker-compose`, scripts do Zima, agendamentos,
  app Android, outros sistemas). Mostre ao Augusto o plano (caminho antigo → novo) e só mova com o OK dele:
  copie, confira, depois apague o antigo. Arquivo `CLAUDE.md` grande vira conteúdo dos `docs/` + a linha `@AGENTS.md`.

## O que montar no dia 1

### 1. `AGENTS.md` na raiz + `CLAUDE.md` de uma linha
Modelo: `modelos/AGENTS.md` (até ~60 linhas). Só quatro coisas: **o que é o sistema**, **onde está cada coisa**
(tabela de rotas: "para mexer em X, leia Y"), **regras que nunca se quebram**, **fluxo de trabalho**.
`CLAUDE.md` = só `@AGENTS.md` (`modelos/CLAUDE.md`). Assim Claude, Grok, Codex e outras IAs leem **as mesmas regras**.
Gemini: `GEMINI.md` com `@./AGENTS.md`. Outra ferramenta: arquivo dizendo "Leia AGENTS.md primeiro". Nunca uma segunda cópia.
Por quê: o Patrimônio aprendeu que `CLAUDE.md` pesado custa caro em toda sessão; o mapa detalhado foi para `docs/`.

### 2. `docs/ESTADO-DO-SISTEMA.md` (o diário)
Modelo: `modelos/ESTADO-DO-SISTEMA.md`. Uma seção por dia, **mais nova em cima**: pedido, feito, testes, pendências.
A IA lê o topo no começo de cada sessão. Ao gravar, confira que a seção nova entrou **logo abaixo do cabeçalho**
e que as seções antigas continuam lá (no Patrimônio, uma substituição sem conferir já apagou 5 seções).

### 3. `docs/MAPA-DO-CODIGO.md`
Modelo: `modelos/MAPA-DO-CODIGO.md`. Por módulo: **o que faz**, **"Se mudar isto → mexe em / não mexe em"**
(o que quebra junto e o que parece ligado mas não é), **quem aponta para ele de fora do repositório** e a situação:
- **vivo**: em uso; é contra ele que se programa;
- **sobra**: ainda existe, mas não é mais o caminho principal (só mexer se o pedido for sobre ele);
- **fantasma**: citado ou com arquivo, mas não ligado a nada (não programar contra ele).
Módulo novo ou mudado → atualizar a linha dele no mesmo commit.

### 4. `docs/adr/` desde o começo
Modelos: `modelos/adr-README.md` (índice) e `modelos/adr-0000-modelo.md`. Decisão **difícil de desfazer**
(chaves, banco, como separar empresas, notas fiscais, publicação, dinheiro) vira um ADR curto: contexto, decisão,
alternativas, consequências. Não se edita para mudar de ideia: cria-se outro que **substitui**.
Primeiros candidatos típicos: "publicar só com o OK do Augusto", "segredos nunca no Git", "custo e lucro nunca para o cliente".

### 5. `CONTEXT.md` por módulo/pasta grande — só quando a pasta tiver trabalho de verdade
Modelo: `modelos/CONTEXT.md` (contrato da pasta, 20–40 linhas): **entradas** (caminhos exatos), **o que faz**,
**saídas**, **o que NÃO carregar**, **como é conferido** (o comando do teste). Serve para a IA ler só aquela pasta
e não o sistema inteiro. Pasta com dois arquivos não precisa; se o contrato cresce demais, divida a pasta.

### 6. `_templates/` e a pasta de testes com um teste modelo
- `_templates/adr.md` (cópia de `modelos/adr-0000-modelo.md`), `_templates/CONTEXT.md`, `_templates/modulo.<ext>`
  (um módulo pequeno que já segue o padrão do sistema: rota, permissão, validação, erro em português) e
  `_templates/teste.<ext>`.
- Pasta de testes com **um teste que roda de verdade** (abre o sistema, faz login, confere uma tela/rota).
  Em Node, o ponto de partida é o `modelo-teste.js` da skill `novo-teste` (lições: texto do `ok()` descreve o efeito,
  tela de celular em 390 px, usuário sem permissão prova que a permissão barra, custo/lucro nunca em documento do cliente).
- Testes rodam em contêiner/cópia descartável, **nunca no banco de produção**.

### 7. Conferências automáticas desde o dia 1
Ligue num gancho de pré-commit (`.git/hooks/pre-commit` instalado por um script, como `zima/instalar-hook.sh` do Patrimônio):
1. **Varredura de segredos**: copie `zima/varredura-segredos.sh` do Patrimônio (chaves, tokens, `.env`, certificados).
2. **Checagem de sintaxe**: `node --check` em cada `.js` alterado (`python -m py_compile` / `go vet` conforme a linguagem).
3. **Teste do assunto**: o script de testes aceita filtro por nome (como `zima/teste-completo.sh "<parte do nome>"`).
4. **Links da documentação**: `node ~/.claude/skills/novo-sistema/conferir-links.js --raiz=.` (copie para `ferramentas/`
   ou `zima/` do sistema). Acusa link e caminho entre crases que não existem. Achado que é de propósito (histórico
   no diário, arquivo gerado só no servidor) vai para `.conferir-links-ignorar`.
5. **Mapa do código desatualizado**: `node ~/.claude/skills/novo-sistema/conferir-mapa.js --raiz=.` (copie para `ferramentas/`
   ou `zima/`; é o mesmo `zima/conferir-mapa.js` do Patrimônio, Node sem dependências). Compara `docs/MAPA-DO-CODIGO.md` com o
   código: módulo da raiz sem linha no mapa, arquivo/pasta/teste citado que sumiu, `arquivo.js:123` além do fim do arquivo e rota
   citada que não aparece mais no código. Saída `OK` ou `AVISO` (código 1). Ligue como **aviso** (não bloqueia) no pré-revisão e
   numa conferência semanal. Achado de propósito vai para `.conferir-mapa-ignorar`. Opções: `--mapa=`, `--testes=`, `--todos`.
Depois, quando o sistema crescer: um **pré-revisão** (como `zima/pre-revisao.js`) que lembra os esquecimentos que já
custaram tempo naquele sistema (módulo fora do Dockerfile, rota sem permissão, diário/mapa/teste esquecidos).

### 7b. Texto que o cliente lê (mensagem, e-mail, proposta, documento)
No contrato da pasta das telas (no Patrimônio: `public/CLAUDE.md`, seção "Texto que o cliente lê") ponha a lista curta dos vícios
de texto de IA a evitar: "não é só X, é Y"; frase de efeito no fim; rodeio antes do assunto ("vale destacar", "gostaríamos de
informar"); três adjetivos seguidos; travessão em toda frase; emoji em texto formal. Regra: frase direta com o dado (o quê, quanto,
quando). O modelo `modelos/AGENTS.md` já traz a linha. (Ideia do blader/humanizer, MIT, reescrita em português.)

### 8. Criptografia pós-quântica desde o dia 1 (obrigatório)

Regra da casa (Augusto, 06/12/2026): **todo programa tem chave pós-quântica.** Siga a skill `/criptografia-pos-quantica`:
assinatura híbrida Ed25519 + ML-DSA-65 em tudo o que comanda programa instalado (atualização, agente, app, token entre sistemas),
começando já na fase obrigatória (`RequirePQ=1`); Node 24.7+ / Go 1.27+; TLS com X25519MLKEM768; dados em AES-256-GCM; a chave
nasce uma vez, nunca é sobrescrita, vai para o backup e ganha um ADR. RSA/ECDSA só onde a lei obriga (NF-e, ICP-Brasil), anotado.

### 9. Segurança do repositório desde o dia 1
O gancho local ("nunca push forçado", "nunca segredo") só vale na máquina que tem o gancho. O GitHub precisa barrar também.
1. **`SECURITY.md`** na raiz: copie `modelos/SECURITY.md` (como avisar de falha em particular, prazos, escopo). Ligue em
   *Settings › Code security › Private vulnerability reporting*. Publique o `/.well-known/security.txt` do site apontando
   para o mesmo contato (o `/auditoria-borda-web` confere).
2. **`.github/dependabot.yml`**: copie `modelos/dependabot.yml` e apague os ecossistemas que o sistema não usa. Tem
   **quarentena** (`cooldown`): versão com menos de 7 dias não entra (regra única da casa; em versão "grande", ler também o que mudou); correção de segurança não espera.
   PR do Dependabot só entra depois de rodar os testes e ler o que mudou. Ligue também *Dependabot alerts* e *security updates*.
3. **`.gitleaks.toml`**: copie `modelos/gitleaks.toml` (regras padrão + as da casa + o que não é segredo) e use na varredura de
   segredos do pré-commit: `gitleaks git -v --redact --no-banner --max-decode-depth 2 --max-archive-depth 2 --config .gitleaks.toml .`
   (gitleaks **v8.30.1**, versão fixa; nunca `@latest`). Ligue também *Secret scanning* e *Push protection* no GitHub.
4. **Proteger a branch `main` no GitHub** (*Settings › Rules › Rulesets › New branch ruleset*, alvo: branch padrão, *Active*):
   marque **Restrict deletions** e **Block force pushes** (o mínimo, sempre). Para sistema com mais gente mexendo, também
   **Require a pull request before merging** e **Require status checks to pass**. Não ponha ninguém na lista de exceção
   (*bypass*) sem motivo escrito. Faça o mesmo no repositório `augustopegorim/skills`.
   Conferir de fora (de vez em quando, token do GitHub **só leitura**, que não fica salvo em arquivo):
   `docker run --rm -e GITHUB_AUTH_TOKEN gcr.io/openssf/scorecard:v5.7.0 --repo=github.com/<dono>/<repo> --show-details`
   (olhe *Branch-Protection*, *Binary-Artifacts*, *Pinned-Dependencies*, *Security-Policy*, *Dangerous-Workflow*).
5. **Se um dia houver GitHub Actions**: cada `uses:` fixado pelo hash do commit (não `@v4`), `permissions:` mínimas no topo,
   `persist-credentials: false` no checkout, nada de `secrets: inherit`, e conferir com `zizmor --offline` (versão fixa, ex.: v1.33.1).

## Conferência final (o "teste da caminhada")
Faça como uma IA sem memória:
- Abrindo só `AGENTS.md` + no máximo 2 arquivos, dá para saber **onde estou** e **onde mexer** para o pedido?
- Algum fato está em dois lugares? Deixe um, ponha link no outro.
- `AGENTS.md` está guardando conteúdo? Mude para `docs/` e deixe a linha de rota.
- `node conferir-links.js --raiz=.` sai sem achados (ou só com os ignorados de propósito)?
- `node conferir-mapa.js --raiz=.` dá `OK` (todo módulo tem linha no mapa, nada citado que sumiu)?
- O teste modelo roda e passa?
- `SECURITY.md`, `.github/dependabot.yml` e `.gitleaks.toml` estão lá, e a `main` está protegida no GitHub (sem push forçado, sem apagar)?
Depois: diário do dia escrito, commit (só se o Augusto pediu) e uma frase para ele sobre o que ficou pronto.

## Perguntas para o Augusto (só se não der para descobrir sozinho)
- O que o sistema faz, em uma frase, e quem usa (só ele, funcionários, clientes)?
- Onde roda (Zima, VPS, Cloudflare) e como publica?
- O que nunca pode acontecer (ex.: cliente ver custo; uma empresa ver dados de outra; nota fiscal errada)?
- Quem aponta para este sistema de fora (app, outro sistema, agendamento, domínio)?
