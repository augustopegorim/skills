# 19 — LibreNMS

| Campo | Valor |
|---|---|
| Projeto | LibreNMS — https://github.com/librenms/librenms |
| Estrelas | 5.036 (API do GitHub em 28/11/2026) |
| Commit analisado | `969add1e8459` (28/11/2026, branch `master`) |
| Linguagens | PHP (Laravel), Python (serviço de despacho/poller), JavaScript, YAML (definições de SO e sensores) |
| Licença | **GPL-3.0-or-later** (com exceções para pacotes de terceiros incluídos; texto integral em `licencas/19-librenms-LICENSE.txt`) |
| O que a licença permite | Usar e estudar livremente; copiar ou derivar código obriga a distribuir o resultado também sob GPL-3.0 (com o código-fonte). |
| Maturidade | Alta: comunidade grande, ~825 definições de sistema operacional/fabricante, lançamentos mensais. |

> **Regra para este projeto: reescrever do zero; não copiar.** Nada de código PHP nem dos arquivos YAML de
> definição (`resources/definitions/…`) foi copiado; abaixo só descrições, nomes de MIB/OID públicos (RFCs e MIBs
> de fabricante) e links. O Oxidized (backup de configuração) é **outro projeto**, Apache-2.0, ver §4.4.

Base dos links: `https://github.com/librenms/librenms/blob/969add1e845913f00c1c6dd927308e954c017af7/`

---

## 1. O que o projeto faz

O LibreNMS é um sistema de monitoramento de redes focado em SNMP: você cadastra (ou ele descobre sozinho) roteadores,
switches, rádios, nobreaks, servidores, e ele identifica o fabricante/modelo, descobre portas, VLANs, vizinhos
(LLDP/CDP), tabelas de MAC (FDB) e ARP, sensores (temperatura, tensão, potência óptica de SFP), e faz gráficos de
tudo a cada 5 minutos. Tem alertas por regras, dependência entre aparelhos (o pai caiu, não alarma os filhos),
disponibilidade em %, mapas automáticos, busca global de MAC/IP ("em que porta está este computador?"), integração
com Oxidized para guardar a configuração dos aparelhos, recebimento de syslog e traps, cobrança por tráfego
(95º percentil) e uma API REST.

---

## 2. Lista completa de recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Detecção de SO/fabricante (os_detection) | Identifica o sistema pelo `sysObjectID`/`sysDescr` com regras YAML | `resources/definitions/os_detection/*.yaml` (825 arquivos), `LibreNMS/OS/*.php` (259) | **sim** |
| Descoberta de dados do SO (os_discovery) | Versão, hardware, serial, sensores por YAML | `resources/definitions/os_discovery/*.yaml` | sim |
| Autodescoberta de aparelhos | Por vizinhos LLDP/CDP/OSPF/BGP/ARP, varredura de faixa (`snmp-scan.py`), xDP | `LibreNMS/Modules/DiscoveryProtocols.php`, `DiscoveryArp.php`, `doc/Extensions/Auto-Discovery.md` | sim |
| Disponibilidade e status | Ping (fping), SNMP; métodos que "afetam disponibilidade" | `app/Actions/Device/CheckDeviceAvailability.php`, `SetDeviceAvailability.php` | sim |
| Disponibilidade % (dia/semana/mês/ano) | Calcula % de tempo no ar a partir das quedas registradas | `LibreNMS/Device/Availability.php`, `LibreNMS/Modules/Availability.php` | **sim** |
| Mapa de disponibilidade | Mosaico verde/vermelho de todos os aparelhos | `app/Http/Controllers/Maps/AvailabilityMapController.php` | sim (já temos parecido) |
| Dependência entre aparelhos | Pais/filhos; não alarma filhos quando todos os pais caem | `doc/Alerting/Device-Dependencies.md`, `app/Http/Controllers/DeviceDependencyController.php`, `Maps/DeviceDependencyController.php` | **sim** |
| Mapa de dependências | Grafo dos pais/filhos | `doc/Extensions/Dependency-Map.md` | sim |
| Alertas por regras | Construtor de regras (SQL gerado), modelos de mensagem, atraso, intervalo, contagem | `doc/Alerting/Rules.md`, `LibreNMS/Alert/` | sim |
| Transportes de alerta | E-mail, Telegram, Slack, Teams, ntfy, PagerDuty, webhooks… | `LibreNMS/Alert/Transport/` | não (temos ntfy/push) |
| Portas (IF-MIB) | Tráfego, erros, descartes, estado, velocidade, descrição | `includes/polling/ports.inc.php`, `LibreNMS/Modules/` | sim (já temos) |
| Análise da descrição da porta | Convenção `Cust: Nome (Note)` para clientes/links | `doc/Extensions/Interface-Description-Parsing.md` | sim (ideia) |
| VLANs | Q-BRIDGE-MIB e MIBs de fabricante, VLAN por porta | `LibreNMS/Modules/Vlans.php`, `LibreNMS/OS/Traits/QBridgeMib.php` | sim (já temos) |
| FDB (tabela de MAC) | MAC ↔ porta ↔ VLAN com primeira/última vez visto | `LibreNMS/Modules/FdbTable.php`, `LibreNMS/OS/Traits/BridgeMib.php`, `app/Models/PortsFdb.php` | **sim** |
| ARP | IP ↔ MAC por interface/VRF | `LibreNMS/Modules/ArpTable.php` | **sim** |
| Busca global de MAC/IP | Caixa de busca acha MAC/IP e a porta de acesso | `app/Http/Controllers/Ajax/Search/FdbSearchController.php`, `ArpSearchController.php` | **sim** |
| STP | Instâncias, raiz, porta raiz, mudanças de topologia, estado por porta | `LibreNMS/Modules/Stp.php`, `LibreNMS/OS/Traits/BridgeMib.php`, `app/Observers/StpObserver.php` | **sim** |
| Vizinhos LLDP/CDP/xDP | Tabela de vizinhos e mapa de rede | `LibreNMS/Modules/DiscoveryProtocols.php` | sim (já temos LLDP) |
| Mapa de rede automático / personalizado | Desenho por vizinhos; editor de mapas | `doc/Extensions/Network-Map.md`, `Custom-Map.md` | não (temos topologia) |
| Entidades físicas (ENTITY-MIB) | Chassi, módulos, fontes, ventoinhas, SFPs com serial | `LibreNMS/Modules/EntityPhysical.php`, `LibreNMS/OS/Traits/EntityMib.php` | sim |
| Transceivers (SFP/SFP+/QSFP) | Fabricante, modelo, serial, comprimento de onda, distância, DDM | `LibreNMS/Modules/Transceivers.php`, `app/Models/Transceiver.php`, `database/migrations/2024_03_27_123152_create_transceivers_table.php` | **sim** |
| Sensores (ENTITY-SENSOR-MIB, fabricante) | Temperatura, tensão, corrente, potência óptica dBm, ventoinha, estado | `LibreNMS/Modules/Sensors.php`, `LibreNMS/OS/Traits/EntitySensorMib.php`, `CiscoEntitySensorMib.php` | **sim** |
| Sensores sem fio | Clientes, SNR, frequência, CCQ de rádios (Ubiquiti, Mikrotik…) | `doc/Developing/os/Wireless-Sensors.md`, `LibreNMS/Modules/Wireless.php` | sim |
| Processadores, memória, armazenamento | HOST-RESOURCES e MIBs de fabricante | `LibreNMS/Modules/Processors.php`, `Mempools.php`, `Storage.php` | não (PMon já tem) |
| Suprimentos de impressora | Toner/tambor (Printer-MIB) | `LibreNMS/Modules/PrinterSupplies.php` | não (já temos) |
| Rotas, BGP, OSPF, IS-IS, MPLS, VRF | Protocolos de roteamento | `LibreNMS/Modules/BgpPeers.php`, `Ospf.php`, `Routes.php`, `Vrf.php`… | não (pouco uso em PME) |
| SLA/IP SLA, QoS | Testes de SLA dos roteadores, filas QoS | `LibreNMS/Modules/Slas.php`, `Qos.php` | não |
| Segurança de porta / NAC | Port-security e 802.1X | `LibreNMS/Modules/PortSecurity.php`, `Nac.php` | sim (ideia) |
| Contabilidade por MAC | Tráfego por MAC (Cisco) | `LibreNMS/Modules/MacAccounting.php` | não |
| Pacotes instalados | Inventário de software via agente | `LibreNMS/Modules/Packages.php` | não (PMon já tem) |
| Agente Unix e aplicações | Scripts SNMP extend para Apache, MySQL, Pi-hole, SMART, etc. | `doc/Extensions/Applications/*.md`, `LibreNMS/Modules/UnixAgent.php` | não |
| Serviços (Nagios plugins) | Checagens `check_http`, `check_ping` etc. | `doc/Extensions/Services.md`, `LibreNMS/Modules/Services.php` | não |
| Syslog, Graylog, traps | Recebe e mostra syslog; tratadores de trap por fabricante | `doc/Extensions/Syslog.md`, `LibreNMS/Snmptrap/Handlers/` | sim (ideia) |
| Backup de configuração (Oxidized, Rancid, Unimus) | Mostra configuração atual, histórico e diferença | `app/ApiClients/Oxidized.php`, `app/ConfigBackup/Providers/OxidizedProvider.php`, `doc/Extensions/Oxidized.md` | **sim** |
| Cobrança (billing) | 95º percentil / cota por porta | `doc/Extensions/Billing-Module.md` | não |
| Smokeping, Weathermap, NFSen, PeeringDB | Integrações externas | `doc/Extensions/*.md` | não |
| Poller distribuído / despachante | Vários coletores, filas Redis | `doc/Extensions/Dispatcher-Service.md`, `Distributed-Poller.md` | não |
| Grupos de aparelhos dinâmicos | Grupos por regra | `doc/Extensions/Device-Groups.md` | sim (ideia) |
| Painéis, widgets, mapa-múndi | Interface | `app/Http/Controllers/Widgets/` | não |
| Autenticação/autorização (LDAP, OAuth, SAML, 2FA) | Login | `doc/Extensions/Authentication.md` | não |
| API REST | Tudo por API (inclui alimentar o Oxidized) | `app/Api/`, `doc/API/` | não |
| Plugins | Sistema de plugins da interface | `doc/Extensions/Plugin-System.md` | não |

---

## 3. Panorama do que vale para o Patrimônio

Ordem sugerida (menor esforço e maior ganho primeiro): disponibilidade em % para o relatório mensal (4.2);
dependência entre aparelhos derivada da topologia que já existe (4.1); busca "onde está este MAC/IP" (4.5);
eventos de STP (4.3); motor de assinaturas no formato os_detection (4.7); transceivers/DOM (4.6); backup de
configuração com Oxidized (4.4), que fecha a lacuna "backup de configuração de switch/roteador".

---

## 4. Funções úteis em detalhe

### 4.1 Dependência entre aparelhos (pais e filhos)

**O que faz.** Cada aparelho pode ter **um ou mais pais** (ex.: PC → switch do andar → roteador da filial). Quando
**todos** os pais estão fora do ar, os alertas dos filhos **não são enviados** pelos transportes (continuam
registrados). Resultado: numa queda de filial, chega 1 aviso (o roteador) em vez de centenas. A tela "Device
Dependencies" lista aparelhos e pais e tem edição em massa; há um mapa do grafo de dependências.

**Técnica.** Tabela de relação pai↔filho (`device_relationships`); no momento de enviar o alerta, o motor verifica
se o aparelho tem pais e se todos estão com `status = 0`. Pais com vários caminhos (redundância) só suprimem se
**todos** caírem.

**Entradas e saídas.** Entrada: relações pai-filho + estado de cada aparelho. Saída: alerta enviado ou suprimido.

**Como importar (reescrever do zero; não copiar).**
- O Patrimônio já tem topologia com ligações aparelho→switch→roteador (inclusive sugeridas automaticamente).
  Derive os pais da topologia: o "pai" de um aparelho é o próximo salto em direção ao gateway (busca em largura a
  partir do roteador do cliente). Permita sobrescrever à mão.
- Tabela `dependencias (empresa, item_filho, item_pai, origem: topologia|manual)`.
- Antes de mandar o aviso de "sem resposta": se todos os pais estão "fora", grave como "suprimido pelo pai X" e não
  envie; quando o pai volta, reavalie os filhos (se continuam fora → agora sim, avise, pois o problema é deles).
- Agentes PMon: o pai natural é a mãe/gateway do cliente; se a mãe e o link de internet caem juntos, avise só
  "Cliente X sem internet".
- Armadilhas: ciclos no grafo (detectar e recusar), aparelho sem pai (não suprime), atraso — o pai pode ser
  detectado caído *depois* do filho; espere um ciclo (15–30 s) antes de avisar filhos.
- Testes: grafo roteador→switch→3 PCs; derrubar roteador → 1 aviso; derrubar só 1 PC → 1 aviso do PC.

**Esforço:** pequeno a médio.

### 4.2 Disponibilidade em % (dia, semana, mês, ano)

**O que faz** (descrição de `LibreNMS/Device/Availability.php`).
- Guarda cada **queda** numa tabela de quedas com `going_down` (quando caiu) e `up_again` (quando voltou; vazio se
  ainda está caído).
- Para uma duração D (padrão 1 dia = 86.400 s, 1 semana = 604.800, 1 mês = 2.592.000 (30 dias), 1 ano = 31.536.000):
  1. Busca as quedas que terminaram dentro da janela (`up_again ≥ agora − D`) ou que ainda não terminaram.
  2. Se não há nenhuma: disponibilidade = 100% se o aparelho está no ar agora, 0% se não.
  3. Se o aparelho foi cadastrado há menos que D, encurta D para o tempo desde o cadastro (não conta tempo em que
     ele não existia no sistema).
  4. Soma a duração de cada queda, cortando a parte que começou antes da janela (início = máx(caiu, agora−D)) e
     tratando queda em aberto como indo até agora.
  5. % = (D − soma)/D × 100, com 3 casas, limitado a 0–100.
- O módulo de coleta recalcula a cada ciclo, salva por aparelho/duração e grava num gráfico (RRD) para ver a
  evolução.
- "Disponível" é decidido pelos métodos de coleta marcados como "afetam disponibilidade" (ping ICMP, SNMP); o
  motivo da queda (`status_reason`) lista quais falharam.

**Como importar (reescrever do zero; não copiar).**
- O Patrimônio já tem ping a cada 15 s de equipamentos e eventos de "caiu/voltou". Crie `quedas (item, inicio,
  fim, motivo)` a partir desses eventos (abrir ao cair, fechar ao voltar).
- Função `disponibilidade(item, segundos)` em SQL/Node com a mesma lógica (é aritmética simples, implemente você).
- Use no relatório mensal em PDF para o cliente ("Seu link ficou 99,82% do mês no ar") e no contrato de SLA. Note
  que mês de calendário (1º a 30/31) é melhor para relatório do que "últimos 30 dias".
- Desconte janelas de manutenção (ver Zabbix 16, §4.3) do denominador ou mostre as duas contas.
- Armadilhas: quedas curtíssimas por perda de 1 ping (exigir 2–3 falhas seguidas antes de abrir queda); reinício
  do Patrimônio (não abrir queda para tudo); fuso horário de Brasília no corte do mês.
- Testes: item com quedas de 10 min, uma atravessando o início da janela, uma em aberto → conferir %.

**Esforço:** pequeno.

### 4.3 STP: mudanças de topologia e raiz

**O que faz** (descrição de `LibreNMS/OS/Traits/BridgeMib.php` e `app/Observers/StpObserver.php`).
- Lê da **BRIDGE-MIB (RFC 4188)** os escalares de cada instância (e por VLAN, usando contexto SNMP `vlan-N` em
  Cisco PVST):
  - `dot1dBaseBridgeAddress` 1.3.6.1.2.1.17.1.1.0 (MAC da ponte)
  - `dot1dStpProtocolSpecification` 1.3.6.1.2.1.17.2.1.0 (3 = ieee8021d; se "unknown"/ausente, não há STP)
  - `dot1dStpPriority` 1.3.6.1.2.1.17.2.2.0
  - `dot1dStpTimeSinceTopologyChange` 1.3.6.1.2.1.17.2.3.0 (TimeTicks, centésimos de segundo)
  - `dot1dStpTopChanges` 1.3.6.1.2.1.17.2.4.0 (**contador de mudanças de topologia**)
  - `dot1dStpDesignatedRoot` 1.3.6.1.2.1.17.2.5.0 (ID da raiz: 2 bytes de prioridade + 6 de MAC)
  - `dot1dStpRootCost` .2.6.0, `dot1dStpRootPort` .2.7.0, `dot1dStpMaxAge` .2.8.0, `dot1dStpHelloTime` .2.9.0,
    `dot1dStpHoldTime` .2.10.0, `dot1dStpForwardDelay` .2.11.0, `dot1dStpBridgeMaxAge/HelloTime/ForwardDelay`
    .2.12–.2.14.0 (tempos em centésimos de segundo)
  - Tabela de portas `dot1dStpPortTable` 1.3.6.1.2.1.17.2.15.1: prioridade (.2), estado (.3: 1 desativada, 2
    bloqueando, 3 ouvindo, 4 aprendendo, 5 encaminhando, 6 quebrada), habilitada (.4), custo (.5, ou
    `dot1dStpPortPathCost32` .11), raiz designada (.6), custo designado (.7), ponte designada (.8), porta designada
    (.9), transições para encaminhamento (.10).
- A cada coleta, compara com o valor anterior e grava evento (Aviso) quando:
  - a **raiz designada mudou** (outro switch virou raiz — sinal de switch doméstico ligado na rede ou falha);
  - a **porta raiz mudou** (o caminho até a raiz mudou: link caiu ou loop);
  - o **tempo desde a última mudança diminuiu** (houve mudança de topologia; registra "mudou depois de X").
- `topChanges` vira gráfico: contador subindo rápido = rede instável (porta piscando, loop intermitente).

**Como importar (reescrever do zero; não copiar).**
- A mãe já faz SNMP de switches (IF/BRIDGE/Q-BRIDGE/LLDP). Acrescente o GET desses escalares e o walk da tabela
  de portas, a cada 5 min. Converta o ID de ponte: 8 bytes → prioridade (2 primeiros, inteiro) + MAC.
- No Patrimônio: guarde o último valor por switch; gere evento "Raiz do STP mudou de A para B" (e mostre o
  nome do aparelho cujo MAC é B, usando o cadastro/OUI), "Porta raiz mudou", "N mudanças de topologia na última
  hora" (delta do contador; aviso acima de, por ex., 5/h).
- Mostre na topologia as portas em estado "bloqueando" (é assim que se vê o loop que o STP está segurando).
- Armadilhas: switches baratos (TP-Link Easy Smart, alguns Intelbras) não expõem BRIDGE-MIB STP; RSTP/MSTP em
  MIBs próprias (IEEE8021-MSTP-MIB, fabricante); contador zera ao reiniciar (use sysUpTime para detectar).
- Testes: duas leituras falsas com raiz diferente → 1 evento; contador subindo 10 em 5 min → aviso.

**Esforço:** pequeno.

### 4.4 Backup de configuração via Oxidized (projeto separado)

**Oxidized** — https://github.com/ytti/oxidized · **Apache-2.0** · 3.674 estrelas · commit `9ca3bc45322d`
(28/11/2026) · Ruby. É um programa à parte (sucessor do RANCID) que entra por SSH/Telnet nos aparelhos, roda o
comando de mostrar configuração do modelo (ex.: `/export` no RouterOS, `show running-config` no Cisco/Aruba/
Datacom, `display current-configuration` no Huawei), limpa partes que mudam sempre (data, uptime, senhas cifradas
opcionais) e guarda o resultado num **repositório Git** (um commit por mudança) ou arquivos. Tem ~200 "modelos"
de fabricante, interface web à parte (`oxidized-web`), API REST (`/nodes.json`, `/node/fetch/<grupo>/<nome>`,
`/node/version.json?node_full=…`, `/node/next/<nome>` para forçar coleta) e ganchos (avisar ao mudar).

**Como o LibreNMS integra** (descrição de `doc/Extensions/Oxidized.md`, `app/ApiClients/Oxidized.php`):
1. O Oxidized é configurado com fonte `http` apontando para a API do LibreNMS `/api/v0/oxidized` (com token):
   o LibreNMS devolve a lista de aparelhos (`hostname`, `os` → modelo do Oxidized, `group`). As **senhas ficam só
   na configuração do Oxidized** (por grupo ou globais), o LibreNMS não as envia.
2. O LibreNMS traduz o nome do SO dele para o nome do modelo do Oxidized quando diferem.
3. Na página do aparelho, aba "Configs": busca do Oxidized a configuração atual, a lista de versões e mostra a
   diferença entre duas versões (exige saída Git no Oxidized).
4. Opções: grupos (para credenciais diferentes), grupo padrão, grupos ignorados, "recarregar nós" quando um aparelho
   é adicionado, *overrides* por regra (casar por hostname, sysName, sysDescr, hardware, os, local, ip, finalidade,
   notas, com igualdade ou regex) para trocar modelo/credencial/IP de um aparelho; busca de texto dentro das
   configurações.

**Como importar para o Patrimônio.**
- Caminho A (integrar): rodar o Oxidized em contêiner no Zima ou na mãe do cliente (Apache-2.0 permite) e fazer o
  Patrimônio expor uma rota `GET /api/oxidized/nodes` (com token próprio, só a lista de equipamentos de rede da
  empresa) e consumir a API REST do Oxidized para mostrar versões e diferenças na ficha do item. Credenciais no
  Oxidized (ou num cofre), nunca no Git.
- Caminho B (fazer do zero, em Go, na mãe): para os 3–4 fabricantes que aparecem nos clientes (MikroTik, TP-Link
  Omada/JetStream, Intelbras, Ubiquiti), usar `golang.org/x/crypto/ssh` (BSD) para rodar o comando de exportar, tirar
  as linhas voláteis, calcular SHA-256; se mudou, mandar ao Patrimônio, que guarda a versão e mostra a diferença
  (biblioteca `diff` do lado Node). Isso cobre a lacuna "backup de configuração de switch/roteador" do contexto.
- Se for usar código do Oxidized (modelos `lib/oxidized/model/*.rb`), é Apache-2.0: pode copiar a lógica/regex
  mantendo o aviso de copyright, o NOTICE (se houver) e marcando o que foi modificado.
- Armadilhas: senhas dos aparelhos (cofre cifrado, permissão só do administrador, regra de segredos do projeto);
  configurações contêm segredos (PSK do Wi-Fi, hashes) → tratar o backup como dado sensível; isolamento das
  empresas; aparelhos que derrubam sessão SSH com muitos logins.
- Testes: servidor SSH falso em Go que responde `/export` com texto fixo; duas versões → diferença correta.

**Esforço:** médio (A) / médio-grande (B).

### 4.5 Busca de MAC/IP em FDB e ARP ("onde está este computador?")

**FDB** (descrição de `LibreNMS/Modules/FdbTable.php` e `BridgeMib.php`/`QBridgeMib.php`):
- Lê `dot1qTpFdbPort` (Q-BRIDGE-MIB, 1.3.6.1.2.1.17.7.1.2.2.1.2 — índice = VLAN FDB id + 6 bytes do MAC → porta
  de ponte) e, quando não há, `dot1dTpFdbPort` (BRIDGE-MIB, 1.3.6.1.2.1.17.4.3.1.2 — índice = MAC). Traduz porta
  de ponte → ifIndex por `dot1dBasePortIfIndex` (1.3.6.1.2.1.17.1.4.1.2). Cisco usa contexto por VLAN.
- Grava (aparelho, porta, VLAN, MAC, criado_em, atualizado_em). A sincronização em massa **mantém o histórico**,
  atualiza o "visto por último", e se o aparelho devolveu uma tabela incompleta (sem porta), mantém a porta já
  conhecida em vez de apagar. Só aceita MACs com 12 dígitos hexadecimais.

**ARP** (descrição de `LibreNMS/Modules/ArpTable.php`):
- Lê `ipNetToPhysicalPhysAddress` (IP-MIB moderno, 1.3.6.1.2.1.4.35.1.4, índice ifIndex.tipo.tamanho.endereço) e
  `ipNetToMediaPhysAddress` (antigo, 1.3.6.1.2.1.4.22.1.2, índice ifIndex.IP), por contexto de VRF; junta as duas;
  corrige agentes que põem um byte extra de prefixo no índice do IP; ignora interfaces desconhecidas. Grava
  (aparelho, porta, contexto, IP, MAC).

**Busca** (descrição de `app/Http/Controllers/Ajax/Search/FdbSearchController.php`):
1. Normaliza o texto: tira `:`, `-`, `.` e põe em minúsculas.
2. Se parece IP → procura os MACs que esse IP tem nas tabelas ARP (IPv4) e vizinhos IPv6 (ND), e depois esses MACs
   na FDB. Se é hexadecimal → busca MAC parcial na FDB. Senão → busca texto.
3. **Ordena pelas portas com menos MACs**: conta quantos MACs cada porta tem; porta com **exatamente 1 MAC** é
   marcada "conectado direto" (verde) — é a porta de acesso onde o aparelho está fisicamente; portas com muitos MACs
   são "tronco/uplink". (É a mesma heurística "menos MACs" que o Scanopy usa — ver 17-scanopy.md.)
4. Mostra: MAC formatado, nome do switch · nome/descrição da porta · "conectado"/"tronco", respeitando permissões
   do usuário.

**Como importar (reescrever do zero; não copiar).**
- A mãe já lê BRIDGE/Q-BRIDGE. Garanta que guarda **histórico** (primeira/última vez visto por MAC+switch+porta+VLAN)
  e o ARP do roteador do cliente (IP-MIB acima; em MikroTik também `/ip arp` por API).
- No Patrimônio, a busca global (`hoje.js`, Início/busca) passa a aceitar MAC ou IP e responde: "Este IP é o MAC
  xx (fabricante Y, item Z do patrimônio), está na **porta 12 do switch Recepção, VLAN 10**, visto pela última vez
  há 3 min; antes estava na porta 5 até ontem".
- Use a mesma regra de ordenação (menos MACs primeiro; ignore portas marcadas como uplink na topologia).
- Bônus de segurança (lacunas do contexto): MAC que muda de porta com frequência, ou IP com dois MACs na ARP
  (possível spoofing), viram eventos.
- Armadilhas: MACs de VM/telefone IP com PC atrás (2 MACs numa porta de acesso), MAC aleatório de celular, tabelas
  FDB que envelhecem em 300 s (aparelho calado some), switches que só dão FDB por VLAN (contexto/comunidade
  `public@10`).
- Testes: FDB falsa com uplink (40 MACs) e porta de acesso (1 MAC) → busca devolve a de acesso primeiro.

**Esforço:** pequeno a médio.

### 4.6 Transceivers / SFP e DOM (potência óptica)

**O que faz.** Duas partes:
1. **Inventário do módulo** (`LibreNMS/Modules/Transceivers.php`, só na descoberta; cada SO implementa
   "TransceiverDiscovery"): por porta, guarda tipo (SFP, SFP+, QSFP…), fabricante, OUI, modelo, revisão, serial,
   data de fabricação, se tem DDM (Digital Diagnostics Monitoring), codificação, tipo de cabo, distância, comprimento
   de onda (nm), conector (LC, RJ45…), número de canais (lanes). Cada fabricante tem sua MIB: MikroTik
   `MIKROTIK-MIB::mtxrOpticalTable` (presença, nome do fabricante, serial, comprimento de onda, temperatura, tensão,
   corrente do laser, potência Tx/Rx), Juniper `JUNIPER-DOM-MIB::jnxDomCurrentTable`, Cisco
   `CISCO-ENTITY-SENSOR-MIB`, outros (Arista, Huawei, Nokia, Datacom, Ekinops…). Liga o módulo ao
   `entPhysicalIndex` da **ENTITY-MIB** (RFC 6933; `entPhysicalTable` 1.3.6.1.2.1.47.1.1.1: descrição .2, classe .5
   (10 = porta, 9 = módulo), nome .7, revisão .8, serial .11, fabricante .12, modelo .13) e à porta pelo nome
   ou pela `entAliasMappingIdentifier` (1.3.6.1.2.1.47.1.3.2.1.2, que aponta para o ifIndex).
2. **Sensores DOM** (`LibreNMS/OS/Traits/EntitySensorMib.php` e YAMLs de sensores): pela **ENTITY-SENSOR-MIB**
   (RFC 3433, `entPhySensorTable` 1.3.6.1.2.1.99.1.1.1: tipo .1 (8 = celsius, 4 = volts DC, 5 = amperes,
   6 = watts, 14 = dBm em extensões de fabricante), escala .2 (9 = unidades, 8 = mili, 7 = micro…), precisão .3,
   valor .4, estado .5). Sensores ganham limites (alto/baixo, aviso/crítico) — muitas vezes vindos da tabela de
   limites do fabricante (ex.: `CISCO-ENTITY-SENSOR-MIB::entSensorThresholdTable`) — e se agrupam no
   transceiver ("Tx Power", "Rx Power", "Bias", "Temperature", "Voltage"). Aparecem num componente de "sensores do
   transceiver" na página da porta.

**Por que interessa.** Clientes com fibra (link entre prédios, ONU/OLT de provedor, switch com SFP): potência de
recepção caindo aos poucos (ex.: de −8 dBm para −22 dBm) avisa sujeira/curvatura no cordão **antes** do link cair.
Inventário do SFP (serial/modelo) entra no Patrimônio como item com garantia.

**Como importar (reescrever do zero; não copiar).**
- Na mãe (Go): para MikroTik, walk de `mtxrOpticalTable` (ramo `1.3.6.1.4.1.14988.1.1.19.1.1` — conferir na
  MIKROTIK-MIB oficial); genérico: ENTITY-MIB + ENTITY-SENSOR-MIB acima; Juniper/Cisco só se aparecer cliente.
- Converter valor: `valor × 10^(fator da escala) / 10^precisão`. Potência em mW → dBm = 10·log10(mW).
- No Patrimônio: subtabela `transceivers` do item switch (porta, modelo, serial, λ, distância) e métricas
  `rx_dbm`, `tx_dbm`, `temp`, `bias` por porta. Aviso com histerese (Zabbix §4.2) e tendência ("caiu 3 dB em 30
  dias").
- Armadilhas: SFP de cobre (sem DDM); módulos genéricos que mentem o fabricante; −40 dBm = sem luz/sem módulo.
- Testes: leituras falsas de mtxrOpticalTable com Rx caindo → aviso no limite.

**Esforço:** médio.

### 4.7 Detecção de SO/fabricante (os_detection) — formato descrito, sem copiar

**Formato** (descrito a partir de `doc/Developing/os/Initial-Detection.md`; os 825 YAML em
`resources/definitions/os_detection/` **não** devem ser copiados).

Cada arquivo descreve um sistema:
- `os` (identificador), `text` (nome para exibir), `type` (network, wireless, firewall, power, printer, server,
  storage, appliance…), `icon`, `group` (família: ex. cisco para ios/nx-os/iosxr), `mib_dir`, gráficos do
  cabeçalho (`over`), opções como `bad_ifXEntry` (modelos que mentem no ifXEntry), `rfc1628_compat` (nobreak que
  segue a UPS-MIB), módulos opcionais.
- `discovery`: **lista de alternativas** (basta uma casar). Cada alternativa é um conjunto de condições que
  **todas** precisam casar; cada condição tem uma lista de valores dos quais **um** precisa casar. Condições:
  - `sysObjectID` — começa com um dos prefixos (o preferido, mais rápido e preciso; ex. MikroTik
    `.1.3.6.1.4.1.14988.1`);
  - `sysDescr` — contém um dos textos;
  - `sysObjectID_regex`, `sysDescr_regex` — expressões regulares (desencorajadas);
  - `snmpget` — pede um OID extra e compara (`=`, `!=`, `<`, `>`, `starts`, `ends`, `contains`, `regex`,
    `in_array`, `exists` e negações) — usar só em último caso porque deixa a detecção lenta para todos;
  - sufixo `_except` em qualquer uma — exclui (ex.: sysObjectID da marca, exceto sysDescr com "Not some …").
- Arquivo irmão `os_discovery/<os>.yaml`: como extrair `version`, `hardware`, `serial`, `features` — de OIDs
  (primeiro não vazio), com `<campo>_regex` (grupo nomeado), `<campo>_template` (combinar vários OIDs),
  `<campo>_replace`, `sysDescr_regex` com grupos nomeados, `hardware_mib` (traduz sysObjectID em nome do modelo).
  Também define sensores (temperatura, estado, contagem…) por OID com limites.
- Existem definições para fabricantes comuns aqui: `routeros` (MikroTik), `tplink`, `unifi`, `airos`/`airos-af*`
  (Ubiquiti), `edgeos`/`edgeswitch`, `datacom`/`datacom-dmos`, `parks-switch`, `fiberhome`/`fiberhome-switch`,
  `vsolution` (OLT/ONU), `huawei*`, `dlink`, `hikvision-cam/nvr`, `dahua-nvr`, `fortigate`, `pfsense`,
  `opnsense`, `arubaos*`, `ruckuswireless*`, `apc`, `qnap`, `linux`, `windows`.

**Como importar (reescrever do zero; não copiar).**
- O Patrimônio já tem "tipo do aparelho por assinaturas". Adote o **mesmo modelo lógico** (lista de alternativas
  → todas as condições → um dos valores; prefixo de sysObjectID primeiro; `_except`) num arquivo **próprio**
  (JSON) com as assinaturas escritas por nós a partir de fatos públicos: números de empresa IANA
  (`https://www.iana.org/assignments/enterprise-numbers` — ex. 14988 MikroTik, 41112 Ubiquiti, 11863 TP-Link, 318
  APC, 9 Cisco, 2011 Huawei, 3709 Datacom (conferir), 26138 Intelbras (conferir), 11 HP, 1602 Canon (conferir)) e
  textos de `sysDescr` observados nos clientes.
- Avalie na mãe (Go) ou no Node na chegada do resultado SNMP; junte com OUI do MAC, portas abertas e título HTTP
  para dar confiança. Guarde qual regra casou (explicar ao Augusto "por que achei que é um MikroTik").
- Armadilhas: muitos aparelhos baratos usam sysObjectID do Net-SNMP (`.1.3.6.1.4.1.8072.3.2.10` = Linux genérico)
  → aí só o sysDescr ou um snmpget diferencia; não fazer snmpget por padrão para todos.
- Testes: tabela de pares (sysObjectID, sysDescr) → tipo esperado.

**Esforço:** pequeno (motor) + contínuo (assinaturas).

---

## 5. Avisos

- **GPL-3.0**: não copie código PHP, nem os YAML de `resources/definitions/` (são obra do projeto, mesmo sendo
  "dados"), nem os arquivos `mibs/` (cada MIB tem a licença do fabricante). Use as descrições e as RFCs/MIBs oficiais.
- MIBs de fabricante (MIKROTIK-MIB, PowerNet-MIB, CISCO-*, JUNIPER-*): baixar do fabricante; não incluir no
  repositório.
- Oxidized é Apache-2.0 (pode usar/rodar; se copiar código, manter copyright/NOTICE e marcar modificações). As
  configurações salvas contêm segredos dos clientes: tratar como dado sensível e isolado por empresa.
- PeeringDB, mapas-múndi e outros serviços integrados têm termos de uso próprios.
