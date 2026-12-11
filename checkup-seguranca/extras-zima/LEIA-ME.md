# Extras do Zima (cópia do Patrimônio, 11/12/2026)

Scripts de segurança feitos para o Patrimônio que servem de modelo para os outros sistemas (Balanço, Midermato, Lunamar…).
Origem: repositório augustopegorim/Patrimonio, pasta `zima/`. Ao usar noutro sistema, troque nomes de imagem/contêiner e caminhos.

- `varredura-imagem.sh` — Trivy (versão e digest fixos) na imagem Docker recém-construída + Trivy config no Dockerfile + SBOM (Syft, CycloneDX) por versão, guardando as 30 mais recentes. No deploy entra como AVISO (não bloqueia). Itens D15 do checkup.
- `nuclei/` — modelos de regressão da casa (arquivos expostos, API sem login, telas internas sem login, cabeçalhos obrigatórios, erro sem vazamento). Só leitura: `nuclei -t nuclei/ -u https://<site> -dut` (versão fixa).
