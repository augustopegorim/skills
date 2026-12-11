# Origem da skill novo-sistema

Escrita em 06/12/2026 para os sistemas do Augusto (Pegorim Serviços), juntando duas fontes.

## 1. Método ICM / icm-architect (terceiros, MIT)

- Repositório: `RinDig/icm-architect`, commit `8bc2f56` — licença MIT, Copyright (c) 2026 Jake Van Clief.
- Método: Interpretable Context Methodology (Van Clief & McDermott, arXiv:2603.16021).
- **Nenhum arquivo foi copiado literalmente**; as ideias foram reescritas em português e adaptadas:
  - entrada pequena `AGENTS.md` que só roteia (~60 linhas) + `CLAUDE.md` de uma linha `@AGENTS.md` (seção Naming do core);
  - contrato por pasta `CONTEXT.md` (entradas, o que faz, saídas, o que não carregar, conferência), do `stage-CONTEXT.md`;
  - forma "System map": "If you change this → Hits / Does not hit" virou "Se mudar isto → mexe em / não mexe em";
    universos live/leftover/ghost viraram vivo/sobra/fantasma; "quem aponta de fora" vem do passo 4 do mapa de impacto;
  - regras: uma casa por fato, a entrada não guarda conteúdo, cada etapa termina numa conferência, não criar pasta
    para etapa que não existe, instanciar copiando de `_templates/`, inventário antes de mover (modo Restructure),
    teste da caminhada (walk test);
  - "onde o ICM perde": servidor multiusuário/tempo real continua sendo código normal;
  - `conferir-links.js` é reescrita própria em Node da ideia do `scripts/links.py` (não é tradução do código).
- Não adaptado: numeração de etapas `01_`, `output/`/`check.md` por execução, pacotes de conhecimento, mapas de
  organização, `index.py`/`viz.py`/`quotes.py` (servem a fluxos de conteúdo, não a sistemas web).

## 2. Práticas do Patrimônio (próprias)

`docs/ESTADO-DO-SISTEMA.md` (diário, mais novo em cima), `docs/MAPA-DO-CODIGO.md`, `docs/adr/` (formato do ADR 0001),
`zima/varredura-segredos.sh` + gancho de pré-commit, `zima/pre-revisao.js`, skill `novo-teste` (modelo de teste e
lições), regra de publicar só com OK do Augusto e a lição do diário que perdeu seções numa substituição sem conferência.

## 3. Segurança do repositório (11/12/2026)

Da análise de 50 repositórios (ideias do ossf/scorecard, zizmorcore/zizmor, gitleaks/gitleaks e da documentação do Dependabot;
nada copiado): passo 9 "Segurança do repositório desde o dia 1" e os modelos `modelos/SECURITY.md`, `modelos/dependabot.yml`
(com `cooldown`) e `modelos/gitleaks.toml` (sem o ponto no nome aqui para não virar arquivo oculto na skill; no sistema vira
`.gitleaks.toml`), mais o passo "proteger a branch main no GitHub" (ruleset: sem apagar, sem push forçado) e a conferência
com o OpenSSF Scorecard v5.7.0. `gitleaks.toml` testado com o gitleaks v8.30.1 (acha as regras da casa, ignora exemplo/fixture);
`dependabot.yml` conferido como YAML válido e contra a documentação do `cooldown`.

## 4. Conferência do mapa e texto ao cliente (11/12/2026)

Da análise de 50 skills (`docs/ANALISE-50-SKILLS.md` do Patrimônio), só ideias, nada copiado:
- `conferir-mapa.js`: ideia do "drift report" do `google/elephant-goldfish-model` (comparar a documentação com o código e listar o
  que ficou desatualizado), escrita do zero em Node; é cópia do `zima/conferir-mapa.js` do Patrimônio.
- Lista de vícios de texto de IA (passo 7b e linha do `modelos/AGENTS.md`): ideia do `blader/humanizer` (MIT), reescrita em
  português e reduzida ao que aparece em mensagem a cliente.
