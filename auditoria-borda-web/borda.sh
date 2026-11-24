#!/usr/bin/env bash
# Sondagem PASSIVA da borda de um site (o que qualquer pessoa na internet enxerga). Só GET/HEAD com limite de tempo;
# nunca imprime o conteúdo de arquivo sensível (só "achei / não achei"); não manda carga destrutiva nem força bruta.
#   bash borda.sh https://dominio.com.br           sondagem normal (segura)
#   bash borda.sh https://dominio.com.br --sonda-cache   inclui a sonda de envenenamento de cache (SÓ em site/ambiente SEU; ver SKILL.md)
# Resultado: linhas [ALTO] [MEDIO] [BAIXO] [INFO] [OK] e um resumo. Código de saída 1 se houver [ALTO].
# Idea baseada na skill web-perimeter-owasp-2025-audit do ECC (MIT); reescrita (ver ORIGEM.md).
set -uo pipefail
URL="${1:-}"; SONDA_CACHE=0; [ "${2:-}" = "--sonda-cache" ] && SONDA_CACHE=1
case "$URL" in https://*|http://*) ;; *) echo "Uso: bash borda.sh https://seu-dominio [--sonda-cache]"; exit 2;; esac
URL="${URL%/}"; HOST="${URL#*://}"; HOST="${HOST%%/*}"; ESQ="${URL%%://*}"
command -v curl >/dev/null || { echo "Precisa do curl."; exit 2; }
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
C=(curl -sS --connect-timeout 4 --max-time 8)      # todo pedido tem limite de tempo
ALTO=0; MEDIO=0; BAIXO=0
say() { printf '%s\n' "$*"; }
alto()  { ALTO=$((ALTO+1));   say "[ALTO]  $*"; }
medio() { MEDIO=$((MEDIO+1)); say "[MEDIO] $*"; }
baixo() { BAIXO=$((BAIXO+1)); say "[BAIXO] $*"; }
ok()    { say "[OK]    $*"; }
info()  { say "[INFO]  $*"; }
get()   { "${C[@]}" -o "$T/corpo" -D "$T/cab" -w '%{http_code}' "$@" 2>/dev/null || echo 000; }   # status; corpo em $T/corpo
hdr()   { grep -i "^$1:" "$T/cab" 2>/dev/null | tail -1 | tr -d '\r' | cut -d: -f2- | sed 's/^ *//'; }
html()  { head -c 400 "$T/corpo" | grep -qiE '<!doctype|<html'; }

say "== Sondagem da borda: $URL ($(date '+%d/%m/%Y %H:%M'))"

say; say "== 1) HTTP -> HTTPS e certificado"
if [ "$ESQ" = https ]; then
  s=$(get -I "http://$HOST/"); loc=$(hdr location)
  case "$s" in 301|302|307|308) case "$loc" in https://*) ok "http:// redireciona para https:// ($s)";; *) medio "http:// redireciona ($s) mas não para https: $loc";; esac;;
    000) info "http:// não respondeu (porta 80 fechada: normal atrás de túnel)";; *) medio "http:// responde $s sem redirecionar para https";; esac
  fim=$(echo | timeout 8 openssl s_client -connect "$HOST:443" -servername "$HOST" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
  if [ -n "$fim" ]; then d=$(( ( $(date -d "$fim" +%s 2>/dev/null || echo 0) - $(date +%s) ) / 86400 ))
    [ "$d" -lt 0 ] && alto "certificado VENCIDO ($fim)" || { [ "$d" -lt 15 ] && medio "certificado vence em $d dias ($fim)" || ok "certificado válido por mais $d dias"; }
  else info "não consegui ler o certificado (openssl indisponível ou porta 443 fechada)"; fi
else info "endereço é http:// (sem HTTPS): rode contra o endereço https:// público"; fi

say; say "== 2) Arquivos que não podem estar públicos (só diz se achou; nunca mostra o conteúdo)"
achou=0
chk() { # caminho  regra  descrição  gravidade
  s=$(get "$URL$1"); [ "$s" = 200 ] || return 0
  if ! html && [ -s "$T/corpo" ] && head -c 2000 "$T/corpo" | grep -aqE "$2"; then achou=1; "$4" "$1 está PÚBLICO ($3)"; fi
}
chk /.git/HEAD         '^(ref: refs/|[0-9a-f]{40}$)'                         "repositório Git exposto: dá para reconstruir o código" alto
chk /.git/config       '\[core\]|\[remote "'                                  "configuração do Git exposta"                           alto
chk /.env              '^[A-Z][A-Z0-9_]+='                                    "variáveis de ambiente/senhas"                          alto
chk /.env.production   '^[A-Z][A-Z0-9_]+='                                    "variáveis de ambiente/senhas"                          alto
chk /docker-compose.yml '^services:|^version:'                                "configuração dos contêineres"                          alto
chk /.npmrc            '^(registry|@[a-z0-9_-]+:registry|//[^:]+:_authToken)' "configuração/token do npm"                             alto
chk /.yarnrc.yml       'npmScopes:|npmRegistries:|npmAuthToken:|nodeLinker:'  "configuração do yarn"                                  medio
chk /package.json      '"(dependencies|devDependencies|scripts)"'            "lista de dependências (facilita ataque)"               baixo
chk /package-lock.json '"lockfileVersion"'                                    "árvore exata de dependências"                          baixo
chk /yarn.lock         '^# yarn lockfile'                                     "árvore exata de dependências"                          baixo
chk /pnpm-lock.yaml    '^lockfileVersion'                                     "árvore exata de dependências"                          baixo
chk /.DS_Store         'Bud1'                                                 "lista de arquivos do computador do dev"                baixo
chk /backup.sql        'INSERT INTO|CREATE TABLE'                             "cópia do banco"                                        alto
chk /dump.sql          'INSERT INTO|CREATE TABLE'                             "cópia do banco"                                        alto
chk /phpinfo.php       'PHP Version'                                          "informações do servidor"                               medio
[ "$achou" = 0 ] && ok "nenhum arquivo sensível comum respondeu com conteúdo real"
# lembrete: 403 em /.git/ NÃO basta se /.git/HEAD abre; por isso o teste é direto nos arquivos.

say; say "== 3) Mapas de código (source maps) no JavaScript de produção"
s=$(get "$URL/"); maps=0; n=0
if [ "$s" = 200 ]; then
  for js in $(grep -oE 'src="[^"]+\.js(\?[^"]*)?"' "$T/corpo" 2>/dev/null | sed 's/^src="//;s/"$//' | grep -vE '^https?://' | head -5); do
    n=$((n+1)); caminho="${js%%\?*}"; case "$caminho" in /*) ;; *) caminho="/$caminho";; esac
    ms=$(get -I "$URL$caminho.map"); if [ "$ms" = 200 ]; then ct=$(hdr content-type); case "$ct" in *html*) ;; *) maps=$((maps+1));; esac; fi
  done
  if [ "$n" = 0 ]; then info "não achei scripts na página inicial (talvez exija login): conferir à mão"
  elif [ "$maps" -gt 0 ]; then medio "$maps de $n scripts têm .map público (mostra o código original)"; else ok "$n scripts verificados, nenhum .map público"; fi
  # scripts de terceiros sem SRI
  ext=$(grep -ciE '<script[^>]+src="https?://' "$T/corpo" 2>/dev/null); sri=$(grep -iE '<script[^>]+src="https?://' "$T/corpo" 2>/dev/null | grep -ci 'integrity=')
  [ "${ext:-0}" -gt "${sri:-0}" ] && baixo "scripts de CDN externo sem integrity (SRI): $((ext-sri)) de $ext"
else info "página inicial respondeu $s: itens 3 e 4 limitados"; fi

say; say "== 4) Cabeçalhos de segurança da página inicial"
get -I "$URL/" >/dev/null; [ -s "$T/cab" ] || get "$URL/" >/dev/null
h=$(hdr strict-transport-security); [ "$ESQ" = https ] && { [ -n "$h" ] && ok "HSTS: $h" || medio "sem Strict-Transport-Security"; }
csp=$(hdr content-security-policy)
if [ -z "$csp" ]; then medio "sem Content-Security-Policy"; else
  ok "CSP presente"
  for d in default-src object-src base-uri frame-ancestors; do echo "$csp" | grep -q "$d" || baixo "CSP sem a diretiva $d"; done
  echo "$csp" | grep -q "unsafe-eval" && medio "CSP permite 'unsafe-eval' (nonce/hash não resolve isso)"
  echo "$csp" | grep -E "script-src[^;]*'unsafe-inline'" | grep -qE "nonce-|strict-dynamic|sha256-" || { echo "$csp" | grep -qE "script-src[^;]*'unsafe-inline'" && medio "CSP permite scripts inline sem nonce/hash"; }
fi
lm=$(hdr last-modified); [ -n "$lm" ] && baixo "Last-Modified da página inicial ($lm) mostra quando o sistema foi atualizado pela última vez"
[ -n "$(hdr x-content-type-options)" ] && ok "X-Content-Type-Options" || baixo "sem X-Content-Type-Options: nosniff"
{ [ -n "$(hdr x-frame-options)" ] || echo "$csp" | grep -q frame-ancestors; } && ok "proteção contra clickjacking" || medio "sem X-Frame-Options nem frame-ancestors (clickjacking)"
[ -n "$(hdr referrer-policy)" ] && ok "Referrer-Policy" || baixo "sem Referrer-Policy"
[ -n "$(hdr permissions-policy)" ] && ok "Permissions-Policy" || baixo "sem Permissions-Policy"
[ -n "$(hdr x-powered-by)" ] && baixo "X-Powered-By revela a tecnologia: $(hdr x-powered-by)"
sv=$(hdr server); [ -n "$sv" ] && echo "$sv" | grep -qE '[0-9]+\.[0-9]+' && baixo "Server revela versão: $sv"
# cookies na página pública
grep -i '^set-cookie:' "$T/cab" 2>/dev/null | tr -d '\r' | while IFS= read -r l; do
  nome=$(echo "${l#*:}" | sed 's/^ *//;s/=.*//'); fl=$(echo "$l" | tr 'A-Z' 'a-z')
  m=""; echo "$fl" | grep -q httponly || m="$m HttpOnly"; { [ "$ESQ" = https ] && ! echo "$fl" | grep -q 'secure'; } && m="$m Secure"; echo "$fl" | grep -q samesite || m="$m SameSite"
  [ -n "$m" ] && echo "[MEDIO] cookie '$nome' sem:$m" || echo "[OK]    cookie '$nome' com HttpOnly/Secure/SameSite"
done > "$T/cookies"; cat "$T/cookies"; MEDIO=$((MEDIO + $(grep -c '^\[MEDIO\]' "$T/cookies")))

say; say "== 5) CORS (origem inventada não pode ser aceita)"
for p in / /api/; do
  "${C[@]}" -o /dev/null -D "$T/cab" -H 'Origin: https://origem-invalida.example' "$URL$p" 2>/dev/null
  ao=$(hdr access-control-allow-origin); ac=$(hdr access-control-allow-credentials)
  if [ "$ao" = "https://origem-invalida.example" ]; then
    [ "$(echo "$ac" | tr A-Z a-z)" = true ] && alto "CORS reflete qualquer origem COM credenciais em $p" || medio "CORS reflete qualquer origem em $p (sem credenciais)"
  elif [ "$ao" = "*" ]; then medio "CORS '*' em $p (confirme que não há dado de usuário ali)"; else ok "CORS em $p não aceita origem estranha"; fi
done

say; say "== 6) Página de erro (não pode vazar pilha de erro nem caminhos)"
r=$(od -An -N6 -tx1 /dev/urandom | tr -d ' \n')
for p in "/api/__sonda_$r" "/__sonda_$r"; do
  s=$(get "$URL$p"); vaz=$(head -c 4000 "$T/corpo" | grep -aoE 'at Object\.<anonymous>|node_modules/|/var/task/|/app/[a-z]+\.js|Traceback|SQLException|PrismaClient|SQLITE_|stack trace|ReferenceError|TypeError' | head -1)
  [ -n "$vaz" ] && alto "$p ($s) vaza detalhe interno: $vaz" || ok "$p ($s) sem detalhe interno"
  head -c 600 "$T/corpo" | grep -qaE "Cannot (GET|POST|PUT|DELETE)|<pre>Error|Whitelabel Error|Not Found</title>.*nginx|Werkzeug|ASP\.NET" && medio "$p ($s): página de erro PADRÃO do framework (revela a tecnologia); troque por uma resposta curta"
done
get -X POST -H 'Content-Type: application/json' -d '{"x":' "$URL/api/login" >/dev/null 2>&1
head -c 4000 "$T/corpo" | grep -qaE 'SyntaxError|Unexpected token|at JSON\.parse|at Object|node_modules' && medio "JSON quebrado em /api/login mostra detalhe interno" || ok "JSON quebrado em /api/login: erro genérico"

say; say "== 7) Política de divulgação e robôs de IA (informativo)"
s=$(get "$URL/.well-known/security.txt"); if [ "$s" = 200 ] && grep -qi '^contact:' "$T/corpo"; then ok "security.txt com Contact"; else info "sem /.well-known/security.txt (opcional; boa prática para site público)"; fi
s=$(get "$URL/robots.txt"); if [ "$s" = 200 ] && ! html; then grep -qiE 'GPTBot|ClaudeBot|CCBot|Google-Extended' "$T/corpo" && ok "robots.txt trata robôs de IA" || info "robots.txt não cita robôs de IA (decisão sua; sistema com login geralmente bloqueia tudo)"; else info "sem robots.txt"; fi

if [ "$SONDA_CACHE" = 1 ]; then
  say; say "== 8) Sonda de envenenamento de cache (X-Forwarded-Host) — SÓ SE O SITE É SEU"
  CA=$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n'); CB=$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n'); CP=$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')
  if ! [[ "$CA" =~ ^[0-9a-f]{16}$ && "$CB" =~ ^[0-9a-f]{16}$ && "$CP" =~ ^[0-9a-f]{16}$ && "$CA" != "$CB" ]]; then info "sem aleatoriedade confiável: sonda cancelada"; else
    hit=0; for i in 1 2 3; do get -I "$URL/?__cb=$CA" >/dev/null; grep -qiE '^(cf-cache-status: *HIT|x-cache: *Hit|age: *[1-9])' "$T/cab" && { hit=1; break; }; done
    get -I "$URL/?__cb=$CB" >/dev/null
    if [ "$hit" != 1 ] || grep -qiE '^(cf-cache-status: *HIT|x-cache: *Hit|age: *[1-9])' "$T/cab"; then info "isolamento por query não provado (ou o site não usa cache): sonda NÃO executada; use um ambiente de teste"; else
      "${C[@]}" -o "$T/p_corpo" -D "$T/p_cab" -H 'X-Forwarded-Host: sonda-cache.invalid' -H 'X-Forwarded-Scheme: nothttps' "$URL/?__cb=$CP" 2>/dev/null
      "${C[@]}" -o "$T/l_corpo" -D "$T/l_cab" "$URL/?__cb=$CP" 2>/dev/null
      if grep -q 'sonda-cache.invalid' "$T/p_corpo" "$T/p_cab" 2>/dev/null; then
        if grep -qiE '^(cf-cache-status: *HIT|x-cache: *Hit|age: *[1-9])' "$T/l_cab" && grep -q 'sonda-cache.invalid' "$T/l_corpo" "$T/l_cab" 2>/dev/null; then alto "ENVENENAMENTO DE CACHE CONFIRMADO (X-Forwarded-Host)"; else medio "cabeçalho X-Forwarded-Host é refletido na resposta (sem confirmação de cache)"; fi
      else ok "X-Forwarded-Host não é refletido"; fi
    fi
  fi
fi

say; say "== Resumo: $ALTO alto(s), $MEDIO médio(s), $BAIXO baixo(s)"
say "Esta sondagem só vê a borda. NÃO prova: controle de acesso entre usuários, login/sessão, injeção, lógica de negócio, registros internos. Isso é o /checkup-seguranca."
[ "$ALTO" -gt 0 ] && exit 1 || exit 0
