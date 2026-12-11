# Origem da skill resposta-a-incidente

Escrita em 11/12/2026 para os sistemas do Augusto (Pegorim Serviços), a partir da análise de 50 skills
(`docs/ANALISE-50-SKILLS.md` do Patrimônio, item "protecao-de-borda / checkup-seguranca").

## Fontes de ideia (só ideias; nenhum texto ou código copiado)
- `alirezarezvani/claude-skills`, skill **incident-response**: classificar a gravidade (SEV1 a SEV4), conter antes de investigar,
  linha do tempo e revisão depois do incidente sem procurar culpado.
- `wshobson/agents`, **incident-runbook-templates**: roteiro em passos curtos (detectar, conter, guardar evidência, erradicar,
  recuperar, comunicar) e a ideia de deixar o roteiro pronto antes de precisar.

## O que é nosso
Todo o texto em português e o que é específico do ambiente: túneis da Cloudflare por sistema, porta MCP e assistente,
agentes PMon assinados (ADR 0003/0019/0021: nunca gerar chave de assinatura nova no susto; troca por versão de transição),
`MASTER_KEY` (ADR 0002, `CHAVE-MESTRA.md`: abre banco e backups), coleta de evidência pelo contêiner `claude-code`
(`~/incidentes/`), backup antes de mexer, prazos da LGPD (Res. CD/ANPD 15/2024, como no `LGPD.md` do Patrimônio) e o papel de
operador nas empresas independentes.

Não tem scripts, ganchos nem envio de dados. Os comandos da seção 3 só leem (o de auditoria foi conferido em 11/12/2026 contando as
linhas das tabelas `audit`, `login_log`, `iscas`, `ia_decisoes` no Patrimônio).
