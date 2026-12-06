Origem: github.com/alirezarezvani/claude-skills, commit 19392f7 (26/08/2026), licença MIT (LICENSE).
Revisada em 13/10/2026 antes de entrar no repositório. Não atualizar sem revisar de novo (rodar o skill-security-auditor na versão nova).
Alteração local: o auditor não obedece mais às marcas noqa: SEC-AUDITOR / auditor:ignore-line da skill auditada (uma skill maliciosa se escondia assim). Para auditar o próprio script: SEC_AUDITOR_RESPECT_IGNORE=1.
Regras novas inspiradas na análise do Claude-BugHunter (elementalsouls, CC BY 4.0) em 06/12/2026 (só as ideias; regras escritas aqui):
nível MEDIUM (aviso, não muda o veredito); manifestos de plugin abertos (hooks, mcpServers, userConfig sensível); scripts que leem
~/.claude.json ou copiam MCP/tokens para outras ferramentas; instalador que edita .bashrc/.zshrc/.profile/$PROFILE (shell e PowerShell;
.ps1 passou a ser varrido); clone de repositório sem commit fixo seguido do instalador dele; domínios de captura (oastify, interactsh, <!-- noqa: SEC-AUDITOR -->
webhook.site, ngrok…); descrição que se auto-carrega de forma ampla e comandos autônomos (/autopilot). Testado com pastas de exemplo <!-- noqa: SEC-AUDITOR -->
(uma ruim, uma limpa) e contra a cópia do Claude-BugHunter: nenhum achado antigo sumiu.
