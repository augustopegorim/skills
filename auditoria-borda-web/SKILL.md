---
name: auditoria-borda-web
description: Sondagem passiva da borda de um site ou API publicados (o que qualquer pessoa na internet enxerga): arquivos expostos (.git, .env, lockfiles, dumps), mapas de código, cabeçalhos (HSTS, CSP, clickjacking), cookies, CORS, páginas de erro que vazam, certificado e TLS antigo, documentação de API exposta, segredo no JavaScript público, cache guardando dado de logado, cabeçalhos de host refletidos, SPF/DMARC/CAA do domínio, security.txt e (opcional, só em site seu) envenenamento de cache; passo opcional de motor de regras (ZAP baseline passivo e nuclei com modelos da casa, versões fixas). Use antes de lançar, depois de mudar Cloudflare/proxy/túnel, ou ao pedirem "teste o site por fora". Só leitura (GET/HEAD/OPTIONS com limite de tempo). Não substitui o /checkup-seguranca.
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
   Desde 11/12/2026, também os do padrão Helmet, pelo VALOR: `Origin-Agent-Cluster: ?1`, `X-Permitted-Cross-Domain-Policies: none`,
   `X-DNS-Prefetch-Control: off` (ausente ou outro valor = BAIXO) e **`script-src-attr 'none'`** na CSP (com `'unsafe-inline'` = MÉDIO;
   ausente = BAIXO, e a mensagem diz se o `script-src` atual já barra `onclick=`/`onerror=` ou não).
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

## Passo opcional: motor de regras (ZAP baseline + nuclei com modelos da casa)
O `borda.sh` é curl com lista fixa. Para uma segunda opinião com motor de regras, depois do deploy ou uma vez por semana:

**Regra de ouro: contra produção, SÓ o que é passivo.** Varredura **ATIVA** (ZAP active scan / `zap-full-scan.py` /
`zap-api-scan.py`, nuclei com `fuzz`/`intrusive`, sqlmap, dalfox, varredura com login) **só numa cópia descartável**
(o contêiner do `/usertest`, com cópia do banco e dados falsos), nunca no site no ar: ela manda formulários, grava dados e
pode derrubar o sistema. Sem autorização por escrito do dono, nem a passiva em site de terceiros.

**Ferramentas sempre com versão fixa** (nunca `:latest`, `:stable`, `@latest` nem instalador baixado e executado direto; uma versão do Trivy já saiu
maliciosa). Subir de versão é ato deliberado: ler o que mudou, trocar o número e o hash aqui e no `ORIGEM.md`.

1. **ZAP baseline (só passivo: navega e olha as respostas, não ataca)** — versão fixada em 11/12/2026: ZAP 2.17.1
   (`ghcr.io/zaproxy/zaproxy:2.17.1@sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c`).
   ```bash
   mkdir -p ~/zap && cd ~/zap
   IMG=ghcr.io/zaproxy/zaproxy:2.17.1@sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c
   # 1ª vez: gera o arquivo de regras (cada alerta vira IGNORE/WARN/FAIL; versione esse arquivo no Git do projeto)
   docker run --rm -v "$PWD:/zap/wrk:rw" "$IMG" zap-baseline.py -t https://SEU-SITE -g zap-rules.conf -m 2
   # depois: com as regras, relatório JSON; compare com o da rodada anterior e trate só o que é NOVO
   docker run --rm -v "$PWD:/zap/wrk:rw" "$IMG" zap-baseline.py -t https://SEU-SITE -c zap-rules.conf -J zap.json -m 2
   ```
   O que importa: cookie sem `HttpOnly/Secure/SameSite`, CSP ausente em página de erro ou arquivo, mensagem de erro que vaza,
   token na URL. Código de saída 1 = FAIL, 2 = WARN.
2. **nuclei só com os modelos da casa** — versão fixada em 11/12/2026: nuclei v3.11.1, binário oficial com checksum conferido:
   ```bash
   V=3.11.1; cd /tmp
   curl -fsSLO https://github.com/projectdiscovery/nuclei/releases/download/v$V/nuclei_${V}_linux_amd64.zip
   curl -fsSLO https://github.com/projectdiscovery/nuclei/releases/download/v$V/nuclei_${V}_checksums.txt
   grep " nuclei_${V}_linux_amd64.zip$" nuclei_${V}_checksums.txt | sha256sum -c - && unzip -o nuclei_${V}_linux_amd64.zip nuclei
   ./nuclei -version -duc
   ```
   Rodar **só** a pasta de modelos do projeto (ex.: `zima/nuclei/` no Patrimônio), sem baixar a coleção pública:
   ```bash
   ./nuclei -duc -dut -u https://SEU-SITE -t zima/nuclei/ -s medium,high,critical -etags dos,fuzz,intrusive -rl 20 -jsonl -o nuclei.jsonl
   ```
   - `-dut` recusa modelo sem assinatura; `-duc` não atualiza sozinho. **Nunca** `-code`, `-lfa`, `-file`, nem `-turl`/`-t`
     apontando para modelo de terceiros: modelo de código executa comando na máquina que roda o scanner.
   - Os modelos da casa são testes de regressão de exposição (não ataques). Exemplo (`zima/nuclei/env-404.yaml`):
     ```yaml
     id: casa-env-exposto
     info: {name: ".env, .git e /data não podem abrir", author: pegorim, severity: high}
     http:
       - method: GET
         path: ["{{BaseURL}}/.env", "{{BaseURL}}/.git/HEAD", "{{BaseURL}}/data/"]
         matchers-condition: and
         matchers:
           - {type: status, status: [200]}
           - {type: word, part: body, negative: true, words: ["<!doctype html", "<html"]}
     ```
     Outros da casa: API sem sessão responde 401; o link público do cliente não contém "custo"/"lucro".
   - Modelo próprio não tem a assinatura da ProjectDiscovery, então com `-dut` ele é recusado. Duas saídas: assinar a pasta
     com a sua chave (`./nuclei -sign -t zima/nuclei/`; a chave fica em `~/.config/nuclei/keys/`, fora do Git; confira a
     opção no `./nuclei -h` da versão fixada) **ou** rodar só essa pasta sem `-dut`, sabendo que ali estão apenas os seus
     arquivos revisados e nenhum outro `-t`. Modelo do tipo `code` nunca entra.
3. **Calibrar antes de confiar no "nada encontrado"** (opcional): rode as mesmas ferramentas contra um OWASP Juice Shop
   local, sem porta exposta (`docker run --rm -p 127.0.0.1:3001:3000 bkimminich/juice-shop:<versão fixa>`), e confira que
   elas acham as falhas conhecidas.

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
