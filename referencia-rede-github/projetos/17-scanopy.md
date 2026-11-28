# 17 — Scanopy

- **Projeto:** scanopy/scanopy — https://github.com/scanopy/scanopy
- **Estrelas:** 6.026 (API do GitHub em 28/11/2026; repositório criado em set/2025)
- **Commit analisado:** `a548db977263` (2026-11-21), versão do backend 0.20.0
- **Linguagem:** Rust (backend: servidor + "daemon" de varredura), Svelte/TypeScript (interface `ui/`)
- **Licença:** `AGPL-3.0-only` (Community Edition). Também tem licença comercial (`COMMERCIAL-LICENSE.md`) vendida à parte.
  **O que ela permite, em uma frase:** usar e estudar à vontade, mas qualquer código copiado (ou derivado) para um sistema oferecido pela rede obriga a publicar todo o código desse sistema sob AGPL — por isso **aqui não há código: reescrever do zero; não copiar**.
- Cópia integral da licença: `licencas/17-scanopy-LICENSE.txt`.
- **Maturidade:** jovem (1 ano) mas muito ativo (commits diários, centenas de issues "GH #6xx–#8xx" citadas no código), com bateria grande de testes e um **simulador de switches SNMP** (`backend/src/daemon/discovery/integration/snmp/sim/devices/`: Cisco, Aruba, TP-Link, Dell, Hikvision, Extreme EXOS/VOSS, switches "mudos", "instáveis", "travados"). O código é muito comentado: cada comentário explica qual equipamento real quebrou a regra anterior. É a melhor fonte de "armadilhas de fabricante" de topologia L2 que encontramos.

Permalink base usado abaixo: `https://github.com/scanopy/scanopy/blob/a548db977263c3fd2c566ce14a8a89ea63e026a7/` (abreviado como `@/`). Exemplo: `@/backend/src/server/topology/service/fdb.rs#L96-L147` = https://github.com/scanopy/scanopy/blob/a548db977263c3fd2c566ce14a8a89ea63e026a7/backend/src/server/topology/service/fdb.rs#L96-L147

> **Regra deste arquivo:** tudo abaixo é descrição em português da lógica, OIDs (que são padrões públicos de MIB, não código do projeto) e regras de decisão. Não há trecho de código do Scanopy. Ao implementar no Patrimônio, escreva do zero a partir desta descrição e das RFCs/MIBs.

---

## 1. O que o projeto faz

O Scanopy desenha e mantém sozinho o mapa da rede. Um "daemon" (Linux, Windows, macOS ou Docker) roda dentro da rede do cliente e, em horários programados, varre as sub-redes que alcança: ping/ARP, portas TCP, respostas de serviço (mais de 410 definições: bancos, servidores web, impressoras, câmeras, CLPs industriais Modbus/EtherNet-IP/OPC UA/BACnet), mDNS, PROFINET DCP, e **SNMP de switches e roteadores** (interfaces, tabela de MACs aprendidos, LLDP, CDP, VLANs, ARP, ENTITY-MIB). Também puxa dados de integrações (Docker, Podman, Proxmox, libvirt, UniFi, Aruba Instant On, SSH, gNMI, Wake-on-LAN).
O servidor junta tudo num inventário (host → interfaces → IPs → portas → serviços) e monta **quatro vistas**: L2 física (switch, porta a porta), L3 lógica (sub-redes), Workloads (VM dentro do hipervisor, contêiner dentro do host) e Aplicações (serviços agrupados por etiqueta de aplicação). A cada varredura agendada manda um **resumo por e-mail** com hosts novos, sumidos e alterados; permite **fotografias** (snapshots) da rede numa data e **links compartilháveis** somente leitura, com senha e validade, que podem ser embutidos num wiki.

---

## 2. Lista completa de funções / recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Varredura agendada por daemon | Daemon por segmento, cada um com agenda, taxa e escopo de sub-rede | `backend/src/daemon/discovery/service/runner.rs`, `ops.rs` | sim (já temos a "mãe") |
| Descoberta ICMP/ARP/DNS/mDNS/DCP | Acha hosts, MAC, nomes | `daemon/discovery/service/network/{icmp,arp,dns.rs,mdns,dcp}` | parcial (temos ping+ARP+DNS+mDNS; DCP não) |
| Varredura TCP e fingerprint de serviço | 410+ definições por porta, resposta e fabricante do MAC | `server/services/definitions/*.rs` (≈418 arquivos) | sim (ideia; nossas assinaturas são próprias) |
| SNMP: sistema (sysDescr/sysObjectID/sysName…) | Identidade do aparelho | `daemon/.../snmp/queries/system.rs` | já temos |
| SNMP: IF-MIB / ifXTable | Portas, velocidade, status, alias | `queries/system.rs`, `oids.rs#L71-L137` | já temos |
| SNMP: BRIDGE-MIB/Q-BRIDGE FDB | MACs aprendidos por porta (legado + por VLAN) | `queries/bridge.rs#L76-L274` | **sim** |
| SNMP: VLANs Q-BRIDGE, TP-Link privada, Cisco VTP | Nome das VLANs, nativa e tagged por porta | `queries/bridge.rs#L276-L514`, `queries/tplink.rs` | **sim** |
| SNMP: LLDP (v1 e LLDP-V2) | Vizinhos com chassis/porta/nome/IP | `queries/lldp.rs`, `local_ports.rs` | **sim** |
| SNMP: CDP | Vizinhos Cisco | `queries/cdp.rs` | sim |
| SNMP: ARP do roteador (ipNetToMedia) | IP↔MAC dos hosts que o roteador vê | `queries/arp.rs` | **sim** |
| SNMP: ENTITY-MIB | Modelo, série, firmware do chassi | `queries/entity.rs` | **sim** |
| SNMP: endereços IP do aparelho (ipAddrTable / ipAddressTable) | IPs e máscaras do switch/roteador | `oids.rs#L144-L158` | sim |
| lldpd local | Lê o próprio LLDP do host do daemon | `daemon/discovery/service/lldpd.rs` | talvez (agente Linux) |
| Simulador de switches SNMP | Testes com respostas de equipamentos reais | `snmp/sim/` | **sim (ideia de teste)** |
| Resolução de vizinho LLDP/CDP "sem chute" | Liga só quando identifica exatamente um aparelho/porta | `server/lldp/mod.rs`, `server/lldp/resolver.rs`, `server/hosts/service/topology/mod.rs` | **sim** |
| Pareamento recíproco | Liga duas portas que se nomeiam mutuamente | `server/hosts/service/topology/reciprocal.rs` | **sim** |
| Regra "menos MACs" (FDB) | Coloca cada MAC só na porta mais próxima | `server/topology/service/fdb.rs#L96-L147` | **sim** |
| Host inferido pela FDB | Cria "host não confirmado" para MAC numa porta de acesso | `server/hosts/service/topology/forwarding_table.rs` | **sim** |
| Classificação de MAC (forte/fraco/excluído) | Recusa multicast, VRRP/HSRP, MAC aleatório, sem OUI | `server/hosts/service/mac_identity.rs#L53-L78`, `hosts/service/mod.rs#L364-L375` | **sim** |
| Inferência de vizinho distante | Cria sub-rede/host para vizinho LLDP que anunciou IP e não está no inventário | `server/hosts/service/topology/inference.rs` | sim |
| Ligação VLAN↔sub-rede pela FDB | Deduz em que VLAN está cada sub-rede | `server/hosts/service/subnet_vlans.rs` | **sim** |
| Vista L2 física | Contêiner por aparelho, portas dentro, arestas porta-a-porta | `server/topology/service/l2_builder.rs` | **sim** |
| Vista L3 lógica | Sub-redes com hosts, roteadores entre elas | `server/topology/service/l3_builder.rs` | sim |
| Vista Workloads | Hipervisor → VM → contêiner | `server/topology/service/workloads_builder.rs` | talvez |
| Vista Aplicações | Serviços agrupados por etiqueta, dependências marcadas à mão | `server/topology/service/application_builder.rs` | não agora |
| Filtro de exibição / esconder portas | Esconde portas sem ligação, virtuais etc. | `server/topology/service/metadata_filter.rs`, `element_rules.rs` | sim |
| Resumo por varredura (digest) | E-mail: novo / sumiu (stale) / alterado | `server/digest/*` | **sim** |
| Snapshots | Fotografia da rede numa data | `server/snapshots/*` | sim |
| Histórico SCD2 | Toda linha tem `valid_from`/`valid_to` (versões) | `server/shared/...`, migrações | sim (ideia) |
| Avisos de descoberta | Explica por que um switch não deu ligação (MIB ausente, tabela vazia, ambíguo) | `server/discovery_warnings`, `daemon/.../warnings` | **sim** |
| Link compartilhável | Somente leitura, senha, validade, vistas escolhidas, embed com domínios permitidos | `server/shares/*` | **sim** |
| Exportações | Imagem, documento, Mermaid, Confluence (pago) | `server/topology/types/export.rs` | sim (Mermaid/SVG) |
| Busca global `/` | Procura em tudo | `server/search` | já temos busca |
| Multiusuário, RBAC por site | Admin/membro/visualizador | `server/users`, `server/sites`, `server/site_assignments` | já temos |
| API REST + OpenAPI | Leitura do modelo | `server/openapi` | já temos API |
| Integrações Docker/Podman/Proxmox/libvirt/UniFi/Instant On/SSH/gNMI | Dados de controladoras e hipervisores | `daemon/discovery/integration/*` | talvez (UniFi/Omada) |
| Wake-on-LAN | Acorda máquinas | `integration/wake_on_lan.rs` | já temos via agente? (avaliar) |
| Cobrança, organizações, convites, PostHog | Parte SaaS | `server/billing`, `server/organizations`, `server/posthog` | não |

---

## 3. Funções úteis em detalhe

Contexto: a "mãe" (`pmon-server`) do Patrimônio já lê IF-MIB, BRIDGE-MIB, Q-BRIDGE e LLDP dos switches, e o Patrimônio já sugere ligações e "switch não gerenciável". O que o Scanopy acrescenta são **as regras de decisão** que evitam ligação errada e a lista de **casos de fabricante** que quebram leituras ingênuas.

### 3.1 Coleta de FDB (MACs aprendidos por porta) — legado + Q-BRIDGE

**Onde ler:** `@/backend/src/daemon/discovery/integration/snmp/queries/bridge.rs#L6-L274`, OIDs em `@/backend/src/daemon/discovery/integration/snmp/oids.rs#L427-L470`.

**Como faz (passo a passo):**
1. Lê `dot1dBaseNumPorts` `1.3.6.1.2.1.17.1.2.0` (quantas portas de bridge o switch diz ter) — guardado só para o aviso: "o switch diz ter 48 portas e não respondeu a tabela" é diferente de "não implementa".
2. Caminha `dot1dBasePortIfIndex` `1.3.6.1.2.1.17.1.4.1.2` → mapa **porta de bridge → ifIndex** (sufixo do OID = nº da porta de bridge; valor = ifIndex). **Uma vez por switch**, reaproveitado pela FDB e pelas VLANs (o UniFi USW-Pro-Max responde com silêncio em vez de `noSuchObject`; caminhar duas vezes pagava o tempo limite duas vezes).
3. Caminha a FDB legada `dot1dTpFdbTable` `1.3.6.1.2.1.17.4.3.1`: `.1` endereço (MAC), `.2` porta de bridge, `.3` status. Sufixo = 6 números do MAC.
4. Caminha a FDB por VLAN `dot1qTpFdbTable` `1.3.6.1.2.1.17.7.1.2.2.1`: `.2` porta, `.3` status. **O MAC está no índice**: sufixo = `dot1qFdbId` (1 número) + 6 octetos do MAC. Chaveia só pelo MAC (descarta o fdbId), para que o mesmo MAC em várias VLANs vire uma entrada e funda com a tabela legada. Muitos switches VLAN-aware (Aruba/HP ProCurve) **só preenchem esta** (GH #649).
5. Junta: a legada vence; a Q-BRIDGE completa os MACs que faltam.
6. Filtra status: fica com `learned(3)` e `mgmt(5)`; descarta `self(4)` (MAC do próprio switch) e `other/invalid`.
7. Converte porta de bridge → ifIndex pelo mapa do passo 2.
8. Distingue "tabela não existe aqui" de "tabela vazia": Catalyst com FDB por VLAN precisa de *community indexing* (`community@vlan`); lido sem contexto, devolve `noSuchObject` em todas as colunas — isso deve virar **aviso**, não "zero MACs, autoritativo" (GH #686).

**Entradas:** IP do switch + credencial SNMP. **Saídas:** lista `{ifIndex, mac}` + estado da coleta (`completa`, `não suportada`, `motivo`, `descartados`, quantidade declarada).

**No Patrimônio:** a mãe já lê BRIDGE/Q-BRIDGE. Conferir: (a) se lê a **Q-BRIDGE FDB quando a legada vem vazia**; (b) se lê a FDB com índice de MAC no sufixo corretamente (fdbId + 6 octetos); (c) se descarta `self(4)`; (d) se manda junto um "estado da coleta" para o Patrimônio poder avisar "switch X não entregou a tabela de MACs" em vez de mostrar zero ligações. Em Go (gosnmp, BSD-2): `BulkWalk` por coluna, montar mapa por chave do sufixo.
**Esforço:** pequeno (ajustes) a médio (estado de coleta + avisos).

### 3.2 Regra "menos MACs" — em qual porta o aparelho está de verdade

**Onde ler:** `@/backend/src/server/topology/service/fdb.rs#L96-L147` (teste que documenta a regra: `#L236-L249`) e `@/backend/src/server/hosts/service/topology/forwarding_table.rs#L25-L56`.

**Problema:** a porta de *uplink* aprende todos os MACs que estão atrás do próximo switch. Ligar cada MAC a toda porta onde ele aparece desenha o aparelho em todas as portas do caminho.

**Regra (descrita):**
1. Para cada porta de cada switch, pegue a lista de MACs aprendidos e o **tamanho** dela.
2. Para cada MAC, entre todas as portas (de todos os switches do site) que o aprenderam, escolha a de **menor quantidade de MACs aprendidos**; empate → menor identificador da porta (só para ser determinístico).
3. O MAC só "pertence" a essa porta. Nas outras ele é ignorado.
4. Resolva o MAC para um aparelho do inventário: primeiro pelos **IPs** que carregam aquele MAC (ARP), depois pelas **interfaces** que têm aquele MAC. Se o MAC aponta para **mais de um aparelho**, não ligue a nenhum (duplicata).
5. Nunca ligue a porta ao próprio switch dono dela (switch aprende o próprio MAC em algumas portas).
6. Agrupe por aparelho: uma porta pode alcançar vários MACs do mesmo aparelho (vários IPs) → uma ligação só.

**Saída:** para cada porta → lista de `{aparelho, IPs que carregam o MAC, interfaces do aparelho, MACs}`. Essa mesma definição é usada pela vista L2 (aresta "evidência: tabela de encaminhamento") e pela busca ("em qual porta está este IP?") — uma função só, para as duas telas nunca discordarem.

**No Patrimônio:** temos sugestão de ligação; implementar exatamente esta regra no servidor (Node), uma função `portaDoMac(fdbDeTodosOsSwitches) → Map<mac, {switchId, ifIndex}>` usada pela topologia, pela busca de MAC/IP e pelo "dispositivos encontrados". Teste: switch A porta 1 = {PC}, switch B porta 24 (uplink) = {PC, X, Y} → PC fica só em A:1.
**Esforço:** pequeno.

### 3.3 Porta de acesso ("edge") e host inferido pela FDB

**Onde ler:** `@/backend/src/server/hosts/service/topology/forwarding_table.rs#L1-L60` e `#L104-L114`.

**Regra de porta de acesso:** uma porta é "de borda" (de frente para um aparelho, não para outro switch) quando **não tem evidência de vizinho LLDP/CDP** e **não tem VLAN tagged**. Só nessas portas se cria aparelho novo a partir de MAC — em ligação switch-switch criar aparelho a partir da FDB colocaria tudo na porta errada.

**Host inferido:** para cada MAC aprendido numa porta de borda que:
- seja **forte** (ver 3.4),
- não exista em nenhuma linha viva do site (incluindo **aparelhos que o usuário dispensou** — a dispensa precisa "segurar"),
- se aparecer em várias portas de borda, vá para a de menos MACs,

cria-se um host com origem "inferido por tabela de encaminhamento": aparece na lista e desenhado na porta, marcado **não confirmado** até alguém confirmar ou uma varredura alcançá-lo. Caso típico: impressora atrás de filtro, switch industrial que não responde nada.

Também: se o aparelho existe mas não tem nenhuma interface com aquele MAC, cria uma **interface inferida** nele (MAC + IP), para a ligação ser porta-a-porta. Idempotente.

**No Patrimônio:** encaixa direto em "dispositivos encontrados" (aprovar/ignorar): MAC visto só na FDB vira sugestão "aparelho silencioso na porta X do switch Y", com fabricante pelo OUI. "Ignorar" precisa entrar na lista de conhecidos para não voltar.
**Esforço:** pequeno a médio.

### 3.4 Qualidade do MAC (forte / fraco / excluído)

**Onde ler:** `@/backend/src/server/hosts/service/mac_identity.rs#L40-L78` e `@/backend/src/server/hosts/service/mod.rs#L364-L375`.

**Regra, nesta ordem (a ordem importa):**
1. **Excluído** se bit I/G (bit 0 do 1º octeto) = 1 (multicast/broadcast), ou se é MAC de roteador virtual:
   - VRRP IPv4 / CARP: `00:00:5e:00:01:xx`
   - VRRP IPv6: `00:00:5e:00:02:xx`
   - HSRP v1: `00:00:0c:07:ac:xx`
   - HSRP v2: `00:00:0c:9f:fx:xx`
   (vários roteadores físicos usando o mesmo MAC → fundiria aparelhos diferentes).
2. **Excluído** se for `00:00:00:00:00:00`.
3. **Fraco** se bit U/L (bit 1 do 1º octeto) = 1 (administrado localmente — celular com MAC aleatório, VM) ou se o OUI **não** existe na lista IEEE. Fraco não cria aparelho nem funde aparelhos.
4. **Forte** caso contrário.

Exceção documentada: MAC de VM do Proxmox é local mas fixo (escrito na config), então a "evidência de origem" pode promover.

**No Patrimônio:** já temos tabela OUI. Criar `qualidadeMac(mac)` e usar em todo lugar que junta/cria aparelho por MAC. Teste com os 4 prefixos de roteador virtual e com um MAC `x2:`/`x6:`/`xA:`/`xE:`.
**Esforço:** pequeno.

### 3.5 LLDP "sem chute" — leitura

**Onde ler:** `@/backend/src/daemon/discovery/integration/snmp/queries/lldp.rs#L6-L60`, `#L335-L430`; mapeamento de porta local em `@/backend/src/daemon/discovery/integration/snmp/local_ports.rs#L1-L140`; OIDs `oids.rs#L166-L318`.

**OIDs (LLDP-MIB clássica `1.0.8802.1.1.2`):**
- local: `lldpLocChassisIdSubtype` `.1.3.1.0`, `lldpLocChassisId` `.1.3.2.0`, `lldpLocSysName` `.1.3.3.0`, `lldpLocSysDesc` `.1.3.4.0`; tabela de portas locais `lldpLocPortTable` `.1.3.7.1` (`.2` subtipo, `.3` id, `.4` descrição), indexada por `lldpLocPortNum`.
- remoto `lldpRemTable` `.1.4.1.1`: `.4` subtipo do chassis, `.5` chassis id, `.6` subtipo da porta, `.7` id da porta, `.8` descrição da porta, `.9` sysName, `.10` sysDesc. Índice = `timeMark.localPortNum.remIndex`.
- endereço de gerência `lldpRemManAddrTable` `.1.4.2.1` (`.3` ifSubtype): **o endereço está no índice** (`timeMark.localPortNum.remIndex.família.tamanho.bytes…`), então caminha-se uma coluna só para ler o índice.

**LLDP-V2-MIB `1.3.111.2.802.1.1.13`** (802.1AB-2009): alguns sistemas só têm esta. Diferenças: colunas remotas deslocadas +1 (`lldpV2RemLocalIfIndex` entra como coluna 2: subtipo chassis `.1.4.1.1.5`, chassis `.6`, subtipo porta `.7`, porta `.8`, descr. `.9`, sysName `.10`, sysDesc `.11`); índice = `timeMark.localIfIndex.destAddrIndex.remIndex` (4 números, ler **do começo**). Regra: lê a clássica; só se ela terminou e veio vazia, lê a V2; **nunca junta as duas** (o mesmo vizinho apareceria duas vezes).

**Armadilhas de fabricante registradas no código:**
- TP-Link TL-SX3016F **omite o timeMark**: índice com 2 números. Ler `localPortNum` e `remIndex` **pelo fim** do sufixo (na MIB clássica). Antes, a checagem "sufixo < 3" fazia o switch inteiro sumir sem aviso.
- D-Link DGS termina o id da porta com byte NUL (`31 00` = "1"): remover NULs e decodificar texto de forma tolerante.
- `lldpLocPortNum` **não é** necessariamente o ifIndex (ExtremeXOS: portas 1..N, ifIndex 1001+). Traduzir pela `lldpLocPortTable`, nesta ordem: (1) `lldpLocPortIdSubtype` = 2 e existe ifIndex com esse número; (2) subtipo 3 e o MAC é de **uma única** interface (MAC repetido em várias portas é descartado, não arbitrado); (3) `lldpLocPortId` igual a `ifName`/`ifDescr`/`ifAlias`; (4) `lldpLocPortDesc` igual a um deles; (5) `lldpLocPortId` é o final do ifName/ifDescr de uma interface, em fronteira de slot (ex. `0/1` em `Gi1/0/1`); (6) uma palavra da descrição igual ao ifName/ifDescr de uma só interface (nome inteiro sempre antes de "pedaço parecido"). Tabela ausente = identidade (vale para Extreme VOSS). Contar e avisar vizinhos que não acham porta.
- Vários vizinhos na mesma porta (hub/switch burro no meio): manter **todos** como candidatos, não só o primeiro (GH #701).
- Endereço de gerência inválido (`0.0.0.0`, `127.x`, link-local `169.254`/`fe80::`) não serve como identidade.

**Subtipos (IEEE 802.1AB):** chassis: 1 componente, 2 ifAlias, 3 componente de porta, 4 **MAC** (o mais comum), 5 endereço de rede, 6 ifName, 7 local. Porta: 1 ifAlias, 2 componente, 3 MAC, 4 endereço de rede, 5 **ifName**, 6 circuit-id, 7 local.

**No Patrimônio:** a mãe já lê LLDP. Conferir: leitura pelo fim do índice, NUL, tradução `lldpLocPortNum→ifIndex`, fallback V2, múltiplos vizinhos por porta, mgmt address do índice. Montar no simulador (ver 3.13) um TP-Link sem timeMark e um D-Link com NUL.
**Esforço:** médio.

### 3.6 LLDP "sem chute" — resolução (só liga quando identifica)

**Onde ler:** `@/backend/src/server/lldp/mod.rs#L81-L160` (tipos de veredito), `#L361-L445` (escada do aparelho), `#L496-L530` (porta); `@/backend/src/server/lldp/resolver.rs#L29-L100`; laço completo em `@/backend/src/server/hosts/service/topology/mod.rs#L247-L270` e `#L654-L680`.

**Veredito de cada busca** (4 resultados, nunca "nulo" genérico):
- `Resolvido(id)` — exatamente um.
- `NãoEncontrado` — buscou e não tem no inventário (o operador resolve varrendo o aparelho).
- `Ambíguo(lista)` — achou **mais de um** (ex.: switch que usa o MAC base do chassi em todas as portas — comum em D-Link, TP-Link/Omada, UniFi, Westermo). **Não escolhe**: escolher desenharia uma ligação porta-a-porta errada que parece autoritativa.
- `SemEstratégia` — o vizinho anunciou algo que não temos como procurar.
Os quatro viram avisos diferentes para o operador ("varra o aparelho X" / "há dois cadastros do mesmo aparelho, junte" / "limitação nossa").

**Escada para achar o APARELHO vizinho** (para na 1ª que resolver; ambíguo não para, mas é lembrado):
1. Pelo subtipo do chassis: MAC → IPs com aquele MAC, depois interfaces com aquele MAC; endereço de rede → IP; ifName → `ifDescr`; componente/local → campo `chassis_id` do aparelho; alias/componente-de-porta → nada.
2. `chassis_id` do aparelho (para qualquer subtipo): cada aparelho varrido guarda o **próprio** `lldpLocChassisId` normalizado (MAC minúsculo com `:`). Necessário porque o chassis MAC pode não ser MAC de nenhuma porta (Netgear GS724Tv3 anuncia um octeto abaixo).
3. Endereço de gerência anunciado (`lldpRemManAddr`, ou CDP address) → IP do inventário. Serve para o aparelho, não para a porta.
4. `sysName` anunciado → `sysName` do inventário, **só se exatamente um** aparelho tiver esse nome (nomes padrão como "switch"/"MikroTik" se repetem). Último por ser o mais fraco.
Veredito final se nada resolveu: ambíguo > não encontrado > sem estratégia.

**Escada para achar a PORTA no aparelho já identificado:**
- subtipo MAC → interface com aquele MAC **só se for única entre as portas físicas** daquele aparelho (interfaces virtuais não contam);
- endereço de rede → interface que tem esse IP;
- ifName/alias/componente/circuit/local → comparar com `ifDescr`, `ifName`, `ifAlias` do aparelho, **cada coluna só com resultado único**;
- depois a descrição da porta (`lldpRemPortDesc`);
- se nada: **pareamento recíproco** (3.7);
- se ainda nada: ligação **ao aparelho inteiro** (aresta de aparelho, não de porta) + aviso "porta não identificada".

**Vizinho sem cadastro:** se anunciou IP, cria sub-rede/host inferido (`inference.rs`); se só anunciou chassis, ainda vira host inferido sem IP. Se o aparelho não tem ifTable (só system MIB), as portas anunciadas pelos vizinhos viram portas "sintetizadas" dele (todas, não só a primeira), apagadas quando um dia ele for varrido de verdade. Até 3 passadas por varredura (resolver → criar inferidos → resolver de novo), com limite.

**No Patrimônio (Node, servidor):** função `resolverVizinho(vizinho, inventarioDoCliente)` que devolve `{tipo:'resolvido'|'nao_encontrado'|'ambiguo'|'sem_estrategia', aparelhoId?, portaId?, candidatos?}`. Só "resolvido" com porta vira ligação porta-a-porta automática; aparelho sem porta vira ligação tracejada; ambíguo/não encontrado viram **sugestão** na tela de topologia ("o switch X diz ver 'SW-ESTOQUE' na porta 12 — cadastrar?"). Guardar `chassis_id` local de cada switch lido.
**Esforço:** médio.

### 3.7 Pareamento recíproco LLDP

**Onde ler:** `@/backend/src/server/hosts/service/topology/reciprocal.rs#L1-L60`.

**Regra:** se o switch A, na porta local Pa, vê o aparelho B, e B, na porta local Pb, vê A — e **cada lado tem exatamente uma** porta apontando para o outro — liga Pa↔Pb. As duas portas são conhecidas pelo ifIndex **do próprio lado**, então não importa que o MAC anunciado seja o mesmo em todas as portas. Se houver duas ou mais portas (LAG), fica ligação de aparelho (não adivinhar qual membro é qual). Chave do mapa = (porta local, aparelho remoto), não só porta local — senão uma porta que vê dois aparelhos sobrescreve um com o outro (GH #701: "só 2 de 3 ligações aparecem", "vizinho muda entre varreduras idênticas").

**No Patrimônio:** resolve o caso TP-Link/Omada/UniFi que mais temos nos clientes. Implementar depois de 3.6. Teste: dois TP-Link com MAC base igual em todas as portas, cada um vendo o outro numa porta só.
**Esforço:** pequeno.

### 3.8 CDP

**Onde ler:** `@/backend/src/daemon/discovery/integration/snmp/queries/cdp.rs#L1-L110`, OIDs `oids.rs#L326-L349`.

**OIDs:** `cdpCacheTable` `1.3.6.1.4.1.9.9.23.1.2.1.1`: `.3` tipo de endereço, `.4` endereço (4 bytes = IPv4), `.6` deviceId, `.7` porta do vizinho (texto, ex. `GigabitEthernet0/1`), `.8` plataforma, `.9` capacidades. Índice = `cdpCacheIfIndex.cdpCacheDeviceIndex` (o 1º número **já é o ifIndex local**).

**Regras:** a maioria dos aparelhos responde `noSuchObject` (MIB proprietária Cisco) — isso é "não suportado", não erro. Registro sem `deviceId` é descartado (não pode sobrescrever dado bom). Resolução do aparelho: CDP não tem chassis id, então usa só os degraus 3 e 4 da escada LLDP (endereço → IP; deviceId → sysName único). A mesma função serve aos dois protocolos para não darem respostas diferentes. Porta: o texto do `.7` comparado com ifName/ifDescr do vizinho.

**No Patrimônio:** acrescentar à mãe (barato) — clientes com Cisco SG/CBS usado.
**Esforço:** pequeno.

### 3.9 VLANs: Q-BRIDGE, TP-Link privada (11863.6.14) e Cisco VTP

**Onde ler:** `@/backend/src/daemon/discovery/integration/snmp/queries/bridge.rs#L276-L514`, `@/backend/src/daemon/discovery/integration/snmp/queries/tplink.rs#L1-L268`, bitmap em `@/backend/src/daemon/discovery/integration/snmp/values.rs#L123-L138`, OIDs `oids.rs#L479-L535`.

**Nomes das VLANs — tenta nesta ordem:**
1. Q-BRIDGE `dot1qVlanStaticName` `1.3.6.1.2.1.17.7.1.4.3.1.1` (sufixo = VLAN ID).
2. Se nada e o aparelho é TP-Link (enterprise do `sysObjectID` = **11863**, i.e. começa com `1.3.6.1.4.1.11863.`): `dot1qVlanDescription` `1.3.6.1.4.1.11863.6.14.1.2.1.1.2` (sufixo = VLAN ID), mantendo só as com `dot1qVlanStatus` `1.3.6.1.4.1.11863.6.14.1.2.1.1.6` = 1 (ativa). Perguntado antes do VTP para não mandar um TP-Link caminhar a árvore da Cisco.
3. Senão, Cisco VTP `vtpVlanName` `1.3.6.1.4.1.9.9.46.1.3.1.1.4` (índice `domínio.vlan`; usa o último número), estado em `.2`.

**Membros por porta — Q-BRIDGE:**
- nativa: `dot1qPvid` `1.3.6.1.2.1.17.7.1.4.5.1.1` (sufixo = porta de bridge; valor = VLAN);
- `dot1qVlanCurrentEgressPorts` `1.3.6.1.2.1.17.7.1.4.2.1.4` e `dot1qVlanCurrentUntaggedPorts` `.5` (índice `timeFilter.vlanId`; valor = **PortList**: bitmap em que o bit mais significativo do 1º octeto é a porta 1, o próximo a porta 2… porta = `octeto*8 + bit + 1`);
- tagged da porta = VLANs em que ela está no egress **menos** as em que está no untagged;
- converte porta de bridge → ifIndex com o mapa de 3.1; só guarda porta com nativa ou com alguma tagged.

**Membros por porta — TP-Link (sem Q-BRIDGE de VLAN, GH #847):** só se a Q-BRIDGE não deu membros:
- `vlanPortConfigTable`, indexada por **ifIndex**: nome da porta `1.3.6.1.4.1.11863.6.14.1.1.1.1.1` (ex. `1/0/1`), PVID (nativa) `…1.1.1.1.2`;
- `vlanConfigTable`, indexada por VLAN ID: `vlanTagPortMemberAdd` `1.3.6.1.4.1.11863.6.14.1.2.1.1.3` = **texto com faixas**, ex. `1/0/4-6,1/0/8`; cada item `prefixo/primeiro-último` expande para nomes de porta; item que começa com `LAG` não tem linha na tabela de portas (sem ifIndex) → contado como descartado (por nome, para um LAG em 4 VLANs contar 1);
- nome → ifIndex pela coluna de nome da tabela de portas (é a única fonte do ifIndex);
- trava de segurança: faixa maior que o número máximo de portas plausível é descartada (valor corrompido alocaria nomes sem fim).
- **Armadilha de desempenho:** caminhar as colunas **diretamente**. Caminhar a partir de `1.3.6.1.4.1.11863` falha com `genErr` antes de chegar lá, e um GETBULK que começa em outro ponto da árvore TP-Link esbarra em valores de utilização por porta que levam segundos para calcular (GH #848).

**VLAN ↔ sub-rede** (`@/backend/src/server/hosts/service/subnet_vlans.rs#L1-L30`): firewall tem IP e não VLAN; porta de acesso tem VLAN e não IP — numa rede pequena os dois nunca aparecem na mesma linha. Ligação pela FDB: um host com IP numa sub-rede, cujo MAC foi aprendido numa porta **com nativa e sem tagged**, põe aquela sub-rede naquela VLAN. Só vale se o MAC tem IP **só nessa sub-rede** (roteador com várias sub-redes no mesmo MAC não conta). "Ligação errada é pior que ligação faltando."

**No Patrimônio:** a mãe já lê Q-BRIDGE. Acrescentar: VTP, TP-Link 11863.6.14 (os T1600/T2600/TL-SG do nosso parque costumam vir sem Q-BRIDGE de VLAN), e a dedução VLAN↔sub-rede no servidor para preencher o futuro IPAM/VLAN. Testes: bitmap `0x80 0x01` → portas 1 e 16; `1/0/1-3,1/0/7,LAG1` → 4 portas + 1 descartado.
**Esforço:** médio.

### 3.10 ARP do roteador

**Onde ler:** `@/backend/src/daemon/discovery/integration/snmp/queries/arp.rs#L1-L99`, OIDs `oids.rs#L401-L418`.

**OIDs:** `ipNetToMediaTable` `1.3.6.1.2.1.4.22.1`: `.1` ifIndex, `.2` MAC (physAddress), `.3` IP (netAddress), `.4` tipo (1 other, 2 **invalid**, 3 dynamic, 4 static). Sufixo = `ifIndex.A.B.C.D`. (`atTable` `1.3.6.1.2.1.3.1`, depreciada, só como constante.)
**Não usa** `ipNetToPhysicalTable` (`1.3.6.1.2.1.4.35`, IPv6/RFC 4293) neste commit — se quisermos IPv6, é ali (índice `ifIndex.tipoEnd.tamanho.bytes…`).

**Passos:** caminha as 4 colunas, junta por sufixo, descarta tipo 2, exige as três (ifIndex, MAC, IP). Registra `linhas lidas` × `entradas válidas`: se uma coluna veio vazia, a junção zera tudo — os dois números juntos dizem se o roteador "não tem ARP" ou "uma coluna falhou" (GH #674).

**Uso no servidor:** cada par IP↔MAC vira evidência de MAC para o IP (alimenta 3.2, 3.3 e 3.9) — é como hosts de **outras sub-redes** (atrás do roteador, fora do alcance do ARP da mãe) ganham MAC e, portanto, porta no switch.

**No Patrimônio:** adicionar à mãe para roteadores/firewalls/switches L3 com SNMP (MikroTik, pfSense, Cisco). Saída `{ifIndex, ip, mac}`; no servidor, juntar ao inventário com origem "ARP do roteador". Também serve à detecção de ARP spoofing (MAC de um IP mudou).
**Esforço:** pequeno.

### 3.11 ENTITY-MIB (inventário de hardware)

**Onde ler:** `@/backend/src/daemon/discovery/integration/snmp/queries/entity.rs#L1-L132`, OIDs `oids.rs#L356-L394`.

**OIDs:** `entPhysicalTable` `1.3.6.1.2.1.47.1.1.1.1`: `.2` descrição, `.3` vendorType, `.5` classe, `.7` nome, `.9` firmware, `.10` software, `.11` **número de série**, `.12` fabricante, `.13` **modelo**, `.15` asset id. Sufixo = `entPhysicalIndex`.

**Escolha da linha:** prefere classe `chassis(3)`, senão `stack(11)`, senão `module(9)`; dentro da classe mais forte, o **menor índice** (determinístico — antes escolhia linha aleatória e o modelo de um stack "trocava" a cada varredura). **Todos os campos saem da mesma linha** (série de uma linha + firmware de outra descreveria um aparelho que não existe).

**No Patrimônio:** preencher automaticamente modelo/série/firmware do item de patrimônio do switch/roteador (com origem "SNMP" e sem sobrescrever o que o usuário digitou). Mudança de firmware entre varreduras vira evento.
**Esforço:** pequeno.

### 3.12 As vistas L2 / L3 / Workloads / Aplicações

**Onde ler:** enum de vistas `@/backend/src/server/topology/types/views.rs#L51-L57`; L2 `@/backend/src/server/topology/service/l2_builder.rs` (ligação de aparelho `#L872-L875`, ligação por FDB `#L942-L945`); L3 `l3_builder.rs`; Workloads `workloads_builder.rs`; Aplicações `application_builder.rs`; filtro `metadata_filter.rs`.

- **L2 física:** cada aparelho é um contêiner com as portas dentro; arestas porta-a-porta com rótulo da evidência (LLDP, CDP, FDB, recíproco); aresta de aparelho quando a porta remota não é conhecida; aparelho sem IP e sem vizinho mas com MAC (ex.: identificado por DCP) aparece solto. Interface virtual só aparece se tiver vizinho resolvido. O filtro que esconde portas e o desenho precisam usar a **mesma** classificação de "porta ligada" (senão aparece caixa vazia). Contêiner sem nome mostra um nome substituto (nunca título vazio). IDs de contêiner são determinísticos (derivados do id do host) para o layout não pular.
- **L3 lógica:** agrupa por sub-rede (pelo `subnet_id` do IP), aparelhos com vários IPs aparecem nas várias sub-redes, roteadores ligam sub-redes; pilhas Docker dentro da sub-rede bridge.
- **Workloads:** hipervisor (Proxmox/libvirt) → VMs/LXC; host → runtime (Docker/Podman) → contêineres; Docker dentro de VM fica "embutido" na VM.
- **Aplicações:** serviços agrupados pela etiqueta de aplicação do serviço, ou herdada do host; resto em "Sem grupo"; dependências entre apps são marcadas à mão.

**No Patrimônio:** já temos topologia em SVG. Ideias a aproveitar: rótulo da evidência em cada ligação (LLDP/FDB/manual), ligação tracejada para "aparelho sem porta", vista L3 por sub-rede como segunda aba, IDs estáveis. Workloads/Aplicações: só se um cliente pedir.
**Esforço:** médio (L3), grande (Workloads/Apps).

### 3.13 Diff de varredura (novo / sumiu / mudou) e snapshots

**Onde ler:** `@/backend/src/server/digest/service.rs#L42-L400`, status em `@/backend/src/server/shared/types/entities.rs#L39-L49`, janela em `@/backend/src/server/sites/impl.rs#L78` e `#L127-L135`, conteúdo em `@/backend/src/server/digest/payload.rs`.

**Modelo:** toda tabela rastreada tem histórico tipo SCD2 (linha viva = `valid_to IS NULL`), `created_at` e `last_seen_at`. No fim de cada varredura agendada:
1. Janela = [início, fim] da sessão; também o fim da sessão **anterior**.
2. "Vencido" (stale) = `last_seen_at` anterior a `fim − janela do site` (padrão **28 dias**, configurável por site). Vencido diz só "não visto recentemente", **nunca "removido"**.
3. Para cada host vivo do site, um de: `Novo` (criado dentro da janela), `Atual`, `Vencido`; e se é **transição** desta varredura (`is_fresh`: estava atual na varredura anterior e virou vencido agora; ou foi visto agora). Só transições entram no e-mail — vencidos estáveis não repetem.
4. **Cobertura:** só conta o que esta varredura podia ver (sub-redes varridas). Host fora do escopo é retirado do resumo; uma varredura só de Docker não pode concluir que todas as VLANs sumiram.
5. Hosts **inferidos não confirmados** ficam fora do resumo (vão para os avisos pedindo confirmação).
6. Filhos (IPs, portas, serviços, interfaces) recebem status próprio **só se o host foi alcançado** nesta varredura. Ignora `127.x`/`::1` e o serviço sintético "portas abertas sem dono".
7. Seções: hosts adicionados, hosts que ficaram vencidos, hosts **com mudanças** (filhos novos/vencidos), VLANs adicionadas/vencidas, e um bloco de avisos/credenciais (só nomes e contagens, nunca o conteúdo de credencial).
8. Vencidos "ressuscitam" sozinhos: aparelho que um switch ainda lista mas que não respondeu não é "visto" — só os inferidos re-anunciados por LLDP têm `last_seen` avançado.

**Snapshots:** registro `{site, momento, quem tirou}`; a leitura reconstrói o estado naquele momento pelas colunas de validade.

**No Patrimônio:** é o "histórico de mudanças da rede" que não temos. Proposta: guardar `primeiro_visto`, `ultimo_visto` em aparelhos/portas/IPs; a cada varredura da mãe, gerar eventos `novo aparelho`, `aparelho sumiu há N dias`, `MAC mudou de porta`, `firmware mudou`, `IP trocou de MAC` — com a mesma regra de cobertura (só sub-redes varridas) e de transição (avisar uma vez). Mandar como aviso no celular (ntfy) e resumo no relatório PDF mensal.
**Esforço:** médio.

### 3.14 Link compartilhável com senha e validade

**Onde ler:** registro `@/backend/src/server/shares/impl/base.rs#L32-L150`, ficha de acesso `@/backend/src/server/shares/service.rs#L20` e `#L53-L120`, limite de tentativas `@/backend/src/server/shares/handlers.rs#L54-L70`, CSP por link `#L560-L600`.

**Como funciona:**
- Registro do link: topologia, site, criador, nome, `ativo`, `expira_em` (opcional), `hash da senha` (argon2id; nunca sai para o cliente, nunca é aceito do cliente — o campo de entrada é texto, e na saída vem `********`), `domínios permitidos para embutir` (vazio = sem restrição), opções do visualizador (painel de inspeção, zoom, exportar, minimapa, coloração), **vistas habilitadas e em que ordem** (a 1ª é a inicial).
- Válido = ativo **e** agora < expira_em. Desativado/expirado responde **404** (não revela que existiu).
- Edição: senha `********` = manter; vazia = remover; outro texto = trocar.
- Com senha: `POST /verify` com a senha → **limite de 5 tentativas por link a cada ~3 min** (por id do link) → devolve um JWT HS256 de **30 dias** cujo segredo de assinatura é **o próprio hash da senha** — trocar a senha invalida todos os acessos já dados. Valida assinatura, `exp`, e `sub = id do link`.
- Página do link servida com **CSP própria**: `connect-src 'self'` (mesmo com XSS, não manda dados para fora), `form-action 'none'`, `base-uri 'none'`, `object-src 'none'`, `frame-ancestors` montado dos domínios permitidos (ou `'none'` quando não pode embutir). Sem telemetria na página pública.

**No Patrimônio:** temos link público do WhatsApp para RAT; um "mapa da rede do cliente" compartilhável (para o TI do cliente ou auditoria) seguiria isto. Regras extras nossas: nunca incluir custo (convenção), respeitar isolamento entre empresas, registrar acesso, rota nova com permissão em `perms.js`, token com segredo derivado do hash + segredo do servidor (HMAC com `crypto` do Node; não precisa lib JWT). Teste: expirado → 404; 6ª senha errada → 429; trocar senha → token antigo recusado.
**Esforço:** pequeno a médio.

### 3.15 Avisos de descoberta e simulador de switches (qualidade)

**Onde ler:** `@/backend/src/daemon/discovery/service/warnings/`, `@/backend/src/server/discovery_warnings/`, simulador `@/backend/src/daemon/discovery/integration/snmp/sim/devices/`.

Cada coleta devolve, além dos dados, `completa?`, `não suportada?`, `motivo`, `descartados` + motivo, e a "quantidade declarada pelo aparelho". O servidor transforma isso em avisos acionáveis ("o switch X declara 48 portas e não respondeu a tabela de portas de bridge"; "Catalyst sem contexto de VLAN"; "vizinho 'SW-02' não está cadastrado"; "MAC repetido em todas as portas — ligação ficou no aparelho"). O simulador responde SNMP como cada switch real problemático, e os testes de resolução (`backend/src/tests/*_resolution.rs`) rodam a cadeia toda contra ele.

**No Patrimônio:** criar em `zima/testes` um "switch falso" (servidor SNMP em Node com `net-snmp` ou respostas gravadas de `snmpwalk`) com casos: TP-Link sem timeMark e sem Q-BRIDGE VLAN, D-Link com NUL, MAC base repetido, uplink com 200 MACs. E mostrar "por que não liguei" na tela de topologia.
**Esforço:** médio.

---

## 4. Ordem sugerida para o Patrimônio

1. 3.4 qualidade do MAC + 3.2 "menos MACs" + 3.3 porta de borda (pequeno, efeito imediato nas sugestões).
2. 3.10 ARP do roteador + 3.11 ENTITY-MIB + 3.8 CDP na mãe (pequeno).
3. 3.6/3.7 resolução LLDP com veredito de 4 estados e recíproco (médio).
4. 3.9 VLAN TP-Link/VTP + VLAN↔sub-rede (médio).
5. 3.13 diff de varredura → eventos de mudança da rede (médio).
6. 3.14 link compartilhável do mapa (pequeno/médio).

## 5. Avisos

- **AGPL-3.0:** não copiar código, nem os arquivos de definição de serviço (`server/services/definitions/*.rs`), nem os dispositivos do simulador (são código e dados do projeto). Reescrever do zero a partir desta descrição; OIDs e nomes de MIB são padrões públicos (RFC 4188, RFC 4363, IEEE 802.1AB, CISCO-CDP-MIB, CISCO-VTP-MIB, TPLINK-DOT1Q-VLAN-MIB, RFC 6933 ENTITY-MIB, RFC 1213/4293).
- A MIB TPLINK-DOT1Q-VLAN-MIB é do fabricante (TP-Link); os OIDs acima foram conferidos no `oids.rs` deste commit, mas confirme com `snmpwalk` em um switch real antes de depender deles (variam entre linhas de firmware).
- Edição comercial (Confluence, várias organizações, chaves offline) e Scanopy Cloud têm termos próprios.
- O projeto usa PostHog (telemetria) no app principal; a página pública não. Não reproduzir telemetria.
