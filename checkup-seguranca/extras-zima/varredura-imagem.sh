#!/bin/bash
# Varredura da imagem Docker do Patrimônio (10/12/2026; lacuna 1 da análise de 50 repositórios, docs/ANALISE-50-REPOS-SEGURANCA.md):
#   1) Trivy: falhas conhecidas ALTA/CRÍTICA que já têm correção nos pacotes da imagem (Debian, Chromium, Node, bibliotecas);
#   2) Trivy: erros de configuração do Dockerfile (usuário root, imagem base sem digest, ADD de URL...);
#   3) Syft: SBOM (lista de TODOS os componentes da imagem, formato CycloneDX) guardada por versão em /DATA/Backup/Patrimonio/sbom
#      e comparada com a anterior (pacote novo que entrou sem ser pedido aparece na lista). O teste semanal reavalia essa lista com o Grype.
# As ferramentas rodam em contêiner descartável, com VERSÃO E DIGEST FIXOS (nunca "latest": a versão 0.69.4 do Trivy saiu maliciosa).
# Nenhuma delas recebe o docker.sock: a imagem é exportada (docker save) para um volume temporário e lida de lá; o Dockerfile vai sozinho,
# só leitura (o .env e o docker-compose.zima.yml nunca são montados).
# Subir de versão é ato deliberado: ler o que mudou, conferir que a versão saiu há mais de 2 dias, trocar versão + digest abaixo e anotar no diário.
#
# Uso: zima/varredura-imagem.sh [--imagem NOME] [--versao TEXTO] [--estrito] [--sem-sbom] [--seco]
#   --imagem   imagem a varrer (padrão: a do container patrimonio no ar)
#   --versao   rótulo do SBOM (padrão: data + commit, ex.: 2026-12-10_1830_d440173)
#   --estrito  sai com código 1 se houver falha ALTA/CRÍTICA com correção (o deploy.sh, por enquanto, só AVISA)
#   --sem-sbom só o Trivy
#   --seco     só confere o que precisa (docker, imagem, pasta) e mostra o que faria; não baixa nem varre nada
# Saída: linhas "OK ..." / "AVISO ..." e, no fim, "VARREDURA_IMAGEM: ok" ou "VARREDURA_IMAGEM: atencao".
set -uo pipefail
APP=$(cd "$(dirname "$0")/.." && pwd)

# ---- ferramentas fixadas (versão + digest do índice multi-arquitetura, conferidos em 10/12/2026) ----
TRIVY=aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
SYFT=anchore/syft:v1.57.2@sha256:e97e20b6e6d1699c60296b66ab337941724f9bd06ac279d893eda89601fc4b2a
AJUDA=alpine:3@sha256:69447917796609cfd4bc55d0e4989e311549510ca3c5ee4eb768e25dce5f78bc   # só para copiar arquivo de/para o volume
SBOM_DIR=${SBOM_DIR:-/DATA/Backup/Patrimonio/sbom}   # caminho do Zima (fora do claude-code: escrito por um contêiner)
CACHE_VOL=patrimonio-trivy-cache                     # base de falhas do Trivy (baixada uma vez, atualizada a cada uso)

IMG=""; VER=""; ESTRITO=0; SBOM=1; SECO=0
while [ $# -gt 0 ]; do case "$1" in
  --imagem) IMG=${2:-}; shift 2;; --versao) VER=${2:-}; shift 2;;
  --estrito) ESTRITO=1; shift;; --sem-sbom) SBOM=0; shift;; --seco) SECO=1; shift;;
  *) echo "opção desconhecida: $1" >&2; exit 2;; esac; done
case "$TRIVY" in *:0.69.4@*|*:0.69.4) echo "ERRO: Trivy 0.69.4 é a versão MALICIOSA conhecida. Troque a versão." >&2; exit 2;; esac

if docker ps >/dev/null 2>&1; then D=docker; else D="sudo docker"; fi
ok() { echo "OK    $*"; }
av() { echo "AVISO $*"; ATENCAO=1; }
ATENCAO=0
[ -n "$IMG" ] || IMG=$($D inspect patrimonio --format '{{.Config.Image}}' 2>/dev/null || true)
[ -n "$IMG" ] || IMG=patrimonio-app-patrimonio
$D image inspect "$IMG" >/dev/null 2>&1 || { echo "ERRO: imagem $IMG não existe (rode o deploy antes)." >&2; exit 2; }
IMGID=$($D image inspect "$IMG" --format '{{.Id}}' | cut -c8-19)
[ -n "$VER" ] || VER="$(TZ=America/Sao_Paulo date +%F_%H%M)_$(git -C "$APP" rev-parse --short HEAD 2>/dev/null || echo semgit)"
VER=$(printf '%s' "$VER" | tr -c 'A-Za-z0-9._-' '_')

if [ "$SECO" = 1 ]; then
  echo "modo seco: imagem $IMG ($IMGID), rótulo $VER"
  echo "  trivy image --severity HIGH,CRITICAL --ignore-unfixed  ($TRIVY)"
  echo "  trivy config Dockerfile                                ($TRIVY)"
  [ "$SBOM" = 1 ] && echo "  syft -> $SBOM_DIR/patrimonio_$VER.cdx.json            ($SYFT)"
  for i in "$TRIVY" "$SYFT" "$AJUDA"; do $D image inspect "$i" >/dev/null 2>&1 && echo "  já baixada: ${i%%@*}" || echo "  a baixar:   ${i%%@*}"; done
  echo "VARREDURA_IMAGEM: seco"; exit 0
fi

TMPV=patrimonio-varredura-$$
TMPL=$(mktemp -d)
trap '$D volume rm -f $TMPV >/dev/null 2>&1; rm -rf "$TMPL"' EXIT
for i in "$TRIVY" "$SYFT" "$AJUDA"; do
  $D image inspect "$i" >/dev/null 2>&1 || $D pull -q "$i" >/dev/null 2>&1 || { av "não consegui baixar ${i%%@*} (sem internet?): varredura não feita"; echo "VARREDURA_IMAGEM: atencao"; exit 0; }
done
# grava um arquivo do claude-code numa pasta do Zima (o claude-code não enxerga /DATA/Backup)
guardar() { $D run --rm -i --network none -v "$SBOM_DIR":/s "$AJUDA" sh -c "mkdir -p /s && cat > /s/.$1.tmp && mv /s/.$1.tmp /s/$1 && ls -1t /s/patrimonio_*.cdx.json 2>/dev/null | tail -n +31 | xargs -r rm -f"; }   # guarda as 30 mais recentes (~4 MB cada)

# imagem exportada para um volume descartável (as ferramentas leem o .tar; ninguém ganha acesso ao Docker)
$D volume create $TMPV >/dev/null
if ! $D save "$IMG" | $D run --rm -i --network none -v $TMPV:/w "$AJUDA" sh -c 'cat > /w/imagem.tar && test -s /w/imagem.tar'; then
  av "não consegui exportar a imagem $IMG (disco cheio?): varredura não feita"; echo "VARREDURA_IMAGEM: atencao"; exit 0
fi

# ---- 1) falhas conhecidas na imagem ----
$D run --rm -v $TMPV:/w:ro -v $CACHE_VOL:/cache "$TRIVY" image --cache-dir /cache --quiet --input /w/imagem.tar \
  --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed --format json > "$TMPL/trivy.json" 2> "$TMPL/trivy.err"
if ! jq -e '.Results' "$TMPL/trivy.json" >/dev/null 2>&1; then
  av "Trivy não conseguiu varrer a imagem: $(grep -iE 'error|fatal' "$TMPL/trivy.err" | head -2 | cut -c1-200 | tr '\n' ' ')"
else
  NV=$(jq '[.Results[]?.Vulnerabilities[]?] | length' "$TMPL/trivy.json")
  NC=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="CRITICAL")] | length' "$TMPL/trivy.json")
  if [ "$NV" = 0 ]; then ok "imagem $IMG: nenhuma falha ALTA/CRÍTICA com correção disponível (Trivy)"
  else
    av "imagem $IMG: $NV falha(s) ALTA/CRÍTICA com correção disponível ($NC crítica(s)). Atualize a imagem base/pacotes. As principais:"
    jq -r '[.Results[]? | .Target as $t | .Vulnerabilities[]? | "\(.Severity) \(.VulnerabilityID) \(.PkgName) \(.InstalledVersion) -> \(.FixedVersion)"] | unique | sort | reverse | .[:10][]' "$TMPL/trivy.json" | sed 's/^/        /'
  fi
  [ "$SBOM" = 1 ] && guardar "patrimonio_$VER.trivy.json" < "$TMPL/trivy.json" 2>/dev/null
fi

# ---- 2) configuração do Dockerfile (só o Dockerfile é montado) ----
$D run --rm --network none -v "$APP/Dockerfile":/src/Dockerfile:ro -v $CACHE_VOL:/cache "$TRIVY" config --cache-dir /cache --quiet \
  --severity HIGH,CRITICAL --format json /src > "$TMPL/config.json" 2> "$TMPL/config.err"
if ! jq -e '.' "$TMPL/config.json" >/dev/null 2>&1; then
  av "Trivy não conseguiu conferir o Dockerfile: $(grep -iE 'error|fatal' "$TMPL/config.err" | head -2 | cut -c1-200 | tr '\n' ' ')"
else
  NM=$(jq '[.Results[]?.Misconfigurations[]? | select(.Status=="FAIL")] | length' "$TMPL/config.json")
  if [ "$NM" = 0 ]; then ok "Dockerfile: nenhum erro de configuração ALTO/CRÍTICO (Trivy)"
  else av "Dockerfile: $NM erro(s) de configuração ALTO/CRÍTICO:"; jq -r '.Results[]?.Misconfigurations[]? | select(.Status=="FAIL") | "        \(.Severity) \(.ID) \(.Title)"' "$TMPL/config.json" | head -10; fi
fi

# ---- 3) SBOM (lista de componentes) por versão + comparação com a anterior ----
if [ "$SBOM" = 1 ]; then
  if $D run --rm --network none -v $TMPV:/w:ro "$SYFT" -q docker-archive:/w/imagem.tar -o cyclonedx-json > "$TMPL/sbom.json" 2> "$TMPL/syft.err" \
     && jq -e '.components' "$TMPL/sbom.json" >/dev/null 2>&1; then
    ANT=$($D run --rm --network none -v "$SBOM_DIR":/s:ro "$AJUDA" sh -c 'ls -1 /s 2>/dev/null' 2>/dev/null | grep -E '^patrimonio_.*\.cdx\.json$' | sort | tail -1)
    if guardar "patrimonio_$VER.cdx.json" < "$TMPL/sbom.json"; then
      ok "SBOM guardado: $SBOM_DIR/patrimonio_$VER.cdx.json ($(jq '.components|length' "$TMPL/sbom.json") componentes)"
    else av "não consegui gravar o SBOM em $SBOM_DIR"; fi
    if [ -n "$ANT" ] && [ "$ANT" != "patrimonio_$VER.cdx.json" ]; then
      $D run --rm --network none -v "$SBOM_DIR":/s:ro "$AJUDA" cat "/s/$ANT" > "$TMPL/ant.json" 2>/dev/null
      lista() { jq -r '[.components[]? | "\(.name)@\(.version // "?")"] | unique[]' "$1"; }
      novos=$(comm -13 <(lista "$TMPL/ant.json" | sed 's/@.*//' | sort -u) <(lista "$TMPL/sbom.json" | sed 's/@.*//' | sort -u))
      n=$(printf '%s' "$novos" | grep -c . || true)
      if [ "$n" = 0 ]; then ok "nenhum componente NOVO em relação a $ANT"
      else av "$n componente(s) NOVO(S) em relação a $ANT (conferir se foram pedidos): $(printf '%s' "$novos" | head -15 | tr '\n' ' ')"; fi
    fi
  else av "Syft não gerou o SBOM: $(head -2 "$TMPL/syft.err" | cut -c1-200 | tr '\n' ' ')"; fi
fi

if [ "$ATENCAO" = 0 ]; then echo "VARREDURA_IMAGEM: ok"; else echo "VARREDURA_IMAGEM: atencao"; fi
[ "$ESTRITO" = 1 ] && [ "${NV:-0}" != 0 ] && exit 1
exit 0
