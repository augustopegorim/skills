Origem: github.com/alirezarezvani/claude-skills, commit 19392f7 (26/08/2026), licença MIT (LICENSE).
Revisada em 13/10/2026 antes de entrar no repositório. Não atualizar sem revisar de novo (rodar o skill-security-auditor na versão nova).
Alteração local: o auditor não obedece mais às marcas noqa: SEC-AUDITOR / auditor:ignore-line da skill auditada (uma skill maliciosa se escondia assim). Para auditar o próprio script: SEC_AUDITOR_RESPECT_IGNORE=1.
Regras novas inspiradas na análise do Claude-BugHunter (elementalsouls, CC BY 4.0) em 06/12/2026 (só as ideias; regras escritas aqui):
nível MEDIUM (aviso, não muda o veredito); manifestos de plugin abertos (hooks, mcpServers, userConfig sensível); scripts que leem
~/.claude.json ou copiam MCP/tokens para outras ferramentas; instalador que edita .bashrc/.zshrc/.profile/$PROFILE (shell e PowerShell;
.ps1 passou a ser varrido); clone de repositório sem commit fixo seguido do instalador dele; domínios de captura (oastify, interactsh, <!-- noqa: SEC-AUDITOR -->
webhook.site, ngrok…); descrição que se auto-carrega de forma ampla e comandos autônomos (/autopilot). Testado com pastas de exemplo <!-- noqa: SEC-AUDITOR -->
(uma ruim, uma limpa) e contra a cópia do Claude-BugHunter: nenhum achado antigo sumiu.
Regras novas de 11/12/2026 (análise de 50 repositórios; ideias do NVIDIA/SkillSpector, trailofbits/skills e mukul975/Anthropic-Cybersecurity-Skills, só as ideias):
inversão de direção (U+202A–202E, U+2066–2069), tags Unicode (U+E0000–E007F) com o texto escondido decodificado, invisíveis extras,
homóglifos (cirílico/grego no meio de palavra latina), espaço/linhas em branco empurrando texto, sombra de comando embutido e de skill
já instalada, descrição que se diz oficial ou pega gatilho de outra, troca de registro de pacotes, baixar-e-executar em .md/.ps1/.py,
pacote sem versão (script = HIGH, .md = MEDIUM), .pyc/__pycache__, executável disfarçado ou sem extensão, credencial → rede (taint simples)
e baseline (--baseline / --save-baseline). O __pycache__ que estava na pasta scripts/ foi apagado. Testado com pastas de exemplo
(uma com todos os truques, uma limpa, uma com sombra) e contra todas as skills instaladas: nenhum achado antigo sumiu.
SkillSpector (passo 5 do fluxo, opcional): versão ainda NÃO escolhida — antes do primeiro uso, anotar aqui a tag e o commit conferidos.
