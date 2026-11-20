# Glossário do negócio e registro de decisões (complemento da entrevista)

Durante a entrevista aparecem duas coisas que merecem sobreviver à conversa. **Pergunte antes de criar qualquer arquivo**
e, se já existir um documento equivalente no projeto (glossário, `docs/adr/`), use-o em vez de criar outro.

## 1. Glossário do negócio (`CONTEXT.md`, ou o glossário que o projeto já tiver)
**Quando propor:** uma palavra do negócio tem mais de um sentido (ex.: "empresa", "RAT", "orçamento", "cliente"), o dono e o código
usam nomes diferentes para a mesma coisa, ou a confusão de palavras já causou erro de módulo.

**Só entra:** termo e definição exata; relações entre os conceitos principais; ambiguidades **já resolvidas** (qual sentido valeu);
ambiguidades **ainda abertas** esperando o dono decidir.
**Não entra:** detalhe de implementação, estado atual, tarefas, requisitos completos, motivo de decisão (isso é ADR), histórico (isso é diário).

Formato curto:
```
# Glossário
**Termo** — definição em uma ou duas frases. *Não confundir com:* outro termo. (Decidido em AAAA-MM-DD)
## Em aberto
- "palavra X": usamos para A e para B. Aguardando decisão de <quem>.
```
Durante a entrevista, quando o dono usar um termo de forma vaga, **pare e fixe o sentido** antes de seguir ("você chama de 'empresa' a
nossa empresa ou o cliente?"). Ao fim, ofereça gravar só o que ficou estável.

## 2. Registro de decisões (ADR curto, `docs/adr/NNNN-titulo.md`)
**Quando propor:** a decisão é **difícil de desfazer**, **surpreende** quem chega depois sem contexto, **e** houve escolha real entre
alternativas (ex.: "só MEI/SP nas notas", "banco criptografado por arquivo inteiro", "chave dos agentes fora do Git").
Decisão trivial ou fácil de reverter não precisa de ADR.

Formato (uma página no máximo):
```
# NNNN — Título curto no imperativo
Status: proposta | aceita | substituída por NNNN   ·   Data: AAAA-MM-DD   ·   Quem decidiu: <nome>
## Contexto — o problema e o que força a decisão (2–5 linhas)
## Decisão — o que ficou combinado
## Alternativas consideradas — e por que não
## Consequências — o que fica mais fácil, o que fica mais difícil, o que precisa ser lembrado
```
Mantenha um índice (`docs/adr/README.md`) com uma linha por ADR. ADR **não se edita para mudar de ideia**: cria-se outro que
"substitui" o anterior. Decisão do dono continua sendo do dono: o ADR registra, não decide.
