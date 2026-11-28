# 03 · Pi-hole (pi-hole/pi-hole + pi-hole/FTL)

| Campo | Valor |
|---|---|
| Link | https://github.com/pi-hole/pi-hole (scripts, instalador, gravity) e https://github.com/pi-hole/FTL (servidor DNS + API v6) |
| Estrelas | ~62.300 (`pi-hole/pi-hole`, levantamento de 28/11/2026) |
| Commit analisado | `pi-hole`: `f7c0220e63e7` (11/11/2026); `FTL`: `2a0fcb7421d8` (11/11/2026, só `src/api` e `src/config`) |
| Linguagem | Shell (bash/POSIX) no `pi-hole`; C no `FTL` (fork do dnsmasq + servidor web CivetWeb + SQLite) |
| Licença | `EUPL-1.2` (Copyright (C) 2017 Pi-hole, LLC). Commits anteriores à versão 3.0 mantêm a licença antiga. O GitHub mostra "NOASSERTION" porque o arquivo junta texto e EUPL. |
| O que a licença permite | Usar e modificar, mas **qualquer obra derivada distribuída (ou oferecida pela rede) tem de ser EUPL ou licença compatível listada, com código-fonte**: copyleft. **Para nós: reescrever do zero; não copiar** código, esquemas SQL nem os arquivos `*.yaml` da documentação da API. |
| Maturidade | Muito madura (desde 2014). A v6 (2025) trocou PHP/lighttpd pela API REST embutida no FTL. |

> **Nenhum código foi copiado neste arquivo.** Tudo abaixo é descrição em português da lógica e do protocolo, com links
> para quem quiser ler o original. Conversar com um Pi-hole instalado no cliente pela API HTTP **não** cria obra
> derivada (é só uso da interface de rede), então integrar é permitido; o que não pode é colar o código deles no nosso.

## O que o projeto faz

Pi-hole é um servidor DNS para a rede inteira que bloqueia propaganda, rastreadores e domínios maliciosos: o roteador
(ou o DHCP do próprio Pi-hole) entrega o IP do Pi-hole como DNS para todos os aparelhos; quando um aparelho pergunta por
um domínio que está numa lista de bloqueio, o Pi-hole responde "não existe" (ou `0.0.0.0`). Ele guarda o histórico de
consultas (quem perguntou o quê, quando, se foi bloqueado), mostra painéis, permite listas de permissão/bloqueio
(exatas, curinga e regex) por grupo de aparelhos, pode ser servidor DHCP, e mantém uma tabela de **aparelhos da rede**
(MAC, IPs, nome, fabricante, primeira e última vez visto). Desde a v6 tudo é controlado por uma **API REST** em `/api`.
Para o Patrimônio, o interesse é: (1) **ler** um Pi-hole que o cliente já tem (estatísticas no relatório, aparelhos
novos, pausar bloqueio a partir da RAT); (2) entender a técnica de "gravity" se um dia quisermos DNS filtrado próprio.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Servidor DNS com bloqueio (FTL/dnsmasq) | Responde e bloqueia por listas; cache | repositório `pi-hole/FTL` (`src/dnsmasq*`) | talvez (ideia) |
| Gravity (montar a base de bloqueio) | Baixa listas (adlists), valida, grava num SQLite novo e troca | `gravity.sh` | **sim** (descrição) |
| Listas de permissão/bloqueio exatas, curinga e regex | `domainlist` com tipo 0-3 | `advanced/Scripts/list.sh`, `advanced/Templates/gravity.db.sql` | talvez |
| Grupos e clientes | Regras diferentes por grupo de aparelhos (IP, MAC, sub-rede, interface) | `gravity.db.sql` (`group`, `client`, `*_by_group`) | talvez |
| Consulta "por que este domínio está bloqueado?" | Busca o domínio em todas as listas | `advanced/Scripts/query.sh` → `GET /api/search/{domain}` | **sim** |
| Ligar/desligar bloqueio (com temporizador) | `pihole enable/disable [tempo]` | `pihole` → `POST /api/dns/blocking` | **sim** |
| Estatísticas (resumo, top domínios, top clientes, tipos, upstreams, último bloqueado) | Painel | FTL `src/api/stats.c`, `stats_database.c` | **sim** |
| Histórico (gráfico de consultas por 10 min) | | FTL `src/api/history.c` | **sim** |
| Log de consultas com filtros | Quem consultou o quê | FTL `src/api/queries.c` | talvez (LGPD) |
| Tabela de aparelhos da rede (first/last seen) | MAC, IPs, nome, fabricante, nº de consultas | FTL `src/api/network.c`; `pihole networkflush` | **sim** |
| Gateway, rotas, interfaces do Pi-hole | | FTL `src/api/network.c` | talvez |
| Servidor DHCP e concessões | Lista/apaga leases | FTL `src/api/dhcp.c` | **sim** (inventário) |
| Informações do sistema/versão/sensores/mensagens | Saúde do Pi-hole, avisos internos | FTL `src/api/info.c` | **sim** |
| Configuração completa via API | `GET/PATCH /api/config` | FTL `src/api/config.c` | não (perigoso) |
| Teleporter (backup/restauração ZIP) | | FTL `src/api/teleporter.c` | talvez (backup do cliente) |
| Autenticação por sessão, 2FA (TOTP), senha de aplicativo, CSRF | | FTL `src/api/auth.c`, `2fa.c`; `advanced/Scripts/api.sh` | **sim** |
| CLI `pihole` (status, tail, debug, flush, repair, setpassword, checkout, updatePihole, updatechecker, uninstall, reloaddns, reloadlists, logging, version, api) | | `pihole`, `advanced/Scripts/*.sh` | não |
| Instalador automático | `curl \| bash` | `automated install/basic-install.sh` | não |
| Debug com envio para tricorder.pi-hole.net | Sobe log para suporte | `advanced/Scripts/piholeDebug.sh` | não |
| Documentação OpenAPI embutida (`/api/docs`) | | FTL `src/api/docs/content/specs/*.yaml` | **sim** (para consultar) |

## Funções úteis em detalhe

### 1. API v6: login com `sid`, uso e logout

**Como funciona (descrição; reescrever do zero; não copiar).**
1. **Descobrir se precisa de senha:** `GET http(s)://<pihole>/api/auth`. Resposta `200` = não precisa (rede sem senha);
   `401` = precisa. O corpo traz `session.totp` (true se 2FA ligado). O script oficial local descobre a URL da API
   perguntando ao próprio DNS `dig chaos txt local.api.ftl @127.0.0.1` — só funciona na própria máquina; de fora, use a URL
   cadastrada.
2. **Login:** `POST /api/auth` com JSON `{"password": "...", "totp": 123456}` (`totp` só se 2FA). Resposta:
   `{"session": {"valid": true, "totp": false, "sid": "<texto>", "csrf": "<texto>", "validity": 1800, "message": "..."},
   "took": 0.003}`. A sessão dura `webserver.session.timeout` (padrão **1.800 s**) e é renovada a cada chamada.
3. **Chamadas:** mandar o `sid` por um destes meios — cabeçalho `X-FTL-SID: <sid>` (preferido) ou `sid: <sid>`, parâmetro
   `?sid=` (evitar: vai para logs), ou cookie `sid` — **só o cookie exige também o cabeçalho `X-CSRF-TOKEN`** (conferido
   em `src/api/auth.c`).
4. **Logout:** `DELETE /api/auth` com o `sid` → `204`. **Obrigatório**: o Pi-hole tem um número fixo de "assentos" de
   sessão (`webserver.api.max_sessions`, padrão **16**); quando enche, novos logins recebem `429 api_seats_exceeded`
   (e há `429 rate_limiting` para tentativas de senha). Um integrador que loga a cada 5 minutos e não desloga **tranca o
   painel do próprio cliente**.
5. **Senha de aplicativo:** `GET /api/auth/app` gera uma senha + hash; o hash precisa ser gravado em
   `webserver.api.app_pwhash` (pelo painel: Settings → All Settings, ou `PATCH /api/config/webserver/api/app_pwhash`).
   Ela substitui a senha normal, **não pede 2FA**, e criar uma nova derruba todas as sessões. É o que devemos pedir ao
   cliente (nunca a senha do painel).
6. `GET /api/auth/sessions` lista sessões ativas (útil para diagnosticar "assentos" esgotados);
   `DELETE /api/auth/session/{id}` derruba uma.

Referências: script cliente oficial https://github.com/pi-hole/pi-hole/blob/f7c0220e63e753c664a1ec08d42d6b647b86005d/advanced/Scripts/api.sh#L20-L272 ; especificação
https://github.com/pi-hole/FTL/blob/2a0fcb7421d84d065f4501eb226d2775d3767011/src/api/docs/content/specs/auth.yaml ; meios de envio do `sid` https://github.com/pi-hole/FTL/blob/2a0fcb7421d84d065f4501eb226d2775d3767011/src/api/docs/content/specs/main.yaml#L295-L321 ;
CSRF e limites https://github.com/pi-hole/FTL/blob/2a0fcb7421d84d065f4501eb226d2775d3767011/src/api/auth.c#L300-L400 .

**Entradas e saídas.** Entrada: URL + senha de aplicativo. Saída: `sid` para as chamadas seguintes.

**Como implementar no Patrimônio (Go, na mãe do PMon, que está dentro da rede do cliente).**
- Cadastro "Pi-hole" no item do servidor do cliente: URL, senha de aplicativo (cifrada como os outros segredos do
  cliente; nunca no Git, nunca em log). Ignorar certificado só se o técnico marcar (Pi-hole usa certificado autoassinado
  por padrão em HTTPS).
- Fluxo por coleta: `POST /api/auth` → chamadas → `DELETE /api/auth` em `defer`, com timeout de 10 s em cada passo.
  Se receber `429 api_seats_exceeded`, avisar "o Pi-hole do cliente está sem sessões livres" e não insistir.
- **Teste:** servidor falso em Go (`httptest`) que conta sessões abertas e falha o teste se alguma ficar aberta;
  respostas 200 (sem senha), 401, 401 com `totp:true`, 429.

**Esforço:** pequeno.

### 2. Endpoints úteis para um MSP (somente leitura, salvo indicado)

| Endpoint | O que devolve | Uso no Patrimônio |
|---|---|---|
| `GET /api/stats/summary` | `queries {total, blocked, percent_blocked, unique_domains, forwarded, cached, frequency, types{...}, status{...}, replies{...}}`, `clients {active (últimas 24 h), total}`, `gravity {domains_being_blocked, last_update}` | Relatório mensal: "o filtro bloqueou 18 % das consultas"; alerta "lista de bloqueio não atualiza há 14 dias" (`last_update`) |
| `GET /api/stats/top_domains?count=10&blocked=true` | domínios mais consultados/bloqueados | Relatório (cuidado LGPD, ver avisos) |
| `GET /api/stats/top_clients?count=10` | aparelhos que mais consultam | Achar máquina infectada (muitas consultas bloqueadas) |
| `GET /api/stats/upstreams` | servidores DNS de saída e % | Conferir se o upstream é o esperado |
| `GET /api/stats/query_types`, `/api/stats/recent_blocked` | tipos A/AAAA/HTTPS…, último bloqueado | Painel |
| `GET /api/history` | série de consultas por intervalo (10 min) | Gráfico no painel do cliente |
| `GET /api/network/devices?max_devices=500&max_addresses=5` | por aparelho: `id, hwaddr, interface, firstSeen, lastQuery, numQueries, macVendor, ips[{ip, name, lastSeen, nameUpdated}]` | **"Aparelho novo na rede"** e "aparelho sumiu" (ver item 3) |
| `GET /api/dhcp/leases` | concessões ativas (se o Pi-hole é o DHCP) | Inventário: IP ↔ MAC ↔ nome |
| `GET /api/info/version`, `/api/info/system`, `/api/info/ftl`, `/api/info/messages` | versões (e se há atualização), CPU/memória/disco, avisos internos (ex.: "lista inválida") | Saúde do Pi-hole no Monitor |
| `GET /api/search/{domínio}?partial=false&N=20` | em quais listas o domínio aparece | Na RAT: "por que o site X não abre?" |
| `POST /api/dns/blocking` `{"blocking": false, "timer": 300}` | desliga o bloqueio por 5 min (volta sozinho) | Botão do técnico (escrita; exigir permissão e registrar quem fez) |
| `POST /api/action/gravity` | roda a atualização das listas; resposta em *streaming* (texto); `409` se já estiver rodando | Botão "atualizar listas" (escrita) |
| `GET /api/padd` | resumo compacto pensado para telas pequenas | Alternativa leve ao summary |
| `/api/docs` | documentação interativa do próprio aparelho | Conferir versão a versão |

Lista completa das rotas: https://github.com/pi-hole/FTL/blob/2a0fcb7421d84d065f4501eb226d2775d3767011/src/api/docs/content/specs/main.yaml#L72-L291 .

**Armadilhas.** Respostas trazem `took` (tempo); números são inteiros/float; horários são **Unix em segundos (UTC)** —
converter para Brasília na tela. A API muda entre versões menores: ler `GET /api/info/version` e tolerar campos ausentes.
Pi-hole v5 (antigo, `admin/api.php?auth=<token>`) **não** tem essa API: detectar e mostrar "versão antiga, atualize".

**Esforço:** pequeno (coleta) / médio (telas).

### 3. "Primeira e última vez visto" dos aparelhos (tabela de rede)

**Lógica (descrição).** O FTL mantém, no seu banco de longo prazo (`pihole-FTL.db`), uma tabela de aparelhos por MAC e
uma de endereços por aparelho. Periodicamente ele lê a tabela ARP/vizinhos do sistema (IPv4 e IPv6): para cada MAC
novo cria o aparelho com `firstSeen = agora`; para cada consulta DNS recebida atualiza `lastQuery` e soma `numQueries`
do aparelho dono do IP; para cada par IP↔MAC atualiza `lastSeen` do endereço; quando o nome (DNS reverso/DHCP) muda,
grava `nameUpdated`. O fabricante (`macVendor`) vem do OUI. Clientes sem MAC conhecido (ex.: atrás de outro roteador)
aparecem com pseudo-MAC `ip-<endereço>`. `pihole networkflush [--arp]` (→ `POST /api/action/flush/network` /
`/api/action/flush/arp`) apaga tudo.

**O que copiar como ideia (não o código).** O Patrimônio já tem "dispositivos encontrados" pela varredura da mãe (ping +
ARP). O que falta é exatamente este par de datas + contador: acrescentar em `dispositivos_encontrados` as colunas
`primeira_vez` (preenchida só no `INSERT`), `ultima_vez` (atualizada a cada varredura em que respondeu) e
`vezes_visto`; por endereço, `ultima_vez` e `nome_mudou_em`. Isso dá os alertas "aparelho novo" (primeira_vez nas
últimas 24 h e não aprovado), "aparelho sumiu" (aprovado e ultima_vez > 7 dias) e "mesmo IP com MAC diferente" (possível
ARP spoofing ou troca de equipamento). Se o cliente tem Pi-hole, `GET /api/network/devices` complementa com quem usa
DNS mas não respondeu ao ping.

Especificação dos campos: https://github.com/pi-hole/FTL/blob/2a0fcb7421d84d065f4501eb226d2775d3767011/src/api/docs/content/specs/network.yaml#L563-L625 .

**Esforço:** pequeno.

### 4. Gravity: como a base de bloqueio é montada (para um eventual DNS filtrado próprio)

**Passo a passo (descrição de `gravity.sh`; reescrever do zero; não copiar).**
1. Confere se há resolução DNS funcionando antes de baixar (senão aguarda/aborta).
2. Cria um **banco SQLite temporário novo** a partir do esquema e copia para ele a configuração atual (listas, grupos,
   clientes, domínios manuais) — a base em uso não é tocada durante a montagem.
3. Para cada lista (`adlist`) ativa: baixa com `curl` usando **ETag/`If-Modified-Since`** (resposta `304` = usa a cópia em
   cache), compressão se disponível, timeout de conexão 10 s; listas `file://` são lidas com as permissões do usuário
   `pihole`. Salva a cópia em disco (`listsCache`), compara com a anterior por SHA-1 (status "atualizada" ou "inalterada"), e chama o parser do FTL
   (`pihole-FTL gravity parseList`) que valida cada linha (formatos hosts, só domínio, e regras estilo Adblock `||dominio^`),
   conta domínios válidos/inválidos/ABP e grava na tabela `gravity` (bloqueio) ou `antigravity` (permissão).
4. Se o download falhar, **usa a cópia anterior em cache** e marca o status (1 = atualizada, 2 = inalterada/cache,
   3 = falhou/usou cache, 4 = falhou/sem cache) e a contagem por lista.
5. Cria índices, faz `ANALYZE`/otimização e **troca os bancos**: guarda o antigo como backup (rotação de até 10, só se
   houver espaço livre de 2× o tamanho), move o temporário para o lugar. O FTL passa a usar a base nova ao recarregar as listas (`pihole reloadlists` / `reloaddns` enviam um sinal de tempo real — `RTMIN` — ao processo `pihole-FTL`; o script `gravity.sh` em si não envia sinal).
6. Grava a hora da atualização (`gravity.last_update` no summary).

Leitura: https://github.com/pi-hole/pi-hole/blob/f7c0220e63e753c664a1ec08d42d6b647b86005d/gravity.sh#L440-L915 (download e parser) e https://github.com/pi-hole/pi-hole/blob/f7c0220e63e753c664a1ec08d42d6b647b86005d/gravity.sh#L127-L180 (troca dos
bancos); esquema https://github.com/pi-hole/pi-hole/blob/f7c0220e63e753c664a1ec08d42d6b647b86005d/advanced/Templates/gravity.db.sql .

**Lições reaproveitáveis (sem código):** montar sempre numa base nova e trocar de uma vez (nunca deixar o serviço
com base pela metade); usar ETag para não baixar 50 MB à toa; guardar status por fonte para o painel mostrar "lista X
falhou há 3 dias"; manter backups rotativos. Para nós, um DNS filtrado próprio seria outro projeto (Blocky/AdGuard
Home); ver os outros arquivos do pacote antes.

**Esforço:** grande (se fosse construir); pequeno para só aproveitar as lições.

## Avisos

- **EUPL-1.2 (copyleft): reescrever do zero; não copiar** scripts, C, SQL nem os YAML da API. Integrar pela rede é livre.
- **LGPD:** o log de consultas e os "top domínios por cliente" mostram o que cada pessoa acessa — dado pessoal sensível
  em contexto de trabalho. Coletar só agregados (totais, % bloqueado, versão, saúde); "top domínios" só com pedido do
  cliente e sem identificar a pessoa; nunca guardar o log de consultas no Patrimônio.
- As listas de bloqueio (StevenBlack, OISD, Hagezi etc.) têm licenças próprias e não fazem parte do Pi-hole; não
  redistribuir.
- `piholeDebug.sh -a` envia o log de diagnóstico para `tricorder.pi-hole.net` (servidor do projeto); não acionar em
  cliente sem autorização.
- A marca "Pi-hole" é registrada: não usar o nome/logotipo como se fosse nosso produto.
