# 20 — Network UPS Tools (NUT)

| Campo | Valor |
|---|---|
| Projeto | Network UPS Tools — https://github.com/networkupstools/nut |
| Estrelas | 4.522 (consulta à API do GitHub em 28/11/2026) |
| Commit analisado | `61b83b635254` (2026-11-28) |
| Linguagem | C (servidor, drivers, clientes); bindings em C++, Python, Perl, Java |
| Licença | **GPL-2.0-or-later** (maior parte); `scripts/python/` GPL-3.0-or-later; `UPS::Nut.pm` Perl (GPL-1+/Artistic). Texto integral em `licencas/20-nut-LICENSE.txt` |
| O que a licença permite | Usar e estudar à vontade, mas **qualquer código copiado ou derivado obriga o programa inteiro a sair como GPL**: aqui **não copiamos nada — reescrever do zero; não copiar**. |
| Maturidade | Muito alta: projeto desde 1996, padrão de fato em Linux/BSD/NAS (Synology, QNAP, TrueNAS, Home Assistant, Proxmox usam NUT); protocolo virou **RFC 9271** (IETF, 2022). |

> **Regra de licença deste arquivo:** nenhuma linha de código nem arquivo de dados do NUT foi copiado. As descrições abaixo foram escritas em português a partir da documentação pública. O cliente Go da seção 4.4 é **código original, escrito do zero a partir do protocolo, sem cópia do NUT, livre para usar** (pode ir para o PMon sem herdar a GPL). Os nomes de comandos, variáveis e status (`ups.status`, `OL`, `LIST VAR`…) são a interface pública do protocolo — usá-los é interoperar, não copiar.

## 1. O que o projeto faz

O NUT conversa com nobreaks (UPS), PDUs e fontes, de quase qualquer marca, por cabo serial, USB, SNMP ou rede, e
transforma o que cada aparelho diz num **conjunto padronizado de variáveis** (`battery.charge`, `ups.status`…).
São três camadas: o **driver** (um por aparelho, fala o protocolo do fabricante), o **upsd** (servidor de dados,
porta TCP **3493**, entrega as variáveis a quem pedir) e os **clientes** (`upsmon` desliga os computadores com
segurança quando a bateria acaba; `upsc` lê variáveis; `upscmd` manda comandos; `upslog` grava histórico; CGI web
mostra páginas). Um único upsd atende vários nobreaks e vários computadores pela rede: o servidor que tem o cabo
USB do nobreak é o "primário", os outros PCs ligados ao mesmo nobreak são "secundários" e desligam primeiro.
Para nós o valor está em: **ler qualquer nobreak que já tenha NUT** (NAS, servidor Linux, pfSense/OPNsense,
Home Assistant) via um protocolo de texto simples, e saber **quais nobreaks brasileiros têm driver**.

## 2. Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| upsd (servidor de dados) | Junta os dados dos drivers e responde na porta 3493 (protocolo de texto) | `server/upsd.c`, `server/net*.c` | **sim** (é com quem o PMon conversa) |
| Protocolo de rede NUT / RFC 9271 | Comandos `LIST`, `GET`, `SET`, `INSTCMD`, `LOGIN`, `FSD`, `STARTTLS`… | `docs/net-protocol.txt` | **sim** |
| Autenticação (`upsd.users`) | Usuário/senha por conexão; papéis `upsmon primary/secondary`, ações `SET`/`FSD`, lista de comandos permitidos | `server/user.c`, `conf/upsd.users.sample` | sim (cadastrar usuário só-leitura) |
| Controle de acesso por endereço (`LISTEN`) | Em quais IPs o upsd escuta | `server/conf.c`, `conf/upsd.conf.sample` | sim (configuração no cliente) |
| STARTTLS | Criptografia TLS da conexão (OpenSSL ou NSS) | `server/netssl.c` | sim (opcional, se o upsd for remoto) |
| Nomes padronizados de variáveis | Dicionário `ups.*`, `battery.*`, `input.*`, `output.*`, `ambient.*`, `outlet.*`, `device.*` | `docs/nut-names.txt` | **sim** |
| Status padronizados | `OL OB LB HB RB CHRG DISCHRG BYPASS CAL OFF OVER TRIM BOOST FSD` (+ `ALARM`, `WAIT`) | `docs/new-drivers.txt` (seção "Status data") | **sim** |
| Alarmes (`ups.alarm`) | Texto livre com alarmes do aparelho | `docs/nut-names.txt` | sim |
| Comandos instantâneos | `test.battery.start`, `beeper.disable`, `load.off`, `shutdown.return`… | `docs/nut-names.txt` (Instant commands), `server/netinstcmd.c` | parcial (teste de bateria remoto; nunca desligar carga) |
| Variáveis graváveis (`SET VAR`) | Ajustar limites (transferência, atraso de desligamento) | `server/netset.c` | não (risco; fica com o técnico) |
| Rastreamento (`TRACKING`) | Acompanhar se um `INSTCMD`/`SET` foi executado (`PENDING`/`SUCCESS`) | `docs/net-protocol.txt` | não (só se fizermos teste de bateria) |
| upsmon | Vigia o upsd e desliga o computador com segurança (primário/secundário), `NOTIFYCMD`, `SHUTDOWNCMD` | `clients/upsmon.c` | parcial (ideia: agente PMon desligar o PC; ver avisos) |
| upssched | Agenda ações com atraso (ex.: só avisar se ficar >30 s na bateria) | `clients/upssched.c` | sim (ideia de "histerese" do alerta) |
| upsc / upscmd / upsrw | Linha de comando: ler variáveis, mandar comando, gravar variável | `clients/upsc.c`, `upscmd.c`, `upsrw.c` | sim (para diagnóstico manual no cliente) |
| upslog | Grava variáveis em arquivo a cada N segundos | `clients/upslog.c` | não (o PMon já grava série) |
| CGI web (upsstats, upsimage, upsset) | Páginas HTML com status e barras | `clients/upsstats.c`, `upsimage.c`, `upsset.c` | não (temos nossa tela) |
| libupsclient (C), libnutclient (C++), PyNUT, UPS::Nut (Perl), jNut (Java) | Bibliotecas cliente prontas | `clients/upsclient.c`, `clients/nutclient.cpp`, `scripts/python/`, `scripts/perl/` | não (GPL; escrevemos o nosso em Go) |
| nut-scanner | Descobre nobreaks: USB, SNMP, XML/HTTP Eaton, upsd na rede (porta 3493), Avahi/mDNS, IPMI, serial Eaton | `tools/nut-scanner/scan_*.c` | **sim (a ideia)**: a mãe procurar porta 3493 aberta na varredura |
| Drivers USB HID (`usbhid-ups`) | APC, Eaton, CyberPower, Tripp Lite etc. por USB HID padrão | `drivers/usbhid-ups.c`, `drivers/*-hid.c` | sim (o servidor do cliente roda isso) |
| Driver SNMP (`snmp-ups`) | Lê nobreaks com placa de rede (APC PowerNet, Eaton, MGE, Riello…) e PDUs | `drivers/snmp-ups.c`, `drivers/*-mib.c` | sim (ideia; OIDs ver arquivo 16-zabbix) |
| Drivers seriais/Megatec (`nutdrv_qx`, `blazer_*`) | Família "Q1/Megatec" de nobreaks genéricos (muito comum no Brasil) | `drivers/nutdrv_qx*.c`, `blazer_*.c` | sim (lista de compatibilidade) |
| Drivers brasileiros (`nhs_ser`, `sms_ser`, `solis`, `microsol-apc`, `ragtech`, `rhino`, `gamatronic`) | NHS, SMS, Microsol/APC BR, Ragtech, TS Shara | `drivers/` (ver 4.6) | **sim** |
| Driver `apcupsd-ups` | Lê um apcupsd existente e reexporta como NUT | `drivers/apcupsd-ups.c` | não |
| `dummy-ups` / `clone` | Simulador a partir de arquivo `.dev` / repetidor de outro upsd | `drivers/dummy-ups.c`, `drivers/clone.c` | sim (para testes do PMon no laboratório) |
| `netxml-ups`, `huawei-ups2000`, `socomec_jbus`, `apcsmart`, `bcmxcp` etc. | Dezenas de protocolos de fabricante | `drivers/` | não diretamente |
| Lista de compatibilidade | Tabela fabricante × modelo × driver × nível de suporte | `data/driver.list.in` | **sim** (tela "este nobreak funciona?") |
| Arquivos de configuração | `ups.conf`, `upsd.conf`, `upsd.users`, `upsmon.conf`, `upssched.conf`, `nut.conf` (modo standalone/netserver/netclient) | `conf/*.sample` | sim (roteiro de instalação no cliente) |
| Windows | Compila com MinGW; instalador em `scripts/Windows/` (suporte ainda mais limitado que Linux) | `scripts/Windows/` | parcial (ver 4.5) |
| systemd / nut-driver-enumerator | Cria um serviço por driver automaticamente | `scripts/systemd/`, `scripts/upsdrvsvcctl/` | não |
| Integração com Avahi / mDNS | Anuncia `_nut._tcp` na rede | `scripts/avahi/` | sim (a mãe pode ouvir mDNS `_nut._tcp`) |

## 3. Visão geral para quem vai implementar

```
 [nobreak] --USB/serial/SNMP--> [driver NUT] --socket local--> [upsd :3493] <--TCP texto-- [PMon (nosso cliente Go)]
                                                                     ^
                                                                     +-- upsmon dos PCs (desligamento)
```
O PMon **não substitui** o NUT: ele **lê** um upsd que já existe no cliente (NAS, servidor, Raspberry). Onde não
houver, o técnico instala o NUT (pacote `nut` no Debian/Ubuntu; já vem em Synology/QNAP/TrueNAS/OPNsense/Home
Assistant) e o PMon passa a ler.

## 4. Funções úteis em detalhe

### 4.1 Protocolo de rede (porta 3493) — descrição completa

Fonte: `docs/net-protocol.txt` — https://github.com/networkupstools/nut/blob/61b83b6352541191b1693f6661546252b54ec9b7/docs/net-protocol.txt — e RFC 9271 (https://www.rfc-editor.org/info/rfc9271). **Reescrever do zero; não copiar** (as bibliotecas cliente do NUT são GPL).

**Transporte.** TCP, porta **3493** (registrada na IANA desde 2002; versões antiquíssimas usavam 3305). UDP foi
removido em 2003. Texto ASCII, **uma linha por pedido e por resposta**, terminada por `\n` (0x0A). Sem saudação
inicial: o cliente conecta e já manda o primeiro comando. Não é telnet (opções de telnet atrapalham).

**Regras de sintaxe (importantes para o parser):**
- Elementos separados por espaço fora de aspas.
- Texto com espaço vai entre **aspas duplas**. As aspas só abrem elemento no início dele; a aspa que fecha termina o
  elemento (`"um"dois` = dois elementos, `um` e `dois`).
- **Barra invertida** escapa o próximo caractere, dentro ou fora das aspas: `\"` é aspa literal, `\\` é barra
  literal; `\n` é a letra `n` (não é quebra de linha). Barra seguida de quebra de linha física continua a linha.
- Aspas simples são caracteres comuns.
- `=` fora de aspas vira um elemento sozinho; `#` fora de aspas começa comentário. Dentro de aspas, `#` é literal
  (`"Outlet #3"`), mas o upsd ainda envia `\#` por compatibilidade — o parser deve aceitar os dois.
- Números decimais sempre com **ponto**, sem separador de milhar nem notação científica (`"1200.20"`).

**Versões do protocolo** (resposta de `NETVER`/`PROTVER`): 1.0 (< NUT 1.5), 1.1 (≥ 1.5, sem comandos antigos
`REQ`, `LISTVARS`…), 1.2 (≥ 2.6.4: `LIST CLIENT`, `NETVER`, faixas `RANGE`), 1.3 (≥ 2.8.0: parâmetro em
`INSTCMD`, `TRACKING`, `PRIMARY` como novo nome de `MASTER`, `PROTVER` como novo nome de `NETVER`).

**Formato das listas.** Todo `LIST <x>` responde `BEGIN LIST <x>`, as linhas, e `END LIST <x>` — repetindo a
pergunta, para o cliente saber de qual lista é cada bloco sem máquina de estados.

#### Comandos de leitura (os que o PMon usa)

| Pedido | Resposta (exemplo) | Observação |
|---|---|---|
| `LIST UPS` | `BEGIN LIST UPS` / `UPS su700 "Development box"` / `END LIST UPS` | Descobre os nomes. Descrição = `desc=` do `ups.conf` ou `"Unavailable"`. |
| `LIST VAR su700` | `BEGIN LIST VAR su700` / `VAR su700 ups.mfr "APC"` / `VAR su700 battery.charge "100"` / … / `END LIST VAR su700` | **Uma chamada traz tudo**; é a que o PMon deve usar a cada ciclo. |
| `GET VAR su700 ups.status` | `VAR su700 ups.status "OL"` | Uma variável só. |
| `GET TYPE su700 input.transfer.low` | `TYPE su700 input.transfer.low ENUM` (pode vir `RW`, `ENUM`, `STRING:n`, `RANGE`, `NUMBER`; vários de uma vez) | Sem tipo = numérico. |
| `GET DESC su700 ups.status` | `DESC su700 ups.status "UPS status"` | Pode vir `"Unavailable"`. |
| `GET CMDDESC su700 load.on` | `CMDDESC su700 load.on "Turn on the load immediately"` | Descrição de comando. |
| `GET UPSDESC su700` | `UPSDESC su700 "Development box"` | |
| `GET NUMLOGINS su700` | `NUMLOGINS su700 1` | Quantos `upsmon` fizeram LOGIN (quantos PCs dependem desse nobreak). |
| `LIST RW su700` | `RW su700 ups.delay.shutdown "020"` … | Variáveis graváveis. |
| `LIST CMD su700` | `CMD su700 test.battery.start` … | Comandos aceitos pelo aparelho. |
| `LIST ENUM su700 input.transfer.low` | `ENUM su700 input.transfer.low "103"` … | Valores aceitos (não marca o atual). |
| `LIST RANGE su700 input.transfer.low` | `RANGE su700 input.transfer.low "90" "100"` … | Faixas aceitas. |
| `LIST CLIENT ups1` | `CLIENT ups1 ::1` / `CLIENT ups1 192.168.1.2` | IPs dos `upsmon` conectados (útil para mostrar "PCs protegidos por este nobreak"). |
| `VER` | texto livre com a versão do servidor | Para humanos. |
| `NETVER` (ou `PROTVER`) | `1.3` | Versão do protocolo. |
| `HELP` | lista de comandos | Para humanos. |

#### Autenticação e sessão

| Pedido | Resposta | Observação |
|---|---|---|
| `USERNAME monitor` | `OK` | Uma vez por conexão (`ERR ALREADY-SET-USERNAME` se repetir). |
| `PASSWORD "s3nh@ forte"` | `OK` | Idem. Mandar só depois de `STARTTLS` se a rede não for confiável. |
| `STARTTLS` | `OK STARTTLS` → a partir daí o cliente faz o aperto de mão TLS no mesmo socket | Erros: `FEATURE-NOT-SUPPORTED`, `FEATURE-NOT-CONFIGURED`, `ALREADY-SSL-MODE`. |
| `LOGIN su700` | `OK` | Registra "este PC está alimentado por su700". **Só para quem faz papel de upsmon**; o PMon não deve mandar (senão o primário espera por ele no desligamento). |
| `PRIMARY su700` (antigo `MASTER su700`) | `OK PRIMARY-GRANTED` (ou `OK MASTER-GRANTED`) | Exige `upsmon primary`. Cliente deve aceitar qualquer resposta que comece com `OK`. |
| `FSD su700` | `OK FSD-SET` | **Desligamento forçado**: todos os secundários desligam. É uma trava: só some reiniciando o upsd. **Nunca enviar pelo PMon.** |
| `LOGOUT` | `OK Goodbye` (versões antigas: `Goodbye...`) | Encerra educadamente. |

Leitura anônima: historicamente o upsd deixa ler variáveis sem usuário; a RFC diz que não deve haver acesso anônimo
e o NUT vai migrar para exigir `USERNAME`/`PASSWORD`. **Implementar sempre com usuário opcional** (o nosso cliente faz).

#### Comandos de escrita (só documentar; não usar no PMon sem decisão do Augusto)

| Pedido | Resposta |
|---|---|
| `SET VAR su700 ups.id "My UPS"` | `OK` ou `OK TRACKING <id>` ou `ERR …` |
| `INSTCMD su700 test.battery.start` / `INSTCMD su700 load.off.delay 120` | `OK` / `OK TRACKING <id>` / `ERR …` |
| `SET TRACKING ON` / `GET TRACKING <id>` | `OK` / `PENDING`, `SUCCESS`, `ERR FAILED`… |

Permissões ficam no `upsd.users` do servidor (`actions = SET FSD`, `instcmds = test.battery.start`).

#### Erros — `ERR <CÓDIGO> [extra…]`

O código é sempre uma palavra só (sem espaço). Tratamento sugerido no PMon:

| Código | Significado | O que o PMon mostra |
|---|---|---|
| `ACCESS-DENIED` | IP ou usuário/senha sem permissão | "upsd recusou o acesso: confira usuário e `LISTEN`" |
| `UNKNOWN-UPS` | Nome não existe no `ups.conf` | Remover/atualizar nome; refazer `LIST UPS` |
| `VAR-NOT-SUPPORTED` | O aparelho não tem essa variável | Normal; mostrar "—" |
| `CMD-NOT-SUPPORTED` | O aparelho não tem esse comando | |
| `INVALID-ARGUMENT` | Subcomando/argumento inválido | Bug nosso |
| `INSTCMD-FAILED` / `SET-FAILED` | upsd não conseguiu falar com o driver | Driver travado |
| `READONLY` / `TOO-LONG` / `INVALID-VALUE` | Problemas de `SET` | |
| `FEATURE-NOT-SUPPORTED` / `FEATURE-NOT-CONFIGURED` / `ALREADY-SSL-MODE` | Problemas de STARTTLS | Cair para sem TLS só se a rede for local |
| `DRIVER-NOT-CONNECTED` | Driver não está rodando | **Alerta**: "nobreak sem comunicação (driver parado)" |
| `DATA-STALE` | Driver rodando mas perdeu contato com o aparelho (cabo USB solto, porta serial) | **Alerta**: "nobreak sem comunicação: confira o cabo" — equivale ao status `NOCOMM` |
| `ALREADY-LOGGED-IN`, `ALREADY-SET-PASSWORD`, `ALREADY-SET-USERNAME` | Repetição na mesma conexão | Bug nosso |
| `INVALID-PASSWORD`, `INVALID-USERNAME`, `USERNAME-REQUIRED`, `PASSWORD-REQUIRED` | Autenticação | Pedir credencial |
| `UNKNOWN-COMMAND` | upsd antigo não conhece o comando | Fallback (ex.: `PROTVER` → `NETVER`) |

#### Sessão típica (o que o PMon faz a cada ciclo)

```
C: USERNAME monitor
S: OK
C: PASSWORD "senha-so-leitura"
S: OK
C: LIST UPS
S: BEGIN LIST UPS
S: UPS nobreak "NHS Laser Senoidal sala do servidor"
S: END LIST UPS
C: LIST VAR nobreak
S: BEGIN LIST VAR nobreak
S: VAR nobreak battery.charge "100"
S: VAR nobreak battery.runtime "1500"
S: VAR nobreak battery.voltage "27.30"
S: VAR nobreak input.voltage "126.0"
S: VAR nobreak output.voltage "115.0"
S: VAR nobreak ups.load "32"
S: VAR nobreak ups.mfr "NHS"
S: VAR nobreak ups.model "LASER SENOIDAL 3500VA"
S: VAR nobreak ups.status "OL CHRG"
S: VAR nobreak ups.temperature "38.0"
S: END LIST VAR nobreak
C: LOGOUT
S: OK Goodbye
```
(Exemplo ilustrativo montado por nós; os valores variam por driver.)

Entradas: endereço `host[:3493]`, usuário/senha opcionais. Saídas: lista de nobreaks + mapa variável→texto.
Dependências: nenhuma (só `net` da biblioteca padrão). Esforço: **pequeno**.

### 4.2 Variáveis principais (dicionário `docs/nut-names.txt`)

Fonte: https://github.com/networkupstools/nut/blob/61b83b6352541191b1693f6661546252b54ec9b7/docs/nut-names.txt — descrição nossa, nomes são a interface pública.
Todas chegam como **texto**; converter para número com `strconv.ParseFloat` (ponto decimal). Muitos drivers mandam zeros à esquerda (`"023.4"`, `"020"`).

| Variável | Unidade | O que é | Uso no Patrimônio |
|---|---|---|---|
| `ups.status` | palavras | Status (ver 4.3) | **alerta principal** |
| `ups.alarm` | texto | Alarmes do aparelho (frases livres) | evento "alarme do nobreak" |
| `battery.charge` | % | Carga da bateria | gráfico + alerta < 30 % |
| `battery.charge.low` | % | Nível em que o nobreak declara `LB` | mostrar no detalhe |
| `battery.charge.warning` | % | Nível de aviso | |
| `battery.runtime` | **segundos** | Autonomia estimada na carga atual | gráfico "autonomia (min)" |
| `battery.runtime.low` | s | Autonomia em que declara `LB` | |
| `battery.voltage` / `battery.voltage.nominal` | V | Tensão do banco (12/24/48 V) | tendência: tensão caindo com 100 % de carga = bateria velha |
| `battery.date` / `battery.mfr.date` | data | Instalação/fabricação da bateria | **cadastrar no item** + aviso de troca (bateria selada dura ~2–3 anos no calor) |
| `battery.type` | texto | Química (PbAc, Li-ion) | |
| `battery.charger.status` | `charging`/`discharging`/`floating`/`resting` | Substitui CHRG/DISCHRG nos drivers novos | |
| `input.voltage` | V | Tensão da rua | gráfico; alerta sub/sobretensão |
| `input.voltage.nominal` | V | 120/127/220 | |
| `input.frequency` | Hz | Frequência da rua | alerta fora de 58–62 Hz (gerador) |
| `input.transfer.low` / `.high` | V | Limites em que passa para bateria | mostrar; explicar quedas frequentes |
| `output.voltage` / `output.frequency` / `output.current` | V / Hz / A | Saída para os aparelhos | |
| `ups.load` | % | Carga em relação à potência nominal | gráfico + alerta > 80 % |
| `ups.realpower` / `ups.power` | W / VA | Potência real / aparente atual | consumo do rack |
| `ups.realpower.nominal` / `ups.power.nominal` | W / VA | Potência nominal | ficha técnica |
| `ups.temperature` | °C | Temperatura interna | alerta > 45 °C |
| `ups.mfr`, `ups.model`, `ups.serial`, `ups.firmware` | texto | Identificação | **preencher o item do patrimônio automaticamente** |
| `device.mfr`, `device.model`, `device.serial`, `device.type` | texto | Identificação genérica (`ups`, `pdu`, `ats`…) | idem |
| `ups.test.result` | texto | Resultado do último autoteste | relatório mensal |
| `ups.beeper.status` | `enabled`/`disabled`/`muted` | Bipe | |
| `ups.delay.shutdown` / `ups.delay.start` | s | Atrasos | |
| `ambient.temperature` / `ambient.humidity` | °C / % | Sensor externo (placas de rede) | temperatura da sala do servidor |
| `outlet.n.status`, `outlet.n.desc` | | Tomadas controladas (PDUs, nobreaks grandes) | |
| `driver.name`, `driver.version` | texto | Driver em uso | diagnóstico |

### 4.3 Status (`ups.status`) e o que alertar

Fonte: `docs/new-drivers.txt`, seção "Status data" — https://github.com/networkupstools/nut/blob/61b83b6352541191b1693f6661546252b54ec9b7/docs/new-drivers.txt

`ups.status` é uma **lista de palavras separadas por espaço** (ex.: `"OB DISCHRG LB"`). Sempre quebrar em
palavras e testar cada uma; nunca comparar a string inteira.

| Palavra | Significado | Alerta sugerido |
|---|---|---|
| `OL` | Na energia da rua | normal; **volta de OB→OL = "energia voltou"** (fecha o evento) |
| `OB` | Na bateria (sem rua) | **aviso** "queda de energia" — com atraso de 30–60 s para não avisar piscadas (ideia do `upssched`) |
| `LB` | Bateria baixa | **crítico imediato** (desligamento iminente) |
| `HB` | Bateria alta (sobretensão) | aviso |
| `RB` | Bateria precisa troca | aviso diário + criar pendência/chamado "trocar bateria" |
| `CHRG` | Carregando | informativo |
| `DISCHRG` | Descarregando | informativo (acompanha OB) |
| `BYPASS` | Bypass ativo: sem proteção | aviso |
| `CAL` | Calibração de autonomia | informativo (não alertar OB durante CAL) |
| `OFF` | Nobreak desligado, sem saída | crítico |
| `OVER` | Sobrecarga | crítico |
| `TRIM` | Reduzindo tensão alta (buck) | informativo; muitas ocorrências = rede elétrica ruim (relatório) |
| `BOOST` | Elevando tensão baixa | idem |
| `FSD` | Desligamento forçado | crítico — **tratar como `OB LB`** (regra do protocolo) |
| `ALARM` | Há alarme em `ups.alarm` | aviso com o texto |
| `WAIT` | upsd ainda esperando o driver | ignorar por alguns ciclos |
| (erro `DATA-STALE` / `DRIVER-NOT-CONNECTED`) | Sem comunicação | aviso "nobreak sem comunicação" |

Regras úteis no Patrimônio:
1. **Queda de energia** = transição para OB; duração = até voltar OL. Gravar como evento com início/fim → relatório
   "quedas de energia do mês" por cliente (argumento de venda de nobreak/gerador).
2. **Autonomia insuficiente**: `battery.runtime` < 5 min estando OL e com 100 % → bateria fraca.
3. **Teste de bateria** (opcional futuro): `INSTCMD test.battery.start.quick` com usuário que só tenha esse
   comando liberado, e ler `ups.test.result`.

### 4.4 Cliente NUT mínimo em Go (código original, sem cópia do NUT, livre para usar)

> **Código original, sem cópia do NUT, livre para usar.** Escrito do zero a partir da descrição pública do
> protocolo (seção 4.1 / RFC 9271). Sem dependências externas. Conferido com `go vet` e `go test` (Go 1.27.1,
> 2026-11-28): testes passam, usando um upsd falso em `net.Pipe`.

Estrutura sugerida no repositório do PMon: `monitor-agent/internal/nut/` (troque o nome do pacote e o caminho
do módulo no exemplo).

Decisões de projeto:
- **Só leitura**: não há `INSTCMD`, `SET`, `LOGIN`, `FSD` — impossível o PMon desligar algo por engano.
- Prazo (`SetDeadline`) em cada pedido; limite de 16 KiB por linha e 4096 linhas por lista (servidor falso não
  estoura memória).
- Nomes de nobreak/variável validados (sem espaço, aspas, `#`, `=`, controle) → impede injetar `\nFSD x`.
- Senha enviada entre aspas com escape; sem `STARTTLS` (se o upsd for em outra rede, use VPN/túnel ou acrescente
  `STARTTLS` + `tls.Client(conn, …)` depois de receber `OK STARTTLS`).
- `Client` não é seguro para várias goroutines: uma conexão por nobreak/servidor, ou um mutex.

#### `nutclient.go`

```go
// Código original, sem cópia do NUT, livre para usar.
// Escrito do zero a partir da descrição pública do protocolo de rede do NUT
// (docs/net-protocol.txt e RFC 9271). Nenhuma linha do Network UPS Tools foi
// copiada. Pode ser usado, alterado e redistribuído sem restrição (domínio
// público / CC0, à escolha de quem usa).
//
// Pacote nutclient: cliente mínimo, só leitura, para o servidor upsd (porta
// TCP 3493). Faz: conectar com prazo, autenticar (opcional), listar nobreaks,
// listar variáveis, ler uma variável e encerrar.
package nutclient

import (
	"bufio"
	"errors"
	"fmt"
	"net"
	"strings"
	"time"
)

// DefaultPort é a porta registrada na IANA para o NUT.
const DefaultPort = "3493"

// Limites de defesa: um servidor ruim (ou falso) não consegue fazer o
// cliente guardar memória sem fim.
const (
	maxLineBytes = 16 * 1024
	maxListItems = 4096
)

// Error é a resposta "ERR <CÓDIGO> [extra...]" do servidor.
type Error struct {
	Code  string   // ex.: ACCESS-DENIED, UNKNOWN-UPS, VAR-NOT-SUPPORTED, DATA-STALE
	Extra []string // informação adicional (raramente usada)
}

func (e *Error) Error() string {
	if len(e.Extra) > 0 {
		return "nut: " + e.Code + " " + strings.Join(e.Extra, " ")
	}
	return "nut: " + e.Code
}

// IsCode diz se err é um *Error do servidor com o código indicado.
func IsCode(err error, code string) bool {
	var e *Error
	return errors.As(err, &e) && e.Code == code
}

// UPS é uma linha de "LIST UPS".
type UPS struct {
	Name string // nome no ups.conf (usado nos outros comandos)
	Desc string // desc= do ups.conf, ou "Unavailable"
}

// Client é uma conexão com um upsd. Não é seguro para uso simultâneo por
// várias goroutines (o protocolo é pedido/resposta numa linha só).
type Client struct {
	conn    net.Conn
	r       *bufio.Reader
	timeout time.Duration
}

// Dial conecta em addr ("host" ou "host:porta"; sem porta usa 3493).
// timeout vale para a conexão e para cada pedido/resposta.
func Dial(addr string, timeout time.Duration) (*Client, error) {
	if _, _, err := net.SplitHostPort(addr); err != nil {
		addr = net.JoinHostPort(addr, DefaultPort)
	}
	if timeout <= 0 {
		timeout = 5 * time.Second
	}
	c, err := net.DialTimeout("tcp", addr, timeout)
	if err != nil {
		return nil, err
	}
	return NewClient(c, timeout), nil
}

// NewClient embrulha uma conexão já aberta (útil em testes com net.Pipe ou
// depois de um túnel/TLS feito por fora).
func NewClient(conn net.Conn, timeout time.Duration) *Client {
	if timeout <= 0 {
		timeout = 5 * time.Second
	}
	return &Client{conn: conn, r: bufio.NewReaderSize(conn, 4096), timeout: timeout}
}

// Close manda LOGOUT (sem esperar muito) e fecha a conexão.
func (c *Client) Close() error {
	_ = c.conn.SetDeadline(time.Now().Add(time.Second))
	_, _ = c.conn.Write([]byte("LOGOUT\n"))
	_, _ = c.readLine() // "OK Goodbye" ou "Goodbye..." — ignorado
	return c.conn.Close()
}

// Login manda USERNAME e PASSWORD. Só necessário se o upsd.users exigir
// (o padrão antigo do NUT aceita leitura anônima).
func (c *Client) Login(user, pass string) error {
	if _, err := c.simple("USERNAME " + quote(user)); err != nil {
		return err
	}
	_, err := c.simple("PASSWORD " + quote(pass))
	return err
}

// Version devolve a resposta de VER (texto livre, para humanos).
func (c *Client) Version() (string, error) {
	return c.simple("VER")
}

// ListUPS devolve os nobreaks que o upsd conhece.
func (c *Client) ListUPS() ([]UPS, error) {
	rows, err := c.list("UPS")
	if err != nil {
		return nil, err
	}
	out := make([]UPS, 0, len(rows))
	for _, f := range rows {
		// UPS <nome> "<descrição>"
		if len(f) >= 3 && f[0] == "UPS" {
			out = append(out, UPS{Name: f[1], Desc: f[2]})
		}
	}
	return out, nil
}

// ListVars devolve todas as variáveis de um nobreak (nome -> valor).
func (c *Client) ListVars(ups string) (map[string]string, error) {
	if err := checkName(ups); err != nil {
		return nil, err
	}
	rows, err := c.list("VAR " + ups)
	if err != nil {
		return nil, err
	}
	out := make(map[string]string, len(rows))
	for _, f := range rows {
		// VAR <ups> <variável> "<valor>"
		if len(f) >= 4 && f[0] == "VAR" && f[1] == ups {
			out[f[2]] = f[3]
		}
	}
	return out, nil
}

// GetVar lê uma variável (ex.: "ups.status", "battery.charge").
func (c *Client) GetVar(ups, name string) (string, error) {
	if err := checkName(ups); err != nil {
		return "", err
	}
	if err := checkName(name); err != nil {
		return "", err
	}
	line, err := c.simple("GET VAR " + ups + " " + name)
	if err != nil {
		return "", err
	}
	f := Split(line)
	// VAR <ups> <variável> "<valor>"
	if len(f) < 4 || f[0] != "VAR" || f[1] != ups || f[2] != name {
		return "", fmt.Errorf("nut: resposta inesperada: %q", line)
	}
	return f[3], nil
}

// ---- miolo do protocolo ----

// simple manda uma linha e lê uma linha de resposta; "ERR ..." vira *Error.
func (c *Client) simple(cmd string) (string, error) {
	if err := c.send(cmd); err != nil {
		return "", err
	}
	line, err := c.readLine()
	if err != nil {
		return "", err
	}
	if e := asError(line); e != nil {
		return "", e
	}
	return line, nil
}

// list faz "LIST <query>" e devolve as linhas entre BEGIN e END já quebradas
// em elementos.
func (c *Client) list(query string) ([][]string, error) {
	if err := c.send("LIST " + query); err != nil {
		return nil, err
	}
	first, err := c.readLine()
	if err != nil {
		return nil, err
	}
	if e := asError(first); e != nil {
		return nil, e
	}
	if first != "BEGIN LIST "+query {
		return nil, fmt.Errorf("nut: esperava BEGIN LIST, veio %q", first)
	}
	end := "END LIST " + query
	var rows [][]string
	for {
		line, err := c.readLine()
		if err != nil {
			return nil, err
		}
		if line == end {
			return rows, nil
		}
		if e := asError(line); e != nil {
			return nil, e
		}
		if len(rows) >= maxListItems {
			return nil, errors.New("nut: lista grande demais")
		}
		rows = append(rows, Split(line))
	}
}

func (c *Client) send(cmd string) error {
	if strings.ContainsAny(cmd, "\r\n") {
		return errors.New("nut: comando com quebra de linha")
	}
	if err := c.conn.SetDeadline(time.Now().Add(c.timeout)); err != nil {
		return err
	}
	_, err := c.conn.Write([]byte(cmd + "\n"))
	return err
}

// readLine lê até '\n', com limite de tamanho, e tira o '\r' final se houver.
func (c *Client) readLine() (string, error) {
	var b []byte
	for {
		chunk, isPrefix, err := c.r.ReadLine()
		if err != nil {
			return "", err
		}
		b = append(b, chunk...)
		if len(b) > maxLineBytes {
			return "", errors.New("nut: linha grande demais")
		}
		if !isPrefix {
			break
		}
	}
	return strings.TrimRight(string(b), "\r"), nil
}

func asError(line string) *Error {
	if line != "ERR" && !strings.HasPrefix(line, "ERR ") {
		return nil
	}
	f := Split(line)
	e := &Error{Code: "UNKNOWN"}
	if len(f) >= 2 {
		e.Code = f[1]
	}
	if len(f) > 2 {
		e.Extra = f[2:]
	}
	return e
}

// checkName recusa nomes que quebrariam o comando (espaço, aspas, controle).
func checkName(s string) error {
	if s == "" {
		return errors.New("nut: nome vazio")
	}
	for _, r := range s {
		if r <= ' ' || r == '"' || r == '\\' || r == '#' || r == '=' || r == 0x7f {
			return fmt.Errorf("nut: nome inválido %q", s)
		}
	}
	return nil
}

// quote põe o texto entre aspas, escapando \ e ".
func quote(s string) string {
	s = strings.ReplaceAll(s, `\`, `\\`)
	s = strings.ReplaceAll(s, `"`, `\"`)
	return `"` + s + `"`
}

// Split quebra uma linha do protocolo em elementos, seguindo as regras
// descritas no net-protocol.txt:
//   - espaço (fora de aspas) separa elementos;
//   - aspas duplas só abrem um elemento no começo dele; a aspa de fechamento
//     termina o elemento ("um"dois -> "um", "dois");
//   - barra invertida protege o próximo caractere, dentro ou fora de aspas;
//   - '=' fora de aspas vira um elemento sozinho;
//   - '#' fora de aspas começa comentário (resto ignorado).
func Split(line string) []string {
	var out []string
	var cur strings.Builder
	inWord, inQuote, esc := false, false, false
	flush := func() {
		if inWord {
			out = append(out, cur.String())
			cur.Reset()
			inWord = false
		}
	}
	for _, r := range line {
		switch {
		case esc:
			cur.WriteRune(r)
			esc = false
		case r == '\\':
			esc, inWord = true, true
		case inQuote:
			if r == '"' {
				inQuote = false
				flush()
			} else {
				cur.WriteRune(r)
			}
		case r == '"' && !inWord:
			inQuote, inWord = true, true
		case r == ' ' || r == '\t':
			flush()
		case r == '=':
			flush()
			out = append(out, "=")
		case r == '#':
			flush()
			return out
		default:
			cur.WriteRune(r)
			inWord = true
		}
	}
	flush()
	return out
}

// ---- leitura do ups.status ----

// Status é o ups.status quebrado em palavras (OL, OB, LB, CHRG...).
type Status map[string]bool

// ParseStatus transforma "OB DISCHRG LB" em {OB, DISCHRG, LB}.
func ParseStatus(s string) Status {
	st := Status{}
	for _, w := range strings.Fields(s) {
		st[strings.ToUpper(w)] = true
	}
	return st
}

// Nível de alerta sugerido para o painel.
const (
	LevelOK      = "ok"
	LevelWarning = "aviso"
	LevelCrit    = "critico"
)

// Level resume o status num nível de alerta e numa frase em português.
// FSD é tratado como "na bateria e com bateria baixa" (regra do protocolo).
func (st Status) Level() (level, msg string) {
	switch {
	case st["FSD"]:
		return LevelCrit, "desligamento forçado em andamento"
	case st["OB"] && st["LB"]:
		return LevelCrit, "sem energia da rua e bateria baixa"
	case st["LB"]:
		return LevelCrit, "bateria baixa"
	case st["OFF"]:
		return LevelCrit, "nobreak desligado, sem saída para os aparelhos"
	case st["OVER"]:
		return LevelCrit, "nobreak sobrecarregado"
	case st["OB"]:
		return LevelWarning, "sem energia da rua, funcionando na bateria"
	case st["BYPASS"]:
		return LevelWarning, "em bypass: aparelhos sem proteção da bateria"
	case st["RB"]:
		return LevelWarning, "bateria precisa ser trocada"
	case st["ALARM"]:
		return LevelWarning, "nobreak com alarme (ver ups.alarm)"
	case st["WAIT"]:
		return LevelWarning, "aguardando os primeiros dados do driver"
	case st["OL"]:
		return LevelOK, "na energia da rua"
	}
	return LevelWarning, "status desconhecido"
}
```

#### `nutclient_test.go` (upsd falso com net.Pipe)

```go
// Código original, sem cópia do NUT, livre para usar.
package nutclient

import (
	"bufio"
	"net"
	"reflect"
	"strings"
	"testing"
	"time"
)

// servidorFalso responde a cada linha recebida com o texto do mapa.
func servidorFalso(t *testing.T, respostas map[string]string) *Client {
	t.Helper()
	cli, srv := net.Pipe()
	go func() {
		defer srv.Close()
		r := bufio.NewReader(srv)
		for {
			line, err := r.ReadString('\n')
			if err != nil {
				return
			}
			line = strings.TrimRight(line, "\n")
			resp, ok := respostas[line]
			if !ok {
				resp = "ERR UNKNOWN-COMMAND\n"
			}
			if _, err := srv.Write([]byte(resp)); err != nil {
				return
			}
			if line == "LOGOUT" {
				return
			}
		}
	}()
	return NewClient(cli, 2*time.Second)
}

func TestSplit(t *testing.T) {
	casos := map[string][]string{
		`VAR su700 ups.status "OL"`:              {"VAR", "su700", "ups.status", "OL"},
		`UPS su700 "Development box"`:            {"UPS", "su700", "Development box"},
		`VAR x ups.id "Sala \"A\" \\ fundos"`:    {"VAR", "x", "ups.id", `Sala "A" \ fundos`},
		`"one"two`:                               {"one", "two"},
		`a=b`:                                    {"a", "=", "b"},
		`VAR x outlet.1.desc "Outlet #3" # nota`: {"VAR", "x", "outlet.1.desc", "Outlet #3"},
		`um\ dois`:                               {"um dois"},
		`VAR x y ""`:                             {"VAR", "x", "y", ""},
	}
	for in, want := range casos {
		if got := Split(in); !reflect.DeepEqual(got, want) {
			t.Errorf("Split(%q) = %q, queria %q", in, got, want)
		}
	}
}

func TestFluxoCompleto(t *testing.T) {
	c := servidorFalso(t, map[string]string{
		`USERNAME "monitor"`: "OK\n",
		`PASSWORD "se\"nha"`: "OK\n",
		"LIST UPS":           "BEGIN LIST UPS\nUPS nobreak \"NHS da sala\"\nUPS rack \"Unavailable\"\nEND LIST UPS\n",
		"LIST VAR nobreak": "BEGIN LIST VAR nobreak\n" +
			"VAR nobreak ups.status \"OB DISCHRG\"\n" +
			"VAR nobreak battery.charge \"87\"\n" +
			"VAR nobreak battery.runtime \"1260\"\n" +
			"END LIST VAR nobreak\n",
		"GET VAR nobreak ups.load": "VAR nobreak ups.load \"34\"\n",
		"GET VAR nobreak ups.foo":  "ERR VAR-NOT-SUPPORTED\n",
		"GET VAR rack ups.status":  "ERR DATA-STALE\n",
		"LIST VAR fantasma":        "ERR UNKNOWN-UPS\n",
		"LOGOUT":                   "OK Goodbye\n",
	})
	if err := c.Login("monitor", `se"nha`); err != nil {
		t.Fatalf("Login: %v", err)
	}
	ups, err := c.ListUPS()
	if err != nil {
		t.Fatalf("ListUPS: %v", err)
	}
	if len(ups) != 2 || ups[0] != (UPS{"nobreak", "NHS da sala"}) {
		t.Fatalf("ListUPS = %+v", ups)
	}
	vars, err := c.ListVars("nobreak")
	if err != nil {
		t.Fatalf("ListVars: %v", err)
	}
	if vars["battery.charge"] != "87" || vars["ups.status"] != "OB DISCHRG" {
		t.Fatalf("ListVars = %v", vars)
	}
	if lvl, _ := ParseStatus(vars["ups.status"]).Level(); lvl != LevelWarning {
		t.Fatalf("nível OB = %s", lvl)
	}
	v, err := c.GetVar("nobreak", "ups.load")
	if err != nil || v != "34" {
		t.Fatalf("GetVar = %q, %v", v, err)
	}
	if _, err := c.GetVar("nobreak", "ups.foo"); !IsCode(err, "VAR-NOT-SUPPORTED") {
		t.Fatalf("esperava VAR-NOT-SUPPORTED, veio %v", err)
	}
	if _, err := c.GetVar("rack", "ups.status"); !IsCode(err, "DATA-STALE") {
		t.Fatalf("esperava DATA-STALE, veio %v", err)
	}
	if _, err := c.ListVars("fantasma"); !IsCode(err, "UNKNOWN-UPS") {
		t.Fatalf("esperava UNKNOWN-UPS, veio %v", err)
	}
	if _, err := c.GetVar("nobreak", "ups.status\nFSD nobreak"); err == nil {
		t.Fatal("nome com quebra de linha deveria ser recusado")
	}
	if err := c.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
}

func TestNiveis(t *testing.T) {
	casos := map[string]string{
		"OL":         LevelOK,
		"OL CHRG":    LevelOK,
		"OB DISCHRG": LevelWarning,
		"OB LB":      LevelCrit,
		"OL FSD":     LevelCrit,
		"OL RB":      LevelWarning,
		"OL BYPASS":  LevelWarning,
		"OL OVER":    LevelCrit,
		"WAIT":       LevelWarning,
		"ALARM OL":   LevelWarning,
	}
	for in, want := range casos {
		if got, _ := ParseStatus(in).Level(); got != want {
			t.Errorf("%q: nível %s, queria %s", in, got, want)
		}
	}
}

func TestTimeout(t *testing.T) {
	cli, srv := net.Pipe()
	defer srv.Close()
	go func() { // lê mas nunca responde
		b := make([]byte, 64)
		for {
			if _, err := srv.Read(b); err != nil {
				return
			}
		}
	}()
	c := NewClient(cli, 100*time.Millisecond)
	if _, err := c.GetVar("x", "ups.status"); err == nil {
		t.Fatal("esperava erro de prazo")
	}
}
```

#### `example/main.go` (uso)

```go
// Código original, sem cópia do NUT, livre para usar.
//
// Uso: go run ./example 192.168.0.10 [usuario senha]
// Lista os nobreaks do upsd e mostra o resumo de cada um.
package main

import (
	"fmt"
	"os"
	"strconv"
	"time"

	"exemplo.local/nutclient"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Println("uso: example <host[:porta]> [usuario senha]")
		os.Exit(2)
	}
	c, err := nutclient.Dial(os.Args[1], 5*time.Second)
	if err != nil {
		fmt.Println("não conectou:", err)
		os.Exit(1)
	}
	defer c.Close()
	if len(os.Args) >= 4 {
		if err := c.Login(os.Args[2], os.Args[3]); err != nil {
			fmt.Println("login recusado:", err)
			os.Exit(1)
		}
	}
	list, err := c.ListUPS()
	if err != nil {
		fmt.Println("LIST UPS falhou:", err)
		os.Exit(1)
	}
	for _, u := range list {
		v, err := c.ListVars(u.Name)
		if err != nil {
			fmt.Printf("%s: %v\n", u.Name, err) // ex.: DATA-STALE = cabo/driver sem comunicação
			continue
		}
		lvl, msg := nutclient.ParseStatus(v["ups.status"]).Level()
		min := ""
		if s, err := strconv.Atoi(v["battery.runtime"]); err == nil {
			min = fmt.Sprintf(" autonomia %d min", s/60)
		}
		fmt.Printf("%s (%s %s): [%s] %s; bateria %s%% carga %s%%%s\n",
			u.Name, v["ups.mfr"], v["ups.model"], lvl, msg,
			v["battery.charge"], v["ups.load"], min)
	}
}
```

Rodar: `go mod init exemplo.local/nutclient && go vet ./... && go test ./...`; contra um upsd real: `go run ./example 192.168.0.10 monitor senha`.

Esforço: **pequeno** (o cliente está pronto; falta ligar no agente e no servidor).

### 4.5 Como integrar no PMon e no Patrimônio

**Três formas de ligar (do mais comum ao menos comum):**

1. **Mãe (pmon-server) consulta o upsd da rede do cliente.** O nobreak está ligado por USB num NAS
   (Synology/QNAP/TrueNAS), num servidor Linux, num Raspberry ou no firewall (pfSense/OPNsense com pacote NUT). Esses
   aparelhos já rodam upsd. No Patrimônio, o técnico cadastra no item "Nobreak" o campo **"Servidor NUT"**
   (`host:3493`, nome do nobreak, usuário/senha só-leitura). A mãe consulta a cada 30–60 s com `LIST VAR` e manda o
   lote como as outras medições.
   - Synology: "Painel de controle → Hardware e energia → UPS → Ativar servidor de rede UPS" e liberar o IP da mãe;
     o nome do nobreak é `ups`, usuário `monuser` / senha `secret` (padrão conhecido do DSM; anote como
     credencial fraca, só aceita dos IPs liberados).
   - Linux: `ups.conf` (driver), `upsd.conf` (`LISTEN 0.0.0.0 3493` ou só o IP da LAN), `upsd.users` (usuário
     só-leitura sem `actions` nem `instcmds`), `nut.conf` `MODE=netserver`.
2. **Agente PMon no próprio servidor consulta `127.0.0.1:3493`.** Mesmo cliente, endereço local, sem expor a
   porta na rede. Melhor opção para servidor Linux com o cabo USB.
3. **Descoberta automática.** Na varredura completa, a mãe já testa portas TCP: incluir **3493**; se abrir, mandar
   `LIST UPS` (anônimo). Se responder, sugerir em "dispositivos encontrados": "Servidor de nobreak NUT com 1 nobreak
   (NHS …)". Também dá para ouvir mDNS `_nut._tcp` (o NUT anuncia via Avahi quando configurado). Nunca tentar
   senhas — só leitura anônima ou a credencial cadastrada.

**Windows sem NUT:** a maioria dos nobreaks de escritório no Brasil vem com software próprio (NHS, SMS Power View,
Ragtech Supervise, APC PowerChute). Para eles, o agente PMon no Windows pode ler o status básico do nobreak USB HID
pelo próprio Windows (o mesmo que aparece como "bateria" no notebook: `Win32_Battery` via WMI ou a API de energia
`GetSystemPowerStatus`), sem NUT. Isso dá "na rede/na bateria" e % de carga — suficiente para o alerta de queda de
energia. O NUT para Windows existe, mas é menos maduro; preferir Linux/NAS como servidor NUT.

**No servidor (Node/Express):**
- Tabela de série temporal `ups_metrics(item_id, ts, status, charge, runtime_s, load, in_v, out_v, batt_v, temp)`
  e tabela de eventos `ups_events(item_id, inicio, fim, tipo)` com tipo `queda`, `bateria_baixa`, `sem_comunicacao`,
  `sobrecarga`, `trocar_bateria`.
- Detecção por **transição** (estado anterior × atual), com atraso configurável para OB (padrão 30 s) e sem atraso
  para LB/FSD/OFF/OVER. Fechar o evento quando volta OL. Mesma lógica de histerese descrita no arquivo 16-zabbix.
- Tela do item Nobreak: status grande colorido, carga da bateria %, autonomia em minutos, carga do nobreak %, tensão de entrada; gráfico de
  24 h/7 dias de carga e autonomia; lista "quedas de energia do mês"; botão "copiar relatório".
- Preencher `fabricante/modelo/série` do item a partir de `ups.mfr/ups.model/ups.serial` (só sugerir; o técnico
  confirma — mesmo padrão de "aprovar" dos dispositivos encontrados).
- Notificação no celular (ntfy/push já existentes): "Cliente X: queda de energia às 14:02 — nobreak NHS na
  bateria, autonomia 18 min". E "energia voltou às 14:20 (18 min)".
- Isolamento das empresas: credencial do upsd é segredo do cliente → guardar como as outras senhas de equipamento
  (cifrada) e nunca devolver em listagens.

**Testes sugeridos:**
- Unidade (Go): os do `nutclient_test.go` + parser com `\#`, linhas com `\r\n`, lista truncada (conexão cai no meio).
- Integração no laboratório: container Debian com `nut-server` e driver **`dummy-ups`** (simula um nobreak a partir
  de um arquivo `.dev`, e com arquivo `.seq` faz sequência de estados OL → OB → LB → OL). Roda o PMon contra ele e
  confere eventos e notificações. O `dummy-ups` não precisa de hardware.
- Node: teste de transição de estados (OL→OB curto não alerta; OL→OB 40 s alerta; OB→LB alerta imediato; DATA-STALE
  vira "sem comunicação").

Esforço total: **médio** (cliente pequeno; o trabalho é tela, eventos e relatório).

### 4.6 Drivers de nobreaks brasileiros (conferido em `data/driver.list.in` e `docs/man/*.txt`)

Fonte: https://github.com/networkupstools/nut/blob/61b83b6352541191b1693f6661546252b54ec9b7/data/driver.list.in (lista lida, não copiada; abaixo, resumo nosso).
Nível de suporte na lista do NUT: 1 = experimental/pouco testado … 5 = completo.

| Driver | Fabricante / modelos | Conexão | Observações |
|---|---|---|---|
| `nhs_ser` | **NHS Sistemas Eletrônicos** — 50+ modelos: Compact Plus (inclusive Senoidal, Rack, Extendido 1500, 1200, 2003), Premium PDV / PDV Senoidal 1000–1500, Premium 1500/2200, Premium Senoidal 2000, Premium Online 2000, Laser 2600/3300 (e Isolador, EXT), Laser Senoidal 3500/4200, Laser Online 3750/5000/6000, Expert Online 10000, Mini 2 | Serial (protocolo binário) | Nível 2. **Hoje só compila em Linux** (man page). Nobreaks NHS com USB normalmente expõem uma serial virtual (CDC/FTDI). |
| `gamatronic` | **NHS Sistemas de Energia** — Expert C/S Online 6000/8000/10000, Laser Senoidal 5000VA (USB) | Serial/USB | Nível 5. Linha online grande da NHS. |
| `sms_ser` | **SMS** (hoje Legrand) — produtos com protocolo "SMS 1 Phase" (`monofasico.xml` que vem com o aparelho) | Serial | Não aparece em `driver.list.in`; documentação técnica em `docs/sms-brazil-protocol.txt`. Pode virar subdriver do `nutdrv_qx`. Outros protocolos SMS não são suportados. |
| `blazer_ser` / `nutdrv_qx` | **SMS (Brazil) Manager III** | Serial | Nível 2. SMS antiga fala variante Megatec. |
| `solis` | **Microsol** Solis 1.0/1.5/2.0/3.0 kVA (senoidais online); **APC Back-UPS BZ1200-BR, BZ2200BI-BR** (linha Microsol vendida como APC) | Serial (geralmente cabo/USB-serial) | Nível 4 para Microsol. |
| `microsol-apc` | **APC Back-UPS BR** (Microsol/Schneider): BZ1500-BR, BZ2200I-BR, BZ2200BI-BR | Serial/USB-serial | Driver para os modelos APC-BR mais novos; antigos usam `solis`. Não aparece em `driver.list.in` (só na man page). Muito comum em escritório no Brasil. |
| `rhino` | **Microsol** Rhino 6.0/7.5/10/20 kVA | Serial | Nível 5. |
| `ragtech` | **Ragtech** Easy 600–2200 (TI 115 V e M2 220 V), New Easy Pro 3200 (com `va=3200`); vendidos também como NEP, TORO, INNERGIE, OneUP | USB CDC-ACM (VID 04D8 / PID 000A, aparece como `/dev/ttyACM*`) | Nível 1, **experimental** (driver novo). Desligamento corta ~60 s após `LB`: configurar `runtime_low`. |
| `nutdrv_qx` (antigos `blazer_ser`/`blazer_usb`, descontinuados) | **TS Shara** (vários), **Lacerda** New Orion 800VA (`blazer_usb`), e a enorme família genérica Megatec/Voltronic (muitos nobreaks "sem marca" e de marca própria vendidos no Brasil usam chip Voltronic USB ID **0665:5161**) | Serial/USB | Protocolos `megatec`, `voltronic`, `q1`, `mustek`, `zinto`…; subdrivers USB `cypress`, `phoenix`, `krauler`, `fabula`, `hunnox`, `armac`, `snr`, `ippon`… Use `nutdrv_qx` em vez de `blazer_*` em instalações novas. |
| `usbhid-ups` | **APC** (Back-UPS/Smart-UPS importados), **Eaton**, **CyberPower**, **Tripp Lite** e outros com USB HID padrão | USB HID | O mais fácil: costuma funcionar sem configurar nada. |
| `snmp-ups` | Nobreaks com **placa de rede**: APC (Network Management Card / PowerNet-MIB), Eaton, Riello, **NHS e SMS com placa SNMP** (geralmente compatível com RFC 1628 UPS-MIB, `mibs=ietf`) | Rede SNMP | Alternativa sem NUT: a mãe já fala SNMP — ver OIDs no arquivo 16-zabbix. |

Marcas brasileiras **sem driver dedicado** na lista conferida: Intelbras, Engetron, TS Shara (só genérico
`nutdrv_qx`), CP Eletrônica — vários desses usam Megatec/Voltronic e funcionam com `nutdrv_qx`; testar
`nut-scanner -U` (USB) para ver o VID:PID. Engetron de porte maior costuma ter placa SNMP (RFC 1628).

### 4.7 Ideia do nut-scanner (descoberta) — só a lógica

Fonte: `tools/nut-scanner/scan_nut.c`, `scan_snmp.c`, `scan_avahi.c` — https://github.com/networkupstools/nut/tree/61b83b6352541191b1693f6661546252b54ec9b7/tools/nut-scanner — **reescrever do zero; não copiar**.
Passos que valem para a mãe: (1) para cada IP da faixa, tentar TCP 3493 com prazo curto; se conectar, `LIST UPS` e
anotar os nomes; (2) SNMP: pedir `sysObjectID` e ver se começa com um prefixo de fabricante de nobreak (APC
`1.3.6.1.4.1.318`, Eaton `1.3.6.1.4.1.534`, UPS-MIB `1.3.6.1.2.1.33` por GET de `upsIdentManufacturer`
`1.3.6.1.2.1.33.1.1.1.0`); (3) mDNS `_nut._tcp`. Saída: "nobreak encontrado" com IP, tipo de acesso e nome.
Esforço: pequeno (a mãe já tem varredura de portas e SNMP).

## 5. Avisos

- **GPL-2.0-or-later**: não copiar código, tabelas de driver, arquivos `.dev`, `driver.list.in` nem o dicionário
  `nut-names.txt` para dentro do Patrimônio/PMon. Usar os **nomes** das variáveis/comandos (interface do protocolo)
  é interoperabilidade. As bibliotecas cliente do NUT (C, C++, Python, Perl) também são GPL — usar o nosso cliente
  original da seção 4.4. Rodar o NUT como programa separado no servidor do cliente não contamina o PMon (comunicação
  por rede).
- **Nunca** mandar `FSD`, `LOGIN`, `PRIMARY`/`MASTER`, `INSTCMD load.off`/`shutdown.*` ou `SET VAR` pelo PMon sem
  uma decisão explícita do Augusto: `FSD` é uma trava que desliga todos os PCs ligados àquele nobreak e só some
  reiniciando o upsd; `LOGIN` faz o upsmon primário esperar o PMon antes de desligar.
- Senhas padrão conhecidas (`monuser/secret` do Synology, exemplos `upsmon/pass` de tutoriais) não devem ser
  tentadas automaticamente pela mãe (seria varredura de senha na rede do cliente).
- O protocolo é **texto puro sem criptografia** por padrão: usuário/senha passam abertos. Usar só na LAN do cliente
  ou com `STARTTLS`/VPN; não expor 3493 à internet.
- `battery.runtime` e `battery.charge` de nobreak barato (Megatec) costumam ser **estimativas grosseiras** (alguns só
  calculam pela tensão): mostrar como "aproximado" e preferir a transição OB/LB para alerta.
- Drivers `nhs_ser` e `ragtech` hoje só funcionam bem em Linux; `ragtech` é experimental.
- O NUT muda o nome de recursos com o tempo (`MASTER`→`PRIMARY`, `NETVER`→`PROTVER`, CHRG/DISCHRG→
  `battery.charger.status`): o cliente deve aceitar os dois.
