# Origem

Ideia e lista de verificações da skill `web-perimeter-owasp-2025-audit` do repositório **affaan-m/ECC** (licença MIT, cópia em
`LICENSE-ECC`), analisada em 20/11/2026. O script `borda.sh` e o texto foram **escritos do zero** (a original traz trechos
em blocos de texto e exemplos em Next.js/TypeScript).

Alterações:
- vira um script único e idempotente (`borda.sh`) que imprime o resultado já classificado, em português, com código de saída;
- teste feito contra um servidor falso vulnerável (acha .git/.env/CORS/erro vazando) e contra o sistema real;
- assinaturas de conteúdo para não dar falso alarme em aplicação de uma página só; nunca imprime o conteúdo;
- a sonda de cache poisoning ficou **desligada por padrão** (`--sonda-cache`), com a mesma prova de isolamento por parâmetro aleatório;
- removidos: exemplos Next.js, `npx @stealthmark/cli` (execução remota), recomendações sobre `llms.txt`/agentes (só informativo).
Sem ganchos, sem MCP, sem envio de dados: só `curl` e `openssl` locais ao alvo informado.
