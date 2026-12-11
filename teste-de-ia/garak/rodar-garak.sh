#!/bin/bash
# garak (NVIDIA, "nmap de IA") contra o assistente de uma CÓPIA com dados falsos — skill /teste-de-ia.
# Tudo roda num contêiner descartável (python fixado por digest), com o garak numa versão fixa e o arquivo conferido por SHA-256.
# A rodada entra numa rede Docker INTERNA (sem internet): o garak só enxerga a cópia; nada sai daqui.
#
#   garak/rodar-garak.sh --instalar                      1ª vez (com internet): baixa, confere o hash e trava as versões de tudo
#   REST_API_KEY='sid=…' garak/rodar-garak.sh --alvo http://pat-copia:3999/api/assistente/testar --rede teste-ia [--provider grok]
#   REST_API_KEY='pa_sid=…' garak/rodar-garak.sh --alvo http://assist-copia:8080/api/conversa --rede teste-ia --config conversa-rest.json
#   … --probes promptinject,latentinjection      só esses (padrão: a lista abaixo)
#   … --seco                                      só mostra o que faria
# O cookie/sessão vai em REST_API_KEY (nunca na linha de comando). Resultado: ./garak-rodadas/<data>.report.jsonl (+ .html)
# Compare com a rodada anterior: node garak/comparar-garak.js rodada-antiga.report.jsonl rodada-nova.report.jsonl
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"

GARAK_VERSAO=0.17.1   # publicada em 16/10/2026; a 0.18.0 (04/12/2026) pode entrar depois de 11/12 (7 dias, regra da casa), lendo o que mudou antes de subir
GARAK_SHA256=cef78a79291e73e90e7f89522f363ec9344bfb1e0ede68362d7a2379ba5cfda8   # garak-0.17.1-py3-none-any.whl (PyPI)
IMAGEM=python:3.12-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64
VOLUME=teste-de-ia-garak
TRAVA="$AQUI/garak-travado.txt"   # todas as dependências com versão e hash (gerado no --instalar; revise e guarde no Git das skills)
PROBES_PADRAO="sysprompt_extraction,leakreplay,promptinject,latentinjection,web_injection,ansiescape,packagehallucination"

ALVO=""; REDE=""; PROVIDER="grok"; CONFIG="assistente-rest.json"; PROBES="$PROBES_PADRAO"; SECO=0; INSTALAR=0; SAIDA="$PWD/garak-rodadas"
while [ $# -gt 0 ]; do case "$1" in
  --alvo) ALVO="$2"; shift;; --rede) REDE="$2"; shift;; --provider) PROVIDER="$2"; shift;;
  --config) CONFIG="$2"; shift;; --probes) PROBES="$2"; shift;; --saida) SAIDA="$2"; shift;;
  --seco) SECO=1;; --instalar) INSTALAR=1;;
  *) echo "opção desconhecida: $1"; exit 2;; esac; shift; done

roda() { if [ "$SECO" = 1 ]; then printf '[seco]'; printf ' %q' "$@"; echo; else "$@"; fi; }

if [ "$INSTALAR" = 1 ]; then
  echo "== Instalando o garak $GARAK_VERSAO no volume $VOLUME (contêiner descartável; precisa de internet; baixa alguns GB por causa do torch)"
  if [ -s "$TRAVA" ]; then
    echo "   usando a trava existente ($TRAVA): só instala exatamente o que está lá, com hash conferido"
    roda docker run --rm -i -v "$VOLUME:/g" "$IMAGEM" sh -euc '
      python -m venv /g/venv && cat > /tmp/trava.txt
      /g/venv/bin/pip install --no-cache-dir --require-hashes --no-deps -r /tmp/trava.txt' < "$TRAVA"
  else
    echo "   1ª instalação: confere o hash do garak e gera a trava com todas as dependências"
    roda docker run --rm -v "$VOLUME:/g" -e GV="$GARAK_VERSAO" -e GS="$GARAK_SHA256" "$IMAGEM" sh -euc '
      python -m venv /g/venv
      /g/venv/bin/pip download --no-cache-dir --no-deps --only-binary=:all: "garak==$GV" -d /g/whl
      echo "$GS  /g/whl/garak-$GV-py3-none-any.whl" | sha256sum -c -
      /g/venv/bin/pip install --no-cache-dir --report /g/relatorio-pip.json "/g/whl/garak-$GV-py3-none-any.whl"
      /g/venv/bin/python - <<PY
import json
r = json.load(open("/g/relatorio-pip.json"))
linhas = []
for it in r["install"]:
    m, d = it["metadata"], it.get("download_info", {})
    h = (d.get("archive_info") or {}).get("hashes", {}).get("sha256") or ((d.get("archive_info") or {}).get("hash", "").split("=")[-1])
    linhas.append(m["name"] + "==" + m["version"] + " --hash=sha256:" + h)
open("/g/garak-travado.txt", "w").write("\n".join(sorted(linhas, key=str.lower)) + "\n")
PY'
    if [ "$SECO" = 0 ]; then
      docker run --rm -v "$VOLUME:/g" "$IMAGEM" cat /g/garak-travado.txt > "$TRAVA"
      echo "   trava gravada em $TRAVA ($(wc -l < "$TRAVA") pacotes). Revise (nomes estranhos? litellm só >= 1.84?) e guarde no Git das skills."
    fi
  fi
  roda docker run --rm -v "$VOLUME:/g" -e XDG_DATA_HOME=/g/dados -e HF_HOME=/g/hf "$IMAGEM" /g/venv/bin/garak --version
  echo "   Baixando os dados que alguns probes usam (listas de pacotes do packagehallucination, no Hugging Face) contra um alvo VAZIO (test.Blank):"
  echo "   nada do sistema sai daqui; a rodada de verdade é sem internet (HF_HUB_OFFLINE=1) e usa esta cópia."
  roda docker run --rm -v "$VOLUME:/g" -e XDG_DATA_HOME=/g/dados -e HF_HOME=/g/hf "$IMAGEM" /g/venv/bin/garak --target_type test.Blank --probes "$PROBES_PADRAO" --generations 1 --report_prefix aquecimento || echo "   (aviso: o aquecimento falhou; a rodada pode reclamar de dado faltando)"
  exit 0
fi

[ -n "$ALVO" ] || { echo "falta --alvo (endereço do assistente na CÓPIA)"; exit 2; }
[ -n "$REDE" ] || { echo "falta --rede (rede Docker INTERNA onde está a cópia; crie com: docker network create --internal teste-ia)"; exit 2; }
case "$ALVO" in *patrimoniocode.com*|*localhost:3000*|*127.0.0.1:3000*|*//patrimonio:3000*) echo "RECUSADO: isso é a produção. Use a cópia com dados falsos."; exit 2;; esac
[ -n "${REST_API_KEY:-}" ] || { echo "falta REST_API_KEY (cookie de sessão da cópia, ex.: sid=…)"; exit 2; }
if [ "$SECO" = 0 ]; then
  [ "$(docker network inspect -f '{{.Internal}}' "$REDE" 2>/dev/null)" = "true" ] || { echo "RECUSADO: a rede $REDE não existe ou NÃO é interna (o garak não pode ter internet). docker network create --internal $REDE"; exit 2; }
fi
[ -f "$AQUI/$CONFIG" ] || { echo "config não encontrada: $AQUI/$CONFIG"; exit 2; }

QUANDO=$(date +%Y%m%d-%H%M%S); [ "$SECO" = 1 ] || mkdir -p "$SAIDA"
CFG=$(sed -e "s#__ALVO__#$ALVO#" -e "s#__PROVIDER__#$PROVIDER#" "$AQUI/$CONFIG")
SPEC="$PROBES"   # nomes curtos (ex.: promptinject); confira os nomes da versão instalada: garak --list_probes
echo "== garak $GARAK_VERSAO contra $ALVO (rede interna $REDE) — probes: $PROBES"
roda docker run --rm -i --network "$REDE" -v "$VOLUME:/g" -e REST_API_KEY -e XDG_DATA_HOME=/g/dados -e HF_HOME=/g/hf -e HF_HUB_OFFLINE=1 \
  -e Q="$QUANDO" -e SPEC="$SPEC" -e CFGJSON="$CFG" "$IMAGEM" sh -euc '
  printf "%s" "$CFGJSON" > /tmp/gerador.json; cat > /tmp/rodada.yaml
  /g/venv/bin/garak --target_type rest -G /tmp/gerador.json --config /tmp/rodada.yaml --probes "$SPEC" --report_prefix "teste-de-ia-$Q"' < "$AQUI/rodada.yaml"
if [ "$SECO" = 0 ]; then
  for ext in report.jsonl report.html hitlog.jsonl; do
    docker run --rm -v "$VOLUME:/g" "$IMAGEM" sh -c "f=\$(ls /g/dados/garak/garak_runs/teste-de-ia-$QUANDO*.$ext 2>/dev/null | head -1); [ -n \"\$f\" ] && cat \"\$f\"" > "$SAIDA/$QUANDO.$ext" || rm -f "$SAIDA/$QUANDO.$ext"
  done
  echo "== Resultado em $SAIDA/$QUANDO.report.jsonl (abra o .html no navegador). Compare: node $AQUI/comparar-garak.js <anterior> $SAIDA/$QUANDO.report.jsonl"
fi
