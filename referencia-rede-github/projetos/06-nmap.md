# 06 — Nmap (nmap/nmap)

| Campo | Valor |
|---|---|
| Link | https://github.com/nmap/nmap (site oficial: https://nmap.org) |
| Estrelas | ~14.114 (28/11/2026) |
| Commit analisado | `4568fbc1b89e` (24/11/2026) — lido pela API raw do GitHub, **sem clonar** |
| Linguagem | C/C++ (núcleo), Lua (NSE, os scripts), Python (Zenmap, Ndiff) |
| Licença | **NPSL 0.95 — Nmap Public Source License** (SPDX: `LicenseRef-NPSL-0.95`; o GitHub mostra `NOASSERTION`). Em uma frase: **permite usar o Nmap à vontade como ferramenta, mas trata como "obra derivada" qualquer software que copie código, leia os arquivos de dados (`nmap-service-probes`, `nmap-os-db`…) ou seja feito para rodar o Nmap e interpretar a saída — e obra derivada tem de ser distribuída sob a própria NPSL (com código aberto), ou exige a licença comercial "Nmap OEM".** |
| Maturidade | Altíssima: desde 1997, referência mundial de varredura de rede, ~600 scripts NSE, base de ~12 mil assinaturas de serviço. |

> ## REESCREVER DO ZERO; NÃO COPIAR
> Nada deste arquivo é código do Nmap. **Não copie código, não copie nem leia em tempo de execução os arquivos de dados
> do Nmap** (`nmap-service-probes`, `nmap-os-db`, `nmap-services`, `nmap-mac-prefixes`, `nmap-protocols`, `nmap-rpc`,
> `scripts/*.nse`, `nselib/*.lua`), e **não faça o Patrimônio/PMon "chamar o nmap e ler a saída"** como função do produto:
> pela seção 3 da NPSL isso tudo torna o nosso código "obra derivada". O que está abaixo é a descrição dos **protocolos
> públicos** (RFCs e especificações da Microsoft/OASIS) que os scripts usam, para escrever uma implementação própria.
> Os links (permalinks) servem só para quem quiser conferir o comportamento.
>
> Texto integral da licença: `licencas/06-nmap-LICENSE.txt`.

## O que o projeto faz

O Nmap descobre quais aparelhos existem numa rede, quais portas estão abertas e **o que está rodando em cada porta**
(nome do programa e versão), além de tentar adivinhar o sistema operacional pelo comportamento da pilha TCP/IP. Por
cima disso há o **NSE** (Nmap Scripting Engine): centenas de scripts em Lua que conversam com protocolos específicos —
pedem uma oferta ao servidor DHCP, leem o certificado TLS, perguntam ao Windows o nome e o domínio via RDP/SMB, procuram
aparelhos WS-Discovery etc. Vem junto o Zenmap (interface gráfica), o Ncat (canivete de conexões), o Nping (gerador de
pacotes) e o Ndiff (compara duas varreduras). Para nós interessa a **ideia** de vários desses scripts, para enriquecer a
varredura completa da "mãe" (pmon-server) com informação que hoje não temos.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está | Útil para nós? |
|---|---|---|---|
| Descoberta de hosts | ARP na rede local, ICMP echo/timestamp, TCP SYN/ACK em portas comuns, UDP | `targets.cc`, `scan_engine.cc` | já temos (ping+ARP) |
| Varredura de portas | SYN (meio-aberta), connect, UDP, FIN/NULL/Xmas, ACK, Window, Maimon, IP protocol, idle (zumbi), SCTP | `scan_engine*.cc` | já temos (TCP connect) |
| Detecção de serviço/versão (`-sV`) | sondas + banners comparados a ~12 mil expressões | `service_scan.cc`, arquivo de dados `nmap-service-probes` | **sim — a ideia** (seção 1) |
| Detecção de SO (`-O`) | ~16 testes TCP/IP (ISN, janela, opções TCP, IP ID, ICMP) comparados com `nmap-os-db` | `osscan2.cc` | não (pesado, impreciso atrás de NAT) |
| Traceroute (`--traceroute`) | TTL crescente com o protocolo que funcionou | `traceroute.cc` | talvez |
| Temporização (`-T0..-T5`), limites de taxa | controle de congestionamento próprio | `timing.cc` | referência |
| Evasão (fragmentação, iscas, MAC falso) | esconder a varredura | vários | **não** |
| Saídas (normal, XML, grepable) | | `output.cc` | não |
| NSE — motor de scripts | Lua com bibliotecas de protocolo (`nselib/`), fases prerule/hostrule/portrule/postrule, categorias (safe, default, discovery, intrusive, vuln, brute, exploit…) | `nse_main.lua`, `nselib/` | referência |
| `broadcast-dhcp-discover` | DHCPDISCOVER em broadcast; lista todos os servidores DHCP que respondem e o que oferecem | `scripts/broadcast-dhcp-discover.nse`, `nselib/dhcp.lua` | **sim** (seção 2 — DHCP clandestino) |
| `broadcast-dhcp6-discover`, `dhcp-discover` | o mesmo para DHCPv6 / unicast | `scripts/` | talvez |
| `broadcast-wsdd-discover` | WS-Discovery multicast: acha impressoras, PCs Windows, scanners | `scripts/broadcast-wsdd-discover.nse`, `nselib/wsdd.lua` | **sim** (seção 3) |
| `ssl-cert` | lê o certificado TLS (direto ou via STARTTLS em 13 protocolos) | `scripts/ssl-cert.nse`, `nselib/sslcert.lua` | **sim** (seção 4) |
| `ssl-enum-ciphers`, `ssl-heartbleed`, `ssl-poodle`… | cifras aceitas e falhas de TLS | `scripts/` | talvez (relatório de segurança) |
| `rdp-ntlm-info` | nome do computador, domínio e build do Windows pelo RDP com NLA | `scripts/rdp-ntlm-info.nse`, `nselib/rdp.lua`, `nselib/smbauth.lua` | **sim** (seção 5) |
| `rdp-enum-encryption`, `rdp-vuln-ms12-020` | níveis de segurança do RDP, falha antiga | `scripts/` | talvez |
| `smb-os-discovery` | SO, nome, domínio, floresta, FQDN, hora, via sessão SMB anônima | `scripts/smb-os-discovery.nse`, `nselib/smb.lua` | **sim** (seção 6) |
| `smb2-security-mode`, `smb2-time`, `smb-protocols`, `smb-security-mode` | assinatura SMB obrigatória?, dialetos aceitos (SMBv1 ligado?), hora | `scripts/` | **sim** (alerta "SMBv1 ligado", seção 6) |
| `smb-enum-shares`, `smb-enum-users`, `smb-vuln-*` | compartilhamentos, usuários, falhas (EternalBlue…) | `scripts/` | não (intrusivo) |
| `http-title`, `http-headers`, `http-server-header`, `http-favicon` | título, cabeçalhos, hash do favicon | `scripts/` | já temos título |
| `snmp-info`, `snmp-sysdescr`, `snmp-interfaces` | SNMP básico | `scripts/` | já temos |
| `nbstat`, `broadcast-netbios-master-browser` | nome NetBIOS (UDP 137) | `scripts/` | já temos |
| `broadcast-upnp-info`, `upnp-info` | SSDP M-SEARCH | `scripts/` | já temos |
| `broadcast-dns-service-discovery`, `dns-service-discovery` | mDNS/DNS-SD | `scripts/` | já temos |
| `broadcast-listener` | escuta passiva (CDP, LLDP, HSRP, DHCP, NetBIOS, SSDP…) | `scripts/broadcast-listener.nse` | talvez |
| `lltd-discovery` | LLTD da Microsoft (topologia de Windows) | `scripts/` | talvez |
| `ipp-enum`, `pjl-ready-message`, `cups-info` | impressoras (IPP/PJL/CUPS) | `scripts/` | talvez |
| `ntp-info`, `ntp-monlist` | servidor de hora | `scripts/` | talvez |
| `banner` | lê o banner que o serviço manda sozinho | `scripts/banner.nse` | **sim** (seção 1) |
| Força bruta (`*-brute`), exploração (`*-vuln-*`, categoria exploit) | ataque | `scripts/` | **não** |
| Zenmap | interface gráfica, topologia radial | `zenmap/` | não |
| Ncat | netcat moderno (TLS, proxy, broker) | `ncat/` | não |
| Nping | gerador de pacotes / medição | `nping/` | não |
| Ndiff | diferença entre duas varreduras XML | `ndiff/` | **sim — a ideia** (histórico de mudanças da rede) |

## Funções úteis em detalhe (só ideias e protocolos — reescrever do zero)

### 1. Identificação de serviço por sonda e banner (ideia do `-sV`)

**Permalinks:** motor `service_scan.cc` — https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/service_scan.cc ;
documentação da técnica: https://nmap.org/book/vscan.html e https://nmap.org/book/vscan-technique.html

**Como funciona (técnica, em palavras):**
1. Conecta na porta aberta e **espera um tempo sem mandar nada** (a "sonda nula", ~5–6 s). Muitos serviços se apresentam
   sozinhos: SSH (`SSH-2.0-OpenSSH_9.6`), FTP (`220 ...`), SMTP (`220 mail.cliente ESMTP Postfix`), POP3 (`+OK`),
   IMAP (`* OK`), MySQL (pacote de saudação com a versão em texto), VNC (`RFB 003.008`), RTSP de câmeras etc.
2. Se nada vier (ou não for reconhecido), manda **sondas em ordem de "raridade"** (as mais úteis primeiro), escolhendo
   as que fazem sentido para aquela porta: requisição HTTP `GET / HTTP/1.0` e `OPTIONS`, `\r\n\r\n` genérico, consulta
   DNS "version.bind", pedido RPC, `HELP`, `EHLO`, cliente TLS Hello, SMB Negotiate, pedido NetBIOS etc. Cada sonda tem
   tempo de espera próprio e lista de portas onde é provável.
3. Cada resposta é comparada com **expressões regulares** que extraem produto, versão, informação extra, nome do host,
   tipo de aparelho e SO. Existem "casamentos fortes" (`match`: identificou de vez) e "fracos" (`softmatch`: sabe que é,
   por ex., HTTP, mas continua mandando só as sondas daquele serviço para achar a versão).
4. Se a resposta indicar TLS, abre TLS e **refaz** o processo por dentro (assim descobre HTTP dentro de HTTPS).
5. Se a conexão é aceita e fechada sem dados em todas as sondas, marca `tcpwrapped` (firewall/TCP wrapper na frente).
6. Algumas portas são **excluídas de propósito**: o próprio arquivo de sondas começa excluindo TCP 9100–9107 (JetDirect)
   porque qualquer texto enviado para essas portas **sai impresso** na impressora do cliente.

**Como reescrever (Go, na "mãe", dentro da varredura completa que já existe):**
- Monte **a nossa própria** pequena tabela de assinaturas, escrita do zero a partir de banners que nós mesmos coletamos
  nos clientes (e de documentação pública de cada protocolo). Comece com ~30 serviços que importam para um MSP: SSH,
  FTP, SMTP, POP3/IMAP, HTTP (cabeçalho `Server:`), RDP (resposta X.224, ver seção 5), SMB (seção 6), MySQL/MariaDB,
  PostgreSQL (`SSLRequest` → `S`/`N`), MSSQL (TDS prelogin, versão no token VERSION), VNC (`RFB`), RTSP (câmeras),
  Telnet (negociação IAC `0xFF`), MQTT, Modbus (502), BACnet, impressoras (IPP 631, LPD 515), Mikrotik Winbox (8291),
  Ubiquiti (UDP 10001), RustDesk.
- Ordem: banner passivo (2–3 s) → sonda específica da porta conhecida → `GET / HTTP/1.0\r\n\r\n` → TLS Hello. **No máximo
  3 sondas por porta** (para não parecer ataque nem travar aparelho frágil).
- **Nunca** mande nada para 9100–9107 nem para portas de automação industrial sem o técnico pedir.
- Guarde no banco: porta, protocolo, `servico`, `produto`, `versao`, `banner_bruto` (primeiros 256 bytes, sem caracteres
  de controle), data. Mudou a versão entre duas varreduras → evento (ideia do Ndiff: "o roteador do cliente X trocou de
  firmware", "abriu a porta 3389 para a internet").
- **Testes:** gravar banners reais (anonimizados) como arquivos de teste; servidor falso local que responde cada banner.
- **Esforço:** médio (motor) + contínuo (assinaturas).

### 2. `broadcast-dhcp-discover` — achar servidores DHCP (inclusive o clandestino)

**Permalinks:** https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/scripts/broadcast-dhcp-discover.nse
e a biblioteca https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/nselib/dhcp.lua

**O que faz.** Manda um **DHCPDISCOVER** em broadcast e lista **todas** as ofertas (DHCPOFFER) que chegam em até 10 s,
de cada servidor. Em rede de cliente, duas respostas = há um roteador/repetidor Wi-Fi doméstico distribuindo IP
(problema clássico de "metade da rede caiu"). Não pede o IP de verdade (não manda DHCPREQUEST), então não consome
endereço; usa um MAC fixo inventado para não esgotar o pool.

**Protocolo (RFC 2131 / RFC 2132), para reescrever:**
- Transporte: UDP origem 0.0.0.0:68 → destino 255.255.255.255:67. O Nmap monta o quadro Ethernet na mão e escuta por pcap
  (precisa de root) porque a resposta vai para o MAC/IP que ainda não existe. **Alternativa mais simples para nós:** abrir
  socket UDP na porta 68 com `SO_BROADCAST` e `SO_REUSEADDR` e marcar a flag **broadcast** (0x8000) no pedido — assim o
  servidor responde em broadcast e o socket comum recebe. Precisa de privilégio para usar a porta 68 (Linux:
  `CAP_NET_BIND_SERVICE`; Windows: porta 68 costuma estar com o serviço Cliente DHCP — no Windows use pcap/Npcap ou rode
  só na mãe Linux).
- Pacote BOOTP (236 bytes fixos + opções):
  `op`=1 (pedido) · `htype`=1 (Ethernet) · `hlen`=6 · `hops`=0 · `xid` (4 bytes aleatórios — guarde para casar a
  resposta) · `secs`=0 · `flags`=0x8000 · `ciaddr`, `yiaddr`, `siaddr`, `giaddr` = 0 · `chaddr` = MAC (6 bytes + 10 de
  zeros) · `sname` 64 zeros · `file` 128 zeros · **cookie mágico** `63 82 53 63`.
- Opções (tipo, tamanho, valor): `53` (tipo da mensagem) = 1 DISCOVER; `55` (lista de parâmetros pedidos) = 1 máscara,
  3 roteador, 6 DNS, 15 domínio, 28 broadcast, 51 tempo de concessão, 54 identificador do servidor, 42 NTP, 66/67 (boot,
  útil para ver PXE); opcional `61` identificador do cliente; fim = `255`.
- Resposta: `op`=2, mesmo `xid`, cookie igual; `yiaddr` = IP oferecido; opção 53 = 2 (OFFER); opção 54 = IP do servidor;
  depois roteador, máscara, DNS, domínio, concessão (segundos, 4 bytes). Leia opções até `255` respeitando o tamanho de
  cada uma; ignore as desconhecidas.
- Saída sugerida: lista `{ servidor (op. 54), ip_origem, mac_origem, ip_oferecido, mascara, gateway, dns[], dominio, concessao }`.

**Como importar.** Tarefa nova da mãe "procurar servidores DHCP" (a cada 6 h e sob demanda pelo técnico), resultado
mandado ao Patrimônio. Regra: mais de um servidor, ou servidor diferente do cadastrado no patrimônio do cliente → evento
"DHCP desconhecido na rede: 192.168.0.1 (MAC …, fabricante pelo OUI …)". **Armadilhas:** VLANs — só vê o segmento da
placa da mãe; relay (`giaddr`) mascara o servidor real; Wi-Fi em modo cliente às vezes bloqueia broadcast; use MAC
"localmente administrado" (segundo bit do primeiro byte = 1, ex. `02:...`) para não colidir com MAC real. **Testes:**
servidor DHCP falso em contêiner (dnsmasq) numa rede docker isolada. **Esforço:** médio.

### 3. `broadcast-wsdd-discover` — WS-Discovery (impressoras, scanners, PCs Windows)

**Permalinks:** https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/scripts/broadcast-wsdd-discover.nse
e https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/nselib/wsdd.lua

**O que faz.** Manda uma mensagem SOAP "Probe" em multicast e coleta os "ProbeMatch" de quem responde. Respondem PCs
Windows (serviço "Publicação de Recurso de Descoberta de Função", tipo `pub:Computer`), impressoras e multifuncionais
(`wprt:PrintDeviceType`, `wscn:ScanDeviceType`), NAS e alguns NVR. A resposta traz um **UUID estável do aparelho** e o
endereço do serviço de metadados (`XAddrs`, ex. `http://192.168.0.50:5357/<uuid>/`).

**Protocolo (WS-Discovery 1.1, OASIS — https://docs.oasis-open.org/ws-dd/discovery/1.1/os/wsdd-discovery-1.1-spec-os.html):**
- UDP para **239.255.255.250:3702** (IPv6: `FF02::C`). O Nmap manda o pacote 2 vezes (UDP perde) e espera ~5 s.
- Corpo: envelope SOAP 1.2 (`http://www.w3.org/2003/05/soap-envelope`) com cabeçalhos de WS-Addressing:
  `Action` = `http://docs.oasis-open.org/ws-dd/ns/discovery/2009/01/Probe` (ou, na versão 2005 usada pelo Windows,
  `http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe`), `MessageID` = `urn:uuid:<uuid novo>`, `To` =
  `urn:docs-oasis-open-org:ws-dd:ns:discovery:2009:01` (2005: `urn:schemas-xmlsoap-org:ws:2005:04:discovery`); corpo
  `<Probe/>` vazio (= "todos") ou com `<Types>` para filtrar. **Mande as duas versões** (2005 e 2009): Windows e
  impressoras respondem à 2005; aparelhos mais novos à 2009.
- Resposta (`ProbeMatches`): para cada `ProbeMatch` leia `EndpointReference/Address` (o UUID `urn:uuid:...`, chave
  estável do aparelho mesmo se o IP mudar), `Types` (ex. `wsdp:Device pub:Computer`), `XAddrs` (URL), `MetadataVersion`.
- Passo opcional (não feito pelo script, mas valioso): `HTTP POST` de um `Get` (WS-Transfer,
  `http://schemas.xmlsoap.org/ws/2004/09/transfer/Get`) no `XAddrs` devolve **fabricante, modelo, número de série, nome
  amigável e firmware** (`ThisModel`/`ThisDevice`) — ótimo para preencher o patrimônio de impressoras sem SNMP.

**Como importar.** Na varredura completa da mãe (junto de SSDP e mDNS que já temos). Leia o XML com um analisador
**sem DTD/entidades** (o XML vem da rede: risco de XXE) e com limite de tamanho (64 KB). Use o UUID como identificador
auxiliar do aparelho no "dispositivos encontrados". **Armadilhas:** o Nmap usa expressões regulares sobre o XML (frágil);
prefira analisador XML de verdade com namespaces; respostas chegam do IP de origem — confira que é da sub-rede local;
o firewall do Windows bloqueia o 3702 em rede "Pública". **Testes:** gravar ProbeMatch real de uma impressora e de um
Windows como arquivos de teste. **Esforço:** pequeno a médio.

### 4. `ssl-cert` — certificado TLS, direto ou por STARTTLS

**Permalinks:** https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/scripts/ssl-cert.nse
e https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/nselib/sslcert.lua

**O que faz.** Para cada porta TLS (ou porta de protocolo que aceita STARTTLS) faz o handshake e mostra: Subject (CN,
O, ST, C), nomes alternativos (SAN), emissor, tipo e tamanho da chave pública, algoritmo de assinatura, validade (não
antes / não depois) e impressões digitais MD5/SHA-1/SHA-256; em modo detalhado, o PEM inteiro. Detalhe útil: nomes em
UTF-16 (comum em certificado de aparelho embarcado) são detectados pelo byte zero alternado e convertidos.

**Como cada protocolo sobe para TLS (descrição dos protocolos públicos; a biblioteca do Nmap trata 13):**
| Serviço / porta | Como pedir TLS |
|---|---|
| SMTP 25/587 | ler `220`, `EHLO nome`, ler até linha `250 ` final, `STARTTLS`, esperar `220` (RFC 3207) |
| IMAP 143 | ler `* OK`, `a1 STARTTLS`, esperar `a1 OK` (RFC 3501) |
| POP3 110 | ler `+OK`, `STLS`, esperar `+OK` (RFC 2595) |
| FTP 21 | ler `220`, `AUTH TLS`, esperar `234` (RFC 4217) |
| LDAP 389 | ExtendedRequest com OID `1.3.6.1.4.1.1466.20037` (RFC 4511), esperar resultCode 0 |
| PostgreSQL 5432 | enviar 8 bytes: tamanho `00000008` + código `04D2162F` (80877103, "SSLRequest"); resposta `S` = aceita, `N` = não |
| MySQL 3306 | ler saudação, ver flag CLIENT_SSL, responder SSLRequest curto, então TLS |
| MSSQL 1433 | TDS PRELOGIN com ENCRYPTION; o TLS vai **dentro** de pacotes TDS (caso especial) |
| XMPP 5222/5269 | `<stream>` + `<starttls xmlns='urn:ietf:params:xml:ns:xmpp-tls'/>`, esperar `<proceed/>` |
| NNTP 119, LMTP, VNC 5900 (VeNCrypt) | variantes semelhantes |
| HTTPS 443, IMAPS 993, POP3S 995, SMTPS 465, LDAPS 636, RDP 3389 (TLS após X.224) | TLS direto |

**Como importar.** Já descrevemos código **permissivo** para TLS/STARTTLS SMTP+IMAP em `07-gatus.md` (Apache-2.0) —
use aquele como base e acrescente POP3, FTP e PostgreSQL seguindo as RFCs acima. Para o inventário: guardar SHA-256 do
certificado por porta; **certificado trocou** → evento; vence em < 30 dias → aviso; autoassinado em serviço exposto à
internet → aviso no relatório. **Armadilhas:** sempre SNI; aparelhos antigos só falam TLS 1.0/SSLv3 — o Go recusa por
padrão (`MinVersion`), para leitura de inventário aceite `tls.VersionTLS10` com `InsecureSkipVerify` só nesse contexto
de leitura; não guarde a chave pública inteira, só tipo/bits/impressão. **Esforço:** pequeno.

### 5. `rdp-ntlm-info` — nome, domínio e build do Windows pela porta 3389

**Permalinks:** https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/scripts/rdp-ntlm-info.nse ,
https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/nselib/rdp.lua ,
https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/nselib/smbauth.lua (função `get_host_info_from_security_blob`)

**O que faz.** Sem usuário nem senha, descobre de um Windows com RDP+NLA: nome NetBIOS do computador e do domínio, nome
DNS do computador (FQDN), domínio DNS, floresta, **versão do Windows (major.minor.build, ex. 10.0.19045)** e **hora do
sistema**. Funciona porque o servidor, ao receber o primeiro passo de uma autenticação NTLM, responde com um
"desafio" que traz esses dados (é comportamento normal e documentado do NTLM).

**Protocolo (MS-RDPBCGR, MS-CSSP, MS-NLMP), para reescrever:**
1. TCP 3389. Enviar **X.224 Connection Request** dentro de TPKT: TPKT = `03 00` + tamanho total (2 bytes, big-endian);
   X.224 = tamanho do cabeçalho (1 byte), código `E0` (CR), dst-ref `00 00`, src-ref `00 00`, classe `00`; depois o
   texto opcional `Cookie: mstshash=<nome>\r\n`; depois **RDP_NEG_REQ** (8 bytes, little-endian): tipo `01`, flags `00`,
   tamanho `08 00`, protocolos pedidos (4 bytes) = `PROTOCOL_SSL (1) | PROTOCOL_HYBRID (2) | PROTOCOL_HYBRID_EX (8)` = `0x0B`.
2. Resposta X.224 Connection Confirm (`D0`) com **RDP_NEG_RSP** (tipo `02`, protocolo escolhido) ou RDP_NEG_FAILURE
   (tipo `03`, com código: ex. 5 = "HYBRID_REQUIRED_BY_SERVER"). Isso já diz se o NLA está ligado — informação útil por si
   só ("RDP sem NLA exposto" é risco).
3. Iniciar **TLS** no mesmo socket (sem validar certificado: o do RDP é autoassinado; aproveite e leia validade/CN).
4. Dentro do TLS, mandar uma estrutura **TSRequest** (MS-CSSP, codificada em ASN.1 DER): versão + `negoTokens` contendo um
   **NTLM NEGOTIATE_MESSAGE** (MS-NLMP 2.2.1.1): assinatura `NTLMSSP\0`, tipo `1` (4 bytes LE), flags de negociação
   (4 bytes LE; o Nmap imita um Windows 10 com `0xE20882B7` = UNICODE, OEM, REQUEST_TARGET, SIGN, SEAL, LM_KEY,
   NTLM, ALWAYS_SIGN, EXTENDED_SESSIONSECURITY, VERSION, 128, KEY_EXCH, 56 — bits definidos em MS-NLMP 2.2.2.5), campos de domínio/estação vazios (tamanho 0, offset 0), e a estrutura VERSION
   (8 bytes: major, minor, build LE, 3 reservados, revisão NTLM `0x0F`).
5. Ler a resposta, **procurar a sequência `NTLMSSP\0`** e interpretar o **CHALLENGE_MESSAGE** (MS-NLMP 2.2.1.2):
   - offset 0: assinatura (8) · 8: tipo = 2 (4) · 12: TargetName (tamanho 2, máx 2, offset 4) · 20: flags (4) ·
     24: desafio do servidor (8) · 32: reservado (8) · 40: TargetInfo (tamanho 2, máx 2, offset 4) ·
     48: VERSION (8 bytes, só se a flag NEGOTIATE_VERSION estiver ligada): major (1), minor (1), build (2, LE),
     reservado (3), revisão (1, `0x0F`).
   - TargetName (UTF-16LE) = "realm" (nome do domínio ou do computador).
   - TargetInfo = lista de **AV_PAIR**: `AvId` (2 bytes LE), `AvLen` (2 bytes LE), valor. IDs: `1` nome NetBIOS do
     computador · `2` nome NetBIOS do domínio · `3` nome DNS do computador (FQDN) · `4` domínio DNS · `5` floresta DNS ·
     `6` flags · `7` **timestamp** (FILETIME: 8 bytes LE, unidades de 100 ns desde 01/01/1601 → Unix =
     `valor / 10 000 000 − 11 644 473 600`) · `9` nome do alvo · `0` = fim. Textos em UTF-16LE.
6. Fechar a conexão (não continuar a autenticação).

**Como importar (Go, na mãe):** módulo próprio `internal/ntlminfo` com duas funções escritas do zero a partir da
MS-NLMP: `montaNegotiate()` e `leChallenge([]byte) (Info, error)` — **a mesma `leChallenge` serve para RDP, SMB2
(seção 6), HTTP com `WWW-Authenticate: NTLM` (IIS/Exchange/OWA) e MSSQL**. Para o ASN.1 do TSRequest use
`encoding/asn1` da biblioteca padrão. Saída para o Patrimônio: `{ computador, dominio, fqdn, floresta, versao_windows,
build, hora_remota, nla: true/false }`. Use para: preencher nome/SO de PCs sem agente; comparar hora remota com a nossa
(relógio errado quebra Kerberos); alertar Windows de build sem suporte (ex.: 10.0.17763 = 1809). Tabela build → nome
comercial do Windows: fazer a nossa a partir da documentação pública da Microsoft. **Armadilhas:** limitar a leitura
(64 KB) e validar todos os offsets contra o tamanho (pacote vem da rede); alguns Windows só respondem após TLS 1.2;
a negociação para antes do AUTHENTICATE (não gera "falha de logon"), mas o RD Gateway e
alguns antivírus/EDR registram a conexão — faça no máximo 1 vez por dia por host.
**Testes:** gravar um CHALLENGE real (de um Windows de laboratório) como arquivo de teste; casos com TargetInfo vazio e
offsets inválidos. **Esforço:** médio.

### 6. `smb-os-discovery` — SO, nome e domínio pela porta 445

**Permalinks:** https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/scripts/smb-os-discovery.nse
e https://github.com/nmap/nmap/blob/4568fbc1b89e0dd6ff12becc9c7743d2a94a8727/nselib/smb.lua (função `get_os`)

**O que faz (no Nmap).** Abre uma sessão **SMBv1** anônima/convidado: a resposta do *Session Setup AndX* traz em texto
"NativeOS" (ex. `Windows Server 2008 R2 Standard 7601 Service Pack 1`) e "NativeLanMan", além de domínio e servidor; a
negociação traz hora e fuso. Uma segunda sessão (com segurança estendida) extrai do desafio NTLM o FQDN, o domínio DNS
e a floresta. Monta também um CPE (`cpe:/o:microsoft:windows_7::sp1`). Para Samba, a versão vem em NativeLanMan
(`Samba 4.x`).

**Limitação atual e como reescrever melhor.** Windows 10/11 e Server 2019+ vêm **com SMBv1 desligado**, então o texto
NativeOS não existe mais. O caminho moderno, todo documentado em MS-SMB2:
1. TCP 445, cabeçalho NetBIOS de sessão (4 bytes: `00` + tamanho em 3 bytes big-endian).
2. **SMB2 NEGOTIATE** (cabeçalho SMB2 de 64 bytes começando com `FE 'S' 'M' 'B'`, comando `0x0000`) oferecendo dialetos
   `0x0202, 0x0210, 0x0300, 0x0302, 0x0311` (para 3.1.1 é obrigatório o contexto de pré-autenticação SHA-512).
   A resposta traz: **dialeto escolhido**, **SecurityMode** (bit 0x02 = assinatura obrigatória), **ServerGuid**,
   **SystemTime** (FILETIME), capacidades e um token SPNEGO.
3. **SMB2 SESSION_SETUP** com SPNEGO (ASN.1) contendo o mesmo **NTLM NEGOTIATE** da seção 5 → a resposta
   (`STATUS_MORE_PROCESSING_REQUIRED`, `0xC0000016`) traz o **CHALLENGE** com nome, domínio, FQDN, floresta, **versão
   (build)** e hora — mesma função `leChallenge`.
4. Para saber se o **SMBv1 ainda está ligado** (risco de segurança que vale alerta): mandar um NEGOTIATE SMB1 (cabeçalho
   `FF 'S' 'M' 'B'`, comando `0x72`, dialeto `NT LM 0.12`) e ver se responde.

**Como importar.** Tarefa da mãe na varredura completa, só para hosts com 445 aberto, 1 vez por dia. Saída:
`{ versao_windows, build, computador, dominio, fqdn, smb_dialeto_max, smb_assinatura_obrigatoria, smbv1_ligado, hora }`.
Regras de evento: "SMBv1 ligado em <PC>", "assinatura SMB não obrigatória no servidor de arquivos", "relógio X min
diferente". Bibliotecas Go com licença permissiva que já implementam SMB2/NTLM (ex.: `github.com/hirochachacha/go-smb2`,
BSD-2-Clause; `github.com/Azure/go-ntlmssp`, MIT) — **confira a licença no commit exato antes de usar**. **Armadilhas:**
sem credenciais o Windows recusa o *logon* anônimo, mas o desafio NTLM vem **antes** disso (é o que interessa); nunca
tente senhas; antivírus/EDR pode marcar como "reconhecimento" — documente no contrato que a mãe faz inventário.
**Esforço:** médio.

## Avisos

- **Licença NPSL (o mais importante):** não copiar código; não ler/embutir os arquivos de dados do Nmap
  (`nmap-service-probes`, `nmap-os-db`, `nmap-services`, `nmap-mac-prefixes`…); não construir função do produto que
  "execute o nmap e interprete o resultado" — tudo isso é "obra derivada" pela seção 3 da licença. Usar o Nmap
  manualmente como ferramenta do técnico é permitido. Se um dia o sistema oferecer varredura Nmap para clientes pela
  internet, a seção 6 ("Externally Deploy") exige aviso visível "usa o Nmap Security Scanner" com link para nmap.org.
- **Arquivos de dados com licença à parte:** os próprios cabeçalhos dizem "(C) 1998-2026 Insecure.Com LLC, distribuído
  sob a NPSL"; o `nmap-mac-prefixes` deriva da lista pública da IEEE — para fabricante pelo MAC, continue usando a lista
  **da IEEE diretamente** (como já fazemos), não a do Nmap.
- **Marca:** "Nmap" é marca registrada; não usar no nome de telas/funções.
- **Ética e contrato:** sondagem ativa (DHCP, NTLM, sondas de serviço) só em redes de clientes com contrato que autorize
  inventário; nada de força bruta ou scripts de vulnerabilidade intrusivos.
- Nunca mandar sondas para 9100–9107 (impressão), nem para CLPs/automação (502 Modbus, 102 S7, 44818 EtherNet/IP) sem
  pedido explícito: aparelhos frágeis podem travar.
