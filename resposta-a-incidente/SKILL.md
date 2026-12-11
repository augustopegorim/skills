---
name: resposta-a-incidente
description: Roteiro para "fui invadido", "a chave vazou", "a senha apareceu na conversa", "a isca disparou", "o sistema está fazendo coisa que ninguém pediu", "sumiram dados", "ransomware" — gravidade SEV1 a SEV4, o que desligar primeiro (túnel da Cloudflare, porta MCP, assistente, acesso remoto), guardar evidências ANTES de mexer (docker logs, auditoria, cópia do banco), trocar credenciais na ordem certa (sem gerar de novo as chaves de assinatura dos agentes/app sem plano), avisar clientes e ANPD (LGPD, prazo de 3 dias úteis) e registrar no diário e num ADR. Feita para o Zima/Patrimônio (agentes PMon, Assistente, Cloudflare) e vale para os outros sistemas do Augusto (Balanço, Midermato, Lunamar, Armazém, Vidraçaria).
---

# Resposta a incidente ("fui invadido / chave vazou")

**Para quê:** num susto, a pressa faz apagar a prova, trocar a chave errada primeiro ou derrubar o que não precisava.
Este é o roteiro curto, na ordem. Fale com o Augusto em português simples, uma ação por vez, e **diga o que vai fazer
antes de fazer**. Comandos que param serviço (`docker stop`) ou trocam segredo pedem aprovação dele no celular: explique
em uma linha para que serve.

## Regras de ouro
1. **Primeiro conter, depois entender, por último consertar.** Não "limpe" nada antes de guardar a evidência.
2. **Guardar antes de reiniciar.** `docker compose up`, `deploy.sh` e recriar contêiner **apagam o `docker logs`**. Salve antes.
3. **Nunca apagar** `/DATA/AppData/patrimonio/data`, backups, `monitor-agent/dist` nem dados das empresas (o Augusto não tem
   acesso aos dados delas por contrato; se o incidente é numa empresa independente, ele é **operador**: avisa o dono dela).
4. **Nunca gerar de novo** as chaves de assinatura (agentes Ed25519 + ML-DSA-65, app Android do Patrimônio, app e atualização do
   Assistente) no susto: ADR 0003, 0019 e 0021. Chave de assinatura vazada é SEV1 com plano próprio (seção "Chave de assinatura").
5. **Não editar `.env` / `docker-compose.zima.yml` pela IA** (regra do projeto): a IA diz **qual** variável trocar e **onde** gerar o
   valor novo; o Augusto troca e a IA confere depois.
6. **Relógio ligado:** anote a hora da descoberta. O prazo da LGPD conta a partir dela.

## 1. Qual a gravidade? (decide a pressa)

| Nível | Quando | O que fazer |
|---|---|---|
| **SEV1** | Invasão confirmada (alguém de fora agindo no servidor/sistema), dado de cliente saindo, ransomware, **chave de assinatura** ou **MASTER_KEY** vazada, comando estranho rodando nos PCs dos clientes | Tudo agora, nesta ordem: 2 → 3 → 4 → 5. Avisar o Augusto por telefone/WhatsApp, não só na conversa |
| **SEV2** | Credencial com poder vazou sem prova de uso (senha de admin, token da Cloudflare, chave MCP, `WA_TOKEN`, chave de IA, chave SSH/GitHub), **isca disparou** (`iscas.js`), login de admin de lugar estranho | Conter o que a credencial abre (2), guardar evidência (3) e trocar (4) no mesmo dia |
| **SEV3** | Tentativa barrada (bloqueio por limite, varredura), conta de usuário comum comprometida, falha de segurança descoberta sem sinal de uso | Guardar evidência, trocar a senha daquele usuário, corrigir a falha com teste; LGPD só registro |
| **SEV4** | Suspeita, ruído, alerta falso | Conferir em 15 min (log, auditoria); se nada, registrar no diário "verificado: não aconteceu" e o que foi olhado |

Na dúvida entre dois níveis, use o mais alto e rebaixe depois com evidência.

## 2. O que desligar primeiro (conter)
Do mais barato para o mais drástico; pare quando o caminho do invasor estiver fechado.

| O que | Como (Patrimônio/Zima) | Efeito |
|---|---|---|
| Sessões | 👤 → Segurança → encerrar as sessões suspeitas (ou de todos); desativar o usuário comprometido | derruba quem está logado |
| Porta MCP | Admin → 🤖 Assistente → desligar a porta MCP e **revogar** todas as chaves (`mcp.js`: revogar vale na hora) | IA de fora deixa de agir |
| Assistente / WhatsApp | desligar o assistente no cartão 🤖; contêiner `patrimonio-assistente` (app de conversa) parado se for ele | ninguém dá ordem por conversa |
| Acesso remoto aos clientes | Monitor: suspender as ações rápidas/tarefas; RustDesk/Tailscale do servidor parados se o caminho foi por eles | protege os PCs dos clientes |
| Internet → sistema | `docker stop cloudflared` (o Patrimônio e o Assistente saem da internet; a rede local e o Tailscale continuam) | corta o acesso de fora |
| Outros sistemas | cada um tem o próprio túnel: `balanco-tunel`, `midermato-cloudflared`, `lunamar-tunel`, `armazem-tunel`; pare só o do sistema afetado | isola um sistema sem derrubar os outros |
| Máquina inteira | último recurso: tirar o cabo de rede do Zima (não desligar a energia: a memória e os logs ajudam) | isola tudo |

Agentes nos clientes: eles só obedecem ao que a chave assina. Se o servidor foi tomado mas a chave **não** vazou, parar o túnel
basta para eles não receberem nada novo. Se há suspeita de comando já enviado, veja o histórico de tarefas e ações no Monitor.

## 3. Guardar as evidências (antes de consertar)
Numa pasta **fora do repositório** e fora de `/data`, com data e hora: no Zima, pelo contêiner `claude-code`,
`~/incidentes/AAAA-MM-DD_HHMM/` (fica em `/DATA/AppData/claude-code/home/incidentes`).

```bash
E=~/incidentes/$(date +%F_%H%M); mkdir -p "$E" && cd "$E"
date -Is > descoberta.txt                                   # e escreva ao lado: quem viu, o quê, como
docker ps -a > conteineres.txt
for c in patrimonio patrimonio-assistente cloudflared patrimonio-backup patrimonio-vigia; do docker logs --timestamps "$c" > "log-$c.txt" 2>&1; done
docker inspect patrimonio patrimonio-assistente cloudflared > inspect.json 2>/dev/null
# auditoria e logins do sistema (só leitura, pela própria imagem; o banco é criptografado com a MASTER_KEY)
docker exec -u node patrimonio node -e 'const {openDb}=require("./dbopen.js");const d=openDb("/data/patrimonio.db",{readonly:true});
for (const t of ["audit","login_log","iscas","ia_decisoes"]) { try { console.log("== "+t); console.log(JSON.stringify(d.prepare(`SELECT * FROM ${t} ORDER BY rowid DESC LIMIT 2000`).all())); } catch(e) { console.log("sem "+t) } }' > auditoria.json 2>&1
git -C /DATA/AppData/patrimonio-app log --since=14.days --stat > git-14dias.txt
sha256sum * > SHA256SUMS.txt                                 # prova de que a evidência não mudou depois
```
- **Cópia do banco ANTES de mexer:** peça um backup (Admin → Backup → "Fazer backup agora", ou
  `docker exec -u node patrimonio sh -c 'date -Is > /data/.backup-now'`) e anote o nome da pasta (`AAAA-MM-DD_HHMM`). Copie essa
  pasta para a pasta da evidência (a retenção automática apagaria em 14 dias).
- Se `dbopen.js` ou as tabelas tiverem outro nome no sistema afetado, ajuste; nos outros sistemas, o equivalente é: logs do
  contêiner, tabela de auditoria/login e backup do banco.
- Ransomware/arquivos cifrados: **não** restaure por cima. Guarde, isole, e restaure numa máquina limpa (`backup/COMO-RESTAURAR.md`).
- Perguntas a responder com a evidência: **por onde entrou, quando, o que viu, o que levou, o que mudou, ainda está lá?**

## 4. Trocar as credenciais (na ordem)
Troque primeiro o que dá **acesso de fora agora**, depois o que protege dado guardado. Em cada item: gerar o novo, trocar,
conferir que funciona, revogar o antigo.

1. **Pessoas:** senha e 2FA do administrador (de outro aparelho limpo), depois dos usuários afetados; encerrar todas as sessões.
2. **Portas de entrada:** chaves MCP (revogar e criar só as necessárias), token do túnel da Cloudflare (painel → túnel → girar o
   token ou criar túnel novo), conta Cloudflare (senha + 2FA), Tailscale (`REMOTE_TS_AUTHKEY`, remover aparelhos estranhos),
   chave SSH do `claude-code` (`~/.ssh`) e chaves de implantação no GitHub, senha do Raspberry/AdGuard.
3. **Serviços pagos e de mensagem** (no painel de cada um, depois no `.env`): `WA_TOKEN`/`WA_APP_SECRET`/`WA_VERIFY_TOKEN` (Meta),
   `XAI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`, `PAPERLESS_TOKEN`, `VOZ_TOKEN`, SMTP (Admin → Backup → e-mail),
   OpenProject. Confira no painel do provedor se houve uso que não foi seu (gasto de IA, mensagens enviadas).
4. **`APP_PASSWORD` e segredos de sessão** do `.env`: o Augusto troca; a IA confere com `docker logs` que o sistema subiu.
5. **`MASTER_KEY` por último e com plano** (ADR 0002, `CHAVE-MESTRA.md`): ela abre o banco inteiro, os certificados A1, a cadeia
   `ia_decisoes` **e todos os backups** (a senha do backup é derivada dela). Trocar exige **migração** feita pelo Claude
   ("não troque à mão"); os backups antigos continuam precisando da chave antiga: guarde-a no gerenciador de senhas marcada
   "ANTIGA — só para backups até DD/MM/AAAA". Se ela vazou junto com um backup, trate como dado de cliente exposto (seção 5).
6. **Certificado A1** (NF-e/NFS-e/assinatura de PDF): se vazou, pedir revogação à certificadora e emitir outro; atualizar em Dados fiscais.

### Chave de assinatura vazada (agentes, app, Assistente) — SEV1 com plano
Gerar outra na hora **quebra** a atualização de todos os agentes/apps instalados e não tira o poder da chave vazada.
Plano (decisão do Augusto, vira ADR novo):
1. Conter: túnel parado, publicação de agentes suspensa (não rodar `deploy.sh`), conferir os manifestos publicados
   (`monitor-agent/dist`, `dist.anterior`) contra os hashes do último deploy limpo.
2. A troca é uma **versão de transição** que passa a confiar na chave nova, **assinada ainda pela antiga**, publicada uma vez;
   depois que todos os agentes/apps estiverem nela, a antiga deixa de valer. Máquina que não atualizar: reinstalar.
3. Para o app Android, o certificado do APK não se troca sem desinstalar (ADR 0003/0021): avisar os usuários.
4. Registrar no ADR 0003/0019/0021 a exceção e a data.

## 5. Avisar (LGPD e clientes)
- **Registrar na hora** em 🔐 LGPD → Incidentes (o sistema mostra o prazo). Todo incidente é registrado, mesmo sem aviso à ANPD.
- **ANPD:** se houver risco ou dano relevante (dado sensível, senha, dado financeiro, documento, muitos titulares), comunicar pelo
  formulário em gov.br/anpd em **3 dias úteis** a partir da descoberta (Resolução CD/ANPD 15/2024; **6 dias úteis** para agente de
  pequeno porte). Conteúdo mínimo (art. 48): o que aconteceu, quais dados, quantos titulares, medidas tomadas, riscos, contato.
- **Titulares (clientes da Pegorim):** mensagem simples, sem jargão: o que aconteceu, que dado, o que fizemos, o que ele deve fazer
  (ex.: trocar senha). Siga a seção "Texto que o cliente lê" do `public/CLAUDE.md` (frase direta, sem rodeio).
- **Empresas independentes** (Augusto é operador): avisar o responsável de cada empresa afetada **sem demora** (até 24 h);
  quem comunica a ANPD é ela.
- **Clientes com agente** (PMon): se houve comando estranho ou a chave vazou, avisar o cliente e conferir as máquinas.
- Não comunicou? Registre o motivo no incidente.

## 6. Voltar ao normal e registrar
- Corrigir a **causa** (não só o sintoma: ver `/achar-a-causa`), com teste ou gancho que impeça a repetição.
- Religar na ordem inversa da contenção, conferindo (`curl -fsS http://localhost:3000/`, `docker logs --tail 50 patrimonio`).
- Monitorar com atenção por 7 dias (logins, iscas, gasto das chaves de IA, avisos do Monitor).
- **Diário** (`docs/ESTADO-DO-SISTEMA.md`): linha do tempo (descoberta, contenção, trocas, avisos), causa, o que mudou, pendências.
  Sem nome de culpado: o que falhou foi o processo.
- **ADR** se houve decisão difícil de desfazer (troca de chave, túnel novo, mudança de arquitetura).
- Rodar `/checkup-seguranca` nas seções ligadas ao caminho do invasor e `/auditoria-borda-web` se mexeu na Cloudflare.

## Nos outros sistemas do Augusto
Mesmo roteiro; troque os nomes: contêiner do sistema e o túnel dele (tabela da seção 2), o banco e a tabela de auditoria
dele, as chaves dele (todo sistema tem assinatura híbrida pela regra `/criptografia-pos-quantica`: valem as mesmas cautelas).
Se o sistema ainda não tem registro de incidentes da LGPD, use uma planilha com as mesmas colunas (descoberta, dados, titulares,
risco, comunicação, justificativa) até ter.

## Veja também
`/protecao-de-borda` ("quando o alerta toca") · `/checkup-seguranca` (M5, B7) · `/achar-a-causa` · `LGPD.md` (seção 5) ·
`CHAVE-MESTRA.md` · `docs/adr/0002`, `0003`, `0019`, `0021` · `backup/COMO-RESTAURAR.md`.
