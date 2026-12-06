---
name: auditoria-borda-web
description: Sondagem passiva da borda de um site ou API publicados (o que qualquer pessoa na internet enxerga): arquivos expostos (.git, .env, lockfiles, dumps), mapas de código, cabeçalhos (HSTS, CSP, clickjacking), cookies, CORS, páginas de erro que vazam, certificado e TLS antigo, documentação de API exposta, segredo no JavaScript público, cache guardando dado de logado, cabeçalhos de host refletidos, SPF/DMARC/CAA do domínio, security.txt e (opcional, só em site seu) envenenamento de cache. Use antes de lançar, depois de mudar Cloudflare/proxy/túnel, ou ao pedirem "teste o site por fora". Só leitura (GET/HEAD/OPTIONS com limite de tempo). Não substitui o /checkup-seguranca.
---

# Auditoria da borda do site

Roda `borda.sh`, que faz a sondagem **de fora para dentro**, só com `curl` (GET/HEAD/OPTIONS com tempo limite), sem carga destrutiva,
sem força bruta e **sem nunca mostrar o conteúdo** de arquivo sensível nem o valor de segredo (só "achei / não achei" e o tipo). Em segundos mostra o que um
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
  **Trava de escopo:** a sonda só roda em domínio da lista `BORDA_PROPRIOS` (variável; padrão `patrimoniocode.com`; vale
  também para os subdomínios; vários separados por vírgula) ou com `--autorizado` (só com autorização do dono por escrito).
  Ex.: `BORDA_PROPRIOS=patrimoniocode.com,midermato.com.br bash borda.sh https://midermato.com.br --sonda-cache`.
- `--comparar ARQ`: grava os achados (`[ALTO]/[MEDIO]/[BAIXO]`) desta rodada em `ARQ` e mostra **só o que mudou** desde a
  rodada anterior (NOVOS / RESOLVIDOS) e o resumo. Bom para rodar toda semana: `--comparar ~/.patrimonio/borda-ultima.txt`.
  A primeira rodada só grava e lista tudo.

## O que é verificado
1. HTTP→HTTPS, validade do certificado (alerta com < 15 dias) e **TLS 1.0/1.1 aceito** (= MÉDIO; se o `openssl` da máquina
   não consegue oferecer a versão antiga, diz "não testado").
2. Arquivos que não podem abrir: `/.git/HEAD`, `/.git/config`, `/.env`, `/.env.local`, `/.env.production`, `/docker-compose.yml`,
   **`/docker-compose.zima.yml`, `/docker-compose.override.yml`, `/Dockerfile`** (ALTO), `/.npmrc`, `/.yarnrc.yml`,
   `package.json`, lockfiles, dumps `.sql`; e informativos (BAIXO) `/build-info.json`, `/version`, `/api/version`,
   `/server-status`, `/metrics`. Só conta se o **conteúdo bate com a assinatura** do arquivo (página padrão de
   aplicação de uma página só devolvendo HTML não é falso alarme). Lembrete: `403` em `/.git/` **não basta** se `/.git/HEAD` abre.
3. JavaScript público: percorre **todos** os `.js` citados na página inicial e dentro dos próprios `.js` (até 120; arquivo que
   pede login, 401/403, não conta). Acusa `.map` público (também o apontado pelo comentário `sourceMappingURL` e o mapa embutido
   `data:`), **segredo esquecido** (`sk-ant-`, `AKIA`, `ghp_`, `AIza`, `BEGIN … PRIVATE KEY` = ALTO; campo
   `"api_key|secret|token|password":"…"` com 8+ caracteres = MÉDIO) mostrando **só o arquivo e o tipo, nunca o valor**,
   `polyfill.io` na página (ALTO) e scripts de CDN externo sem `integrity` (SRI).
4. Cabeçalhos: HSTS, CSP (`default-src`, `object-src`, `base-uri`, `frame-ancestors`; marca `'unsafe-eval'`, inline sem nonce e
   **curinga em `script-src`**: `*`, `https:`, `data:`, `*.algo`, `cdn.jsdelivr.net/npm`, `unpkg.com`, `*.github.io`),
   nosniff, **clickjacking pelo VALOR** (`frame-ancestors *`/`https:` = falha; sem `X-Frame-Options DENY/SAMEORIGIN` e sem
   `frame-ancestors 'none'/'self'` = falha; confere também `/login` se existir), Referrer-Policy, Permissions-Policy,
   `X-Powered-By`/`Server` com versão, flags dos cookies e **cookie com `Domain=`** (vale para todos os subdomínios; prefira `__Host-`).
5. CORS: origem inventada, `null`, imitações do domínio (`https://dominio.evil.example`, `https://evildominio`) e `http://`
   sem s. Ecoar a origem **com credenciais** = ALTO. Também o **preflight** (`OPTIONS` pedindo `DELETE` de origem estranha em `/api/x`).
6. Páginas de erro (404 e JSON quebrado): não podem mostrar pilha de erro, caminho de arquivo, SQL **nem a página padrão do framework** ("Cannot GET /x" entrega que é Express). E o `Last-Modified` da página inicial (mostra quando o sistema foi atualizado).
7. Informativo: `/.well-known/security.txt` e política para robôs de IA no `robots.txt`.
8. **Documentação da API exposta**: `/swagger.json`, `/openapi.json`, `/api-docs`, `/api/swagger.json`, `/api/openapi.json`,
   `/.well-known/openapi.json` (resposta não-HTML com `openapi`/`swagger`/`paths` = MÉDIO).
9. **Cache guardando dado de logado** (Web Cache Deception): pede duas vezes, sem login, `/api/sondaXXXX.css`; se a 2ª vier
   do cache (`cf-cache-status: HIT` ou `age` > 0) = ALTO. E `/api/` precisa responder `Cache-Control: no-store` ou `private`.
10. **Cabeçalhos de host refletidos** (sempre, uma requisição por cabeçalho com `?cb=` aleatório): `X-Forwarded-Host`, `X-Host`,
    `X-Forwarded-Server`, `X-HTTP-Host-Override`, `X-Original-URL`, `X-Rewrite-URL`, `Forwarded: host=`, com valor
    `sondaXXXX.invalid`; aparecer no corpo, `Location`, `Set-Cookie` ou `Link` = MÉDIO (base para envenenar cache e para link
    de "esqueci a senha" apontando para outro site).
11. **DNS do e-mail**: SPF (ausente = MÉDIO, `+all` = ALTO, `?all` = BAIXO), **DMARC** (ausente ou `p=none` = ALTO: alguém manda
    "cobrança" falsa em nome da empresa e chega na caixa de entrada) e CAA (informativo). Usa `dig`; senão `nslookup`; senão
    DNS por HTTPS da Cloudflare (`cloudflare-dns.com`, só o nome do domínio vai na consulta); sem nenhum, "não testado".
    Domínio que **não manda e-mail**: `TXT v=spf1 -all` e `TXT _dmarc v=DMARC1; p=reject`.
12. (opcional, `--sonda-cache`) envenenamento de cache confirmado.

## O que NÃO prova (diga isto ao dono)
Esta sondagem só vê a **borda pública**. Passar aqui **não** prova: acesso entre usuários/empresas (IDOR), login e sessão,
injeção, SSRF, lógica de negócio, registro interno de auditoria. Isso é o `/checkup-seguranca` e o `/auditoria-producao`.

## Depois da sondagem
1. Corrigir os `[ALTO]` (e depois os `[MEDIO]`). Para cada um, explique em português simples o risco e o conserto.
2. Conferir de novo (`borda.sh` é idempotente).
3. Registrar no diário/relatório: data, endereço sondado, resumo e o que ficou pendente.
4. Lembrar que cabeçalho colocado só no app pode ser **apagado ou sobrescrito** pelo proxy/CDN: sempre conferir no endereço público.

## Ideias para depois (ainda NÃO implementadas)
- **Subdomínios pendurados e IP de origem**: listar os certificados já emitidos para o domínio (crt.sh) e conferir se algum
  subdomínio aponta para serviço apagado (alguém pode assumir) ou revela o IP real do servidor por trás da Cloudflare.
- **`--autoteste`**: subir um servidor-armadilha local com cada falha conhecida (arquivos, CORS, segredo, cache, host refletido)
  e conferir que o `borda.sh` acusa todas; serve de teste do próprio script antes de mexer nele (hoje esse teste é feito à mão,
  com um servidor Node descartável).

## Receitas rápidas (Node/Express)
- Esconder `X-Powered-By`: `app.disable('x-powered-by')`.
- Negar arquivos de dentro do projeto: nunca servir a raiz do projeto como estática; servir só a pasta `public/`.
- Mapas de código: não publicar `.map` em produção.
- CORS: sem CORS se front e API são o mesmo domínio; senão, lista fixa de origens, nunca refletir o `Origin` (nem aceitar `null`).
- Cache: nenhuma regra de "cache everything" na Cloudflare pode pegar `/api/`; respostas da API com `Cache-Control: no-store`.
- Cabeçalho de host: montar links (e-mail de senha, redirecionamento) com o `PUBLIC_URL` fixo, nunca com `Host`/`X-Forwarded-Host`.
- Cookie de sessão: sem `Domain=`; o ideal é `__Host-nome` com `Secure; Path=/`.
- HSTS com `includeSubDomains` só depois de confirmar que **todos** os subdomínios têm HTTPS; `preload` é decisão à parte.

Baseada em `web-perimeter-owasp-2025-audit` do ECC (MIT) e testes adaptados do Claude-BugHunter (CC BY 4.0); ver `ORIGEM.md`.
