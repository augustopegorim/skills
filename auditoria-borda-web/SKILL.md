---
name: auditoria-borda-web
description: Sondagem passiva da borda de um site ou API publicados (o que qualquer pessoa na internet enxerga): arquivos expostos (.git, .env, lockfiles, dumps), mapas de código, cabeçalhos (HSTS, CSP, clickjacking), cookies, CORS, páginas de erro que vazam, certificado, security.txt e (opcional, só em site seu) envenenamento de cache. Use antes de lançar, depois de mudar Cloudflare/proxy/túnel, ou ao pedirem "teste o site por fora". Só leitura (GET/HEAD com limite de tempo). Não substitui o /checkup-seguranca.
---

# Auditoria da borda do site

Roda `borda.sh`, que faz a sondagem **de fora para dentro**, só com `curl` (GET/HEAD com tempo limite), sem carga destrutiva,
sem força bruta e **sem nunca mostrar o conteúdo** de arquivo sensível (só "achei / não achei"). Em segundos mostra o que um
curioso na internet já enxerga do seu site.

## Como usar
```bash
bash ~/.claude/skills/auditoria-borda-web/borda.sh https://seu-dominio.com.br
```
- Contra o **endereço público** (passando pela Cloudflare/proxy), que é o que o mundo vê; e, se quiser comparar, contra o
  endereço interno (`http://localhost:PORTA`) para separar "falha do app" de "falha do proxy".
- Só contra site **seu** ou com autorização do dono do site.
- Saída: `[ALTO] [MEDIO] [BAIXO] [INFO] [OK]` e um resumo; código de saída 1 se houver `[ALTO]` (serve em CI).
- `--sonda-cache`: acrescenta a sonda de **envenenamento de cache** (cabeçalho `X-Forwarded-Host`). **Desligada por padrão.**
  Só rode em site seu e depois de entender o risco: ela prova primeiro que a chave de cache isola o parâmetro de busca
  (parâmetros aleatórios novos) e **aborta** se não provar; mesmo assim, em ambiente compartilhado, prefira um ambiente de teste.

## O que é verificado
1. HTTP→HTTPS e validade do certificado (alerta com < 15 dias).
2. Arquivos que não podem abrir: `/.git/HEAD`, `/.git/config`, `/.env`, `/docker-compose.yml`, `/.npmrc`, `/.yarnrc.yml`,
   `package.json`, lockfiles, dumps `.sql`… Só conta se o **conteúdo bate com a assinatura** do arquivo (página padrão de
   aplicação de uma página só devolvendo HTML não é falso alarme). Lembrete: `403` em `/.git/` **não basta** se `/.git/HEAD` abre.
3. Mapas de código (`.js.map`) públicos e scripts de CDN externo sem `integrity` (SRI).
4. Cabeçalhos: HSTS, CSP (`default-src`, `object-src`, `base-uri`, `frame-ancestors`; marca `'unsafe-eval'` e inline sem nonce),
   nosniff, clickjacking, Referrer-Policy, Permissions-Policy, `X-Powered-By`/`Server` com versão, flags dos cookies.
5. CORS com origem inventada: refletir qualquer origem **com credenciais** = ALTO.
6. Páginas de erro (404 e JSON quebrado): não podem mostrar pilha de erro, caminho de arquivo, SQL **nem a página padrão do framework** ("Cannot GET /x" entrega que é Express). E o `Last-Modified` da página inicial (mostra quando o sistema foi atualizado).
7. Informativo: `/.well-known/security.txt` e política para robôs de IA no `robots.txt`.

## O que NÃO prova (diga isto ao dono)
Esta sondagem só vê a **borda pública**. Passar aqui **não** prova: acesso entre usuários/empresas (IDOR), login e sessão,
injeção, SSRF, lógica de negócio, registro interno de auditoria. Isso é o `/checkup-seguranca` e o `/auditoria-producao`.

## Depois da sondagem
1. Corrigir os `[ALTO]` (e depois os `[MEDIO]`). Para cada um, explique em português simples o risco e o conserto.
2. Conferir de novo (`borda.sh` é idempotente).
3. Registrar no diário/relatório: data, endereço sondado, resumo e o que ficou pendente.
4. Lembrar que cabeçalho colocado só no app pode ser **apagado ou sobrescrito** pelo proxy/CDN: sempre conferir no endereço público.

## Receitas rápidas (Node/Express)
- Esconder `X-Powered-By`: `app.disable('x-powered-by')`.
- Negar arquivos de dentro do projeto: nunca servir a raiz do projeto como estática; servir só a pasta `public/`.
- Mapas de código: não publicar `.map` em produção.
- CORS: sem CORS se front e API são o mesmo domínio; senão, lista fixa de origens, nunca refletir o `Origin`.
- HSTS com `includeSubDomains` só depois de confirmar que **todos** os subdomínios têm HTTPS; `preload` é decisão à parte.

Baseada em `web-perimeter-owasp-2025-audit` do ECC (MIT; ver `ORIGEM.md`).
