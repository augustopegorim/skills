# 15 · Suricata (OISF/suricata)

| Campo | Valor |
|---|---|
| Link | https://github.com/OISF/suricata |
| Estrelas | ~6.950 (levantamento de 28/11/2026) |
| Commit analisado | `2dd24e7818f9` (26/11/2026), ramo `main` (série 9.x em desenvolvimento) |
| Linguagem | C (motor, captura, detecção) e Rust (analisadores de protocolo, JA4, saída JSON, cada vez mais código); Lua (scripts de detecção/saída); Python (`suricatactl`, `suricata-update`) |
| Licença | `GPL-2.0` (arquivos `LICENSE` e `COPYING`, GNU GPL versão 2). A **documentação** (`doc/userguide`) é **CC BY-NC 4.0** (não comercial). A OISF vende licença não-GPL a membros do consórcio. |
| O que a licença permite | Rodar o Suricata em qualquer lugar (inclusive comercialmente) e ler a saída dele; mas **código copiado ou derivado que for distribuído teria de ser GPL-2.0**, e o texto da documentação não pode ser reaproveitado comercialmente — por isso aqui **não há código nem trechos da doc**: só a lógica descrita, para **reescrever do zero; não copiar**. |
| Maturidade | **Muito madura** (desde 2009), mantida por fundação sem fins lucrativos (OISF) com equipe paga, usada por fabricantes de firewall/NDR; ciclo de releases com LTS; processo de qualidade rigoroso (seção 3). |

> **Regra para este arquivo: reescrever do zero; não copiar.** Nada abaixo é código ou texto da documentação do
> Suricata. O que se aproveita é: (1) o **formato do `eve.json`**, que é uma interface pública (ler um formato de
> arquivo não cria obra derivada) — o Patrimônio pode **consumir** a saída de um Suricata rodando ao lado; (2) os
> algoritmos públicos **JA3/JA4** (especificações abertas de terceiros); (3) as **práticas de qualidade**.

## O que o projeto faz

Suricata é um **motor de detecção de ameaças de rede**: lê pacotes (porta espelhada, TAP, inline como IPS, ou arquivo
pcap), remonta fluxos TCP, reconhece mais de 40 protocolos de aplicação e aplica **milhares de regras** (assinaturas
no estilo Snort, ex.: o conjunto ET Open) para gerar **alertas** ("trojan detectado", "varredura", "exploit de
SMB"...). Além dos alertas, registra metadados de tudo o que vê (DNS, TLS com SNI e certificado, HTTP, DHCP, SMB,
fluxos com bytes...) num único arquivo de linhas JSON, o **EVE** (`eve.json`), que é a forma padrão de integrá-lo a
outros sistemas (Elastic, Splunk, Wazuh, SELKS, e também o ntopng). Pode extrair arquivos, calcular impressões
digitais TLS (JA3/JA4), aplicar reputação de IP e "datasets", e funcionar como firewall (modo novo). Para o
Patrimônio, a proposta é: **não reescrever um IDS**, e sim **rodar o Suricata pronto** num "kit borda" (mãe com
porta espelhada) e o Patrimônio **ler o eve.json**, resumir e alertar.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| IDS (detecção passiva) | Regras sobre pacotes/fluxos/aplicação; alerta | `src/detect*.c`, `rust/src/detect/` | **sim** (rodar pronto) |
| IPS (inline) | Bloqueia (drop/reject) via NFQueue, IPFW, AF_PACKET em ponte, DPDK | `src/source-nfq.c`, `src/source-ipfw.c`, `src/source-af-packet.c` | não (risco de derrubar a rede do cliente) |
| Firewall (modo novo) | Política "padrão negar" com tabelas de regras por estado | `doc/userguide/firewall/` | não |
| NSM (metadados) | Logs de protocolo mesmo sem alerta | `src/output-json-*.c`, `rust/src/*/log*.rs` | **sim** |
| Leitura de pcap offline | Processa capturas gravadas | `src/source-pcap-file*.c` | **sim** (testes) |
| Captura de alto desempenho | AF_PACKET (com eBPF/XDP), AF_XDP, Netmap, PF_RING, DPDK, Napatech, Endace, Myricom | `src/source-*.c`, `doc/userguide/capture-hardware/` | não |
| Analisadores de aplicação | HTTP/1, HTTP/2, DNS (UDP/TCP), DoH2, mDNS, LLMNR, TLS, QUIC, SSH, SMB 1-3, DCERPC, NFS, FTP/FTP-DATA, SMTP, POP3, IMAP (detecção), Kerberos, NTLMSSP, LDAP, RDP, RFB (VNC), SIP, SDP, SNMP, TFTP, DHCP, IKE, MQTT, Modbus, DNP3, ENIP, PostgreSQL, Telnet, WebSocket, BitTorrent-DHT, ARP | `rust/src/<protocolo>/`, `src/app-layer-*.c` | **sim** (via eve) |
| Detecção dinâmica de protocolo | Reconhece protocolo pelo conteúdo em qualquer porta | `src/app-layer-detect-proto.c` | sim (via eve `app_proto`) |
| Linguagem de regras | `alert/drop/pass`, conteúdo, PCRE, buffers fixos por protocolo (`http.uri`, `tls.sni`, `dns.query`, `ja4.hash`...), flowbits, thresholds, `requires:` | `src/detect-*.c`, `doc/userguide/rules/` | talvez |
| Conjuntos de regras / `suricata-update` | Baixa e mescla ET Open e outras fontes, habilita/desabilita SIDs | `suricata-update/` (empacotado) | **sim** |
| Recarga de regras sem parar | `suricatasc -c reload-rules` / sinal USR2 | `src/detect-engine.c`, `unix-socket` | sim |
| Thresholds / supressão | Limita alertas repetidos por origem/destino/tempo | `threshold.config`, `src/detect-engine-threshold.c` | **sim** (ideia) |
| Reputação de IP e datasets | Listas de IP/hash/strings consultadas nas regras | `doc/userguide/reputation/`, `src/datasets*.c` | talvez |
| Extração de arquivos | Grava arquivos vistos (HTTP, SMB, FTP, SMTP, NFS, HTTP2) com MD5/SHA1/SHA256 | `src/output-filestore.c`, `doc/userguide/file-extraction/` | não |
| JA3 / JA3S / JA4 | Impressões digitais de cliente/servidor TLS e QUIC | `src/util-ja3.c`, `rust/src/ja4.rs` | **sim** (via eve) |
| Community ID | Hash padrão da 5-tupla para correlacionar com Zeek e outros | opção `community-id` do eve | sim |
| Saída EVE JSON | Alertas, anomalias, protocolos, fluxos, estatísticas em linhas JSON; para arquivo, syslog, socket Unix ou Redis; esquema JSON em `etc/schema.json` | `src/output-json*.c`, `etc/schema.json` | **sim** |
| Outras saídas | `fast.log`, `stats.log`, pcap-log, Lua output, syslog | `src/output-*.c` | não |
| Estatísticas | Contadores de captura, perdas, memória, por protocolo (evento `stats`) | `src/counters.c` | **sim** (saúde do sensor) |
| Políticas de exceção | O que fazer quando acaba memória, erro de stream etc. (passar, descartar, ignorar) | `doc/userguide/configuration/exception-policies.rst` | não |
| Lua | Scripts de detecção e de saída | `src/util-lua*.c`, `doc/userguide/lua/` | não |
| Multi-tenant | Regras/config diferentes por VLAN ou interface | `doc/userguide/configuration/multi-tenant.rst` | não |
| Plugins e libsuricata | API de plugins (captura, app-layer, saída) e uso como biblioteca | `plugins/`, `examples/`, `doc/userguide/devguide/libsuricata` | não |
| Unix socket | Controle em execução (recarregar regras, pcap sob demanda, contadores) | `src/unix-manager.c`, `python/suricata/sc/` | sim |
| Endurecimento | Queda de privilégios, Landlock, notificação systemd | `doc/userguide/configuration/` | sim (se instalarmos) |
| Perfis de desempenho | Profiling de regras e pacotes, Hyperscan, tcmalloc | `doc/userguide/performance/` | não |

## Funções úteis em detalhe

### 1. Ler o `eve.json` (o que vem, como filtrar, o que mostrar no Patrimônio)

Links: formato em [`doc/userguide/output/eve/eve-json-format.rst`](https://github.com/OISF/suricata/blob/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/doc/userguide/output/eve/eve-json-format.rst),
configuração em [`suricata.yaml.in` (seção `eve-log`)](https://github.com/OISF/suricata/blob/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/suricata.yaml.in#L100-L420),
esquema em [`etc/schema.json`](https://github.com/OISF/suricata/blob/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/etc/schema.json).

**O que é.** Um arquivo em que **cada linha é um objeto JSON** completo (JSON Lines). Todas as linhas têm uma parte
comum: `timestamp` (ISO 8601 com fuso), `event_type`, `flow_id` (número que **liga todas as linhas do mesmo fluxo** —
o alerta, o DNS, o TLS, o `flow` final), `in_iface`, `src_ip`, `src_port`, `dest_ip`, `dest_port`, `proto`,
opcionalmente `ether` (`src_mac`/`dest_mac`, se ligado), `community_id`, `tx_id`, `app_proto` (protocolo de aplicação
reconhecido) e `pcap_cnt` (ao ler pcap). Depois vem um objeto com o **nome do tipo** e os campos próprios.

**Tipos de evento** (todos habilitáveis em `outputs → eve-log → types` do `suricata.yaml`): `alert`, `anomaly`,
`frame`, `http`, `http2`, `dns`, `doh2`, `mdns`, `llmnr`, `tls`, `quic`, `ssh`, `smtp`, `pop3`, `ftp`, `ftp_data`,
`tftp`, `smb`, `dcerpc`, `nfs`, `krb5`, `ldap`, `rdp`, `rfb`, `sip`, `snmp`, `ike`, `mqtt`, `pgsql`, `modbus`,
`websocket`, `bittorrent_dht`, `arp`, `dhcp`, `fileinfo`, `flow`, `netflow`, `stats` (e `drop` em IPS).

**Campos que interessam ao Patrimônio (descritos com nossas palavras):**

| Tipo | Campos | Para que nos serve |
|---|---|---|
| `alert` | `alert.action` (allowed/blocked), `alert.signature_id` (SID), `alert.rev`, `alert.signature` (texto da regra, ex.: "ET MALWARE ..."), `alert.category` ("A Network Trojan was detected"...), `alert.severity` (1 = alta, 2 = média, 3 = baixa), `alert.metadata` (listas: `signature_severity` Major/Minor, `attack_target`, `deployment`, `affected_product`, `created_at`...) + parte comum | Alerta no celular para severidade 1 (e 2 com `signature_severity: Major`), com PC de origem/destino resolvido pelo IP/MAC do inventário |
| `anomaly` | tipo (decode/stream/applayer), evento, camada | Saúde da captura (muitas anomalias = SPAN ruim) |
| `dns` | `type` (request/response), `id`, `rcode`, `queries[]` (`rrname`, `rrtype`), `answers[]` (`rrname`, `rrtype`, `ttl`, `rdata`), flags | Mapa IP→nome por PC; domínios mais consultados; NXDOMAIN em massa = malware (DGA) |
| `tls` | `sni`, `version`, `subject`, `issuerdn`, `serial`, `fingerprint` (SHA1), `notbefore`, `notafter`, `ja3`/`ja3s` (hash e string), `ja4`, `client_alpns`/`server_alpns` (alguns só com log estendido) | Certificados vencendo (de qualquer servidor visto, não só dos que varremos — ver 12-zeek.md), TLS antigo, impressão do cliente |
| `quic` | versão, SNI, `ja3`/`ja4` | Idem para HTTP/3 |
| `dhcp` | `type`, `id`, `client_mac`, `assigned_ip`, `client_ip`, `dhcp_type` (discover/offer/request/ack...), `client_id`, `hostname`, `params` (lista da opção 55), `requested_ip`, `relay_ip`, `routers`, `dns_servers`, `lease_time`... (detalhado só no modo estendido) | MAC↔IP↔nome, impressão DHCP, **DHCP pirata** (offer/ack de servidor fora da lista) |
| `flow` | `pkts_toserver`/`toclient`, `bytes_toserver`/`toclient`, `start`, `end`, `age`, `state`, `reason`, `alerted`, `app_proto` | Tráfego por aplicação e por PC (ver 11-ntopng.md item 3), sem DPI próprio |
| `ssh`, `rdp`, `rfb`, `smb` | versão do cliente/servidor SSH; cookie/nome de usuário RDP; VNC; dialeto SMB (SMB1 = inseguro) | Acesso remoto não autorizado, SMBv1 ainda em uso |
| `stats` | contadores de captura (`capture.kernel_packets`, `capture.kernel_drops`), decodificador, fluxo, memória, por protocolo | Saúde do sensor: perda de pacotes > 1 % → aviso |

**Como ler (reescrever do zero; não copiar).** A mãe (Go) roda ao lado do Suricata:
1. **Arquivo:** abrir `eve.json` e "seguir" (`tail -F`): ler até o fim, esperar, ler mais; detectar **rotação** (o
   inode mudou ou o tamanho diminuiu → reabrir do início) — o Suricata reabre o arquivo ao receber `SIGHUP` (logrotate
   com `postrotate kill -HUP`) ou rotaciona sozinho (`rotate-interval`). Guardar o **deslocamento** lido em disco para
   não reprocessar após reinício. Alternativa sem arquivo: `filetype: unix_dgram` (cada linha chega como datagrama num
   socket Unix da mãe) ou `redis` (lista/canal).
2. **Decodificar por tipo:** `json.Decoder` linha a linha; olhar primeiro `event_type` (struct com só a parte comum +
   `json.RawMessage` para o resto) e decodificar o restante só para os tipos usados — economiza CPU (o eve de um
   escritório tem milhões de linhas/dia se `flow`/`dns` estiverem ligados).
3. **Reduzir na borda:** a mãe **não** manda o eve inteiro ao servidor. Manda: alertas filtrados (severidade e lista
   de SIDs ignorados por cliente), agregados por 5 min (DNS: top domínios por PC; flow: bytes por `app_proto` por IP),
   certificados novos (deduplicados por SHA1), MAC↔IP do DHCP, e estatísticas de saúde.
4. **Enriquecer no servidor:** `src_ip`/`dest_ip` → item do Patrimônio (pelo IP/MAC do inventário), para o alerta dizer
   "PC RECEPCAO-01" e não "192.168.0.37". Correlacionar pelo `flow_id` (alerta + tls + dns do mesmo fluxo = contexto
   completo).
5. **Supressão:** mesma ideia dos `threshold` do Suricata e do `$suppress_for` do Zeek: chave `(sid, src_ip, dest_ip)`,
   1 aviso por hora; lista de SIDs "barulhentos" ignorados por cliente.

**Configuração mínima sugerida do kit borda** (escrita por nós; nomes das opções são do `suricata.yaml`): `eve-log`
com `types: [alert, anomaly, dns, tls, dhcp (extended), flow, ssh, smb, rdp, stats]`, `community-id: yes`, `ethernet:
yes`, `app-layer.protocols.tls.ja4-fingerprints: yes`; regras: ET Open via `suricata-update` 1x/dia; `HOME_NET` = faixas
do cliente.

**Armadilhas:** `flow` e `dns` geram volume grande — rotação diária + retenção curta no disco da mãe; o `timestamp`
vem com fuso do sensor (converter); campos variam por versão (o `etc/schema.json` da versão instalada é a referência;
o projeto confere esse esquema no CI); com SPAN mal configurado (só uma direção) o Suricata vê fluxos pela metade
(ver `anomaly` e `stats`) — avisar em vez de confiar nos alertas.

**Testes:** gravar um eve.json de um pcap conhecido (`suricata -r teste.pcap -l saida/`) **uma vez** no Zima e usar o
arquivo resultante como entrada fixa dos testes do leitor (como o Suricata-Verify faz: entrada gravada + saída
esperada).

**Esforço:** médio (leitor + agregação + telas), grande se incluir instalação/gestão do Suricata nos clientes.

---

### 2. Impressões digitais TLS: JA3, JA3S e JA4

Links: palavras-chave em [`doc/userguide/rules/ja-keywords.rst`](https://github.com/OISF/suricata/blob/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/doc/userguide/rules/ja-keywords.rst),
implementação JA4 em [`rust/src/ja4.rs`](https://github.com/OISF/suricata/blob/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/rust/src/ja4.rs#L96-L160);
especificações públicas: JA3 (https://github.com/salesforce/ja3) e JA4 (https://github.com/FoxIO-LLC/ja4).

**O que são.** Um "retrato" do **programa cliente** a partir do primeiro pacote TLS (ClientHello), que vai em claro:
navegador, Windows Update, um malware ou um script Python têm combinações diferentes de versão, cifras e extensões.
Úteis para reconhecer software (e malware) **sem decifrar nada**.

- **JA3** (Salesforce, 2017): junta, em decimal, `versão TLS,cifras,extensões,curvas,formatos de ponto` (itens de cada
  lista separados por "-", ignorando os valores GREASE) e calcula **MD5** → 32 hex. **JA3S** faz o mesmo com o
  ServerHello (`versão,cifra escolhida,extensões`). Limitação: navegadores modernos **embaralham a ordem das extensões**
  (Chrome desde 2023), então o JA3 do mesmo navegador muda a cada conexão — o JA3 perdeu valor.
- **JA4** (FoxIO, 2023), formato `a_b_c`, ex.: `t13d1516h2_8daaf6152771_e5627efa2ab1`:
  - **a** (legível): `t` (TLS sobre TCP) ou `q` (QUIC); versão (`13`, `12`...); `d` se há SNI com nome, `i` se não;
    número de cifras (2 dígitos, máx. 99); número de extensões (2 dígitos, máx. 99, sem GREASE); primeiro e último
    caractere do **primeiro ALPN** (`h2`, `h1`, `00` se nenhum);
  - **b**: SHA-256 da lista de cifras **ordenadas**, em hex de 4 dígitos separados por vírgula → 12 primeiros hex;
  - **c**: SHA-256 de `extensões ordenadas (sem SNI e sem ALPN)` + `_` + `algoritmos de assinatura na ordem original`
    → 12 primeiros hex.
  Como ordena as listas, o JA4 **não muda** com o embaralhamento do Chrome; e a parte **a** já diz muito a olho
  ("cliente TLS 1.3 com SNI e HTTP/2").
- No Suricata: precisam ser ligados (`app-layer.protocols.tls.ja3-fingerprints` / `ja4-fingerprints: yes`, ou ligam
  sozinhos se uma regra usa); aparecem no `eve` (`tls.ja3`, `tls.ja3s`, `tls.ja4`, e em `quic`) e podem ser usados em
  regras (`ja3.hash`, `ja3.string`, `ja3s.hash`, `ja3s.string`, `ja4.hash`). O Suricata implementa **só o JA4 de
  cliente TLS/QUIC**, não os outros da família JA4+ (JA4S, JA4H, JA4X, JA4SSH...).

**Como usar no Patrimônio (reescrever do zero; não copiar).**
1. **Via eve (kit borda):** contar JA4 distintos por PC; um JA4 **nunca visto na rede** saindo de um PC → evento
   informativo ("programa novo falando TLS em RECEPCAO-01"); JA4 em lista de malware conhecida → alerta.
2. **Sem Suricata, no próprio PMon:** não é viável pegar o ClientHello de outros programas sem captura. Em vez disso,
   o PMon já sabe **o processo** de cada conexão — que é uma informação melhor que o JA4. Guardar o JA4 só para o kit borda.
3. **Para as nossas sondagens** (mãe testando TLS de servidores do cliente, 12-zeek.md item 1), o análogo do lado
   servidor é o **JA4S**/**JARM** — mas JA4S tem licença FoxIO (ver Avisos): não implementar sem ler a licença.

**Armadilhas:** listas públicas de JA3 "maliciosos" (ex.: abuse.ch SSLBL) têm muitos falsos positivos (bibliotecas
comuns como Python `requests` compartilham JA3 com malware); usar como **pista**, não como veredito.

**Esforço:** pequeno (consumir do eve) / não recomendado implementar o cálculo nós mesmos.

---

### 3. O processo de qualidade do Suricata (o que copiar como **prática**)

Links: [`doc/userguide/devguide/codebase/testing.rst`](https://github.com/OISF/suricata/blob/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/doc/userguide/devguide/codebase/testing.rst),
[`contributing/code-submission-process.rst`](https://github.com/OISF/suricata/blob/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/doc/userguide/devguide/contributing/code-submission-process.rst),
[`.github/workflows/`](https://github.com/OISF/suricata/tree/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/.github/workflows),
[`SECURITY.md`](https://github.com/OISF/suricata/blob/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/SECURITY.md),
[`rules/README.md` (faixas de SID reservadas)](https://github.com/OISF/suricata/blob/2dd24e7818f996b797e3cd280d5ff7e5d9e2a8a3/rules/README.md).

**O que eles fazem (resumo em português):**
- **Quatro camadas de teste:** testes de unidade em C e Rust (`make check`), especialmente para os parsers com bytes
  reais; **Suricata-Verify** (repositório separado): cada teste = um **pcap de entrada** + configuração/regras + uma lista
  de **verificações sobre a saída** (contagem de alertas, campos do eve) — protege contra refatoração que muda log;
  análise estática e dinâmica (clang `scan-build`, ASAN, CodeQL, Coverity, Coccinelle); **fuzzing** contínuo
  (OSS-Fuzz + CIFuzz em cada PR, alvos compilados com `--enable-fuzztargets`, e a nota de que esse binário não é
  para produção).
- **CI em cada PR** (GitHub Actions): compila em ~45 variações (AlmaLinux 8/9/10, CentOS Stream 9, Fedora 44, Ubuntu
  20.04/22.04/24.04, Debian 12/13, macOS, FreeBSD, OpenBSD, Windows MSYS2 com Npcap/libpcap/WinDivert, PF_RING), com
  ASAN, versões "mínima" e "sem JA3/JA4", e roda o **Suricata-Verify** e testes ao vivo (AF_PACKET/DPDK em namespaces) dentro do CI; testa plugins e a biblioteca, confere a **formatação** (clang-format da versão fixada), confere que **cada
  commit compila sozinho** (`commits.yml`), roda `cargo audit` (vulnerabilidades em dependências Rust, falha com
  aviso) e testa a versão mínima suportada do Rust, confere o **esquema do eve** (ordenado e completo), roda OpenSSF
  Scorecards.
- **Regras de commit/PR:** um assunto por commit; não misturar renomear/mover com alterar; mensagem com prefixo do
  subsistema e até 50 caracteres, corpo explicando; cada commit compilável; documentação em commit próprio com o mesmo
  número de chamado; PR com descrição e link do chamado; PR que falha no CI é fechado; recurso novo exige
  documentação e teste (Suricata-Verify ou unidade) e pcap mínimo que reproduz o problema.
- **Backports** guiados por documento próprio; **faixas de SID reservadas** por componente/protocolo (evita colisão
  de regras); **política de segurança** com contato privado.

**Como levar para o Patrimônio (prática, sem copiar texto):**
1. **"Entrada gravada + saída esperada"** para tudo que lê dados de fora: lotes do PMon, respostas SNMP de switch,
   saída de `iw`/`netsh`, eve.json, XML de NF-e — já existe `zima/testes`; padronizar uma pasta de amostras reais
   anonimizadas e um teste que compara a saída com um arquivo esperado (como o Suricata-Verify).
2. **Fuzzing dos parsers que recebem arquivo do usuário**: a guarda de arquivos (`uploadguard`) é o lugar óbvio —
   Node tem `jsfuzz`/`@jazzer.js/core` (Apache-2.0); Go tem `go test -fuzz` nativo (para os parsers do agente).
3. **Auditoria de dependências no CI**: `npm audit --omit=dev` no Node e `govulncheck ./...` no `monitor-agent`
   (equivalentes ao `cargo audit`), rodando no `zima/teste-semanal.sh`.
4. **Esquema da saída** conferido em teste: para as APIs que o app Android consome, um JSON Schema versionado e um
   teste que valida respostas reais contra ele.
5. **Cada commit compila e passa no `node --check`** — já é regra do CLAUDE.md; o Suricata acrescenta: não misturar
   "mover arquivo" com "mudar lógica" no mesmo commit (facilita revisão e reversão).

**Esforço:** pequeno a médio (são hábitos e alguns scripts).

## Avisos

- **GPL-2.0: reescrever do zero; não copiar** código (C, Rust, Lua, Python) do Suricata. **Documentação CC BY-NC 4.0:**
  não copiar texto da documentação para material do Patrimônio (uso comercial). Rodar o Suricata **sem modificar** e
  ler o `eve.json` é uso normal e não contamina o nosso código; **se o Patrimônio distribuir o binário do Suricata**
  no kit borda, é preciso cumprir a GPL-2.0 **para o Suricata** (oferecer o código-fonte correspondente, manter a
  licença) — o nosso agente, sendo programa separado que só lê o arquivo, continua fechado ("agregação").
- **Regras ET Open** (Emerging Threats, mantidas pela Proofpoint) têm **licença própria**, separada da do Suricata
  (o cabeçalho dos arquivos de regra traz o texto da licença do ET; regras antigas herdadas da comunidade Snort podem
  ser GPL-2.0) — conferir o arquivo de licença que vem no pacote baixado pelo `suricata-update` antes de redistribuir;
  baixar no cliente, da fonte, não versionar no nosso repositório. **ET Pro** é pago (assinatura). Outras fontes do
  `suricata-update` (abuse.ch SSLBL, OISF trafficid, tgreen hunting, Stamus...) têm termos próprios; algumas exigem
  cadastro/chave (ex.: Snort Talos/registered).
- **JA3** é da Salesforce sob BSD-3-Clause. **JA4** (cliente TLS) é BSD-3-Clause; o resto da família **JA4+** (JA4S,
  JA4H, JA4X, JA4SSH, JA4T, JA4L...) está sob a **FoxIO License 1.1**, que restringe uso para monetização sem licença
  comercial — ler antes de implementar qualquer JA4+ que não seja o JA4 simples. Há também pedido de patente da FoxIO
  sobre JA4+.
- O Suricata exige porta espelhada (SPAN) ou TAP e um computador com CPU/memória razoáveis (4 núcleos e 8 GB para um
  escritório de ~100 Mbit/s com ET Open); **não** é coisa para instalar em todo cliente — é produto "kit borda" para
  quem paga por segurança.
- Alertas de IDS têm muito **falso positivo** no começo: prever uma fase de "só registrar" de 2 semanas por cliente,
  ajustando SIDs ignorados, antes de mandar alerta para o celular.
- Conteúdo do `eve.json` (DNS, SNI, HTTP) identifica o que cada pessoa acessa: dado pessoal (LGPD); retenção curta e
  só agregados no servidor do Patrimônio.
