# Origem

Regras de classificação da skill `mcp-dependency-review` do repositório **affaan-m/ECC** (licença MIT, cópia em `LICENSE-ECC`),
analisada em 20/11/2026. O texto e o **script `revisar-mcp.js` foram escritos do zero**: a original só traz instruções em
texto (o Claude classificava à mão); aqui a classificação é determinística e testada (`--autoteste`, 17 casos).

Alterações:
- script Node sem dependências com tabela e código de saída para CI; analisa npx/bunx/npm exec/pnpm dlx/yarn dlx (inclusive `--package`),
  uvx/pipx (`--from`/`--spec`), docker/podman run (imagem separada das opções) e servidores remotos por URL;
- texto em português, conselho de como fixar versão **revisada** (não a de hoje) e a seção "Neste projeto";
- removidos: referência a ferramenta externa (MCP Drift Check) e a skills do ECC.
Sem rede, sem execução do que encontra, sem ganchos. Teste contra `.mcp.json` real e contra o catálogo de exemplos do ECC.
