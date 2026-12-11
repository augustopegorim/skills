#!/usr/bin/env bash
# Sondagem PASSIVA da borda de um site (o que qualquer pessoa na internet enxerga). Só GET/HEAD/OPTIONS com limite de tempo;
# nunca imprime o conteúdo de arquivo sensível nem o valor de segredo (só "achei / não achei"); não manda carga destrutiva nem força bruta.
#   bash borda.sh https://dominio.com.br                       sondagem normal (segura)
#   bash borda.sh https://dominio.com.br --sonda-cache         inclui a sonda de envenenamento de cache (SÓ em site/ambiente SEU; ver SKILL.md)
#        a sonda de cache só roda em domínio da lista BORDA_PROPRIOS (padrão: patrimoniocode.com) ou com --autorizado
#   bash borda.sh https://dominio.com.br --comparar ARQ        grava os achados desta rodada em ARQ e mostra só o que mudou desde a anterior
# Resultado: linhas [ALTO] [MEDIO] [BAIXO] [INFO] [OK] e um resumo. Código de saída 1 se houver [ALTO].
# Ideia baseada na skill web-perimeter-owasp-2025-audit do ECC (MIT); testes extras adaptados do Claude-BugHunter (CC BY 4.0). Ver ORIGEM.md.
set -uo pipefail
URL=""; SONDA_CACHE=0; AUTORIZADO=0; COMPARAR=""
uso() { echo "Uso: bash borda.sh https://seu-dominio [--sonda-cache [--autorizado]] [--comparar ARQUIVO]"; exit 2; }
while [ $# -gt 0 ]; do
  case "$1" in
    --sonda-cache) SONDA_CACHE=1;;
    --autorizado)  AUTORIZADO=1;;
    --comparar)    [ -n "${2:-}" ] || uso; COMPARAR="$2"; shift;;
    --comparar=*)  COMPARAR="${1#*=}"; [ -n "$COMPARAR" ] || uso;;
    -*) uso;;
    *) [ -z "$URL" ] && URL="$1" || uso;;
  esac; shift
done
case "$URL" in https://*|http://*) ;; *) uso;; esac
URL="${URL%/}"; HOST="${URL#*://}"; HOST="${HOST%%/*}"; ESQ="${URL%%://*}"; HOSTN="${HOST%%:*}"
BORDA_PROPRIOS="${BORDA_PROPRIOS:-patrimoniocode.com}"
command -v curl >/dev/null || { echo "Precisa do curl."; exit 2; }
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
C=(curl -sS --connect-timeout 4 --max-time 8)      # todo pedido tem limite de tempo
ALTO=0; MEDIO=0; BAIXO=0
say() { printf '%s\n' "$*" >> "$T/saida"; [ -n "$COMPARAR" ] || printf '%s\n' "$*"; }   # com --comparar, a saída completa fica só no arquivo temporário
alto()  { ALTO=$((ALTO+1));   say "[ALTO]  $*"; }
medio() { MEDIO=$((MEDIO+1)); say "[MEDIO] $*"; }
baixo() { BAIXO=$((BAIXO+1)); say "[BAIXO] $*"; }
ok()    { say "[OK]    $*"; }
info()  { say "[INFO]  $*"; }
get()   { "${C[@]}" -o "$T/corpo" -D "$T/cab" -w '%{http_code}' "$@" 2>/dev/null || echo 000; }   # status; corpo em $T/corpo
hdr()   { grep -i "^$1:" "$T/cab" 2>/dev/null | tail -1 | tr -d '\r' | cut -d: -f2- | sed 's/^ *//'; }
html()  { head -c 400 "$T/corpo" | grep -qiE '<!doctype|<html'; }
rnd()   { od -An -N6 -tx1 /dev/urandom | tr -d ' \n'; }

say "== Sondagem da borda: $URL ($(date '+%d/%m/%Y %H:%M'))"

say; say "== 1) HTTP -> HTTPS, certificado e versões antigas de TLS"
if [ "$ESQ" = https ]; then
  s=$(get -I "http://$HOST/"); loc=$(hdr location)
  case "$s" in 301|302|307|308) case "$loc" in https://*) ok "http:// redireciona para https:// ($s)";; *) medio "http:// redireciona ($s) mas não para https: $loc";; esac;;
    000) info "http:// não respondeu (porta 80 fechada: normal atrás de túnel)";; *) medio "http:// responde $s sem redirecionar para https";; esac
  PORTA=443; case "$HOST" in *:*) PORTA="${HOST##*:}";; esac
  fim=$(echo | timeout 8 openssl s_client -connect "$HOSTN:$PORTA" -servername "$HOSTN" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
  if [ -n "$fim" ]; then d=$(( ( $(date -d "$fim" +%s 2>/dev/null || echo 0) - $(date +%s) ) / 86400 ))
    [ "$d" -lt 0 ] && alto "certificado VENCIDO ($fim)" || { [ "$d" -lt 15 ] && medio "certificado vence em $d dias ($fim)" || ok "certificado válido por mais $d dias"; }
  else info "não consegui ler o certificado (openssl indisponível ou porta 443 fechada)"; fi
  # TLS 1.0/1.1: o openssl daqui precisa conseguir OFERECER a versão antiga (SECLEVEL=0); se não conseguir, "não testado".
  if command -v openssl >/dev/null; then
    for v in tls1:1.0 tls1_1:1.1; do
      o=$(echo | timeout 8 openssl s_client "-${v%%:*}" -cipher 'DEFAULT:@SECLEVEL=0' -connect "$HOSTN:$PORTA" -servername "$HOSTN" 2>&1)
      if echo "$o" | grep -qiE 'unknown option|no protocols available|unsupported protocol'; then info "TLS ${v#*:}: não testado (o openssl desta máquina não oferece essa versão)"
      elif echo "$o" | grep -qE 'Cipher is [A-Z0-9]' && ! echo "$o" | grep -q 'Cipher is (NONE)'; then medio "servidor ACEITA TLS ${v#*:} (versão antiga e insegura; deixe só 1.2 e 1.3)"
      elif echo "$o" | grep -qiE 'alert protocol version|Cipher is \(NONE\)|wrong version|handshake failure'; then ok "TLS ${v#*:} recusado"
      else info "TLS ${v#*:}: não testado (sem resposta clara)"; fi
    done
  else info "TLS 1.0/1.1: não testado (sem openssl)"; fi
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
chk /.env.local        '^[A-Z][A-Z0-9_]+='                                    "variáveis de ambiente/senhas"                          alto
chk /docker-compose.yml '^services:|^version:'                                "configuração dos contêineres"                          alto
chk /docker-compose.zima.yml '^services:|^version:'                           "configuração real do servidor (senhas/tokens)"         alto
chk /docker-compose.override.yml '^services:|^version:'                       "configuração real do servidor (senhas/tokens)"         alto
chk /Dockerfile        '^FROM '                                               "receita do contêiner (mostra como o sistema é montado)" alto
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
chk /build-info.json   '"(version|commit|build|git)'                          "versão/commit publicado (informativo)"                 baixo
chk /version           '[0-9]+\.[0-9]+'                                       "versão publicada (informativo)"                        baixo
chk /api/version       '[0-9]+\.[0-9]+'                                       "versão publicada (informativo)"                        baixo
chk /server-status     'Server Status|Server uptime|Total Accesses'           "painel de status do servidor web"                      baixo
chk /metrics           '^# (HELP|TYPE) '                                      "métricas internas (Prometheus)"                        baixo
[ "$achou" = 0 ] && ok "nenhum arquivo sensível comum respondeu com conteúdo real"
# lembrete: 403 em /.git/ NÃO basta se /.git/HEAD abre; por isso o teste é direto nos arquivos.

say; say "== 3) JavaScript público: mapas de código (source maps) e segredos esquecidos"
# Percorre TODOS os .js citados na página inicial e dentro dos próprios .js (até 120). Arquivo que pede login (401/403) não conta.
s=$(get "$URL/"); cp "$T/corpo" "$T/index" 2>/dev/null || : > "$T/index"
maps=0; n=0; coment=0; logado=0; : > "$T/segredos"; : > "$T/vistos"
refs() { grep -aoE "(src=|[\"'])[\"']?[A-Za-z0-9_./-]+\.js(\?[^\"' ]*)?[\"']" "$1" 2>/dev/null | sed -E "s/^src=//; s/^[\"']+//; s/[\"']+$//; s/\?.*$//; s#^\./##" | grep -vE '^(https?:)?//' | grep -E '^[A-Za-z0-9_./-]+\.js$'; }
segredo() { # arquivo-local  caminho-publicado   (anota só o TIPO; o valor nunca é impresso)
  local f=$1 p=$2
  grep -aqE 'sk-ant-[A-Za-z0-9_-]{20,}'                  "$f" && echo "alto|$p|chave da Anthropic (sk-ant-)" >> "$T/segredos"
  grep -aqE 'AKIA[0-9A-Z]{16}'                           "$f" && echo "alto|$p|chave da AWS (AKIA)" >> "$T/segredos"
  grep -aqE 'gh[pousr]_[A-Za-z0-9]{30,}'                 "$f" && echo "alto|$p|token do GitHub (ghp_)" >> "$T/segredos"
  grep -aqE 'AIza[0-9A-Za-z_-]{35}'                      "$f" && echo "alto|$p|chave do Google (AIza; confira se é chave pública restrita)" >> "$T/segredos"
  grep -aqE -- '-----BEGIN [A-Z ]*PRIVATE KEY-----'      "$f" && echo "alto|$p|chave privada (BEGIN PRIVATE KEY)" >> "$T/segredos"
  grep -aqiE "[\"'](api_?key|apikey|client_secret|secret|access_token|token|password|senha)[\"'] *: *[\"'][A-Za-z0-9_+/=.-]{8,}[\"']" "$f" && echo "medio|$p|possível segredo em campo api_key/secret/token/password" >> "$T/segredos"
  return 0
}
if [ "$s" = 200 ]; then
  segredo "$T/index" "/"
  grep -aqiE 'polyfill\.io' "$T/index" && alto "a página inicial carrega polyfill.io (domínio comprometido em 2024: troque por cópia própria)"
  refs "$T/index" > "$T/fila"; i=1
  while [ "$n" -lt 120 ]; do
    js=$(sed -n "${i}p" "$T/fila"); [ -n "$js" ] || break; i=$((i+1))
    caminho="/${js#/}"; grep -qxF "$caminho" "$T/vistos" && continue; echo "$caminho" >> "$T/vistos"
    st=$(get "$URL$caminho")
    case "$st" in 401|403) logado=$((logado+1)); continue;; 200) ;; *) continue;; esac
    html && continue
    n=$((n+1)); cp "$T/corpo" "$T/js"
    segredo "$T/js" "$caminho"
    refs "$T/js" >> "$T/fila"
    mref=$(tail -c 600 "$T/js" | grep -aoE 'sourceMappingURL=[^ *"'"'"']+' | tail -1 | cut -d= -f2-)
    alvo="$caminho.map"
    if [ -n "$mref" ]; then coment=$((coment+1))
      case "$mref" in data:*) maps=$((maps+1)); continue;; http*|//*) alvo="";; /*) alvo="$mref";; *) alvo="${caminho%/*}/$mref";; esac   # data: = mapa embutido no próprio .js
    fi
    if [ -n "$alvo" ]; then ms=$(get -I "$URL$alvo"); if [ "$ms" = 200 ]; then ct=$(hdr content-type); case "$ct" in *html*) ;; *) maps=$((maps+1));; esac; fi; fi
  done
  if [ "$n" = 0 ]; then info "não achei scripts públicos na página inicial (talvez exija login): conferir à mão"
  elif [ "$maps" -gt 0 ]; then medio "$maps de $n scripts têm .map público (mostra o código original)"; else ok "$n scripts verificados, nenhum .map público"; fi
  [ "$coment" -gt 0 ] && [ "$maps" = 0 ] && info "$coment script(s) citam sourceMappingURL, mas o .map não abre (pode tirar o comentário do build)"
  [ "$logado" -gt 0 ] && info "$logado script(s) pedem login (401/403): não entram na contagem"
  [ "$n" -ge 120 ] && info "parei em 120 scripts (limite da sondagem)"
  if [ -s "$T/segredos" ]; then
    sort -u "$T/segredos" > "$T/seg2"
    while IFS='|' read -r g p tp; do "$g" "segredo no JavaScript público: $p ($tp) — o valor NÃO é mostrado; troque a chave e tire do front-end"; done < "$T/seg2"
  else ok "nenhum padrão de segredo no JavaScript público ($((n+1)) arquivos, contando a página)"; fi
  # scripts de terceiros sem SRI
  ext=$(grep -ciE '<script[^>]+src="https?://' "$T/index" 2>/dev/null); sri=$(grep -iE '<script[^>]+src="https?://' "$T/index" 2>/dev/null | grep -ci 'integrity=')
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
  # curinga em script-src (ou default-src, se não houver script-src): qualquer um consegue publicar script nesses lugares
  ss=$(echo "$csp" | tr ';' '\n' | grep -iE '^ *script-src( |$)' | head -1); [ -n "$ss" ] || ss=$(echo "$csp" | tr ';' '\n' | grep -iE '^ *default-src( |$)' | head -1)
  read -ra tks <<< "$ss"; cur=""
  for tk in "${tks[@]:1}"; do h2="${tk#https://}"; h2="${h2#http://}"
    case "$h2" in
      '*'|https:|http:|data:|'*.'*|*'.*'*) cur="$cur $tk";;
      cdn.jsdelivr.net|cdn.jsdelivr.net/|cdn.jsdelivr.net/npm|cdn.jsdelivr.net/npm/|cdn.jsdelivr.net/gh|cdn.jsdelivr.net/gh/) cur="$cur $tk";;
      unpkg.com|unpkg.com/|raw.githubusercontent.com|raw.githubusercontent.com/|*.github.io|*.github.io/) cur="$cur $tk";;
    esac
  done
  [ -n "$cur" ] && medio "CSP aceita script de lugar aberto (qualquer um publica lá):$cur" || ok "CSP sem curinga/CDN aberta em script-src"
  # script-src-attr (padrão Helmet: 'none'): barra onclick=/onerror= escritos no HTML; sem ela vale o script-src
  sattr=$(echo "$csp" | tr ';' '\n' | grep -iE '^ *script-src-attr( |$)' | head -1)
  if [ -n "$sattr" ]; then
    if echo "$sattr" | grep -q "'unsafe-inline'"; then medio "CSP script-src-attr permite 'unsafe-inline' (onclick=/onerror= escritos no HTML rodam)"
    elif echo "$sattr" | grep -q "'none'"; then ok "CSP script-src-attr 'none'"
    else info "CSP script-src-attr:${sattr} (confira)"; fi
  elif echo "$ss" | grep -q "'unsafe-inline'"; then baixo "CSP sem script-src-attr 'none': como o script-src aceita inline, onclick=/onerror= escritos no HTML também rodam"
  else baixo "CSP sem script-src-attr 'none' (hoje herdado do script-src; deixar explícito, padrão Helmet)"; fi
fi
lm=$(hdr last-modified); [ -n "$lm" ] && baixo "Last-Modified da página inicial ($lm) mostra quando o sistema foi atualizado pela última vez"
[ -n "$(hdr x-content-type-options)" ] && ok "X-Content-Type-Options" || baixo "sem X-Content-Type-Options: nosniff"
clk() { # prefixo da mensagem; usa o $T/cab atual. Vale o VALOR, não só a presença.
  local xfo fa; xfo=$(hdr x-frame-options | tr 'a-z' 'A-Z' | tr -d ' ')
  fa=$(hdr content-security-policy | tr ';' '\n' | grep -i 'frame-ancestors' | head -1 | sed -E 's/^ *frame-ancestors *//')
  if echo " $fa " | grep -qE " (\*|https?:|[^ ]*\*[^ ]*) "; then medio "${1}frame-ancestors '$fa' deixa qualquer site enquadrar a página (clickjacking)"; return; fi
  if [ -n "$fa" ] && ! echo " $fa " | sed -E "s/ ('none'|'self') / /g; s/ ('none'|'self') / /g" | grep -q '[^ ]'; then ok "${1}proteção contra clickjacking"; return; fi
  case "$xfo" in DENY|SAMEORIGIN) ok "${1}proteção contra clickjacking"; return;; esac
  if [ -n "$fa" ]; then info "${1}frame-ancestors permite estes sites enquadrarem a página: $fa (confira se são seus)"
  else medio "${1}sem X-Frame-Options nem frame-ancestors (clickjacking)"; fi
}
clk ""
[ -n "$(hdr referrer-policy)" ] && ok "Referrer-Policy" || baixo "sem Referrer-Policy"
[ -n "$(hdr permissions-policy)" ] && ok "Permissions-Policy" || baixo "sem Permissions-Policy"
# cabeçalhos do padrão Helmet que costumam faltar (vale o VALOR, não só a presença)
hx=$(hdr origin-agent-cluster | tr -d ' ')
[ "$hx" = "?1" ] && ok "Origin-Agent-Cluster: ?1" || baixo "sem Origin-Agent-Cluster: ?1 (o navegador pode pôr a página no mesmo processo de outras do mesmo site)${hx:+ — veio: $hx}"
hx=$(hdr x-permitted-cross-domain-policies | tr 'A-Z' 'a-z' | tr -d ' ')
[ "$hx" = none ] && ok "X-Permitted-Cross-Domain-Policies: none" || baixo "sem X-Permitted-Cross-Domain-Policies: none (leitor de PDF/Flash antigo pode ler dados do site)${hx:+ — veio: $hx}"
hx=$(hdr x-dns-prefetch-control | tr 'A-Z' 'a-z' | tr -d ' ')
[ "$hx" = off ] && ok "X-DNS-Prefetch-Control: off" || baixo "sem X-DNS-Prefetch-Control: off (o navegador consulta o DNS dos links da página antes do clique)${hx:+ — veio: $hx}"
[ -n "$(hdr x-powered-by)" ] && baixo "X-Powered-By revela a tecnologia: $(hdr x-powered-by)"
sv=$(hdr server); [ -n "$sv" ] && echo "$sv" | grep -qE '[0-9]+\.[0-9]+' && baixo "Server revela versão: $sv"
# cookies na página pública
grep -i '^set-cookie:' "$T/cab" 2>/dev/null | tr -d '\r' | while IFS= read -r l; do
  nome=$(echo "${l#*:}" | sed 's/^ *//;s/=.*//'); fl=$(echo "$l" | tr 'A-Z' 'a-z')
  m=""; echo "$fl" | grep -q httponly || m="$m HttpOnly"; { [ "$ESQ" = https ] && ! echo "$fl" | grep -q 'secure'; } && m="$m Secure"; echo "$fl" | grep -q samesite || m="$m SameSite"
  [ -n "$m" ] && echo "[MEDIO] cookie '$nome' sem:$m" || echo "[OK]    cookie '$nome' com HttpOnly/Secure/SameSite"
  echo "$fl" | grep -qE ';[[:space:]]*domain=' && echo "[MEDIO] cookie '$nome' com Domain= (vale também para todos os subdomínios); tire o Domain e use o prefixo __Host-"
done > "$T/cookies"; while IFS= read -r l; do say "$l"; done < "$T/cookies"; MEDIO=$((MEDIO + $(grep -c '^\[MEDIO\]' "$T/cookies")))
# a tela de login separada (se existir) também não pode ser enquadrada
s=$(get -I "$URL/login"); case "$s" in 200) clk "/login: ";; 301|302|303|307|308) info "/login redireciona ($s): a proteção vale na página de destino";; *) info "/login não existe ($s): login fica na página inicial";; esac

say; say "== 5) CORS (origem inventada não pode ser aceita)"
ORIGENS=("https://origem-invalida.example" "null" "https://$HOSTN.evil.example" "https://evil$HOSTN"); [ "$ESQ" = https ] && ORIGENS+=("http://$HOST")
for p in / /api/; do
  ruim=0
  for o in "${ORIGENS[@]}"; do
    "${C[@]}" -o /dev/null -D "$T/cab" -H "Origin: $o" "$URL$p" 2>/dev/null
    ao=$(hdr access-control-allow-origin); ac=$(hdr access-control-allow-credentials)
    if [ -n "$ao" ] && [ "$ao" = "$o" ]; then ruim=1
      if [ "$o" = "https://origem-invalida.example" ]; then
        [ "$(echo "$ac" | tr A-Z a-z)" = true ] && alto "CORS reflete qualquer origem COM credenciais em $p" || medio "CORS reflete qualquer origem em $p (sem credenciais)"
      else
        [ "$(echo "$ac" | tr A-Z a-z)" = true ] && alto "CORS aceita a origem '$o' COM credenciais em $p" || medio "CORS aceita a origem '$o' em $p (sem credenciais)"
      fi
    elif [ "$ao" = "*" ]; then ruim=1; medio "CORS '*' em $p (confirme que não há dado de usuário ali)"; break; fi
  done
  [ "$ruim" = 0 ] && ok "CORS em $p não aceita origem estranha (${#ORIGENS[@]} origens testadas, inclusive null e imitações do domínio)"
done
# preflight: o navegador pergunta antes de um DELETE vindo de outro site
"${C[@]}" -X OPTIONS -o /dev/null -D "$T/cab" -H 'Origin: https://origem-invalida.example' -H 'Access-Control-Request-Method: DELETE' "$URL/api/x" 2>/dev/null
ao=$(hdr access-control-allow-origin); ac=$(hdr access-control-allow-credentials); am=$(hdr access-control-allow-methods)
if [ "$ao" = "https://origem-invalida.example" ] || { [ "$ao" = "*" ] && echo "$am" | grep -qiE 'DELETE|\*'; }; then
  [ "$(echo "$ac" | tr A-Z a-z)" = true ] && alto "preflight (OPTIONS) libera DELETE de origem estranha COM credenciais em /api/x" || medio "preflight (OPTIONS) libera DELETE de origem estranha em /api/x"
else ok "preflight (OPTIONS) com origem estranha não é liberado"; fi

say; say "== 6) Página de erro (não pode vazar pilha de erro nem caminhos)"
r=$(rnd)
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

say; say "== 8) Documentação da API exposta (Swagger/OpenAPI: entrega o mapa de todas as rotas)"
achou=0
for p in /swagger.json /openapi.json /api-docs /api/swagger.json /api/openapi.json /.well-known/openapi.json; do
  chk "$p" '"(openapi|swagger)"|"paths" *:' "documentação da API com a lista de rotas" medio
done
[ "$achou" = 0 ] && ok "nenhuma documentação de API pública nos endereços comuns"

say; say "== 9) Cache guardando dado de quem está logado (Web Cache Deception)"
r=$(rnd); get -I "$URL/api/sonda$r.css" >/dev/null; s=$(get -I "$URL/api/sonda$r.css")
cs=$(hdr cf-cache-status); ag=$(hdr age); xc=$(hdr x-cache)
if echo "$cs $xc" | grep -qiE 'HIT' || { [ -n "$ag" ] && [ "$ag" -gt 0 ] 2>/dev/null; }; then
  alto "/api/....css veio do CACHE na 2ª vez ($s, cache: ${cs:-$xc}${ag:+, age $ag}): a CDN pode guardar a resposta de um logado e entregar a outro; regra de cache não pode valer em /api/"
else ok "/api/....css não é guardado no cache ($s${cs:+, cf-cache-status $cs})"; fi
get -I "$URL/api/" >/dev/null; cc=$(hdr cache-control | tr 'A-Z' 'a-z')
echo "$cc" | grep -qE 'no-store|private' && ok "/api/ responde com Cache-Control $cc" || medio "/api/ responde sem Cache-Control no-store/private (${cc:-ausente}): CDN ou navegador podem guardar dado de usuário"

say; say "== 10) Cabeçalhos de host refletidos (base para envenenar cache e link de senha falso)"
refl=0; nh=0
for hh in X-Forwarded-Host X-Host X-Forwarded-Server X-HTTP-Host-Override X-Original-URL X-Rewrite-URL Forwarded; do
  r=$(rnd); val="sonda$r.invalid"; nh=$((nh+1))
  [ "$hh" = Forwarded ] && hv="host=$val" || hv="$val"
  [ "$hh" = X-Original-URL ] || [ "$hh" = X-Rewrite-URL ] && hv="//$val/"
  "${C[@]}" -o "$T/hcorpo" -D "$T/cab" -H "$hh: $hv" "$URL/?cb=$r" 2>/dev/null
  onde=""; head -c 200000 "$T/hcorpo" 2>/dev/null | grep -aqF "$val" && onde="$onde corpo"
  for c in location set-cookie link; do grep -i "^$c:" "$T/cab" 2>/dev/null | grep -qF "$val" && onde="$onde $c"; done
  [ -n "$onde" ] && { refl=1; medio "cabeçalho $hh é refletido na resposta ($onde ): dá para envenenar cache ou montar link falso"; }
done
[ "$refl" = 0 ] && ok "nenhum dos $nh cabeçalhos de host é refletido (corpo, Location, Set-Cookie, Link)"

say; say "== 11) DNS do e-mail: SPF, DMARC e CAA (e-mail falso de cobrança em nome do domínio)"
DOM="${HOSTN#www.}"
dns() { # nome tipo -> uma linha por registro; retorno 3 = não deu para consultar
  local o
  if command -v dig >/dev/null; then o=$(dig +short +time=4 +tries=1 "$2" "$1" 2>/dev/null) || return 3
    printf '%s\n' "$o" | sed -E 's/" "//g; s/^"//; s/"$//' | grep -v '^;'; return 0
  elif command -v nslookup >/dev/null; then o=$(timeout 8 nslookup -type="$2" "$1" 2>/dev/null)
    echo "$o" | grep -qiE 'timed out|no servers' && return 3
    if [ "$2" = TXT ]; then echo "$o" | sed -n 's/.*text = //p' | sed -E 's/" "//g; s/^"//; s/"$//'; else echo "$o" | grep -iE 'issue|iodef|rdata_257'; fi; return 0
  else o=$("${C[@]}" -H 'accept: application/dns-json' "https://cloudflare-dns.com/dns-query?name=$1&type=$2" 2>/dev/null) || return 3
    echo "$o" | grep -q '"Status"' || return 3
    echo "$o" | tr -d '\n' | grep -oE '"Answer":\[[^]]*\]' | grep -oE '"data":"([^"\\]|\\.)*"' | sed -E 's/^"data":"//; s/"$//; s/\\" \\"//g; s/\\"//g'; return 0
  fi
}
FONTE="DNS por HTTPS (cloudflare-dns.com)"; command -v nslookup >/dev/null && FONTE=nslookup; command -v dig >/dev/null && FONTE=dig
if echo "$DOM" | grep -qE '^[0-9.]+$|^localhost$|^[^.]+$'; then info "endereço sem domínio público ($DOM): DNS não testado"
else
  spf=$(dns "$DOM" TXT); rc=$?
  if [ $rc = 3 ]; then info "SPF/DMARC/CAA: não testado (sem dig/nslookup e sem acesso ao DNS por HTTPS)"
  else
    info "DNS consultado via $FONTE"
    spf=$(echo "$spf" | grep -i '^v=spf1' | head -1)
    if [ -z "$spf" ]; then medio "$DOM sem SPF: qualquer servidor pode mandar e-mail se passando pelo domínio (se não envia e-mail: v=spf1 -all)"
    elif echo "$spf" | grep -qE '(^| )\+?all( |$)' && ! echo "$spf" | grep -qE '[-~?]all'; then alto "SPF de $DOM termina em +all: autoriza o mundo inteiro a mandar e-mail pelo domínio"
    elif echo "$spf" | grep -qE '\?all'; then baixo "SPF de $DOM termina em ?all (neutro: não protege); use -all ou ~all"
    else ok "SPF presente ($(echo "$spf" | grep -oE '[-~]all'))"; fi
    dm=$(dns "_dmarc.$DOM" TXT | grep -i '^v=DMARC1' | head -1)
    if [ -z "$dm" ] && [ "$(echo "$DOM" | tr -cd . | wc -c)" -gt 1 ]; then org="${DOM#*.}"; dm=$(dns "_dmarc.$org" TXT | grep -i '^v=DMARC1' | head -1); fi
    pol=$(echo "$dm" | grep -oiE '(^|;) *p=[a-z]+' | head -1 | sed -E 's/.*p=//' | tr 'A-Z' 'a-z')
    if [ -z "$dm" ]; then alto "$DOM sem DMARC: e-mail falso de cobrança em nome do domínio chega na caixa de entrada (mínimo: v=DMARC1; p=quarantine; se não envia e-mail, p=reject)"
    elif [ "$pol" = none ]; then alto "DMARC de $DOM com p=none (só observa, não bloqueia e-mail falso); suba para quarantine/reject"
    else ok "DMARC com p=$pol"; fi
    caa=$(dns "$DOM" CAA)
    [ -n "$(echo "$caa" | tr -d '[:space:]')" ] && ok "CAA presente (limita quem emite certificado para o domínio)" || info "sem CAA (opcional: limita quais autoridades podem emitir certificado para $DOM)"
  fi
fi

if [ "$SONDA_CACHE" = 1 ]; then
  say; say "== 12) Sonda de envenenamento de cache (X-Forwarded-Host) — SÓ SE O SITE É SEU"
  proprio=0; for dd in ${BORDA_PROPRIOS//,/ }; do { [ "$HOSTN" = "$dd" ] || [[ "$HOSTN" == *".$dd" ]]; } && proprio=1; done
  if [ "$proprio" != 1 ] && [ "$AUTORIZADO" != 1 ]; then info "sonda de cache PULADA: $HOSTN não está em BORDA_PROPRIOS ($BORDA_PROPRIOS); se o site é seu ou você tem autorização por escrito, use --autorizado"; else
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
fi

if [ -n "$COMPARAR" ]; then
  # só as linhas de achado, sem as partes que mudam a cada rodada (números aleatórios, dias do certificado)
  grep -E '^\[(ALTO|MEDIO|BAIXO)\]' "$T/saida" | sed -E 's/sonda_?[0-9a-f]{6,}/sondaX/g; s/[0-9a-f]{12,}/X/g; s/vence em [0-9]+ dias \([^)]*\)/vence em N dias/' | LC_ALL=C sort -u > "$T/agora"
  printf '%s\n' "== Comparação com $COMPARAR ($URL, $(date '+%d/%m/%Y %H:%M'))"
  if [ -f "$COMPARAR" ]; then
    LC_ALL=C sort -u "$COMPARAR" > "$T/antes"
    novos=$(LC_ALL=C comm -13 "$T/antes" "$T/agora"); idos=$(LC_ALL=C comm -23 "$T/antes" "$T/agora")
    if [ -z "$novos$idos" ]; then printf '%s\n' "nada mudou desde a rodada anterior ($(wc -l < "$T/agora") achado(s) iguais)"; else
      [ -n "$novos" ] && { printf '%s\n' "-- NOVOS:"; printf '%s\n' "$novos"; }
      [ -n "$idos" ]  && { printf '%s\n' "-- RESOLVIDOS (sumiram desde a anterior):"; printf '%s\n' "$idos"; }
    fi
  else printf '%s\n' "primeira rodada: $(wc -l < "$T/agora") achado(s) gravados; na próxima mostro só o que mudou"; cat "$T/agora"; fi
  cp "$T/agora" "$COMPARAR" 2>/dev/null || printf '%s\n' "não consegui gravar $COMPARAR"
fi

printf '%s\n' "" "== Resumo: $ALTO alto(s), $MEDIO médio(s), $BAIXO baixo(s)"
printf '%s\n' "Esta sondagem só vê a borda. NÃO prova: controle de acesso entre usuários, login/sessão, injeção, lógica de negócio, registros internos. Isso é o /checkup-seguranca."
[ "$ALTO" -gt 0 ] && exit 1 || exit 0
