# 12 · Zeek (zeek/zeek)

| Campo | Valor |
|---|---|
| Link | https://github.com/zeek/zeek |
| Estrelas | ~8.290 (levantamento de 28/11/2026) |
| Commit analisado | `d57e0fed9d45` (26/11/2026) — clone raso, **sem submódulos** (`git clone --depth 1 --no-recurse-submodules`) |
| Linguagem | C++ (motor, analisadores), linguagem de script própria do Zeek (`.zeek`, toda a lógica de detecção), Spicy (parsers novos), Python (ferramentas) |
| Licença | `BSD-3-Clause` (arquivo `COPYING`: "Copyright (c) 1995-now, The Regents of the University of California through the Lawrence Berkeley National Laboratory and the International Computer Science Institute"). O GitHub mostra "NOASSERTION" porque há `COPYING-3rdparty` com componentes de terceiros, mas os scripts copiados abaixo são do próprio Zeek (BSD-3). |
| O que a licença permite | Copiar, modificar e usar comercialmente, desde que se mantenha o aviso de copyright, a lista de condições e o aviso de garantia, e **não se use o nome da Universidade da Califórnia/LBNL/ICSI para promover** o nosso produto. |
| Maturidade | **Muito madura** (desde 1995, ex-"Bro"); usada em produção por universidades, governos e grandes empresas; releases LTS; CI extensa. |

> **Aviso BSD-3-Clause (ao usar o código abaixo):** mantenha o comentário `# Origem: ...` (ou `// Origem:` quando
> portar para Go/JS, citando o arquivo original), inclua `licencas/12-zeek-LICENSE.txt` junto do código, e **não**
> cite "Zeek", "LBNL", "ICSI" ou "University of California" em material de propaganda do Patrimônio.
> Os blocos abaixo são **scripts Zeek** (não compilam em Go/Node): servem como especificação exata da lógica. A seção
> "Como importar" de cada um explica a tradução; a tradução é obra nossa e pode conviver com o aviso BSD.

## O que o projeto faz

Zeek é um **monitor de segurança de rede passivo**: fica ligado numa porta espelhada (SPAN) ou num TAP, lê todos os
pacotes e transforma o tráfego em **registros de alto nível** (`conn.log`, `dns.log`, `http.log`, `ssl.log`,
`x509.log`, `dhcp.log`, `ssh.log`, `software.log`, `known_hosts.log`, `known_services.log`, `notice.log`...).
Não é um IDS de assinaturas como o Suricata: a "inteligência" está em **scripts** escritos numa linguagem própria,
orientada a eventos (`event ssl_established(c)`, `event connection_established(c)`), que guardam estado (tabelas
com expiração) e geram **avisos** (`NOTICE`) quando algo foge do normal — certificado vencendo, versão vulnerável,
força bruta de SSH, servidor novo na rede. Para o Patrimônio o valor está nesses scripts de "política": são regras
curtas, bem testadas há anos, que dá para **reescrever em Go (agente/mãe) ou Node (servidor)** usando dados que já
coletamos (varredura, inventário de software, logs do Windows/Linux), sem precisar de captura de pacotes.

## Lista completa de funções/recursos

Legenda da última coluna: **sim** = vale portar a lógica; **talvez** = só se um dia houver captura de tráfego (SPAN) no cliente; **não** = fora do nosso escopo.

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Captura de pacotes (libpcap, AF_PACKET, arquivos pcap) | Lê tráfego ao vivo ou gravado | `src/iosource/`, `src/packet_analysis/` | talvez |
| Analisadores de protocolo | DCE-RPC, DHCP, DHCPv6, DNP3, DNS, Finger, FTP, HTTP, IMAP, IRC, Kerberos, LDAP, Modbus, MQTT, MySQL, NTLM, NTP, POP3, PostgreSQL, QUIC, RADIUS, RDP, Redis, RFB/VNC, SIP, SMB, SMTP, SNMP, SOCKS, SSH, SSL/TLS, Syslog, WebSocket, XMPP, BitTorrent, Gnutella, Ident, Login (Telnet/rlogin), NCP, NetBIOS, RPC/NFS, ZIP, MIME, X.509 | `src/analyzer/protocol/*`, `scripts/base/protocols/*` | talvez |
| Detecção dinâmica de protocolo (DPD) | Reconhece o protocolo pelo conteúdo, não pela porta | `src/analyzer/protocol/pia`, `scripts/base/frameworks/analyzer` | talvez |
| Spicy | Linguagem para escrever parsers novos com segurança | `scripts/base/frameworks/spicy`, submódulo `auxil/spicy` | não |
| Framework de Logging | Fluxos de log (TSV/JSON), filtros, rotação, gravadores (ASCII, SQLite...) | `scripts/base/frameworks/logging` | não |
| Framework de Notice | Avisos com tipo, supressão por intervalo (`$suppress_for`), identificador de deduplicação, ações (e-mail, log, drop) | `scripts/base/frameworks/notice`, `policy/frameworks/notice/*` | **sim** (conceito de supressão) |
| Framework de Software | Extrai nome/versão de banners (HTTP Server/User-Agent, SSH, FTP, SMTP, MySQL, DHCP vendor class), compara versões, avisa mudança | `scripts/base/frameworks/software/main.zeek` | **sim** |
| `software/vulnerable.zeek` | Aviso quando versão está numa faixa vulnerável; faixas podem vir por DNS TXT | `scripts/policy/frameworks/software/vulnerable.zeek` | **sim** |
| `software/version-changes.zeek` | Aviso quando a versão de um software "interessante" muda num host | `scripts/policy/frameworks/software/version-changes.zeek` | **sim** |
| `software/windows-version-detection.zeek` | Detecta versão do Windows pelo User-Agent/CryptoAPI | `scripts/policy/frameworks/software/` | não (o PMon já sabe) |
| Framework SumStats | Contadores/amostras por chave em janelas ("epoch") com limiar | `scripts/base/frameworks/sumstats` | **sim** (conceito) |
| Framework Intel | Lista de indicadores (IP, domínio, hash, URL, e-mail) e "visto em" (DNS, HTTP, TLS, SMTP, arquivos) | `scripts/base/frameworks/intel`, `policy/frameworks/intel/seen/*` | talvez |
| Framework Input | Lê tabelas/eventos de arquivos externos em tempo real | `scripts/base/frameworks/input` | não |
| Framework Files | Hash (MD5/SHA1/SHA256), extração e entropia de arquivos vistos na rede | `scripts/base/frameworks/files`, `policy/frameworks/files/*` | não |
| Framework Signatures | Assinaturas de bytes (estilo Snort) | `scripts/base/frameworks/signatures` | não |
| Framework NetControl / OpenFlow | Bloqueia IPs no switch/firewall ("catch and release") | `scripts/base/frameworks/netcontrol`, `openflow` | não |
| Framework Cluster / Broker / ZeroMQ / Supervisor | Distribui trabalho entre nós (manager/proxy/worker) | `scripts/base/frameworks/cluster`, `broker`, `supervisor` | não |
| Framework Storage (SQLite/Redis) | Persistência de tabelas entre reinícios | `scripts/base/frameworks/storage`, `policy/frameworks/storage/*` | não |
| Framework Config / Control / Reporter / Telemetry | Opções em tempo de execução, controle remoto, erros internos, métricas Prometheus | `scripts/base/frameworks/*` | não |
| Packet filter / shunt | Filtros BPF, descarte de fluxos grandes | `scripts/base/frameworks/packet-filter`, `policy/frameworks/packet-filter/shunt.zeek` | não |
| `conn/known-hosts.zeek` | Registra 1x por dia cada IP local que completou handshake TCP | `scripts/policy/protocols/conn/known-hosts.zeek` | **sim** |
| `conn/known-services.zeek` | Registra 1x por dia cada (IP, porta, protocolo) de servidor ativo | `scripts/policy/protocols/conn/known-services.zeek` | **sim** |
| `conn/mac-logging.zeek`, `vlan-logging.zeek`, `community-id-logging.zeek`, `pppoe-session-id-logging.zeek`, `ip-proto-name-logging.zeek` | Acrescenta MAC, VLAN, Community-ID, sessão PPPoE e nome do protocolo IP ao `conn.log` | `scripts/policy/protocols/conn/` | talvez |
| `conn/failed-service-logging.zeek`, `speculative-service.zeek`, `weirds.zeek`, `multicast-participants.zeek`, `disable-unknown-ip-proto-support.zeek` | Serviços que falharam, palpite de serviço, anomalias, participantes multicast | `scripts/policy/protocols/conn/` | não |
| `ssl/expiring-certs.zeek` | Aviso de certificado vencido, vencendo em 30 dias ou ainda não válido | `scripts/policy/protocols/ssl/expiring-certs.zeek` | **sim** |
| `ssl/validate-certs.zeek` | Valida a cadeia completa contra as raízes confiáveis, com cache de intermediárias | `scripts/policy/protocols/ssl/validate-certs.zeek` | **sim** |
| `ssl/known-certs.zeek` | Registra 1x por dia cada certificado de servidor local | `scripts/policy/protocols/ssl/` | **sim** |
| `ssl/weak-keys.zeek` | Aviso de chave RSA/DH curta e de versão TLS antiga | `scripts/policy/protocols/ssl/` | **sim** (ideia) |
| `ssl/validate-ocsp.zeek`, `validate-sct.zeek`, `heartbleed.zeek`, `log-hostcerts-only.zeek`, `log-certs-base64.zeek`, `certificate-request-info.zeek`, `ssl-log-ext.zeek`, `decryption.zeek` | OCSP, Certificate Transparency, Heartbleed, detalhes extras de TLS | `scripts/policy/protocols/ssl/` | não |
| `ssh/detect-bruteforcing.zeek` | Aviso quando um IP falha login SSH 30+ vezes em 30 min | `scripts/policy/protocols/ssh/detect-bruteforcing.zeek` | **sim** |
| `ssh/software.zeek`, `geo-data.zeek`, `interesting-hostnames.zeek`, `md5-host-key-logging.zeek` | Versão do SSH, país de quem logou, login em nomes "interessantes" | `scripts/policy/protocols/ssh/` | talvez |
| `ftp/detect-bruteforcing.zeek`, `ftp/detect.zeek`, `ftp/software.zeek` | Força bruta e comandos suspeitos em FTP | `scripts/policy/protocols/ftp/` | talvez |
| `dhcp/software.zeek` | Extrai o software do cliente/servidor DHCP pela opção 60 (vendor class) | `scripts/policy/protocols/dhcp/software.zeek` | **sim** |
| `dhcp/msg-orig.zeek`, `dhcp/sub-opts.zeek` | Origem das mensagens DHCP e sub-opções do relay (opção 82) | `scripts/policy/protocols/dhcp/` | talvez |
| `dns/detect-external-names.zeek` | Aviso quando nome local resolve para IP externo | `scripts/policy/protocols/dns/` | talvez |
| `dns/auth-addl.zeek`, `log-original-query-case.zeek`, `disable-opcode-log-fields.zeek` | Detalhes extras de DNS | `scripts/policy/protocols/dns/` | não |
| `http/detect-sql-injection.zeek`, `detect-webapps.zeek`, `software*.zeek`, `header-names.zeek`, `var-extraction-*.zeek` | SQLi, aplicações web, navegadores e servidores, cabeçalhos | `scripts/policy/protocols/http/` | não |
| `smtp/blocklists.zeek`, `detect-suspicious-orig.zeek`, `software.zeek`, `entities-excerpt.zeek` | Servidor de e-mail em lista negra, origem suspeita | `scripts/policy/protocols/smtp/` | talvez |
| `smb/log-cmds.zeek`, `krb/*`, `rdp/indicate_ssl.zeek`, `mysql/software.zeek`, `modbus/*` | Comandos SMB, tickets Kerberos, RDP com TLS, MySQL, Modbus | `scripts/policy/protocols/*` | não |
| `misc/detect-traceroute`, `capture-loss.zeek`, `stats.zeek`, `weird-stats.zeek`, `unknown-protocols.zeek`, `profiling.zeek`, `loaded-scripts.zeek`, `dump-events.zeek`, `trim-trace-file.zeek`, `systemd-generator.zeek` | Traceroute, perda de captura, estatísticas internas, depuração | `scripts/policy/misc/` | não |
| `integration/collective-intel` | Integração com CIF | `scripts/policy/integration/` | não |
| `tuning/json-logs.zeek`, `tuning/track-all-assets.zeek` | Logs em JSON; rastrear ativos remotos também | `scripts/policy/tuning/` | não |
| zeekctl / zkg / btest | Controle do cluster, gerenciador de pacotes, testes | submódulos em `auxil/` (não baixados) | não |

## Funções úteis em detalhe

Antes de começar: **conceitos do Zeek que aparecem em todos os scripts** e como traduzi-los.

| Conceito Zeek | O que é | Tradução para o Patrimônio |
|---|---|---|
| `event x(...)` | Função chamada quando algo acontece na rede | Função chamada quando chega um lote do agente/mãe (`POST /api/monitor/...`) ou ao fim de uma varredura |
| `NOTICE(Notice::Info($note=..., $identifier=..., $suppress_for=1day))` | Aviso com tipo e chave de deduplicação: o mesmo `$identifier` não gera outro aviso durante `$suppress_for` | Evento/alerta do Monitor com coluna `chave` única + `ultimo_aviso_em`; só reenvia ao celular se passou o intervalo |
| `table[...] of ... &create_expire=1day` | Tabela em memória cujos itens somem 1 dia após criados | Tabela SQLite com `visto_em` + consulta "se não há registro nas últimas 24 h" (ou `Map` com timestamp no Go) |
| `&read_expire=5mins` | Item some 5 min após o último acesso | Cache em memória (LRU com TTL) |
| `option x = ...` / `const x = ... &redef` | Configuração ajustável | Configuração por cliente/empresa no banco (com padrão no código) |
| `addr_matches_host(ip, LOCAL_HOSTS)` | Filtro "só IPs da rede local" (`Site::local_nets`) | Faixas da rede do cliente (as que a mãe varre) |
| `network_time()` | Hora do pacote | Hora em que o agente mediu (já mandamos no lote) |
| `SumStats` | Contadores por chave em janela fixa ("epoch") com limiar | Contagem por chave numa janela (SQLite `GROUP BY` ou `map` no Go) — ver item 6 |

---

### 1. Certificado vencido / vencendo / ainda não válido (`expiring-certs.zeek`)

**O que faz e como faz.** Quando uma conexão TLS termina o handshake (`ssl_established`), pega o **primeiro certificado
da cadeia** (o do servidor), lê `not_valid_before` e `not_valid_after` e compara com a hora atual:
1. se `not_valid_before > agora` → `Certificate_Not_Valid_Yet`;
2. senão, se `not_valid_after < agora` → `Certificate_Expired`;
3. senão, se `not_valid_after - 30 dias < agora` → `Certificate_Expires_Soon`.
A chave de deduplicação é `IP do servidor + porta + SHA1 do certificado`, suprimida por 1 dia. Por padrão só olha
servidores **locais** (`notify_certs_expiration = LOCAL_HOSTS`), isto é, os do cliente — não os sites da internet.

**Entradas:** conexão TLS observada (IP/porta do servidor, cadeia de certificados X.509). **Saídas:** aviso com
`subject` e data.

**Dependências:** analisador SSL/X.509 do Zeek (C++ com OpenSSL). Em Go: `crypto/tls` + `crypto/x509` (biblioteca
padrão, BSD-3). Em Node: `tls.connect` (`getPeerCertificate()` devolve `valid_from`/`valid_to`).

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/policy/protocols/ssl/expiring-certs.zeek#L1-L69 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
##! Generate notices when X.509 certificates over SSL/TLS are expired or
##! going to expire soon based on the date and time values stored within the
##! certificate.

@load base/protocols/ssl
@load base/files/x509
@load base/frameworks/notice
@load base/utils/directions-and-hosts

module SSL;

export {
	redef enum Notice::Type += {
		## Indicates that a certificate's NotValidAfter date has lapsed
		## and the certificate is now invalid.
		Certificate_Expired,
		## Indicates that a certificate is going to expire within
		## :zeek:id:`SSL::notify_when_cert_expiring_in`.
		Certificate_Expires_Soon,
		## Indicates that a certificate's NotValidBefore date is future
		## dated.
		Certificate_Not_Valid_Yet,
	};

	## The category of hosts you would like to be notified about which have
	## certificates that are going to be expiring soon.  By default, these
	## notices will be suppressed by the notice framework for 1 day after
	## a particular certificate has had a notice generated.
	## Choices are: LOCAL_HOSTS, REMOTE_HOSTS, ALL_HOSTS, NO_HOSTS
	option notify_certs_expiration = LOCAL_HOSTS;

	## The time before a certificate is going to expire that you would like
	## to start receiving :zeek:enum:`SSL::Certificate_Expires_Soon` notices.
	option notify_when_cert_expiring_in = 30days;
}

event ssl_established(c: connection) &priority=3
	{
	# If there are no certificates or we are not interested in the server, just return.
	if ( ! c$ssl?$cert_chain || |c$ssl$cert_chain| == 0 ||
	     ! addr_matches_host(c$id$resp_h, notify_certs_expiration) ||
	     ! c$ssl$cert_chain[0]?$x509 || ! c$ssl$cert_chain[0]?$sha1 )
		return;

	local fuid = c$ssl$cert_chain[0]$fuid;
	local cert = c$ssl$cert_chain[0]$x509$certificate;
	local hash = c$ssl$cert_chain[0]$sha1;

	if ( cert$not_valid_before > network_time() )
		NOTICE(Notice::Info($note=Certificate_Not_Valid_Yet,
		                    $conn=c, $suppress_for=1day,
		                    $msg=fmt("Certificate %s isn't valid until %T", cert$subject, cert$not_valid_before),
		                    $identifier=cat(c$id$resp_h, c$id$resp_p, hash),
		                    $fuid=fuid));

	else if ( cert$not_valid_after < network_time() )
		NOTICE(Notice::Info($note=Certificate_Expired,
		                    $conn=c, $suppress_for=1day,
		                    $msg=fmt("Certificate %s expired at %T", cert$subject, cert$not_valid_after),
		                    $identifier=cat(c$id$resp_h, c$id$resp_p, hash),
		                    $fuid=fuid));

	else if ( cert$not_valid_after - notify_when_cert_expiring_in < network_time() )
		NOTICE(Notice::Info($note=Certificate_Expires_Soon,
		                    $msg=fmt("Certificate %s is going to expire at %T", cert$subject, cert$not_valid_after),
		                    $conn=c, $suppress_for=1day,
		                    $identifier=cat(c$id$resp_h, c$id$resp_p, hash),
		                    $fuid=fuid));
	}
```

**Como importar para o Patrimônio.** O Patrimônio não vê o tráfego passivamente; a tradução natural é **ativa**:
a **mãe** já descobre portas abertas na varredura completa (443, 8443, 636, 993, 995, 465, 3389...). Para cada
(IP, porta) que respondeu TLS:
1. Go na mãe: `tls.DialWithDialer(&net.Dialer{Timeout: 5*time.Second}, "tcp", ip+":"+port, &tls.Config{InsecureSkipVerify: true, ServerName: nomeSeHouver})`; pegue `conn.ConnectionState().PeerCertificates[0]`.
2. Aplique as três comparações acima com `NotBefore`/`NotAfter`; limite configurável (30 dias, como o Zeek; talvez 15 e 7 também).
3. Mande no lote: `{ip, porta, sha1, subject, emissor, notAfter, estado}`. No servidor, chave de aviso = `ip:porta:sha1` com supressão de 1 dia (o mesmo `identifier` do Zeek) — quando o certificado for trocado, o SHA1 muda e o aviso antigo para sozinho.
4. Bônus barato: mostrar na ficha do equipamento "certificado vence em N dias" (impressoras, NAS, roteador, servidor RDP com certificado autoassinado).

**Armadilhas:** RDP (3389) fala TLS só depois de um pré-handshake X.224 — `tls.Dial` direto falha; trate RDP à parte
ou ignore. Equipamentos antigos só aceitam TLS 1.0/SSL3: use `MinVersion: tls.VersionTLS10` só nesta sondagem.
Certificados autoassinados de impressora "vencem" em 2038 ou já vieram vencidos de fábrica: permita "ignorar este
certificado" por equipamento.

**Testes sugeridos:** servidor TLS de teste com certificado gerado na hora (`crypto/x509` + `httptest.NewTLSServer`)
com `NotAfter` = ontem, daqui a 10 dias, daqui a 1 ano e `NotBefore` = amanhã; conferir os quatro estados e que o
segundo aviso com o mesmo SHA1 é suprimido.

**Esforço:** pequeno.

---

### 2. Validação da cadeia de certificados com cache de intermediárias (`validate-certs.zeek`)

**O que faz e como faz.** No fim de cada sessão TLS (`hook ssl_finishing`):
1. Calcula o hash do **nome do emissor** do certificado do servidor (SHA-256 do issuer).
2. Se já conhece uma **cadeia intermediária válida** para esse emissor (`intermediate_cache`), tenta validar
   `[cert do servidor] + intermediárias conhecidas` contra as raízes (`x509_verify(chain, root_certs)`). Se der "ok",
   pronto — isso resolve servidores mal configurados que não mandam a intermediária (igual ao Firefox).
3. Senão valida com a cadeia que o servidor mandou.
4. Resultados ficam 5 min em cache (`recently_validated_certs`, chave = SHA1 de cada certificado da cadeia unidos por ".").
5. Se a validação deu certo com mais de 2 certificados, guarda as intermediárias (do 2º ao penúltimo) indexadas pelo
   hash do **nome do sujeito** da 1ª intermediária, para uso futuro.
6. Se o resultado não é "ok" → `Invalid_Server_Cert` com a mensagem do OpenSSL (ex.: "unable to get local issuer
   certificate", "certificate has expired", "self signed certificate in certificate chain").

**Entradas:** cadeia X.509 do servidor, conjunto de raízes. **Saídas:** `validation_status` (texto do OpenSSL) e aviso.

**Dependências:** OpenSSL (Zeek). Em Go: `x509.Certificate.Verify(x509.VerifyOptions{Roots: ..., Intermediates: pool, DNSName: ...})`; em Node: `tls.connect` com `rejectUnauthorized:false` e ler `socket.authorizationError`.

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/policy/protocols/ssl/validate-certs.zeek#L1-L185 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
##! Perform full certificate chain validation for SSL certificates.
#
# Also caches all intermediate certificates encountered so far and use them
# for future validations.

@load base/frameworks/cluster
@load base/frameworks/notice
@load base/protocols/ssl

module SSL;

export {
	redef enum Notice::Type += {
		## This notice indicates that the result of validating the
		## certificate along with its full certificate chain was
		## invalid.
		Invalid_Server_Cert
	};

	redef record Info += {
		## Result of certificate validation for this connection.
		validation_status: string &log &optional;
		## Result of certificate validation for this connection, given
		## as OpenSSL validation code.
		validation_code: int &optional;
		## Ordered chain of validated certificate, if validation succeeded.
		valid_chain: vector of opaque of x509 &optional;
	};

	## Result values for recently validated chains along with the
	## validation status are kept in this table to avoid constant
	## validation every time the same certificate chain is seen.
	global recently_validated_certs: table[string] of X509::Result = table()
		&read_expire=5mins &redef;

	## Use intermediate CA certificate caching when trying to validate
	## certificates. When this is enabled, Zeek keeps track of all valid
	## intermediate CA certificates that it has seen in the past. When
	## encountering a host certificate that cannot be validated because
	## of missing intermediate CA certificate, the cached list is used
	## to try to validate the cert. This is similar to how Firefox is
	## doing certificate validation.
	##
	## Disabling this will usually greatly increase the number of validation warnings
	## that you encounter. Only disable if you want to find misconfigured servers.
	global ssl_cache_intermediate_ca: bool = T &redef;

	## Store the valid chain in c$ssl$valid_chain if validation succeeds.
	## This has a potentially high memory impact, depending on the local environment
	## and is thus disabled by default.
	global ssl_store_valid_chain: bool = F &redef;

	## Event from a manager to workers when encountering a new, valid
	## intermediate.
	global intermediate_add: event(key: string, value: vector of opaque of x509);

	## Event from workers to the manager when a new intermediate chain
	## is to be added.
	global new_intermediate: event(key: string, value: vector of opaque of x509);
}

global intermediate_cache: table[string] of vector of opaque of x509;

function add_to_cache(key: string, value: vector of opaque of x509)
	{
	intermediate_cache[key] = value;
@if ( Cluster::is_enabled() )
	Cluster::publish(Cluster::manager_topic, SSL::new_intermediate, key, value);
@endif
	}

event SSL::intermediate_add(key: string, value: vector of opaque of x509)
	{
	intermediate_cache[key] = value;
	}

event SSL::new_intermediate(key: string, value: vector of opaque of x509)
	{
	if ( key in intermediate_cache )
		return;

	intermediate_cache[key] = value;
	Cluster::publish(Cluster::worker_topic, SSL::intermediate_add, key, value);
	}

function cache_validate(chain: vector of opaque of x509): X509::Result
	{
	local chain_hash: vector of string = vector();

	for ( i in chain )
		chain_hash[i] = sha1_hash(x509_get_certificate_string(chain[i]));

	local chain_id = join_string_vec(chain_hash, ".");

	# If we tried this certificate recently, just return the cached result.
	if ( chain_id in recently_validated_certs )
		return recently_validated_certs[chain_id];

	local result = x509_verify(chain, root_certs);
	if ( ! ssl_store_valid_chain && result?$chain_certs )
		recently_validated_certs[chain_id] = X509::Result($result=result$result, $result_string=result$result_string);
	else
		recently_validated_certs[chain_id] = result;

	# if we have a working chain where we did not store the intermediate certs
	# in our cache yet - do so
	if ( ssl_cache_intermediate_ca &&
	     result$result_string == "ok" &&
		   result?$chain_certs &&
		   |result$chain_certs| > 2 )
		{
		local result_chain = result$chain_certs;
		local isnh = x509_subject_name_hash(result_chain[1], 4); # SHA256
		if ( isnh !in intermediate_cache )
			{
			local cachechain: vector of opaque of x509;
			for ( i in result_chain )
				{
				if ( i >=1 && i<=|result_chain|-2 )
					cachechain[i-1] = result_chain[i];
				}
			add_to_cache(isnh, cachechain);
			}
		}

	return result;
	}

hook ssl_finishing(c: connection) &priority=20
	{
	# If there aren't any certs we can't very well do certificate validation.
	if ( ! c$ssl?$cert_chain || |c$ssl$cert_chain| == 0 ||
	     ! c$ssl$cert_chain[0]?$x509 )
		return;

	local intermediate_chain: vector of opaque of x509 = vector();
	local issuer_name_hash = x509_issuer_name_hash(c$ssl$cert_chain[0]$x509$handle, 4); # SHA256
	local hash = c$ssl$cert_chain[0]$sha1;
	local result: X509::Result;

	# Look if we already have a working chain for the issuer of this cert.
	# If yes, try this chain first instead of using the chain supplied from
	# the server.
	if ( ssl_cache_intermediate_ca && issuer_name_hash in intermediate_cache )
		{
		intermediate_chain[0] = c$ssl$cert_chain[0]$x509$handle;
		for ( i in intermediate_cache[issuer_name_hash] )
			intermediate_chain[i+1] = intermediate_cache[issuer_name_hash][i];

		result = cache_validate(intermediate_chain);
		if ( result$result_string == "ok" )
			{
			c$ssl$validation_status = result$result_string;
			c$ssl$validation_code = result$result;
			if ( result?$chain_certs )
				c$ssl$valid_chain = result$chain_certs;
			return;
			}
		}

	# Validation with known chains failed or there was no fitting intermediate
	# in our store.
	# Fall back to validating the certificate with the server-supplied chain.
	local chain: vector of opaque of x509 = vector();
	for ( i in c$ssl$cert_chain )
		{
		if ( c$ssl$cert_chain[i]?$x509 )
			chain[i] = c$ssl$cert_chain[i]$x509$handle;
		}

	result = cache_validate(chain);
	c$ssl$validation_status = result$result_string;
	c$ssl$validation_code = result$result;
	if ( result?$chain_certs )
		c$ssl$valid_chain = result$chain_certs;

	if ( result$result_string != "ok" )
		{
		local message = fmt("SSL certificate validation failed with (%s)", c$ssl$validation_status);
		NOTICE(Notice::Info($note=Invalid_Server_Cert, $msg=message,
		                    $sub=c$ssl$cert_chain[0]$x509$certificate$subject, $conn=c,
		                    $fuid=c$ssl$cert_chain[0]$fuid,
		                    $identifier=cat(c$id$resp_h,c$id$resp_p,hash,c$ssl$validation_code)));
		}
	}
```

**Como importar.** Na mesma sondagem ativa do item 1:
1. `pool := x509.NewCertPool()`; adicione `PeerCertificates[1:]`; chame `PeerCertificates[0].Verify(x509.VerifyOptions{Intermediates: pool, DNSName: nome})` usando as raízes do sistema (`Roots: nil`).
2. Se falhar por `x509.UnknownAuthorityError`, tente de novo acrescentando ao `pool` as intermediárias que a mãe já viu
   válidas (cache em disco: `map[issuerHash][]*x509.Certificate`, como o `intermediate_cache`). Se passar, o problema é
   só "servidor não envia a intermediária" — gravidade menor, mas vale chamado ("site do cliente quebra em celular Android").
3. Traduza o erro para português: `x509.CertificateInvalidError{Reason: x509.Expired}` → "certificado vencido";
   `UnknownAuthorityError` → "emissor desconhecido (autoassinado ou falta a intermediária)"; `HostnameError` → "o
   certificado não é deste nome".
4. Para aparelhos internos (impressora, switch) "autoassinado" é normal: classifique como informativo, não alerta.

**Armadilhas:** no Windows, o Go usa o repositório de certificados do sistema — resultado pode diferir do Linux da mãe;
a mãe roda onde? (servidor do cliente: Windows ou Linux) — documente. Não use `InsecureSkipVerify` para "validar":
use-o só para **obter** a cadeia e valide à parte.

**Testes:** cadeia raiz→intermediária→folha gerada no teste; servidor que manda só a folha (deve falhar sem cache e
passar com cache); folha vencida; nome errado.

**Esforço:** pequeno a médio.

---

### 3. Hosts conhecidos — "um registro por IP por dia" (`known-hosts.zeek`)

**O que faz e como faz.** Toda conexão TCP em que **os dois lados** chegaram ao estado `ESTABLISHED` (handshake
completo — descarta varreduras e SYN sem resposta) gera `Known::host_found` para o IP de origem e o de destino, desde
que sejam locais. Um `set[addr] &create_expire=1day` impede repetir o mesmo IP no mesmo dia; com persistência ligada,
usa SQLite (`put` com `overwrite=F` e expiração de 1 dia: se a chave já existe, não registra). Resultado: o
`known_hosts.log` tem uma linha por IP ativo por dia — dá para contar "quantos IPs estavam em uso em cada dia".

**Entradas:** conexões TCP estabelecidas. **Saídas:** `{ts, host}` 1x/dia por IP.

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/policy/protocols/conn/known-hosts.zeek#L1-L187 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
##! This script logs hosts that Zeek determines have performed complete TCP
##! handshakes and logs the address once per day (by default).  The log that
##! is output provides an easy way to determine a count of the IP addresses in
##! use on a network per day.

@load base/utils/directions-and-hosts
@load base/frameworks/cluster

@load base/frameworks/storage/async
@load base/frameworks/storage/sync
@load policy/frameworks/storage/backend/sqlite

module Known;

export {
	## The known-hosts logging stream identifier.
	redef enum Log::ID += { HOSTS_LOG };

	## A default logging policy hook for the stream.
	global log_policy_hosts: Log::PolicyHook;

	## The record type which contains the column fields of the known-hosts log.
	type HostsInfo: record {
		## The timestamp at which the host was detected.
		ts:      time &log;
		## The address that was detected originating or responding to a
		## TCP connection.
		host:    addr &log;
	};

	## Use the storage framework to enable persistence of the stored
	## hosts between runs.
	const enable_hosts_persistence = F &redef;

	## The hosts whose existence should be logged and tracked.
	## See :zeek:type:`Host` for possible choices.
	option host_tracking = LOCAL_HOSTS;

	## This requires setting a configuration in local.zeek that sets the
	## Known::enable_hosts_persistence boolean to T, and optionally setting different
	## values in the Known::host_store_backend_options record.

	## Backend to use for storing known hosts data using the storage framework.
	global host_store_backend: opaque of Storage::BackendHandle;

	## The name to use for :zeek:see:`Known::host_store_backend`. This will be used
	## by the backends to differentiate tables/keys. This should be alphanumeric so
	## that it can be used as the table name for the storage framework.
	const host_store_prefix = "zeekknownhosts" &redef;

	## The type of storage backend to open.
	const host_store_backend_type : Storage::Backend = Storage::STORAGE_BACKEND_SQLITE &redef;

	## The options for the host store. This should be redef'd in local.zeek to set
	## connection information for the backend. The options default to a central
	## persistent sqlite database.
	const host_store_backend_options : Storage::BackendOptions = [ $sqlite = [
		$database_path=fmt("%s/known/hosts.sqlite", Cluster::default_store_dir),
		$table_name=Known::host_store_prefix ]] &redef;

	## The expiry interval of new entries in :zeek:see:`Known::host_store_backend`.
	## This also changes the interval at which hosts get logged.
	const host_store_expiry = 1day &redef;

	## The timeout interval to use for operations against
	## :zeek:see:`Known::host_store_backend`.
	option host_store_timeout = 15sec;

	## The set of all known addresses to store for preventing duplicate
	## logging of addresses.  It can also be used from other scripts to
	## inspect if an address has been seen in use.
	## Maintain the list of known hosts for 24 hours so that the existence
	## of each individual address is logged each day.
	##
	## In cluster operation, this set is distributed uniformly across
	## proxy nodes.
	global hosts: set[addr] &create_expire=1day &redef;

	## An event that can be handled to access the :zeek:type:`Known::HostsInfo`
	## record as it is sent on to the logging framework.
	global log_known_hosts: event(rec: HostsInfo);
}

event zeek_init()
	{
	if ( ! Known::enable_hosts_persistence )
		return;

	mkdir(fmt("%s/known", Cluster::default_store_dir));
	local res = Storage::Sync::open_backend(Known::host_store_backend_type, Known::host_store_backend_options, addr, bool);
	if ( res$code == Storage::SUCCESS )
		Known::host_store_backend = res$value;
	else
		Reporter::error(fmt("%s: Failed to open backend connection: %s", Known::host_store_prefix, res$error_str));
	}

event Known::host_found(info: HostsInfo)
	{
	if ( ! Known::enable_hosts_persistence )
		return;

	when [info] ( local put_res = Storage::Async::put(Known::host_store_backend, [$key=info$host, $value=T, $overwrite=F,
	                                                    $expire_time=Known::host_store_expiry]) )
		{
		if ( put_res$code == Storage::SUCCESS )
			Log::write(Known::HOSTS_LOG, info);
		else if ( put_res$code != Storage::KEY_EXISTS )
			Reporter::error(fmt("%s: storage backend failure: %s",
			                    Known::host_store_prefix, put_res$error_str));
		}
	timeout Known::host_store_timeout
		{
		Log::write(Known::HOSTS_LOG, info);
		}
	}

event known_host_add(info: HostsInfo)
	{
	if ( Known::enable_hosts_persistence )
		return;

	if ( info$host in Known::hosts )
		return;

	add Known::hosts[info$host];

	@if ( ! Cluster::is_enabled() ||
	      Cluster::local_node_type() == Cluster::PROXY )
		Log::write(Known::HOSTS_LOG, info);
	@endif
	}

event Cluster::node_up(name: string, id: string)
	{
	if ( Known::enable_hosts_persistence )
		return;

	if ( Cluster::local_node_type() != Cluster::WORKER )
		return;

	# Drop local suppression cache on workers to force HRW key repartitioning.
	clear_table(Known::hosts);
	}

event Cluster::node_down(name: string, id: string)
	{
	if ( Known::enable_hosts_persistence )
		return;

	if ( Cluster::local_node_type() != Cluster::WORKER )
		return;

	# Drop local suppression cache on workers to force HRW key repartitioning.
	clear_table(Known::hosts);
	}

event Known::host_found(info: HostsInfo)
	{
	if ( Known::enable_hosts_persistence )
		return;

	if ( info$host in Known::hosts )
		return;

	Cluster::publish_hrw(Cluster::proxy_pool, info$host, known_host_add, info);
	event known_host_add(info);
	}

event zeek_init() &priority=5
	{
	Log::create_stream(Known::HOSTS_LOG, Log::Stream($columns=HostsInfo, $ev=log_known_hosts, $path="known_hosts", $policy=log_policy_hosts));
	}

event connection_established(c: connection) &priority=5
	{
	if ( c$orig$state != TCP_ESTABLISHED )
		return;

	if ( c$resp$state != TCP_ESTABLISHED )
		return;

	local id = c$id;

	for ( host in set(id$orig_h, id$resp_h) )
		if ( addr_matches_host(host, host_tracking) )
			event Known::host_found(Known::HostsInfo($ts = network_time(), $host = host));
	}
```

**Como importar.** A mãe já faz ping+ARP periódico. Traduza o "1x por dia" para uma tabela de **presença diária**:
1. SQLite (servidor): `CREATE TABLE IF NOT EXISTS rede_presenca_diaria (cliente_id INTEGER, mac TEXT, ip TEXT, dia TEXT, primeira TEXT, ultima TEXT, PRIMARY KEY (cliente_id, mac, dia))`.
2. A cada lote da varredura: `INSERT ... ON CONFLICT(cliente_id, mac, dia) DO UPDATE SET ultima = excluded.ultima, ip = excluded.ip`.
3. Isso dá de graça: gráfico "aparelhos ativos por dia", "visto pela primeira vez em", "não aparece há N dias" (para
   sugerir baixa no patrimônio) — e é muito mais leve que guardar cada varredura.
4. O critério "handshake completo" do Zeek equivale, para nós, a "respondeu ARP ou ping" — não conte IPs que só
   aparecem em DNS reverso.

**Armadilhas:** MAC aleatório de celular cria "aparelho novo" todo dia (ver o item `is_random_mac` no arquivo do
NetAlertX, 13-netalertx.md); use (MAC) como chave, não IP; dia em horário de Brasília (`America/Sao_Paulo`), não UTC.

**Testes:** dois lotes no mesmo dia → 1 linha com `ultima` atualizada; lote no dia seguinte → 2ª linha.

**Esforço:** pequeno.

---

### 4. Serviços conhecidos — "um registro por (IP, porta, protocolo) por dia" (`known-services.zeek`)

**O que faz e como faz.** Para cada conexão cujo **servidor** é local:
- considera "serviço ativo" só se: TCP — o servidor respondeu ao handshake (estado `ESTABLISHED`, `CLOSED`,
  `PARTIAL` ou histórico com `h` = SYN+ACK); UDP — o servidor mandou algo (`UDP_ACTIVE`, configurável); ICMP — nunca;
- ignora `ftp-data` e DNS em que o servidor não respondeu;
- pega os protocolos detectados pelo conteúdo (`c$service`, ex.: `{"http"}`, `{"ssl","http"}`), descartando os que
  começam com "-" (protocolo confirmado e depois violado);
- se nenhum protocolo foi detectado, espera 5 minutos antes de registrar (outra conexão pode identificar o protocolo);
- deduplica por `[host, porta]` → conjunto de serviços, com expiração de 1 dia; registra só os serviços **novos**
  daquela porta.

**Entradas:** conexões; **saídas:** `{ts, host, port_num, port_proto, service}`.

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/policy/protocols/conn/known-services.zeek#L1-L337 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
##! This script logs and tracks active services.  For this script, an active
##! service is defined as an IP address and port of a server for which
##! a TCP handshake (SYN+ACK) is observed, assumed to have been done in the
##! past (started seeing packets mid-connection, but the server is actively
##! sending data), or sent at least one UDP packet.
##! If a protocol name is found/known for service, that will be logged,
##! but services whose names can't be determined are also still logged.

@load base/utils/directions-and-hosts
@load base/frameworks/cluster

@load base/frameworks/storage/async
@load base/frameworks/storage/sync
@load policy/frameworks/storage/backend/sqlite

module Known;

export {
	## The known-services logging stream identifier.
	redef enum Log::ID += { SERVICES_LOG };

	## A default logging policy hook for the stream.
	global log_policy_services: Log::PolicyHook;

	## The record type which contains the column fields of the known-services
	## log.
	type ServicesInfo: record {
		## The time at which the service was detected.
		ts:             time            &log;
		## The host address on which the service is running.
		host:           addr            &log;
		## The port number on which the service is running.
		port_num:       port            &log;
		## The transport-layer protocol which the service uses.
		port_proto:     transport_proto &log;
		## A set of protocols that match the service's connection payloads.
		service:        set[string]     &log;
	};

	## Use the storage framework to enable persistence of the stored
	## services between runs.
	const enable_services_persistence = F &redef;

	## Require UDP server to respond before considering it an "active service".
	option service_udp_requires_response = T;

	## The hosts whose services should be tracked and logged.
	## See :zeek:type:`Host` for possible choices.
	option service_tracking = LOCAL_HOSTS;

	type AddrPortServTriplet: record {
		host: addr;
		p: port;
		serv: string;
	};

	## Storage configuration for storage framework stores

	## This requires setting a configuration in local.zeek that sets the
	## Known::enable_services_persistence boolean to T, and optionally setting different values
	## in the Known::service_store_backend_options record.

	## Backend to use for storing known services data using the storage framework.
	global service_store_backend: opaque of Storage::BackendHandle;

	## The name to use for :zeek:see:`Known::service_store_backend`. This will be used
	## by the backends to differentiate tables/keys. This should be alphanumeric so
	## that it can be used as the table name for the storage framework.
	const service_store_prefix = "zeekknownservices" &redef;

	## The type of storage backend to open.
	const service_store_backend_type : Storage::Backend = Storage::STORAGE_BACKEND_SQLITE &redef;

	## The options for the service store. This should be redef'd in local.zeek to set
	## connection information for the backend. The options default to a central
	## persistent sqlite database.
	const service_store_backend_options : Storage::BackendOptions = [ $sqlite = [
		$database_path=fmt("%s/known/services.sqlite", Cluster::default_store_dir),
		$table_name=Known::service_store_prefix ]] &redef;

	## The expiry interval of new entries in :zeek:see:`Known::service_store_backend`.
	## This also changes the interval at which services get logged.
	const service_store_expiry = 1day &redef;

	## The timeout interval to use for operations against
	## :zeek:see:`Known::service_store_backend`.
	option service_store_timeout = 15sec;

	## Tracks the set of daily-detected services for preventing the logging
	## of duplicates, but can also be inspected by other scripts for
	## different purposes.
	##
	## In cluster operation, this table is uniformly distributed across
	## proxy nodes.
	##
	## This table is automatically populated and shouldn't be directly modified.
	global services: table[addr, port] of set[string] &create_expire=1day;

	## Event that can be handled to access the :zeek:type:`Known::ServicesInfo`
	## record as it is sent on to the logging framework.
	global log_known_services: event(rec: ServicesInfo);
}

redef record connection += {
	# This field is to indicate whether or not the processing for detecting
	# and logging the service for this connection is complete.
	known_services_done: bool &default=F;
};

# Check if the triplet (host,port_num,service) is already in Known::services
function check(info: ServicesInfo) : bool
	{
	if ( [info$host, info$port_num] !in Known::services )
		return F;

	for ( s in info$service )
		{
		if ( s !in Known::services[info$host, info$port_num] )
			return F;
		}

	return T;
	}

event zeek_init()
	{
	if ( ! Known::enable_services_persistence )
		return;

	mkdir(fmt("%s/known", Cluster::default_store_dir));
	local res = Storage::Sync::open_backend(Known::service_store_backend_type, Known::service_store_backend_options, Known::AddrPortServTriplet, bool);
	if ( res$code == Storage::SUCCESS )
		Known::service_store_backend = res$value;
	else
		Reporter::error(fmt("%s: Failed to open backend connection: %s", Known::service_store_prefix, res$error_str));
	}

event service_info_commit(info: ServicesInfo)
	{
	if ( ! Known::enable_services_persistence )
		return;

	local tempservs = info$service;

	for ( s in tempservs )
		{
		local key = AddrPortServTriplet($host = info$host, $p = info$port_num, $serv = s);

		when [info, s, key] ( local put_res = Storage::Async::put(Known::service_store_backend, [$key=key, $value=T, $overwrite=F,
		                                                    $expire_time=Known::service_store_expiry]) )
			{
			if ( put_res$code == Storage::SUCCESS )
				{
				info$service = set(s);	# log one service at the time if multiservice
				Log::write(Known::SERVICES_LOG, info);
				}
			else if ( put_res$code != Storage::KEY_EXISTS )
				Reporter::error(fmt("%s: storage backend failure: %s",
				                    Known::service_store_prefix, put_res$error_str));
			}
		timeout Known::service_store_timeout
			{
			Log::write(Known::SERVICES_LOG, info);
			}
		}
	}

event known_service_add(info: ServicesInfo)
	{
	if ( Known::enable_services_persistence )
		return;

	if ( check(info) )
		return;

	if ( [info$host, info$port_num] !in Known::services )
		Known::services[info$host, info$port_num] = set();

	# service to log can be a subset of info$service if some were already seen
	local info_to_log: ServicesInfo;
	info_to_log$ts = info$ts;
	info_to_log$host = info$host;
	info_to_log$port_num = info$port_num;
	info_to_log$port_proto = info$port_proto;
	info_to_log$service = set();

	for ( s in info$service )
		{
		if ( s !in Known::services[info$host, info$port_num] )
			{
			add Known::services[info$host, info$port_num][s];
			add info_to_log$service[s];
			}
		}

	@if ( ! Cluster::is_enabled() || Cluster::local_node_type() == Cluster::PROXY )
	Log::write(Known::SERVICES_LOG, info_to_log);
	@endif
	}

event Cluster::node_up(name: string, id: string)
	{
	if ( Known::enable_services_persistence )
		return;

	if ( Cluster::local_node_type() != Cluster::WORKER )
		return;

	# Drop local suppression cache on workers to force HRW key repartitioning.
	clear_table(Known::services);
	}

event Cluster::node_down(name: string, id: string)
	{
	if ( Known::enable_services_persistence )
		return;

	if ( Cluster::local_node_type() != Cluster::WORKER )
		return;

	# Drop local suppression cache on workers to force HRW key repartitioning.
	clear_table(Known::services);
	}

event service_info_commit(info: ServicesInfo)
	{
	if ( Known::enable_services_persistence )
		return;

	if ( check(info) )
		return;

	local key = cat(info$host, info$port_num);
	Cluster::publish_hrw(Cluster::proxy_pool, key, known_service_add, info);
	event known_service_add(info);
	}

function has_active_service(c: connection): bool
	{
	local proto = get_port_transport_proto(c$id$resp_p);

	switch ( proto ) {
	case tcp:
		# Not a service unless the TCP server did a handshake (SYN+ACK).
		if ( c$resp$state == TCP_ESTABLISHED ||
			 c$resp$state == TCP_CLOSED ||
			 c$resp$state == TCP_PARTIAL ||
		     /h/ in c$history )
			return T;
		return F;
	case udp:
		# Not a service unless UDP server has sent something (or the option
		# to not care about that is set).
		if ( Known::service_udp_requires_response )
			return c$resp$state == UDP_ACTIVE;
		return T;
	case icmp:
		# ICMP is not considered a service.
		return F;
	default:
		# Unknown/other transport not considered a service for now.
		return F;
	}
	}

function known_services_done(c: connection)
	{
	local id = c$id;

	if ( ! addr_matches_host(id$resp_h, service_tracking) )
		return;

	if ( |c$service| == 1 )
		{
		if ( "ftp-data" in c$service )
			# Don't include ftp data sessions.
			return;

		if ( "DNS" in c$service && c$resp$size == 0 )
			# For dns, require that the server talks.
			return;
		}

	if ( ! has_active_service(c) )
		# If we're here during a analyzer_confirmation, it's still premature
		# to declare there's an actual service, so wait for the connection
		# removal to check again (to get more timely reporting we'd have
		# schedule some recurring event to poll for handshake/activity).
		return;

	c$known_services_done = T;

	# Drop services starting with "-" (confirmed-but-then-violated protocol)
	local tempservs: set[string];
		for (s in c$service)
			if ( s[0] != "-" )
				add tempservs[s];

	local info = ServicesInfo($ts = network_time(), $host = id$resp_h,
	                          $port_num = id$resp_p,
	                          $port_proto = get_port_transport_proto(id$resp_p),
	                          $service = tempservs);

	# If no protocol was detected, wait a short time before attempting to log
	# in case a protocol is detected on another connection.
	if ( |c$service| == 0 )
		{
		# Add an empty service so the service loops will work later
		add info$service[""];
		schedule 5min { service_info_commit(info) };
		}
	else
		event service_info_commit(info);
	}

event analyzer_confirmation_info(atype: AllAnalyzers::Tag, info: AnalyzerConfirmationInfo) &priority=-5
	{
	if ( info?$c )
		known_services_done(info$c);
	}

# Handle the connection ending in case no protocol was ever detected.
event connection_state_remove(c: connection) &priority=-5
	{
	if ( c$known_services_done )
		return;

	known_services_done(c);
	}

event zeek_init() &priority=5
	{
	Log::create_stream(Known::SERVICES_LOG, Log::Stream($columns=ServicesInfo,
	                                                    $ev=log_known_services,
	                                                    $path="known_services",
	                                                    $policy=log_policy_services));
	}
```

**Como importar.** A "varredura completa" da mãe já produz (IP, porta TCP, título HTTP). Faltam duas coisas que o
Zeek ensina:
1. **Histórico com deduplicação diária** — tabela `rede_servico_visto (cliente_id, mac, porta, proto, servico, primeira, ultima)` com chave (cliente, mac, porta, proto). Quando aparece uma linha **nova** (porta que nunca esteve aberta naquele aparelho) → evento "serviço novo na rede: 192.168.0.20 abriu a porta 3389 (RDP)". Isso é o "histórico de mudanças da rede" que o contexto diz que falta.
2. **Nome do serviço pelo conteúdo, não pela porta**: ao conectar, leia os primeiros bytes (banner) — `SSH-2.0-` → ssh,
   `220 ` → ftp/smtp, `HTTP/` → http, handshake TLS → ssl (e então tente HTTP por cima) — e grave o conjunto, como o `c$service`.
3. Regra UDP: só conte UDP se houve resposta (ex.: SNMP respondeu, DNS respondeu) — igual a `service_udp_requires_response = T`.

**Armadilhas:** varredura completa é opcional e pesada: a "porta sumiu" só vale entre duas varreduras completas;
não gere "serviço encerrado" a partir de varredura rápida. Firewalls do Windows mudam de perfil (domínio/público) e
"abrem/fecham" portas — agrupe eventos por aparelho num único aviso.

**Testes:** duas varreduras iguais → nenhum evento; a 2ª com porta 3389 a mais → 1 evento; repetir no dia seguinte
→ sem novo evento (já é conhecido).

**Esforço:** pequeno a médio.

---

### 5. Software: interpretar versão, detectar versão vulnerável e mudança de versão (`software/main.zeek`, `vulnerable.zeek`, `version-changes.zeek`)

**O que faz e como faz.**
- `Software::parse(texto)`: transforma um banner (`"Apache/2.4.58 (Ubuntu)"`, `"OpenSSH_8.9p1"`, `"MSFT 5.0"`) em
  `nome` + `Version{major, minor, minor2, minor3, addl}`. Divide no primeiro trecho numérico (`[0-9\-\._, ]{2,}`),
  limpa separadores (`/ - _ v (`), separa os números por `- . _ , [ ( {`, e o que sobra vira `addl` (ex.: `p1`,
  `beta42`, `Ubuntu`). Navegadores (`Mozilla/...`) têm parser próprio (não copiado: não é útil para nós).
- `cmp_versions(v1, v2)`: compara campo a campo (major → minor → minor2 → minor3); campo ausente é **menor** que
  presente; empate numérico compara `addl` como texto. Devolve -1/0/1.
- `Software::register`: por host e por nome guarda o conjunto de versões vistas e a última; se o nome já existia com
  outra versão, dispara `Software::version_change(antiga, nova)`; limite de 20 versões por nome (depois recomeça).
- `vulnerable.zeek`: tabela `nome → conjunto de faixas {min opcional, max obrigatório}`; se `min <= versão <= max`
  → `Vulnerable_Version`. As faixas podem ser atualizadas por **DNS TXT** (`1.<zona>`, `2.<zona>`... cada TXT =
  `nome<TAB>min=x.y<TAB>max=z.w`), relido a cada hora.
- `version-changes.zeek`: se o nome está em `interesting_version_changes`, mudança de versão → `Software_Version_Change`.

**Entradas:** `Software::Info{host, nome, versão ou texto cru}`. **Saídas:** avisos de vulnerável e de mudança.

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/base/frameworks/software/main.zeek#L13-L158 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
export {
	## The software logging stream identifier.
	redef enum Log::ID += { LOG };

	## A default logging policy hook for the stream.
	global log_policy: Log::PolicyHook;

	## Scripts detecting new types of software need to redef this enum to add
	## their own specific software types which would then be used when they
	## create :zeek:type:`Software::Info` records.
	type Type: enum {
		## A placeholder type for when the type of software is not known.
		UNKNOWN,
	};

	## A structure to represent the numeric version of software.
	type Version: record {
		## Major version number.
		major:  count  &optional;
		## Minor version number.
		minor:  count  &optional;
		## Minor subversion number.
		minor2: count  &optional;
		## Minor updates number.
		minor3: count  &optional;
		## Additional version string (e.g. "beta42").
		addl:   string &optional;
	} &log;

	## The record type that is used for representing and logging software.
	type Info: record {
		## The time at which the software was detected.
		ts:               time &log &optional;
		## The IP address detected running the software.
		host:             addr &log;
		## The port on which the software is running. Only sensible for
		## server software.
		host_p:           port &log &optional;
		## The type of software detected (e.g. :zeek:enum:`HTTP::SERVER`).
		software_type:    Type &log &default=UNKNOWN;
		## Name of the software (e.g. Apache).
		name:             string &log &optional;
		## Version of the software.
		version:          Version &log &optional;
		## The full unparsed version string found because the version
		## parsing doesn't always work reliably in all cases and this
		## acts as a fallback in the logs.
		unparsed_version: string &log &optional;

		## This can indicate that this software being detected should
		## definitely be sent onward to the logging framework.  By
		## default, only software that is "interesting" due to a change
		## in version or it being currently unknown is sent to the
		## logging framework.  This can be set to T to force the record
		## to be sent to the logging framework if some amount of this
		## tracking needs to happen in a specific way to the software.
		force_log:        bool &default=F;
	};

	## Hosts whose software should be detected and tracked.
	## Choices are: LOCAL_HOSTS, REMOTE_HOSTS, ALL_HOSTS, NO_HOSTS.
	option asset_tracking = LOCAL_HOSTS;

	## The framework maintains per-node caches that map unparsed version
	## strings to :zeek:type:`Software::Version` instances. This is its
	## expiration interval.
	const parse_cache_interval = 65secs &redef;

	## The framework maintains a redundancy cache in each worker that
	## deduplicates their version reporting in :zeek:see:`Software::found`.
	## This is its expiration interval. Setting to 0secs disables this cache.
	const found_cache_interval = 10mins &redef;

	## For each software, each proxy maintains a per-host deduplication
	## cache of known versions that refreshes daily. This setting caps the
	## size of each of these caches. Exceeding the cap leads to a reset of
	## the cache, and to redundant software.log writes. 0 disables the cap.
	const max_software_cache_size = 20 &redef;

	## Other scripts should call this function when they detect software.
	##
	## id: The connection id where the software was discovered.
	##
	## info: A record representing the software discovered.
	##
	## Returns: T if the software was logged, F otherwise.
	global found: function(id: conn_id, info: Info): bool;

	## Compare two version records.
	##
	## Returns:  -1 for v1 < v2, 0 for v1 == v2, 1 for v1 > v2.
	##           If the numerical version numbers match, the *addl* string
	##           is compared lexicographically.
	global cmp_versions: function(v1: Version, v2: Version): int;

	## Sometimes software will expose itself on the network with
	## slight naming variations.  This table provides a mechanism
	## for a piece of software to be renamed to a single name
	## even if it exposes itself with an alternate name.  The
	## yielded string is the name that will be logged and generally
	## used for everything.
	global alternate_names: table[string] of string = {
		["Flash Player"] = "Flash",
	} &default=function(a: string): string { return a; };


	## Type to represent a set of software versions of the same name,
	## tracking the most recent version explicitly.
	type Set: record {
		## Set of version strings, unparsed when available (for full
		## detail) or based on a :zeek:see:`Software::Version` record.
		versions: set[string];
		## The most recent software info record for this set.
		last: Info &optional;
	};

	## Type to represent a collection of :zeek:type:`Software::Info` records.
	## It's indexed with the name of a piece of software such as "Firefox"
	## and it yields a :zeek:type:`Software::Set` with specific versions
	## of the software.
	type SoftwareSets: table[string] of Set;

	## The set of software associated with an address.  Data expires from
	## this table after one day by default so that a detected piece of
	## software will be logged once each day.  In a cluster, this table is
	## uniformly distributed among proxy nodes.
	global tracked_software: table[addr] of SoftwareSets &create_expire=1day;

	## This event can be handled to access the :zeek:type:`Software::Info`
	## record as it is sent on to the logging framework.
	global log_software: event(rec: Info);

	## This event can be handled to access software information whenever it's
	## version is found to have changed.
	global version_change: event(old: Info, new: Info);

	## This event is raised when software is about to be registered for
	## tracking in :zeek:see:`Software::tracked_software`.
	global register: event(info: Info);
}

type Description: record {
	name:             string;
	version:          Version;
	unparsed_version: string;
};
```

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/base/frameworks/software/main.zeek#L160-L278 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
# Defining this here because of a circular dependency between two functions.
global parse_mozilla: function(unparsed_version: string): Description;

# Don't even try to understand this now, just make sure the tests are
# working.
function parse(unparsed_version: string): Description
	{
	local software_name = "<parse error>";
	local v: Version;

	# Parse browser-alike versions separately
	if ( /^(Mozilla|Opera)\/[0-9]+\./ in unparsed_version )
		{
		return parse_mozilla(unparsed_version);
		}
	else if ( /A\/[0-9\.]*\/Google\/Pixel/ in unparsed_version )
		{
		software_name = "Android (Google Pixel)";
		local parts = split_string_all(unparsed_version, /\//);
		if ( 2 in parts )
			{
			local vs = parts[2];

			if ( "." in vs )
				v = parse(vs)$version;
			else
				v = Version($major=extract_count(vs));

			return Description($version=v, $unparsed_version=unparsed_version, $name=software_name);
			}
		}
	else
		{
		# The regular expression should match the complete version number
		# and software name.
		local clean_unparsed_version = gsub(unparsed_version, /\\x/, "%");
		clean_unparsed_version = unescape_URI(clean_unparsed_version);
		local version_parts = split_string_n(clean_unparsed_version, /([\/\-_]|( [\(v]+))?[0-9\-\._, ]{2,}/, T, 1);
		if ( 0 in version_parts )
			{
			# Remove any bits of junk at end of first part.
			if ( /([\/\-_]|( [\(v]+))$/ in version_parts[0] )
				version_parts[0] = strip(sub(version_parts[0], /([\/\-_]|( [\(v]+))/, ""));

			if ( /^\(/ in version_parts[0] )
				software_name = strip(sub(version_parts[0], /\(/, ""));
			else
				software_name = strip(version_parts[0]);
			}
		if ( |version_parts| >= 2 )
			{
			# Remove the name/version separator if it's left at the beginning
			# of the version number from the previous split_all.
			local sv = strip(version_parts[1]);
			if ( /^[\/\-\._v\(]/ in sv )
				sv = strip(sub(sv, /^[\/\-\._v\(]/, ""));

			local version_numbers = split_string_n(sv, /[\-\._,\[\(\{ ]/, F, 3);
			if ( 4 in version_numbers && version_numbers[4] != "" )
				v$addl = strip(version_numbers[4]);
			else if ( 2 in version_parts && version_parts[2] != "" &&
			          version_parts[2] != ")" )
				{
				if ( /^[[:blank:]]*\([a-zA-Z0-9\-\._[:blank:]]*\)/ in version_parts[2] )
					{
					v$addl = split_string_n(version_parts[2], /[\(\)]/, F, 2)[1];
					}
				else
					{
					local vp = split_string_n(version_parts[2], /[\-\._,;\[\]\(\)\{\} ]/, F, 3);
					if ( |vp| >= 1 && vp[0] != "" )
						{
						v$addl = strip(vp[0]);
						}
					else if ( |vp| >= 2 && vp[1] != "" )
						{
						v$addl = strip(vp[1]);
						}
					else if ( |vp| >= 3 && vp[2] != "" )
						{
						v$addl = strip(vp[2]);
						}
					else
						{
						v$addl = strip(version_parts[2]);
						}

					}
				}

			if ( 3 in version_numbers && version_numbers[3] != "" )
				v$minor3 = extract_count(version_numbers[3]);
			if ( 2 in version_numbers && version_numbers[2] != "" )
				v$minor2 = extract_count(version_numbers[2]);
			if ( 1 in version_numbers && version_numbers[1] != "" )
				v$minor = extract_count(version_numbers[1]);
			if ( 0 in version_numbers && version_numbers[0] != "" )
				v$major = extract_count(version_numbers[0]);
			}
		}

	return Description($version=v, $unparsed_version=unparsed_version, $name=alternate_names[software_name]);
	}

# A cache for the proxies that stores the result of parsing unparsed_version.
global parse_cache: table[string] of Description;
# A suppression cache for the workers to prevent sending the same information to the proxies multiple times.
global found_cache: set[Info];

# Call parse, but cache results in the parse_cache table
function parse_with_cache(unparsed_version: string): Description
	{
	if (unparsed_version in parse_cache)
		return parse_cache[unparsed_version];

	local res = parse(unparsed_version);
	parse_cache[unparsed_version] = res;
	return res;
	}
```

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/base/frameworks/software/main.zeek#L405-L625 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
function cmp_versions(v1: Version, v2: Version): int
	{
	if ( v1?$major && v2?$major )
		{
		if ( v1$major < v2$major )
			return -1;
		if ( v1$major > v2$major )
			return 1;
		}
	else
		{
		if ( !v1?$major && !v2?$major )
			{ }
		else
			return v1?$major ? 1 : -1;
		}

	if ( v1?$minor && v2?$minor )
		{
		if ( v1$minor < v2$minor )
			return -1;
		if ( v1$minor > v2$minor )
			return 1;
		}
	else
		{
		if ( !v1?$minor && !v2?$minor )
			{ }
		else
			return v1?$minor ? 1 : -1;
		}

	if ( v1?$minor2 && v2?$minor2 )
		{
		if ( v1$minor2 < v2$minor2 )
			return -1;
		if ( v1$minor2 > v2$minor2 )
			return 1;
		}
	else
		{
		if ( !v1?$minor2 && !v2?$minor2 )
			{ }
		else
			return v1?$minor2 ? 1 : -1;
		}

	if ( v1?$minor3 && v2?$minor3 )
		{
		if ( v1$minor3 < v2$minor3 )
			return -1;
		if ( v1$minor3 > v2$minor3 )
			return 1;
		}
	else
		{
		if ( !v1?$minor3 && !v2?$minor3 )
			{ }
		else
			return v1?$minor3 ? 1 : -1;
		}

	if ( v1?$addl && v2?$addl )
		{
		return strcmp(v1$addl, v2$addl);
		}
	else
		{
		if ( !v1?$addl && !v2?$addl )
			return 0;
		else
			return v1?$addl ? 1 : -1;
		}

	# A catcher return that should never be reached...hopefully
	return 0;
	}

# Convert a version into a string "a.b.c-x".  Marked "&is_used" because
# while the base scripts don't call it, the optional policy/ scripts do.
function software_fmt_version(v: Version): string &is_used
	{
	return fmt("%s%s%s%s%s",
	           v?$major ? fmt("%d", v$major) : "0",
	           v?$minor ? fmt(".%d", v$minor) : "",
	           v?$minor2 ? fmt(".%d", v$minor2) : "",
	           v?$minor3 ? fmt(".%d", v$minor3) : "",
	           v?$addl ? fmt("-%s", v$addl) : "");
	}

# Like software_fmt_version(), but preferably returns the unparsed
# version string when available. Falls back to the parsed one otherwise,
# and the empty string in the (unlikely) case that both fail.
function software_fmt_unparsed_version(i: Info): string
	{
	if ( i?$unparsed_version )
		return i$unparsed_version;
	if ( i?$version )
		return software_fmt_version(i$version);

	# This isn't supposed to happen because Software::found() already checks
	# for the presence of at least once of those fields. We do this just for
	# robustness.
	Reporter::error("Software::Info record has neither version nor unparsed_version");
	return "<unknown>";
	}

# Convert a software into a string "name a.b.cx".  Same as above re "&is_used".
function software_fmt(i: Info): string &is_used
	{
	return fmt("%s %s", i$name, software_fmt_version(i$version));
	}

function software_in_sets(info: Info, ss: SoftwareSets): bool
	{
	if ( info$name in ss && software_fmt_unparsed_version(info) in ss[info$name]$versions )
		return T;

	return F;
	}

# Parse unparsed_version if needed before raising register event
# This is used to maintain the behavior of the exported Software::register
# event that expects a pre-parsed 'name' field.
event Software::new(info: Info)
	{
	if ( ! info?$version )
		{
		local sw = parse_with_cache(info$unparsed_version);
		info$unparsed_version = sw$unparsed_version;
		info$name = sw$name;
		info$version = sw$version;
		}

	event Software::register(info);
	}

event Software::register(info: Info)
	{
	local ss: SoftwareSets;

	if ( info$host in tracked_software )
		ss = tracked_software[info$host];
	else
		ss = tracked_software[info$host] = SoftwareSets();

	# Software already registered for this host?  We don't want to endlessly
	# log the same thing, unless we're explicitly asked to do so.
	if ( software_in_sets(info, ss) )
		{
		if ( ! info$force_log )
			return;
		}
	else
		{
		if ( info$name !in ss )
			ss[info$name] = Set();
		else
			event Software::version_change(ss[info$name]$last, info);

		add ss[info$name]$versions[software_fmt_unparsed_version(info)];
		ss[info$name]$last = info;

		# If the set just got too large, simply start over with the
		# newest version. We currently lack a good way to track a set
		# and its newest/oldest members.
		if ( max_software_cache_size > 0 && |ss[info$name]$versions| > max_software_cache_size )
			ss[info$name]$versions = {software_fmt_unparsed_version(info)};
		}

	Log::write(Software::LOG, info);
	}

function found(id: conn_id, info: Info): bool
	{
	if ( ! info$force_log && ! addr_matches_host(info$host, asset_tracking) )
		return F;

	# This assumes that callers do not fill in info$ts, none of the current callers do.
	if ( found_cache_interval > 0secs )
		{
		if ( info in found_cache )
			return T;
		add found_cache[info];
		}

	if ( ! info?$ts )
		info$ts = network_time();

	if ( info?$version )
		{
		if ( ! info?$name )
			{
			Reporter::error("Required field name not present in Software::found");
			return F;
			}
		}
	else if ( ! info?$unparsed_version )
		{
		Reporter::error("No unparsed version string present in Info record with version in Software::found");
		return F;
		}

	@if ( Cluster::is_enabled() )
		Cluster::publish_hrw(Cluster::proxy_pool, info$host, Software::new, info);
	@else
		event Software::new(info);
	@endif

	return T;
	}

event zeek_init() &priority=5
	{
	parse_cache = table() &read_expire=parse_cache_interval;

	if ( found_cache_interval > 0secs )
		found_cache = set() &create_expire=found_cache_interval;

	Log::create_stream(Software::LOG, Log::Stream($columns=Info, $ev=log_software, $path="software", $policy=log_policy));
	}
```

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/policy/frameworks/software/vulnerable.zeek#L1-L146 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
##! Provides a variable to define vulnerable versions of software and if
##! a version of that software is as old or older than the defined version a
##! notice will be generated.

@load base/frameworks/control
@load base/frameworks/notice
@load base/frameworks/software

module Software;

export {
	redef enum Notice::Type += {
		## Indicates that a vulnerable version of software was detected.
		Vulnerable_Version,
	};

	type VulnerableVersionRange: record {
		## The minimal version of a vulnerable version range.  This
		## field can be undefined if all previous versions of a piece
		## of software are vulnerable.
		min:  Software::Version &optional;
		## The maximum vulnerable version.  This field is deliberately
		## not optional because a maximum vulnerable version must
		## always be defined.  This assumption may become incorrect
		## if all future versions of some software are to be considered
		## vulnerable. :)
		max:  Software::Version;
	};

	## The DNS zone where runtime vulnerable software updates will
	## be loaded from.
	option vulnerable_versions_update_endpoint = "";

	## The interval at which vulnerable versions should grab updates
	## over DNS.
	option vulnerable_versions_update_interval = 1hr;

	## This is a table of software versions indexed by the name of the
	## software and a set of version ranges that are declared to be
	## vulnerable for that software.
	const vulnerable_versions: table[string] of set[VulnerableVersionRange] = table() &redef;
}

global internal_vulnerable_versions: table[string] of set[VulnerableVersionRange] = table();

function decode_vulnerable_version_range(vuln_sw: string): VulnerableVersionRange
	{
	# Create a max value with a dunce value only because the $max field
	# is not optional.
	local vvr = Software::VulnerableVersionRange($max=Software::Version($major=0));

	if ( /max=/ !in vuln_sw )
		{
		Reporter::warning(fmt("The vulnerable software detection script encountered a version with no max value (which is required). %s", vuln_sw));
		return vvr;
		}

	local versions = split_string1(vuln_sw, /\x09/);

	for ( i in versions )
		{
		local field_and_ver = split_string1(versions[i], /=/);
		if ( |field_and_ver| != 2 )
			return vvr; #failure!

		local ver = Software::parse(field_and_ver[1])$version;
		if ( field_and_ver[0] == "min" )
			vvr$min = ver;
		else if ( field_and_ver[0] == "max" )
			vvr$max = ver;
		}

		return vvr;
	}

event grab_vulnerable_versions(i: count)
	{
	if ( vulnerable_versions_update_endpoint == "" )
		{
		# Reschedule this event in case the user updates the setting at runtime.
		schedule vulnerable_versions_update_interval { grab_vulnerable_versions(1) };
		return;
		}

	when [i] ( local result = lookup_hostname_txt(cat(i,".",vulnerable_versions_update_endpoint)) )
		{
		local parts = split_string1(result, /\x09/);
		if ( |parts| != 2 ) #failure or end of list!
			{
			schedule vulnerable_versions_update_interval { grab_vulnerable_versions(1) };
			return;
			}

		local sw = parts[0];
		local vvr = decode_vulnerable_version_range(parts[1]);
		if ( sw !in internal_vulnerable_versions )
			internal_vulnerable_versions[sw] = set();
		add internal_vulnerable_versions[sw][vvr];

		event grab_vulnerable_versions(i+1);
		}
	timeout 5secs
		{
		# In case a lookup fails, try starting over in one minute.
		schedule 1min { grab_vulnerable_versions(1) };
		}
	}

function update_vulnerable_sw()
	{
	internal_vulnerable_versions = table();

	# Copy the const vulnerable versions into the global modifiable one.
	for ( sw, vuln_range_set in vulnerable_versions )
		internal_vulnerable_versions[sw] = vuln_range_set;

	event grab_vulnerable_versions(1);
	}

event zeek_init() &priority=3
	{
	update_vulnerable_sw();
	}

event Control::configuration_update() &priority=3
	{
	update_vulnerable_sw();
	}

event log_software(rec: Info)
	{
	if ( rec$name !in internal_vulnerable_versions )
		return;

	for ( version_range in internal_vulnerable_versions[rec$name] )
		{
		if ( cmp_versions(rec$version, version_range$max) <= 0 &&
			 (!version_range?$min || cmp_versions(rec$version, version_range$min) >= 0) )
			{
			# The software is inside a vulnerable version range.
			NOTICE(Notice::Info($note=Vulnerable_Version, $src=rec$host,
			                    $msg=fmt("%s is running %s which is vulnerable.", rec$host, software_fmt(rec)),
			                    $sub=software_fmt(rec)));
			}
		}
	}
```

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/policy/frameworks/software/version-changes.zeek#L1-L37 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
##! Provides the possibility to define software names that are interesting to
##! watch for changes.  A notice is generated if software versions change on a
##! host.

@load base/frameworks/notice
@load base/frameworks/software

module Software;

export {
	redef enum Notice::Type += {
		## For certain software, a version changing may matter.  In that
		## case, this notice will be generated.  Software that matters
		## if the version changes can be configured with the
		## :zeek:id:`Software::interesting_version_changes` variable.
		Software_Version_Change,
	};

	## Some software is more interesting when the version changes and this
	## is a set of all software that should raise a notice when a different
	## version is seen on a host.
	option interesting_version_changes: set[string] = {};
}

event Software::version_change(old: Software::Info, new: Software::Info)
	{
	if ( old$name !in interesting_version_changes )
		return;

	local msg = fmt("%.6f %s '%s' version changed from %s to %s",
	                network_time(), old$software_type, old$name,
	                software_fmt_version(old$version),
	                software_fmt_version(new$version));

	NOTICE(Notice::Info($note=Software_Version_Change, $src=new$host,
	                    $msg=msg, $sub=software_fmt(new)));
	}
```

**Como importar para o Patrimônio.** O PMon **já envia o inventário de software** de cada PC (nome + versão do
registro do Windows / dpkg). Então:
1. **Normalizar a versão**: em Node, porte `cmp_versions` (são 4 comparações numéricas + texto) e um `parse` simplificado
   (o inventário já vem com nome e versão separados; o `parse` completo só é necessário para banners de rede — SSH,
   HTTP `Server:` da varredura da mãe). Esboço nosso (tradução da lógica acima):
   ```js
   // Tradução para JS de cmp_versions (Zeek, BSD-3-Clause — ver licencas/12-zeek-LICENSE.txt)
   function partesVersao(s) {
     const m = String(s).trim().match(/^v?(\d+)(?:[._-](\d+))?(?:[._-](\d+))?(?:[._-](\d+))?[-._ ]?(.*)$/);
     if (!m) return { addl: String(s) };
     const n = (x) => (x === undefined ? undefined : Number(x));
     return { major: n(m[1]), minor: n(m[2]), minor2: n(m[3]), minor3: n(m[4]), addl: m[5] || undefined };
   }
   function cmpVersoes(a, b) {
     for (const k of ['major', 'minor', 'minor2', 'minor3']) {
       const ta = a[k] !== undefined, tb = b[k] !== undefined;
       if (ta && tb) { if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1; }
       else if (ta !== tb) return ta ? 1 : -1;
     }
     if (a.addl !== undefined && b.addl !== undefined) return a.addl < b.addl ? -1 : a.addl > b.addl ? 1 : 0;
     return a.addl === b.addl ? 0 : (a.addl !== undefined ? 1 : -1);
   }
   ```
2. **Faixas vulneráveis**: tabela `software_vulneravel (nome_normalizado, versao_min, versao_max, motivo, link)`
   mantida pelo Augusto (ex.: "AnyDesk ≤ 7.0.14", "WinRAR < 7.00", "7-Zip < 24.07", "Java 8 < 8u401"). Checagem
   no recebimento do inventário: `(!min || cmp(v,min) >= 0) && cmp(v,max) <= 0` → evento "software vulnerável" no PC.
   Não use o mecanismo DNS TXT do Zeek; uma tela de cadastro (ou import de CSV) é mais simples.
3. **Mudança de versão**: ao receber o inventário, compare com o anterior do mesmo PC: versão diferente de um
   software da lista "interessantes" (navegadores, antivírus, AnyDesk/RustDesk, Office, ERP do cliente) → evento
   "Chrome atualizou de 130 para 131" (informativo) ou, se a nova versão é **menor**, "versão regrediu" (alerta: possível
   reinstalação de instalador antigo). Isso também alimenta o relatório mensal.
4. Mantenha a regra "campo ausente < presente": `10.0` < `10.0.1`.

**Armadilhas:** versões do Windows Installer têm formatos estranhos (`24.07.00.0`, `1.2.3 build 456`, `2024.10`);
versões de Java são `8.0.4010.10`; teste com uma amostra real do banco antes de ligar alertas. Compare **nomes
normalizados** (minúsculas, sem "(x64)", sem versão no nome: "Mozilla Firefox (x64 pt-BR)" → "mozilla firefox").

**Testes:** tabela de pares (`1.2` < `1.2.1`, `1.10` > `1.9`, `2.0beta` vs `2.0`, `8.9p1` vs `8.9`), faixa só com max,
faixa com min e max, inventário com regressão de versão.

**Esforço:** pequeno (comparação) + médio (cadastro de faixas e tela).

---

### 6. Força bruta de SSH (`ssh/detect-bruteforcing.zeek`) — e o padrão SumStats por trás

**O que faz e como faz.** Cada `ssh_auth_failed` (o analisador SSH do Zeek deduz pelo tamanho/ordem dos pacotes se o
login falhou) vira uma observação no fluxo `ssh.login.failure` com **chave = IP de origem** e amostra = IP do servidor.
O SumStats soma as observações numa janela de **30 minutos** (`guessing_timeout`); quando a soma passa de **30**
(`password_guesses_limit`) dispara `Password_Guessing` uma vez, listando até 5 servidores amostrados. Pares
(sub-rede origem → sub-rede destino) em `ignore_guessers` são ignorados (ex.: o próprio monitoramento). Login com
sucesso é registrado no framework Intel (para cruzar com listas de IPs maus).

**Entradas:** falhas de autenticação por (origem, destino). **Saídas:** aviso "X parece estar adivinhando senhas
SSH (visto em N conexões)".

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/policy/protocols/ssh/detect-bruteforcing.zeek#L1-L91 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
##! Detect hosts which are doing password guessing attacks and/or password
##! bruteforcing over SSH.

@load base/protocols/ssh
@load base/frameworks/sumstats
@load base/frameworks/notice
@load base/frameworks/intel

module SSH;

export {
	redef enum Notice::Type += {
		## Indicates that a host has been identified as crossing the
		## :zeek:id:`SSH::password_guesses_limit` threshold with
		## failed logins.
		Password_Guessing,
		## Indicates that a host previously identified as a "password
		## guesser" has now had a successful login
		## attempt. This is not currently implemented.
		Login_By_Password_Guesser,
	};

	redef enum Intel::Where += {
		## An indicator of the login for the intel framework.
		SSH::SUCCESSFUL_LOGIN,
	};

	## The number of failed SSH connections before a host is designated as
	## guessing passwords.
	const password_guesses_limit: double = 30 &redef;

	## The amount of time to remember presumed non-successful logins to
	## build a model of a password guesser.
	const guessing_timeout = 30 mins &redef;

	## This value can be used to exclude hosts or entire networks from being
	## tracked as potential "guessers". The index represents
	## client subnets and the yield value represents server subnets.
	const ignore_guessers: table[subnet] of subnet &redef;
}

event zeek_init()
	{
	local r1 = SumStats::Reducer($stream="ssh.login.failure", $apply=set(SumStats::SUM, SumStats::SAMPLE), $num_samples=5);
	SumStats::create(SumStats::SumStat(
		$name="detect-ssh-bruteforcing",
		$epoch=guessing_timeout,
		$reducers=set(r1),
		$threshold_val(key: SumStats::Key, result: SumStats::Result) =
			{
			return result["ssh.login.failure"]$sum;
			},
		$threshold=password_guesses_limit,
		$threshold_crossed(key: SumStats::Key, result: SumStats::Result) =
			{
			local r = result["ssh.login.failure"];
			local sub_msg = fmt("Sampled servers: ");
			local samples = r$samples;
			for ( i in samples )
				{
				if ( samples[i]?$str )
					sub_msg = fmt("%s%s %s", sub_msg, i==0 ? "":",", samples[i]$str);
				}
			# Generate the notice.
			NOTICE(Notice::Info($note=Password_Guessing,
			                    $msg=fmt("%s appears to be guessing SSH passwords (seen in %d connections).", key$host, r$num),
			                    $sub=sub_msg,
			                    $src=key$host,
			                    $identifier=cat(key$host)));
			}));
	}

event ssh_auth_successful(c: connection, auth_method_none: bool)
	{
	local id = c$id;

	Intel::seen(Intel::Seen($host=id$orig_h,
	                        $conn=c,
	                        $where=SSH::SUCCESSFUL_LOGIN));
	}

event ssh_auth_failed(c: connection)
	{
	local id = c$id;

	# Add data to the FAILED_LOGIN metric unless this connection should
	# be ignored.
	if ( ! (id$orig_h in ignore_guessers &&
	        id$resp_h in ignore_guessers[id$orig_h]) )
		SumStats::observe("ssh.login.failure", SumStats::Key($host=id$orig_h), SumStats::Observation($str=cat(id$resp_h)));
	}
```

**Como importar.** O Patrimônio não vê SSH na rede, mas o **agente vê os logs de login** do próprio PC/servidor:
1. **Windows (PMon, Go):** ler o log Security, evento **4625** (falha de logon; campos `IpAddress`, `TargetUserName`,
   `LogonType` 3 = rede, 10 = RDP) e **4624** (sucesso). Usar `wevtapi` (`EvtQuery` com XPath
   `*[System[(EventID=4625) and TimeCreated[timediff(@SystemTime) <= 1800000]]]`) — requer o serviço rodando como
   SYSTEM (o PMon já roda). Também RDP: evento 4625 com LogonType 10; e `Microsoft-Windows-RemoteDesktopServices-RdpCoreTS/Operational` 140 (falha antes do logon).
2. **Linux:** `journalctl -u ssh -u sshd --since "-30min" -o json` e procurar "Failed password" / "Invalid user"
   (ou `/var/log/auth.log`).
3. **Janela e limiar como o SumStats:** janela fixa ("epoch") de 30 min por chave = IP de origem; soma ≥ 30 → 1 evento
   por janela (`identifier = ip`). No agente, um `map[string]*contador{inicio time.Time; n int; amostras []string}`;
   quando `agora - inicio > 30min`, zera. Mande só o resumo ("10.0.0.7: 47 falhas em 30 min, usuários: admin, administrador").
4. **Sucesso depois de muitas falhas** (o `Login_By_Password_Guesser` que o Zeek declara mas não implementa): se chegar
   um 4624 do mesmo IP dentro da janela em que houve limiar → alerta **crítico** (senha provavelmente descoberta).
5. Lista de exceções por cliente (IP do scanner de vulnerabilidade, do próprio Zima).

**Armadilhas:** em rede com NLA o IP às vezes vem `-`; contas de serviço com senha antiga geram dezenas de 4625
legítimos (agrupe também por usuário); o log Security pode ter retenção pequena — leia incrementalmente pelo
`EventRecordID`, não por tempo.

**Testes:** gerar 31 falhas sintéticas em 10 min → 1 evento; 29 → nenhum; 31 espalhadas em 2 h → nenhum; falhas +
sucesso → crítico.

**Esforço:** médio (leitura do Event Log no Go é o trabalho maior).

---

### 7. Software do cliente/servidor DHCP pela opção 60 (`dhcp/software.zeek`)

**O que faz e como faz.** Em cada mensagem DHCP agregada, se existe a **opção 60 (Vendor Class Identifier)**: se a
mensagem veio do cliente, grava em `client_software`; se veio do servidor, em `server_software` e já registra como
software do servidor. No fim da transação (`DHCP::log_dhcp`), com o IP atribuído e o IP do servidor conhecidos,
registra o software do **cliente** no IP que ele recebeu (exceto 255.255.255.255) e o do **servidor**. Exemplos reais
de opção 60: `MSFT 5.0` (Windows), `android-dhcp-14`, `dhcpcd-10.0.6:Linux-6.1...`, `udhcp 1.36.1` (Linux embarcado,
câmeras), `HP LaserJet`, `Cisco Systems, Inc. IP Phone`, `PXEClient:Arch:00007`.

**Entradas:** mensagens DHCP (DISCOVER/REQUEST do cliente, OFFER/ACK do servidor). **Saídas:** software por IP.

```zeek
# Origem: https://github.com/zeek/zeek/blob/d57e0fed9d4543749da41ac668a11fb8c34ac4f5/scripts/policy/protocols/dhcp/software.zeek#L1-L65 — Copyright The Regents of the University of California (LBNL/ICSI) e contribuidores do Zeek — Licença BSD-3-Clause (ver licencas/12-zeek-LICENSE.txt)
##! Software identification and extraction for DHCP traffic.

@load base/protocols/dhcp
@load base/frameworks/software

module DHCP;

export {
	redef enum Software::Type += {
		## Identifier for web servers in the software framework.
		DHCP::SERVER,
		## Identifier for web browsers in the software framework.
		DHCP::CLIENT,
	};

	redef record DHCP::Info += {
		## Software reported by the client in the `vendor_class` option.
		client_software: string &log &optional;
		## Software reported by the server in the `vendor_class` option.
		server_software: string &log &optional;
	};
}

event DHCP::aggregate_msgs(ts: time, id: conn_id, uid: string, is_orig: bool, msg: DHCP::Msg, options: DHCP::Options) &priority=5
	{
	if ( options?$vendor_class )
		{
		if ( is_orig )
			log_info$client_software = options$vendor_class;
		else
			{
			log_info$server_software = options$vendor_class;
			Software::found(id, Software::Info($unparsed_version=options$vendor_class,
			                                   $host=id$resp_h,
			                                   $software_type=DHCP::SERVER));
			}
		}
	}

event DHCP::log_dhcp(rec: DHCP::Info)
	{
	if ( rec?$assigned_addr && rec?$server_addr &&
	     (rec?$client_software || rec?$server_software) )
		{
		local id = conn_id($orig_h=rec$assigned_addr,
		                   $orig_p=rec$client_port,
		                   $resp_h=rec$server_addr,
		                   $resp_p=rec$server_port,
		                   $proto=17); # DHCP is typically UDP

		if ( rec?$client_software && rec$assigned_addr != 255.255.255.255 )
			{
			Software::found(id, Software::Info($unparsed_version=rec$client_software,
			                                   $host=rec$assigned_addr, $host_p=id$orig_p,
			                                   $software_type=DHCP::CLIENT));
			}

		if ( rec?$server_software )
			{
			Software::found(id, Software::Info($unparsed_version=rec$server_software,
			                                   $host=rec$server_addr, $host_p=id$resp_p,
			                                   $software_type=DHCP::SERVER));
			}
		}
	}
```

**Como importar.** Ótimo para o **tipo do aparelho** e para **DHCP pirata**:
1. DISCOVER e REQUEST do cliente são enviados em **broadcast** — qualquer máquina do mesmo segmento recebe. A mãe
   (Go) pode escutar UDP/67 em modo passivo: no Linux, `golang.org/x/net/ipv4` + socket em `0.0.0.0:67` com
   `SO_REUSEADDR` não recebe se outro processo (o próprio servidor DHCP) estiver ligado; o caminho robusto é captura
   (`github.com/google/gopacket/pcap` com filtro `udp and (port 67 or port 68)`, licença BSD-3) — requer `CAP_NET_RAW`
   ou Npcap no Windows.
2. Decodificar o pacote BOOTP/DHCP (`github.com/insomniacslk/dhcp/dhcpv4`, BSD-3): opções **60** (vendor class),
   **12** (host name), **55** (lista de parâmetros — é a "impressão digital" DHCP usada por Fingerbank), **61**
   (client id), **81** (FQDN).
3. Gravar no "dispositivo encontrado": `dhcp_vendor_class`, `dhcp_hostname`, `dhcp_param_list`. Regras simples:
   `MSFT 5.0` → Windows; `android-dhcp-*` → Android; `udhcp` + fabricante de câmera no OUI → câmera.
4. **DHCP pirata (rogue)**: se a mãe vê um **OFFER/ACK** cujo `server identifier` (opção 54) não é o servidor DHCP
   cadastrado do cliente → alerta "outro aparelho está distribuindo IP na rede" (roteador doméstico ligado errado é o
   caso clássico de "a internet cai para metade do escritório"). Ver também o plugin `dhcp_servers` do NetAlertX
   (13-netalertx.md), que faz isso **ativamente** mandando um DISCOVER.

**Armadilhas:** em rede com switch gerenciável e "DHCP snooping" a mãe não verá OFFERs de terceiros (é bom sinal);
OFFER pode ser unicast para o MAC do cliente (flag broadcast = 0), então nem sempre a mãe o vê — a sondagem ativa é
mais confiável para o pirata; a passiva é melhor para a opção 60.

**Testes:** pcaps de DHCP (há exemplos públicos no Wireshark wiki) lidos com `pcap.OpenOffline` em teste de unidade
do Go; conferir vendor class e hostname extraídos.

**Esforço:** médio.

## Avisos

- **Não precisa (nem convém) instalar o Zeek no cliente** para aproveitar o que está acima: ele exige porta espelhada
  ou TAP, consome bastante CPU/memória e gera gigabytes de log por dia. A ideia aqui é **portar a lógica**.
- Os blocos copiados são **BSD-3-Clause**: pode-se copiar, adaptar e vender, mantendo o aviso e o texto da licença
  (`licencas/12-zeek-LICENSE.txt`); proibido usar os nomes "University of California", "LBNL", "ICSI" e afins para
  endossar o Patrimônio. "Zeek" é marca do projeto: não usar como nome de recurso do produto.
- O repositório tem **submódulos** (`auxil/spicy`, `auxil/broker`, `auxil/zeekctl`, `auxil/btest`, `auxil/zeek-aux`...)
  com licenças próprias listadas em `COPYING-3rdparty`; eles **não foram baixados nem analisados**.
- Listas de software vulnerável, listas Intel e listas de bloqueio de terceiros (CIF, Team Cymru MHR em
  `detect-MHR.zeek`, listas de SMTP em `smtp/blocklists.zeek`) têm **termos de serviço próprios** — consultas DNS ao
  MHR da Team Cymru, por exemplo, são para uso não comercial; não usar sem ler os termos.
- O analisador SSH do Zeek **deduz** sucesso/falha de login por heurística (o conteúdo é criptografado); a versão
  para o Patrimônio usa o log do sistema operacional, que é exato — não é preciso replicar a heurística.
