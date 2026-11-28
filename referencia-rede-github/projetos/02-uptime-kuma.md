# 02 · Uptime Kuma (louislam/uptime-kuma)

| Campo | Valor |
|---|---|
| Link | https://github.com/louislam/uptime-kuma |
| Estrelas | ~95.000 (levantamento de 28/11/2026) |
| Commit analisado | `ddbf68609cb7` (28/11/2026), versão `3.0.0-beta.3` do `package.json` |
| Linguagem | JavaScript/TypeScript (Node.js + Express + Socket.IO; front-end Vue 3) |
| Licença | `MIT` (Copyright (c) 2021 Louis Lam). O módulo embutido `server/modules/ping` é MIT de Daniel Zelisko (2016). |
| O que a licença permite | Copiar, modificar e usar comercialmente qualquer parte, desde que o aviso de copyright e o texto MIT acompanhem o código. |
| Maturidade | Muito madura (desde 2021, comunidade grande). A linha 2.x é a estável; o `main` analisado é a 3.0 beta. |

## O que o projeto faz

Uptime Kuma é um monitor de disponibilidade "auto-hospedado": você cadastra alvos (site, porta TCP, ping, DNS, banco de
dados, SNMP, NTP, contêiner Docker…) e ele testa cada um num intervalo (a partir de 20 s), guarda cada resultado
("heartbeat"), calcula a disponibilidade (uptime) de 24 h / 30 dias / 1 ano, mostra gráfico de tempo de resposta e avisa
por mais de 90 canais (Telegram, e-mail, ntfy, webhook…) quando algo cai ou volta. Também avisa antes do **certificado
TLS** e do **domínio** vencerem, tem **janelas de manutenção** (agendadas por cron/dia da semana/dia do mês) que
silenciam alertas, e **páginas de status públicas** com incidentes e selos (badges). É uma referência ótima para o
que falta no Patrimônio: monitor HTTP/TLS/palavra-chave de sites dos clientes, gráficos de latência de alvos arbitrários
e página de status.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| HTTP(s) | GET/POST com cabeçalhos, corpo JSON/form/XML, códigos aceitos (faixas "200-299"), redirecionamentos, proxy, mTLS, Basic/Bearer/OAuth2 client-credentials, NTLM | `server/model/monitor.js` (`start()`), `server/util.ts` (`checkStatusCode`) | **sim** |
| HTTP(s) palavra-chave | Procura (ou exige ausência) de um texto no corpo | `monitor.js` (`type === "keyword"`) | **sim** |
| HTTP(s) JSON query | Avalia expressão JSONata no JSON e compara (`==`, `!=`, `<`, `contains`…) | `monitor.js` + `server/jsonata-sandbox.js` | **sim** (com cuidado, ver avisos) |
| Informação e validade do certificado TLS | Lê a cadeia, dias restantes, se o nome confere | `server/util.ts` (`checkCertificate`, `parseCertificateInfo`, `checkCertificateHostname`), `server/monitor-tls.ts` | **sim** |
| Aviso de certificado vencendo | Avisa em 7/14/21 dias, uma vez por limite, por certificado | `server/util.ts` (`checkCertExpiryNotifications`), `monitor.js` (`sendCertNotificationByTargetDays`, `updateTlsInfo`) | **sim** |
| Aviso de domínio vencendo (RDAP) | Descobre o servidor RDAP pela lista da IANA e lê a data de expiração | `server/model/domain_expiry.js`, `extra/rdap-dns.json` | **sim** |
| Porta TCP | Conecta e mede o tempo | `server/monitor-types/tcp.js` | **sim** |
| Ping (ICMP) | Usa o `ping` do sistema (módulo `server/modules/ping`) | `server/monitor-types/ping.js` | **sim** (a mãe já pinga; útil como referência de parâmetros) |
| DNS | Resolve A/AAAA/CNAME/MX/NS/TXT/SOA/SRV/CAA/PTR num servidor escolhido e compara | `server/monitor-types/dns.js` | **sim** |
| NTP | Consulta UDP 123, calcula offset/atraso (RFC 5905), estrato, dispersão | `server/monitor-types/ntp.js` | **sim** |
| SNMP | GET de um OID (v1/v2c/v3 sem autenticação) e compara o valor | `server/monitor-types/snmp.js` | **sim** (a mãe já faz SNMP; útil como "alerta por OID") |
| Push (heartbeat passivo) | O alvo chama `/api/push/<token>`; se não chamar no intervalo, cai | `monitor.js` (`type === "push"`), `server/routers/api-router.js` `/api/push/:pushToken` | **sim** (backup, tarefas agendadas do cliente) |
| Docker | Estado/saúde de contêiner via socket/TCP | `monitor.js` (`type === "docker"`), `server/model/docker_host.js` | não (só o nosso Zima) |
| WebSocket upgrade | Testa o 101 Switching Protocols | `server/monitor-types/websocket-upgrade.js` | talvez |
| SMTP | Conversa SMTP/STARTTLS | `server/monitor-types/smtp.js` | talvez (e-mail do cliente) |
| SIP OPTIONS | Testa PABX/VoIP | `server/monitor-types/sip-options.js` | talvez (clientes com VoIP) |
| Bancos (MySQL, PostgreSQL, SQL Server, Oracle, MongoDB, Redis) | Conecta e roda consulta | `server/monitor-types/{mysql,postgres,mssql,oracledb,mongodb,redis}.js` | não |
| MQTT, RabbitMQ, Kafka producer, gRPC keyword | Mensageria | `server/monitor-types/{mqtt,rabbitmq,grpc}.js`, `monitor.js` | não |
| RADIUS | Autenticação RADIUS | `server/radius-client.js`, `monitor.js` | não |
| Servidores de jogo (GameDig, Steam) | Consulta servidores de jogo | `server/monitor-types/{gamedig,steam}.js` | não |
| Navegador real (Chromium) | Abre a página com Playwright e tira print | `server/monitor-types/real-browser-monitor-type.js` | não (pesado) |
| Tailscale ping, Globalping, PM2, serviço do sistema, SFTP | Diversos | `server/monitor-types/*.js` | não |
| Grupo de monitores | Monitor "pai" que agrega filhos; manutenção do pai vale para os filhos | `server/monitor-types/group.js`, `monitor.js` (`getParent`, `isUnderMaintenance`) | **sim** (ideia: grupo = cliente/site) |
| Manual | Status definido à mão | `server/monitor-types/manual.js` | não |
| Tentativas antes de cair (retries), intervalo de nova tentativa, reenvio de alerta, "invertido" (upside down) | Máquina de estados UP/DOWN/PENDING/MAINTENANCE | `monitor.js` (`start()`, `isImportantBeat`, `isImportantForNotification`), `src/util.ts` (`flipStatus`) | **sim** |
| Condições (DNS) | Regras "registro contém X" | `server/monitor-conditions/*` | talvez |
| Cálculo de uptime (minuto/hora/dia) | Agregados em memória + tabelas `stat_minutely/hourly/daily`, retenção 24 h / 30 d / 365 d | `server/uptime-calculator.js`, `server/utils/limit-queue.js`, `server/utils/array-with-key.js`, `db/knex_migrations/2023-08-16-0000-create-uptime.js` | **sim** |
| Janelas de manutenção | Manual, única, recorrente por intervalo/dia da semana/dia do mês, cron; fuso horário | `server/model/maintenance.js` (usa `croner`) | **sim** |
| Página de status pública | Grupos de monitores, barras dos últimos 100 beats, uptime 24 h, incidentes fixados, manutenções, RSS, domínio próprio, CSS próprio | `server/model/status_page.js`, `server/routers/status-page-router.js`, `src/pages/StatusPage.vue` | **sim** |
| Incidentes | Aviso fixo na página de status | `server/model/incident.js` | **sim** |
| Selos (badges) SVG | Status, uptime, ping, validade do certificado | `server/routers/api-router.js` `/api/badge/:id/*` (usa `badge-maker`) | talvez |
| Notificações (114 provedores) | Telegram, ntfy, e-mail, webhook, Teams, WhatsApp (Evolution)… | `server/notification-providers/*.js` | não (já temos ntfy/push) |
| Métricas Prometheus | `/metrics` | `server/prometheus.js` | não |
| Proxy HTTP/SOCKS por monitor | | `server/proxy.js` | não |
| Tags, 2FA, chaves de API, multilíngue, temas | | diversos | não |
| Limpeza de dados antigos / VACUUM | Retenção de heartbeats | `server/jobs/clear-old-data.js`, `server/jobs/incremental-vacuum.js` | talvez (ideia) |

## Funções úteis em detalhe

### 1. Máquina de estados do teste: retries, intervalo de nova tentativa, reenvio e "invertido"

**O que faz e como faz.** Cada monitor roda um laço próprio (`setTimeout` encadeado — não `setInterval` — descontando o
tempo gasto no teste). Estados: `DOWN=0`, `UP=1`, `PENDING=2`, `MAINTENANCE=3`. Regras:
- Começa cada beat como `DOWN`; o teste que dá certo muda para `UP`; erro = exceção (`throw`), com a mensagem gravada.
- **Retries:** em erro, se `maxretries > 0` e ainda não esgotou, o estado vira `PENDING` (não avisa) e o próximo teste usa
  `retryInterval` em vez de `interval`. Esgotou → `DOWN`. Sucesso zera o contador. O contador fica gravado no beat
  (`bean.retries`) para sobreviver a reinício.
- **Beat "importante"** (vira marco no histórico) e **"importante para aviso"** são tabelas de transição separadas:
  UP→DOWN, PENDING→DOWN, DOWN→UP, MANUTENÇÃO→DOWN e o primeiro beat avisam; UP→PENDING não; entrar/sair de manutenção
  é marco mas não avisa (exceto manutenção→DOWN).
- **Reenvio:** enquanto continua DOWN, conta `downCount`; ao chegar em `resendInterval` (em número de beats) reenvia
  o aviso e zera.
- **Invertido (upsideDown):** troca UP↔DOWN no final ("quero que este serviço esteja FORA", ex.: porta que não deveria
  estar aberta).
- **Timeout:** se não configurado, `timeout = interval × 0,8`.
- **Push:** em vez de testar, verifica se chegou um "ping" do alvo dentro do intervalo + 1 s de folga.

**Entradas e saídas.** Entrada: configuração do monitor. Saída: um registro de heartbeat `{status, msg, ping, time,
important, retries, downCount}` por teste, avisos e atualização do uptime.

**Dependências.** `dayjs` (MIT), `redbean-node` (ORM do próprio autor, MIT), `axios` (MIT), `http-cookie-agent`/`tough-cookie`.

Laço do teste (HTTP/palavra-chave/JSON query e push):

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/monitor.js#L474-L547 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
    /**
     * Start monitor
     * @param {Server} io Socket server instance
     * @returns {Promise<void>}
     */
    async start(io) {
        let previousBeat = null;
        let retries = 0;
        this.nextHeartbeatTime = null;

        // save the time of the next Heartbeat everytime it is scheduled
        const scheduleHeartbeat = (callback, delayMs) => {
            this.nextHeartbeatTime = R.isoDateTimeMillis(dayjs.utc().add(delayMs, "millisecond"));
            this.heartbeatInterval = setTimeout(callback, delayMs);
        };

        this.rootCertificates = rootCertificates;

        try {
            this.prometheus = new Prometheus(this, await this.getTags());
        } catch (e) {
            log.error("prometheus", "Please submit an issue to our GitHub repo. Prometheus update error: ", e.message);
        }

        const beat = async () => {
            let beatInterval = this.interval;

            if (!beatInterval) {
                beatInterval = 1;
            }

            if (demoMode) {
                if (beatInterval < 20) {
                    console.log("beat interval too low, reset to 20s");
                    beatInterval = 20;
                }
            }

            // Expose here for prometheus update
            // undefined if not https
            let tlsInfo = undefined;

            if (!previousBeat || this.type === "push") {
                previousBeat = await R.findOne("heartbeat", " monitor_id = ? ORDER BY id DESC", [this.id]);
                if (previousBeat) {
                    retries = previousBeat.retries;
                }
            }

            const isFirstBeat = !previousBeat;

            let bean = R.dispense("heartbeat");
            bean.monitor_id = this.id;
            bean.time = R.isoDateTimeMillis(dayjs.utc());
            bean.status = DOWN;
            bean.downCount = previousBeat?.downCount || 0;

            if (this.isUpsideDown()) {
                bean.status = flipStatus(bean.status);
            }

            // Runtime patch timeout if it is 0
            // See https://github.com/louislam/uptime-kuma/pull/3961#issuecomment-1804149144
            if (!this.timeout || this.timeout <= 0) {
                this.timeout = this.interval * 0.8;
            }

            try {
                if (await Monitor.isUnderMaintenance(this.id)) {
                    bean.msg = "Monitor under maintenance";
                    bean.status = MAINTENANCE;
                } else if (this.type === "http" || this.type === "keyword" || this.type === "json-query") {
                    // Do not do any queries/high loading things before the "bean.ping"
                    let startTime = dayjs().valueOf();
```

(Trecho omitido por tamanho, linhas 548-713: montagem da requisição — Basic/Bearer/OAuth2, família IPv4/IPv6, agente HTTPS com `maxCachedSessions: 0` e `rejectUnauthorized: !ignoreTls`, corpo JSON/form/XML, cabeçalhos do usuário, `maxRedirects`, `validateStatus` com `checkStatusCode`, *cache buster*, proxy, mTLS e a captura do socket TLS pelo evento `keylog`: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/monitor.js#L548-L713 .)

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/monitor.js#L714-L835 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
                    // Make Request
                    let res = await this.makeAxiosRequest(options);

                    bean.msg = `${res.status} - ${res.statusText}`;
                    bean.ping = dayjs().valueOf() - startTime;

                    // in the frontend, the save response is only shown if the saveErrorResponse is set
                    if (this.getSaveResponse() && this.getSaveErrorResponse()) {
                        await this.saveResponseData(bean, res.data);
                    }

                    // fallback for if kelog event is not emitted, but we may still have tlsInfo,
                    // e.g. if the connection is made through a proxy
                    if (this.getUrl()?.protocol === "https:" && tlsInfo.valid === undefined) {
                        const tlsSocket = res.request.res.socket;

                        if (tlsSocket) {
                            tlsInfo = readTlsInfo(tlsSocket, this.getUrl()?.hostname);
                            await this.handleTlsInfo(tlsInfo);
                        }
                    }

                    // eslint-disable-next-line eqeqeq
                    if (process.env.UPTIME_KUMA_LOG_RESPONSE_BODY_MONITOR_ID == this.id) {
                        log.info("monitor", res.data);
                    }

                    if (this.type === "http") {
                        bean.status = UP;
                    } else if (this.type === "keyword") {
                        let data = res.data;

                        // Convert to string for object/array
                        if (typeof data !== "string") {
                            data = JSON.stringify(data);
                        }

                        let keywordFound = data.includes(this.keyword);
                        if (keywordFound === !this.isInvertKeyword()) {
                            bean.msg += ", keyword " + (keywordFound ? "is" : "not") + " found";
                            bean.status = UP;
                        } else {
                            data = data.replace(/<[^>]*>?|[\n\r]|\s+/gm, " ").trim();
                            if (data.length > 50) {
                                data = data.substring(0, 47) + "...";
                            }
                            throw new Error(
                                bean.msg +
                                    ", but keyword is " +
                                    (keywordFound ? "present" : "not") +
                                    " in [" +
                                    data +
                                    "]"
                            );
                        }
                    } else if (this.type === "json-query") {
                        let data = res.data;

                        const { status, response } = await evaluateJsonQuery(
                            data,
                            this.jsonPath,
                            this.jsonPathOperator,
                            this.expectedValue
                        );

                        if (status) {
                            bean.status = UP;
                            bean.msg = `JSON query passes (comparing ${response} ${this.jsonPathOperator} ${this.expectedValue})`;
                        } else {
                            throw new Error(
                                `JSON query does not pass (comparing ${response} ${this.jsonPathOperator} ${this.expectedValue})`
                            );
                        }
                    }
                } else if (this.type === "push") {
                    // Type: Push
                    log.debug(
                        "monitor",
                        `[${this.name}] Checking monitor at ${dayjs().format("YYYY-MM-DD HH:mm:ss.SSS")}`
                    );
                    const bufferTime = 1000; // 1s buffer to accommodate clock differences

                    if (previousBeat) {
                        const msSinceLastBeat = dayjs.utc().valueOf() - dayjs.utc(previousBeat.time).valueOf();

                        log.debug("monitor", `[${this.name}] msSinceLastBeat = ${msSinceLastBeat}`);

                        // If the previous beat was down or pending we use the regular
                        // beatInterval/retryInterval in the setTimeout further below
                        if (
                            previousBeat.status !== (this.isUpsideDown() ? DOWN : UP) ||
                            msSinceLastBeat > beatInterval * 1000 + bufferTime
                        ) {
                            bean.duration = Math.round(msSinceLastBeat / 1000);
                            throw new Error("No heartbeat in the time window");
                        } else {
                            let timeout = beatInterval * 1000;
                            // No need to insert successful heartbeat for push type, so end here
                            retries = 0;
                            log.debug("monitor", `[${this.name}] timeout = ${timeout}`);
                            // return here, to keep interval fixed independent of last beat

                            if (!this.isStop) {
                                log.debug("monitor", `[${this.name}] SetTimeout for next check.`);

                                let intervalRemainingMs = Math.max(
                                    1,
                                    beatInterval * 1000 - dayjs().diff(dayjs.utc(bean.time))
                                );

                                log.debug("monitor", `[${this.name}] Next heartbeat in: ${intervalRemainingMs}ms`);

                                scheduleHeartbeat(safeBeat, intervalRemainingMs);
                            } else {
                                log.info("monitor", `[${this.name}] isStop = true, no next check.`);
                            }
                            return;
                        }
                    } else {
                        bean.duration = beatInterval;
                        throw new Error("No heartbeat in the time window");
                    }
```

(Trecho omitido: tipos `docker` e `radius`, linhas 836-926 — ver o link.) Continuação: despacho para os tipos em `monitor-types/`, Kafka, invertido, retries, avisos, domínio, uptime e reagendamento:

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/monitor.js#L927-L1184 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
                } else if (this.type in UptimeKumaServer.monitorTypeList) {
                    let startTime = dayjs().valueOf();
                    const monitorType = UptimeKumaServer.monitorTypeList[this.type];
                    await monitorType.check(this, bean, UptimeKumaServer.getInstance());

                    if (!monitorType.allowCustomStatus && bean.status !== UP) {
                        throw new Error(
                            "The monitor implementation is incorrect, non-UP error must throw error inside check()"
                        );
                    }

                    if (bean.ping === undefined || bean.ping === null) {
                        bean.ping = dayjs().valueOf() - startTime;
                    }
                } else if (this.type === "kafka-producer") {
                    let startTime = dayjs().valueOf();

                    bean.msg = await kafkaProducerAsync(
                        JSON.parse(this.kafkaProducerBrokers),
                        this.kafkaProducerTopic,
                        this.kafkaProducerMessage,
                        {
                            allowAutoTopicCreation: this.kafkaProducerAllowAutoTopicCreation,
                            ssl: this.kafkaProducerSsl,
                            clientId: `Uptime-Kuma/${version}`,
                            interval: this.interval,
                            connectionTimeout: this.timeout,
                        },
                        JSON.parse(this.kafkaProducerSaslOptions)
                    );
                    bean.status = UP;
                    bean.ping = dayjs().valueOf() - startTime;
                } else {
                    throw new Error("Unknown Monitor Type");
                }

                if (this.isUpsideDown()) {
                    bean.status = flipStatus(bean.status);

                    if (bean.status === DOWN) {
                        throw new Error("Flip UP to DOWN");
                    }
                }

                retries = 0;
            } catch (error) {
                if (error?.name === "CanceledError") {
                    bean.msg = `timeout by AbortSignal (${this.timeout}s)`;
                } else {
                    bean.msg = error.message;
                }

                if (this.getSaveErrorResponse() && error?.response?.data !== undefined) {
                    await this.saveResponseData(bean, error.response.data);
                }

                // If UP come in here, it must be upside down mode
                // Just reset the retries
                if (this.isUpsideDown() && bean.status === UP) {
                    retries = 0;
                } else if (this.type === "json-query" && this.retry_only_on_status_code_failure) {
                    // For json-query monitors with retry_only_on_status_code_failure enabled,
                    // only retry if the error is NOT from JSON query evaluation
                    // JSON query errors have the message "JSON query does not pass..."
                    const isJsonQueryError =
                        typeof error.message === "string" && error.message.includes("JSON query does not pass");

                    if (isJsonQueryError) {
                        // Don't retry on JSON query failures, mark as DOWN immediately
                        retries = 0;
                    } else if (this.maxretries > 0 && retries < this.maxretries) {
                        retries++;
                        bean.status = PENDING;
                    } else {
                        // Continue counting retries during DOWN
                        retries++;
                    }
                } else {
                    // General retry logic for all other monitor types
                    if (this.maxretries > 0 && retries < this.maxretries) {
                        retries++;
                        bean.status = PENDING;
                    } else {
                        // Continue counting retries during DOWN
                        retries++;
                    }
                }
            }

            bean.retries = retries;

            log.debug("monitor", `[${this.name}] Check isImportant`);
            let isImportant = Monitor.isImportantBeat(isFirstBeat, previousBeat?.status, bean.status);

            // Mark as important if status changed, ignore pending pings,
            // Don't notify if disrupted changes to up
            if (isImportant) {
                bean.important = true;

                if (Monitor.isImportantForNotification(isFirstBeat, previousBeat?.status, bean.status)) {
                    log.debug("monitor", `[${this.name}] sendNotification`);
                    await Monitor.sendNotification(isFirstBeat, this, bean);
                } else {
                    log.debug(
                        "monitor",
                        `[${this.name}] will not sendNotification because it is (or was) under maintenance`
                    );
                }

                // Reset down count
                bean.downCount = 0;

                // Clear Status Page Cache
                log.debug("monitor", `[${this.name}] apicache clear`);
                apicache.clear();

                await UptimeKumaServer.getInstance().sendMaintenanceListToDashboard();
            } else {
                bean.important = false;

                if (bean.status === DOWN && this.resendInterval > 0) {
                    ++bean.downCount;
                    if (bean.downCount >= this.resendInterval) {
                        // Send notification again, because we are still DOWN
                        log.debug(
                            "monitor",
                            `[${this.name}] sendNotification again: Down Count: ${bean.downCount} | Resend Interval: ${this.resendInterval}`
                        );
                        await Monitor.sendNotification(isFirstBeat, this, bean);

                        // Reset down count
                        bean.downCount = 0;
                    }
                }
            }

            if (bean.status !== MAINTENANCE && Boolean(this.domainExpiryNotification)) {
                try {
                    const supportInfo = await DomainExpiry.checkSupport(this);
                    const domainExpiryDate = await DomainExpiry.checkExpiry(supportInfo.domain);
                    if (domainExpiryDate) {
                        DomainExpiry.sendNotifications(
                            supportInfo.domain,
                            (await Monitor.getNotificationList(this)) || []
                        );
                    } else {
                        log.debug("monitor", `Failed getting expiration date for domain ${supportInfo.domain}`);
                    }
                } catch (error) {
                    if (
                        error.message === "domain_expiry_unsupported_unsupported_tld_no_rdap_endpoint" &&
                        Boolean(this.domainExpiryNotification)
                    ) {
                        log.warn(
                            "domain_expiry",
                            `Domain expiry unsupported for '.${error.meta.publicSuffix}' because it lacks an RDAP endpoint in the IANA database. This isn’t an Uptime Kuma bug, a limitation of your registry. If an RDAP server exists, ask your registrar politely to submit it to IANA so expiry checks can work.`
                        );
                    }
                }
            }

            if (bean.status === UP) {
                log.debug(
                    "monitor",
                    `Monitor #${this.id} '${this.name}': Successful Response: ${bean.ping} ms | Interval: ${beatInterval} seconds | Type: ${this.type}`
                );
            } else if (bean.status === PENDING) {
                if (this.retryInterval > 0) {
                    beatInterval = this.retryInterval;
                }
                log.warn(
                    "monitor",
                    `Monitor #${this.id} '${this.name}': Pending: ${bean.msg} | Max retries: ${this.maxretries} | Retry: ${retries} | Retry Interval: ${beatInterval} seconds | Type: ${this.type}`
                );
            } else if (bean.status === MAINTENANCE) {
                log.warn("monitor", `Monitor #${this.id} '${this.name}': Under Maintenance | Type: ${this.type}`);
            } else {
                log.warn(
                    "monitor",
                    `Monitor #${this.id} '${this.name}': Failing: ${bean.msg} | Interval: ${beatInterval} seconds | Type: ${this.type} | Down Count: ${bean.downCount} | Resend Interval: ${this.resendInterval}`
                );
            }

            // Calculate uptime
            let uptimeCalculator = await UptimeCalculator.getUptimeCalculator(this.id);
            let endTimeDayjs = await uptimeCalculator.update(bean.status, parseFloat(bean.ping));
            bean.end_time = R.isoDateTimeMillis(endTimeDayjs);

            // Keep the dashboard numbers live instead of waiting for the stats cache
            let liveStats;
            try {
                liveStats = await MonitorStats.recordBeat(this.id, bean.status, parseFloat(bean.ping));
            } catch (e) {
                log.warn("monitor", `Failed to update dashboard stats: ${e.message}`);
            }

            // Send to frontend
            log.debug("monitor", `[${this.name}] Send to socket`);
            const beatJSON = bean.toJSON();
            if (liveStats) {
                beatJSON.stats = liveStats;
            }
            emitHeartbeat(io, beatJSON);
            Monitor.sendStats(io, this.id);

            // Store to database
            log.debug("monitor", `[${this.name}] Store`);
            await R.store(bean);

            log.debug("monitor", `[${this.name}] prometheus.update`);
            if (this.prometheus) {
                // Serve the gauges from the grouped stats cache, never from full history
                updatePrometheusStats(this.prometheus, this.id, bean, tlsInfo);
            }

            previousBeat = bean;

            if (!this.isStop) {
                log.debug("monitor", `[${this.name}] SetTimeout for next check.`);

                let intervalRemainingMs = Math.max(1, beatInterval * 1000 - dayjs().diff(dayjs.utc(bean.time)));

                log.debug("monitor", `[${this.name}] Next heartbeat in: ${intervalRemainingMs}ms`);

                scheduleHeartbeat(safeBeat, intervalRemainingMs);
            } else {
                log.info("monitor", `[${this.name}] isStop = true, no next check.`);
            }
        };

        /**
         * Get a heartbeat and handle errors7
         * @returns {void}
         */
        const safeBeat = async () => {
            try {
                await beat();
            } catch (e) {
                console.trace(e);
                UptimeKumaServer.errorLog(e, false);
                log.error("monitor", "Please report to https://github.com/louislam/uptime-kuma/issues");

                if (!this.isStop) {
                    log.info("monitor", "Try to restart the monitor");
                    scheduleHeartbeat(safeBeat, this.interval * 1000);
                }
            }
        };

        // Delay Push Type
        if (this.type === "push") {
            scheduleHeartbeat(() => {
                safeBeat();
            }, this.interval * 1000);
        } else {
            safeBeat();
        }
    }
```

Tabelas de transição:

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/monitor.js#L1461-L1527 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)

    /**
     * Has status of monitor changed since last beat?
     * @param {boolean} isFirstBeat Is this the first beat of this monitor?
     * @param {const} previousBeatStatus Status of the previous beat
     * @param {const} currentBeatStatus Status of the current beat
     * @returns {boolean} True if is an important beat else false
     */
    static isImportantBeat(isFirstBeat, previousBeatStatus, currentBeatStatus) {
        // * ? -> ANY STATUS = important [isFirstBeat]
        // UP -> PENDING = not important
        // * UP -> DOWN = important
        // UP -> UP = not important
        // PENDING -> PENDING = not important
        // * PENDING -> DOWN = important
        // PENDING -> UP = not important
        // DOWN -> PENDING = this case not exists
        // DOWN -> DOWN = not important
        // * DOWN -> UP = important
        // MAINTENANCE -> MAINTENANCE = not important
        // * MAINTENANCE -> UP = important
        // * MAINTENANCE -> DOWN = important
        // * DOWN -> MAINTENANCE = important
        // * UP -> MAINTENANCE = important
        return (
            isFirstBeat ||
            (previousBeatStatus === DOWN && currentBeatStatus === MAINTENANCE) ||
            (previousBeatStatus === UP && currentBeatStatus === MAINTENANCE) ||
            (previousBeatStatus === MAINTENANCE && currentBeatStatus === DOWN) ||
            (previousBeatStatus === MAINTENANCE && currentBeatStatus === UP) ||
            (previousBeatStatus === UP && currentBeatStatus === DOWN) ||
            (previousBeatStatus === DOWN && currentBeatStatus === UP) ||
            (previousBeatStatus === PENDING && currentBeatStatus === DOWN)
        );
    }

    /**
     * Is this beat important for notifications?
     * @param {boolean} isFirstBeat Is this the first beat of this monitor?
     * @param {const} previousBeatStatus Status of the previous beat
     * @param {const} currentBeatStatus Status of the current beat
     * @returns {boolean} True if is an important beat else false
     */
    static isImportantForNotification(isFirstBeat, previousBeatStatus, currentBeatStatus) {
        // * ? -> ANY STATUS = important [isFirstBeat]
        // UP -> PENDING = not important
        // * UP -> DOWN = important
        // UP -> UP = not important
        // PENDING -> PENDING = not important
        // * PENDING -> DOWN = important
        // PENDING -> UP = not important
        // DOWN -> PENDING = this case not exists
        // DOWN -> DOWN = not important
        // * DOWN -> UP = important
        // MAINTENANCE -> MAINTENANCE = not important
        // MAINTENANCE -> UP = not important
        // * MAINTENANCE -> DOWN = important
        // DOWN -> MAINTENANCE = not important
        // UP -> MAINTENANCE = not important
        return (
            isFirstBeat ||
            (previousBeatStatus === MAINTENANCE && currentBeatStatus === DOWN) ||
            (previousBeatStatus === UP && currentBeatStatus === DOWN) ||
            (previousBeatStatus === DOWN && currentBeatStatus === UP) ||
            (previousBeatStatus === PENDING && currentBeatStatus === DOWN)
        );
    }
```

Constantes e `flipStatus`:

```ts
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/src/util.ts#L26-L34 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
export const DOWN = 0;
export const UP = 1;
export const PENDING = 2;
export const MAINTENANCE = 3;

export const STATUS_PAGE_ALL_DOWN = 0;
export const STATUS_PAGE_ALL_UP = 1;
export const STATUS_PAGE_PARTIAL_DOWN = 2;
export const STATUS_PAGE_MAINTENANCE = 3;
```

```ts
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/src/util.ts#L153-L168 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
/**
 * Flip the status of s between UP and DOWN if this is possible
 * @param s status
 * @returns flipped status
 */
export function flipStatus(s: number) {
    if (s === UP) {
        return DOWN;
    }

    if (s === DOWN) {
        return UP;
    }

    return s;
}
```

Códigos HTTP aceitos em faixas (`["200-299", "301"]`):

```ts
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/util.ts#L437-L470 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
/**
 * Check if the provided status code is within the accepted ranges
 * @param status The status code to check
 * @param acceptedCodes An array of accepted status codes
 * @returns True if status code within range, false otherwise
 */
export function checkStatusCode(status: number, acceptedCodes: string[]): boolean {
    if (acceptedCodes == null || acceptedCodes.length === 0) {
        return false;
    }

    for (const codeRange of acceptedCodes) {
        if (typeof codeRange !== "string") {
            log.error("monitor", `Accepted status code not a string. ${codeRange} is of type ${typeof codeRange}`);
            continue;
        }

        const codeRangeSplit = codeRange.split("-").map((string) => parseInt(string));
        if (codeRangeSplit.length === 1) {
            if (status === codeRangeSplit[0]) {
                return true;
            }
        } else if (codeRangeSplit.length === 2) {
            if (status >= codeRangeSplit[0] && status <= codeRangeSplit[1]) {
                return true;
            }
        } else {
            log.error("monitor", `${codeRange} is not a valid status code range`);
            continue;
        }
    }

    return false;
}
```

**Como importar (Node/Express, módulo novo `sitemon.js` no Patrimônio).**
1. Tabelas (SQLite, `CREATE TABLE IF NOT EXISTS` + `ALTER TABLE` idempotente): `sitemon_alvo(id, cliente_id, tipo,
   alvo, intervalo_s, retry_s, max_retries, reenvio_beats, invertido, timeout_s, codigos_aceitos, palavra, palavra_inversa,
   json_expr, json_op, json_esperado, aviso_cert, aviso_dominio, ativo)` e `sitemon_beat(alvo_id, ts, status, ms, msg,
   importante, retries, down_count)`; índice `(alvo_id, ts)`.
2. Um agendador único (não um `setTimeout` por alvo se forem centenas): fila por `proxima_execucao`, com no máximo N testes
   em paralelo (ex.: 10) — o Uptime Kuma usa um timer por monitor, o que escala mal acima de ~1.000 alvos.
3. Portar só o miolo de `beat()`: trocar `R.dispense/R.store` por `INSERT` no SQLite; trocar `Monitor.sendNotification`
   pelo nosso aviso (ntfy/push + "eventos"); remover Prometheus, apicache, Socket.IO.
4. `axios` pode ser trocado por `fetch` do Node 22 + `undici.Agent` (`connect: { rejectUnauthorized }`); para pegar o
   certificado use `https.request` e leia `res.socket.getPeerCertificate(true)` (ver item 2).
5. **Proteção SSRF**: o alvo é digitado pelo usuário; bloquear `localhost`, `127.0.0.0/8`, `169.254.0.0/16`, a rede do
   próprio Zima/Docker e o `:3000` do Patrimônio, ou só permitir alvos externos. O Uptime Kuma **não** bloqueia (é um
   app de um usuário só); nós somos multiempresa.
6. **Empresas independentes (`tenants.js`)**: cada empresa tem seu banco — o módulo precisa rodar dentro do processo
   filho de cada empresa, ou ter um limite de alvos por empresa.
7. **Testes sugeridos:** servidor HTTP falso local que responde 200/500/timeout; verificar PENDING nas 2 primeiras falhas
   com `max_retries=2` e DOWN na 3ª; aviso só na transição; reenvio a cada N; invertido; códigos "200-299".

**Esforço:** médio.

### 2. Certificado TLS: leitura da cadeia, dias restantes, nome confere, aviso por limite

**O que faz e como faz.** Após o handshake, `socket.getPeerCertificate(true)` devolve a cadeia ligada por
`issuerCertificate`. `parseCertificateInfo` percorre a cadeia (detecta laço pela impressão digital), marca cada elo como
`server` / `intermediate CA` / `root CA` / `self-signed`, calcula `daysRemaining` e `validFor` (SANs). `valid` vem de
`socket.authorized`; `checkCertificateHostname` usa `X509Certificate.checkHost` do Node. O aviso percorre a cadeia para
cada limite (7/14/21 dias), **pula raízes conhecidas** do Node (`tls.rootCertificates`) e registra em
`notification_sent_history(type, monitor_id, days)` para avisar uma vez por limite; quando a impressão digital SHA-256
do certificado muda (renovou), apaga o histórico.

**Entradas e saídas.** Entrada: socket TLS conectado. Saída: `{ valid, hostnameMatchMonitorUrl, certInfo: { subject,
issuer, validTo, daysRemaining, fingerprint256, certType, validFor, issuerCertificate: {...} } }`.

**Dependências.** Só `node:tls`, `node:crypto`, `dayjs`. Parte do código veio do projeto `ssl-checker` de @dyaa (MIT,
comentário no fonte).

```ts
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/util.ts#L310-L435 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
// ssl-checker by @dyaa
//https://github.com/dyaa/ssl-checker/blob/master/src/index.ts

/**
 * Get number of days between two dates
 * @param {Date} validFrom Start date
 * @param {Date} validTo End date
 * @returns {number} Number of days
 */
const getDaysBetween = (validFrom, validTo) => Math.round(Math.abs(+validFrom - +validTo) / 8.64e7);

/**
 * Get days remaining from a time range
 * @param validFrom Start date
 * @param validTo End date
 * @returns Number of days remaining
 */
export function getDaysRemaining(validFrom: Date, validTo: Date): number {
    const daysRemaining = getDaysBetween(validFrom, validTo);
    if (new Date(validTo).getTime() < new Date().getTime()) {
        return -daysRemaining;
    }
    return daysRemaining;
}

/**
 * Fix certificate info for display
 * @param {object} info The chain obtained from getPeerCertificate()
 * @returns {object} An object representing certificate information
 * @throws The certificate chain length exceeded 500.
 */
const parseCertificateInfo = function (info) {
    let link = info;
    let i = 0;

    const existingList = {};

    while (link) {
        log.debug("cert", `[${i}] ${link.fingerprint}`);

        if (!link.valid_from || !link.valid_to) {
            break;
        }
        link.validTo = new Date(link.valid_to);
        link.validFor = link.subjectaltname?.replace(/DNS:|IP Address:/g, "").split(", ");
        link.daysRemaining = dayjs.utc(link.validTo).diff(dayjs.utc(), "day");

        existingList[link.fingerprint] = true;

        // Move up the chain until loop is encountered
        if (link.issuerCertificate == null) {
            link.certType = i === 0 ? "self-signed" : "root CA";
            break;
        } else if (link.issuerCertificate.fingerprint in existingList) {
            // a root CA certificate is typically "signed by itself"  (=> "self signed certificate") and thus the "issuerCertificate" is a reference to itself.
            log.debug("cert", `[Last] ${link.issuerCertificate.fingerprint}`);
            link.certType = i === 0 ? "self-signed" : "root CA";
            link.issuerCertificate = null;
            break;
        } else {
            link.certType = i === 0 ? "server" : "intermediate CA";
            link = link.issuerCertificate;
        }

        // Should be no use, but just in case.
        if (i > 500) {
            throw new Error("Dead loop occurred in parseCertificateInfo");
        }
        i++;
    }

    return info;
};

/**
 * Check if certificate is valid
 * @param socket TLSSocket, which may or may not be connected
 * @returns} Object containing certificate information
 */
export function checkCertificate(socket: TLSSocket): null | { valid: boolean; certInfo: object } {
    let certInfoStartTime = dayjs().valueOf();

    // Return null if there is no socket
    if (socket === undefined || socket == null) {
        return null;
    }

    const info = socket.getPeerCertificate(true);
    const valid = socket.authorized || false;

    log.debug("cert", "Parsing Certificate Info");
    const parsedInfo = parseCertificateInfo(info);

    if (process.env.TIMELOGGER === "1") {
        log.debug("monitor", "Cert Info Query Time: " + (dayjs().valueOf() - certInfoStartTime) + "ms");
    }

    return {
        valid: valid,
        certInfo: parsedInfo,
    };
}

/**
 * Checks if the certificate is valid for the provided hostname.
 * Defaults to true if feature `X509Certificate` is not available, or input is not valid.
 * @param certBuffer - The certificate buffer.
 * @param hostname - The hostname to compare against.
 * @returns True if the certificate is valid for the provided hostname, false otherwise.
 */
export function checkCertificateHostname(certBuffer: Buffer, hostname: string): boolean {
    let X509Certificate;
    try {
        X509Certificate = require("node:crypto").X509Certificate;
    } catch (_) {
        // X509Certificate is not available in this version of Node.js
        return true;
    }

    if (!X509Certificate || !certBuffer || !hostname) {
        return true;
    }

    let certObject = new X509Certificate(certBuffer);
    return certObject.checkHost(hostname) !== undefined;
}
```

```ts
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/monitor-tls.ts#L1-L42 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
import { checkCertificate, checkCertificateHostname } from "./util";

/** Minimal TLS socket shape needed for the certificate info */
export interface TlsSocketLike {
    authorized?: boolean;
    [key: string]: unknown;
}

export interface TlsInfoResult {
    certInfo: { raw: Buffer };
    valid?: boolean;
    hostnameMatchMonitorUrl?: boolean;
    [key: string]: unknown;
}

export interface TlsInfoDeps {
    checkCertificate: (socket: TlsSocketLike) => TlsInfoResult;
    checkCertificateHostname: (raw: Buffer, hostname?: string) => boolean;
}

const defaultDeps: TlsInfoDeps = {
    checkCertificate: (socket) => checkCertificate(socket),
    checkCertificateHostname: (raw, hostname) => checkCertificateHostname(raw, hostname),
};

/**
 * Build the certificate info of a TLS socket, including validity and hostname match
 * @param tlsSocket Connected TLS socket
 * @param hostname Hostname of the monitor URL
 * @param deps Injectable certificate helpers (tests)
 * @returns Certificate info
 */
export function readTlsInfo(
    tlsSocket: TlsSocketLike,
    hostname: string | undefined,
    deps: TlsInfoDeps = defaultDeps
): TlsInfoResult {
    const info = deps.checkCertificate(tlsSocket);
    info.valid = tlsSocket.authorized || false;
    info.hostnameMatchMonitorUrl = deps.checkCertificateHostname(info.certInfo.raw, hostname);
    return info;
}
```

```ts
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/util.ts#L726-L755 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
/**
 * Returns an array of SHA256 fingerprints for all known root certificates.
 * @returns A set of SHA256 fingerprints.
 */
export function rootCertificatesFingerprints(): Set<unknown> {
    let fingerprints = tls.rootCertificates.map((cert) => {
        let certLines = cert.split("\n");
        certLines.shift();
        certLines.pop();
        let certBody = certLines.join("");
        let buf = Buffer.from(certBody, "base64");

        const shasum = crypto.createHash("sha256");
        shasum.update(buf);

        return shasum
            .digest("hex")
            .toUpperCase()
            .replace(/(.{2})(?!$)/g, "$1:");
    });

    fingerprints.push(
        "6D:99:FB:26:5E:B1:C5:B3:74:47:65:FC:BC:64:8F:3C:D8:E1:BF:FA:FD:C4:C2:F9:9B:9D:47:CF:7F:F1:C2:4F"
    ); // ISRG X1 cross-signed with DST X3
    fingerprints.push(
        "8B:05:B6:8C:C6:59:E5:ED:0F:CB:38:F2:C9:42:FB:FD:20:0E:6F:2F:F9:F8:5D:63:C6:99:4E:F5:E0:B0:27:01"
    ); // ISRG X2 cross-signed with ISRG X1

    return new Set(fingerprints);
}
```

```ts
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/util.ts#L837-L897 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
/**
 * checks certificate chain for expiring certificates
 * @param monitor - The monitor object
 * @param tlsInfoObject Information about certificate
 * @returns
 */
export async function checkCertExpiryNotifications(monitor: object, tlsInfoObject: object): Promise<void> {
    if (!tlsInfoObject || !tlsInfoObject.certInfo || !tlsInfoObject.certInfo.daysRemaining) {
        return;
    }

    let notificationList = await R.getAll(
        "SELECT notification.* FROM notification, monitor_notification WHERE monitor_id = ? AND monitor_notification.notification_id = notification.id ",
        [monitor.id]
    );

    if (!notificationList.length > 0) {
        // fail fast. If no notification is set, all the following checks can be skipped.
        log.debug("monitor", "No notification, no need to send cert notification");
        return;
    }

    let notifyDays = await Settings.get("tlsExpiryNotifyDays");
    if (notifyDays == null || !Array.isArray(notifyDays)) {
        // Reset Default
        await Settings.set("tlsExpiryNotifyDays", [7, 14, 21], "general");
        notifyDays = [7, 14, 21];
    }

    for (const targetDays of notifyDays) {
        let certInfo = tlsInfoObject.certInfo;
        while (certInfo) {
            let subjectCN = certInfo.subject["CN"];
            if (monitor.rootCertificates.has(certInfo.fingerprint256)) {
                log.debug(
                    "monitor",
                    `Known root cert: ${certInfo.certType} certificate "${subjectCN}" (${certInfo.daysRemaining} days valid) on ${targetDays} deadline.`
                );
                break;
            } else if (certInfo.daysRemaining > targetDays) {
                log.debug(
                    "monitor",
                    `No need to send cert notification for ${certInfo.certType} certificate "${subjectCN}" (${certInfo.daysRemaining} days valid) on ${targetDays} deadline.`
                );
            } else {
                log.debug(
                    "monitor",
                    `call sendCertNotificationByTargetDays for ${targetDays} deadline on certificate ${subjectCN}.`
                );
                await monitor.sendCertNotificationByTargetDays(
                    subjectCN,
                    certInfo.certType,
                    certInfo.daysRemaining,
                    targetDays,
                    notificationList
                );
            }
            certInfo = certInfo.issuerCertificate;
        }
    }
}
```

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/monitor.js#L1323-L1365 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)

    /**
     * Store TLS info to database
     * @param {object} checkCertificateResult Certificate to update
     * @returns {Promise<object>} Updated certificate
     */
    async updateTlsInfo(checkCertificateResult) {
        let tlsInfoBean = await R.findOne("monitor_tls_info", "monitor_id = ?", [this.id]);

        if (tlsInfoBean == null) {
            tlsInfoBean = R.dispense("monitor_tls_info");
            tlsInfoBean.monitor_id = this.id;
        } else {
            // Clear sent history if the cert changed.
            try {
                let oldCertInfo = JSON.parse(tlsInfoBean.info_json);

                let isValidObjects =
                    oldCertInfo && oldCertInfo.certInfo && checkCertificateResult && checkCertificateResult.certInfo;

                if (isValidObjects) {
                    if (oldCertInfo.certInfo.fingerprint256 !== checkCertificateResult.certInfo.fingerprint256) {
                        log.debug("monitor", "Resetting sent_history");
                        await R.exec(
                            "DELETE FROM notification_sent_history WHERE type = 'certificate' AND monitor_id = ?",
                            [this.id]
                        );
                    } else {
                        log.debug("monitor", "No need to reset sent_history");
                        log.debug("monitor", oldCertInfo.certInfo.fingerprint256);
                        log.debug("monitor", checkCertificateResult.certInfo.fingerprint256);
                    }
                } else {
                    log.debug("monitor", "Not valid object");
                }
            } catch (e) {}
        }

        tlsInfoBean.info_json = JSON.stringify(checkCertificateResult);
        await R.store(tlsInfoBean);

        return checkCertificateResult;
    }
```

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/monitor.js#L1618-L1664 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
    /**
     * Send a certificate notification when certificate expires in less
     * than target days
     * @param {string} certCN  Common Name attribute from the certificate subject
     * @param {string} certType  certificate type
     * @param {number} daysRemaining Number of days remaining on certificate
     * @param {number} targetDays Number of days to alert after
     * @param {LooseObject<any>[]} notificationList List of notification providers
     * @returns {Promise<void>}
     */
    async sendCertNotificationByTargetDays(certCN, certType, daysRemaining, targetDays, notificationList) {
        let row = await R.getRow(
            "SELECT * FROM notification_sent_history WHERE type = ? AND monitor_id = ? AND days <= ?",
            ["certificate", this.id, targetDays]
        );

        // Sent already, no need to send again
        if (row) {
            log.debug("monitor", "Sent already, no need to send again");
            return;
        }

        let sent = false;
        log.debug("monitor", "Send certificate notification");

        for (let notification of notificationList) {
            try {
                log.debug("monitor", "Sending to " + notification.name);
                await Notification.send(
                    JSON.parse(notification.config),
                    `[${this.name}][${this.url}] ${certType} certificate ${certCN} will expire in ${daysRemaining} days`
                );
                sent = true;
            } catch (e) {
                log.error("monitor", "Cannot send cert notification to " + notification.name);
                log.error("monitor", e);
            }
        }

        if (sent) {
            await R.exec("INSERT INTO notification_sent_history (type, monitor_id, days) VALUES(?, ?, ?)", [
                "certificate",
                this.id,
                targetDays,
            ]);
        }
    }
```

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/monitor.js#L2242-L2255 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
    /**
     * Store TLS certificate information and check for expiry
     * @param {object} tlsInfo Information about the TLS connection
     * @returns {Promise<void>}
     */
    async handleTlsInfo(tlsInfo) {
        await this.updateTlsInfo(tlsInfo);
        this.prometheus?.update(null, tlsInfo, null);

        if (!this.getIgnoreTls() && this.isEnabledExpiryNotification()) {
            log.debug("monitor", `[${this.name}] call checkCertExpiryNotifications`);
            await checkCertExpiryNotifications(this, tlsInfo);
        }
    }
```

**Como importar.**
1. Função `lerCertificado(host, porta=443, sni=host)` com `tls.connect({host, port, servername: sni,
   rejectUnauthorized: false})` → no `secureConnect` chamar `checkCertificate(socket)` e
   `checkCertificateHostname(info.certInfo.raw, host)`; `valid = socket.authorized` (e guardar
   `socket.authorizationError`, que diz o motivo: `CERT_HAS_EXPIRED`, `UNABLE_TO_VERIFY_LEAF_SIGNATURE`…).
2. **Não serializar a cadeia inteira com `JSON.stringify`**: `getPeerCertificate(true)` traz `raw` (Buffer) e
   `pubkey`; o Uptime Kuma grava tudo. Guarde só `subject.CN`, `issuer.O`, `valid_to`, `daysRemaining`, `fingerprint256`,
   `subjectaltname` por elo.
3. Útil também para **equipamentos internos** (painel do firewall, NAS, impressora, UniFi) com certificado autoassinado:
   avisar "vence em 10 dias" mesmo sem confiar na cadeia (`rejectUnauthorized:false` e olhar só a data).
4. Limites como configuração geral (7/14/21) e tabela `sitemon_aviso_enviado(alvo_id, tipo, dias)`.
5. **Testes:** gerar certificados com `openssl` (vencido, vence em 5 dias, nome errado) e um `tls.createServer` local.

**Esforço:** pequeno.

### 3. Vencimento de domínio por RDAP

**O que faz e como faz.**
1. Baixa a lista oficial da IANA `https://data.iana.org/rdap/dns.json` (formato: `services: [[["com","net"],
   ["https://rdap.verisign.com/com/v1/"]], ...]`), guarda nas configurações, reusa por 7 dias (1 dia se falhar) e tem uma
   cópia embutida (`extra/rdap-dns.json`) para funcionar sem internet.
2. Separa o domínio registrável com `tldts` (lista de sufixos públicos): `www.loja.com.br` → domínio `loja.com.br`,
   sufixo `com.br`, TLD raiz `br`; recusa domínios que não são ICANN.
3. Consulta `GET <servidor>domain/<domínio>` e procura em `events[]` o `eventAction === "expiration"` → `eventDate`.
4. Consulta no máximo 1 vez por dia por domínio (tabela `domain_expiry(domain, expiry, last_check,
   last_expiry_notification_sent)`), avisa nos limites 7/14/21 dias, um aviso por limite; se a data aumentou (renovou),
   zera o "último aviso".

**Para nós (Brasil):** `.br` está na lista da IANA → `https://rdap.registro.br/` (confirmado no `extra/rdap-dns.json`
do commit analisado). Então `cliente.com.br` funciona. O Registro.br limita consultas por IP; 1 por dia por domínio é seguro.

**Dependências.** `tldts` (MIT), `dayjs` (MIT), `fetch` nativo.

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/domain_expiry.js#L1-L368 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
const { BeanModel } = require("redbean-node/dist/bean-model");
const { R } = require("redbean-node");
const { log, TYPES_WITH_DOMAIN_EXPIRY_SUPPORT_VIA_FIELD } = require("../../src/util");
const { parse: parseTld } = require("tldts");
const { setting, setSetting } = require("../util");
const { Notification } = require("../notification");
const TranslatableError = require("../translatable-error");
const dayjs = require("dayjs");
const { Settings } = require("../settings");

let cacheRdapDnsData = null;
let nextChecking = 0;
let running = false;

/**
 * Find the RDAP server for a given TLD
 * @param {string} tld TLD
 * @returns {string|null} First RDAP server found
 */
async function getRdapServer(tld) {
    const rdapDnsData = await getRdapDnsData();
    const services = rdapDnsData["services"] ?? [];
    const rootTld = tld?.split(".").pop();
    if (rootTld) {
        for (const [tlds, urls] of services) {
            if (tlds.includes(rootTld)) {
                return urls[0];
            }
        }
    }
    log.debug("rdap", `No RDAP server found for TLD ${tld}`);
    return null;
}

/**
 * Get RDAP DNS data from IANA and save to Setting
 * @returns {Promise<{}>} RDAP DNS data
 */
async function getRdapDnsData() {
    // Cache for one week
    if (cacheRdapDnsData && Date.now() < nextChecking) {
        return cacheRdapDnsData;
    }

    // Avoid multiple simultaneous updates
    // Use older data first if another update is in progress
    if (running) {
        return await getOfflineRdapDnsData();
    }

    try {
        running = true;
        log.info("rdap", "Updating RDAP DNS data from IANA...");
        const response = await fetch("https://data.iana.org/rdap/dns.json");
        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        const data = await response.json();

        // Simple validation
        if (!data.services || !Array.isArray(data.services)) {
            throw new Error("Invalid RDAP DNS data structure");
        }

        cacheRdapDnsData = data;

        // Next week
        nextChecking = Date.now() + 7 * 24 * 60 * 60 * 1000;
        await Settings.set("rdapDnsData", data);
        log.info("rdap", "RDAP DNS data updated successfully. Number of services: " + data.services.length);
    } catch (error) {
        log.info("rdap", `Uable to update RDAP DNS data from source: ${error.message}`);
        cacheRdapDnsData = await getOfflineRdapDnsData();

        // Check again next day
        nextChecking = Date.now() + 24 * 60 * 60 * 1000;
    }

    running = false;
    return cacheRdapDnsData;
}

/**
 * Get RDAP DNS data from Setting or hardcoded file as fallback
 * Fail safe
 * @returns {Promise<{}>} RDAP DNS data
 */
async function getOfflineRdapDnsData() {
    let data = null;
    try {
        data = await Settings.get("rdapDnsData");

        // Simple validation
        if (!data.services || !Array.isArray(data.services)) {
            throw new Error("Invalid RDAP DNS data structure");
        }
    } catch (e) {
        // If not downloaded previously, use the hardcoded data
        data = require("../../extra/rdap-dns.json");
    }
    return data;
}

/**
 * Request RDAP server to retrieve the expiry date of a domain
 * @param {string} domain Domain to retrieve the expiry date from
 * @returns {Promise<(Date|null)>} Expiry date from RDAP server
 */
async function getRdapDomainExpiryDate(domain) {
    const tld = DomainExpiry.parseTld(domain).publicSuffix;
    const rdapServer = await getRdapServer(tld);
    if (rdapServer === null) {
        log.warn("rdap", `No RDAP server found, TLD ${tld} not supported.`);
        return null;
    }
    const url = `${rdapServer}domain/${domain}`;

    let rdapInfos;
    try {
        const res = await fetch(url);
        if (res.status !== 200) {
            return null;
        }
        rdapInfos = await res.json();
    } catch {
        log.warn("rdap", "Not able to get expiry date from RDAP");
        return null;
    }

    if (rdapInfos["events"] === undefined) {
        return null;
    }
    for (const event of rdapInfos["events"]) {
        if (event["eventAction"] === "expiration") {
            return new Date(event["eventDate"]);
        }
    }
    return null;
}

/**
 * Send a certificate notification when domain expires in less than target days
 * @param {string} domain Domain we monitor
 * @param {number} daysRemaining Number of days remaining on certificate
 * @param {number} targetDays Number of days to alert after
 * @param {LooseObject<any>[]} notificationList List of notification providers
 * @returns {Promise<void>}
 */
async function sendDomainNotificationByTargetDays(domain, daysRemaining, targetDays, notificationList) {
    let sent = false;
    log.debug("domain_expiry", `Send domain expiry notification for ${targetDays} deadline.`);

    for (let notification of notificationList) {
        try {
            log.debug("domain_expiry", `Sending to ${notification.name}`);
            await Notification.send(
                JSON.parse(notification.config),
                `Domain name ${domain} will expire in ${daysRemaining} days`
            );
            sent = true;
        } catch (e) {
            log.error("domain_expiry", `Cannot send domain notification to ${notification.name}:`, e);
        }
    }

    return sent;
}

class DomainExpiry extends BeanModel {
    /**
     * @param {string} domain Domain name
     * @returns {Promise<DomainExpiry>} Domain bean
     */
    static async findByName(domain) {
        return R.findOne("domain_expiry", "domain = ?", [domain]);
    }

    /**
     * @param {string} domain Domain name
     * @returns {DomainExpiry} Domain bean
     */
    static createByName(domain) {
        const d = R.dispense("domain_expiry");
        d.domain = domain;
        return d;
    }

    static parseTld = parseTld;

    /**
     * @typedef {import("tldts-core").IResult} DomainComponents
     * @returns {DomainComponents} parsed domain components
     */
    parseName() {
        return parseTld(this.domain);
    }

    /**
     * @returns {(null|object)} parsed domain tld
     */
    get tld() {
        return this.parseName().publicSuffix;
    }

    /**
     * @param {Monitor} monitor Monitor object
     * @throws {TranslatableError} Throws an error if the monitor type is unsupported or missing target.
     * @returns {Promise<{ domain: string, tld: string }>} Domain expiry support info
     */
    static async checkSupport(monitor) {
        if (!(monitor.type in TYPES_WITH_DOMAIN_EXPIRY_SUPPORT_VIA_FIELD)) {
            throw new TranslatableError("domain_expiry_unsupported_monitor_type");
        }
        const targetField = TYPES_WITH_DOMAIN_EXPIRY_SUPPORT_VIA_FIELD[monitor.type];
        const target = monitor[targetField];
        if (typeof target !== "string" || target.length === 0) {
            throw new TranslatableError("domain_expiry_unsupported_missing_target");
        }

        const tld = parseTld(target);

        // It must be checked first, filter out non-ICANN domains.
        if (!tld.isIcann) {
            throw new TranslatableError("domain_expiry_unsupported_is_icann", {
                // If domain is null, use hostname as fallback for better error message.
                domain: tld.domain ?? tld.hostname ?? "EMPTY DOMAIN",
                publicSuffix: tld.publicSuffix,
            });
        }

        const publicSuffix = tld.publicSuffix;
        const rootTld = publicSuffix.split(".").pop();
        const rdap = await getRdapServer(publicSuffix);
        if (!rdap) {
            throw new TranslatableError("domain_expiry_unsupported_unsupported_tld_no_rdap_endpoint", {
                publicSuffix,
            });
        }

        return {
            domain: tld.domain,
            tld: rootTld,
        };
    }

    /**
     * @param {string} domainName Domain name
     * @returns {Promise<DomainExpiry>} Domain expiry bean
     */
    static async findByDomainNameOrCreate(domainName) {
        let domain = await DomainExpiry.findByName(domainName);
        if (!domain && domainName) {
            domain = await DomainExpiry.createByName(domainName);
        }
        return domain;
    }

    /**
     * @returns {number} number of days remaining before expiry
     */
    get daysRemaining() {
        return dayjs.utc(this.expiry).diff(dayjs.utc(), "day");
    }

    /**
     * @returns {Promise<(Date|null)>} Expiry date from RDAP
     */
    async getExpiryDate() {
        return getRdapDomainExpiryDate(this.domain);
    }

    /**
     * @param {string} domainName Monitor object
     * @throws {TranslatableError} If the domain is not supported
     * @returns {Promise<Date | undefined>} the expiry date
     */
    static async checkExpiry(domainName) {
        let bean = await DomainExpiry.findByDomainNameOrCreate(domainName);
        let expiryDate;

        if (bean?.lastCheck && dayjs.utc().diff(dayjs.utc(bean.lastCheck), "day") < 1) {
            log.debug("domain_expiry", `Domain expiry already checked recently for ${bean.domain}, won't re-check.`);
            return bean.expiry;
        } else if (bean) {
            expiryDate = await bean.getExpiryDate();

            if (dayjs.utc(expiryDate).isAfter(dayjs.utc(bean.expiry))) {
                bean.lastExpiryNotificationSent = null;
            }

            bean.expiry = R.isoDateTimeMillis(expiryDate);
            bean.lastCheck = R.isoDateTimeMillis(dayjs.utc());
            await R.store(bean);
        }

        if (expiryDate === null) {
            return;
        }

        return expiryDate;
    }

    /**
     * @param {string} domainName the domain name to send notifications for
     * @param {LooseObject<any>[]} notificationList notification List
     * @returns {Promise<void>}
     */
    static async sendNotifications(domainName, notificationList) {
        const domain = await DomainExpiry.findByDomainNameOrCreate(domainName);
        if (!notificationList.length > 0) {
            // fail fast. If no notification is set, all the following checks can be skipped.
            log.debug("domain_expiry", "No notification, no need to send domain notification");
            return;
        }
        // sanity check if expiry date is valid before calculating days remaining. Should not happen and likely indicates a bug in the code.
        if (!domain.expiry || isNaN(new Date(domain.expiry).getTime())) {
            log.warn(
                "domain_expiry",
                `No valid expiry date passed to sendNotifications for ${domainName} (expiry: ${domain.expiry}), skipping notification`
            );
            return;
        }

        const daysRemaining = domain.daysRemaining;
        const lastSent = domain.lastExpiryNotificationSent;
        log.debug("domain_expiry", `${domainName} expires in ${daysRemaining} days`);

        let notifyDays = await setting("domainExpiryNotifyDays");
        if (notifyDays == null || !Array.isArray(notifyDays)) {
            // Reset Default
            await setSetting("domainExpiryNotifyDays", [7, 14, 21], "general");
            notifyDays = [7, 14, 21];
        }
        if (Array.isArray(notifyDays)) {
            // Asc sort to avoid sending multiple notifications if daysRemaining is below multiple targetDays
            notifyDays.sort((a, b) => a - b);
            for (const targetDays of notifyDays) {
                if (daysRemaining > targetDays) {
                    log.debug(
                        "domain_expiry",
                        `No need to send domain notification for ${domainName} (${daysRemaining} days valid) on ${targetDays} deadline.`
                    );
                    continue;
                } else if (lastSent && lastSent <= targetDays) {
                    log.debug(
                        "domain_expiry",
                        `Notification for ${domainName} on ${targetDays} deadline sent already, no need to send again.`
                    );
                    continue;
                }
                const sent = await sendDomainNotificationByTargetDays(
                    domainName,
                    daysRemaining,
                    targetDays,
                    notificationList
                );
                if (sent) {
                    domain.lastExpiryNotificationSent = targetDays;
                    await R.store(domain);
                    return targetDays;
                }
            }
        }
    }
}

module.exports = DomainExpiry;
```

**Como importar.**
1. Trocar `Settings.get/set` por uma linha numa tabela `config` nossa; `R.findOne/R.store` por SQL direto.
2. Trocar `Notification.send` pelo nosso aviso; mensagem em PT: "O domínio loja.com.br vence em 12 dias (15/12/2026)".
3. Adicionar `AbortSignal.timeout(10000)` nos `fetch` (o original não tem timeout) e aceitar `Content-Type:
   application/rdap+json`.
4. Bom encaixe: campo "domínio do cliente" no cadastro do cliente → tela de "Vencimentos" junto com certificado e
   contratos.
5. **Testes:** servidor RDAP falso (`/domain/x.com.br` com `events`), lista IANA falsa, domínio não ICANN, TLD sem RDAP.

**Esforço:** pequeno.

### 4. Cálculo de uptime e latência agregada (minuto / hora / dia)

**O que faz e como faz.** Em vez de calcular uptime varrendo milhões de beats, mantém três filas em memória com
limite (`LimitQueue`): 1.440 baldes de 1 minuto (24 h), 720 baldes de 1 hora (30 dias), 365 baldes de 1 dia. Cada beat
soma `up` ou `down` no balde atual dos três níveis e atualiza média/mín/máx de ping (só beats UP). Manutenção conta como
UP e PENDING conta como DOWN (`flatStatus`). Grava os três baldes a cada beat com *upsert* (`ON CONFLICT(monitor_id,
timestamp) DO UPDATE`) e apaga minutos > 24 h e horas > 30 dias no máximo uma vez por hora. `getData(n, tipo)` soma os
últimos n baldes e devolve `{uptime, avgPing, minPing, maxPing}`; `getDataArray` devolve a série para o gráfico.
O balde diário usa **UTC**.

**Entradas e saídas.** `update(status, ping)`; `get24Hour()`, `get7Day()`, `get30Day()`, `get1Year()`,
`getDataArray(n, "minute"|"hour"|"day")`.

**Dependências.** `dayjs` (MIT) com plugin `utc`, `knex` para o upsert.

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/uptime-calculator.js#L1-L813 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
const dayjs = require("dayjs");
const { UP, MAINTENANCE, DOWN, PENDING } = require("../src/util");
const { LimitQueue } = require("./utils/limit-queue");
const { log } = require("../src/util");
const { R } = require("redbean-node");

/**
 * Calculates the uptime of a monitor.
 */
class UptimeCalculator {
    /**
     * @private
     * @type {{string:UptimeCalculator}}
     */
    static list = {};

    /**
     * For testing purposes, we can set the current date to a specific date.
     * @type {dayjs.Dayjs}
     */
    static currentDate = null;

    /**
     * monitorID the id of the monitor
     * @type {number}
     */
    monitorID;

    /**
     * Recent 24-hour uptime, each item is a 1-minute interval
     * Key: {number} DivisionKey
     * @type {LimitQueue<number,string>}
     */
    minutelyUptimeDataList = new LimitQueue(24 * 60);

    /**
     * Recent 30-day uptime, each item is a 1-hour interval
     * Key: {number} DivisionKey
     * @type {LimitQueue<number,string>}
     */
    hourlyUptimeDataList = new LimitQueue(30 * 24);

    /**
     * Daily uptime data,
     * Key: {number} DailyKey
     */
    dailyUptimeDataList = new LimitQueue(365);

    lastUptimeData = null;
    lastHourlyUptimeData = null;
    lastDailyUptimeData = null;

    /**
     * Whether the current minute/hour/day buckets were seeded from the database
     * @type {boolean}
     */
    currentBucketsLoaded = false;

    /**
     * Last hourly bucket in which old stat rows were pruned
     * @type {number|null}
     */
    lastPruneHour = null;

    /**
     * Whether the DB history has been loaded
     * @type {boolean}
     */
    historyLoaded = false;

    /**
     * In-flight history load
     * @type {Promise<void>|null}
     */
    historyLoadingPromise = null;

    /**
     * For migration purposes.
     * @type {boolean}
     */
    migrationMode = false;

    statMinutelyKeepHour = 24;
    statHourlyKeepDay = 30;

    /**
     * Get the uptime calculator for a monitor
     * Initializes and returns the monitor if it does not exist
     * @param {number} monitorID the id of the monitor
     * @returns {Promise<UptimeCalculator>} UptimeCalculator
     */
    static async getUptimeCalculator(monitorID) {
        if (!monitorID) {
            throw new Error("Monitor ID is required");
        }

        if (!UptimeCalculator.list[monitorID]) {
            UptimeCalculator.list[monitorID] = new UptimeCalculator();
            await UptimeCalculator.list[monitorID].init(monitorID);
        }
        return UptimeCalculator.list[monitorID];
    }

    /**
     * Remove a monitor from the list
     * @param {number} monitorID the id of the monitor
     * @returns {Promise<void>}
     */
    static async remove(monitorID) {
        delete UptimeCalculator.list[monitorID];
    }

    /**
     * Remove all monitors from the list
     * @returns {Promise<void>}
     */
    static async removeAll() {
        UptimeCalculator.list = {};
    }

    /**
     *
     */
    constructor() {
        if (process.env.TEST_BACKEND) {
            // Override the getCurrentDate() method to return a specific date
            // Only for testing
            this.getCurrentDate = () => {
                if (UptimeCalculator.currentDate) {
                    return UptimeCalculator.currentDate;
                } else {
                    return dayjs.utc();
                }
            };
        }
    }

    /**
     * Initialize the uptime calculator for a monitor.
     * History is loaded on demand (see ensureHistoryLoaded), so a beat never
     * pays for 1000+ stat rows.
     * @param {number} monitorID the id of the monitor
     * @returns {Promise<void>}
     */
    async init(monitorID) {
        this.monitorID = monitorID;
    }

    /**
     * Load the recent stat history if it has not been loaded yet
     * @returns {Promise<void>}
     */
    async ensureHistoryLoaded() {
        if (this.historyLoaded) {
            return;
        }
        if (!this.historyLoadingPromise) {
            this.historyLoadingPromise = this.loadHistory();
        }
        await this.historyLoadingPromise;
    }

    /**
     * Load 24h minutely, 30d hourly and 365d daily stat rows from the database.
     * Uses plain rows instead of redbean beans: one query per table, no per-row
     * bean construction, which dominated chart latency for a single monitor.
     * @returns {Promise<void>}
     */
    async loadHistory() {
        let monitorID = this.monitorID;

        let now = this.getCurrentDate();

        const load = async (table, since, list) => {
            const rows = await R.getAll(
                `SELECT timestamp, up, down, ping, ping_min, ping_max, extras
                 FROM ${table} WHERE monitor_id = ? AND timestamp > ? ORDER BY timestamp`,
                [monitorID, since]
            );
            for (const row of rows) {
                let data = {
                    up: row.up,
                    down: row.down,
                    avgPing: row.ping,
                    minPing: row.ping_min,
                    maxPing: row.ping_max,
                };
                if (row.extras != null) {
                    data = { ...data, ...JSON.parse(row.extras) };
                }
                this.addHistoryEntry(list, row.timestamp, data);
            }
        };

        await load("stat_minutely", this.getMinutelyKey(now.subtract(24, "hour")), this.minutelyUptimeDataList);
        await load("stat_hourly", this.getHourlyKey(now.subtract(30, "day")), this.hourlyUptimeDataList);
        await load("stat_daily", this.getDailyKey(now.subtract(365, "day")), this.dailyUptimeDataList);

        this.historyLoaded = true;
    }

    /**
     * @param {number} status status
     * @param {number} ping Ping
     * @param {dayjs.Dayjs} date Date (Only for migration)
     * @returns {Promise<dayjs.Dayjs>} date
     * @throws {Error} Invalid status
     */
    async update(status, ping = 0, date) {
        // A beat without an explicit date happens now, so its current buckets must be
        // continued from the database. Check this before defaulting `date`.
        const isLiveBeat = !date;

        if (!date) {
            date = this.getCurrentDate();
        }

        let flatStatus = this.flatStatus(status);

        if (flatStatus === DOWN && ping > 0) {
            log.debug("uptime_calc", "The ping is not effective when the status is DOWN");
        }

        let divisionKey = this.getMinutelyKey(date);
        let hourlyKey = this.getHourlyKey(date);
        let dailyKey = this.getDailyKey(date);

        // Continue the current buckets from their stored values instead of starting at zero,
        // otherwise a restart would overwrite the minute/hour/day counts with only new beats
        if (!this.migrationMode && isLiveBeat && !this.currentBucketsLoaded && !this.historyLoaded) {
            await this.ensureCurrentBuckets(divisionKey, hourlyKey, dailyKey);
        }

        let minutelyData = this.minutelyUptimeDataList[divisionKey];
        let hourlyData = this.hourlyUptimeDataList[hourlyKey];
        let dailyData = this.dailyUptimeDataList[dailyKey];

        if (status === MAINTENANCE) {
            minutelyData.maintenance = minutelyData.maintenance ? minutelyData.maintenance + 1 : 1;
            hourlyData.maintenance = hourlyData.maintenance ? hourlyData.maintenance + 1 : 1;
            dailyData.maintenance = dailyData.maintenance ? dailyData.maintenance + 1 : 1;
        } else if (flatStatus === UP) {
            minutelyData.up += 1;
            hourlyData.up += 1;
            dailyData.up += 1;

            // Only UP status can update the ping
            if (!isNaN(ping)) {
                // Add avg ping
                // The first beat of the minute, the ping is the current ping
                if (minutelyData.up === 1) {
                    minutelyData.avgPing = ping;
                    minutelyData.minPing = ping;
                    minutelyData.maxPing = ping;
                } else {
                    minutelyData.avgPing = (minutelyData.avgPing * (minutelyData.up - 1) + ping) / minutelyData.up;
                    minutelyData.minPing = Math.min(minutelyData.minPing, ping);
                    minutelyData.maxPing = Math.max(minutelyData.maxPing, ping);
                }

                // Add avg ping
                // The first beat of the hour, the ping is the current ping
                if (hourlyData.up === 1) {
                    hourlyData.avgPing = ping;
                    hourlyData.minPing = ping;
                    hourlyData.maxPing = ping;
                } else {
                    hourlyData.avgPing = (hourlyData.avgPing * (hourlyData.up - 1) + ping) / hourlyData.up;
                    hourlyData.minPing = Math.min(hourlyData.minPing, ping);
                    hourlyData.maxPing = Math.max(hourlyData.maxPing, ping);
                }

                // Add avg ping (daily)
                // The first beat of the day, the ping is the current ping
                if (dailyData.up === 1) {
                    dailyData.avgPing = ping;
                    dailyData.minPing = ping;
                    dailyData.maxPing = ping;
                } else {
                    dailyData.avgPing = (dailyData.avgPing * (dailyData.up - 1) + ping) / dailyData.up;
                    dailyData.minPing = Math.min(dailyData.minPing, ping);
                    dailyData.maxPing = Math.max(dailyData.maxPing, ping);
                }
            }
        } else if (flatStatus === DOWN) {
            minutelyData.down += 1;
            hourlyData.down += 1;
            dailyData.down += 1;
        }

        if (minutelyData !== this.lastUptimeData) {
            this.lastUptimeData = minutelyData;
        }

        if (hourlyData !== this.lastHourlyUptimeData) {
            this.lastHourlyUptimeData = hourlyData;
        }

        if (dailyData !== this.lastDailyUptimeData) {
            this.lastDailyUptimeData = dailyData;
        }

        // Don't store data in test mode
        if (process.env.TEST_BACKEND) {
            log.debug("uptime_calc", "Skip storing data in test mode");
            return date;
        }

        // Store the aggregates: every bucket is written on every beat, as before,
        // so a crash cannot lose up to a minute of hourly/daily data
        let currentDate = this.getCurrentDate();

        await this.upsertStat("stat_daily", dailyKey, dailyData);

        if (!this.migrationMode || date.isAfter(currentDate.subtract(this.statHourlyKeepDay, "day"))) {
            await this.upsertStat("stat_hourly", hourlyKey, hourlyData);
        }

        if (!this.migrationMode || date.isAfter(currentDate.subtract(this.statMinutelyKeepHour, "hour"))) {
            await this.upsertStat("stat_minutely", divisionKey, minutelyData);
        }

        // No need to remove old data in migration mode
        // Prune at most once per hour per monitor; retention is measured in hours/days,
        // so doing it on every beat only adds write transactions at scale
        if (!this.migrationMode && this.lastPruneHour !== hourlyKey) {
            this.lastPruneHour = hourlyKey;
            log.debug("uptime_calc", "Remove old data");
            await R.exec("DELETE FROM stat_minutely WHERE monitor_id = ? AND timestamp < ?", [
                this.monitorID,
                this.getMinutelyKey(currentDate.subtract(this.statMinutelyKeepHour, "hour"), false),
            ]);

            await R.exec("DELETE FROM stat_hourly WHERE monitor_id = ? AND timestamp < ?", [
                this.monitorID,
                this.getHourlyKey(currentDate.subtract(this.statHourlyKeepDay, "day"), false),
            ]);
        }

        return date;
    }

    /**
     * Add a history entry without duplicating a bucket that already exists
     * @param {object} list Bucket list
     * @param {number} key Bucket timestamp
     * @param {object} data Bucket data
     * @returns {void}
     */
    addHistoryEntry(list, key, data) {
        if (key in list) {
            Object.assign(list[key], data);
        } else {
            list.push(key, data);
        }
    }

    /**
     * Load only the three buckets that are currently being written, so a restart
     * continues their counts. Full history is loaded on demand for charts only.
     * @param {number} minutelyKey Current minute bucket
     * @param {number} hourlyKey Current hour bucket
     * @param {number} dailyKey Current day bucket
     * @returns {Promise<void>}
     */
    async ensureCurrentBuckets(minutelyKey, hourlyKey, dailyKey) {
        if (this.currentBucketsLoaded || this.historyLoaded) {
            return;
        }
        this.currentBucketsLoaded = true;

        const [minutely, hourly, daily] = await Promise.all([
            R.findOne("stat_minutely", " monitor_id = ? AND timestamp = ? ", [this.monitorID, minutelyKey]),
            R.findOne("stat_hourly", " monitor_id = ? AND timestamp = ? ", [this.monitorID, hourlyKey]),
            R.findOne("stat_daily", " monitor_id = ? AND timestamp = ? ", [this.monitorID, dailyKey]),
        ]);

        this.applyStatBean(this.minutelyUptimeDataList, minutelyKey, minutely);
        this.applyStatBean(this.hourlyUptimeDataList, hourlyKey, hourly);
        this.applyStatBean(this.dailyUptimeDataList, dailyKey, daily);
    }

    /**
     * Copy a stored stat row into an in-memory bucket
     * @param {object} list Bucket list
     * @param {number} key Bucket timestamp
     * @param {import("redbean-node").Bean | null} bean Stored stat row
     * @returns {void}
     */
    applyStatBean(list, key, bean) {
        const data = list[key];
        if (!bean || !data) {
            return;
        }
        Object.assign(data, {
            up: bean.up,
            down: bean.down,
            avgPing: bean.ping,
            minPing: bean.pingMin,
            maxPing: bean.pingMax,
            ...(bean.extras != null ? JSON.parse(bean.extras) : {}),
        });
    }

    /**
     * Insert or update one stat row without going through redbean beans
     * @param {string} table stat table name
     * @param {number} timestamp Bucket timestamp
     * @param {object} data Aggregated uptime data
     * @returns {Promise<void>}
     */
    async upsertStat(table, timestamp, data) {
        const { up, down, avgPing, minPing, maxPing, ...extras } = data;
        const row = {
            monitor_id: this.monitorID,
            timestamp,
            up,
            down,
            ping: avgPing,
            ping_min: minPing,
            ping_max: maxPing,
        };
        const mergeColumns = ["up", "down", "ping", "ping_min", "ping_max"];
        if (Object.keys(extras).length > 0) {
            row.extras = JSON.stringify(extras);
            mergeColumns.push("extras");
        }
        await R.knex(table).insert(row).onConflict(["monitor_id", "timestamp"]).merge(mergeColumns);
    }

    /**
     * Convert timestamp to minutely key
     * @param {dayjs.Dayjs} date The heartbeat date
     * @param {boolean} createIfMissing Whether to create a missing bucket, defaults to true
     * @returns {number} Timestamp
     */
    getMinutelyKey(date, createIfMissing = true) {
        // Truncate value to minutes (e.g. 2021-01-01 12:34:56 -> 2021-01-01 12:34:00)
        date = date.startOf("minute");

        // Convert to timestamp in second
        let divisionKey = date.unix();

        if (createIfMissing && !(divisionKey in this.minutelyUptimeDataList)) {
            this.minutelyUptimeDataList.push(divisionKey, {
                up: 0,
                down: 0,
                avgPing: 0,
                minPing: 0,
                maxPing: 0,
            });
        }

        return divisionKey;
    }

    /**
     * Convert timestamp to hourly key
     * @param {dayjs.Dayjs} date The heartbeat date
     * @param {boolean} createIfMissing Whether to create a missing bucket, defaults to true
     * @returns {number} Timestamp
     */
    getHourlyKey(date, createIfMissing = true) {
        // Truncate value to hours (e.g. 2021-01-01 12:34:56 -> 2021-01-01 12:00:00)
        date = date.startOf("hour");

        // Convert to timestamp in second
        let divisionKey = date.unix();

        if (createIfMissing && !(divisionKey in this.hourlyUptimeDataList)) {
            this.hourlyUptimeDataList.push(divisionKey, {
                up: 0,
                down: 0,
                avgPing: 0,
                minPing: 0,
                maxPing: 0,
            });
        }

        return divisionKey;
    }

    /**
     * Convert timestamp to daily key
     * @param {dayjs.Dayjs} date The heartbeat date
     * @param {boolean} createIfMissing Whether to create a missing bucket, defaults to true
     * @returns {number} Timestamp
     */
    getDailyKey(date, createIfMissing = true) {
        // Truncate value to start of day (e.g. 2021-01-01 12:34:56 -> 2021-01-01 00:00:00)
        // Considering if the user keep changing could affect the calculation, so use UTC time to avoid this problem.
        date = date.utc().startOf("day");
        let dailyKey = date.unix();

        if (createIfMissing && !this.dailyUptimeDataList[dailyKey]) {
            this.dailyUptimeDataList.push(dailyKey, {
                up: 0,
                down: 0,
                avgPing: 0,
                minPing: 0,
                maxPing: 0,
            });
        }

        return dailyKey;
    }

    /**
     * Convert timestamp to key
     * @param {dayjs.Dayjs} datetime Datetime
     * @param {"day" | "hour" | "minute"} type the type of data which is expected to be returned
     * @returns {number} Timestamp
     * @throws {Error} If the type is invalid
     */
    getKey(datetime, type) {
        switch (type) {
            case "day":
                return this.getDailyKey(datetime);
            case "hour":
                return this.getHourlyKey(datetime);
            case "minute":
                return this.getMinutelyKey(datetime);
            default:
                throw new Error("Invalid type");
        }
    }

    /**
     * Flat status to UP or DOWN
     * @param {number} status the status which should be turned into a flat status
     * @returns {UP|DOWN|PENDING} The flat status
     * @throws {Error} Invalid status
     */
    flatStatus(status) {
        switch (status) {
            case UP:
            case MAINTENANCE:
                return UP;
            case DOWN:
            case PENDING:
                return DOWN;
        }
        throw new Error("Invalid status");
    }

    /**
     * @param {number} num the number of data points which are expected to be returned
     * @param {"day" | "hour" | "minute"} type the type of data which is expected to be returned
     * @returns {UptimeDataResult} UptimeDataResult
     * @throws {Error} The maximum number of minutes greater than 1440
     */
    getData(num, type = "day") {
        if (type === "hour" && num > 24 * 30) {
            throw new Error("The maximum number of hours is 720");
        }
        if (type === "minute" && num > 24 * 60) {
            throw new Error("The maximum number of minutes is 1440");
        }
        if (type === "day" && num > 365) {
            throw new Error("The maximum number of days is 365");
        }
        // Get the current time period key based on the type
        let key = this.getKey(this.getCurrentDate(), type);

        let total = {
            up: 0,
            down: 0,
        };

        let totalPing = 0;
        let endTimestamp;

        // Get the earliest timestamp of the required period based on the type
        switch (type) {
            case "day":
                endTimestamp = key - 86400 * (num - 1);
                break;
            case "hour":
                endTimestamp = key - 3600 * (num - 1);
                break;
            case "minute":
                endTimestamp = key - 60 * (num - 1);
                break;
            default:
                throw new Error("Invalid type");
        }

        // Sum up all data in the specified time range
        while (key >= endTimestamp) {
            let data;

            switch (type) {
                case "day":
                    data = this.dailyUptimeDataList[key];
                    break;
                case "hour":
                    data = this.hourlyUptimeDataList[key];
                    break;
                case "minute":
                    data = this.minutelyUptimeDataList[key];
                    break;
                default:
                    throw new Error("Invalid type");
            }

            if (data) {
                total.up += data.up;
                total.down += data.down;
                totalPing += data.avgPing * data.up;
            }

            // Set key to the previous time period
            switch (type) {
                case "day":
                    key -= 86400;
                    break;
                case "hour":
                    key -= 3600;
                    break;
                case "minute":
                    key -= 60;
                    break;
                default:
                    throw new Error("Invalid type");
            }
        }

        // If there is no data in the previous time ranges, use the last data?
        if (total.up === 0 && total.down === 0) {
            switch (type) {
                case "day":
                    if (this.lastDailyUptimeData) {
                        total = this.lastDailyUptimeData;
                        totalPing = total.avgPing * total.up;
                    } else {
                        return new UptimeDataResult();
                    }
                    break;
                case "hour":
                    if (this.lastHourlyUptimeData) {
                        total = this.lastHourlyUptimeData;
                        totalPing = total.avgPing * total.up;
                    } else {
                        return new UptimeDataResult();
                    }
                    break;
                case "minute":
                    if (this.lastUptimeData) {
                        total = this.lastUptimeData;
                        totalPing = total.avgPing * total.up;
                    } else {
                        return new UptimeDataResult();
                    }
                    break;
                default:
                    throw new Error("Invalid type");
            }
        }

        return UptimeDataResult.fromTotals(total.up, total.down, totalPing);
    }

    /**
     * Get data in form of an array
     * @param {number} num the number of data points which are expected to be returned
     * @param {"day" | "hour" | "minute"} type the type of data which is expected to be returned
     * @returns {Array<object>} uptime data
     * @throws {Error} The maximum number of minutes greater than 1440
     */
    getDataArray(num, type = "day") {
        if (type === "hour" && num > 24 * 30) {
            throw new Error("The maximum number of hours is 720");
        }
        if (type === "minute" && num > 24 * 60) {
            throw new Error("The maximum number of minutes is 1440");
        }

        // Get the current time period key based on the type
        let key = this.getKey(this.getCurrentDate(), type);

        let result = [];

        let endTimestamp;

        // Get the earliest timestamp of the required period based on the type
        switch (type) {
            case "day":
                endTimestamp = key - 86400 * (num - 1);
                break;
            case "hour":
                endTimestamp = key - 3600 * (num - 1);
                break;
            case "minute":
                endTimestamp = key - 60 * (num - 1);
                break;
            default:
                throw new Error("Invalid type");
        }

        // Get datapoints in the specified time range
        while (key >= endTimestamp) {
            let data;

            switch (type) {
                case "day":
                    data = this.dailyUptimeDataList[key];
                    break;
                case "hour":
                    data = this.hourlyUptimeDataList[key];
                    break;
                case "minute":
                    data = this.minutelyUptimeDataList[key];
                    break;
                default:
                    throw new Error("Invalid type");
            }

            if (data) {
                data.timestamp = key;
                result.push(data);
            }

            // Set key to the previous time period
            switch (type) {
                case "day":
                    key -= 86400;
                    break;
                case "hour":
                    key -= 3600;
                    break;
                case "minute":
                    key -= 60;
                    break;
                default:
                    throw new Error("Invalid type");
            }
        }

        return result;
    }

    /**
     * Get the uptime data for given duration.
     * @param {string} duration  A string with a number and a unit (m,h,d,w,M,y), such as 24h, 30d, 1y.
     * @returns {UptimeDataResult} UptimeDataResult
     * @throws {Error} Invalid duration / Unsupported unit
     */
    getDataByDuration(duration) {
        const durationNumStr = duration.slice(0, -1);

        if (!/^[0-9]+$/.test(durationNumStr)) {
            throw new Error(`Invalid duration: ${duration}`);
        }
        const num = Number(durationNumStr);
        const unit = duration.slice(-1);

        switch (unit) {
            case "m":
                return this.getData(num, "minute");
            case "h":
                return this.getData(num, "hour");
            case "d":
                return this.getData(num, "day");
            case "w":
                return this.getData(7 * num, "day");
            case "M":
                return this.getData(30 * num, "day");
            case "y":
                return this.getData(365 * num, "day");
            default:
                throw new Error(`Unsupported unit (${unit}) for badge duration ${duration}`);
        }
    }

    /**
     * 1440 = 24 * 60mins
     * @returns {UptimeDataResult} UptimeDataResult
     */
    get24Hour() {
        return this.getData(1440, "minute");
    }

    /**
     * @returns {UptimeDataResult} UptimeDataResult
     */
    get7Day() {
        return this.getData(168, "hour");
    }

    /**
     * @returns {UptimeDataResult} UptimeDataResult
     */
    get30Day() {
        return this.getData(30);
    }

    /**
     * @returns {UptimeDataResult} UptimeDataResult
     */
    get1Year() {
        return this.getData(365);
    }

    /**
     * @returns {dayjs.Dayjs} Current datetime in UTC
     */
    getCurrentDate() {
        return dayjs.utc();
    }

    /**
     * For migration purposes.
     * @param {boolean} value Migration mode on/off
```

(Omitidos: `setMigrationMode`, `clearStatistics`, `clearAllStatistics`, linhas 814-847.)

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/uptime-calculator.js#L848-L878 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)

class UptimeDataResult {
    /**
     * @type {number} Uptime
     */
    uptime = 0;

    /**
     * @type {number} Average ping
     */
    avgPing = null;

    /**
     * Build a result from raw up/down/ping sums
     * @param {number} up Up count
     * @param {number} down Down count
     * @param {number} pingSum Sum of ping * up, defaults to 0
     * @returns {UptimeDataResult} Result
     */
    static fromTotals(up, down, pingSum = 0) {
        const result = new UptimeDataResult();
        result.uptime = up + down === 0 ? 0 : up / (up + down);
        result.avgPing = up === 0 ? null : pingSum / up;
        return result;
    }
}

module.exports = {
    UptimeCalculator,
    UptimeDataResult,
};
```

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/utils/limit-queue.js#L1-L46 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
const { ArrayWithKey } = require("./array-with-key");

/**
 * Limit Queue
 * The first element will be removed when the length exceeds the limit
 */
class LimitQueue extends ArrayWithKey {
    /**
     * The limit of the queue after which the first element will be removed
     * @private
     * @type {number}
     */
    __limit;
    /**
     * The callback function when the queue exceeds the limit
     * @private
     * @callback onExceedCallback
     * @param {{key:K,value:V}|nul} item
     */
    __onExceed = null;

    /**
     * @param {number} limit The limit of the queue after which the first element will be removed
     */
    constructor(limit) {
        super();
        this.__limit = limit;
    }

    /**
     * @inheritDoc
     */
    push(key, value) {
        super.push(key, value);
        if (this.length() > this.__limit) {
            let item = this.shift();
            if (this.__onExceed) {
                this.__onExceed(item);
            }
        }
    }
}

module.exports = {
    LimitQueue,
};
```

`ArrayWithKey` (base da `LimitQueue`; 85 linhas: um objeto com chaves + um array com a ordem das chaves, com `push(key, value)`, `pop()`, `getLastKey()`, `shift()`, `length()`, `last()`): https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/utils/array-with-key.js#L1-L85 . Em Node puro dá para trocar por um `Map` (que mantém ordem de inserção) e apagar a primeira chave quando passar do limite.

Esquema original das tabelas (knex; as colunas `ping_min`, `ping_max`, `extras` e a tabela `stat_hourly` vieram em
migrações seguintes, `db/knex_migrations/2023-12-2*-*.js` e `2024-01-22-0000-stats-extras.js`):

https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/db/knex_migrations/2023-08-16-0000-create-uptime.js#L1-L39 — `stat_minutely`/`stat_daily(id, monitor_id → monitor ON DELETE CASCADE, timestamp INTEGER (unix, arredondado para minuto/dia), ping FLOAT (média), up SMALLINT, down SMALLINT, UNIQUE(monitor_id, timestamp))`.

**Como importar.**
1. SQLite: `CREATE TABLE IF NOT EXISTS sitemon_stat_min(alvo_id, ts INTEGER, up, down, ping, ping_min, ping_max,
   UNIQUE(alvo_id, ts))` (idem `_hora`, `_dia`) e `INSERT ... ON CONFLICT(alvo_id, ts) DO UPDATE SET ...`
   (`better-sqlite3`/`node:sqlite` suportam).
2. **Dia em horário de Brasília**, não UTC (regra do Patrimônio): trocar `date.utc().startOf("day")` por início do dia em
   `America/Sao_Paulo` (sem horário de verão desde 2019, então `-03:00` fixo funciona, mas use o fuso por nome).
3. Serve também para **o ping que a mãe já faz a cada 15 s** em equipamentos sem agente: dá "disponibilidade do mês"
   por equipamento no relatório PDF sem guardar todos os pings.
4. Em processo com várias empresas, a lista estática `UptimeCalculator.list` é por processo — ok com o processo filho
   por empresa.
5. **Testes:** o projeto usa `UptimeCalculator.currentDate` para "viajar no tempo" (`TEST_BACKEND`); fazer o mesmo:
   1.440 beats UP + 1 DOWN = 99,93 %; virada de hora e de dia; reinício no meio do minuto (continua do banco).

**Esforço:** médio.

### 5. Janelas de manutenção

**O que faz e como faz.** Estratégias: `manual` (ligado até desligar), `single` (data início/fim), `recurring-interval`
(a cada N dias numa hora), `recurring-weekday` (dias da semana), `recurring-day-of-month` (dias do mês; "último dia" =
`L`), `cron` (expressão + duração). Gera uma expressão cron, agenda com `croner` (com fuso horário) e, quando dispara,
marca `under-maintenance` por `duration` segundos. Ao reiniciar o servidor, `getRunningTimeslot` verifica se "agora"
está dentro de uma janela iniciada antes e continua o tempo que falta. Monitores ligados à manutenção (e filhos de grupos
ligados) ficam `MAINTENANCE`: não avisam e contam como UP no uptime.

**Dependências.** `croner` (MIT), `dayjs` + plugin `timezone`.

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/maintenance.js#L207-L504 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
    /**
     * Run the cron
     * @param {boolean} throwError Should an error be thrown on failure
     * @returns {Promise<void>}
     */
    async run(throwError = false) {
        if (this.beanMeta.job) {
            log.debug("maintenance", "Maintenance is already running, stop it first. id: " + this.id);
            this.stop();
        }

        log.debug("maintenance", "Run maintenance id: " + this.id);

        // 1.21.2 migration
        if (!this.cron) {
            await this.generateCron();
            if (!this.timezone) {
                this.timezone = "UTC";
            }
            if (this.cron) {
                await R.store(this);
            }
        }

        if (this.strategy === "manual") {
            // Do nothing, because it is controlled by the user
        } else if (this.strategy === "single") {
            this.beanMeta.job = new Cron(this.start_date, { timezone: await this.getTimezone() }, () => {
                log.info("maintenance", "Maintenance id: " + this.id + " is under maintenance now");
                UptimeKumaServer.getInstance().sendMaintenanceListToDashboard();
                apicache.clear();
            });
        } else if (this.cron != null) {
            let current = dayjs();

            // Here should be cron or recurring
            try {
                this.beanMeta.status = "scheduled";

                let startEvent = async (customDuration = 0) => {
                    log.info("maintenance", "Maintenance id: " + this.id + " is under maintenance now");

                    this.beanMeta.status = "under-maintenance";
                    clearTimeout(this.beanMeta.durationTimeout);

                    let duration = this.inferDuration(customDuration);

                    UptimeKumaServer.getInstance().sendMaintenanceListToDashboard();

                    this.beanMeta.durationTimeout = setTimeout(() => {
                        // End of maintenance for this timeslot
                        this.beanMeta.status = "scheduled";
                        UptimeKumaServer.getInstance().sendMaintenanceListToDashboard();
                    }, duration);

                    // Set last start date to current time
                    this.last_start_date = current.utc().format(SQL_DATETIME_FORMAT);
                    await R.store(this);
                };

                // Create Cron
                if (this.strategy === "recurring-interval") {
                    // For recurring-interval, Croner needs to have interval and startAt
                    const startDate = dayjs(this.startDate);
                    const [hour, minute] = this.startTime.split(":");
                    const startDateTime = startDate.hour(hour).minute(minute);

                    // Fix #6118, since the startDateTime is optional, it will throw error if the date is null when using toISOString()
                    let startAt = undefined;
                    try {
                        startAt = startDateTime.toISOString();
                    } catch (_) {}

                    this.beanMeta.job = new Cron(
                        this.cron,
                        {
                            timezone: await this.getTimezone(),
                            startAt,
                        },
                        () => {
                            if (!this.lastStartDate || this.interval_day === 1) {
                                return startEvent();
                            }

                            // If last start date is set, it means the maintenance has been started before
                            let lastStartDate = dayjs(this.lastStartDate).subtract(1.1, "hour"); // Subtract 1.1 hour to avoid issues with timezone differences

                            // Check if the interval is enough
                            if (current.diff(lastStartDate, "day") < this.interval_day) {
                                log.debug(
                                    "maintenance",
                                    "Maintenance id: " + this.id + " is still in the window, skipping start event"
                                );
                                return;
                            }

                            log.debug(
                                "maintenance",
                                "Maintenance id: " + this.id + " is not in the window, starting event"
                            );
                            return startEvent();
                        }
                    );
                } else {
                    this.beanMeta.job = new Cron(
                        this.cron,
                        {
                            timezone: await this.getTimezone(),
                        },
                        startEvent
                    );
                }

                // Continue if the maintenance is still in the window
                let runningTimeslot = this.getRunningTimeslot();

                if (runningTimeslot) {
                    let duration = dayjs(runningTimeslot.endDate).diff(current, "second") * 1000;
                    log.debug("maintenance", "Maintenance id: " + this.id + " Remaining duration: " + duration + "ms");
                    startEvent(duration);
                }
            } catch (e) {
                log.error("maintenance", "Error in maintenance id: " + this.id);
                log.error("maintenance", "Cron: " + this.cron);
                log.error("maintenance", e);

                if (throwError) {
                    throw e;
                }
            }
        } else {
            log.error("maintenance", "Maintenance id: " + this.id + " has no cron");
        }
    }

    /**
     * Get timeslots where maintenance is running
     * @returns {object|null} Maintenance time slot
     */
    getRunningTimeslot() {
        let start = dayjs(this.beanMeta.job.nextRun(dayjs().add(-this.duration, "second").toDate()));
        let end = start.add(this.duration, "second");
        let current = dayjs();

        if (current.isAfter(start) && current.isBefore(end)) {
            return {
                startDate: start.toISOString(),
                endDate: end.toISOString(),
            };
        } else {
            return null;
        }
    }

    /**
     * Calculate the maintenance duration
     * @param {number} customDuration - The custom duration in milliseconds.
     * @returns {number} The inferred duration in milliseconds.
     */
    inferDuration(customDuration) {
        // Check if duration is still in the window. If not, use the duration from the current time to the end of the window
        if (customDuration > 0) {
            return customDuration;
        } else if (this.end_date) {
            let d = dayjs(this.end_date).diff(dayjs(), "second");
            if (d < this.duration) {
                return d * 1000;
            }
        }
        return this.duration * 1000;
    }

    /**
     * Stop the maintenance
     * @returns {void}
     */
    stop() {
        if (this.beanMeta.job) {
            this.beanMeta.job.stop();
            delete this.beanMeta.job;
        }
    }

    /**
     * Is this maintenance currently active
     * @returns {Promise<boolean>} The maintenance is active?
     */
    async isUnderMaintenance() {
        return (await this.getStatus()) === "under-maintenance";
    }

    /**
     * Get the timezone of the maintenance
     * @returns {Promise<string>} timezone
     */
    async getTimezone() {
        if (!this.timezone || this.timezone === "SAME_AS_SERVER") {
            return await UptimeKumaServer.getInstance().getTimezone();
        }
        return this.timezone;
    }

    /**
     * Get offset for timezone
     * @returns {Promise<string>} offset
     */
    async getTimezoneOffset() {
        return dayjs.tz(dayjs(), await this.getTimezone()).format("Z");
    }

    /**
     * Get the current status of the maintenance
     * @returns {Promise<string>} Current status
     */
    async getStatus() {
        if (!this.active) {
            return "inactive";
        }

        if (this.strategy === "manual") {
            return "under-maintenance";
        }

        // Check if the maintenance is started
        if (this.start_date && dayjs().isBefore(dayjs.tz(this.start_date, await this.getTimezone()))) {
            return "scheduled";
        }

        // Check if the maintenance is ended
        if (this.end_date && dayjs().isAfter(dayjs.tz(this.end_date, await this.getTimezone()))) {
            return "ended";
        }

        if (this.strategy === "single") {
            return "under-maintenance";
        }

        if (!this.beanMeta.status) {
            return "unknown";
        }

        return this.beanMeta.status;
    }

    /**
     * Generate Cron for recurring maintenance
     * @returns {Promise<void>}
     */
    async generateCron() {
        log.info("maintenance", "Generate cron for maintenance id: " + this.id);

        if (this.strategy === "cron") {
            // Do nothing for cron
        } else if (!this.strategy.startsWith("recurring-")) {
            this.cron = "";
        } else if (this.strategy === "recurring-interval") {
            // For intervals, the pattern is used to check if the execution should be started
            let array = this.start_time.split(":");
            let hour = parseInt(array[0]);
            let minute = parseInt(array[1]);
            this.cron = `${minute} ${hour}  * * *`;
            this.duration = this.calcDuration();
            log.debug("maintenance", "Cron: " + this.cron);
            log.debug("maintenance", "Duration: " + this.duration);
        } else if (this.strategy === "recurring-weekday") {
            let list = this.getDayOfWeekList();
            let array = this.start_time.split(":");
            let hour = parseInt(array[0]);
            let minute = parseInt(array[1]);
            this.cron = minute + " " + hour + " * * " + list.join(",");
            this.duration = this.calcDuration();
        } else if (this.strategy === "recurring-day-of-month") {
            let list = this.getDayOfMonthList();
            let array = this.start_time.split(":");
            let hour = parseInt(array[0]);
            let minute = parseInt(array[1]);

            let dayList = [];

            for (let day of list) {
                if (typeof day === "string" && day.startsWith("lastDay")) {
                    if (day === "lastDay1") {
                        dayList.push("L");
                    }
                    // Unfortunately, lastDay2-4 is not supported by cron
                } else {
                    dayList.push(day);
                }
            }

            // Remove duplicate
            dayList = [...new Set(dayList)];

            this.cron = minute + " " + hour + " " + dayList.join(",") + " * *";
            this.duration = this.calcDuration();
        }
    }
}
```

Verificação "está em manutenção" (inclui o pai):

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/monitor.js#L1666-L1727 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
    /**
     * Get the status of the previous heartbeat
     * @param {number} monitorID ID of monitor to check
     * @returns {Promise<LooseObject<any>>} Previous heartbeat
     */
    static async getPreviousHeartbeat(monitorID) {
        return await R.findOne("heartbeat", " id = (select MAX(id) from heartbeat where monitor_id = ?)", [monitorID]);
    }

    /**
     * Check if monitor is under maintenance. A group's window also covers its children.
     * @param {number} monitorID ID of monitor to check
     * @param {object} snapshot Bulk-loaded state, so a list build needs no per-monitor query, omit for live queries
     * @param {Map<number, number[]>} snapshot.links Monitor id -> maintenance ids
     * @param {Map<number, boolean>} snapshot.active Maintenance id -> running right now
     * @param {Map<number, number|null>} snapshot.parents Monitor id -> parent monitor id
     * @param {Map<number, boolean>} snapshot.cache Memo of the answers for one list build
     * @returns {Promise<boolean>} Is the monitor under maintenance
     */
    static async isUnderMaintenance(monitorID, snapshot = null) {
        if (snapshot) {
            if (snapshot.cache.has(monitorID)) {
                return snapshot.cache.get(monitorID);
            }

            let result = (snapshot.links.get(monitorID) ?? []).some((maintenanceID) =>
                snapshot.active.get(maintenanceID)
            );

            if (!result) {
                const parentID = snapshot.parents.get(monitorID);
                if (parentID != null) {
                    result = await Monitor.isUnderMaintenance(parentID, snapshot);
                }
            }

            snapshot.cache.set(monitorID, result);
            return result;
        }

        const maintenanceIDList = await R.getCol(
            `
            SELECT maintenance_id FROM monitor_maintenance
            WHERE monitor_id = ?
        `,
            [monitorID]
        );

        for (const maintenanceID of maintenanceIDList) {
            const maintenance = await UptimeKumaServer.getInstance().getMaintenance(maintenanceID);
            if (maintenance && (await maintenance.isUnderMaintenance())) {
                return true;
            }
        }

        const parent = await Monitor.getParent(monitorID);
        if (parent != null) {
            return await Monitor.isUnderMaintenance(parent.id);
        }

        return false;
    }
```

**Como importar.** Encaixa bem com **RAT/agenda**: "manutenção programada no cliente X sábado 8h-12h" silencia os alertas
do PMon e dos monitores de site daquele cliente. Tabela `janela_manutencao(cliente_id, estrategia, cron, duracao_s,
inicio, fim, fuso, ativo)` + ligação a itens/alvos. Use `croner` fixado em versão. Armadilha do original: ele mantém
estado em memória (`beanMeta.status`), então com processo filho por empresa cada processo precisa recarregar as janelas
na partida. **Testes:** janela recorrente que cruza meia-noite (`calcDuration` soma 24 h), reinício no meio da janela,
dia 31 em mês de 30 dias.

**Esforço:** médio.

### 6. Tipos de monitor úteis: TCP, ping, DNS, NTP, SNMP

Todos seguem o contrato simples: `check(monitor, heartbeat)` → em sucesso define `heartbeat.status = UP`, `ping` e `msg`;
em falha **lança erro**.

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/monitor-types/monitor-type.js#L1-L40 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
class MonitorType {
    name = undefined;

    /**
     * Whether or not this type supports monitor conditions. Controls UI visibility in monitor form.
     * @type {boolean}
     */
    supportsConditions = false;

    /**
     * Variables supported by this type. e.g. an HTTP type could have a "response_code" variable to test against.
     * This property controls the choices displayed in the monitor edit form.
     * @type {import("../monitor-conditions/variables").ConditionVariable[]}
     */
    conditionVariables = [];

    /**
     * Allows setting any custom status to heartbeat, other than UP.
     * @type {boolean}
     */
    allowCustomStatus = false;

    /**
     * Run the monitoring check on the given monitor
     *
     * Successful cases: Should update heartbeat.status to "up" and set response time.
     * Failure cases: Throw an error with a descriptive message.
     * @param {Monitor} monitor Monitor to check
     * @param {Heartbeat} heartbeat Monitor heartbeat to update
     * @param {UptimeKumaServer} server Uptime Kuma server
     * @returns {Promise<void>}
     */
    async check(monitor, heartbeat, server) {
        throw new Error("You need to override check()");
    }
}

module.exports = {
    MonitorType,
};
```

**TCP** (`tcp-ping`, MIT; 1 tentativa, devolve ms). Para nós: trocar por `net.connect` com timeout (menos uma dependência).

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/monitor-types/tcp.js#L1-L54 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
const { MonitorType } = require("./monitor-type");
const { UP } = require("../../src/util");
const tcpp = require("tcp-ping");

/**
 * Send TCP request to specified hostname and port
 * @param {string} hostname Hostname / address of machine
 * @param {number} port TCP port to test
 * @returns {Promise<number>} Maximum time in ms rounded to nearest integer
 */
const tcping = (hostname, port) => {
    return new Promise((resolve, reject) => {
        tcpp.ping(
            {
                address: hostname,
                port: port,
                attempts: 1,
            },
            (err, data) => {
                if (err) {
                    reject(err);
                }

                if (data.results.length >= 1 && data.results[0].err) {
                    reject(data.results[0].err);
                }

                resolve(Math.round(data.max));
            }
        );
    });
};

class TCPMonitorType extends MonitorType {
    name = "port";

    /**
     * @inheritdoc
     */
    async check(monitor, heartbeat, _server) {
        try {
            const resp = await tcping(monitor.hostname, monitor.port);
            heartbeat.ping = resp;
            heartbeat.msg = `${resp} ms`;
            heartbeat.status = UP;
        } catch {
            throw new Error("Connection failed");
        }
    }
}

module.exports = {
    TCPMonitorType,
};
```

**Ping** (chama o binário `ping` do sistema via módulo embutido `server/modules/ping`, MIT Daniel Zelisko; tenta IPv6 se o
erro vier vazio). No contêiner precisa de `iputils-ping` e `CAP_NET_RAW`.

Código (não copiado aqui por tamanho; a mãe do PMon já pinga): https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/monitor-types/ping.js#L1-L129 — parâmetros: `ping_count` (pacotes), `packetSize`, `timeout` como *deadline* global e `ping_per_request_timeout` por pacote; o resultado é o tempo médio em ms.

**DNS** (`node:dns/promises` `Resolver` com `setServers`, tipos A/AAAA/CNAME/MX/NS/TXT/SOA/SRV/CAA/PTR; guarda o último
resultado e só grava quando muda — útil para **avisar "o registro MX do cliente mudou"**).

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/monitor-types/dns.js#L12-L100 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
class DnsMonitorType extends MonitorType {
    name = "dns";

    supportsConditions = true;

    conditionVariables = [new ConditionVariable("record", defaultStringOperators)];

    /**
     * @inheritdoc
     */
    async check(monitor, heartbeat, _server) {
        let startTime = dayjs().valueOf();
        let dnsMessage = "";

        const resolverServers = await this.resolveDnsResolverServers(monitor.dns_resolve_server);
        let dnsRes = await this.dnsResolve(monitor.hostname, resolverServers, monitor.port, monitor.dns_resolve_type);
        heartbeat.ping = dayjs().valueOf() - startTime;

        const conditions = ConditionExpressionGroup.fromMonitor(monitor);
        let conditionsResult = true;
        const handleConditions = (data) => (conditions ? evaluateExpressionGroup(conditions, data) : true);

        switch (monitor.dns_resolve_type) {
            case "A":
            case "AAAA":
            case "PTR":
                dnsMessage = `Records: ${dnsRes.join(" | ")}`;
                conditionsResult = dnsRes.some((record) => handleConditions({ record }));
                break;

            case "TXT":
                dnsMessage = `Records: ${dnsRes.join(" | ")}`;
                conditionsResult = dnsRes.flat().some((record) => handleConditions({ record }));
                break;

            case "CNAME":
                dnsMessage = dnsRes[0];
                conditionsResult = handleConditions({ record: dnsRes[0] });
                break;

            case "CAA":
                // .filter(Boolean) was added because some CAA records do not contain an issue key, resulting in a blank list item.
                // Hypothetical dnsRes [{ critical: 0, issuewild: 'letsencrypt.org' }, { critical: 0, issue: 'letsencrypt.org' }]
                dnsMessage = `Records: ${dnsRes
                    .map((record) => record.issue)
                    .filter(Boolean)
                    .join(" | ")}`;
                conditionsResult = dnsRes.some((record) => handleConditions({ record: record.issue }));
                break;

            case "MX":
                dnsMessage = dnsRes
                    .map((record) => `Hostname: ${record.exchange} - Priority: ${record.priority}`)
                    .join(" | ");
                conditionsResult = dnsRes.some((record) => handleConditions({ record: record.exchange }));
                break;

            case "NS":
                dnsMessage = `Servers: ${dnsRes.join(" | ")}`;
                conditionsResult = dnsRes.some((record) => handleConditions({ record }));
                break;

            case "SOA":
                dnsMessage = `NS-Name: ${dnsRes.nsname} | Hostmaster: ${dnsRes.hostmaster} | Serial: ${dnsRes.serial} | Refresh: ${dnsRes.refresh} | Retry: ${dnsRes.retry} | Expire: ${dnsRes.expire} | MinTTL: ${dnsRes.minttl}`;
                conditionsResult = handleConditions({ record: dnsRes.nsname });
                break;

            case "SRV":
                dnsMessage = dnsRes
                    .map(
                        (record) =>
                            `Name: ${record.name} | Port: ${record.port} | Priority: ${record.priority} | Weight: ${record.weight}`
                    )
                    .join(" | ");
                conditionsResult = dnsRes.some((record) => handleConditions({ record: record.name }));
                break;
        }

        if (monitor.dns_last_result !== dnsMessage && dnsMessage !== undefined) {
            await R.exec("UPDATE `monitor` SET dns_last_result = ? WHERE id = ? ", [dnsMessage, monitor.id]);
        }

        if (!conditionsResult) {
            throw new Error(dnsMessage);
        }

        heartbeat.msg = dnsMessage;
        heartbeat.status = UP;
    }
```

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/monitor-types/dns.js#L166-L181 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
    /**
     * Resolves a given record using the specified DNS server
     * @param {string} hostname The hostname of the record to lookup
     * @param {string[]} resolverServer Array of DNS server IP addresses to use
     * @param {string} resolverPort Port the DNS server is listening on
     * @param {string} rrtype The type of record to request
     * @returns {Promise<(string[] | object[] | object)>} DNS response
     */
    async dnsResolve(hostname, resolverServer, resolverPort, rrtype) {
        const resolver = new Resolver();
        resolver.setServers(resolverServer.map((server) => `[${server}]:${resolverPort}`));
        if (rrtype === "PTR") {
            return await resolver.reverse(hostname);
        }
        return await resolver.resolve(hostname, rrtype);
    }
```

(`resolveDnsResolverServers`, que aceita nome de host como servidor DNS, está nas linhas 102-164: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/monitor-types/dns.js#L102-L164 .)

**NTP** (pacote de 48 bytes, primeiro byte `0x1B` = LI 0, versão 3, modo cliente; offset = ((T2−T1)+(T3−T4))/2,
atraso = (T4−T1)−(T3−T2); falha se estrato 16, estrato ≥ limite (5), |offset| ≥ 1000 ms ou dispersão ≥ 500 ms). Útil
para conferir o NTP do servidor/controlador de domínio do cliente (relógio errado quebra Kerberos/AD e NFS-e).

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/monitor-types/ntp.js#L1-L202 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
const { MonitorType } = require("./monitor-type");
const { UP } = require("../../src/util");
const dayjs = require("dayjs");
const dgram = require("dgram");
const dns = require("dns");

/**
 * NTP Monitor Type
 * Monitors NTP servers for availability, time accuracy, and quality metrics
 */
class NTPMonitorType extends MonitorType {
    name = "ntp";

    /**
     * @inheritdoc
     */
    async check(monitor, heartbeat, _server) {
        const startTime = dayjs().valueOf();

        if (!monitor.hostname) {
            throw new Error("Hostname is required");
        }

        const port = monitor.port || 123;
        const timeout = (monitor.timeout || 10) * 1000;

        const ntpResult = await this.queryNTP(monitor.hostname, port, timeout);

        heartbeat.ping = dayjs().valueOf() - startTime;

        const { stratum, offset, rootDispersion, refid, roundTripDelay } = ntpResult;

        heartbeat.msg = `Stratum: ${stratum}, RefID: ${refid}, Offset: ${offset.toFixed(3)}ms, Delay: ${roundTripDelay.toFixed(3)}ms, Dispersion: ${rootDispersion.toFixed(3)}ms`;

        if (stratum === 16) {
            throw new Error("NTP server is unsynchronized (stratum 16)");
        }

        const stratumThreshold = monitor.ntp_stratum_threshold || 5;
        if (stratum >= stratumThreshold) {
            throw new Error(`Stratum ${stratum} meets or exceeds threshold ${stratumThreshold}`);
        }

        const offsetThreshold = monitor.ntp_time_offset_threshold || 1000;
        if (Math.abs(offset) >= offsetThreshold) {
            throw new Error(`Time offset ${offset.toFixed(3)}ms exceeds threshold ${offsetThreshold}ms`);
        }

        const dispersionThreshold = monitor.ntp_root_dispersion_threshold || 500;
        if (rootDispersion >= dispersionThreshold) {
            throw new Error(
                `Root dispersion ${rootDispersion.toFixed(3)}ms exceeds threshold ${dispersionThreshold}ms`
            );
        }

        heartbeat.status = UP;
    }

    /**
     * Query an NTP server via UDP
     * @param {string} hostname NTP server hostname or IP
     * @param {number} port NTP server port (usually 123)
     * @param {number} timeout Timeout in milliseconds
     * @returns {Promise<object>} Parsed NTP response data
     */
    queryNTP(hostname, port, timeout) {
        return new Promise((resolve, reject) => {
            let client = null;
            let settled = false;
            let timeoutHandle = null;

            const finish = (fn, value) => {
                if (settled) {
                    return;
                }
                settled = true;
                clearTimeout(timeoutHandle);
                if (client) {
                    client.close();
                }
                fn(value);
            };

            timeoutHandle = setTimeout(() => {
                finish(reject, new Error("NTP request timed out"));
            }, timeout);

            dns.lookup(hostname, (dnsErr, address, family) => {
                if (settled) {
                    return;
                }
                if (dnsErr) {
                    finish(reject, new Error(`DNS lookup failed for ${hostname}: ${dnsErr.message}`));
                    return;
                }

                client = dgram.createSocket(family === 6 ? "udp6" : "udp4");
                const ntpPacket = this.createNTPPacket();

                const NTP_EPOCH_OFFSET_MS = 2208988800000;
                const t1 = Date.now() + NTP_EPOCH_OFFSET_MS;

                client.on("error", (err) => {
                    finish(reject, new Error(`UDP socket error: ${err.message}`));
                });

                client.on("message", (msg) => {
                    const t4 = Date.now() + NTP_EPOCH_OFFSET_MS;
                    try {
                        const result = this.parseNTPResponse(msg, t1, t4);
                        finish(resolve, result);
                    } catch (err) {
                        finish(reject, err);
                    }
                });

                client.send(ntpPacket, 0, ntpPacket.length, port, address, (err) => {
                    if (err) {
                        finish(reject, new Error(`Failed to send NTP request: ${err.message}`));
                    }
                });
            });
        });
    }

    /**
     * Create an NTP version 3 client request packet (48 bytes)
     * Byte 0: LI=0 (no warning), VN=3 (NTPv3), Mode=3 (client) = 0x1B
     * @returns {Buffer} NTP request packet
     */
    createNTPPacket() {
        const packet = Buffer.alloc(48);
        packet[0] = 0x1b;
        return packet;
    }

    /**
     * Parse an NTP response packet and calculate offset/delay
     * @param {Buffer} msg NTP response packet (48+ bytes)
     * @param {number} t1 Client originate timestamp in ms since NTP epoch (1900)
     * @param {number} t4 Client receive timestamp in ms since NTP epoch (1900)
     * @returns {object} Parsed NTP data including stratum, offset, refid, rootDispersion, roundTripDelay
     * @throws {Error} If the packet is shorter than 48 bytes
     */
    parseNTPResponse(msg, t1, t4) {
        if (msg.length < 48) {
            throw new Error(`Invalid NTP response: expected 48+ bytes, got ${msg.length}`);
        }

        const leapIndicator = (msg[0] >> 6) & 0x03;
        const stratum = msg[1];

        // Root dispersion: 32-bit unsigned fixed-point at offset 8, unit = seconds
        const rootDispersionRaw = msg.readUInt32BE(8);
        const rootDispersion = (rootDispersionRaw / 65536) * 1000;

        // Reference ID: ASCII for stratum 0-1, IPv4 address for stratum 2+
        let refid;
        if (stratum <= 1) {
            refid = msg.toString("ascii", 12, 16).replace(/\0/g, "").trim();
        } else {
            refid = `${msg[12]}.${msg[13]}.${msg[14]}.${msg[15]}`;
        }

        // Server receive timestamp (T2) at offset 32
        const t2 = this.readNTPTimestamp(msg, 32);
        // Server transmit timestamp (T3) at offset 40
        const t3 = this.readNTPTimestamp(msg, 40);

        // RFC 5905 offset and delay calculations
        // offset = ((T2 - T1) + (T3 - T4)) / 2
        // delay  = (T4 - T1) - (T3 - T2)
        const offset = (t2 - t1 + (t3 - t4)) / 2;
        const roundTripDelay = t4 - t1 - (t3 - t2);

        return {
            leapIndicator,
            stratum,
            rootDispersion,
            refid,
            offset,
            roundTripDelay,
        };
    }

    /**
     * Read a 64-bit NTP timestamp from a buffer and convert to milliseconds since NTP epoch
     * NTP timestamps are 32 bits of seconds + 32 bits of fractional seconds since 1900-01-01
     * @param {Buffer} buf Packet buffer
     * @param {number} offset Byte offset in the buffer
     * @returns {number} Timestamp in milliseconds since NTP epoch (1900)
     */
    readNTPTimestamp(buf, offset) {
        const seconds = buf.readUInt32BE(offset);
        const fraction = buf.readUInt32BE(offset + 4);
        return seconds * 1000 + (fraction * 1000) / 0x100000000;
    }
}

module.exports = {
    NTPMonitorType,
};
```

Melhorias ao portar o NTP: conferir se o *Originate Timestamp* (bytes 24-31) da resposta é igual ao enviado (evita
resposta falsa/atrasada); tratar *Kiss-o'-Death* (estrato 0 com refid `RATE`/`DENY`); `readNTPTimestamp` perde precisão
abaixo de ~1 µs, irrelevante aqui.

**SNMP** (`net-snmp`, MIT; GET de um OID, v1/v2c com comunidade, v3 só `noAuthNoPriv`; compara o valor com a mesma
lógica do JSON query). A mãe do PMon já faz SNMP em Go; o valor aqui é a **ideia de "alerta por OID com comparação"**
(ex.: `upsBatteryStatus`, temperatura do switch).

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/monitor-types/snmp.js#L1-L89 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
const { MonitorType } = require("./monitor-type");
const { UP, log } = require("../../src/util");
const { evaluateJsonQuery } = require("../jsonata-sandbox");
const snmp = require("net-snmp");

class SNMPMonitorType extends MonitorType {
    name = "snmp";

    /**
     * @inheritdoc
     */
    async check(monitor, heartbeat, _server) {
        let session;
        try {
            const sessionOptions = {
                port: monitor.port || "161",
                retries: monitor.maxretries,
                timeout: monitor.timeout * 1000,
                version: snmp.Version[monitor.snmpVersion],
            };

            if (monitor.snmpVersion === "3") {
                if (!monitor.snmp_v3_username) {
                    throw new Error("SNMPv3 username is required");
                }
                // SNMPv3 currently defaults to noAuthNoPriv.
                // Supporting authNoPriv / authPriv requires additional inputs
                // (auth/priv protocols, passwords), validation, secure storage,
                // and database migrations, which is intentionally left for
                // a follow-up PR to keep this change scoped.
                sessionOptions.securityLevel = snmp.SecurityLevel.noAuthNoPriv;
                sessionOptions.username = monitor.snmp_v3_username;
                session = snmp.createV3Session(monitor.hostname, monitor.snmp_v3_username, sessionOptions);
            } else {
                session = snmp.createSession(monitor.hostname, monitor.radiusPassword, sessionOptions);
            }

            // Handle errors during session creation
            session.on("error", (error) => {
                throw new Error(`Error creating SNMP session: ${error.message}`);
            });

            const varbinds = await new Promise((resolve, reject) => {
                session.get([monitor.snmpOid], (error, varbinds) => {
                    error ? reject(error) : resolve(varbinds);
                });
            });
            log.debug(
                this.name,
                `SNMP: Received varbinds (Type: ${snmp.ObjectType[varbinds[0].type]} Value: ${varbinds[0].value})`
            );

            if (varbinds.length === 0) {
                throw new Error(`No varbinds returned from SNMP session (OID: ${monitor.snmpOid})`);
            }

            if (varbinds[0].type === snmp.ObjectType.NoSuchInstance) {
                throw new Error(`The SNMP query returned that no instance exists for OID ${monitor.snmpOid}`);
            }

            // We restrict querying to one OID per monitor, therefore `varbinds[0]` will always contain the value we're interested in.
            const value = varbinds[0].value;

            const { status, response } = await evaluateJsonQuery(
                value,
                monitor.jsonPath,
                monitor.jsonPathOperator,
                monitor.expectedValue
            );

            if (status) {
                heartbeat.status = UP;
                heartbeat.msg = `JSON query passes (comparing ${response} ${monitor.jsonPathOperator} ${monitor.expectedValue})`;
            } else {
                throw new Error(
                    `JSON query does not pass (comparing ${response} ${monitor.jsonPathOperator} ${monitor.expectedValue})`
                );
            }
        } finally {
            if (session) {
                session.close();
            }
        }
    }
}

module.exports = {
    SNMPMonitorType,
};
```

Defeitos do SNMP original: lê `varbinds[0]` **antes** de conferir se a lista está vazia; o `throw` dentro de
`session.on("error")` vira exceção não tratada (pode derrubar o processo); a comunidade é guardada no campo
`radiusPassword` (reaproveitamento estranho). Corrigir ao portar.

**Comparação do JSON query** (usada pelo HTTP JSON e pelo SNMP):

(O sandbox `jsonataSandbox`, linhas 1-53, roda o JSONata dentro de `node:vm` — https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/jsonata-sandbox.js#L1-L53 .)

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/jsonata-sandbox.js#L55-L142 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
/**
 * Evaluate a JSON query expression against the provided data.
 * @param {any} data The data to evaluate the JSON query against.
 * @param {string} jsonPath The JSON path or custom JSON query expression.
 * @param {string} jsonPathOperator The operator to use for comparison.
 * @param {any} expectedValue The expected value to compare against.
 * @returns {Promise<object>} An object containing the status and the evaluation result.
 * @throws Error if the evaluation returns undefined.
 */
async function evaluateJsonQuery(data, jsonPath, jsonPathOperator, expectedValue) {
    // Attempt to parse data as JSON; if unsuccessful, handle based on data type.
    let response;
    try {
        response = JSON.parse(data);
    } catch {
        response =
            (typeof data === "object" || typeof data === "number") && !Buffer.isBuffer(data) ? data : data.toString();
    }

    try {
        // If a JSON path is provided, pre-evaluate the data using it.
        response = jsonPath ? await jsonataSandbox(jsonPath, response) : response;

        if (response === null || response === undefined) {
            throw new Error("Empty or undefined response. Check query syntax and response structure");
        }

        // Check for arrays: JSONata filter expressions like .[predicate] always return arrays
        if (Array.isArray(response)) {
            const responseStr = JSON.stringify(response);
            const truncatedResponse = responseStr.length > 25 ? responseStr.substring(0, 25) + "...]" : responseStr;
            throw new Error(
                "JSON query returned the array " +
                    truncatedResponse +
                    ", but a primitive value is required. " +
                    "Modify your query to return a single value via [0] to get the first element or use an aggregation like $count(), $sum() or $boolean()."
            );
        }

        if (typeof response === "object" || response instanceof Date || typeof response === "function") {
            throw new Error(
                `The post-JSON query evaluated response from the server is of type ${typeof response}, which cannot be directly compared to the expected value`
            );
        }

        // Perform the comparison logic using the chosen operator
        let jsonQueryExpression;
        switch (jsonPathOperator) {
            case ">":
            case ">=":
            case "<":
            case "<=":
                jsonQueryExpression = `$number($.value) ${jsonPathOperator} $number($.expected)`;
                break;
            case "!=":
                jsonQueryExpression = "$.value != $.expected";
                break;
            case "==":
                jsonQueryExpression = "$.value = $.expected";
                break;
            case "contains":
                jsonQueryExpression = "$contains($.value, $.expected)";
                break;
            default:
                throw new Error(`Invalid condition ${jsonPathOperator}`);
        }

        // Evaluate the JSON Query Expression
        const status = await jsonataSandbox(jsonQueryExpression, {
            value: response.toString(),
            expected: expectedValue.toString(),
        });

        if (status === undefined) {
            throw new Error(
                "Query evaluation returned undefined. Check query syntax and the structure of the response data"
            );
        }

        return {
            status, // The evaluation of the json query
            response, // The response from the server or result from initial json-query evaluation
        };
    } catch (err) {
        response = JSON.stringify(response); // Ensure the response is treated as a string for the console
        response = response && response.length > 50 ? `${response.substring(0, 100)}… (truncated)` : response; // Truncate long responses to the console
        throw new Error(`Error evaluating JSON query: ${err.message}. Response from server was: ${response}`);
    }
```

**Atenção:** `node:vm` **não é fronteira de segurança** (a própria documentação do Node diz isso). Se a expressão vier
de usuário de empresa, prefira operadores fixos (`==`, `!=`, `>`, `<`, `contém`) sobre um caminho simples
(`dados.status`) e **não** execute JSONata arbitrária; ou rode no processo isolado como a nossa guarda de arquivos.

**Esforço (os cinco):** pequeno cada.

### 7. Página de status pública

**O que faz e como faz.** Página por `slug` (`/status/<slug>`) com título, descrição, ícone, grupos públicos de monitores,
incidentes fixados, manutenções ativas, rodapé/CSS próprios e domínio próprio. Os dados vêm de duas rotas JSON com cache
(5 min a configuração, 1 min os beats): `/api/status-page/<slug>` e `/api/status-page/heartbeat/<slug>` (últimos 100 beats
por monitor + uptime 24 h). O beat público **esconde a mensagem de erro** (`msg: ""`). Estado geral: todos UP = "Todos os
sistemas operacionais"; algum fora = "Parcialmente degradado"; nenhum UP = "Degradado"; manutenção prevalece. Também
gera RSS dos que estão fora.

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/status_page.js#L213-L240 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)

    /**
     * @param {heartbeats} heartbeats from getRSSPageData
     * @returns {number} status_page constant from util.ts
     */
    static overallStatus(heartbeats) {
        if (heartbeats.length === 0) {
            return -1;
        }

        let status = STATUS_PAGE_ALL_UP;
        let hasUp = false;

        for (let beat of heartbeats) {
            if (beat.status === MAINTENANCE) {
                return STATUS_PAGE_MAINTENANCE;
            } else if (beat.status === UP) {
                hasUp = true;
            } else {
                status = STATUS_PAGE_PARTIAL_DOWN;
            }
        }

        if (!hasUp) {
            status = STATUS_PAGE_ALL_DOWN;
        }

        return status;
```

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/status_page.js#L309-L346 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
    /**
     * Get all status page data in one call
     * @param {StatusPage} statusPage Status page to get data for
     * @returns {object} Status page data
     */
    static async getStatusPageData(statusPage) {
        const config = await statusPage.toPublicJSON();

        // All active incidents
        let incidents = await R.find(
            "incident",
            "pin = 1 AND active = 1 AND status_page_id = ? ORDER BY created_date DESC",
            [statusPage.id]
        );
        incidents = incidents.map((i) => i.toPublicJSON());

        let maintenanceList = await StatusPage.getMaintenanceList(statusPage.id);

        // Public Group List
        const publicGroupList = [];
        const showTags = !!statusPage.show_tags;

        const list = await R.find("group", "public = 1 AND status_page_id = ? ORDER BY weight", [statusPage.id]);

        for (let groupBean of list) {
            let monitorGroup = await groupBean.toPublicJSON(showTags, config?.showCertificateExpiry);
            publicGroupList.push(monitorGroup);
        }

        // Response
        return {
            config,
            incidents,
            publicGroupList,
            maintenanceList,
        };
    }

```

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/routers/status-page-router.js#L38-L112 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
// Status page config, incident, monitor list
router.get("/api/status-page/:slug", cache("5 minutes"), async (request, response) => {
    allowDevAllOrigin(response);
    let slug = request.params.slug;
    slug = slug.toLowerCase();

    try {
        // Get Status Page
        let statusPage = await R.findOne("status_page", " slug = ? ", [slug]);

        if (!statusPage) {
            sendHttpError(response, "Status Page Not Found");
            return null;
        }

        let statusPageData = await StatusPage.getStatusPageData(statusPage);

        // Response
        response.json(statusPageData);
    } catch (error) {
        sendHttpError(response, error.message);
    }
});

// Status Page Polling Data
// Can fetch only if published
router.get("/api/status-page/heartbeat/:slug", cache("1 minutes"), async (request, response) => {
    allowDevAllOrigin(response);

    try {
        let heartbeatList = {};
        let uptimeList = {};

        let slug = request.params.slug;
        slug = slug.toLowerCase();
        let statusPageID = await StatusPage.slugToID(slug);

        let monitorIDList = await R.getCol(
            `
            SELECT monitor_group.monitor_id FROM monitor_group, \`group\`
            WHERE monitor_group.group_id = \`group\`.id
            AND public = 1
            AND \`group\`.status_page_id = ?
        `,
            [statusPageID]
        );

        for (let monitorID of monitorIDList) {
            let list = await R.getAll(
                `
                    SELECT * FROM heartbeat
                    WHERE monitor_id = ?
                    ORDER BY time DESC
                    LIMIT 100
            `,
                [monitorID]
            );

            list = R.convertToBeans("heartbeat", list);
            heartbeatList[monitorID] = list.reverse().map((row) => row.toPublicJSON());

            const uptimeCalculator = await UptimeCalculator.getUptimeCalculator(monitorID);
            await uptimeCalculator.ensureHistoryLoaded();
            uptimeList[`${monitorID}_24`] = uptimeCalculator.get24Hour().uptime;
        }

        response.json({
            heartbeatList,
            uptimeList,
        });
    } catch (error) {
        sendHttpError(response, error.message);
    }
});

```

```js
// Origem: https://github.com/louislam/uptime-kuma/blob/ddbf68609cb76b0f85736ccbcf5683a2e4b9b442/server/model/heartbeat.js#L15-L26 — Copyright (c) 2021 Louis Lam — Licença MIT (ver licencas/02-uptime-kuma-LICENSE.txt)
     * Return an object that ready to parse to JSON for public
     * Only show necessary data to public
     * @returns {object} Object ready to parse
     */
    toPublicJSON() {
        return {
            status: this.status,
            time: this.time,
            msg: "", // Hide for public
            ping: this.ping,
        };
    }
```

**Como importar.**
1. Página `public/status.html` + rota pública `GET /status/:token` (token longo aleatório por cliente, não um slug
   adivinhável), sem login, com `Cache-Control: max-age=60`.
2. **Lição do original:** o comentário da rota de beats diz "só se publicada", mas o código **não confere** `published`
   — qualquer slug existente devolve os beats. Na nossa, conferir `publicada = 1` e devolver 404 igual para "não existe" e
   "não publicada".
3. Expor só nome amigável, estado, % e a barra; **nunca** IP, hostname, mensagem de erro, nome de máquina do cliente.
4. Passa pela proteção do Cloudflare e pelo nosso CSP (sem CSS livre do usuário: o `custom_css` do original é um vetor
   de injeção; não copiar esse recurso).
5. Incidentes: reaproveitar os "avisos" (`avisos.js`) com um campo "mostrar na página de status".
6. **Testes:** página não publicada = 404; JSON público sem campos internos; mudar estado reflete em ≤ 60 s.

**Esforço:** médio.

## Avisos

- Licença MIT: manter o cabeçalho de origem e `licencas/02-uptime-kuma-LICENSE.txt` junto do código portado.
- `extra/rdap-dns.json` é uma cópia do arquivo público da IANA (sem restrição de uso), mas fica desatualizado: baixar o
  original semanalmente.
- O provedor "Evolution" (WhatsApp) e outros provedores de notificação usam APIs de terceiros com termos próprios; não
  copiar sem ler os termos (não precisamos, já temos ntfy/push).
- O código é feito para um único administrador: **não tem isolamento entre clientes nem proteção SSRF**; tudo isso
  precisa ser acrescentado no Patrimônio (empresas, permissões por módulo, `req.company`).
- `json-query` executa JSONata dentro de `node:vm` — não é sandbox de verdade.
- O `main` está em 3.0 beta; se for portar algo que mude entre versões, conferir na tag estável 2.x.
