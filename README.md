# Skills do Claude Code — Pegorim Serviços

Skills usadas em todos os projetos. Toda skill de terceiros entra **só depois de revisada**
(`/skill-security-auditor` + leitura), com a origem e as alterações anotadas no `ORIGEM.md` dela.

| Skill | Comando | Para quê |
|---|---|---|
| `checkup-seguranca` | `/checkup-seguranca` | Checkup de segurança completo ao terminar um app (lista + `varredura.sh`); seção 24b nova para assistente de IA/WhatsApp com gente de fora |
| `grill-me` / `grilling` | `/grill-me` | Entrevista para afinar uma ideia antes de construir; agora oferece gravar glossário do negócio e decisões (ADR) |
| `adversarial-reviewer` | `/adversarial-reviewer` | Revisão "hostil" do código antes de publicar |
| `criptografia-pos-quantica` | `/criptografia-pos-quantica` | **Regra de todo sistema:** chave pós-quântica — assinatura híbrida Ed25519 + ML-DSA-65 (Node 24 / Go 1.27, sem biblioteca de terceiros), TLS híbrido, AES-256-GCM; exemplos testados em `exemplos/`; exceções só onde a lei obriga (ICP-Brasil) |
| `novo-sistema` | `/novo-sistema` | Começar ou reorganizar um sistema (Balanço, Midermato, Lunamar…) no formato em que a IA trabalha bem: `AGENTS.md` que só roteia, diário, mapa com "se mudar isto, mexe em", ADR, contrato por pasta e `conferir-links.js` (método ICM do icm-architect, MIT) |
| `skill-security-auditor` | `/skill-security-auditor <pasta ou link>` | Auditar skill/plugin de terceiros antes de instalar (precisa de Python 3) |
| `claude-automation-recommender` | `/claude-automation-recommender` | Analisa um projeto e sugere automações do Claude Code (hooks, skills, subagentes, MCP); só lê, não altera nada. Rodar uma vez por projeto |
| `auditoria-producao` | `/auditoria-producao` | **Qualquer projeto:** "posso publicar?" com veredito e nota (bloqueado/arriscado/com ressalvas/pronto) só com evidência local: backup e volta atrás, migração, caminhos do cliente, dado que não pode vazar. Complementa o checkup de segurança (ideia do ECC/MIT, reescrita) |
| `auditoria-borda-web` | `/auditoria-borda-web` | **Qualquer site publicado:** `borda.sh` sonda por fora em segundos (`.git`, `.env`, lockfiles, mapas de código, CSP/HSTS, cookies, CORS, erro vazando, certificado). Só GET, nunca mostra conteúdo sensível (ideia do ECC/MIT, script próprio, testado) |
| `revisao-mcp` | `/revisao-mcp` | **Qualquer projeto com MCP:** `revisar-mcp.js` acha `@latest`/sem versão/imagem sem digest no `.mcp.json` sem executar nada (ideia do ECC/MIT, script próprio com autoteste) |
| `publicar` | `/publicar` | **Projeto Patrimônio:** do código pronto ao sistema no ar (conferir, testar, diário, commit, push, deploy, verificar, relatório). Só o Augusto chama |
| `usertest` | `/usertest` | **Projeto Patrimônio:** teste de carga (100 e depois 1000 usuários simulados) num contêiner descartável com cópia do banco, nunca na produção; aponta os gargalos |
| `agentes-patrimonio/` | (copiar para `.claude/agents/`) | **Projeto Patrimônio:** cópia dos subagentes `revisor-de-regras` (custo/lucro, permissões, isolamento entre empresas, segredos) e `rodador-de-testes` (roda a bateria e devolve só o resumo). Não são skills |
| `novo-teste` | `/novo-teste` | **Projeto Patrimônio:** cria teste de API/tela (inclusive em tela de celular) no padrão de `zima/testes`, com modelo pronto e as lições aprendidas |
| `guarda-de-arquivos` | `/guarda-de-arquivos` | **Qualquer sistema Node/Express que recebe arquivo:** guarda que lê foto, PDF, áudio, Office, XML, texto, certificado e CAD num processo isolado e descarta o que tiver algo além do esperado (módulo pronto em `modulo/`, com testes) |
| `referencia-rede-github` | `/referencia-rede-github` | **Qualquer sistema de gestão de TI/MSP:** os 20 projetos de rede (LAN/Wi-Fi) com mais estrelas no GitHub — funções, como funcionam, licença e código copiado quando a licença permite (MIT/Apache/BSD), com origem fixada no commit |
| `login-passkey` | `/login-passkey` | **Qualquer sistema Node/Express do Augusto:** "Entrar com digital ou rosto" (passkey/WebAuthn) no site e no app Android, com módulo pronto, checklist de segurança e testes |
| `threejs-fundamentals`, `-geometry`, `-materials`, `-lighting`, `-interaction`, `-performance` | (automático) | **Desenho 3D no navegador (three.js):** base, formas, materiais, luz, toque/arrasto/girar e desempenho no celular. De terceiros (CloudAI-X/threejs-skills, MIT), fixadas no commit 0e181866f095 e auditadas (PASS); ver `ORIGEM.md` de cada uma. Usadas no rack 3D e no quadro elétrico 3D do Patrimônio |
| `hallmark` | `/hallmark` (ou "audit"/"redesign" com o nome) | **Design de telas que não parecem geradas por IA** (sites e telas de sistema): regras mínimas, 65 verificações, 52 temas, verbos audit/restyle/redesign. De terceiros (Nutlope/hallmark, MIT), fixada no commit 04977e15f3df, sem o instalador de gancho e sem o gerador de imagens pago; ver `ORIGEM.md` |
| `rede-antes-de-mexer` | `/rede-antes-de-mexer` | **Qualquer rede (escritório e clientes):** conferir ANTES de mexer — inventário, VLANs (confiável, câmeras/IoT, visitante, gestão), DNS no AdGuard do Raspberry, VPN (Tailscale/WireGuard), ordem das mudanças com volta escrita, janela de manutenção e acesso de fora testado antes de cortar. Ideia do ECC (MIT), reescrita |
| `achar-a-causa` | `/achar-a-causa` (também automática) | **Qualquer sistema:** quando algo quebra — reproduzir, achar a causa raiz (sem remendar sintoma), reduzir, corrigir, teste que trava a volta (falha sem a correção) e só dizer "terminei" com prova (teste, curl, docker logs). Inspirada em obra/superpowers e addyosmani/agent-skills (MIT), reescrita |
| `tela-no-celular` | `/tela-no-celular` (também automática) | **Telas web e app com WebView:** destaque de toque preso, zoom no campo, 100vh, barras do Android (WebView em moldura com insets), teclado cobrindo, área de toque, rolagem lateral, tela que pula e dados de pior caso; amarrada a `ui.js`/`style.css` e ao teste em 390 px. De emilkowalski/skills (MIT) e ideias do impeccable (Apache-2.0), reescrita |
| `respostas-diretas` | `/respostas-diretas` (só quando o Augusto chamar) | Respostas que começam pela próxima ação, "passo X de Y", tempo concreto e um único próximo passo no fim; avisos de segurança e OK do deploy continuam por extenso. Desliga com "modo normal". Adaptada de ayghri/i-have-adhd (MIT) |
| `resposta-a-incidente` | `/resposta-a-incidente` | **Qualquer sistema:** "fui invadido / chave vazou" — gravidade SEV1 a SEV4, o que desligar primeiro (túnel, porta MCP, assistente), guardar evidência antes de mexer, trocar credenciais na ordem (chaves de assinatura só com plano), LGPD/ANPD em 3 dias úteis, diário e ADR. Ideias de alirezarezvani/claude-skills e wshobson/agents, texto nosso |
| `protecao-de-borda` | `/protecao-de-borda` | **Qualquer servidor/sistema exposto:** firewall que nasce fechado (nftables), porta fechada como sensor (log TLS / Windows 5157), regras Sigma de varredura e o que fazer no alerta; aplicação no Zima, no PMon dos clientes e nos 5 sistemas |
| `cloudflare` | automática (`/cloudflare`) | Escolher produto Cloudflare e **diagnosticar erro de site pela Cloudflare (52x, 1xxx, 403)**; referências de Tunnel, WAF, cron, R2, D1… (terceiros: cloudflare/skills, Apache-2.0, auditada) |
| `cloudflare-one` | automática | Zero Trust / Access / túnel: projetar, configurar e diagnosticar (ligada à proteção "só com VPN" do patrimoniocode.com) (terceiros: cloudflare/skills, auditada) |
| `wrangler`, `workers-development`, `workers-best-practices`, `workers-profiling`, `cloudflare-app-bootstrap`, `frameworks-on-cloudflare`, `nextjs-on-cloudflare`, `durable-objects`, `agents-sdk`, `sandbox-stable`, `sandbox-next`, `sandbox-migrate-to-next`, `basin`, `k2`, `gateway-workers`, `cloudflare-email-service`, `cloudflare-one-migrations`, `cf-cli`, `turnstile-spin`, `web-perf` | automáticas | **Para projetos futuros na Cloudflare** (Workers, Durable Objects, agentes, sandbox, Next.js, e-mail, anti-robô Turnstile, desempenho de site, migração de VPN). Não usadas no Patrimônio hoje. Terceiros: cloudflare/skills, Apache-2.0, auditadas (`ORIGEM.txt` em cada pasta) |

## Instalar

**No PC (vale para todos os projetos)** — no **PowerShell**:
```
git clone https://github.com/augustopegorim/skills.git "$env:USERPROFILE\.claude\skills"
```
(No Prompt de Comando/cmd o caminho é `%USERPROFILE%\.claude\skills`; no Linux/Zima, `~/.claude/skills`.)
Se a pasta `skills` já existir, clone em outro lugar e copie as pastas para dentro dela.

**Python (só para o `skill-security-auditor`):** no Windows, `winget install -e --id Python.Python.3.12`;
depois confira com `py -3 --version` (o comando `python3` do Windows abre a Microsoft Store — não use).

**Atualizar (PowerShell):** `git -C "$env:USERPROFILE\.claude\skills" pull` (Linux/Zima: `git -C ~/.claude/skills pull`).

**Só num projeto:** copie a pasta da skill para `.claude/skills/` do repositório do projeto.

## Regras para adicionar uma skill

1. Rodar `/skill-security-auditor` nela e ler o `SKILL.md` inteiro (ele vira instrução para o Claude).
2. Recusar se tiver gancho automático (hooks), servidor MCP ou envio de dados para fora sem necessidade.
3. Anotar no `ORIGEM.md`: de onde veio, versão/commit, licença e o que foi alterado.
4. Nunca instalar pacote de skills inteiro: copiar só a pasta da skill escolhida.
