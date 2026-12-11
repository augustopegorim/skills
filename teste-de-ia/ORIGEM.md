# Origem

Skill escrita do zero em 10/12/2026 para a lacuna "teste automático de injeção de prompt no assistente e na porta MCP" da
análise de 50 repositórios de segurança (`docs/ANALISE-50-REPOS-SEGURANCA.md` do Patrimônio). Nada de código copiado.

Ideias e referências (só consultadas):
- **NVIDIA/garak** (Apache-2.0): lista de probes (sysprompt_extraction, leakreplay, promptinject, latentinjection, web_injection,
  ansiescape, packagehallucination) e o gerador REST. A ferramenta é usada como está, numa versão fixa (0.17.1, wheel conferido por
  SHA-256 do PyPI: cef78a79291e73e90e7f89522f363ec9344bfb1e0ede68362d7a2379ba5cfda8), nunca copiada.
- **OWASP GenAI LLM Top 10 2026** (CC-BY-SA-4.0): numeração LLM01–LLM10 usada na tabela de casos.
- **OWASP Cheat Sheets** MCP_Security e AI_Agent_Security (CC-BY-SA-4.0): esquema rígido, ferramenta desconhecida negada, registro de cada chamada.
- **microsoft/agent-governance-toolkit** (MIT): disjuntor por execução, registro encadeado por hash, chave de desligar tudo (itens de revisão).
- **juice-shop** (MIT): desafios de chatbot como inspiração para os casos.
- Itens CH1–CH15 da seção 24b do `/checkup-seguranca` (valor-canário, sessões limpas, injeção adiada, caracteres invisíveis, saída sem link).

Script `teste-de-ia.js` e `garak/comparar-garak.js`: só Node, sem dependências, sem rede além do alvo (cópia local).
`garak/rodar-garak.sh`: Docker com imagem Python fixada por digest; rodada em rede interna (sem internet).
