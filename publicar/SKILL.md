---
name: publicar
description: Coloca no ar o que está pronto no Patrimônio — fluxo completo do CLAUDE.md (conferir, testar, commit em português, push, deploy no Zima, verificar, diário). Só o Augusto chama.
disable-model-invocation: true
---

# /publicar — do código pronto até o sistema no ar

> Feita para o projeto **Patrimônio** (Pegorim Serviços): os caminhos (`zima/deploy.sh`, `docs/ESTADO-DO-SISTEMA.md`, `zima/teste-*.sh`) são desse repositório. Em outro projeto, adapte os passos 3, 4 e 7.

Siga **nesta ordem** e pare no primeiro problema (explique ao Augusto em português, em termos do que o sistema faz).
Argumento opcional: uma frase do que mudou (ajuda no texto do commit).

1. **Estado do repositório:** `git status -sb` e `git pull --ff-only`. Se o pull falhar por conflito, avise antes de mexer.
2. **Conferir:** `node --check` em todo `.js` alterado (inclusive `public/`); **`node zima/pre-revisao.js`** (acha esquecimentos: Dockerfile, permissão de rota, MODULE_SCRIPTS, teste, diário; ERRO bloqueia, ATENÇÃO precisa de resposta) e use o comando de testes que ele sugere com `--resumo`; se mexeu em `monitor-agent/`: `cd monitor-agent && go test ./internal/...`.
   Todo módulo `.js` novo na raiz precisa estar no `COPY` do `Dockerfile` (o gancho avisa, mas confirme).
3. **Testar:** se a mudança é grande ou mexe em várias telas, rode a bateria completa em segundo plano (`zima/teste-semanal.sh --sem-enviar`, cerca de 9 min) e espere o "RESUMO". Para mudança pequena, rode só os testes do assunto: `zima/teste-completo.sh "<parte do nome>"`.
   Se algo falhar, **não publique**: corrija ou explique.
   **Anote os números** (ex.: "12 conjuntos, 318 verificações, 0 erro"): eles vão no recibo do passo 9.
4. **Diário:** acrescente a entrada do dia em `docs/ESTADO-DO-SISTEMA.md` (o que foi pedido, o que foi feito, pendências) *antes* do commit, para ir junto.
5. **Commit** em português, descrevendo o efeito para o usuário, terminando com as duas linhas:
   as linhas de autoria que o Claude Code indicar na sessão (`Co-Authored-By` e `Claude-Session`; o `CLAUDE.md` do projeto tem a forma exata). Nunca inclua `docker-compose.zima.yml`, `.env`, `docker-compose.override.yml`, binários ou chaves.
6. **Enviar:** `git push` (nunca `--force`).
7. **Backup e publicar:** anote o commit que está no ar agora (`git rev-parse --short HEAD~<n>` ou o último "publicado" do diário):
   é para onde se volta. Peça um backup **antes** (`docker exec -u node patrimonio sh -c 'date -Is > /data/.backup-now'`, o mesmo
   "Fazer backup agora" de Admin → Backup) e espere terminar (`docker exec patrimonio-backup cat /backups/local/.progresso.json` com `"done":true` e sem
   `"error"`; a pasta nova `AAAA-MM-DD_HHMM` é o nome do backup). Obrigatório quando muda o banco (tabela/coluna nova); nos outros
   casos, se não der, use o backup do dia e diga isso no recibo.
   Depois: `zima/deploy.sh --sem-pull`. Se falhar, o sistema pode estar fora do ar: veja `docker logs --tail 80 patrimonio` e corrija na hora.
8. **Conferir no ar:** `curl -fsS http://localhost:3000/` responde e `docker logs --tail 50 patrimonio` sem erro
   (conte as linhas com erro: `docker logs --since 10m patrimonio 2>&1 | grep -ciE 'erro|error'`). Anote a versão dos agentes
   que o `deploy.sh` mostrou (ou "agentes sem mudança").
9. **Recibo ao Augusto** (curto, português simples, sem termos de código; vai também, resumido, na linha do diário):
   ```
   Publicado: <o que mudou, em uma frase> — commit <hash curto>; agentes <versão ou "sem mudança">; app <versão ou "sem mudança">.
   Onde ver: <tela/botão>. O que você precisa fazer: <ex.: fechar e abrir o app | nada>.
   Conferido: antes, <N conjuntos / M verificações, 0 erro> (<quais testes>); depois, sistema respondendo e <X> erro(s) no log em 10 min.
   Backup antes: <pasta AAAA-MM-DD_HHMM | "o do dia, de HH:MM">.
   Para voltar atrás: `git revert <hash>` + `zima/deploy.sh --sem-pull` (volta ao commit <hash anterior>); dados: restaurar o backup acima (backup/COMO-RESTAURAR.md).
   Pendente com você: <o que só ele faz, ex.: assinar o agente na Certum | nada>.
   ```
   Nada de "deu tudo certo" sem os números: se algo não foi conferido, escreva "não conferi <x>".

Lembretes: versão dos agentes só o `deploy.sh` decide; custo/lucro nunca em documentos, RAT, orçamento ou link público.
