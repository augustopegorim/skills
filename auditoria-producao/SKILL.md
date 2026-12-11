---
name: auditoria-producao
description: Auditoria de prontidão para produção só com evidência local ("posso publicar?", "o que quebra em produção?", antes de lançar, depois de um merge grande ou antes de entregar a um cliente). Dá um veredito (BLOQUEADO / ARRISCADO / COM RESSALVAS / PRONTO) com nota, o que bloqueia e a próxima ação. Não manda código nem dados para serviço externo. Complementa o /checkup-seguranca (que é a lista profunda de segurança).
---

# Auditoria de produção

Responde a uma pergunta só: **"isto pode ir para o ar hoje? se não, o que falta?"**
Não é o checkup de segurança (`/checkup-seguranca`, ~150 itens) nem revisão de linha de código (`/adversarial-reviewer`):
é a visão de **"o que quebra em produção e como volto atrás"**, com veredito e próxima ação.

Baseada na ideia da skill `production-audit` do repositório ECC (MIT, ver `ORIGEM.md`), reescrita em português, sem
nenhuma execução remota e com os critérios de um sistema com dados de clientes (LGPD, várias empresas, dinheiro, backup).

## Quando usar
- "Está pronto para publicar?", "o que pode quebrar?", "o que faltou?", "audita isto".
- Depois de mudança grande ou de módulo novo, antes do deploy; antes de entregar a um cliente; antes de abrir para o público.
- Quando os testes estão verdes mas o dono quer saber o **risco**, não só o resultado dos testes.

## Quando NÃO usar
- No meio da implementação (use revisão de código); em biblioteca/modelo sem aplicação rodando;
- Como "certificação" legal, fiscal, médica ou regulatória: isto é triagem de engenharia.
- Sem nada para olhar (só uma ideia): use `/grill-me` antes.

## Regras de ouro
1. **Só evidência local ou autorizada.** Nunca rodar `npx <coisa>@latest`, scanner remoto ou enviar código/segredos/dados de
   cliente a serviço externo sem o dono aprovar aquela ferramenta e aquele envio, um a um.
2. **Nada de nota sem dizer o que foi olhado** ("Evidência verificada"). Nota sem evidência é chute.
3. **Teste verde não é produção pronta.** Diga o que os testes NÃO cobrem.
4. **Não alterar nada** durante a auditoria (só ler). Correções vêm depois, com o OK do dono.
5. Contra a produção real, só leitura (GET); nunca teste de escrita (isso é na cópia de teste).
6. **Evidência é o resultado lido, não o "deu certo".** "Deu 200", "foi enviado", "o comando não deu erro" não provam nada:
   leia o corpo da resposta, releia o registro no banco, veja a linha no log. Fluxo com redirecionamento (login, link
   público, pagamento) é seguido **até a última página**, não só o primeiro passo.
7. **Duas tentativas iguais falharam → mude o jeito de verificar** (outra rota, outro usuário, ler o banco em vez da tela,
   ler o código em vez de testar). Se no fim não acontece, registre como **"verificado: não acontece"** e diga o que foi
   tentado; um negativo bem registrado também é evidência.

## Roteiro (nesta ordem, barato primeiro)
1. **Comparar com a última versão publicada (primeiro de tudo):** o que vai mudar, para quem, quando (`git status --short --branch`,
   `git log --oneline -20`, `git diff --stat <última publicada>...HEAD`, diário do projeto). No diff, procure e trate **antes
   do resto**: rota nova, permissão que mudou (ou sumiu), rota que ficou aberta (sem login, sem conferir permissão), segredo
   ou variável de ambiente nova. É aí que mora a maior parte do que quebra (ou abre) em produção.
2. **Fronteiras que existem de fato no código:** rotas e webhooks, login e permissões, tarefas em segundo plano/agendadas,
   banco e migrações, integrações pagas (nota fiscal, WhatsApp, IA), uploads, arquivos gerados (PDF).
3. **Tudo que sustenta a operação:** testes (rodar os de verdade), CI/scripts de deploy, Docker/compose, variáveis de
   ambiente documentadas, health check, logs, backup **e teste de restauração**, como voltar atrás (rollback).
4. **Caminhos que o cliente usa** testados de ponta a ponta, no celular também.
5. **Veredito** com nota, bloqueios e próxima ação.

Comandos úteis de partida: ver `git`, `docker ps`, `docker logs --tail 50 <app>`, `curl -fsS http://localhost:PORTA/`,
a bateria de testes do projeto (só o que for relevante), `npm audit --omit=dev` / `govulncheck`.

## Lentes de risco

### Segurança e acesso
- Rotas públicas x logadas x administrador estão separadas? Permissão checada **no servidor**?
- Segredos fora do código, dos logs, do front-end e do Git (histórico incluso)?
- Limite de tentativas, CSRF, CORS, validação e validação de upload onde o app precisa?
- Assistente de IA/WhatsApp/e-mail: conteúdo de fora é tratado como dado, nunca como ordem? (itens CH do `/checkup-seguranca`)
- Se houver dúvida de segurança, **pare e rode `/checkup-seguranca`**; esta skill não o substitui.

### Dados
- Migrações rodam para frente sem perder dado, são idempotentes (ex.: `ALTER TABLE` com tratamento de "coluna já existe") e há plano de volta?
- Importações, carga em lote e apagamentos em massa foram ensaiados na **cópia**, não na produção?
- Isolamento entre empresas/clientes confere com o modelo (nenhuma consulta pega dado de outro dono)?
- Operação repetida (reenvio, duplo clique, webhook duplicado) não duplica nem cobra duas vezes?

### Dinheiro, impostos e documentos fiscais
- Valores e impostos são calculados no servidor? Webhooks de pagamento/nota têm assinatura verificada e são idempotentes?
- Dado que não pode sair (custo, lucro, margem, senha) **não aparece** em documento do cliente, PDF, link público? (teste que prova)
- Ambiente de teste/homologação separado do real, com chaves diferentes?

### Operação
- Sobe de um checkout limpo só com os comandos documentados? Falta de variável obrigatória derruba na partida (não em silêncio)?
- Existe health check que prova que as dependências respondem? O deploy confere isso antes de dar por concluído?
- **Backup recente, fora da máquina, e restauração já testada?** Alguém é avisado se o backup falha?
- Dá para voltar atrás? (imagem anterior, backup, migração reversível) Quanto tempo leva e quem faz?
- Log útil sem vazar senha, token, CPF ou documento de cliente?
- Monitoramento e alerta: alguém fica sabendo antes do cliente?

### Experiência do usuário
- Caminhos críticos funcionam no **celular** (sem rolar para o lado, sem campo escondido pelo teclado)?
- Carregando, vazio, erro e "sem permissão" explicam o que houve e o que fazer?
- Há caminho de recuperação quando uma operação crítica falha (para o cliente e para o suporte)?

## Nota (para forçar prioridade, não para fingir precisão)
| Faixa | Nota | Significa |
|---|---|---|
| BLOQUEADO | 0–49 | Não publicar até corrigir os maiores riscos |
| ARRISCADO | 50–69 | Só para poucos usuários/uso interno, com atenção |
| COM RESSALVAS | 70–84 | Pode ir se o dono aceitar os riscos listados |
| PRONTO | 85–100 | Nenhum bloqueio óbvio com a evidência disponível |

**Teto 69** se qualquer um destes for verdade: falta login/permissão em dado sensível; webhook de pagamento/nota não é
idempotente; migração sem como rodar com segurança; segredo exposto (front-end, log, Git); **sem backup recente ou sem
como voltar atrás** num lançamento de alto impacto; dado que não pode sair aparece em documento do cliente.
**Teto 84** se os testes não estão verdes, se o caminho crítico não foi testado de ponta a ponta, ou se um **bug corrigido
nesta entrega não tem teste que o prenda** (o teste tem que falhar se a correção for desfeita).

## Formato da resposta (em português simples para o dono)
Comece com **uma frase**:

> Auditoria de produção: 76/100, COM RESSALVAS — a nota fiscal não repete se o aviso chegar duas vezes, mas falta testar a volta do backup.

Depois, curto:
- **Bloqueios** (corrigir antes de publicar)
- **Correções de maior valor** (para subir a nota)
- **Evidência verificada** (arquivos, comandos, testes, URL)
- **Evidência que faltou** (o que mudaria minha confiança)
- **Próxima ação** (uma só, concreta; ex.: "Quer que eu corrija a repetição do aviso primeiro?")

Pontos fortes: no máximo uma linha. O dono quer saber o que falta.

Feche com o **recibo de volta atrás** (3 linhas; no Patrimônio, o `/publicar` repete no fim do deploy):
- **Voltar o código:** o commit que está no ar hoje e o comando (`git revert <hash>` + o deploy do projeto).
- **Voltar os dados:** qual backup (data/hora) e se ele foi feito antes desta publicação; se não houver, é bloqueio em mudança de banco.
- **Não conferi:** o que ficou de fora desta auditoria e o risco disso.

## Erros a evitar
- Nota sem evidência; dar "pronto" só porque o CI está verde; aceitar "deu 200"/"foi enviado" como prova.
- Repetir a mesma verificação que já falhou duas vezes em vez de mudar o jeito de olhar.
- Rodar scanner remoto ou instalar ferramenta "para auditar" sem aprovação; mandar código ou dado de cliente para fora.
- Terminar com "me diga o que quer fazer" sem propor a próxima ação.
- Alterar arquivos durante a auditoria.

## Neste projeto (Patrimônio) — onde está a evidência
Diário `docs/ESTADO-DO-SISTEMA.md` · bateria `zima/teste-completo.sh "<assunto>"` e `zima/teste-semanal.sh --sem-enviar` ·
`zima/deploy.sh` (confere se o sistema respondeu) · backup automático (`/DATA/Backup/Patrimonio`, OneDrive) e
`zima/teste-restauracao.sh` · `docker logs patrimonio` · cópia de teste do banco (nunca escrever na produção).

## Veja também
`/checkup-seguranca` (lista profunda) · `/auditoria-borda-web` (sondagem da borda do site) · `/revisao-mcp` (config de MCP) ·
`/adversarial-reviewer` (revisão hostil do código) · `/usertest` (carga) · `/publicar` (fluxo do deploy).
