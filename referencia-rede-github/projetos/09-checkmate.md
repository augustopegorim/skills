# 09 — Checkmate (bluewave-labs/Checkmate)

| Campo | Valor |
|---|---|
| Link | https://github.com/bluewave-labs/Checkmate |
| Estrelas | ~11.135 (28/11/2026) |
| Commit analisado | `e6a5b97583df` (28/11/2026, ramo `develop`) |
| Linguagem | TypeScript (servidor Node/Express + MongoDB; painel React/MUI) |
| Licença | **AGPL-3.0** (Copyright (C) 2025 BlueWave Labs, conforme `server/LICENSE`). Em uma frase: **pode usar e modificar, mas qualquer código derivado — inclusive se só for oferecido pela rede, como o Patrimônio em patrimoniocode.com — tem de ter o código-fonte completo publicado sob AGPL para os usuários.** |
| Maturidade | Média-alta: projeto ativo e muito estrelado, migrações de banco versionadas, fila de jobs própria, testes; ainda muda bastante entre versões. |

> ## REESCREVER DO ZERO; NÃO COPIAR
> Por ser AGPL-3.0, **nenhum trecho de código** do Checkmate está neste arquivo nem deve ir para o Patrimônio (que é
> fechado e roda como serviço pela internet: copiar obrigaria a publicar o Patrimônio inteiro sob AGPL). Abaixo está só a
> **lógica descrita em português**, com permalinks para leitura. Ao implementar, escreva a partir desta descrição e da
> documentação pública das APIs (Globalping, PageSpeed, Docker Engine API), sem abrir o código ao lado.
> Texto integral da licença: `licencas/09-checkmate-LICENSE.txt` (a cópia é a do raiz; a de `server/LICENSE` é idêntica,
> apenas com a linha de copyright preenchida "2025 BlueWave Labs").

Permalink base: `https://github.com/bluewave-labs/Checkmate/blob/e6a5b97583df8138c569a99d34d6d87d7018cace/`

## O que o projeto faz

Checkmate é um monitor de disponibilidade e de infraestrutura com painel web. Testa periodicamente sites (HTTP com
validade do certificado e verificação de conteúdo/JSON), ping, porta TCP, DNS, gRPC, WebSocket, servidores de jogos e
**contêineres Docker**; recebe **batimentos** (heartbeat) de rotinas agendadas; mede o **PageSpeed/Lighthouse** de
páginas; com o agente "Capture" coleta CPU, memória, **discos** e temperatura de servidores. Cada mudança de estado abre
ou fecha um **incidente** automaticamente e dispara notificações (e-mail, webhook, ntfy, Telegram, Slack, Teams, Discord,
PagerDuty, Matrix, Twilio…). Tem **páginas de status públicas** com temas, logotipo e domínio próprio, **janelas de
manutenção** recorrentes, **verificação geográfica** (o mesmo site testado de vários continentes pela rede Globalping)
e verificação da própria conexão do servidor ("egress") para não acusar queda falsa. Há um serviço pago opcional
("Checkmate Connect": acesso remoto, backup na nuvem, vigia).

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Monitor HTTP/HTTPS | status, tempo (com fases DNS/TCP/TLS/primeiro byte), certificado, códigos "aceitos como no ar" | `server/src/service/networkProviders/HttpProvider.ts` | **sim** |
| Verificação avançada de conteúdo | JMESPath no JSON + "igual / contém / regex" no valor esperado | `server/src/service/networkProviders/AdvancedMatcher.ts` | **sim** (já descrito com código livre em `07-gatus.md`) |
| Ping, Porta, DNS, gRPC, WebSocket | provedores por tipo | `server/src/service/networkProviders/*Provider.ts` | ping/porta já temos |
| Servidores de jogos | consulta via biblioteca `gamedig` | `GameProvider.ts` | não |
| **Docker** | lista contêineres (socket local, TCP com mTLS ou via agente), estado, saúde, CPU, memória, reinícios, portas, montagens, últimas 200 linhas de log | `DockerProvider.ts`, `server/src/domain/docker/*` | **sim** (seção 5) |
| **Hardware** (agente Capture) | CPU, memória, **discos** (uso, inodes, leitura/escrita), temperatura, rede | `HardwareProvider.ts`, `server/src/service/statusService.ts` | **sim — regra de limiar** (seção 5) |
| **PageSpeed** | nota de desempenho, acessibilidade, SEO, boas práticas + CLS, LCP, FCP, SI, TBT | `PageSpeedProvider.ts`, `server/src/domain/checks/check.service.ts` | **sim** (seção 2) |
| **Verificação geográfica** (Globalping) | o alvo é testado por sondas em EU/NA/AS/SA/AF/OC; latência e status por cidade | `server/src/service/globalPingService.ts`, `server/src/worker/worker.geo-pipeline.ts`, `server/src/domain/geo-checks/*` | **sim** (seção 1) |
| **Heartbeat** | rotina chama `GET/POST /api/v1/heartbeat/<chave-da-equipe>/<slug>[/fail|/<código de saída>]?duration=&msg=`; cria o monitor com `create=true` | `server/src/domain/heartbeat/*`, `server/src/api/controllers/heartbeatController.ts` | **sim** (seção 4) |
| **Ciclo monitor → incidente** | janela de N resultados, limiar em %, estados up/down/breached/maintenance/initializing, incidente automático | `server/src/worker/worker.pipeline.ts`, `statusService.ts`, `server/src/domain/incidents/incident.service.ts`, `server/src/worker/reactors/*` | **sim** (seção 3) |
| **Incidentes** | lista, resumo, resolução manual com comentário e quem resolveu | `incident.service.ts`, `incidentController.ts` | **sim** (seção 3) |
| **Páginas de status** | pública/privada, monitores e submonitores, logo, cor, tema, claro/escuro, gráficos, % de uptime, infraestrutura, CSS próprio, domínio próprio, fuso | `server/src/domain/status-pages/*`, `server/src/utils/statusPageDomain.ts`, `server/src/api/middleware/statusPage*.ts` | **sim** (seção 6) |
| **Janelas de manutenção** | início/fim + repetição (intervalo em ms); monitor fica "maintenance" e não é testado | `server/src/utils/maintenanceWindow.ts`, `server/src/domain/maintenance-windows/*` | **sim** (já descrito com código livre em `07-gatus.md`) |
| **Egress** (conexão do próprio servidor) | ao falhar por transporte, testa alvos de referência; se o servidor está sem internet, a falha é descartada | `server/src/domain/egress/*`, `worker.pipeline.ts` | **sim** (seção 3) |
| Proxy por monitor | testes saindo por proxy HTTP/SOCKS | `server/src/domain/proxies/*`, `ProxyResolver.ts` | não |
| Notificações | 14 canais + mensagem montada por tipo de transição | `server/src/domain/notifications/*` | já temos ntfy/push |
| Tags, equipes, convites, usuários, papéis | multiequipe | `server/src/domain/{tags,teams,invites,users}` | já temos |
| Painel (dashboard) com cartões arrastáveis | status, uptime, monitores fora, fila de jobs, saúde do servidor | `client/` | referência visual |
| Fila de jobs em banco + buffer de gravação + DLQ | agendamento, lotes, reprocessamento | `server/src/worker/*`, `server/src/service/bufferService.ts`, `server/src/domain/dlq` | referência |
| Rollups de checks, retenção | médias por período | `server/src/domain/check-rollups`, `monitor-stats` | referência |
| Criptografia de segredos (`ENCRYPTION_KEY`) e rotação | chave TLS do Docker etc. | `server/src/service/encryption/*` | referência |
| Diagnóstico, logs, telemetria, versão | | `server/src/domain/{diagnostics,telemetry,app-version}` | não |
| Checkmate Connect (pago) | túnel de acesso remoto, backup criptografado na nuvem, vigia por e-mail | `server/src/domain/connect/*` | não |
| Multi-idioma (inclui pt-BR) | | `client/src/locales` | não |
| API OpenAPI | | `server/openapi.json` | não |

## Funções úteis em detalhe (só lógica — reescrever do zero)

### 1. Verificação geográfica pela rede Globalping

**Leitura:** `server/src/service/globalPingService.ts` e `server/src/worker/worker.geo-pipeline.ts` (permalink base acima).

**O que faz / como faz.** Para um monitor HTTP ou ping com a opção ligada e uma lista de continentes, a cada
`geoCheckInterval` (separado do intervalo normal):
1. Pula se o monitor está em janela de manutenção.
2. Cria uma medição: `POST https://api.globalping.io/v1/measurements` com JSON `{ type: "http" | "ping", target: <host
   sem "http(s)://">, locations: [{ continent: "SA" }, { continent: "NA" }, ...], limit: <quantidade de continentes> }`
   (timeout de 10 s). A resposta traz o `id` da medição. Se a API falhar, a verificação é simplesmente pulada (não vira
   "fora do ar").
3. Consulta `GET /v1/measurements/<id>` a cada 2 s, por até 30 s, até `status` = `finished` (ou `failed`).
4. Para cada sonda com resultado `finished`: guarda a localização (continente, região, país, estado, cidade, latitude,
   longitude) e, se for HTTP, `statusCode` e as fases `total/dns/tcp/tls/firstByte/download` (ms); se for ping,
   `stats.avg` como tempo e "no ar" se `loss == 0`. "No ar" para HTTP segue a mesma regra de códigos aceitos do monitor.
5. Grava num "geo-check" separado (não interfere no estado/incidente do monitor principal), e a tela mostra um mapa/tabela
   por cidade.

**Entradas/saídas.** Entrada: alvo, tipo, continentes. Saída: lista `{ local, no_ar, codigo, tempos }`.

**Como reescrever no Patrimônio (Node).** Útil para responder "o site do cliente está fora só aqui ou no mundo todo?"
e "o site está lento para quem acessa da Europa?". Módulo `sitesmon.js` (novo) com `fetch` nativo; continente padrão `SA`
mais um de fora; rodar **sob demanda** (botão "testar de fora" no chamado) e no máximo a cada 1 h em monitor ligado.
Para o Brasil, peça `locations: [{ country: "BR" }]` (a API aceita país, cidade, ASN, rede — ver a documentação pública
https://globalping.io/docs/api.globalping.io). **Armadilhas:** limite de uso sem token (por IP, por hora) — guarde um
token em variável de ambiente (`GLOBALPING_TOKEN`, enviado como `Authorization: Bearer`), trate `429`; o alvo vai para
sondas de terceiros (só endereços públicos, nunca IP interno ou URL com token na query); as sondas são voluntárias, a
quantidade devolvida pode ser menor que a pedida. **Testes:** servidor falso que responde `in-progress` duas vezes e
depois `finished`. **Esforço:** pequeno.

### 2. PageSpeed / Lighthouse

**Leitura:** `server/src/service/networkProviders/PageSpeedProvider.ts`, `server/src/domain/checks/check.service.ts`.

**O que faz / como faz.** Chama a API pública do Google
`GET https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed?url=<url codificada>&strategy=<mobile|desktop>&category=performance&category=accessibility&category=best-practices&category=seo[&key=<chave>]`
(sem chave funciona com limite menor). Da resposta usa `lighthouseResult.categories.<categoria>.score` (0–1, multiplicado
por 100) e os audits `cumulative-layout-shift`, `speed-index`, `first-contentful-paint`, `largest-contentful-paint`,
`total-blocking-time` (cada um com `score`, `displayValue`, `numericValue`). O monitor fica "no ar" se a chamada
respondeu; as notas são guardadas para gráfico de evolução.

**Como reescrever.** Relatório mensal do cliente (PDF) com "nota do site no celular" e evolução; rodar 1×/dia (a
medição leva 10–30 s). Chave em variável de ambiente (`PAGESPEED_API_KEY`), **nunca no Git**. **Armadilhas:** a API
devolve um JSON grande (vários MB) — leia só os campos acima e não guarde o JSON inteiro; notas variam ±5 entre
execuções (mostre média de 3 dias); respeite as cotas e os termos do Google APIs. **Esforço:** pequeno.

### 3. Ciclo monitor → estado → incidente → notificação (o coração)

**Leitura:** `server/src/worker/worker.pipeline.ts`, `server/src/service/statusService.ts`,
`server/src/domain/incidents/incident.service.ts`, `server/src/worker/reactors/reactor.dispatcher.ts`, `reactor.incident.ts`, `reactor.notification.ts`.

**Como funciona, em etapas:**
1. **Teste (job agendado):** se o monitor está numa janela de manutenção, marca o estado `maintenance`, **zera a janela
   de resultados** (para não abrir incidente com resultados velhos ao sair) e não testa. Ao sair da janela, volta para
   `initializing`.
2. **Executa o teste** pelo provedor do tipo e monta o "check" (sucesso, código, tempo, mensagem, métricas).
3. **Falha de transporte?** (não conseguiu nem falar com o alvo — diferente de receber 500): testa alvos de referência
   da própria saída de internet ("egress"). Se o servidor está sem internet, o check é marcado "egress degradado":
   é guardado, mas **não entra** na janela, nem nas estatísticas, nem no estado — e a janela é zerada uma vez no começo
   do período degradado. Assim não abre incidente falso nem dispara "voltou" quando a internet do servidor volta.
4. **Grava em lote** (buffer) e agenda a avaliação.
5. **Avaliação**, check a check, na ordem:
   - Janela deslizante: acrescenta o resultado (true/false) e mantém os últimos `statusWindowSize` (padrão **5**).
   - Se o estado era `initializing`/`maintenance`/desconhecido: vira `up` ou `down` pelo resultado atual; se virou `down`,
     conta como mudança (abre incidente já no primeiro teste).
   - Só quando a janela está cheia: **% de falhas na janela ≥ `statusWindowThreshold`** (padrão **60%**, ou seja 3 de 5)
     e estado ≠ down → `down`; % < limiar e estado = down → `up`. Heartbeat usa janela 1 e limiar 100%.
   - **Hardware:** para CPU, memória, disco (qualquer disco acima) e temperatura, um contador por métrica começa em **5**;
     a cada check acima do limiar desce 1 (mínimo 0); abaixo do limiar volta a 5. Algum contador chegou a 0 → estado
     `breached` ("limite estourado"); todas as métricas normais → volta a `up`. "Fora do ar" tem prioridade sobre
     "limite estourado".
   - **Docker:** contêiner parado (estado `dead`, ou `exited` com código ≠ 0 — saída 0 é tratada como tarefa única que
     terminou bem) ou `unhealthy` (se as opções estiverem ligadas) → `breached`; nenhum → `up`.
   - Grava tudo numa só operação atômica (janela, últimos checks, estado, contadores).
6. **Decisão** (transição): `status_down` (virou down), `threshold_breach` (virou breached), `threshold_resolved`
   (breached → up), `status_up` (down → up), ou nenhuma.
7. **Reações** em sequência (cada uma isolada: se uma falha, as outras rodam): **incidente** (bloqueante) e
   **notificação**. Incidente: em `status_down`/`threshold_breach`, se já existe incidente aberto do monitor, reaproveita;
   senão cria `{ monitor, equipe, início, aberto, código HTTP (9999 para limite estourado), mensagem descrevendo o que
   estourou }`. Em `status_up`/`threshold_resolved`, fecha o aberto com `fim` e `tipo de resolução = automática`.
   **Resolução manual:** o usuário fecha com comentário; grava quem e o e-mail, `tipo = manual`.
8. Concorrência: a avaliação pega os checks pendentes com "arrendamento" (lease); se outro worker tomou, para — para nada
   ser aplicado duas vezes.

**Como reescrever no Patrimônio.** Já temos eventos/alertas do PMon; o que falta é o **incidente como objeto** (início,
fim, duração, quem resolveu, comentário), útil para RAT e relatório de SLA do cliente. Proposta: tabela `incidentes
(id, empresa, cliente_id, origem 'pmon'|'site'|'pulso'|'docker', alvo_id, aberto_em, fechado_em, resolucao
'automatica'|'manual', resolvido_por, comentario, codigo, mensagem)` com **um único incidente aberto por alvo** (índice
único parcial `WHERE fechado_em IS NULL`). Regra de janela: N últimos resultados com limiar em %, por alvo (configurável;
padrão 5 e 60%). Contador regressivo para limites (CPU/disco) evita alerta por pico. Botão "virar chamado" no incidente
abre a RAT já com o horário. **Armadilhas:** zerar a janela ao entrar/sair de manutenção e quando a "mãe" do cliente
estava sem internet (a mãe já sabe disso pelo ping do gateway/internet — use esse sinal como o "egress"); isolar por
empresa (`.where('t')`/`req.company`); notificações fora do processo da avaliação. **Testes:** sequência
`[ok, falha, falha, falha, ok, ok, ok]` com janela 5 e 60% → o incidente abre no **5º** resultado (janela cheia com
3 falhas = 60%) e fecha no 7º (janela `[falha, falha, ok, ok, ok]` = 40%); manutenção no meio; mãe sem internet no meio. **Esforço:** médio.

### 4. Heartbeat (batimento de rotinas)

**Leitura:** `server/src/domain/heartbeat/heartbeat.service.ts`, `server/src/utils/heartbeatSlug.ts`, README seção
"Heartbeat monitors".

**Como funciona.** Uma **chave por equipe** (mostrada uma vez; girar invalida a antiga) + um **slug** por rotina
(minúsculas, números e hífen simples). A rotina chama `/<chave>/<slug>` (= no ar), `/<chave>/<slug>/fail` (= falhou) ou
`/<chave>/<slug>/<código de saída>` (0 = no ar, outro = falhou), com `duration` (ms) e `msg` opcionais. Se a rotina não
chamar dentro do intervalo do monitor (o job de teste do heartbeat é "empurrado para frente" a cada batimento recebido;
quando o prazo vence sem batimento, o teste registra falha), o monitor cai e abre incidente. `create=true` cria o
monitor no primeiro batimento (limitado a 20 por hora por chave); sem ele, slug desconhecido = 404 (erro de digitação
não cria monitor). **Como reescrever:** igual à proposta do `07-gatus.md` (seção 6), acrescentando o formato com
**código de saída na URL** (prático em `.bat`/PowerShell: `curl .../%ERRORLEVEL%`) e a chave por empresa mostrada uma
vez (guardar só o hash). **Esforço:** pequeno.

### 5. Docker e discos

**Leitura:** `server/src/service/networkProviders/DockerProvider.ts`, `server/src/domain/docker/docker-alert.ts`,
`server/src/domain/checks/check.schema.ts` (`checkDiskInfoSchema`), `server/src/service/statusService.ts`.

**Docker — como funciona.** Conecta na **Docker Engine API** (socket `unix:///var/run/docker.sock` montado só leitura
com o grupo `docker` do host; ou `tcp://host:2376` **sempre com mTLS** — CA, certificado e chave do cliente, chave
guardada criptografada; 2375 sem TLS é recusado; ou o endpoint do agente). Disponibilidade = resposta do `GET /_ping`.
Depois `GET /containers/json?all=true` e, para cada contêiner (com concorrência limitada), `GET /containers/<id>/json`
(estado, `State.Health.Status`, `RestartCount`, `Mounts`, portas) e `GET /containers/<id>/stats?stream=false`:
- **CPU %** = (`cpu_stats.cpu_usage.total_usage` − `precpu_stats.cpu_usage.total_usage`) ÷
  (`cpu_stats.system_cpu_usage` − `precpu_stats.system_cpu_usage`) × `online_cpus` (0 se o divisor não for positivo).
- **Memória usada** = `memory_stats.usage` − cache de páginas (`memory_stats.stats.inactive_file`, ou `cache` em cgroup v1),
  mínimo 0; % = usada ÷ `memory_stats.limit`.
- Nome = primeiro de `Names` sem a barra inicial (ou os 12 primeiros caracteres do id).
- Logs opcionais: `GET /containers/<id>/logs?stdout=1&stderr=1&timestamps=1&tail=200` (o fluxo vem multiplexado com
  cabeçalho de 8 bytes por bloco: tipo do fluxo, 3 zeros, tamanho de 4 bytes big-endian), guardados por 7 dias.
- Alerta: parado (dead ou exited com código ≠ 0) / unhealthy, mensagem "nome: stopped (exit code N)".

**Discos (via agente) — formato.** Por disco: `device`, `mountpoint`, `total_bytes`, `free_bytes`, `used_bytes`,
`usage_percent` (0–1), inodes (total/livres/usados/%), `read_bytes`, `write_bytes`, `read_time`, `write_time`. Limiar
por monitor (`diskAlertThreshold` em %), comparado com **qualquer** disco, com o contador regressivo de 5 descrito na seção 3.

**Como reescrever.** (a) **Docker no Zima e nos servidores Linux de clientes:** o agente PMon (Go) já roda lá; acrescente a
coleta pela Engine API via socket (biblioteca padrão `net/http` com `DialContext` no socket unix — sem SDK) e mande no
lote: lista de contêineres com estado, saúde, reinícios, CPU %, memória. Regra: "contêiner X parado/unhealthy" e
"reiniciou N vezes na última hora" (o Checkmate não tem este; é a melhor detecção de loop de reinício). (b) **Discos:** o
PMon já coleta disco; adote o **contador regressivo** (5 leituras seguidas acima) e alerte também **inodes** (disco
"cheio" com espaço livre) — confira se já coletamos inodes no Linux. **Armadilhas:** nunca expor o socket do Docker por
TCP sem mTLS; o socket dá poder de root no host — no agente, só chamadas GET; logs de contêiner podem ter segredos
(não mandar ao Patrimônio por padrão). **Esforço:** médio (Docker), pequeno (discos).

### 6. Página de status pública

**Leitura:** `server/src/domain/status-pages/status-page.model.ts`, `server/src/utils/statusPageDomain.ts`,
`server/src/api/middleware/statusPageDocumentCsp.ts`, `statusPageCorsOrigin.ts`, `verifyStatusPageAccess.ts`.

**O que tem.** Tipo (`uptime` e/ou `infrastructure`), nome da empresa, endereço (slug único), **domínio próprio**
(normalizado: minúsculas, sem esquema/porta/caminho; a página é resolvida pelo cabeçalho `Host` ou por parâmetro), fuso,
cor, logo (imagem guardada no banco), monitores e submonitores exibidos, publicada sim/não, mostrar gráficos, mostrar %
de uptime, mostrar link de login do administrador, mostrar infraestrutura, CSS próprio, tema e modo claro/escuro.
Proteções: CSP específica da página pública, CORS restrito ao domínio da página, rota pública separada da API interna,
páginas não publicadas só para usuário logado.

**Como reescrever.** Página `/<empresa>/status/<cliente>` (ou subdomínio) **só leitura**, gerada pelo servidor, mostrando
apenas os alvos marcados como públicos, com barras de 90 dias e incidentes recentes (sem nomes internos, IPs, nem
mensagens técnicas). Usa as tabelas de incidentes da seção 3. **Armadilhas:** a página é pública — nada de custo, IP
interno, nome de técnico ou dado pessoal (LGPD); cache de 60 s para aguentar acesso em massa durante uma queda; CSS
próprio do cliente é risco de injeção (não ofereça, ou só cores). **Esforço:** médio.

## Avisos

- **AGPL-3.0:** não copiar código, nem "traduzir linha a linha" para JS/Go; não incluir pacotes do Checkmate. Uso como
  ferramenta à parte (rodar o Checkmate num contêiner separado, sem misturar código) é permitido, mas aí as modificações
  que fizermos nele precisam ser publicadas aos usuários dele.
- **Globalping** (serviço do jsDelivr): gratuito com limites por hora; com token o limite é maior; termos em
  https://globalping.io — não mandar alvos internos nem URLs com segredos.
- **Google PageSpeed Insights API:** sujeita aos termos dos Google APIs e a cotas diárias; chave em variável de ambiente.
- **Docker:** acesso ao socket = root no host; mTLS obrigatório em acesso remoto.
- **Checkmate Connect** é serviço pago de terceiros; não reproduzir.
- Marca/logo "Checkmate"/BlueWave não podem ser usados.
