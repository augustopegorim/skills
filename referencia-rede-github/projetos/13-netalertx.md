# 13 · NetAlertX (netalertx/NetAlertX)

| Campo | Valor |
|---|---|
| Link | https://github.com/netalertx/NetAlertX |
| Estrelas | ~7.470 (levantamento de 28/11/2026) |
| Commit analisado | `c256976dd1c8` (27/11/2026) |
| Linguagem | Python (servidor, varredura, plugins), PHP + JavaScript (interface web), SQLite (banco) |
| Licença | `GPL-3.0` (arquivo `LICENSE.txt`, GNU GPL versão 3) |
| O que a licença permite | Usar, estudar e modificar, mas **qualquer código copiado ou derivado que for distribuído (inclusive o agente instalado no cliente) teria de ser publicado sob GPL-3.0** — por isso aqui **não há código**: só a lógica descrita, para **reescrever do zero; não copiar**. |
| Maturidade | **Madura e muito ativa** (antigo "Pi.Alert", depois "PiAlert" de jokob-sk); releases frequentes, documentação extensa, testes automatizados (pytest + Playwright), imagem Docker; ainda há partes em evolução rápida (WiFi Canary é de setembro/2026). |

> **Regra para este arquivo: reescrever do zero; não copiar.** Nada abaixo é código do NetAlertX. As consultas SQL,
> constantes de regra e arquivos de dados (por exemplo `back/device_heuristics_rules.json`) também são GPL-3.0 e
> **não podem ser copiados** para o Patrimônio. Os links levam ao arquivo original no commit analisado, para quem
> quiser ler e entender; a implementação nossa deve ser escrita a partir da descrição em português.

## O que o projeto faz

NetAlertX é um **inventário e "alarme de presença" da rede local**: de tempos em tempos descobre quais aparelhos estão
na rede (arp-scan, nmap, ping, tabelas ARP de roteadores por SNMP, importação de controladoras UniFi/Omada/MikroTik/
FRITZ!Box, arquivos de leases de DHCP, Pi-hole, AdGuard...), junta tudo pelo **MAC**, e gera **eventos**: aparelho
novo, conectou, desconectou, caiu (aparelho importante sumiu), voltou depois de cair, mudou de IP. Cada evento pode
virar notificação (e-mail, ntfy, Telegram, webhook, MQTT/Home Assistant, Apprise...). Tem mapa simples da rede (árvore
de pais/filhos por porta), linha do tempo de presença, "pode dormir" para aparelhos que somem de propósito,
heurística de tipo/ícone, detector de **servidor DHCP pirata**, detector de **AP Wi-Fi falso** (WiFi Canary),
monitor de sites, teste de velocidade, Wake-on-LAN, **workflows** (regras "se acontecer X com aparelho que tem Y,
faça Z"), API REST/GraphQL/MCP e sincronização entre várias instalações. Tudo é organizado em **plugins** com um
contrato de dados comum. Para o Patrimônio, interessa principalmente a **máquina de estados de presença e eventos**
(que é exatamente o "histórico de mudanças da rede" que falta) e os **importadores** de controladoras.

## Lista completa de funções/recursos

### Núcleo

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Ciclo de processamento de varredura | Junta resultados de todos os plugins (`CurrentScan`), aplica exclusões, gera eventos, cria aparelhos, atualiza dados, presença, fabricante, IPs, ícone/tipo, sessões, histórico | `server/scan/session_events.py` (`process_scan`) | **sim** |
| Eventos de sessão | `New Device`, `Connected`, `Disconnected`, `Device Down`, `Down Reconnected`, `IP Changed` | `server/scan/session_events.py` (`insert_events`), `server/scan/device_handling.py` (`create_new_devices`) | **sim** |
| "Pode dormir" (sleeping) | Aparelho marcado como "pode dormir" só vira "caído" depois de N minutos ausente | `server/db/db_upgrade.py` (view `DevicesView`, `NTFPRCS_sleep_time`) | **sim** |
| Oscilação (flapping) | Marca aparelho que conectou/desconectou 3+ vezes em 1 h | `server/db/db_upgrade.py` (`devFlapping`) | **sim** |
| Pareamento de sessões | Liga cada conexão à desconexão seguinte e monta a tabela de sessões | `pair_sessions_events`, view `Convert_Events_to_Sessions` | **sim** |
| Histórico de presença | Uma linha por varredura com totais online/caídos/offline/arquivados (gráfico) | `insertOnlineHistory` | **sim** |
| Supressão de repetidos | Não reenvia alerta do mesmo aparelho antes de `devSkipRepeated` horas | `server/messaging/reporting.py` (`skip_repeated_notifications`) | **sim** |
| Status forçado | Forçar "online"/"offline" independentemente da varredura | `devForceStatus`, `update_devPresentLastScan_based_on_force_status` | sim |
| Placas de rede filhas (NIC) | Aparelho com várias placas (cabo + Wi-Fi) fica online se qualquer/todas as placas estiverem | `server/scan/presence.py`, `update_devPresentLastScan_based_on_nics`, `devReqNicsOnline` | **sim** |
| MAC aleatório | Reconhece MAC "localmente administrado" (2º caractere 2/6/A/E) com exceções configuráveis | `server/helper.py` (`is_random_mac`) | **sim** |
| Heurística de tipo e ícone | Tipo do aparelho por prefixo de MAC + fabricante, nome, fabricante, IP | `server/scan/device_heuristics.py`, `back/device_heuristics_rules.json` | **sim** |
| Fabricante pelo MAC | Base OUI local atualizada por plugin | plugin `vendor_update` | já temos |
| Resolução de nomes | DNS reverso, mDNS (avahi), NetBIOS (nbtscan), nslookup, dig | `server/scan/name_resolution.py`, plugins `*_scan` | já temos (parcial) |
| Campos com origem e trava | Cada campo guarda de onde veio (plugin, usuário) e pode ser travado contra sobrescrita | `devNameSource` etc., `server/db/authoritative_handler.py`, `docs/DEVICE_FIELD_LOCK.md` | **sim** |
| Histórico de alterações do aparelho | Registro de mudanças de campos | `server/db/db_history.py`, `docs/DEVICE_CHANGE_LOG.md` | **sim** |
| Propriedades personalizadas | Campos extras por aparelho | plugin `custom_props` | já temos |
| Árvore da rede | Pai (switch/AP) e porta de cada aparelho, desenhada como árvore | `docs/NETWORK_TREE.md`, `devParentMAC`, `devParentPort` | já temos (topologia) |
| Workflows | Gatilho (inserção/alteração/exclusão em Devices ou objetos de plugin) → condições (E/OU) → ações | `server/workflows/*`, `docs/WORKFLOWS.md` | **sim** |
| Contrato de plugins | Cada plugin devolve objetos com id principal/secundário, 4 campos "vigiados", extra; o núcleo calcula novo/alterado/sumiu | `server/plugin.py`, `docs/PLUGINS_DEV*.md` | **sim** (ideia) |
| Notificações | Montagem de seções (novos, caídos, eventos, plugins), modelos de texto, notificações dentro do app | `server/messaging/*`, plugin `notification_processing` | sim |
| Agendador | Execução de plugins por cron, na partida, ou "sempre depois da varredura" | `server/scheduler.py` | não |
| API | REST (OpenAPI), GraphQL, SSE (tempo real), métricas Prometheus, servidor MCP | `server/api_server/*` | talvez |
| Multi-rede / multi-sítio | Várias instalações enviam para um "hub" (Sync Hub) | plugin `sync`, `docs/ADVISORY_MULTI_SITE_MONITORING.md` | já temos (mãe por cliente) |
| Backup / limpeza / manutenção | CSV de aparelhos, limpeza do banco, rotação de logs | plugins `csv_backup`, `db_cleanup`, `maintenance` | não |
| Segurança da interface | Senha, cabeçalhos, segredo de webhook, Authelia | plugin `set_password`, `docs/SECURITY*.md` | não |

### Lista completa de plugins (57 no commit analisado; pasta `server/plugins/`)

Tipo = como o NetAlertX classifica: `device_scanner` (descobre/importa aparelhos), `other` (enriquece ou monitora),
`publisher` (envia notificação), `system`/`core` (manutenção/configuração).

| Plugin (pasta · prefixo) | Tipo | O que faz | Útil para nós? |
|---|---|---|---|
| `__template` · TMP | modelo | Esqueleto para plugin novo | não |
| `__test` | teste | Plugin de teste | não |
| `_publisher_apprise` · APPRISE | publisher | Notificação via Apprise (80+ serviços) | não |
| `_publisher_email` · SMTP | publisher | E-mail SMTP | já temos |
| `_publisher_mqtt` · MQTT | publisher | MQTT para Home Assistant (um sensor por aparelho) | não |
| `_publisher_ntfy` · NTFY | publisher | ntfy | já temos |
| `_publisher_pushover` · PUSHOVER | publisher | Pushover | não |
| `_publisher_pushsafer` · PUSHSAFER | publisher | Pushsafer | não |
| `_publisher_telegram` · TELEGRAM | publisher | Telegram | talvez |
| `_publisher_webhook` · WEBHOOK | publisher | Webhook (com assinatura HMAC opcional) | já temos |
| `adguard_export` · ADGUARDEXP | other | Exporta aparelhos conhecidos para o AdGuard Home como clientes persistentes | talvez (se adotarmos blocky/AdGuard) |
| `adguard_import` · ADGUARDIMP | device_scanner | Importa clientes do AdGuard Home | talvez |
| `arp_scan` · ARPSCAN | device_scanner | `arp-scan` na rede local | já temos |
| `asuswrt_import` · ASUSWRT | device_scanner | Importa clientes de roteador ASUS (AsusWRT) | talvez |
| `avahi_scan` · AVAHISCAN | other | Nome por mDNS | já temos |
| `csv_backup` · CSVBCKP | system | Backup CSV dos aparelhos | não |
| `custom_props` · CUSTPROP | core | Propriedades personalizadas | não |
| `db_cleanup` · DBCLNP | system | Limpeza do banco | não |
| `ddns_update` · DDNS | system | Atualiza DNS dinâmico | não |
| `dhcp_leases` · DHCPLSS | device_scanner | Lê arquivos de leases (dnsmasq, Pi-hole, ISC dhcpd) | **sim** |
| `dhcp_servers` · DHCPSRVS | other | **Detector de DHCP pirata** (nmap `broadcast-dhcp-discover`) | **sim** |
| `dig_scan` · DIGSCAN | other | Nome via `dig` | não |
| `dockerdisc` · DOCKERDISC | other | Lista contêineres de hosts Docker conhecidos | talvez |
| `freebox` · FREEBOX | device_scanner | Importa de roteador Freebox | não |
| `fritzbox` · FRITZBOX | device_scanner | Importa de FRITZ!Box via TR-064 | não |
| `icmp_scan` · ICMP | other | Ping de status | já temos |
| `internet_ip` · INTRNT | device_scanner | IP público e conectividade | já temos (parcial) |
| `internet_speedtest` · INTRSPD | other | Teste de velocidade agendado | já temos |
| `ipneigh` · IPNEIGH | device_scanner | Lê a tabela de vizinhos (`ip neigh`) | já temos (ARP) |
| `kea_api` · KEALSS | device_scanner | Leases do Kea DHCP pela API do Control Agent | talvez |
| `luci_import` · LUCIRPC | device_scanner | Importa de OpenWrt (LuCI RPC) | talvez |
| `maintenance` · MAINT | system | Tarefas de manutenção | não |
| `mikrotik_scan` · MTSCAN | device_scanner | Leases do servidor DHCP do MikroTik pela API RouterOS | **sim** |
| `nbtscan_scan` · NBTSCAN | other | Nome NetBIOS | já temos |
| `newdev_template` · NEWDEV | core | Valores padrão para aparelho novo | sim (ideia) |
| `nmap_dev_scan` · NMAPDEV | device_scanner | Descoberta com nmap | já temos (equivalente) |
| `nmap_scan` · NMAP | other | Portas e serviços com nmap | já temos (varredura completa) |
| `notification_processing` · NTFPRCS | core | Regras de notificação (seções, tempo de "dormir", modelos) | sim |
| `nslookup_scan` · NSLOOKUP | other | Nome via nslookup | não |
| `omada_sdn_imp` · OMDSDN | device_scanner | Omada antigo (sem manutenção) | não |
| `omada_sdn_openapi` · OMDSDNOPENAPI | device_scanner | **Omada Controller pela OpenAPI** (aparelhos e clientes, pai e porta) | **sim** |
| `pihole_api_scan` · PIHOLEAPI | device_scanner | Importa do Pi-hole v6 pela API | talvez |
| `pihole_monitor` · PIHOLEMON | device_scanner | **Pico de consultas bloqueadas** por aparelho (sinal de malware) | **sim** (ideia, com blocky) |
| `pihole_scan` · PIHOLE | device_scanner | Sincroniza do banco do Pi-hole | não |
| `rest_import` · RSTIMPRT | device_scanner | Importa de qualquer API REST JSON com mapeamento de campos | talvez |
| `set_password` · SETPWD | system | Senha da interface | não |
| `snmp_discovery` · SNMPDSC | device_scanner | Tabela ARP de roteador/switch por SNMP (RFC 1213) | já temos |
| `sync` · SYNC | core | Sincroniza várias instalações (hub/nós) | já temos (mãe) |
| `ui_settings` · UI | core | Ajustes da interface | não |
| `unifi_api_import` · UNIFIAPI | device_scanner | **UniFi pela API nova (chave de API, Site Manager/Integration)** | **sim** |
| `unifi_import` · UNFIMP | device_scanner | UniFi pelo login antigo (usuário/senha) | **sim** |
| `vendor_update` · VNDRPDT | system | Atualiza base de fabricantes | já temos |
| `wake_on_lan` · WOL | other | Liga aparelhos caídos por Wake-on-LAN | **sim** |
| `website_monitor` · WEBMON | other | Código HTTP e latência de sites | outro projeto cobre (Gatus/Uptime Kuma) |
| `wificanary` · WIFICANARY | device_scanner | **AP falso / evil twin / rebaixamento de segurança** por varredura Wi-Fi passiva | **sim** |
| `workflows` · WORKFLOWS | system | Configuração dos workflows | sim |

## Funções úteis em detalhe

Mapeamento de nomes usado abaixo: no NetAlertX, `Devices` é o cadastro de aparelhos; `CurrentScan` é o resultado da
varredura atual (uma linha por MAC por plugin); `Events` é o diário de eventos. No Patrimônio isso corresponde a:
"dispositivos encontrados/itens" (cadastro), lote da mãe (varredura atual) e eventos do Monitor.

---

### 1. Máquina de estados de presença e os eventos de sessão (`session_events.py`)

Links: [`process_scan` e `insert_events`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/scan/session_events.py#L91-L437),
[`pair_sessions_events`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/scan/session_events.py#L181-L212),
[`DevicesView` (dormir/oscilação/estado)](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/db/db_upgrade.py#L362-L470),
[`Convert_Events_to_Sessions`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/db/db_upgrade.py#L311-L339),
[`create_new_devices`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/scan/device_handling.py#L673).

**Campos por aparelho que a lógica usa** (os nomes são deles; os nossos podem ser outros):

| Campo | Significado |
|---|---|
| `presente_na_ultima` (devPresentLastScan) | 1 se apareceu na varredura anterior |
| `alertar_queda` (devAlertDown) | aparelho "importante": a ausência vira **Device Down** (alerta) em vez de simples **Disconnected** |
| `alertar_eventos` (devAlertEvents) | se conexões/desconexões comuns geram notificação |
| `pode_dormir` (devCanSleep) | aparelho que some de propósito (notebook, celular): tolerância antes de "caído" |
| `ultima_conexao` (devLastConnection) | última vez visto |
| `forcar_status` (devForceStatus) | "online" forçado nunca gera evento de ausência |
| `pular_repetidos_horas` (devSkipRepeated), `ultima_notificacao` | supressão de alerta repetido |
| `arquivado`, `novo` | aparelho arquivado / ainda não revisado |

**Tipos de evento e quando nascem** (a cada ciclo, com hora única do ciclo):

| Evento | Condição (em português) | Alerta? |
|---|---|---|
| **New Device** | MAC presente agora, sem cadastro, e algum plugin da varredura tem permissão de "criar aparelho". É gerado na criação do aparelho, **depois** dos eventos de conexão, para não gerar também "Connected" | sim (sempre que não estiver em modo silencioso) |
| **Device Down** (aparelho que **não** pode dormir) | `alertar_queda` ligado, `pode_dormir` desligado, estava presente na última, **não** está presente agora (nem por nenhuma placa filha), não está forçado online. **Imediato na 1ª ausência** | sim |
| **Device Down** (aparelho que **pode** dormir) | `alertar_queda` ligado, `pode_dormir` ligado, **já não estava** presente na última, a janela de sono **expirou** (ver abaixo), não está presente agora, e ainda não existe outro "Device Down" desde a última conexão (um só por ausência) | sim |
| **Disconnected** | `alertar_queda` desligado, estava presente, não está agora, não forçado online | só se `alertar_eventos` |
| **Connected** | Presente agora, e o último evento do aparelho diz que ele estava ausente (ou não há eventos), e o aparelho existe (ou vai ser criado neste ciclo) | conforme modo silencioso |
| **Down Reconnected** | Igual a Connected, mas o último evento era um **Device Down cujo alerta ainda não tinha sido enviado/reconhecido** → avisa "voltou" em vez de "conectou" | sim |
| **IP Changed** | Algum IP presente agora (são avaliados **todos** os IPs do MAC, um a um) não é nenhum dos três IPs conhecidos (IPv4 principal, IPv6 principal, último IP) **nem** um IP que algum plugin já tinha informado e não mudou. Um evento por MAC por ciclo, com "IP anterior: X / Novo(s): Y, Z" | se `alertar_eventos` e não silencioso |

**"Pode dormir".** Estado calculado (não gravado): o aparelho está **Dormindo** se `pode_dormir = 1`, **não** está
presente e a última conexão foi há **menos de N minutos** (configuração `NTFPRCS_sleep_time`, padrão **30 min**).
Enquanto dorme, **não** gera Device Down; quando a janela passa, o ciclo seguinte gera **um** Device Down.
Prioridade de estado exibido: Novo → Online → Dormindo → Caído (Down) → Arquivado → Offline.

**Oscilação.** Também calculado: o aparelho está "oscilando" se teve **3 ou mais** eventos de
conectar/desconectar/cair/voltar na **última hora** (limiar e janela fixos no código).

**Pareamento de sessões** (depois dos eventos): cada New Device/Connected/Down Reconnected é ligado ao **próximo**
evento do mesmo MAC (Connected, Down, Disconnected...); cada Disconnected/Down é ligado de volta à conexão que apontou
para ele. A visão de sessões lista (conexão, desconexão, ainda conectado?) e acrescenta desconexões órfãs. A tabela
de sessões é **recriada inteira** a cada ciclo (snapshot), o que simplifica: a verdade está no diário de eventos.

**Supressão.** Depois de gerar tudo, eventos pendentes de alerta de aparelhos notificados há menos de
`pular_repetidos_horas` são marcados como "não enviar".

**Modo silencioso por plugin.** Um plugin pode marcar o resultado como "quiet": a conexão é registrada mas sem alerta
(útil para importadores que só completam dados). Regra: se **qualquer** linha daquele MAC no ciclo é silenciosa,
silencia ("o mais restritivo vence"); para presença, só contam as linhas que afirmam presença.

**Entradas:** cadastro de aparelhos + linhas da varredura atual (MAC, IP, presente?, plugin, silencioso?, pode criar?).
**Saídas:** linhas no diário de eventos (MAC, IP, data, tipo, info extra, pendente de alerta?) + sessões + histórico.

**Como implementar no Patrimônio (reescrever do zero; não copiar).**
1. Colunas novas em "dispositivos encontrados"/itens (com `ALTER TABLE` idempotente, como manda o CLAUDE.md, no banco
   principal e nos das empresas): `presente_ultima INTEGER`, `ultima_conexao TEXT`, `alertar_queda INTEGER`,
   `pode_dormir INTEGER`, `minutos_sono INTEGER` (padrão 30), `forcar_online INTEGER`, `pular_repetidos_h INTEGER`,
   `ultimo_aviso TEXT`, `ips_conhecidos TEXT` (JSON).
2. Tabela `rede_eventos (id, cliente_id, mac, ip, quando, tipo, detalhe, pendente_aviso, par_id)`.
3. Ao receber o lote da varredura da mãe (já chega a cada ciclo), numa **transação**:
   (a) calcular o conjunto "presentes agora" (MAC); (b) aplicar as regras da tabela acima, na **mesma ordem**
   (quedas → conexões → desconexões → IP mudou → criação de novos); (c) atualizar `presente_ultima`/`ultima_conexao`;
   (d) parear: ao inserir uma desconexão/queda, gravar `par_id` na última conexão aberta do MAC; (e) aplicar
   supressão. Use a hora do lote (Brasília na tela, UTC no banco).
4. "Pode dormir": no Patrimônio o padrão pode ser **ligado para notebooks e celulares** (o tipo do item já existe) e
   **desligado para servidor, impressora, switch, câmera, relógio de ponto**, que costumam ser `alertar_queda`.
5. Oscilação: consulta de contagem por MAC na última hora → selo "instável" na tela e um aviso único ("o aparelho X
   caiu e voltou 5 vezes na última hora — cabo/porta/Wi-Fi ruim?"). Bom gatilho para abrir chamado.
6. Integração com o que já existe: o "ping a cada 15 s de equipamentos sem agente" pode alimentar a presença dos
   `alertar_queda` com mais precisão; a varredura ARP alimenta o resto.

**Armadilhas que o NetAlertX já resolveu (e documenta nos comentários):** gerar "Connected" antes de criar o
aparelho duplicaria o aviso de aparelho novo (por isso a ordem); dois plugins informando IPs diferentes para o mesmo
MAC não podem gerar dois "Connected" (escolher um IP de forma determinística); aparelho com duas placas não pode
"cair" porque uma placa sumiu; empate de horário entre eventos (segundos truncados) — desempatar pelo id; aparelho
forçado online nunca "cai". **MAC aleatório** (item 3) gera "New Device" a cada troca: tratar antes.

**Testes sugeridos:** sequência de lotes sintéticos para um MAC: presente → ausente (alertar_queda=0 → Disconnected;
=1 → Device Down) → presente (Connected / Down Reconnected); com pode_dormir: ausente por 10 min (nada), 31 min (1
Down), 60 min (nenhum novo Down); IP mudou com 2 IPs simultâneos já conhecidos (nenhum evento); 3 quedas em 1 h →
oscilando. Seguir o modelo de `zima/testes` (servidor de teste, banco descartável).

**Esforço:** médio.

---

### 2. Detector de servidor DHCP pirata (`dhcp_servers` · DHCPSRVS)

Link: [`server/plugins/dhcp_servers/script.py`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/dhcp_servers/script.py#L34-L101)
e [`config.json`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/dhcp_servers/config.json).

**O que faz e como faz.** Roda (padrão: desligado; quando ligado, cron `0 2 * * *`, tempo-limite 20 s) o script NSE
`broadcast-dhcp-discover` do **nmap** com privilégio de root. Esse script manda um **DHCPDISCOVER em broadcast**
(UDP 68 → 255.255.255.255:67) e escuta **todos os DHCPOFFER** que voltarem. O plugin lê a saída de texto do nmap e,
para cada "Response N of M", monta um objeto: **Server Identifier** (opção 54 — chave do objeto), Domain Name
(opção 15), DNS (opção 6), IP oferecido, interface, **Router** (opção 3), e em "extra" o tempo de lease, máscara e
broadcast. Os campos vigiados são configuráveis (padrão: o 1º); o núcleo avisa quando aparece um servidor **novo** ou
um vigiado **muda** (`REPORT_ON = new, watched-changed`). Ou seja: o usuário aprova o(s) servidor(es) legítimo(s) e
qualquer outro que responder é "novo" → alerta.

**Entradas:** interface de rede. **Saídas:** lista de servidores DHCP que responderam, com o que oferecem.

**Como implementar no Patrimônio (reescrever do zero; não copiar).** Não precisa de nmap (que tem licença própria
NPSL, também restritiva):
1. Na **mãe (Go)**, usar `github.com/insomniacslk/dhcp/dhcpv4` + `dhcpv4/client4` (BSD-3-Clause): montar um DISCOVER
   com MAC de origem da própria interface e `xid` aleatório, flag broadcast ligada, enviar por socket UDP em
   broadcast (porta de origem 68 exige privilégio: Linux `CAP_NET_BIND_SERVICE`/`CAP_NET_RAW`; Windows: a mãe já roda
   como serviço SYSTEM) e **coletar todas as respostas OFFER** por ~5 s com o mesmo `xid` (não parar na 1ª — o
   `client4.Exchange` padrão para na 1ª; use socket próprio ou leia em laço).
2. Não completar o handshake (não enviar REQUEST): a sondagem não deve consumir lease. Usar opção 61 com um client-id
   fixo da mãe para não "gastar" IPs a cada sondagem.
3. Para cada OFFER guardar: opção 54 (server id), IP de origem do pacote, MAC de origem (pelo pacote, se usar captura),
   opções 3, 6, 15, 51, `yiaddr` oferecido.
4. No servidor do Patrimônio: o primeiro resultado vira "servidor DHCP oficial" do cliente (confirmação do Augusto);
   depois, **servidor desconhecido** → alerta alto ("tem um segundo DHCP na rede: 192.168.0.1 entregando gateway
   192.168.0.1 e DNS 8.8.8.8; o oficial é o 192.168.1.1"), e **servidor oficial mudou gateway/DNS** → alerta médio.
   Cruzar o MAC do pirata com os itens (fabricante pelo OUI: "TP-Link") ajuda a achar o roteador ligado errado.
5. Frequência: a cada 1 h ou sob demanda (botão "procurar DHCP pirata"), não a cada varredura.
6. Complemento passivo: a escuta de DHCP descrita em 12-zeek.md (item 7) pega OFFERs/ACKs em broadcast entre as sondagens.

**Armadilhas:** em rede com várias VLANs, a mãe só vê a VLAN dela (DHCP relay responde só se a sondagem chegar ao
relay); "DHCP snooping" no switch bloqueia OFFERs de portas não confiáveis (aí o pirata não incomoda); alguns
roteadores respondem com unicast mesmo com flag broadcast — é preciso escutar na porta 68 da interface certa; no
Windows, o serviço "Cliente DHCP" usa a porta 68 (bind exclusivo pode falhar: usar `SO_REUSEADDR` ou captura Npcap).

**Testes:** em contêiner Docker com rede própria rodar dois `dnsmasq --dhcp-range` e conferir que a sondagem vê os
dois; com um só, nenhum alerta.

**Esforço:** pequeno a médio.

---

### 3. MAC aleatório (`is_random_mac`)

Link: [`server/helper.py#L632-L649`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/helper.py#L632-L649) e [`docs/RANDOM_MAC.md`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/docs/RANDOM_MAC.md).

**O que faz e como faz.** Um MAC é considerado aleatório (privado) quando o **2º caractere hexadecimal** é `2`, `6`,
`A` ou `E`. Isso é o mesmo que dizer: no 1º byte, o bit "localmente administrado" (valor 0x02) está ligado e o bit
"multicast" (0x01) está desligado — o padrão IEEE que Android (10+), iOS (14+) e Windows (11, "endereços de hardware
aleatórios") usam para o "endereço privado de Wi-Fi". Exceções: lista de prefixos configurada pelo usuário
(`UI_NOT_RANDOM_MAC`) que **não** devem ser tratados como aleatórios (há equipamentos legítimos — máquinas virtuais,
contêineres Docker `02:42:...`, alguns roteadores — que usam MAC localmente administrado fixo). Usos no NetAlertX:
a heurística de tipo desiste de adivinhar pelo prefixo quando o MAC é aleatório (o OUI não significa nada), e a
interface mostra um selo.

**Como implementar (reescrever do zero; não copiar).** É uma regra de 1 linha, que qualquer um escreve a partir do
padrão IEEE: `primeiroByte & 0x02 && !(primeiroByte & 0x01)`. No Patrimônio:
- Não procurar fabricante pelo OUI quando for aleatório (hoje o OUI pode devolver lixo ou "desconhecido").
- Na aprovação de "dispositivos encontrados", mostrar "MAC privado (celular?)" e sugerir **ignorar** ou agrupar.
- Para não gerar "aparelho novo" toda semana, chave alternativa: **nome DHCP (opção 12)** + **lista de parâmetros DHCP
  (opção 55)** + fabricante pelo mDNS — o mesmo celular costuma manter o nome. Lista de exceções por cliente
  (prefixos `02:42` do Docker, `00:15:5D` é Hyper-V e já é OUI real, então não entra).

**Testes:** `02:..`, `x6:..`, `xA:..`, `xE:..` → aleatório; `x3`, `x7` → multicast (não é aparelho); `00:..` → normal;
prefixo na lista de exceção → normal.

**Esforço:** pequeno.

---

### 4. Heurística de tipo do aparelho (`device_heuristics.py` + regras JSON)

Link: [`server/scan/device_heuristics.py`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/scan/device_heuristics.py#L162-L224),
regras em [`back/device_heuristics_rules.json`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/back/device_heuristics_rules.json),
documentação em [`docs/DEVICE_HEURISTICS.md`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/docs/DEVICE_HEURISTICS.md).

**O que faz e como faz.** Entradas normalizadas: fabricante (minúsculas, "unknown" se vazio), MAC (maiúsculas, sem
separadores), IP (ou 169.254.0.0), nome (minúsculas). Cada regra do JSON tem um **tipo** (22 tipos no commit:
Gateway, Smart Switch, Smart Plug, Smart Speaker, Smart Appliance, Smart Home, Phone, Access Point, Tablet, IoT,
Desktop, Laptop, Server, VM, TV, Gaming Console, Camera, Router, Smart Light, Smartwatch, Printer, Security Device),
um ícone e até três tipos de padrão: (prefixo de MAC + trecho do fabricante), (lista de regex de nome), (lista de
regex de IP). Ordem de tentativa, **a primeira que casar vence**:
1. prefixo de MAC (e, se a regra tiver, o fabricante contém o trecho) — "estrito";
2. regex no **nome** (ex.: "iphone", "galaxy", "printer", "nas", "echo", "camera");
3. se ainda nada **e o MAC é aleatório** → desiste (devolve o padrão);
4. trecho do **fabricante** sozinho (regras que têm fabricante);
5. regex de **IP** (só para Gateway: `.1` das faixas domésticas comuns) — também usado para completar o ícone.

**Como implementar (reescrever do zero; não copiar — inclusive as regras JSON, que são dados GPL).** O Patrimônio já tem
"tipo do aparelho por assinaturas"; o que vale aproveitar é a **ordem e a regra de desistência**:
- Ordem nossa sugerida: (1) dados de protocolo fortes (SNMP `sysObjectID`/`sysDescr`, impressora respondeu Printer-MIB,
  porta 9100/631 aberta, RTSP 554 = câmera, banner SSH de switch) → (2) prefixo de MAC + fabricante → (3) nome
  (DHCP/mDNS/NetBIOS) → (4) MAC aleatório: "celular/notebook provável", sem fabricante → (5) só fabricante → (6) IP
  (`.1`/`.254` = provável gateway, só como palpite).
- Montar **nossa própria tabela** de padrões a partir do que aparece nos clientes (ela fica melhor para o perfil de
  escritório do litoral paulista: Intelbras, Hikvision, Elgin, Bematech, Epson, Control iD, TP-Link, Multilaser...).
- Guardar a **origem** do palpite ("tipo sugerido pelo nome 'iPhone-de-Ana'") e nunca sobrescrever um tipo escolhido
  pelo Augusto (o NetAlertX faz isso com os campos `...Source` e trava de campo).

**Esforço:** pequeno (ordem) + contínuo (tabela).

---

### 5. WiFi Canary — AP falso, evil twin, rebaixamento de segurança (`wificanary`)

Link: [`server/plugins/wificanary/script.py`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/wificanary/script.py#L143-L444)
e [`README.md`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/wificanary/README.md).

**O que faz e como faz.**
1. **Varredura passiva** com `iw dev <iface> scan` (modo estação comum, sem modo monitor), com tempo-limite que mata o
   `iw` antes do limite do plugin. Para cada BSS: BSSID, SSID, sinal (dBm) e **segurança** classificada pelos
   elementos de informação: sem nada = `open`; bit "Privacy" sem RSN/WPA = `wep` (palpite); elemento `WPA` = `wpa`;
   elemento `RSN` = `wpa2`; RSN com suíte de autenticação **SAE** = `wpa3`. OUI = 3 primeiros bytes do BSSID.
2. **Linha de base** configurada pelo usuário: lista de APs confiáveis (SSID, BSSID opcional mas recomendado,
   seguranças aceitas — várias para modo de transição WPA2/WPA3). Repetidor/mesh com o mesmo SSID entra como item
   próprio.
3. **Seis "motores" de detecção:**
   - *pwnagotchi_nearby*: BSSID exatamente `de:ad:be:ef:de:ad` (assinatura padrão do Pwnagotchi);
   - *pineapple_oui*: 2º e 3º bytes do BSSID = `13:37` (padrão de fábrica do WiFi Pineapple);
   - *security_downgrade*: o **mesmo** BSSID confiável (ou, sem BSSID configurado, o SSID) agora anuncia segurança
     **mais fraca** que a **mais forte** aceita (ordem open < wep < wpa < wpa2 < wpa3; valor exatamente listado é
     sempre aceito);
   - *evil_twin*: **outro** BSSID com o SSID protegido e segurança mais fraca, enquanto o AP verdadeiro está visível;
   - *absent_baseline_clone*: idem, mas o AP verdadeiro **sumiu** (o clone está "no lugar" dele — mais grave);
   - *duplicate_ssid_diff_vendor*: SSID protegido anunciado por OUI que **não é** de nenhum BSSID confiável daquele
     SSID (sem BSSID configurado: OUI minoritário em relação ao majoritário). Só olha SSIDs da lista (rede do café
     vizinho com vários fabricantes nunca alerta).
4. **Deduplica** por (BSSID, motor) e **escala**: se o BSSID suspeito já é um aparelho conhecido por outra fonte (ARP,
   DHCP), o motivo é reescrito e o motor ganha sufixo `_known_device` (um aparelho de dentro virou AP falso).
5. Cada detecção pode criar um "aparelho" perigoso para o BSSID (configurável) e gerar notificação.
6. Explicitamente **não** detecta deauth/flood de beacons (precisa modo monitor).

**Como implementar no Patrimônio (reescrever do zero; não copiar).** O PMon já coleta SSID e sinal do Wi-Fi de cada
PC — falta a **lista de redes vizinhas**:
- **Windows (PMon):** `WlanGetNetworkBssList` da `wlanapi.dll` (devolve BSSID, SSID, RSSI, canal e os IEs crus; o
  arquivo 01-ruview.md tem código MIT para ler a lista de BSSIDs no Windows) — a segurança sai de
  `WlanGetAvailableNetworkList` (`dot11DefaultAuthAlgorithm`: open/WPA/RSNA/WPA3-SAE) ou dos IEs (RSN = 48, vendor WPA
  = 221 com OUI 00:50:F2 tipo 1, AKM 8 = SAE). Alternativa simples: `netsh wlan show networks mode=bssid` (texto
  localizado em português: "Autenticação: WPA2-Pessoal" — parsear com cuidado).
- **Linux (mãe ou Raspberry):** `iw dev wlan0 scan` (requer `CAP_NET_ADMIN`) ou `nmcli -t -f BSSID,SSID,SECURITY,SIGNAL dev wifi list`.
- **Linha de base no Patrimônio:** a rede Wi-Fi do cliente já é cadastrada (SSID, APs com MAC, segurança) — a lista
  de confiáveis sai daí sem configuração extra.
- Regras: reimplementar os seis motores pela descrição acima (as duas assinaturas são fatos públicos, não código).
  Vantagem do Patrimônio: **vários PCs** veem o ar; um evil twin visto por 3 PCs é muito mais confiável que por 1.
- Alerta: "Rede 'Escritorio-5G' anunciada por aparelho desconhecido (OUI 00:13:37) com segurança aberta, perto do PC
  RECEPCAO-01" → prioridade alta.

**Armadilhas:** varredura Wi-Fi no Windows **derruba momentaneamente o throughput** se feita com frequência — no
máximo a cada 15 min, e só em PCs com Wi-Fi ativo; o Windows exige permissão de **localização** para apps de usuário
listarem BSSIDs (serviço SYSTEM não é afetado, mas conferir no Windows 11 24H2+); APs mesh mudam de BSSID por banda
(BSSIDs "irmãos" 2,4/5 GHz diferem no último byte) — tratar BSSID ±1..8 do mesmo OUI como mesmo AP.

**Testes:** saídas de varredura gravadas (texto de `iw`/`netsh`) como entrada de teste; casos: AP legítimo,
repetidor de outro fabricante cadastrado, clone aberto, clone WPA2 com outro OUI, Pineapple.

**Esforço:** médio.

---

### 6. Importadores de controladoras e servidores DHCP

**a) MikroTik (`mikrotik_scan`)** — [script](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/mikrotik_scan/mikrotik.py#L55-L95).
Conecta na **API RouterOS** (porta 8728, ou 8729 com TLS) com usuário/senha, executa `/ip/dhcp-server/lease/print` e,
para cada lease com `status = bound` e MAC, registra: MAC (chave), `address` (IP), nome = `comment` ou `host-name`
ou "(unknown)", `host-name`, `last-seen`. Biblioteca Python `librouteros`.
*Para nós (reescrever):* em Go, `github.com/go-routeros/routeros` (licença BSD — conferir a versão atual) — `client.Dial("ip:8728", user, pass)` e
`c.Run("/ip/dhcp-server/lease/print")`; ou a **REST API** do RouterOS 7 (`GET https://roteador/rest/ip/dhcp-server/lease`,
autenticação básica). Bônus que o NetAlertX não faz: `/interface/bridge/host/print` (MAC → porta do switch do
MikroTik) e `/ip/arp/print` — alimentam a topologia. Criar usuário **somente leitura** no MikroTik (`group=read`).

**b) UniFi — login antigo (`unifi_import`)** — [script](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/unifi_import/script.py).
Com a biblioteca `pyunifi` (usuário/senha na controladora, por site), lê três coleções: **clientes online**
(`stat/sta`), **aparelhos UniFi** (APs/switches/gateways, `stat/device`) e **usuários conhecidos** (clientes já vistos,
inclusive offline, `list/user`). Para cada um: nome = `name` ou `hostname`; IP = o primeiro preenchido entre `lan_ip`,
`last_ip`, `fixed_ip`, `ip`; **pai** = `uplink_mac`, `ap_mac` ou `sw_mac` (AP/switch onde está ligado); fabricante =
`oui`; se não tem pai e o IP "parece de roteador", é tratado como raiz. Evita duplicar MAC entre as coleções.

**c) UniFi — API nova (`unifi_api_import`)** — [script](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/unifi_api_import/unifi_api_import.py).
**Chave de API** gerada em *Settings → Control Plane → Integrations*; URL base como
`https://<console>/proxy/network/integration/` e versão `v1`; lista sites, depois aparelhos (`macAddress`, `ipAddress`,
`uplinkDeviceId` → resolvido para o MAC do pai) e clientes (`macAddress`...). O próprio README avisa que a API nova
ainda não tem todas as informações da antiga.
*Para nós (reescrever):* preferir a API nova (chave de API por cliente, sem senha de administrador), cabeçalho
`X-API-KEY`, endpoints `GET /proxy/network/integration/v1/sites`, `.../sites/{id}/devices`, `.../sites/{id}/clients`
(conferir a documentação oficial da Ubiquiti no console do cliente); guardar a chave cifrada no banco da empresa.
Ganho: AP onde cada notebook está conectado, porta do switch UniFi, SSID — direto para a topologia e para a ficha.

**d) Omada (`omada_sdn_openapi`)** — [script](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/omada_sdn_openapi/script.py#L300-L470).
OpenAPI da controladora TP-Link Omada: token por **client credentials** (`POST /openapi/authorize/token?grant_type=client_credentials`
com `omadacId`, `client_id`, `client_secret`), lê a versão da controladora (`/openapi/v1/{omadacId}/system/setting/controller-status`),
lista sites (`/openapi/v1/{omadacId}/sites?page=1&pageSize=N`), aparelhos (`.../sites/{siteId}/devices`) e clientes
(`.../sites/{siteId}/clients` — **v2** a partir da controladora **6.2.0.0**, que removeu o endpoint v1). Campos usados:
`mac`, `ip`, `name`, `lastSeen`, `type`/`deviceType`, `status` (1 = online), pai = `uplinkDeviceMac` (aparelhos) ou
`apMac`/`switchMac`/`gatewayMac` (clientes), porta, SSID e VLAN (`vid`).
*Para nós (reescrever):* mesmo roteiro; atenção à diferença v1/v2 por versão; Omada é muito comum em PMEs
brasileiras (TP-Link), vale priorizar.

**e) Arquivos de leases DHCP (`dhcp_leases`)** — [script](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/dhcp_leases/script.py#L60-L130) e [README](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/plugins/dhcp_leases/README.md).
Três formatos: **dnsmasq/Pi-hole** — uma linha por lease, 5 campos separados por espaço: `expiração(epoch) MAC IP nome client-id`
(usa só MAC, IP, nome); **ISC dhcpd** (`dhcpd.leases(5)`) — blocos `lease <IP> { starts ...; ends ...; binding state active;
hardware ethernet <MAC>; client-hostname "<nome>"; }` (lido com a biblioteca Python `dhcp-leases`); o formato é escolhido
pelo **caminho** do arquivo conter "pihole" ou "dnsmasq".
*Para nós (reescrever):* o caso mais comum nos clientes é **Windows Server DHCP** — a mãe (se estiver no servidor) usa
PowerShell `Get-DhcpServerv4Scope | Get-DhcpServerv4Lease` (IP, ClientId = MAC, HostName, AddressState, LeaseExpiryTime)
ou WMI/`netsh dhcp server show clients`; para pfSense/OPNsense, o arquivo ISC/Kea; para roteadores domésticos, não há
arquivo (cair para ARP). O lease dá **nome** e **reserva fixa**, ótimo para casar com o item do patrimônio.

**Esforço (conjunto):** médio — cada importador é pequeno, mas exige equipamento de teste ou gravação de respostas.

---

### 7. Workflows — "se acontecer X com aparelho que tem Y, faça Z"

Links: [`server/workflows/`](https://github.com/netalertx/NetAlertX/tree/c256976dd1c863398f0bc22ee7b3fae3de250b41/server/workflows),
[`docs/WORKFLOWS.md`](https://github.com/netalertx/NetAlertX/blob/c256976dd1c863398f0bc22ee7b3fae3de250b41/docs/WORKFLOWS.md).

**O que faz e como faz.**
- **Captura de mudanças:** gatilhos SQLite (`AFTER INSERT/UPDATE/DELETE`) nas tabelas de aparelhos e de objetos de
  plugin gravam uma linha numa fila `AppEvents` (tipo do objeto, GUID, ids, estado, tipo do evento, processado=0),
  evitando duplicar enquanto houver uma igual não processada.
- **Processamento:** para cada evento da fila, cada workflow **habilitado** é avaliado:
  - *gatilho* = {tipo de objeto: `Devices` ou `Plugins_Objects`; evento: `insert`/`update`/`delete`} — se casa, carrega o
    objeto atual pelo GUID;
  - *condições* = grupos com lógica `AND`/`OR` (aninháveis), cada condição = {campo, operador, valor}, operadores
    `equals`, `not_equals`, `contains`, `not_contains` (sem diferenciar maiúsculas), `regex`;
  - *ações* = `update_field` (campo = valor; valores com **marcadores** `{{trigger.COLUNA}}` copiados do aparelho que
    disparou), `delete_device`, `run_plugin` (com parâmetros); alvo = o aparelho que disparou ou **uma consulta**
    (vários aparelhos por condição).
- **Segurança:** só colunas de uma lista branca podem ser usadas em condições, marcadores e consultas (evita injeção
  de SQL pelo JSON do workflow); colunas booleanas são convertidas para 0/1; workflow com marcador inválido é recusado
  ao carregar; ação que muda o próprio campo do gatilho não entra em laço (o evento gerado pela ação é marcado).
- Exemplos da documentação: aparelho novo de fabricante "Google" → grupo "Casa inteligente"; aparelho online de novo
  → desarquivar; atribuir pai/porta a aparelhos novos de uma sub-rede.

**Como implementar no Patrimônio (reescrever do zero; não copiar).** Uma versão enxuta e útil para MSP:
- Fila de eventos: em vez de gatilhos SQLite, emitir no código (o Patrimônio é Node; já temos o ponto onde o evento
  de rede é criado — item 1).
- Regras por cliente: "quando **aparelho novo** com fabricante contém 'Hikvision' → tipo = Câmera, grupo = CFTV,
  alertar_queda = 1"; "quando **Device Down** de item com tag 'servidor' → **abrir chamado (RAT)** automaticamente";
  "quando **IP mudou** de item com IP fixo cadastrado → alerta 'IP fixo trocado'".
- Operadores: os mesmos cinco (com regex limitado em tamanho e tempo).
- Ações nossas: alterar campo, abrir chamado, enviar aviso (ntfy/push), rodar tarefa assinada no agente (ex.: Wake-on-LAN).
- **Lista branca de campos** obrigatória (mesma lição de segurança) e permissões: só administrador cria regra que
  abre chamado ou roda tarefa. Respeitar o isolamento das empresas (regra é por empresa).

**Esforço:** médio.

---

### 8. Ideias menores que valem anotar

- **Pico de consultas bloqueadas por aparelho** (`pihole_monitor`): por MAC, guarda a contagem de consultas bloqueadas
  por execução num histórico de 7 dias; marca "anomalia" quando a contagem desde a última execução passa de
  **4×** a própria média e de um mínimo de **20**. Sinal clássico de malware tentando falar com domínios de lista
  negra. Com o blocky (14-blocky.md), o equivalente é: top clientes por `BLOCKED` por hora vs. média dos últimos 7 dias.
- **Contrato de plugin "objetos vigiados"** (`server/plugin.py`, `process_plugin_events`): todo coletor devolve objetos
  com id principal/secundário e até 4 campos vigiados; o núcleo compara com a execução anterior e marca cada objeto como
  `new`, `watched-changed`, `watched-not-changed` ou `missing-in-last-scan`, e cada plugin escolhe em quais estados
  notificar (`REPORT_ON`). Padrão excelente para os nossos coletores da mãe (SNMP de switch, impressora, DHCP pirata,
  certificados): um único mecanismo de "mudou → evento".
- **Campos com origem e trava** (`docs/DEVICE_FIELD_LOCK.md`, `DEVICE_SOURCE_FIELDS.md`): cada campo sabe de onde veio
  (plugin X, usuário) e um campo editado pelo usuário não é sobrescrito por importador — evita a briga "o UniFi renomeou
  o aparelho que eu tinha nomeado".
- **Wake-on-LAN automático** de aparelho caído (`wake_on_lan`): pacote mágico (6×FF + 16×MAC) em broadcast UDP/9 —
  padrão público; o PMon/mãe pode fazê-lo como tarefa.

## Avisos

- **GPL-3.0: reescrever do zero; não copiar.** Nem código Python, nem SQL, nem os arquivos de dados/regras
  (`device_heuristics_rules.json`, ícones, traduções). Ideias, algoritmos descritos em português, protocolos (API
  RouterOS, Omada OpenAPI, UniFi), formatos de arquivo (dnsmasq/ISC) e fatos (assinatura do Pwnagotchi, OUI do
  Pineapple, bit localmente administrado do MAC) não são protegidos e podem ser usados.
- O detector de DHCP pirata do NetAlertX depende do **nmap** (licença NPSL, restritiva para uso comercial embutido):
  não embutir o nmap no agente; usar a biblioteca Go BSD citada.
- As APIs de **UniFi, Omada e MikroTik** são de terceiros: usar com credenciais do cliente, de preferência somente
  leitura, e registrar no contrato que o Patrimônio lê a controladora. A API "Site Manager" da Ubiquiti na nuvem
  (`api.ui.com`) tem termos de uso próprios e limites de taxa.
- Varredura Wi-Fi e listas de BSSID vizinhos podem revelar redes de **terceiros** (vizinhos): guardar só o necessário
  (SSIDs cadastrados do cliente + suspeitos), não um censo das redes da rua.
- Dados de presença ("quando o celular da Fulana entra e sai da rede") são **dados pessoais** (LGPD): desligar o
  alerta de presença de celulares pessoais por padrão e guardar o mínimo.
