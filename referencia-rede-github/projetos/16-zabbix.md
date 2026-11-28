# 16 — Zabbix

| Campo | Valor |
|---|---|
| Projeto | Zabbix — https://github.com/zabbix/zabbix (espelho oficial do repositório da Zabbix SIA) |
| Estrelas | 6.619 (API do GitHub em 28/11/2026) |
| Commit analisado | `e9366227ad68` (27/11/2026, branch `master`) |
| Linguagens | C (servidor, proxy, agente 1), Go (agente 2 e plugins), PHP (interface web), YAML (modelos/templates) |
| Licença | **AGPL-3.0-only** (texto integral em `licencas/16-zabbix-LICENSE.txt`) |
| O que a licença permite | Usar e estudar à vontade; quem copia ou deriva código e oferece o resultado pela rede (como o Patrimônio) tem de publicar todo o código-fonte do sistema sob AGPL. |
| Maturidade | Muito alta: produto comercial de 25+ anos, versões LTS, usado em grandes empresas e provedores. |

> **Regra para este projeto: reescrever do zero; não copiar.** Nenhuma linha de código nem arquivo de modelo
> (YAML de template) do Zabbix foi copiada aqui. Os nomes de OIDs da PowerNet-MIB abaixo são **fatos públicos da
> MIB do fabricante (APC/Schneider)**, não código do Zabbix; confira sempre na MIB oficial
> (`powernet4xx.mib`, download gratuito no site da APC/Schneider) antes de usar.

---

## 1. O que o projeto faz

O Zabbix é um sistema de monitoramento "de tudo": servidores, switches, nobreaks, bancos de dados, sites e
serviços em nuvem. Ele coleta números (itens) por agente instalado, SNMP, IPMI, HTTP, scripts e outros meios, guarda
o histórico, e avalia **gatilhos** (expressões como "CPU acima de 90% por 5 minutos") que abrem e fecham
**problemas**. Os problemas disparam **ações** (e-mail, Telegram, webhook, comando remoto) e podem depender uns dos
outros (o roteador caiu → não alarma os 30 PCs atrás dele). Tem descoberta automática de aparelhos na rede e de
partes dentro de um aparelho (portas, discos, fases do nobreak), janelas de manutenção, mapas, painéis, SLA de
serviços, proxies para redes remotas e centenas de modelos prontos por fabricante.

---

## 2. Lista completa de recursos

Caminhos relativos ao commit `e9366227ad68`. Base dos links:
`https://github.com/zabbix/zabbix/blob/e9366227ad68e570d551f98a0e009a653d94c9fa/`

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Servidor Zabbix | Recebe dados, avalia gatilhos, gera eventos e ações | `src/zabbix_server/` | sim (ideias) |
| Proxy | Coleta numa rede remota e manda ao servidor, com fila local | `src/zabbix_proxy/` | sim (já temos "mãe") |
| Agente 1 (C) | Coleta local em Linux/Windows/Unix | `src/zabbix_agent/` | não (temos PMon) |
| Agente 2 (Go) com plugins | Agente novo, plugins carregáveis (ver §4.7) | `src/go/` , `src/go/plugins/` | sim |
| Itens (métricas) | Valor coletado com chave, intervalo, tipo, unidade | `src/libs/zbxcacheconfig/`, `ui/` | sim |
| Pré-processamento | Multiplicador, delta/segundo, regex, JSONPath, JavaScript, "descartar inalterado com batimento" | `src/libs/zbxpreproc/` | sim |
| Gatilhos (triggers) | Expressões sobre histórico; severidade; recuperação separada (histerese) | `src/libs/zbxcalc/`, `src/libs/zbxeval/` | **sim** |
| Função `nodata()` | Problema quando um item fica sem dados por N segundos | `src/libs/zbxcalc/` (testes em `tests/libs/zbxcalc/evaluate_nodata_proxied.*`) | **sim** |
| Funções de tendência e linha de base | `trendavg`, `baselinedev`, `baselinewma`, `trendstl` (anomalia) | `src/libs/zbxtrends/baseline.c`, `src/libs/zbxcalc/anomalystl.c` | **sim** |
| Dependência entre gatilhos | Suprime problema filho quando o pai está ativo | servidor + `ui/` | sim |
| Eventos e problemas | Abertura, reconhecimento (ack), fechamento manual, supressão | `src/libs/zbxevent*/` | sim (já temos eventos) |
| Ações e operações | Regras "se evento X então notificar/rodar comando", escalonamento por etapas | `src/libs/zbxescalations/`, `src/zabbix_server/escalator/` | sim |
| Tipos de mídia | E-mail, SMS, webhooks prontos (Telegram, Slack, Teams, ntfy, etc.) | `templates/media/` | sim (já temos ntfy/push) |
| Descoberta de rede (network discovery) | Varre faixas de IP com ICMP, portas, SNMP, agente; gera eventos "descoberto/sumiu" | `src/zabbix_server/discoverer/` | **sim** |
| Ações de descoberta / autorregistro | Regras que adicionam host, ligam modelo, põem em grupo | `src/zabbix_server/` + `ui/` | **sim** |
| Descoberta de baixo nível (LLD) | Dentro do aparelho: descobre portas, discos, fases e cria itens por protótipo | `src/libs/zbxlld/` (ou similar), templates | sim |
| Manutenção | Janelas (única, diária, semanal, mensal) com ou sem coleta; suprime problemas | `src/zabbix_server/` (timer), `ui/` | **sim** |
| Cenários web | Passos HTTP com variáveis, código esperado, texto esperado, tempo de resposta | `src/zabbix_server/httppoller/` | **sim** |
| Certificado TLS (agente 2) | `web.certificate.get`: lê a cadeia e diz se é válida, autoassinada ou inválida | `src/go/plugins/web/certificate/certificate.go` | **sim** |
| SNMP (v1/v2c/v3), traps | Coleta por OID, `walk[]`, descoberta por OID, recebimento de traps | `src/libs/zbxpoller/` , `misc/snmptrap/` | sim |
| Modelos (templates) | YAML com itens, gatilhos, LLD, macros por fabricante (≈1.100 diretórios) | `templates/` | sim (como referência de OIDs) |
| Modelos de nobreak APC por SNMP | Smart-UPS, Smart-UPS RT, Galaxy etc. (PowerNet-MIB) | `templates/power/apc/` | **sim** |
| IPMI | Sensores de servidor (temperatura, ventoinha, fonte) | `src/zabbix_server/ipmi/` | não (raro no cliente) |
| JMX / Java gateway | Monitora aplicações Java | `src/zabbix_java/` | não |
| VMware / Hyper-V / nuvem | Coleta por API do vCenter, AWS, Azure | `src/zabbix_server/vmware/`, `templates/cloud/` | não |
| Bancos de dados (ODBC, plugins) | MySQL, PostgreSQL, Oracle, MSSQL, Redis, MongoDB | `src/go/plugins/`, `templates/db/` | não |
| Itens calculados e agregados | Fórmulas sobre outros itens/hosts | `src/libs/zbxcalc/` | sim |
| Mapas de rede | Desenho com ícones que mudam de cor conforme problema | `ui/` | não (temos topologia) |
| Painéis (dashboards) e widgets | Gráficos, top hosts, mapas, relatórios | `ui/` | não (temos painel) |
| Serviços e SLA | Árvore de serviços de negócio, cálculo de SLA, relatório | `src/zabbix_server/service/` , `ui/` | sim (ideia) |
| Relatórios agendados (PDF) | Painel em PDF enviado por e-mail | `src/zabbix_server/reporter/`, serviço web à parte | não (já temos PDF) |
| Inventário de host | Campos de inventário preenchidos automaticamente por itens | `ui/`, servidor | sim (já temos) |
| Macros de usuário e de contexto | `{$LIMITE:"C:"}` com valor por host/modelo | servidor + `ui/` | sim |
| Tags e correlação de eventos | Rótulos em eventos; regras de correlação global | `src/zabbix_server/` | sim (ideia) |
| Alta disponibilidade (HA) | Vários servidores, um ativo | `src/zabbix_server/ha/` | não |
| API JSON-RPC | Toda a interface é acessível por API | `ui/include/classes/api/` | não |
| Auditoria | Registro de quem mudou o quê | `ui/`, servidor | não (já temos) |
| Autenticação (LDAP, SAML, MFA) | Login corporativo, 2FA | `ui/` | não (já temos 2FA) |
| Armazenamento de histórico/tendências | Tabelas `history*`, `trends*` (médias horárias), limpeza (housekeeper) | `src/zabbix_server/housekeeper/` | sim (ideia) |
| Streaming/exportação | Exporta eventos/valores para arquivos ou HTTP | `src/zabbix_server/` (connector) | não |
| Comandos remotos e scripts globais | Executa comando no agente a partir de ação ou botão | servidor + agente | não (já temos tarefas assinadas) |
| Plugins de agente 2 (Modbus, MQTT, SMART, Docker…) | ver §4.7 | `src/go/plugins/` | sim |

---

## 3. Panorama do que vale para o Patrimônio

O Patrimônio já tem coleta (PMon), varredura (mãe), eventos e avisos. O Zabbix ensina **como decidir quando
avisar** sem encher o celular de alarmes falsos. Ordem sugerida:

1. Gatilho com histerese + `nodata` (pequeno/médio) — melhora todos os avisos existentes.
2. Manutenção programada (pequeno) — Augusto avisa "vou mexer no cliente X das 14h às 16h" e nada alarma.
3. Nobreak APC por SNMP na mãe (pequeno) — OIDs prontos abaixo.
4. Certificado/site do cliente (pequeno) — o Patrimônio não tem monitor HTTP/TLS.
5. Descoberta com regras/ações (médio) — automatiza "dispositivos encontrados".
6. Linha de base/anomalia (médio) — "o tráfego deste cliente está 3× acima do normal da terça às 10h".

---

## 4. Funções úteis em detalhe

### 4.1 Descoberta de rede por regras e ações

**O que faz.** Uma *regra de descoberta* define: faixa(s) de IP (ex.: `192.168.0.1-254`, CIDR, lista), intervalo
(ex.: a cada 1 h), e uma lista de *verificações* (ICMP ping, porta TCP, HTTP/HTTPS, SSH, SNMPv1/v2/v3 com um OID,
agente Zabbix com uma chave). Para cada IP e cada verificação o servidor gera um **evento de descoberta** com
estado: *Up/Down* e *Discovered/Lost* (descoberto agora / sumiu depois de estar lá). O "uptime/downtime" de cada
serviço descoberto também é medido. Um critério de unicidade (IP, ou o valor de um OID como `sysName`/número de
série, ou chave do agente) evita criar dois hosts para o mesmo aparelho que trocou de IP.

As **ações de descoberta** são regras "SE … ENTÃO …":
- Condições: tipo de serviço descoberto, porta, faixa de IP, valor recebido (ex.: `sysDescr` contém "RouterOS"),
  estado (Up/Discovered/Lost), tempo de uptime/downtime (ex.: "sumido há mais de 7 dias"), proxy/regra de origem.
- Operações: adicionar host, remover host, ligar/desligar modelo, colocar em grupo, ligar inventário automático,
  mandar mensagem, executar comando, ativar/desativar host.
- Avaliação das condições: E / OU / E-OU (AND entre tipos diferentes e OR entre do mesmo tipo) / expressão própria.

Existe também o **autorregistro**: o agente se apresenta ao servidor com nome e "metadados" (texto livre, ex.:
`Windows cliente=ABC`), e ações parecidas decidem o que fazer com ele.

**Entradas e saídas.** Entrada: faixa + verificações + regras. Saída: eventos de descoberta (IP, serviço, porta,
valor, estado, data) e hosts criados/alterados.

**Técnica.** O "discoverer" divide as faixas entre vários trabalhadores, faz ICMP em lote (`fping`), conexões TCP,
e GETs SNMP; o resultado é comparado com a tabela `dservices`/`dhosts` para saber se é novo, mudou ou sumiu.

**Dependências.** fping (GPL), net-snmp (BSD-like). Nada a copiar.

**Como importar para o Patrimônio (reescrever do zero; não copiar).**
- A mãe já varre (ping+ARP+DNS reverso, portas opcionais). Falta a parte de **regras**: crie uma tabela
  `descoberta_regras` (empresa, cliente, condições em JSON, operações em JSON, ordem, ativa).
- Condições úteis: fabricante pelo OUI, tipo detectado pelas assinaturas, porta aberta, texto do título HTTP/
  `sysDescr`, faixa de IP, "sumido há N dias", "visto pela 1ª vez".
- Operações úteis: aprovar automaticamente como item do patrimônio (com categoria), ignorar, marcar para conferir,
  avisar no celular, ligar monitoramento por ping/SNMP, atribuir a um rack/local.
- Avalie as regras no servidor Node quando chegar o lote de varredura (`monitor.js`), na ordem; pare na primeira
  que "ignorar". Guarde em `dispositivos_eventos` o que cada regra fez (auditoria).
- Use como chave de unicidade: MAC (para LAN) e, se SNMP, `sysName`+número de série — exatamente o problema
  "trocou de IP pelo DHCP".
- Armadilhas: regras que se contradizem (mostre a ordem na tela), DHCP muda IP (nunca use IP como chave), aparelhos
  que só aparecem às vezes (celulares) → condição "visto N vezes em 7 dias".
- Testes: lote falso com 3 aparelhos (impressora HP, celular, switch TP-Link) e 3 regras; conferir o efeito.

**Esforço:** médio.

### 4.2 Gatilhos com histerese, `nodata` e dependências

**O que faz.** Um gatilho tem uma **expressão de problema** e, opcionalmente, uma **expressão de recuperação**
separada. Exemplo de histerese (descrito em palavras): "abre problema quando a temperatura média de 5 min passa de
55 °C; só fecha quando a média de 10 min ficar abaixo de 50 °C". Sem isso, um valor oscilando em 54–56 abre e fecha o
problema dezenas de vezes. Modos de "OK event generation": *expressão* (fecha quando a do problema deixa de ser
verdadeira), *expressão de recuperação* (precisa de outra condição) e *nenhum* (só fecha manualmente). Há também
"gerar evento a cada valor problemático" ou "apenas uma vez" e "fechamento manual permitido".

Funções mais usadas em expressões: `last()`, `min(item,5m)`, `max()`, `avg()`, `count(item,10m,"gt",80)`,
`change()`, `nodata(item,5m)`, `fuzzytime()` (relógio do aparelho fora), `diff()` (valor mudou), funções de
tendência (ver 4.4).

**`nodata(item, período[, "strict"])`**: retorna 1 se o item não recebeu nenhum valor no período. Detalhes que
importam e que o Zabbix trata:
- Não dispara nos primeiros instantes após o servidor reiniciar (espera o período inteiro desde a partida).
- Se o dado vem por um *proxy* e o proxy está sem comunicação, `nodata` **não** dispara para os itens dele (a menos
  que `strict`), porque a falta é do proxy, não do aparelho — evita centenas de falsos alarmes. O teste
  `tests/libs/zbxcalc/evaluate_nodata_proxied.yaml` cobre isso.
- Período mínimo de 30 s.

**Dependências entre gatilhos.** Um gatilho pode depender de outro; enquanto o "pai" está em problema, os filhos
não geram evento/aviso. Os modelos do Zabbix usam isso: "Host foi reiniciado" depende de "Sem coleta SNMP".

**Entradas e saídas.** Entrada: série de valores de um item; parâmetros. Saída: estado OK/PROBLEMA, evento com
horário, severidade (Não classificado, Informação, Aviso, Média, Alta, Desastre).

**Como importar (reescrever do zero; não copiar).**
- No Patrimônio, os avisos do PMon hoje são limiares simples. Modele cada regra como
  `{metrica, janela_problema, funcao_problema, limite_problema, janela_ok, funcao_ok, limite_ok, severidade}`.
  Ex.: disco: problema `min(15m) > 90%`, ok `max(30m) < 85%`.
- Avalie no Node, a cada lote recebido (o agente manda a cada 10 s), usando os pontos já guardados por minuto; mantenha
  em memória o estado atual de cada regra/item para não reprocessar o histórico inteiro.
- `nodata`: um laço a cada 30 s que procura itens cujo `ultimo_valor_em` < agora − período; **pule** os agentes
  atrás de uma mãe que está ela mesma sem comunicação (equivalente ao caso do proxy), e só comece a avaliar depois de
  `período` desde que o Patrimônio subiu (reinício do container não pode gerar alarme de todos).
- Dependências: o Patrimônio já tem topologia (ligação aparelho→switch→roteador). Use-a: se o roteador/gateway do
  cliente estiver sem resposta, suprima "PC sem dados". Veja também LibreNMS §4.1 (19-librenms.md).
- Testes: série sintética oscilando 54/56/54/56 → só um evento; agente que para de mandar → 1 evento após 5 min;
  mãe offline → nenhum evento dos agentes dela.

**Esforço:** médio.

### 4.3 Manutenção programada

**O que faz.** Uma *manutenção* tem: hosts ou grupos, período ativo (de/até), e um ou mais horários: uma vez,
diário, semanal (dias da semana), mensal (dia do mês ou "2ª terça"), com hora de início e duração. Dois tipos:
*com coleta* (continua coletando, mas problemas ficam "suprimidos": não notificam e aparecem marcados) e *sem
coleta* (nem guarda dados). Pode-se filtrar por tags de problema (só suprimir os de "rede", por ex.). Ao fim da
janela, problemas que ainda estão ativos passam a notificar normalmente. As ações têm condição "problema não está
em manutenção" por padrão.

**Entradas e saídas.** Entrada: lista de hosts, agenda. Saída: flag "em manutenção" por host e por problema; eventos
de supressão/remoção da supressão.

**Como importar (reescrever do zero; não copiar).**
- Tabela `manutencoes` (empresa, cliente ou lista de itens/agentes, tipo: com/sem coleta, agenda em JSON, motivo,
  criado_por). Botão no chamado/RAT: "Pôr em manutenção enquanto atendo" (início = agora, duração 2 h).
- No momento de enviar aviso (ntfy/push), consulte `emManutencao(item, agora)`; guarde o evento como "suprimido"
  e, quando a janela acabar, reavalie: se ainda há problema, mande o aviso.
- Fuso: calcule sempre em America/Sao_Paulo (regra do projeto).
- Armadilhas: janela mensal "dia 31" em meses curtos; agenda que atravessa a meia-noite; manutenção esquecida →
  limite máximo (ex.: 7 dias) e aviso quando termina.
- Testes: aviso durante a janela não sai; sai ao fim se o problema continua; não sai se resolveu antes.

**Esforço:** pequeno.

### 4.4 Linha de base e anomalia (baselinedev, baselinewma, trendstl)

**O que faz.** Usa as **tendências** (médias por hora, guardadas por muito tempo) para comparar o agora com o que é
normal para *aquele mesmo horário/dia* em períodos passados.

- `baselinewma(item, período:deslocamento, tipo_estação, quantas_estações)`: média ponderada (mais peso para as
  estações mais recentes) do mesmo trecho de tempo em N estações anteriores. Ex.: "média das 10h–11h das últimas 4
  terças". Tipo de estação: h, d, w, M, y.
- `baselinedev(item, período:deslocamento, tipo_estação, quantas_estações)`: quantos desvios-padrão o valor do
  período atual está acima/abaixo da média das mesmas janelas das estações anteriores. Gatilho típico: `> 3`.
- `trendstl(item, período_avaliação:deslocamento, período_detecção, estação[, desvios, algoritmo, janela])`:
  decompõe a série em **tendência + sazonalidade + resto** (STL — Seasonal-Trend decomposition using Loess) e
  devolve a **fração de pontos anômalos** (resto acima de N desvios — por padrão desvio absoluto mediano, MAD) no
  período de detecção. Gatilho típico: `> 0.3` (30% dos pontos da última hora anômalos).
- `trendavg/trendmax/trendmin/trendcount/trendsum`: estatísticas sobre as tendências horárias.

Como calcula (descrição de `src/libs/zbxtrends/baseline.c`): para cada estação anterior k = 1..N, desloca a janela
"período" para trás k estações, busca a média horária das tendências daquele trecho, monta a lista de valores; a
WMA usa pesos N, N−1, …, 1; o desvio usa média e desvio-padrão dessa lista e compara com o valor atual. Semanas usam
o calendário ISO (semana começa na segunda), tratado à parte (`baseline_get_isoyear_data`).

STL (descrição de `src/libs/zbxcalc/anomalystl.c`): algoritmo clássico de Cleveland et al. (1990) com loess
interno/externo, depois mede o resto contra o desvio (MAD ou desvio-padrão) e conta os pontos fora.

**Entradas e saídas.** Entrada: médias horárias de pelo menos N estações. Saída: número (média, nº de desvios ou
fração anômala).

**Como importar (reescrever do zero; não copiar).**
- O Patrimônio já guarda tráfego por minuto. Crie uma tabela de **resumo horário** (`metricas_hora`: item, hora,
  min, max, média, contagem) com retenção longa (ex.: 400 dias) e apague o por-minuto depois de 30 dias.
- `baselinewma`/`baselinedev` são poucas linhas: para "agora, hora H, dia da semana D", pegue as médias de H nos
  últimos 4 dias D; calcule média e desvio; z = (atual − média)/desvio; avisar se |z| > 3 **e** o valor absoluto
  for relevante (evita alarme quando o normal é 0,1 Mb/s e agora é 0,5).
- STL: existe em Go (`github.com/chewxy/stl`, MIT — conferir a licença antes) ou implemente a versão simples
  (média móvel sazonal + MAD do resto). Para MSP pequeno, baselinedev resolve 90% dos casos.
- Usos: tráfego de internet do cliente fora do normal (vírus, backup esquecido), impressora imprimindo 10× mais,
  ping do link com latência anormal, consumo de toner.
- Armadilhas: feriados (ignorar ou marcar), estação com falta de dados (exigir ≥ 3 estações válidas), mudança de
  patamar (cliente contratou link maior) → janela curta de readaptação.
- Testes: série semanal sintética com pico injetado → z > 3 só no pico.

**Esforço:** médio.

### 4.5 Certificado TLS (`web.certificate.get`) e cenários web

**Certificado (agente 2, `src/go/plugins/web/certificate/certificate.go`).** Chave
`web.certificate.get[host,<porta>,<endereço>]`. Como funciona (em palavras):
1. Monta o endereço (aceita URL, IPv4, IPv6 entre colchetes; porta padrão 443; "endereço" opcional para conectar
   num IP mas pedir o nome via SNI).
2. Abre conexão TLS **sem validar** (aceita qualquer certificado, de propósito, só para ler), com todas as suítes de
   cifra habilitadas, e pega a cadeia enviada pelo servidor.
3. Valida a folha separadamente com `x509.Verify` usando as raízes do sistema, os intermediários recebidos e o nome
   pedido. Resultado: `valid`, `valid-but-self-signed` (falha de autoridade desconhecida e emissor = assunto) ou
   `invalid` com a mensagem de erro.
4. Devolve JSON com: `x509` (versão, número de série, algoritmo de assinatura, emissor, `not_before`/`not_after`
   com texto e timestamp, assunto, algoritmo da chave pública, nomes alternativos), `result` (valor + mensagem),
   `sha1_fingerprint`, `sha256_fingerprint`.

O modelo "Website certificate by Zabbix agent 2" cria gatilhos: certificado inválido; vence em menos de N dias
(macro, padrão 7); impressão digital mudou (alguém trocou o certificado).

**Cenários web (servidor, `src/zabbix_server/httppoller/`).** Um cenário tem passos sequenciais; cada passo:
URL, método, cabeçalhos, corpo, variáveis extraídas por regex de um passo para usar no seguinte (ex.: token de
login), códigos HTTP esperados, texto exigido na resposta, tempo limite, seguir redirecionamentos, autenticação
(básica, NTLM, certificado de cliente), proxy. Itens gerados: tempo de resposta e velocidade por passo, código de
resposta, último passo que falhou, mensagem de erro. Há também o item simples "HTTP agent" (uma requisição, com
pré-processamento JSONPath).

**Como importar (reescrever do zero; não copiar).**
- O Patrimônio não tem monitor de site/TLS. Em Go, na mãe (para sites internos do cliente) e no servidor (para sites
  públicos), escreva do zero com `crypto/tls`: `tls.Dial` com `InsecureSkipVerify: true` + `ServerName`, depois
  `cert.Verify(x509.VerifyOptions{DNSName, Intermediates})` — isso é API padrão do Go (BSD), não código do Zabbix.
- Em Node: `tls.connect({servername, rejectUnauthorized:false})`, `socket.getPeerCertificate(true)`,
  `socket.authorized`/`authorizationError`.
- Tabela `sites_monitorados` (cliente, URL, texto esperado, código esperado, intervalo, dias_aviso_certificado).
  Guardar: tempo de resposta, código, validade, impressão digital SHA-256.
- Avisos: vence em 15/7/1 dias, inválido, autoassinado onde antes não era, impressão digital mudou, texto sumiu,
  tempo > N s por 3 checagens (histerese de 4.2).
- Cenário com login: para MSP basta 1 passo + texto esperado; passos múltiplos depois.
- Armadilhas: SNI obrigatório; IPv6; sites atrás da Cloudflare (o certificado é da borda, não da origem); não
  guardar senhas de cenário sem cifrar; limitar a frequência para não parecer ataque.
- Testes: servidor local com certificado autoassinado e outro vencido (gerados no teste).

**Esforço:** pequeno (certificado + HTTP simples); médio (cenários com passos).

### 4.6 Nobreak APC por SNMP (OIDs públicos da PowerNet-MIB)

Fonte dos fatos: MIB oficial **PowerNet-MIB** da APC/Schneider (ramo `1.3.6.1.4.1.318`, `apc`). Os modelos do
Zabbix em `templates/power/apc/` (ex.: `apc_ups_smart_2200_rm_snmp/README.md`) usam estes objetos; foram
conferidos lá e são listados como dados da MIB, **não** como cópia do modelo. Todos são escalares (`.0`) do ramo
`upsMIB = 1.3.6.1.4.1.318.1.1.1`.

| Objeto (PowerNet-MIB) | OID | Significado / unidade |
|---|---|---|
| upsBasicIdentModel | 1.3.6.1.4.1.318.1.1.1.1.1.1.0 | Modelo (texto, ex. "Smart-UPS 2200 RM") |
| upsAdvIdentSerialNumber | 1.3.6.1.4.1.318.1.1.1.1.2.3.0 | Número de série da placa |
| upsBasicBatteryStatus | 1.3.6.1.4.1.318.1.1.1.2.1.1.0 | 1 desconhecido, 2 normal, 3 bateria baixa, 4 bateria em falha |
| upsBasicBatteryLastReplaceDate | 1.3.6.1.4.1.318.1.1.1.2.1.3.0 | Data da última troca (mm/dd/aa) — conferir se o técnico atualiza |
| upsAdvBatteryCapacity | 1.3.6.1.4.1.318.1.1.1.2.2.1.0 | Carga da bateria em % (inteiro) |
| upsAdvBatteryTemperature | 1.3.6.1.4.1.318.1.1.1.2.2.2.0 | Temperatura interna em °C (inteiro) |
| upsAdvBatteryRunTimeRemaining | 1.3.6.1.4.1.318.1.1.1.2.2.3.0 | Autonomia restante, TimeTicks (centésimos de segundo) |
| upsAdvBatteryReplaceIndicator | 1.3.6.1.4.1.318.1.1.1.2.2.4.0 | 1 não precisa, 2 **precisa trocar a bateria** |
| upsAdvBatteryNumOfBattPacks | 1.3.6.1.4.1.318.1.1.1.2.2.5.0 | Nº de módulos externos de bateria |
| upsAdvBatteryNumOfBadBattPacks | 1.3.6.1.4.1.318.1.1.1.2.2.6.0 | Nº de módulos com defeito |
| upsHighPrecBatteryCapacity | 1.3.6.1.4.1.318.1.1.1.2.3.1.0 | Carga em décimos de % (×0,1) |
| upsHighPrecBatteryTemperature | 1.3.6.1.4.1.318.1.1.1.2.3.2.0 | Temperatura em décimos de °C (×0,1) |
| upsHighPrecBatteryActualVoltage | 1.3.6.1.4.1.318.1.1.1.2.3.4.0 | Tensão do barramento de bateria (×0,1 V) |
| upsAdvInputLineVoltage | 1.3.6.1.4.1.318.1.1.1.3.2.1.0 | Tensão da rede elétrica em VAC (inteiro) |
| upsAdvInputLineFailCause | 1.3.6.1.4.1.318.1.1.1.3.2.5.0 | Motivo da última ida para bateria: 1 nenhuma, 2 sobretensão, 3 subtensão (brownout), 4 queda (blackout), 5/6 afundamento breve/profundo, 7/8 surto pequeno/grande, 9 autoteste, 10 variação rápida |
| upsHighPrecInputLineVoltage | 1.3.6.1.4.1.318.1.1.1.3.3.1.0 | Tensão de entrada (×0,1 V) |
| upsHighPrecInputFrequency | 1.3.6.1.4.1.318.1.1.1.3.3.4.0 | Frequência de entrada (×0,1 Hz) |
| upsBasicOutputStatus | 1.3.6.1.4.1.318.1.1.1.4.1.1.0 | 1 desconhecido, 2 **na rede (online)**, 3 **na bateria**, 4 Smart Boost, 5 dormindo temporizado, 6 bypass por software, 7 desligado, 8 reiniciando, 9 bypass por chave, 10 bypass por falha de hardware, 11 dormindo até a energia voltar, 12 Smart Trim, 13 economia (eco), 14 hot standby, 15 em autoteste, 16 bypass estático de emergência… |
| upsAdvOutputLoad | 1.3.6.1.4.1.318.1.1.1.4.2.3.0 | Carga de saída em % da capacidade (inteiro) |
| upsHighPrecOutputVoltage | 1.3.6.1.4.1.318.1.1.1.4.3.1.0 | Tensão de saída (×0,1 V) |
| upsHighPrecOutputLoad | 1.3.6.1.4.1.318.1.1.1.4.3.3.0 | Carga de saída (×0,1 %) |
| upsHighPrecOutputCurrent | 1.3.6.1.4.1.318.1.1.1.4.3.4.0 | Corrente de saída (×0,1 A) |
| Tabela de cartuchos (upsHighPrecBatteryPackTable) | 1.3.6.1.4.1.318.1.1.1.2.3.10.2.1.{coluna} | col. 4 nº de série, 5 temperatura, 7 saúde, 8 data estimada de troca, 10 estado (modelos SRT/Symmetra) |
| Sensores externos (uioSensorStatusTable) | 1.3.6.1.4.1.318.1.1.25.1.2.1.{coluna} | col. 3 nome, 6 temperatura °C, 7 umidade %, 9 estado do alarme (cartão AP9631 + sonda) |
| Fases de entrada/saída (upsPhase*) | 1.3.6.1.4.1.318.1.1.1.9.… | Tensão/corrente por fase em nobreaks trifásicos (descobrir por walk) |

Conferência: os OIDs `HighPrec`, `upsBasic*`, `upsAdvBatteryRunTimeRemaining/ReplaceIndicator/NumOfBattPacks/NumOfBadBattPacks`,
`upsAdvInputLineFailCause`, a tabela de cartuchos e os sensores externos aparecem no modelo do Zabbix deste commit.
Os inteiros `upsAdvBatteryCapacity` (.2.2.1), `upsAdvBatteryTemperature` (.2.2.2), `upsAdvInputLineVoltage` (.3.2.1)
e `upsAdvOutputLoad` (.4.2.3) e o ramo de fases (.9) vêm da PowerNet-MIB, não do modelo: confira na MIB.

Observação: as versões "HighPrec" não existem em placas antigas; leia primeiro HighPrec e, se vier
`noSuchObject`, caia para a versão "Adv" inteira. A padrão de nobreak genérica (outras marcas, inclusive muitas
nacionais com placa SNMP) é a **UPS-MIB, RFC 1628** (`1.3.6.1.2.1.33`): `upsOutputSource` 1.3.6.1.2.1.33.1.4.1.0
(3 normal, 5 bateria, 4 bypass), `upsEstimatedChargeRemaining` 1.3.6.1.2.1.33.1.2.4.0 (%),
`upsEstimatedMinutesRemaining` 1.3.6.1.2.1.33.1.2.3.0, `upsBatteryStatus` 1.3.6.1.2.1.33.1.2.1.0 (2 normal, 3 baixa,
4 esgotada), `upsInputVoltage` tabela 1.3.6.1.2.1.33.1.3.3.1.3, `upsOutputPercentLoad` 1.3.6.1.2.1.33.1.4.4.1.5.

Gatilhos que os modelos aplicam (lógica, em palavras): bateria em falha (estado 4) e baixa (3); capacidade < 50%;
precisa trocar (indicador = 2); temperatura mínima de 15 min > 55 °C; tensão de entrada fora de 197–243 V (para
230 V; no Brasil 127 V use ~105–140 V) por 15 min, ignorando 0 (falta de leitura); frequência fora de 59,7–60,3 Hz
(Brasil 60 Hz; os modelos vêm em 50 Hz); carga > 80% por 15 min; cada estado anormal de `upsBasicOutputStatus`;
"sem coleta SNMP" por 5 min, do qual dependem os outros; "reiniciou" quando o uptime diminui (tratando o estouro do
contador de 32 bits ≈ 497 dias).

**Como importar (reescrever do zero; não copiar).**
- A mãe já faz SNMP de impressoras e switches. Acrescente o tipo "nobreak": identifique por `sysObjectID`
  começando com `1.3.6.1.4.1.318.1.1.1` (APC) ou pela existência de `1.3.6.1.2.1.33.1.1.1.0` (UPS-MIB).
- Colete a cada 60 s (estado a cada 15 s se quiser pegar a ida para bateria rápido; ou receba trap).
- No Patrimônio: card do nobreak no item (estado, carga, autonomia em minutos, bateria %, data da troca),
  aviso imediato "Nobreak do cliente X na bateria", "precisa trocar bateria" vira sugestão de orçamento/RAT.
- Para nobreaks USB/serial sem placa de rede (maioria dos nacionais), ver NUT (20-nut.md).
- Testes: snmpsim (Apache-2.0? conferir) ou servidor SNMP falso em Go com respostas fixas.

**Esforço:** pequeno.

### 4.7 Plugins do agente 2

Pastas em `src/go/plugins/`: `debug`, `docker`, `external` (carrega plugins externos via processo separado e
protocolo próprio), `kernel`, `log`, `memcached`, `modbus`, `mqtt`, `mysql`, `net` (net.tcp/udp/dns, interfaces),
`oracle`, `proc`, `redis`, `smart`, `system` (cpu, swap, uname, hw…), `systemd`, `systemrun` (executar comando),
`vfs` (sistema de arquivos e dev), `vm` (memória), `web` (page e certificate), `windows` (serviços, eventlog, perf
counters, registro, WMI), `zabbix` (itens internos). Plugins carregáveis à parte (repositórios separados):
PostgreSQL, MongoDB, MSSQL, Ember+ etc.

Destaques para nós:
- **smart**: chama `smartctl --scan` e `smartctl -a -j` (JSON) e transforma em itens; descoberta de discos.
  O PMon já tem SMART; a ideia útil é usar o **JSON** do smartctl ≥ 7 em vez de raspar texto.
- **modbus**: lê registradores Modbus RTU/TCP (`modbus.get[endpoint,slaveid,function,address,count,type,endianness,offset]`)
  — útil para nobreaks/inversores solares/medidores de energia de clientes (ligação com o módulo Elétrica).
- **mqtt**: assina tópicos MQTT e transforma mensagens em itens (sensores IoT de temperatura de rack).
- **windows**: `wmi.get`/`wmi.getall`, `perf_counter_en`, `service.discovery`, `eventlog[]` com filtro de
  origem/ID — o PMon pode imitar a ideia do eventlog com filtro por ID (ex.: 41 Kernel-Power = desligou sem
  energia; 7 disco; 1001 BugCheck).
- **web.page.get/regexp/perf**: baixa página, aplica regex, mede tempo.
- **net.dns**: consulta DNS de um servidor específico (útil para checar o DNS do cliente).
- **external**: arquitetura de plugin em processo separado com comunicação por soquete — ideia para o PMon aceitar
  "extensões" assinadas.

**Como importar (reescrever do zero; não copiar).** Não reaproveite o código (AGPL). No PMon (Go):
- `smartctl -j` + `encoding/json` (padrão do Go).
- Modbus: biblioteca `github.com/goburrow/modbus` (BSD-3, conferir) ou `github.com/simonvetter/modbus` (MIT).
- MQTT: `github.com/eclipse/paho.mqtt.golang` (EPL-2.0/EDL-1.0 — conferir compatibilidade).
- Eventlog do Windows: `golang.org/x/sys/windows` + `EvtQuery` (wevtapi) ou `wevtutil qe` com XPath.

**Esforço:** pequeno a médio por plugin.

---

## 5. Avisos

- **AGPL-3.0**: copiar qualquer trecho de código, ou um template YAML inteiro, para o Patrimônio obrigaria a
  publicar o código do Patrimônio inteiro. Use só as ideias, as descrições acima e documentação pública.
- Os templates em `templates/` são obras do Zabbix (AGPL); **não** importe os YAML. Os OIDs são da MIB do
  fabricante e podem ser usados a partir da MIB oficial.
- PowerNet-MIB: baixar do site da Schneider/APC; a MIB tem termos do fabricante para redistribuição — não a inclua
  no repositório, só os números de OID que usar.
- Webhooks prontos de mídia (`templates/media/`) chamam APIs de terceiros (Telegram, WhatsApp de terceiros, etc.)
  com termos de uso próprios.
- Integrar com um Zabbix existente de um cliente pela API JSON-RPC é permitido (é uso, não cópia).
