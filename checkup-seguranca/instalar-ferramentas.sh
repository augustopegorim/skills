#!/usr/bin/env bash
# Instala as ferramentas que o checkup usa, SEMPRE com versão fixa e conferência de integridade, e deixa uma cópia
# em bin/ ao lado desta skill (bin/ não vai para o Git; os binários são da máquina de quem instalou).
#   gitleaks     v8.30.1 — segredo no histórico do Git           (binário oficial do GitHub: sha256 fixado AQUI e
#   osv-scanner  v2.7.1  — falhas conhecidas + licenças (npm/Go)   conferido também contra o arquivo de checksums do release)
#   govulncheck  v1.10.0 — falhas conhecidas nas bibliotecas Go   (go install @versão: o Go confere cada módulo no
#   gosec        v2.30.0 — falhas no código Go (comando, TLS…)     sum.golang.org, o registro público de checksums)
# Nunca @latest, nunca "curl | sh". A Trivy v0.69.4 saiu maliciosa: versão nova só entra de propósito.
# Subir de versão = trocar o número E o sha256 abaixo, respeitar a quarentena de 7 dias da versão nova (item D17
# da SKILL.md: a versão precisa ter sido publicada há pelo menos 7 dias) e anotar no diário do projeto.
# Uso: bash instalar-ferramentas.sh              instala o que estiver faltando ou com versão diferente
#      bash instalar-ferramentas.sh --conferir   só confere versões e hashes do que está em bin/ (não baixa nada)
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
SKILLDIR="$(pwd)"; mkdir -p bin

GITLEAKS_V=8.30.1
GITLEAKS_SHA_x64=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb      # gitleaks_8.30.1_linux_x64.tar.gz
GITLEAKS_SHA_arm64=e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080    # gitleaks_8.30.1_linux_arm64.tar.gz
OSV_V=2.7.1
OSV_SHA_amd64=fb7dab19a8bd9bbe5c3189f09d4b7ee1820c9553a23bac202648a56efd2f6ee8          # osv-scanner_linux_amd64
OSV_SHA_arm64=983d22fbad9724514e3fcc6acc83b5fa64c5ffa6b0d9f510028f22c1b223ff81          # osv-scanner_linux_arm64
GOVULN_V=v1.10.0   # golang.org/x/vuln. A v1.1.4 (citada na análise) é de jan/2025, mais velha que a já usada (v1.9.0);
                   # a v1.11.0 saiu em 10/12/2026 e ainda está na quarentena de 7 dias.
GOSEC_V=v2.30.0    # github.com/securego/gosec/v2

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64)               GL_ARCH=x64;   OSV_ARCH=amd64 ;;
  Linux-aarch64|Linux-arm64)  GL_ARCH=arm64; OSV_ARCH=arm64 ;;
  *) GL_ARCH=; OSV_ARCH= ;;   # outra máquina: cai no go install (também conferido pelo sum.golang.org)
esac

sha(){ sha256sum "$1" | cut -d' ' -f1; }
# Versão que um binário Go declara (go version -m lê o que foi gravado na compilação).
versao_go(){ command -v go >/dev/null && go version -m "$1" 2>/dev/null | awk -v m="$2" '$1=="mod" && $2==m {print $3}' || true; }
v_gitleaks(){ [ -x bin/gitleaks ] || return 0; local v; v=$(bin/gitleaks version 2>/dev/null || true)
  case "$v" in [0-9]*) echo "$v";; *) versao_go bin/gitleaks github.com/zricethezav/gitleaks/v8 | sed 's/^v//';; esac; }
v_osv(){ [ -x bin/osv-scanner ] && bin/osv-scanner --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1 || true; }

if [ "${1:-}" = "--conferir" ]; then
  echo "== Ferramentas em $SKILLDIR/bin"
  for f in gitleaks osv-scanner govulncheck gosec; do
    [ -x "bin/$f" ] || { echo "  $f: NÃO instalado (rode: bash instalar-ferramentas.sh)"; continue; }
    case $f in
      gitleaks)    v=$(v_gitleaks); esperado=$GITLEAKS_V ;;
      osv-scanner) v=$(v_osv);      esperado=$OSV_V ;;
      govulncheck) v=$(versao_go bin/govulncheck golang.org/x/vuln); esperado=$GOVULN_V ;;
      gosec)       v=$(versao_go bin/gosec github.com/securego/gosec/v2); esperado=$GOSEC_V ;;
    esac
    [ "$v" = "$esperado" ] && ok=OK || ok="DIFERENTE (esperado $esperado)"
    echo "  $f: ${v:-?} → $ok   sha256 $(sha "bin/$f" | cut -c1-16)…"
  done
  exit 0
fi

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
baixar(){ curl -fsSL --proto '=https' --tlsv1.2 --max-time 300 -o "$2" "$1"; }
confere(){  # arquivo  sha-esperado  nome-no-arquivo-de-checksums  url-do-arquivo-de-checksums
  local real; real=$(sha "$1")
  [ "$real" = "$2" ] || { echo "!! $3: sha256 $real NÃO bate com o fixado no script ($2). Nada foi instalado."; exit 1; }
  baixar "$4" "$TMP/sums" && grep -qE "^$2[[:space:]]+\*?$3\$" "$TMP/sums" \
    || { echo "!! $3: o hash fixado não aparece no arquivo de checksums do release. Nada foi instalado."; exit 1; }
}
# Go: só pelo proxy oficial e com o registro de checksums ligado (recusa ambiente que desliga a conferência).
go_seguro(){
  command -v go >/dev/null || { echo "!! Go não instalado: $1 ficou de fora"; return 1; }
  [ "$(go env GOSUMDB)" != "off" ] && [ -z "$(go env GONOSUMDB)$(go env GOINSECURE)$(go env GOPRIVATE)" ] \
    || { echo "!! Ambiente Go com conferência de checksum desligada (GOSUMDB/GONOSUMDB/GOINSECURE/GOPRIVATE). Corrija antes."; exit 1; }
  GOBIN="$TMP/gobin" GOPROXY=https://proxy.golang.org GOSUMDB=sum.golang.org GOFLAGS= go install "$1"
}

# 1) gitleaks
if [ "$(v_gitleaks)" = "$GITLEAKS_V" ]; then echo "gitleaks $GITLEAKS_V já instalado"
elif [ -n "$GL_ARCH" ]; then
  n="gitleaks_${GITLEAKS_V}_linux_${GL_ARCH}.tar.gz"; base="https://github.com/gitleaks/gitleaks/releases/download/v$GITLEAKS_V"
  eval "esp=\$GITLEAKS_SHA_$GL_ARCH"
  baixar "$base/$n" "$TMP/$n"; confere "$TMP/$n" "$esp" "$n" "$base/gitleaks_${GITLEAKS_V}_checksums.txt"
  tar -xzf "$TMP/$n" -C "$TMP" gitleaks && install -m 755 "$TMP/gitleaks" bin/gitleaks && echo "gitleaks $GITLEAKS_V instalado (sha256 conferido)"
else
  go_seguro "github.com/zricethezav/gitleaks/v8@v$GITLEAKS_V" && install -m 755 "$TMP/gobin/gitleaks" bin/ && echo "gitleaks $GITLEAKS_V instalado"
fi

# 2) osv-scanner
if [ "$(v_osv)" = "$OSV_V" ]; then echo "osv-scanner $OSV_V já instalado"
elif [ -n "$OSV_ARCH" ]; then
  n="osv-scanner_linux_${OSV_ARCH}"; base="https://github.com/google/osv-scanner/releases/download/v$OSV_V"
  eval "esp=\$OSV_SHA_$OSV_ARCH"
  baixar "$base/$n" "$TMP/$n"; confere "$TMP/$n" "$esp" "$n" "$base/osv-scanner_SHA256SUMS"
  install -m 755 "$TMP/$n" bin/osv-scanner && echo "osv-scanner $OSV_V instalado (sha256 conferido)"
else
  go_seguro "github.com/google/osv-scanner/v2/cmd/osv-scanner@v$OSV_V" && install -m 755 "$TMP/gobin/osv-scanner" bin/ && echo "osv-scanner $OSV_V instalado"
fi

# 3) govulncheck e 4) gosec (go install com versão exata; o Go confere no sum.golang.org)
if [ "$(versao_go bin/govulncheck golang.org/x/vuln)" = "$GOVULN_V" ]; then echo "govulncheck $GOVULN_V já instalado"
else go_seguro "golang.org/x/vuln/cmd/govulncheck@$GOVULN_V" && install -m 755 "$TMP/gobin/govulncheck" bin/ && echo "govulncheck $GOVULN_V instalado"; fi
if [ "$(versao_go bin/gosec github.com/securego/gosec/v2)" = "$GOSEC_V" ]; then echo "gosec $GOSEC_V já instalado"
else go_seguro "github.com/securego/gosec/v2/cmd/gosec@$GOSEC_V" && install -m 755 "$TMP/gobin/gosec" bin/ && echo "gosec $GOSEC_V instalado"; fi

echo "Pronto: $(ls bin | tr '\n' ' ')em $SKILLDIR/bin   (conferir depois: bash instalar-ferramentas.sh --conferir)"
