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
Sem ganchos, sem MCP, sem envio de dados: só `curl` e `openssl` locais ao alvo informado (única exceção: sem `dig`/`nslookup`, o teste de DNS consulta o nome do domínio no DNS por HTTPS da Cloudflare).

Testes adaptados do Claude-BugHunter (elementalsouls, CC BY 4.0) em 06/12/2026: documentação de API exposta (Swagger/OpenAPI);
mais arquivos esquecidos (`.env.local`, `Dockerfile`, `docker-compose.zima.yml`/`override`, `build-info.json`, `/version`,
`/server-status`, `/metrics`); `sourceMappingURL` em todos os `.js`; segredo no JavaScript público (só tipo, nunca o valor);
cache guardando dado de logado (Web Cache Deception); cabeçalhos de host refletidos (`X-Host`, `X-Original-URL`, `Forwarded`…);
CORS com `null`, imitações do domínio e preflight; clickjacking pelo valor do `frame-ancestors`; cookie com `Domain=`;
TLS 1.0/1.1; SPF/DMARC/CAA; CSP com curinga/CDN aberta e `polyfill.io`; `--comparar`; trava de escopo da sonda de cache
(`BORDA_PROPRIOS`/`--autorizado`). Nada foi copiado literalmente: as ideias viraram verificações escritas do zero em `borda.sh`,
só leitura (GET/HEAD/OPTIONS com limite de tempo), conferidas contra um servidor falso vulnerável e contra o sistema real.
Licença CC BY 4.0: https://creativecommons.org/licenses/by/4.0/ (atribuição: elementalsouls, Claude-BugHunter).
11/12/2026 (análise de 50 repositórios; ideias do helmetjs/helmet, zaproxy/zaproxy e projectdiscovery/nuclei, nada copiado):
borda.sh passa a conferir pelo valor Origin-Agent-Cluster, X-Permitted-Cross-Domain-Policies, X-DNS-Prefetch-Control e
script-src-attr da CSP (testado contra servidor falso bom/ruim e contra https://assistente.patrimoniocode.com). SKILL.md ganhou o
passo opcional "motor de regras": ZAP baseline 2.17.1 por digest e nuclei v3.11.1 com checksum, só modelos da casa, -dut,
sem modelos de código; varredura ATIVA só na cópia descartável.
