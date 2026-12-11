# Origem

Regras de classificação da skill `mcp-dependency-review` do repositório **affaan-m/ECC** (licença MIT, cópia em `LICENSE-ECC`),
analisada em 20/11/2026. O texto e o **script `revisar-mcp.js` foram escritos do zero**: a original só traz instruções em
texto (o Claude classificava à mão); aqui a classificação é determinística e testada (`--autoteste`, 17 casos na versão original; 29 hoje).

Alterações:
- script Node sem dependências com tabela e código de saída para CI; analisa npx/bunx/npm exec/pnpm dlx/yarn dlx (inclusive `--package`),
  uvx/pipx (`--from`/`--spec`), docker/podman run (imagem separada das opções) e servidores remotos por URL;
- texto em português, conselho de como fixar versão **revisada** (não a de hoje) e a seção "Neste projeto";
- removidos: referência a ferramenta externa (MCP Drift Check) e a skills do ECC.
Sem rede, sem execução do que encontra, sem ganchos. Teste contra `.mcp.json` real e contra o catálogo de exemplos do ECC.

Regras novas inspiradas na análise do Claude-BugHunter (elementalsouls, CC BY 4.0) em 06/12/2026 (só as ideias; nada copiado):
lê também `.claude-plugin/plugin.json`, `mcp_config.json` e `settings.json` de pasta de plugin; aceita uma pasta como argumento;
marca REVIEW quando o servidor local carrega código de fora da própria pasta (análise estática do arquivo de entrada);
lista os nomes dos segredos passados no `env`/`headers` (INFO; MEDIUM se o valor estiver escrito no arquivo). Autoteste: 29 casos.

11/12/2026 (análise de 50 repositórios; ideias do perplexityai/bumblebee e de "MCP rug pull", nada copiado): regra de deriva das
ferramentas (`--deriva`/`--capturar`, impressão digital sha256 da descrição e do esquema em `mcp-ferramentas.lock.json`, alerta de
descrição com texto invisível ou ordem à IA) e passo de inventário com bumblebee (versão fixa, quarentena de 7 dias). Autoteste: 36 casos;
testado também com um servidor MCP falso (aprovar, igual, descrição envenenada, servidor sem versão recusado).
