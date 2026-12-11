# Origem

Lidos em 11/12/2026, via raw.githubusercontent.com:

- **emilkowalski/skills**, commit `8191efe18fc813cc77854c0b7dc10960d18130fa`: `skills/mobile-native/SKILL.md`,
  `skills/break-ui/SKILL.md` + `CATALOG.md`, `skills/fix-layout-shift/SKILL.md` + `CATALOG.md`.
  Licença MIT, Copyright (c) 2026 Emil Kowalski — texto integral em `LICENSE-emilkowalski` (mantido o aviso de copyright).
- **pbakaus/impeccable**, commit `bc91dceb9443dfa14e8c2f4b1e50cfeb30a8d382`: roteiros `reference/audit.md`, `harden.md`,
  `adapt.md`, `critique.md` (da pasta `.claude/skills/impeccable/`). Licença **Apache-2.0** — texto integral em `LICENSE-impeccable`.
  O repositório não tem arquivo NOTICE (conferido: 404). Aviso exigido pela Apache-2.0 (seção 4b): **este trabalho foi modificado** —
  só ideias e listas de conferência, reescritas em português e resumidas; nenhum trecho copiado literalmente.

**Texto reescrito em português**, numa skill só. O que mudou:
- tabela de sintomas única (mobile-native) com a lição do app Android do Assistente/Patrimônio: WebView dentro de moldura
  (FrameLayout) que recebe os insets das barras, porque padding direto na WebView é ignorado (app 1.0.3, 10/12/2026);
- teclado cobrindo campo, rolagem lateral, alvo de toque 44 px e "tela que pula" (fix-layout-shift, só a ideia; sem o roteiro
  Playwright/gravação de vídeo deles);
- catálogo de pior caso (break-ui) trocado por nomes, empresas, valores em R$ e datas do nosso uso; sem o "alternador" de dados;
- quatro olhadas (audit, harden, adapt e toque) do impeccable, sem as notas numéricas e sem o detector;
- amarrado a `public/ui.js`, `public/style.css`, `public/CLAUDE.md`, aos testes de 390 px em `zima/testes/` e à `/novo-teste`.

NÃO trazido: o gancho e o binário/CLI do impeccable (`impeccable detect`, injeção no navegador), instaladores, plugin do Emil,
qualquer script. Só instruções.

Auditoria (11/12/2026): skill-security-auditor PASS (0 achados). Sem código executável.
