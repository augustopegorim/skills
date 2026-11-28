# 11 · ntopng (ntop/ntopng)

| Campo | Valor |
|---|---|
| Link | https://github.com/ntop/ntopng |
| Estrelas | ~8.370 (levantamento de 28/11/2026) |
| Commit analisado | `3848817d048f` (28/11/2026), ramo `dev` |
| Linguagem | C++ (motor: captura, fluxos, hosts, checks), Lua (interface web, REST, scripts, definições de checks), JavaScript/Vue (telas novas); usa a biblioteca **nDPI** (C, LGPL-3.0) para reconhecer aplicações |
| Licença | `GPL-3.0` (arquivo `COPYING`; edição Community). As edições **Pro / Enterprise M / L / XL** usam código fechado (pasta `pro/`, que **não está** no repositório público) e licença comercial (EULA). |
| O que a licença permite | Usar e modificar a edição Community, mas **qualquer código copiado ou derivado que for distribuído teria de ser publicado sob GPL-3.0** — por isso aqui **não há código**: só a lógica descrita, para **reescrever do zero; não copiar**. |
| Maturidade | **Muito madura** (sucessor do ntop de 1998), empresa por trás (ntop.org), pacotes para Linux/Windows/FreeBSD/pfSense, documentação grande; desenvolvimento muito ativo (o commit analisado é do mesmo dia). |

> **Regra para este arquivo: reescrever do zero; não copiar.** Nada abaixo é código do ntopng. Também não copiar as
> definições de checks em Lua, os textos de tradução (`scripts/locales/*.lua`) nem os arquivos de lista
> (`httpdocs/misc/lists/builtin/*.list`). A documentação do projeto é a fonte das ideias; os links levam ao arquivo
> original no commit analisado.

## O que o projeto faz

ntopng é um **monitor de tráfego de rede pela web**: lê pacotes de uma interface (porta espelhada, gateway, bridge
inline) ou recebe fluxos NetFlow/sFlow/IPFIX via nProbe, e mostra em tempo real **quem fala com quem, quanto, e por
qual aplicação** (YouTube, WhatsApp, Microsoft 365, Windows Update, BitTorrent...) graças ao nDPI. Mantém estado de
cada host (bytes por aplicação, país, sistema operacional estimado, portas de servidor, nomes vistos em DHCP/DNS/mDNS)
e de cada fluxo, grava séries temporais (RRD/InfluxDB/ClickHouse), e roda **checks** que geram alertas: servidor DNS/
DHCP/NTP/SMTP **não autorizado**, gateway inesperado, contato com IP de **lista negra**, varredura de portas, credenciais
em texto claro, certificado vencendo, protocolo inseguro, mineração de criptomoeda etc. As edições pagas acrescentam
inventário de ativos com **diário de mudanças**, SNMP, relatórios, ClickHouse, identidade de usuário e mais checks. Para o
Patrimônio, o que interessa são **três ideias**: (1) "servidores esperados" por serviço e alerta quando aparece outro,
(2) o desenho do **diário de ativos** (o "histórico de mudanças da rede" que falta), (3) como montar **tráfego por
aplicação** e **listas negras** com pouco custo.

## Lista completa de funções/recursos

### Recursos por edição (tabela oficial do projeto, `doc/src/versions_and_licensing.md`)

C = Community (GPL, grátis), P = Pro, M = Enterprise M, L = Enterprise L (pagos). "Útil" = vale ter algo parecido no Patrimônio.

| Recurso | Edição mínima | Onde está | Útil para nós? |
|---|---|---|---|
| Monitorar hosts remotos ativamente (ICMP, HTTP/S, vazão, speedtest) | C | `scripts/lua/modules/active_monitoring/` | já temos (parcial) |
| Monitorar a própria máquina (CPU, RAM, disco) | C | `scripts/lua/modules/system_*` | já temos |
| Identificar aplicações (Facebook, YouTube, BitTorrent...) com nDPI | C | `src/Flow.cpp`, `src/NetworkInterface.cpp` + nDPI | **sim** (ideia) |
| Séries históricas de aplicações por host | C | `scripts/lua/modules/timeseries/schemas/ts_5min.lua` (`host:ndpi`, `host:ndpi_categories`) | **sim** |
| Agrupar hosts por VLAN, sistema operacional, país, sistema autônomo | C | `src/Host.cpp`, `src/AutonomousSystem.cpp` | talvez |
| Mapa geográfico das comunicações | C | `scripts/lua/hosts_geomap.lua` (usa GeoLite2 — licença à parte) | não |
| Descoberta de aparelhos na rede local (Network Discovery: ARP, SSDP, mDNS, SNMP) | C | `scripts/lua/modules/discover_utils.lua` | já temos |
| Top talkers por minuto | C | `scripts/lua/modules/top_talkers*` | talvez |
| Top sites HTTP por host | C | `src/Host.cpp` (HTTP stats) | talvez |
| Alertas de fluxo/host/interface (limiares, comportamento suspeito) e navegação nos alertas | C | `src/flow_checks/`, `src/host_checks/`, `scripts/lua/modules/check_definitions/` | **sim** |
| Notificações por e-mail, Discord, Telegram, webhook, Slack, syslog, script shell | C | `scripts/lua/modules/notifications/` | já temos |
| VLANs (separar, juntar, ver) | C | `src/NetworkInterface.cpp` | não |
| Coletar fluxos do nProbe (NetFlow/sFlow/IPFIX de roteadores e switches) | C (nProbe é pago) | `src/ZMQCollectorInterface.cpp` | talvez |
| Host pools (grupos lógicos de IP/MAC) | C | `src/HostPools.cpp` | já temos (clientes/itens) |
| OT/SCADA: IEC 60870-5-104 | C | `src/flow_checks/IEC*.cpp` | não |
| Exportar fluxos expirados para banco | P | código fechado | não |
| Editar protocolos/categorias de aplicação | P | código fechado | não |
| Agregar várias interfaces numa visão | P | código fechado | não |
| Login LDAP / OIDC (SSO) | P | código fechado | não |
| Alertas para Elasticsearch, MS Teams, Fail2Ban | P | código fechado | não |
| "Outros checks" (lista extra de alertas) e matriz de tráfego entre redes locais | P | código fechado | não |
| Limitar/bloquear tráfego por aplicação (modo inline / nEdge) | M | código fechado | não |
| Relatórios gráficos (top hosts, aplicações, países, redes, ASN) | M (automáticos: L; editor: XL) | código fechado | **sim** (ideia) |
| SNMP: estado de portas, tráfego, tabela de MAC dos switches; alertas SNMP; histórico por porta | M | código fechado | já temos (mãe) |
| Relatórios de tráfego total por host/rede/interface | M | código fechado | sim |
| Painel de atacantes/vítimas; alertas de fluxo históricos | M | código fechado | não |
| Histórico de aplicações por host pool | M | código fechado | talvez |
| Dados de dispositivos NetFlow/sFlow | M | código fechado | talvez |
| Dados de longo prazo; quotas diárias por protocolo; exportação rápida e explorador no ClickHouse | M | código fechado | não |
| **Inventário de ativos** (hosts vistos mesmo offline, SNMP Assets) | M | `pro/` (fechado); doc `doc/src/user_interface/network_interface/interface/assets.md` | já temos (Patrimônio) |
| **Diário de ativos (Assets Journal)** | **L** | `pro/` (fechado); **desenho completo** em `doc/developers/README.assets_journal.md` | **sim** (ideia) |
| Mapa de hosts (outliers) | M | código fechado | não |
| Mapas de serviço / periodicidade | L | código fechado | talvez |
| Identidade com firewalls e Active Directory | L | código fechado | talvez |
| Todos os checks comportamentais; nTap; Kafka; ModbusTCP | L | código fechado | não |
| Agregação horária de fluxos históricos; deduplicação de coleta | L / XL | código fechado | não |
| Limite sugerido de hosts locais ativos | C/P: 256 · M: 1K · L: 4K · XL: 32K | — | — |
| nAnalyst (assistente de IA) | M+ (ferramentas crescem por edição) | código fechado | não |

### Checks de fluxo da edição Community (definições em `scripts/lua/modules/check_definitions/flow/`)

| Check | O que detecta | Útil? |
|---|---|---|
| `unexpected_dns` / `unexpected_dhcp` / `unexpected_ntp` / `unexpected_smtp` | Servidor DNS/DHCP/NTP/SMTP **fora da lista autorizada** (desligados por padrão) | **sim** |
| `blacklisted`, `blacklisted_client_contact`, `blacklisted_server_contact` | Fluxo de categoria malware; host remoto de lista negra contatou um local; host local contatou um remoto de lista negra | **sim** |
| `country_check` | Contato com países escolhidos | talvez |
| `device_protocol_not_allowed` | Protocolo não permitido para o tipo de aparelho (ex.: impressora falando BitTorrent) | **sim** (ideia) |
| `remote_access` | Sessão de acesso remoto (RDP, VNC, TeamViewer, AnyDesk...) encerrada | **sim** |
| `remote_to_local_insecure_flow` | Servidor remoto falando com host local por protocolo inseguro | sim |
| `binary_application_transfer` | Download/upload de executável | talvez |
| `ndpi_clear_text_credentials` | Senha em texto claro (FTP, HTTP, IMAP...) | **sim** |
| `ndpi_tls_certificate_about_to_expire` | Certificado TLS perto de vencer | sim (ver 12-zeek.md) |
| `ndpi_smb_insecure_version` | SMBv1 | **sim** |
| `ndpi_ssh_obsolete_client` / `_server`, `ndpi_http_obsolete_server`, `ndpi_unsafe_protocol`, `ndpi_non_pqc*` | Versões/cifras obsoletas, protocolo inseguro (Telnet, FTP), cripto sem pós-quântico | sim |
| `ndpi_suspicious_dga_domain`, `ndpi_risky_domain`, `ndpi_risky_asn`, `ndpi_malware_host_contacted`, `ndpi_malicious_fingerprint`, `ndpi_malicious_sha1_certificate`, `ndpi_punicody_idn` | Domínio gerado por algoritmo (malware), domínio/ASN arriscado, host de malware, impressão TLS maliciosa, certificado em lista, IDN (homógrafo) | sim |
| `ndpi_possible_exploit`, `ndpi_url_possible_sql_injection`, `_xss`, `_rce_injection`, `ndpi_http_suspicious_*`, `ndpi_http_crawler_bot` | Ataques web | não |
| `ndpi_dns_*`, `ndpi_invalid_characters`, `ndpi_malformed_packet`, `ndpi_minor_issues`, `ndpi_tcp_issues`, `tcp_*`, `zero_tcp_window`, `low_goodput`, `ndpi_unidirectional_traffic` | Problemas de DNS/TCP, pacotes malformados, baixa eficiência | talvez |
| `ndpi_desktop_or_file_sharing_session`, `ndpi_obfuscated_traffic`, `ndpi_anonymous_subscriber`, `ndpi_ai_inference_traffic`, `ndpi_periodic_flow`, `ndpi_numeric_ip_host`, `ndpi_tls_missing_sni`, `ndpi_tls_alpn_sni_mismatch`, `ndpi_tls_not_carrying_https`, `ndpi_mismatching_protocol_with_ip`, `known_proto_on_non_std_port`, `ndpi_slow_dos`, `ndpi_suspicious_entropy`, `ndpi_probing_attempt`, `ndpi_binary_data_transfer`, `ndpi_error_code_detected` | Compartilhamento de tela/arquivo, tráfego ofuscado, iCloud Private Relay, tráfego para serviços de IA, fluxo periódico, SNI numérico/ausente, protocolo em porta não padrão... | talvez (IA e acesso remoto: sim) |
| `web_mining` | Mineração de criptomoeda | sim |
| `broadcast_non_udp_traffic`, `vlan_bidirectional_traffic`, `remote_to_remote`, `iec_*`, `not_purged`, `rare_destination`, `custom_lua_script`, `external_alert_check` (recebe alertas do Suricata via syslog) | Diversos; `rare_destination` é **só esqueleto** na Community (o código diz "TODO") | não |

### Checks de host da edição Community (`check_definitions/host/`)

| Check | O que detecta | Útil? |
|---|---|---|
| `unexpected_gateway` | Host local agindo como **gateway** sem estar na lista de gateways autorizados | **sim** |
| `dns_contacts`, `ntp_contacts`, `smtp_contacts` | Host que contata **mais de N servidores DNS/NTP/SMTP diferentes** (padrão N = 5) e não é ele mesmo servidor — sinal de configuração forçada por malware ou de spam | **sim** |
| `domain_names_contacts`, `countries_contacts` | Muitos domínios / países diferentes | talvez |
| `scan`, `suspicious_domain_scan` | Varredura de portas/serviços/redes; muitos domínios no mesmo host (precisa ClickHouse) | sim |
| `flow_flood`, `icmp_flood` | Fluxos/s ou ICMP/s acima do limiar | talvez |
| `dangerous_host` | Pontuação de risco acima do limiar por 5 min → "cadeia" | talvez |
| `remote_connection` | Host com sessão ativa de acesso remoto | **sim** |
| `custom_host_lua_script`, `external_host_script` | Checks escritos pelo usuário / via REST | não |

## Funções úteis em detalhe

### 1. "Servidores esperados" e alerta de servidor inesperado (DNS, DHCP, NTP, SMTP, gateway)

Links: [`UnexpectedServer.cpp`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/src/flow_checks/UnexpectedServer.cpp),
[`UnexpectedServer.h`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/include/flow_checks/UnexpectedServer.h),
[`UnexpectedDNSServer.cpp`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/src/flow_checks/UnexpectedDNSServer.cpp),
[`UnexpectedDHCPServer.cpp`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/src/flow_checks/UnexpectedDHCPServer.cpp),
[`UnexpectedGateway.cpp`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/src/host_checks/UnexpectedGateway.cpp),
[`LocalHost::checkGatewayInfo`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/src/LocalHost.cpp#L290-L316),
[`network_config_utils.lua`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/scripts/lua/modules/network_config_utils.lua#L1-L40).

**O que faz e como faz.**
1. **Configuração** (tela *Policies → Network Configuration*): para cada tipo de serviço o administrador lista os IPs
   autorizados, opcionalmente com VLAN (`IP@VLAN`, separados por vírgula). Tipos: DNS, NTP, DHCP, SMTP, FTP,
   controlador de domínio Windows, SSH, PowerShell remoto, **gateway**, HTTP. Os tipos de serviço são uma enumeração
   fixa (DHCP=1, DNS=2, NTP=3, SMTP=4, IMAP, POP, HTTP, SSH, RDP, Modbus, S7, Profinet, GATEWAY=13, PowerShell) usada
   tanto para "serviços vistos no tráfego" quanto para "servidores configurados".
2. **Check de fluxo** (uma classe-base com quatro filhas: DNS, DHCP, NTP, SMTP), executado quando o protocolo do fluxo
   é **detectado** (não por palpite de porta):
   - se o fluxo é de protocolo "adivinhado" ou não é do protocolo da filha → ignora;
   - se a lista daquele serviço está **vazia** → tudo é permitido (o check só funciona depois de configurado);
   - qual IP é "o servidor": normalmente o servidor do fluxo; no **DNS** e no **DHCP** o código corrige quando o fluxo
     está "ao contrário" (resposta vinda da porta 53; respostas DHCP e relay) — para DHCP usa o IP do servidor DHCP
     extraído do pacote e ignora broadcast;
   - permitido se o servidor está na lista **com a VLAN do fluxo ou sem VLAN** (VLAN 0, compatibilidade);
   - **exceção esperta:** se o **outro lado** do fluxo também é um servidor configurado do mesmo serviço, é esperado
     (o DNS interno encaminhando para o DNS externo; o NTP interno sincronizando; relay SMTP; relay DHCP);
   - se não é permitido → alerta. A **culpa (pontuação)** vai principalmente para o **cliente** (quem consultou um DNS
     não autorizado, por exemplo um PC com DNS trocado por malware), exceto no DHCP, em que o culpado é o **servidor**
     (o DHCP pirata respondendo).
3. **Check de host "gateway inesperado"** (periódico): um host local é considerado **gateway** quando o seu MAC é de um
   aparelho de rede **e** há hosts **remotos** "atrás" desse MAC (ou seja, ele de fato roteia para fora); se é gateway e
   não está na lista de gateways → alerta. Pega o roteador doméstico ligado na rede do escritório fazendo NAT, ou um PC
   com compartilhamento de internet.
4. Checks complementares (`dns_contacts`, `ntp_contacts`, `smtp_contacts`): host que fala com **mais de 5** servidores
   distintos do serviço (e não é ele mesmo servidor) → alerta.

**Entradas:** fluxos com protocolo detectado + listas de servidores autorizados. **Saídas:** alertas de fluxo/host
com o IP do servidor inesperado.

**Como implementar no Patrimônio (reescrever do zero; não copiar).** Sem captura de tráfego, dá para fazer quase
tudo com o que o PMon e a mãe já veem:
1. **Cadastro "servidores autorizados" por cliente** (tela da rede do cliente): DNS, DHCP, gateway, NTP, SMTP (relay),
   controlador de domínio. Preencher sozinho na primeira vez a partir do que a maioria dos PCs usa (o PMon já envia a
   configuração de rede: gateway e DNS de cada placa) e pedir confirmação.
2. **DNS inesperado (por PC):** no lote do PMon, comparar os DNS configurados de cada placa ativa com a lista → evento
   "o PC FINANCEIRO-02 está usando o DNS 45.x.x.x, que não é o do escritório" (malware que troca DNS é clássico; e
   também a placa de VPN de casa que ficou ligada). No Windows, além da configuração, olhar o **cache DNS**
   (`Get-DnsClientCache`) não ajuda; o que importa é `Get-DnsClientServerAddress`. Bônus: DNS sobre HTTPS do navegador
   não aparece aqui (ver aviso no 14-blocky.md).
3. **Gateway inesperado (por PC e pela mãe):** gateway padrão de cada PC diferente do cadastrado → evento; e pela
   mãe: um MAC que responde como roteador (aparece como próximo salto em `traceroute` de algum PC, ou anuncia-se em
   DHCP como opção 3, ou tem a porta 53/80 de "roteador" e fabricante de roteador doméstico) e não é o gateway
   cadastrado → "possível roteador doméstico ligado na rede".
4. **DHCP inesperado:** ver o detector ativo em 13-netalertx.md (item 2) e o passivo em 12-zeek.md (item 7). A regra de
   "culpa" do ntopng (o servidor é o culpado) define que o alerta vai para o **aparelho pirata**, não para quem recebeu IP.
5. **NTP inesperado / relógio:** o PMon pode ler `w32tm /query /source` (Windows) e `timedatectl show-timesync`
   (Linux): fonte diferente da cadastrada → aviso leve; diferença de relógio > 2 min → aviso (Kerberos do AD quebra
   com 5 min).
6. **SMTP inesperado:** PC que abre conexão para a porta 25 de servidores que não são o relay autorizado (o PMon pode
   listar conexões TCP ativas `GetExtendedTcpTable` com o processo dono) → forte indício de spam bot.
7. Regra herdada do ntopng: **lista vazia = não alertar** (não encher o celular de alertas antes do cadastro); e a
   exceção "o outro lado também é servidor autorizado" (o DNS do AD encaminhando para 1.1.1.1 é normal).

**Armadilhas:** PCs com VPN corporativa recebem DNS da VPN (adicionar faixa de exceção por placa "VPN"); IPv6 traz DNS
por RA (link-local `fe80::` do roteador) — tratar; notebooks que saem do escritório mudam tudo (comparar só quando o
PC está na rede do cliente: gateway MAC conhecido).

**Testes:** lote de PMon sintético com DNS correto, DNS trocado, DNS de VPN na placa de VPN; lista vazia (nenhum evento).

**Esforço:** pequeno (DNS/gateway por PC) a médio (SMTP por conexões, gateway pela mãe).

---

### 2. Diário de ativos (Assets Journal) — o desenho, que é público mesmo sendo recurso pago

Links: desenho completo em [`doc/developers/README.assets_journal.md`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/doc/developers/README.assets_journal.md),
manual em [`doc/src/advanced_features/assets_journal.md`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/doc/src/advanced_features/assets_journal.md),
inventário em [`doc/src/user_interface/network_interface/interface/assets.md`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/doc/src/user_interface/network_interface/interface/assets.md).
O **código** do diário está em `pro/` (fechado, Enterprise L); o que segue é a **ideia** descrita na documentação
(ideias e organização de dados não são protegidas por direito autoral; o texto é — por isso está reescrito em português).

**O que é.** O inventário guarda o **estado atual** de cada ativo (host visto na rede, mesmo offline). O diário guarda
**o que mudou**, uma linha por evento: *quando* aconteceu, *quem* causou (`ntopng` = automático, ou o nome do usuário),
*o tipo de ação*, *sobre o que* é, e uma mensagem **com a causa** — para mudança vinda do tráfego, **o fluxo e a
interface** onde a evidência foi vista (ex.: "MAC definido como 10:13:31:F1:39:76: UDP 192.168.1.93:51409→192.168.1.1:53").

**Decisões do desenho (resumo em português):**
- **Uma linha por campo alterado**; em campos que são listas (etiquetas, portas de servidor, impressões TCP), uma linha
  por **item** adicionado/removido.
- **Ações:** `Baseline` (ao ligar o diário, uma linha por ativo já existente: "já estava no inventário"), `New`
  (ativo criado — uma linha da criação com o fluxo que criou o host, mais uma `Update` por campo preenchido, mesma
  hora), `Update` (campo mudou, automático ou pelo usuário), `Delete` (ativo apagado; **apagamento em massa vira uma
  linha só**, "1250 ativos apagados", para não inundar o diário), `Manual` (nota livre do usuário, ex.: "equipamento
  retirado por ser antigo").
- **Subação** ("sobre o quê", para filtrar o histórico de um campo): vazio (o ativo inteiro), `os`, `tag`, `vlan`,
  `tcp_fingerprint`, `server_ports`, ou o nome do campo (`ip`, `mac`, `dhcp_fingerprint`, `dns_name`, `dhcp_name`,
  `mdns_name`, `netbios_name`...).
- **Campos que geram evento na 1ª versão:** IP, MAC, etiquetas (com o motivo: observado, manual, configuração, TTL
  vencido, substituído), impressão DHCP, nome DNS, nome Kerberos, nomes DHCP/mDNS/NetBIOS (ignorando maiúsculas),
  usuários, impressões TCP, portas de servidor. **Previstos:** rede, MAC do gateway, sistema operacional, modelo, tipo,
  fabricante, SSID, roteador, dados SNMP (nome, descrição, switch, porta), campos personalizados.
- **Nunca geram evento** (barulho): "visto pela última vez", "visto pela primeira vez", versões internas, contadores.
  O **nome exibido** também não, porque é derivado de outros (o primeiro preenchido entre servidor, DHCP, DNS, mDNS...);
  muda-se um dos campos de origem e **esse** é registrado.
- **Duas horas** (em segundos): quando o evento aconteceu e quando a linha foi escrita.
- **Mensagem** = modelo traduzível (chave + valores em JSON, traduzido na leitura) **ou** texto pronto (notas manuais).
  Etiquetas aparecem com id decimal, hexadecimal e nome.
- **Causa** sempre que possível: aplicação/risco detectado no fluxo; o fluxo em que o host foi visto como servidor da
  porta; para sistema operacional, a evidência (impressão TCP, User-Agent HTTP, impressão DHCP); para etiqueta vencida,
  o TTL e a última vez vista; "da configuração de rede"; o dispositivo SNMP.
- **Retenção:** 365 dias por padrão (só no ClickHouse, particionado por dia da escrita); no SQLite as linhas só somem
  junto com o ativo. **Apagar o ativo apaga o seu diário**, exceto a linha do `Delete`.
- **Leitura:** por intervalo de tempo, de um ativo ou de todos da interface, filtrando por ação, quem e subação; REST
  com os filtros disponíveis no intervalo.
- **Ligar/desligar:** preferência; ao religar escreve nova linha de base.

**Como implementar no Patrimônio (reescrever do zero; não copiar).** Encaixa perfeitamente no que o Patrimônio já é
(inventário com dono humano) e preenche a lacuna "histórico de mudanças da rede":
1. Tabela (banco principal e das empresas, criada com `CREATE TABLE IF NOT EXISTS` na inicialização):
   `ativo_diario (id INTEGER PRIMARY KEY, cliente_id, ativo_tipo TEXT /* item | encontrado | switch_porta */,
   ativo_id, quando INTEGER, escrito_em INTEGER, quem TEXT /* 'sistema', 'agente', 'mae' ou login */, acao TEXT /*
   base|novo|alteracao|remocao|nota */, sobre TEXT /* ip, mac, nome, tipo, porta_switch, software, servico... */,
   antes TEXT, depois TEXT, causa TEXT, msg TEXT)` + índice `(cliente_id, ativo_tipo, ativo_id, quando)`.
2. Um único ponto de escrita (função `registrarMudanca(...)`) chamado por: recebimento do lote do PMon (IP, MAC, nome,
   SO, versão do Windows, softwares), varredura da mãe (IP↔MAC, porta do switch via BRIDGE-MIB, serviços abertos —
   ver 12-zeek.md item 4), edição manual na tela (quem = login), importadores.
3. Seguir as regras de barulho do ntopng: não registrar "último visto"; registrar o **campo de origem** e não o
   derivado; **apagamento em massa = 1 linha**; **causa sempre** ("vista pela mãe na varredura de 28/11 14:05, porta
   Gi0/12 do switch SW-01" / "informado pelo agente PMon 1.0.0.9").
4. Tela: aba "Histórico" no item e no cliente, com filtros "sobre" e "quem". Linha de base ao ativar para um cliente
   existente. Notas manuais = já existe algo parecido nos itens? (se existir, reaproveitar como `acao = nota`).
5. Retenção configurável (ex.: 2 anos) e apagar com o item; respeitar o isolamento das empresas (o diário de uma
   empresa fica no banco dela).

**Esforço:** médio (a tabela é simples; o trabalho é plugar em todos os pontos de mudança e escrever boas causas).

---

### 3. Tráfego por aplicação (nDPI) e como chegar perto disso sem DPI

Links: séries [`host:ndpi` e `host:ndpi_categories`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/scripts/lua/modules/timeseries/schemas/ts_5min.lua#L886-L905),
interface [`iface:ndpi`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/scripts/lua/modules/timeseries/schemas/ts_minute.lua#L386).

**O que faz e como faz.** Cada fluxo (5-tupla) passa pelo **nDPI** (biblioteca C da própria ntop, **LGPL-3.0**), que
reconhece o protocolo de aplicação pelos primeiros pacotes: SNI do TLS, Host do HTTP, nome consultado no DNS
associado ao IP, impressões de protocolo (BitTorrent, Skype, WireGuard), listas de IP de serviços (Microsoft, Google,
Netflix, WhatsApp...) e atribui também uma **categoria** (Streaming, Social, Chat, Cloud, Software Update, Malware,
Mining, Advertising...). Os bytes de cada fluxo somam-se no host local por protocolo e por categoria; a cada 5 minutos
ntopng grava as séries **`host:ndpi`** (tags: interface, host, protocolo; métricas: bytes enviados e recebidos) e
**`host:ndpi_categories`** (idem por categoria), e a cada minuto `iface:ndpi` para a interface toda. A edição
Community já tem isso; os relatórios bonitos ("top aplicações do mês") são pagos.

**Como implementar no Patrimônio (reescrever do zero; não copiar).** Opções, da mais simples à mais completa:
1. **Por processo no PC (PMon, Windows):** o agente já mede tráfego por minuto. Somar bytes por **processo** dá uma
   "aplicação" muito boa para MSP ("Teams 2,1 GB, OneDrive 900 MB, chrome.exe 700 MB"). Técnicas: ETW
   `Microsoft-Windows-Kernel-Network` (eventos TCP/UDP send/recv com PID e bytes; exige sessão ETW em tempo real — Go:
   `golang.org/x/sys/windows` + chamadas `StartTrace`/`OpenTrace` ou biblioteca `github.com/0xrawsec/golang-etw`,
   conferir licença) ou, mais simples, `GetPerTcpConnectionEStats` por conexão (só TCP, precisa habilitar estatística
   por conexão). Linux: `/proc/<pid>/net/dev` não separa; usar eBPF ou `ss -tinp` (bytes_acked/bytes_received).
2. **Categoria pelo destino:** juntar o IP remoto da conexão com o **nome** (cache DNS do Windows `DnsGetCacheDataTable`
   ou o registro do blocky, ver 14-blocky.md) e classificar por uma tabela nossa de sufixos de domínio
   (`*.whatsapp.net` → Chat, `*.googlevideo.com` → Streaming, `*.windowsupdate.com` → Atualizações,
   `*.anydesk.com`/`*.rustdesk.com` → Acesso remoto, `*.openai.com`/`*.anthropic.com` → IA). Não copiar a lista de
   hosts do nDPI (está em código LGPL; montar a nossa é viável — 100 sufixos cobrem a maior parte de um escritório).
3. **Na borda (mãe com porta espelhada):** se um cliente tiver switch com SPAN, rodar o nDPI de verdade. O nDPI é
   **LGPL-3.0**: pode ser **ligado dinamicamente** (cgo, `libndpi.so`) num programa nosso fechado, desde que se
   distribua o código do nDPI usado e se permita trocar a biblioteca — viável, mas pesado para o agente; deixar como
   opção "kit borda" separado.
4. Séries no Patrimônio: `trafego_app_5min (cliente_id, item_id, inicio, app, categoria, bytes_tx, bytes_rx)` com
   compactação para hora/dia depois de 7 dias (como as séries RRD do ntopng).

**Armadilhas:** QUIC/HTTP3 e ECH (Encrypted Client Hello) escondem o SNI cada vez mais — o caminho "por processo"
envelhece melhor que DPI; CDNs compartilham IPs (um IP da Cloudflare serve mil sites): classificar pelo **nome**
resolvido pelo próprio PC, não pelo IP; privacidade (LGPD): mostrar **categorias e aplicações**, não a lista de sites
de cada funcionário, salvo pedido formal do cliente.

**Esforço:** médio (por processo) / grande (DPI na borda).

---

### 4. Listas negras de IP/domínio e os checks "contato com host de lista negra"

Links: [listas embutidas](https://github.com/ntop/ntopng/tree/3848817d048fd7e355db8f477bc524ad671d4d75/httpdocs/misc/lists/builtin),
[`lists_utils.lua`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/scripts/lua/modules/lists_utils.lua#L30-L60),
[`BlacklistedFlow.cpp`](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/src/flow_checks/BlacklistedFlow.cpp),
[`Flow.cpp` (marcação de cliente/servidor em lista)](https://github.com/ntop/ntopng/blob/3848817d048fd7e355db8f477bc524ad671d4d75/src/Flow.cpp#L427-L480).

**O que faz e como faz.**
- **Listas por categoria** (cada uma um JSON com nome, categoria, formato, URL, ligada?, frequência): o ntopng baixa
  (intervalo padrão **1 dia**, mínimo **1 hora**, alinhado ao relógio), carrega na categoria do nDPI (`malware`,
  `mining`, `advertisement`) e conta **acertos por lista desde a última atualização** (para mostrar quais listas
  "trabalham").
- **Formatos aceitos:** `ip` (um IP ou CIDR por linha), `ip_csv` (número,IP,nota), `ip_occurencies` (IP + número de
  listas em que aparece, como o IPsum), `domain` (um domínio por linha), `hosts` (`127.0.0.1 dominio`).
- **Listas que vêm cadastradas** (16), com o padrão de fábrica:

  | Lista | Categoria | Formato | Ligada por padrão |
  |---|---|---|---|
  | Emerging Threats (`rules.emergingthreats.net/fwrules/emerging-Block-IPs.txt`) | malware | ip | sim |
  | dshield 7 dias (via firehol) | malware | ip | sim |
  | IPsum (stamparm) | malware | ip_occurencies | sim |
  | NetAPI Compromised Domains / Honeypot Attackers | malware | hosts / ip | sim |
  | NoCoin | mining | hosts | sim |
  | Stratosphere Lab (CTU AIP) | malware | ip_csv | sim |
  | Feodo / Feodo C2 (abuse.ch) | malware | ip | não |
  | AlienVault (via firehol) | malware | ip | não |
  | Snort IP Block List | malware | ip | não |
  | ELLIO Community Feed (**uso não comercial**) / ELLIO para ntopng (pedido) | malware | ip | não |
  | AdAway, Disconnect.me | advertisement | hosts / domain | não |
  | Anti-WebMiner | mining | hosts | não |

- **Checks:** fluxo de **cliente local → servidor remoto em lista** = `blacklisted_server_contact` (o PC foi a um
  C&C ou site malicioso); **cliente remoto em lista → servidor local** = `blacklisted_client_contact` (alguém de fora,
  conhecido como atacante, entrou num serviço exposto); fluxo de categoria malware sem host em lista = `blacklisted`.
  Contadores de "fluxos em lista" por host.

**Como implementar no Patrimônio (reescrever do zero; não copiar — nem os arquivos `.list`).**
1. Servidor do Patrimônio baixa 2-3 listas **de uso comercial permitido** 1x/dia (com o padrão de download com ETag
   do 14-blocky.md, código Apache), monta um conjunto compacto (IPs em `Set` + faixas CIDR ordenadas para busca
   binária) e distribui à mãe/PMon como arquivo assinado (o mecanismo Ed25519 já existe).
2. **PMon:** a cada minuto já mede tráfego; acrescentar a lista de **conexões TCP estabelecidas** (`GetExtendedTcpTable`
   com PID → nome do processo) e conferir o IP remoto contra a lista → evento "o processo `xyz.exe` no PC RECEPCAO
   conectou em 185.x.x.x (Feodo C2)". Isso é o `blacklisted_server_contact` sem captura de pacotes — e com o
   **processo culpado**, coisa que o ntopng não sabe.
3. **Servidores expostos** do cliente (RDP/porta 3389 aberto para a internet é comum): no servidor Windows, eventos 4625
   (ver 12-zeek.md item 6) cujo IP de origem está em lista → `blacklisted_client_contact`.
4. Contador de acertos por lista (para saber se vale manter cada uma).

**Armadilhas:** listas de IP têm **falso positivo** em CDNs/nuvens compartilhadas — exigir a lista certa (C2 é muito
mais confiável que "reputação"); listas ficam velhas rápido (descartar se o download falhar por mais de 3 dias, e
avisar).

**Esforço:** médio.

## O que é pago (resumo)

- **Grátis (Community, GPL-3.0, este repositório):** captura, nDPI, séries por aplicação, todos os checks listados
  acima (exceto `TCPPacketsIssues`, marcado Pro no código), servidores esperados, listas negras, descoberta de rede,
  monitoramento ativo, notificações básicas, até ~256 hosts locais sugeridos.
- **Pago (código em `pro/`, fechado, EULA, licença perpétua por servidor com 1 ano de atualizações):** Pro (relatórios
  simples, LDAP/OIDC, mais checks, exportação para banco), Enterprise M (**SNMP**, **inventário de ativos**, relatórios
  gráficos, alertas históricos, quotas, ClickHouse), Enterprise L (**diário de ativos**, relatórios automáticos,
  identidade/AD, todos os checks comportamentais, mapas de serviço/periodicidade), XL/XXL/XXXL (mais hosts, editor de
  relatórios, deduplicação). nProbe (coletor NetFlow) e n2disk (gravação) são produtos pagos à parte.
- Consequência para nós: **não dá para "usar o ntopng Community" e ter inventário/diário/SNMP** — são exatamente as
  partes pagas. Como o Patrimônio já tem inventário e SNMP, o ntopng serve como **referência de desenho**, não como
  componente.

## Avisos

- **GPL-3.0 (Community) e EULA (Pro/Enterprise): reescrever do zero; não copiar.** Nem C++, nem Lua, nem textos de
  tradução, nem os arquivos de lista. "ntopng" e "ntop" são marcas registradas (EUA e UE): não usar no nome de recurso.
- **nDPI** é LGPL-3.0 (permite ligar dinamicamente em programa fechado, com obrigações de distribuição do código do
  nDPI e de permitir a troca da biblioteca); não copiar trechos para o nosso código.
- **Listas negras têm licenças/termos próprios**: Emerging Threats (Proofpoint — termos no site), abuse.ch (Feodo
  Tracker: uso livre com termos próprios, conferir), Spamhaus/dshield/firehol/IPsum/Stratosphere (cada um com termos),
  **ELLIO Community Feed é só para uso não comercial**, Disconnect.me tem restrição comercial (ver 14-blocky.md),
  Snort IP list exige registro. Conferir cada termo antes de oferecer como serviço pago.
- **GeoLite2** (mapa geográfico, países) tem licença própria da MaxMind (conta e aceite de EULA): não copiar a base.
- A documentação descreve recursos pagos em detalhe (como o diário de ativos); usar como **ideia** está bem, mas o
  texto da documentação também é protegido — o resumo acima foi reescrito em português.
