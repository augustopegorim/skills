# <NOME DO SISTEMA> — mapa do código

Um parágrafo por módulo. Ao criar ou mudar um módulo, atualize a linha dele **no mesmo commit**.
Situação: **vivo** (em uso; programe contra ele) · **sobra** (existe, mas não é mais o caminho principal) ·
**fantasma** (citado ou com arquivo, mas não ligado a nada: não programe contra ele).
"De fora" = quem aponta para o módulo sem estar neste repositório (app Android, outro sistema, agendamento,
`docker-compose` do servidor, domínio). Isso não aparece em busca no código: pergunte ao Augusto.

| Módulo | O que faz | Se mudar isto → mexe em / não mexe em | De fora | Situação |
|---|---|---|---|---|
| `financeiro.js` | contas a receber e a pagar; recebe os valores das vendas | **Mexe em:** `vendas.js` (gera a cobrança), relatório mensal, `public/financeiro.js`. **Não mexe em:** `estoque.js` (parece ligado, mas o estoque não lê o Financeiro) | app Android (tela de cobranças) | vivo |
| `<arquivo>` | <o que faz, em uma linha> | **Mexe em:** <…>. **Não mexe em:** <…> | <… ou nenhum> | <vivo / sobra / fantasma> |
