# Subagentes do projeto Patrimônio

Não são skills: ficam em `.claude/agents/` do repositório do projeto (já estão lá). Esta pasta é só a **cópia de segurança/modelo**.
Para usar em outro projeto, copie o `.md` desejado para `.claude/agents/` dele e adapte as regras.

| Arquivo | Para quê |
|---|---|
| `revisor-de-regras.md` | Revisa o `git diff` contra as regras que não podem ser quebradas: custo/lucro fora de documentos do cliente, permissão de rota nova, isolamento entre empresas, segredos, alterações de esquema do banco |
| `rodador-de-testes.md` | Roda a bateria de testes (completa ou de um assunto) e devolve só o resumo do que falhou, sem encher a conversa |

Mantenha igual à cópia do projeto: mudou lá, atualize aqui (e vice-versa).
