# Origem

Inspirada em (lidos em 11/12/2026, via raw.githubusercontent.com):
- **obra/superpowers**, commit `22f0b463e7a5e579904dd6211a520321035526f7`: `skills/systematic-debugging/SKILL.md` e
  `skills/verification-before-completion/SKILL.md`. Licença MIT, Copyright (c) 2025 Jesse Vincent — `LICENSE-superpowers`.
- **addyosmani/agent-skills**, commit `57d90c8b288b6d87787e6451f24af6e095ef4488`: `skills/debugging-and-error-recovery/SKILL.md`.
  Licença MIT, Copyright (c) 2025 Addy Osmani — `LICENSE-agent-skills`.
- Ideia de "proibido desligar conferência para ficar verde" vinda da análise da constraint-driven-development (só a ideia).

**Texto reescrito em português**, não é cópia literal. O que mudou:
- juntadas as três numa só, em 6 passos (reproduzir, localizar, causa/reduzir, corrigir, travar com teste, provar);
- comandos do Patrimônio (`docker logs patrimonio`, `curl localhost:3000`, `zima/teste-completo.sh --resumo`, `/novo-teste`) e
  exemplos reais da casa (teste 148, fuso do Estoque/113);
- causas de falha intermitente que já vivemos (UTC × Brasília, banco vazio × cópia real, rastro de outro teste, espera fixa);
- tabela de "prova que vale" adaptada (sistema no ar = curl + docker logs);
- removidas as referências a outras skills do superpowers (test-driven-development etc.), o tom "violating the letter…",
  os exemplos de assinatura do macOS e os trechos de "fallback seguro" que podem esconder erro.

NÃO trazido: `using-superpowers`, o plugin do superpowers (telemetria e atualização automática), `find-polluter.sh` e qualquer
outro script, gancho ou instalador. Só instruções.

Auditoria (11/12/2026): skill-security-auditor PASS (0 achados). Sem código executável.
