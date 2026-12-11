#!/usr/bin/env bash
# Varredura automática do checkup de segurança. Uso: bash varredura.sh [pasta-do-app]   (padrão: pasta atual)
# Cada bloco impresso é SUSPEITA, não falha: abra só a linha apontada e decida.
SKILLDIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="$SKILLDIR/bin:$PATH:$(go env GOPATH 2>/dev/null)/bin"   # ferramentas copiadas para a pasta da skill (bin/) ou instaladas com instalar-ferramentas.sh
cd "${1:-.}" || exit 1
# LIMITE=n muda quantos achados aparecem por bloco (padrão 60; se um bloco chegar no limite, rode de novo com LIMITE maior)
# EXTRAS=1 liga as etapas que usam rede/Docker (imagens e pacotes com versão FIXA): Semgrep, Trivy config, lockfile-lint e
#   govulncheck -mode=binary nos binários de dist/. Sem EXTRAS, só o que roda local (grep, gitleaks, gosec, govulncheck, osv-scanner).
# Documentação (*.md) só entra na busca de segredos (gs); o resto olha só código.
X=(--exclude="*.md"); gs(){ X=(); g "$@"; X=(--exclude="*.md"); }
g(){ t="$1"; shift; r=$(grep -rnEI "${X[@]}" --exclude-dir={node_modules,.git,dist,build,vendor,coverage,.next} \
  --exclude={*.min.js,package-lock.json,yarn.lock,go.sum,*.map,SKILL.md,varredura.sh} "$@" . 2>/dev/null | cut -c1-180 | head -${LIMITE:-60})
  [ -n "$r" ] && printf '\n== %s\n%s\n' "$t" "$r"; }
g "SQL montado com texto (injeção)"  '\.(prepare|query|exec|run|all|get|raw)\(\s*`[^`]*\$\{'
g "SQL concatenado"                  "(SELECT|INSERT|UPDATE|DELETE|WHERE|ORDER BY)[^;]*[\"'\`]\s*\+\s*\w"
g "HTML com dados (XSS)"             'innerHTML|outerHTML|insertAdjacentHTML|document\.write|dangerouslySetInnerHTML|v-html'
g "eval / código dinâmico"           '\beval\(|new Function\(|setTimeout\(\s*["'"'"'`]|vm\.run'
g "Comando do sistema"               'child_process|execSync\(|exec\(|shell:\s*true|exec\.Command\('
gs "Segredo no código"                "(api[_-]?key|secret|token|passw(or)?d|senha|private[_-]?key)\s*[:=]\s*[\"'][^\"']{8,}"
gs "Chave/token conhecido"            'BEGIN (RSA |EC |OPENSSH |)PRIVATE|sk-ant-|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20}|xox[bp]-|AIza[0-9A-Za-z_-]{30}'
g "Hash fraco"                       "createHash\(['\"](md5|sha1)|\bmd5\(|\bsha1\("
g "Aleatório fraco p/ token"         'Math\.random\(|math/rand'
g "TLS desligado"                    'rejectUnauthorized:\s*false|NODE_TLS_REJECT_UNAUTHORIZED|InsecureSkipVerify:\s*true|usesCleartextTraffic="true"'
g "CORS"                             "cors\(|Access-Control-Allow-(Origin|Credentials)"
g "Cookies"                          'res\.cookie\(|Set-Cookie|cookie:\s*\{|httpOnly|sameSite'
g "JWT"                              'jwt\.(sign|verify|decode)|algorithms?:'
g "Arquivo com caminho do usuário"   '(readFile|createReadStream|sendFile|download|unlink|writeFile|rm)\w*\([^)]*req\.(params|query|body)'
g "Redirect com dado do usuário"     'res\.redirect\([^)]*req\.|location\.href\s*=\s*[^;]*(params|query|hash)'
g "URL externa vinda do usuário (SSRF)" '(fetch|axios(\.\w+)?|https?\.get|got|request)\([^)]*req\.(body|query|params)'
g "Mass assignment / prototype"      '\.\.\.req\.body|Object\.assign\([^)]*req\.body|__proto__|merge\([^)]*req\.body'
g "Regex com dado do usuário"        'new RegExp\([^)]*(req\.|params|query)'
g "Erro vazando p/ usuário"          'err(or)?\.stack|res\.(send|json)\([^)]*\berr(or)?\b\)|res\.status\(500\)\.(send|json)\([^)]*\.message'
g "Log com dado sensível"            "console\.(log|info|error)\([^)]*(senha|password|token|secret|cpf|cartao|card)"
g "Token no navegador"               'localStorage\.setItem\([^)]*(token|senha|password|jwt|session)'
g "Limite de corpo / upload"         'express\.json\(|urlencoded\(|bodyParser|multer|busboy|formidable|limits?:'
g "Rate limit"                       'rateLimit|rate-limit|limiter|tooManyRequests|429'
g "Headers de segurança"             'helmet|Content-Security-Policy|Strict-Transport-Security|X-Frame-Options|frame-ancestors|x-powered-by'
g "target=_blank"                    'target=["'"'"']_blank'
g "Rotas de debug/teste"             "app\.(get|post|use)\(['\"]/(debug|test|dev|teste|phpinfo|_)"
echo; echo "== Arquivos sensíveis versionados"; git ls-files 2>/dev/null | grep -Ei '(^|/)\.env($|\.)|\.(pem|key|p12|pfx|jks|keystore|sqlite3?|db|bak|dump)$|id_rsa|credentials' | head
echo "== .gitignore cobre .env?"; grep -qE '^\.env' .gitignore 2>/dev/null && echo sim || echo "NÃO"
echo; echo "== Container / servidor (Dockerfile, compose)"
for f in $(git ls-files 2>/dev/null | grep -E '(^|/)(Dockerfile[^/]*|docker-compose[^/]*\.ya?ml)$'); do
  grep -HnE 'docker\.sock|privileged:\s*true|network_mode:\s*host|:latest|0\.0\.0\.0:|^\s*-\s*"?[0-9]+:[0-9]+"?' "$f" | cut -c1-160
  grep -q '^USER ' "$f" || case "$f" in *Dockerfile*) echo "$f: sem USER (roda como root? confira entrypoint)";; esac
  case "$f" in *compose*) grep -q 'no-new-privileges' "$f" || echo "$f: sem security_opt no-new-privileges";; esac
done
echo "== Android (manifest)"
for f in $(git ls-files 2>/dev/null | grep -E 'AndroidManifest\.xml$'); do grep -HnE 'debuggable="true"|allowBackup="true"|usesCleartextTraffic="true"|exported="true"' "$f" | cut -c1-160; done
echo "== Scripts .sh / Go: segredo, curl inseguro, comando com variável"
grep -rnEI --include=*.sh --include=*.go --exclude-dir={node_modules,.git,dist} 'curl[^|]*(-k|--insecure)|wget[^|]*--no-check-certificate|InsecureSkipVerify|chmod\s+(-R\s+)?777|eval "\$' . 2>/dev/null | cut -c1-160 | head -20
echo "== Trojan Source / caracteres invisíveis (inversão de direção, largura zero, tags) em .js/.go/.ts/.py"
# U+202A–202E e U+2066–2069 (inversão), U+200B–200F (largura zero/direção), U+E0000–E007F (tags). Código não precisa deles:
# achou = abrir a linha (sed -n 'Np' arq | cat -A). Falso positivo comum: regex que REMOVE esses caracteres escrita com o caractere
# literal (prefira \u202E na regex) e ZWJ de emoji (U+200D) em texto.
r=$(LC_ALL=C.UTF-8 grep -rnP --include=*.js --include=*.mjs --include=*.cjs --include=*.ts --include=*.tsx --include=*.go --include=*.py \
  --exclude-dir={node_modules,.git,dist,build,vendor,coverage,.next} '[\x{202A}-\x{202E}\x{2066}-\x{2069}\x{200B}-\x{200F}\x{E0000}-\x{E007F}]' . 2>/dev/null \
  | cut -d: -f1,2 | head -${LIMITE:-60}); echo "${r:-nenhum}"
echo "== Arquivos de exceção do gitleaks"; T=$(git rev-parse --show-toplevel 2>/dev/null); ls .gitleaksignore .gitleaks.toml .gitleaks-baseline.json ${T:+"$T"/.gitleaksignore "$T"/.gitleaks.toml "$T"/.gitleaks-baseline.json} 2>/dev/null | sort -u | grep . || echo "nenhum (falsos positivos vão reaparecer)"
[ -f package.json ] && { echo "== npm audit"; if [ -f package-lock.json ] || [ -f npm-shrinkwrap.json ]; then npm audit --omit=dev --audit-level=high 2>&1 | grep -vi "npm notice" | tail -15; else echo "sem package-lock.json: npm audit não roda e o build não é reproduzível (item D2)"; fi; }
for f in govulncheck gitleaks gosec osv-scanner; do command -v $f >/dev/null || echo "!! $f NÃO instalado — essa checagem foi PULADA (instale: bash $SKILLDIR/instalar-ferramentas.sh)"; done
GOMODS=$(git ls-files 2>/dev/null | grep 'go\.mod$')
# govulncheck nos dois sistemas (agentes de Windows e servidor Linux). Pasta que só compila no outro sistema (sem //go:build)
# é deixada de fora daquela rodada e entra na outra.
govuln_os(){ local out ruins pk; out=$(GOOS=$1 govulncheck ./... 2>&1)
  if echo "$out" | grep -q 'loading packages'; then
    ruins=$(echo "$out" | grep -oE '^/[^:]+\.go' | xargs -r -n1 dirname | sort -u)
    pk=$(GOOS=$1 go list -f '{{.Dir}} {{.ImportPath}}' ./... 2>/dev/null | while read -r d p; do echo "$ruins" | grep -qxF "$d" || echo "$p"; done)
    echo "(fora desta rodada, só compilam no outro sistema: $(echo $ruins | sed "s|$PWD/||g"))"
    [ -n "$pk" ] && out=$(GOOS=$1 govulncheck $pk 2>&1); fi
  echo "$out" | tail -15; }
for gm in $GOMODS; do command -v govulncheck >/dev/null && for os in linux windows; do echo "== govulncheck ($gm, GOOS=$os)"; (cd "$(dirname "$gm")" && govuln_os $os); done; done
# gosec: código Go (comando G204/G702, caminho G304/G703, zip slip G305, bomba G110, TLS G402, math/rand G404, http.Server sem tempo G112/G114,
# multipart sem limite G120, pprof G108). #nosec só vale com o número da regra e a justificativa.
# G115 (conversão de inteiro) fica fora por padrão: dá dezenas de avisos sem risco real; GOSEC_EXCLUDE= (vazio) para ver tudo.
for gm in $GOMODS; do command -v gosec >/dev/null && for os in linux windows; do echo "== gosec ($gm, GOOS=$os)"
  (cd "$(dirname "$gm")" && GOOS=$os gosec -quiet -color=false -severity medium -confidence medium -exclude=${GOSEC_EXCLUDE:-G115} -nosec-require-rules -nosec-require-justification -exclude-dir=dist ./... 2>&1 | grep -E '^\[.*\] - G[0-9]{3}' | sed "s|$PWD/||" | sort -u | cut -c1-180 | head -${LIMITE:-60}); done; done
# osv-scanner: 2ª opinião ao npm audit/govulncheck + licenças fora da lista (GPL/AGPL escondida). Manda só nome+versão dos pacotes ao osv.dev.
command -v osv-scanner >/dev/null && { echo "== osv-scanner (falhas conhecidas + licenças fora de MIT/Apache/BSD/ISC)"
  cfg=(); [ -f osv-scanner.toml ] && cfg=(--config osv-scanner.toml)
  osv-scanner scan source -r "${cfg[@]}" --licenses=MIT,Apache-2.0,BSD-2-Clause,BSD-3-Clause,ISC,0BSD,BlueOak-1.0.0,Python-2.0,CC0-1.0,Unlicense . 2>&1 \
    | grep -vE '^(Scanning|Starting|Loaded|End status)' | cut -c1-180 | tail -${LIMITE:-40}; }
# gitleaks git: histórico inteiro, abre base64 e .zip, esconde o valor (--redact). Baseline (.gitleaks-baseline.json) = só o que é novo.
command -v gitleaks >/dev/null && { echo "== gitleaks (histórico do Git, valores escondidos)"
  top=$(git rev-parse --show-toplevel 2>/dev/null); gl=(-v --redact --no-banner --no-color --max-decode-depth 2 --max-archive-depth 2)
  for d in . "$top"; do [ -n "$d" ] || continue
    [ -z "${glb:-}" ] && [ -f "$d/.gitleaks-baseline.json" ] && glb=1 && gl+=(--baseline-path "$d/.gitleaks-baseline.json")
    [ -z "${glc:-}" ] && [ -f "$d/.gitleaks.toml" ] && glc=1 && gl+=(--config "$d/.gitleaks.toml")
    [ -z "${gli:-}" ] && [ -f "$d/.gitleaksignore" ] && gli=1 && gl+=(--gitleaks-ignore-path "$d/.gitleaksignore"); done
  if [ -n "$top" ]; then [ "$top" != "$PWD" ] && gl+=(--log-opts="--all -- .")   # subpasta: só o histórico desta pasta
    gitleaks git "${gl[@]}" . 2>&1 | tail -25
  else gitleaks dir "${gl[@]}" . 2>&1 | tail -25; fi; }
if [ "${EXTRAS:-0}" = 1 ]; then
  # Semgrep CE por imagem FIXADA (versão + digest), sem telemetria; regras da casa em .semgrep/ (do projeto) se existir.
  SEMGREP_IMG='semgrep/semgrep:1.188.0@sha256:6b9720fe4840fd9469f9189ce61a8cfa5ff6200c786e7ef5a822c3ec58f880c8'
  if command -v docker >/dev/null; then echo "== semgrep (p/nodejs, p/expressjs$( [ -n "$GOMODS" ] && echo ', p/golang')$( [ -d .semgrep ] && echo ', regras da casa .semgrep/'))"
    sc=(--config p/nodejs --config p/expressjs); [ -n "$GOMODS" ] && sc+=(--config p/golang); [ -d .semgrep ] && sc+=(--config /src/.semgrep)
    # o caminho montado precisa existir no HOST do Docker (no Zima, /DATA/... é o mesmo caminho dentro e fora)
    docker pull -q "$SEMGREP_IMG" >/dev/null 2>&1
    docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/src:ro" -w /src "$SEMGREP_IMG" \
      semgrep scan --metrics=off --disable-version-check --text "${sc[@]}" \
      --exclude node_modules --exclude dist --exclude '*.min.js' . 2>&1 | grep -vE '^\s*$|[┌└│]|Scanning|need more rules|ignore information|Parsed lines' | cut -c1-180 | tail -${LIMITE:-60}
    # Trivy config: Dockerfile/compose (USER ausente, FROM sem digest, ADD de URL…). Versão e digest FIXOS (a 0.69.4 saiu maliciosa).
    TRIVY_IMG='aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36'
    git ls-files 2>/dev/null | grep -qE '(^|/)(Dockerfile|docker-compose[^/]*\.ya?ml)$' && { echo "== trivy config (Dockerfile/compose)"
      docker pull -q "$TRIVY_IMG" >/dev/null 2>&1
      docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/src:ro" "$TRIVY_IMG" config --quiet --severity HIGH,CRITICAL,MEDIUM /src 2>&1 | cut -c1-180 | tail -${LIMITE:-40}; }
  else echo "!! Docker não disponível — semgrep e trivy config PULADOS"; fi
  # lockfile-lint (versão fixa): lockfile apontando para servidor estranho, http ou sem integridade.
  [ -f package-lock.json ] && command -v npx >/dev/null && { echo "== lockfile-lint"
    npx --yes lockfile-lint@5.1.1 --path package-lock.json --type npm --allowed-hosts npm --validate-https --validate-integrity 2>&1 | tail -10; }
  # eslint-plugin-security pontual (ReDoS, caminho/regex/comando com variável, comparação sem tempo constante). Instala numa pasta
  # temporária, sem scripts de instalação e com versão fixa; não adota ESLint no projeto.
  [ -f package.json ] && command -v npm >/dev/null && { echo "== eslint-plugin-security (sondagem pontual)"; ED=$(mktemp -d)
    if (cd "$ED" && npm i --silent --no-audit --no-fund --ignore-scripts eslint@10.16.0 eslint-plugin-security@4.2.1 >/dev/null 2>&1); then
      cat > "$ED/eslint.config.mjs" <<'CFG'
import security from 'eslint-plugin-security';
export default [{ files: ['**/*.js', '**/*.mjs', '**/*.cjs'], ignores: ['**/node_modules/**', '**/dist/**', '**/*.min.js'],
  languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs' }, plugins: { security },
  rules: { 'security/detect-unsafe-regex': 2, 'security/detect-non-literal-regexp': 1, 'security/detect-non-literal-fs-filename': 1,
    'security/detect-possible-timing-attacks': 1, 'security/detect-child-process': 1, 'security/detect-eval-with-expression': 2,
    'security/detect-object-injection': 0 } }];
CFG
      "$ED/node_modules/.bin/eslint" -c "$ED/eslint.config.mjs" --no-warn-ignored . 2>&1 | grep -E '^/|security/' | sed "s|$PWD/||" | cut -c1-180 | head -${LIMITE:-60}
    else echo "!! não consegui instalar eslint (sem rede?) — PULADO"; fi; rm -rf "$ED"; }
  # govulncheck -mode=binary: falha nova do Go (inclusive da biblioteca padrão) nos binários JÁ publicados em dist/.
  for gm in $GOMODS; do d="$(dirname "$gm")/dist"; [ -d "$d" ] && command -v govulncheck >/dev/null || continue
    for b in $(find "$d" -maxdepth 2 -type f \( -name '*.exe' -o -perm -u+x \) -printf '%T@ %p\n' 2>/dev/null | sort -rn | head -${BIN_MAX:-6} | cut -d' ' -f2-); do
      echo "== govulncheck -mode=binary $b"; govulncheck -mode=binary "$b" 2>&1 | tail -8; done; done
fi
exit 0
