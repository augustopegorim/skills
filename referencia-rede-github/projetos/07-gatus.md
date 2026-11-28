# 07 — Gatus (TwiN/gatus)

| Campo | Valor |
|---|---|
| Link | https://github.com/TwiN/gatus |
| Estrelas | ~12.955 (28/11/2026) |
| Commit analisado | `d3d15d0577b9` (22/11/2026) |
| Linguagem | Go (back-end) + Vue (painel) |
| Licença | **Apache-2.0** — permite copiar, modificar e usar comercialmente (inclusive em serviço fechado), desde que se mantenha o aviso de licença/NOTICE e se marque o que foi alterado. |
| Maturidade | Alta: projeto ativo desde 2019, versão v5, muitos colaboradores, imagem Docker muito usada, testes extensos. |

> **Aviso Apache-2.0 (obrigatório ao usar o código abaixo):** ao copiar qualquer trecho para o Patrimônio, mantenha o
> comentário `// Origem: ... Licença Apache-2.0` no arquivo, inclua uma cópia de `licencas/07-gatus-LICENSE.txt` junto
> do código (o projeto **não tem arquivo NOTICE** no commit analisado — se uma versão futura tiver, ele também precisa
> ir junto) e **marque o que foi modificado** (ex.: `// Modificado por Pegorim Serviços em 2026-11: trocado X por Y`).
>
> Dependências citadas: `TwiN/whois` é **MIT** (conferido: https://github.com/TwiN/whois/blob/a8dc626a8972dcc07012b0c1dab50bcdc5bc7440/LICENSE,
> cópia em `licencas/07-gatus-dep-TwiN-whois-LICENSE.txt`); `registrobr/rdap` (cliente RDAP) é **BSD-2-Clause**
> (cópia em `licencas/07-gatus-dep-registrobr-rdap-LICENSE.txt`); `TwiN/gocache` é MIT.

## O que o projeto faz

Gatus é um painel de "saúde" de serviços: a cada intervalo ele **testa ativamente** cada endereço configurado (site HTTP,
porta TCP/UDP, ICMP, DNS, SSH, TLS, STARTTLS, WebSocket, gRPC, SCTP) e avalia **condições** escritas em texto simples,
como `[STATUS] == 200`, `[RESPONSE_TIME] < 500`, `[BODY].status == UP` ou `[CERTIFICATE_EXPIRATION] > 48h`. Cada teste
vira um resultado (sucesso/falha + lista de condições com o valor real ao lado), guardado em memória, SQLite ou Postgres.
Quando um endereço falha N vezes seguidas, um alerta é enviado (mais de 40 canais, incluindo ntfy, Telegram, e-mail,
webhook próprio) e, quando volta a passar M vezes, o alerta é "resolvido". Também aceita **resultados empurrados de fora**
(external endpoints, com token) e **batimento** (heartbeat: alerta se ninguém mandar resultado no prazo), **janelas de
manutenção** (sem alertas), **verificador de conectividade** (não acusa queda se o próprio servidor ficou sem internet),
**selos SVG** (uptime, tempo de resposta, saúde) e uma página de status pública.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Monitor HTTP/HTTPS | GET/POST etc. com cabeçalhos, corpo, GraphQL, mTLS, proxy, OAuth2 client-credentials, IAP do Google | `client/client.go`, `client/config.go`, `config/endpoint/endpoint.go` (`call`) | **sim** (monitor de sites do cliente) |
| Monitor TCP / UDP | conecta (e opcionalmente envia corpo e lê resposta até 1 KB) | `client.CanCreateNetworkConnection` | **sim** |
| Monitor SCTP | conecta via SCTP | `client.CanCreateSCTPConnection` | não |
| Monitor ICMP | ping com pro-bing (privilegiado ou não) | `client.Ping`, `ShouldRunPingerAsPrivileged` | já temos |
| Monitor DNS | consulta tipo A/AAAA/CNAME/MX/NS/PTR/TXT/SRV a um servidor e expõe `[DNS_RCODE]` e `[BODY]` | `client.QueryDNS`, `config/endpoint/dns` | **sim** (testar DNS do cliente) |
| Monitor SSH | banner SSH ou comando remoto com usuário/senha/chave, `[STATUS]` = código de saída | `client.CanCreateSSHConnection`, `CheckSSHBanner`, `ExecuteSSHCommand` | talvez |
| Monitor TLS | handshake TLS, certificado, corpo opcional | `client.CanPerformTLS` | **sim** |
| Monitor STARTTLS | SMTP (porta 25/587) e IMAP (143): sobe para TLS e lê o certificado | `client.CanPerformStartTLS`, `performIMAPStartTLS` | **sim** (servidor de e-mail do cliente) |
| Monitor WebSocket | conecta, envia mensagem, lê resposta | `client.QueryWebSocket` | não |
| Monitor gRPC | health-check gRPC | `client/grpc.go` | não |
| Validade do certificado | `[CERTIFICATE_EXPIRATION]` = NotAfter − agora | `endpoint.go` (`call`) | **sim** |
| Validade do domínio | `[DOMAIN_EXPIRATION]` via RDAP com recuo para WHOIS, cache 72–240 h | `client.GetDomainExpiration`, `rdapQuery` | **sim** |
| Condições em texto | `==`, `!=`, `<`, `<=`, `>`, `>=`, com `len()`, `has()`, `pat()`, `any()`, JSONPath no corpo, durações (`48h`) | `config/endpoint/condition.go`, `placeholder.go`, `jsonpath/`, `pattern/` | **sim** |
| Suites (alfa) | sequência de testes que compartilham contexto (`[CONTEXT]`), ex.: login → usar token | `config/suite`, `watchdog/suite.go` | não (por ora) |
| Alertas | limiar de falhas/sucessos, lembrete mínimo, "enviar ao resolver", descrição, alerta padrão por provedor | `alerting/`, `watchdog/alerting.go` | **sim** (regra de limiar) |
| 40+ provedores de alerta | Slack, Discord, Teams, Telegram, ntfy, Gotify, e-mail, PagerDuty, Opsgenie, Twilio, Signal, Matrix, Home Assistant, n8n, Zapier, webhook custom… | `alerting/provider/*` | ntfy/webhook já temos |
| External endpoints | resultado empurrado por `POST /api/v1/endpoints/{key}/external?success=true&error=&duration=` com `Authorization: Bearer` | `api/external_endpoint.go`, `config/endpoint/external_endpoint.go` | **sim** (rotinas de backup do cliente avisarem) |
| Heartbeat | marca falha se o external endpoint não recebeu resultado no intervalo (mín. 10 s) | `watchdog/external_endpoint.go` | **sim** |
| Manutenção global e por endpoint | janela diária/semanal com fuso IANA; não alerta durante ela | `config/maintenance/maintenance.go` | **sim** |
| Conectividade | antes de testar, confirma que o próprio Gatus tem internet (TCP para `1.1.1.1:53`) | `config/connectivity/connectivity.go` | **sim** |
| Armazenamento | memória, SQLite, Postgres; histórico paginado; limpeza | `storage/store/*` | referência |
| Painel web | lista de endpoints, gráficos de tempo de resposta, grupos, tema escuro, anúncios, CSS próprio | `web/app`, `api/spa.go`, `api/custom_css.go` | referência |
| Anúncios | avisos com tipo (outage, warning, info…) no topo do painel | `config/announcement` | **sim** (página de status) |
| Selos SVG | uptime 1h/24h/7d/30d, tempo de resposta, saúde, formato shields.io | `api/badge.go` | **sim** |
| Gráfico de tempo de resposta (SVG) | gera gráfico PNG/SVG das últimas 24h/7d/30d | `api/chart.go` | talvez |
| API REST / dados brutos | `/api/v1/endpoints/statuses`, uptime e tempo de resposta brutos | `api/api.go`, `api/raw.go` | referência |
| Métricas Prometheus | `gatus_results_*` com rótulos extras | `metrics/` | não |
| Segurança | Basic Auth (bcrypt base64) e OIDC | `security/` | já temos login |
| TLS do próprio painel | certificado/chave próprios | `config/web` | não |
| Instâncias remotas (experimental) | junta status de outros Gatus | `config/remote` | não |
| Túnel SSH | testar endpoints atrás de um bastião SSH | `config/tunneling` | talvez |
| Recarregar configuração | relê o YAML quando muda | `config/config.go` | não |
| Concorrência | quantos testes em paralelo (padrão 3) | `watchdog/watchdog.go` | referência |
| Variáveis de ambiente no YAML | `${VAR}` | `config/config.go` | não |

## Funções úteis em detalhe

### 1. Validade do domínio: `GetDomainExpiration` + `rdapQuery` (+ WHOIS de recuo)

**O que faz / como faz.** Descobre quanto tempo falta para o domínio do cliente vencer. Primeiro tenta **RDAP**
(RFC 9082/9083: HTTP + JSON; o cliente `registrobr/rdap` descobre o servidor certo pelo registro de serviços da IANA,
`https://data.iana.org/rdap/dns.json`; para `.br` é `https://rdap.registro.br/domain/<dominio>`), procura em `events[]` o
evento com `eventAction == "expiration"` e pega `eventDate`. Se RDAP falhar, recua para **WHOIS** (TCP porta 43: pergunta
ao `whois.iana.org` qual servidor responde pelo TLD, depois pergunta a esse servidor; lê linhas `chave: valor` e procura
chave com "expir"; para `.br` o formato é `AAAAMMDD`, ex.: `expires: 20271103`). Guarda em cache: 240 h se faltar mais de
30 dias, 72 h se faltar menos; se o cache ainda vale mais de 24 h e o domínio não vence em 24 h, nem consulta.
O Gatus exige intervalo mínimo de 5 min para endpoints com essa condição (para não ser bloqueado pelos registros).

**Entradas/saídas.** Entrada: nome do domínio (só o domínio registrável, ex.: `cliente.com.br`). Saída: duração até
vencer (pode ser negativa se já venceu) ou erro.

**Dependências.** `github.com/registrobr/rdap` (BSD-2-Clause), `github.com/TwiN/whois` (MIT), `github.com/TwiN/gocache/v2` (MIT).

**Código (Gatus, Apache-2.0):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/client.go#L38-L45 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
var (
	// injectedHTTPClient is used for testing purposes
	injectedHTTPClient *http.Client

	whoisClient              = whois.NewClient().WithReferralCache(true)
	whoisExpirationDateCache = gocache.NewCache().WithMaxSize(10000).WithDefaultTTL(24 * time.Hour)
	rdapClient               = rdap.NewClient(nil)
)
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/client.go#L58-L90 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
// GetDomainExpiration retrieves the duration until the domain provided expires
func GetDomainExpiration(hostname string) (domainExpiration time.Duration, err error) {
	var retrievedCachedValue bool
	if v, exists := whoisExpirationDateCache.Get(hostname); exists {
		domainExpiration = time.Until(v.(time.Time))
		retrievedCachedValue = true
		// If the domain OR the TTL is not going to expire in less than 24 hours
		// we don't have to refresh the cache. Otherwise, we'll refresh it.
		cacheEntryTTL, _ := whoisExpirationDateCache.TTL(hostname)
		if cacheEntryTTL > 24*time.Hour && domainExpiration > 24*time.Hour {
			// No need to refresh, so we'll just return the cached values
			return domainExpiration, nil
		}
	}
	whoisResponse, err := rdapQuery(hostname)
	if err != nil {
		// fallback to WHOIS protocol
		whoisResponse, err = whoisClient.QueryAndParse(hostname)
	}
	if err != nil {
		if !retrievedCachedValue { // Add an error unless we already retrieved a cached value
			return 0, fmt.Errorf("error querying and parsing hostname using whois client: %w", err)
		}
	} else {
		domainExpiration = time.Until(whoisResponse.ExpirationDate)
		if domainExpiration > 720*time.Hour {
			whoisExpirationDateCache.SetWithTTL(hostname, whoisResponse.ExpirationDate, 240*time.Hour)
		} else {
			whoisExpirationDateCache.SetWithTTL(hostname, whoisResponse.ExpirationDate, 72*time.Hour)
		}
	}
	return domainExpiration, nil
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/client.go#L605-L626 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
// rdapQuery returns domain expiration via RDAP protocol
func rdapQuery(hostname string) (*whois.Response, error) {
	data, _, err := rdapClient.Query(hostname, nil, nil)
	if err != nil {
		return nil, err
	}
	domain, ok := data.(*protocol.Domain)
	if !ok {
		return nil, errors.New("invalid domain type")
	}
	response := whois.Response{}
	for _, e := range domain.Events {
		if e.Action == "expiration" {
			response.ExpirationDate = e.Date.Time
			break
		}
	}
	if response.ExpirationDate.IsZero() {
		return nil, fmt.Errorf("no expiration event found in RDAP response for %s", hostname)
	}
	return &response, nil
}
```

**Código do recuo WHOIS (TwiN/whois, MIT) — arquivo inteiro, é pequeno:**

```go
// Origem: https://github.com/TwiN/whois/blob/a8dc626a8972dcc07012b0c1dab50bcdc5bc7440/whois.go#L1-L195 — Copyright TwiN — Licença MIT (ver licencas/07-gatus-dep-TwiN-whois-LICENSE.txt)
package whois

import (
	"errors"
	"io"
	"net"
	"strings"
	"time"
)

const (
	ianaWHOISServerAddress = "whois.iana.org:43"
)

var tldWithoutExpirationDate = []string{"at", "be", "ch", "co.at", "de", "eu", "nl", "or.at"}

type Client struct {
	whoisServerAddress string

	isCachingReferralWHOISServers bool
	referralWHOISServersCache     map[string]string
}

func NewClient() *Client {
	return &Client{
		whoisServerAddress:        ianaWHOISServerAddress,
		referralWHOISServersCache: make(map[string]string),
	}
}

// WithReferralCache allows you to enable or disable the referral WHOIS server cache.
// While ianaWHOISServerAddress is the "entry point" for WHOIS queries, it sometimes has
// availability issues. One way to mitigate this is to cache the referral WHOIS server.
//
// This is disabled by default
func (c *Client) WithReferralCache(enabled bool) *Client {
	c.isCachingReferralWHOISServers = enabled
	if enabled {
		// We'll set a couple of common ones right away to avoid unnecessary queries
		c.referralWHOISServersCache = map[string]string{
			"com": "whois.verisign-grs.com",
			"io":  "whois.nic.io",
			"net": "whois.verisign-grs.com",
			"org": "whois.publicinterestregistry.org",
			"sh":  "whois.nic.sh",
			"uk":  "whois.nic.uk",
			"mx":  "whois.mx",
			"ro":  "whois.rotld.ro",
			"kr":  "whois.krnic.net",
		}
	}
	return c
}

func doesTLDHaveExpirationDate(e string) bool {
	for _, a := range tldWithoutExpirationDate {
		if a == e {
			return true
		}
	}
	return false
}

func (c *Client) Query(domain string) (string, error) {
	parts := strings.Split(domain, ".")
	domainExtension := parts[len(parts)-1]
	if doesTLDHaveExpirationDate(domainExtension) {
		return "", errors.New("domain extension " + domainExtension + " does not have an expiration date")
	}
	if c.isCachingReferralWHOISServers {
		if cachedWHOISServer, ok := c.referralWHOISServersCache[domainExtension]; ok {
			return c.query(cachedWHOISServer+":43", domain)
		}
	}
	var output string
	var err error
	switch domainExtension {
	case "ua":
		if len(parts) > 2 && len(parts[len(parts)-2]) < 4 {
			domainExtension = parts[len(parts)-2] + "." + domainExtension
		}
		output, err = c.query("whois."+domainExtension+":43", domain)
	default:
		output, err = c.query(c.whoisServerAddress, domainExtension)
	}
	if err != nil {
		return "", err
	}
	if strings.Contains(output, "whois:") {
		startIndex := strings.Index(output, "whois:") + 6
		endIndex := strings.Index(output[startIndex:], "\n") + startIndex
		whoisServer := strings.TrimSpace(output[startIndex:endIndex])
		if referOutput, err := c.query(whoisServer+":43", domain); err == nil {
			if c.isCachingReferralWHOISServers {
				c.referralWHOISServersCache[domainExtension] = whoisServer
			}
			return referOutput, nil
		}
		return "", err
	}
	return output, nil
}

func (c *Client) query(whoisServerAddress, domain string) (string, error) {
	connection, err := net.DialTimeout("tcp", whoisServerAddress, 10*time.Second)
	if err != nil {
		return "", err
	}
	defer connection.Close()
	_ = connection.SetDeadline(time.Now().Add(5 * time.Second))
	_, err = connection.Write([]byte(domain + "\r\n"))
	if err != nil {
		return "", err
	}
	output, err := io.ReadAll(connection)
	if err != nil {
		return "", err
	}
	return string(output), nil
}

type Response struct {
	ExpirationDate time.Time
	DomainStatuses []string
	NameServers    []string
}

// QueryAndParse tries to parse the response from the WHOIS server
// There is no standardized format for WHOIS responses, so this is an attempt at best.
//
// Being the selfish person that I am, I also only parse the fields that I need.
// If you need more fields, please open an issue or pull request.
func (c *Client) QueryAndParse(domain string) (*Response, error) {
	text, err := c.Query(domain)
	if err != nil {
		return nil, err
	}
	response := Response{}
	for _, line := range strings.Split(text, "\n") {
		line = strings.TrimSpace(line)
		valueStartIndex := strings.Index(line, ":")
		if valueStartIndex == -1 {
			continue
		}
		key := strings.ToLower(strings.TrimSpace(line[:valueStartIndex]))
		value := strings.TrimSpace(line[valueStartIndex+1:])
		if strings.Contains(key, "expir") {
			switch {
			case strings.HasSuffix(domain, ".pp.ua"):
				response.ExpirationDate, _ = time.Parse("02-Jan-2006 15:04:05 MST", strings.ToUpper(value))
			case strings.HasSuffix(domain, ".ua"):
				response.ExpirationDate, _ = time.Parse("2006-01-02 15:04:05Z07", strings.ToUpper(value))
			case strings.HasSuffix(domain, ".uk"):
				response.ExpirationDate, _ = time.Parse("02-Jan-2006", strings.ToUpper(value))
			case strings.HasSuffix(domain, ".cz"):
				response.ExpirationDate, _ = time.Parse("02.01.2006", strings.ToUpper(value))
			case strings.HasSuffix(domain, ".im"):
				response.ExpirationDate, _ = time.Parse("02/01/2006 15:04:05", strings.ToUpper(value))
			case strings.HasSuffix(domain, ".scot"):
				if !strings.Contains(key, "registrar") {
					response.ExpirationDate, _ = time.Parse(time.RFC3339, strings.ToUpper(value))
				}
			case strings.HasSuffix(domain, ".br"):
				response.ExpirationDate, _ = time.Parse("20060102", strings.ToUpper(value))
			case strings.HasSuffix(domain, ".cn"):
				response.ExpirationDate, _ = time.Parse("2006-01-02 15:04:05", strings.ToUpper(value))
			case strings.HasSuffix(domain, ".mx"):
				response.ExpirationDate, _ = time.Parse(time.DateOnly, strings.ToUpper(value))
			case strings.HasSuffix(domain, ".lt"):
				response.ExpirationDate, _ = time.Parse(time.DateOnly, strings.ToUpper(value))
			case strings.HasSuffix(domain, ".ro"):
				response.ExpirationDate, _ = time.Parse(time.DateOnly, strings.ToUpper(value))
			case strings.HasSuffix(domain, ".kr"):
				response.ExpirationDate, _ = time.Parse("2006. 01. 02.", strings.ToUpper(value))
			default:
				response.ExpirationDate, _ = time.Parse(time.RFC3339, strings.ToUpper(value))
			}
		} else if key == "paid-till" {
			// example for ru/su domains -> paid-till: 2024-05-26T21:00:00Z
			if strings.HasSuffix(domain, ".ru") || strings.HasSuffix(domain, ".su") {
				response.ExpirationDate, _ = time.Parse(time.RFC3339, strings.ToUpper(value))
			}
		} else if strings.Contains(key, "status") {
			response.DomainStatuses = append(response.DomainStatuses, value)
		} else if key == "state" {
			// example for ru/su domains -> state: DELEGATED, VERIFIED
			if strings.HasSuffix(domain, ".ru") || strings.HasSuffix(domain, ".su") {
				response.DomainStatuses = strings.Split(value, ", ")
			}
		} else if strings.Contains(key, "name server") || strings.Contains(key, "nserver") || strings.Contains(key, "nameserver") {
			response.NameServers = append(response.NameServers, value)
		}
	}
	return &response, nil
}
```

**Como importar.**
- **Go (pmon-server ou um serviço Go no Zima):** copie as três funções, `go get github.com/registrobr/rdap@v1.1.8 github.com/TwiN/whois@v1.3.0`.
  Troque o `gocache` por um `map` com `sync.Mutex` ou pela tabela SQLite (cache precisa sobreviver a reinício para não
  consultar o registro a cada boot).
- **Node/Express (mais natural para nós, roda no `monitor.js` ou num módulo novo `sitesmon.js`):** RDAP é só
  `fetch('https://rdap.registro.br/domain/' + dominio)` → `json.events.find(e => e.eventAction === 'expiration').eventDate`.
  Para TLDs fora do `.br`, baixe uma vez por dia `https://data.iana.org/rdap/dns.json` (lista `services: [[tlds],[urls]]`)
  e escolha a URL pelo TLD. WHOIS em Node: `net.connect(43, servidor)`, escreva `dominio + "\r\n"`, leia até fechar,
  aplique o mesmo laço de `QueryAndParse` (o `case ".br"` com formato `AAAAMMDD`).
- **Armadilhas:** (1) RDAP do Registro.br tem limite de consultas por IP — use cache de dias, não minutos; (2) passe o
  domínio registrável, não `www.cliente.com.br` (use a Public Suffix List ou corte pelos 2–3 últimos rótulos); (3) alguns
  TLDs (`de`, `nl`, `eu`, `ch`, `be`, `at`) não publicam data de vencimento — mostre "não informado", não "vencido";
  (4) `.com.br` com `expires` em `AAAAMMDD` não tem hora — trate como fim do dia em Brasília.
- **Testes sugeridos:** servidor RDAP falso (express local) devolvendo `events` com e sem `expiration`; resposta WHOIS
  gravada de `.br`; conferir que o cache impede segunda consulta; conferir alerta "vence em menos de 30 dias".
- **Esforço:** pequeno (RDAP `.br`) a médio (RDAP genérico + WHOIS + cache).

### 2. TLS e STARTTLS: `CanPerformTLS` e `CanPerformStartTLS` (SMTP e IMAP)

**O que faz / como faz.** `CanPerformTLS` abre TCP+TLS (`tls.DialWithDialer`) e devolve o certificado do servidor (da
cadeia verificada; se `insecure`, o primeiro dos `PeerCertificates`), opcionalmente envia um corpo e lê até 1 KB.
`CanPerformStartTLS` conecta em texto puro, **espia 4 bytes** da saudação sem consumir: se for `* OK` é IMAP (envia
`a1 STARTTLS\r\n`, espera `a1 OK`, faz handshake); senão trata como SMTP (`220 ...`, EHLO, `STARTTLS` pelo `net/smtp`).
O prazo (deadline) cobre saudação, EHLO e handshake. Resultado: conectou? + certificado (de onde sai
`[CERTIFICATE_EXPIRATION] = NotAfter − agora`). Portas típicas: 443/993/995/465 (TLS direto), 25/587 (SMTP STARTTLS), 143 (IMAP STARTTLS).

**Entradas/saídas.** Entrada: `host:porta`, timeout, `insecure`, resolvedor DNS opcional. Saída: `connected`, `*x509.Certificate`, erro.

**Dependências.** Só biblioteca padrão do Go (`crypto/tls`, `net/smtp`, `bufio`); `TwiN/logr` (MIT) só para log.

**Código (Apache-2.0):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/client.go#L92-L96 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
// parseLocalAddressPlaceholder returns a string with the local address replaced
func parseLocalAddressPlaceholder(item string, localAddr net.Addr) string {
	item = strings.ReplaceAll(item, "[LOCAL_ADDRESS]", localAddr.String())
	return item
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/client.go#L98-L123 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
// CanCreateNetworkConnection checks whether a connection can be established with a TCP or UDP endpoint
func CanCreateNetworkConnection(netType string, address string, body string, config *Config) (bool, []byte) {
	const (
		MaximumMessageSize = 1024 // in bytes
	)
	connection, err := net.DialTimeout(netType, address, config.Timeout)
	if err != nil {
		return false, nil
	}
	defer connection.Close()
	if body != "" {
		body = parseLocalAddressPlaceholder(body, connection.LocalAddr())
		connection.SetDeadline(time.Now().Add(config.Timeout))
		_, err = connection.Write([]byte(body))
		if err != nil {
			return false, nil
		}
		buf := make([]byte, MaximumMessageSize)
		n, err := connection.Read(buf)
		if err != nil {
			return false, nil
		}
		return true, buf[:n]
	}
	return true, nil
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/client.go#L151-L228 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
// CanPerformStartTLS checks whether a connection can be established to an address using the STARTTLS protocol
func CanPerformStartTLS(address string, config *Config) (connected bool, certificate *x509.Certificate, err error) {
	hostAndPort := strings.Split(address, ":")
	if len(hostAndPort) != 2 {
		return false, nil, errors.New("invalid address for starttls, format must be host:port")
	}

	var connection net.Conn
	var dnsResolver *DNSResolverConfig
	defer func() {
		if connection != nil {
			_ = connection.Close()
		}
	}()

	if config.HasCustomDNSResolver() {
		dnsResolver, err = config.parseDNSResolver()

		if err != nil {
			// We're ignoring the error, because it should have been validated on startup ValidateAndSetDefaults.
			// It shouldn't happen, but if it does, we'll log it... Better safe than sorry ;)
			logr.Errorf("[client.getHTTPClient] THIS SHOULD NOT HAPPEN. Silently ignoring invalid DNS resolver due to error: %s", err.Error())
		} else {
			dialer := &net.Dialer{
				Timeout: config.Timeout,
				Resolver: &net.Resolver{
					PreferGo: true,
					Dial: func(ctx context.Context, network, address string) (net.Conn, error) {
						d := net.Dialer{}
						return d.DialContext(ctx, dnsResolver.Protocol, dnsResolver.Host+":"+dnsResolver.Port)
					},
				},
			}
			connection, err = dialer.DialContext(context.Background(), "tcp", address)
			if err != nil {
				return
			}
			// Bound the SMTP greeting, EHLO and TLS handshake by the client timeout too
			_ = connection.SetDeadline(time.Now().Add(config.Timeout))
		}
	} else {
		connection, err = net.DialTimeout("tcp", address, config.Timeout)
		if err != nil {
			return
		}
		// Bound the SMTP greeting, EHLO and TLS handshake by the client timeout too
		_ = connection.SetDeadline(time.Now().Add(config.Timeout))
	}

	tlsConfig := &tls.Config{
		InsecureSkipVerify: config.Insecure,
		ServerName:         hostAndPort[0],
	}
	// Peek at the greeting to tell IMAP ("* OK") apart from SMTP ("220") without consuming it
	reader := bufio.NewReader(connection)
	greeting, err := reader.Peek(4)
	if err != nil {
		return
	}
	connection = &bufferedConn{Conn: connection, reader: reader}
	if string(greeting) == "* OK" {
		return performIMAPStartTLS(connection, reader, tlsConfig)
	}
	smtpClient, err := smtp.NewClient(connection, hostAndPort[0])
	if err != nil {
		return
	}
	err = smtpClient.StartTLS(tlsConfig)
	if err != nil {
		return
	}
	if state, ok := smtpClient.TLSConnectionState(); ok {
		certificate = state.PeerCertificates[0]
	} else {
		return false, nil, errors.New("could not get TLS connection state")
	}
	return true, certificate, nil
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/client.go#L230-L238 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
// bufferedConn is a net.Conn that reads through a bufio.Reader, so bytes that were peeked are not lost
type bufferedConn struct {
	net.Conn
	reader *bufio.Reader
}

func (c *bufferedConn) Read(p []byte) (int, error) {
	return c.reader.Read(p)
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/client.go#L240-L266 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
// performIMAPStartTLS upgrades an IMAP connection to TLS using the STARTTLS command (RFC 3501)
func performIMAPStartTLS(connection net.Conn, reader *bufio.Reader, tlsConfig *tls.Config) (bool, *x509.Certificate, error) {
	if _, err := reader.ReadString('\n'); err != nil { // greeting
		return false, nil, err
	}
	if _, err := connection.Write([]byte("a1 STARTTLS\r\n")); err != nil {
		return false, nil, err
	}
	for {
		line, err := reader.ReadString('\n')
		if err != nil {
			return false, nil, err
		}
		if strings.HasPrefix(line, "a1 ") {
			if !strings.HasPrefix(line, "a1 OK") {
				return false, nil, fmt.Errorf("imap starttls failed: %s", strings.TrimSpace(line))
			}
			break
		}
	}
	tlsConnection := tls.Client(connection, tlsConfig)
	if err := tlsConnection.Handshake(); err != nil {
		return false, nil, err
	}
	defer tlsConnection.Close()
	return true, tlsConnection.ConnectionState().PeerCertificates[0], nil
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/client.go#L268-L307 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
// CanPerformTLS checks whether a connection can be established to an address using the TLS protocol
func CanPerformTLS(address string, body string, config *Config) (connected bool, response []byte, certificate *x509.Certificate, err error) {
	const (
		MaximumMessageSize = 1024 // in bytes
	)
	connection, err := tls.DialWithDialer(&net.Dialer{Timeout: config.Timeout}, "tcp", address, &tls.Config{
		InsecureSkipVerify: config.Insecure,
	})
	if err != nil {
		return
	}
	defer connection.Close()
	verifiedChains := connection.ConnectionState().VerifiedChains
	// If config.Insecure is set to true, verifiedChains will be an empty list []
	// We should get the parsed certificates from PeerCertificates, it can't be empty on the client side
	// Reference: https://pkg.go.dev/crypto/tls#PeerCertificates
	if len(verifiedChains) == 0 || len(verifiedChains[0]) == 0 {
		peerCertificates := connection.ConnectionState().PeerCertificates
		certificate = peerCertificates[0]
	} else {
		certificate = verifiedChains[0][0]
	}
	connected = true
	if body != "" {
		body = parseLocalAddressPlaceholder(body, connection.LocalAddr())
		connection.SetDeadline(time.Now().Add(config.Timeout))
		_, err = connection.Write([]byte(body))
		if err != nil {
			return
		}
		buf := make([]byte, MaximumMessageSize)
		var n int
		n, err = connection.Read(buf)
		if err != nil {
			return
		}
		response = buf[:n]
	}
	return
}
```

O `Config` usado acima (campos `Timeout`, `Insecure`, `HasCustomDNSResolver`, `parseDNSResolver`) está em
https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/client/config.go. Para portar, basta um struct `{ Timeout time.Duration; Insecure bool }` e remover o
ramo do resolvedor próprio.

**Como importar.**
- **Go (agente/mãe — testar o servidor de e-mail ou o firewall do cliente de dentro da rede):** cole as funções num
  pacote `internal/tlscheck`, troque `logr` por `log`. Guarde do certificado: `Subject.CommonName`, `DNSNames`,
  `Issuer.CommonName`, `NotAfter`, e se a cadeia foi verificada (`len(VerifiedChains) > 0`).
- **Node:** `tls.connect({ host, port, servername: host, rejectUnauthorized: false })` → `socket.getPeerCertificate()`
  (`valid_to`, `subject.CN`, `subjectaltname`, `issuer`) e `socket.authorized`/`authorizationError` para saber se a cadeia
  é válida. STARTTLS em Node: `net.connect`, ler a primeira linha; se começar com `* OK` mande `a1 STARTTLS\r\n` e
  espere `a1 OK`; se `220`, mande `EHLO patrimonio\r\n`, leia até a linha `250 ` (sem hífen), mande `STARTTLS\r\n`,
  espere `220`, então `tls.connect({ socket, servername })`.
- **Armadilhas:** sempre `servername` (SNI) senão vem o certificado padrão do servidor; porta 25 costuma ser bloqueada
  por provedores residenciais (teste da mãe, não do Zima); IMAP pode mandar linhas `* CAPABILITY` antes do `a1 OK`
  (o laço trata); leitura com deadline para não pendurar.
- **Testes:** servidor TLS local com certificado autoassinado vencendo em 10 dias; servidor SMTP falso que responde
  `220`/`250-`/`250 STARTTLS`/`220`; conferir dias restantes e "cadeia não confiável".
- **Esforço:** pequeno.

### 3. Avaliador de condições (`condition.go` + `placeholder.go` + `pattern` + `jsonpath`)

**O que faz / como faz.** Cada condição é uma string com **um** operador entre espaços (`" == "`, `" != "`, `" <= "`,
`" >= "`, `" > "`, `" < "`, testados nessa ordem). Os dois lados passam por `ResolvePlaceholder`: `[STATUS]`, `[IP]`,
`[RESPONSE_TIME]` (ms), `[DNS_RCODE]`, `[CONNECTED]`, `[CERTIFICATE_EXPIRATION]` e `[DOMAIN_EXPIRATION]` (ms),
`[BODY]` e `[BODY].caminho.json[0]`; funções `len()` e `has()` envolvendo o marcador. Igualdade aceita `pat(...)`
(curinga estilo `filepath.Match`, `*`/`?`/`[a-z]`) e `any(a, b, c)`. Comparações numéricas convertem durações (`48h`,
`30m`) para milissegundos, aceitam inteiros (inclusive `0x..`) e floats (truncados). O texto exibido mostra o valor real
entre parênteses: `[STATUS] (503) == 200`. Um lado que não resolve vira `... (INVALID)`.

**Entradas/saídas.** Entrada: condição (string) + `Result` (status, IP, duração, corpo, certificados…). Saída: `bool` e
um `ConditionResult{Condition, Success}` anexado ao resultado.

**Dependências.** Só biblioteca padrão (o `jsonpath` é do próprio Gatus, sem dependência externa).

**Código (Apache-2.0) — `condition.go` inteiro:**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/config/endpoint/condition.go#L1-L291 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package endpoint

import (
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/TwiN/gatus/v5/config/gontext"
	"github.com/TwiN/gatus/v5/pattern"
)

const (
	// maximumLengthBeforeTruncatingWhenComparedWithPattern is the maximum length an element being compared to a
	// pattern can have.
	//
	// This is only used for aesthetic purposes; it does not influence whether the condition evaluation results in a
	// success or a failure
	maximumLengthBeforeTruncatingWhenComparedWithPattern = 25
)

// Condition is a condition that needs to be met in order for an Endpoint to be considered healthy.
type Condition string

// Validate checks if the Condition is valid
func (c Condition) Validate() error {
	r := &Result{}
	c.evaluate(r, false, false, nil)
	if len(r.Errors) != 0 {
		return errors.New(r.Errors[0])
	}
	return nil
}

// evaluate the Condition with the Result and an optional context
func (c Condition) evaluate(result *Result, dontResolveFailedConditions bool, resolveSuccessfulConditions bool, context *gontext.Gontext) bool {
	condition := string(c)
	success := false
	conditionToDisplay := condition
	shouldResolveCondition := func(success bool) bool {
		if success {
			return resolveSuccessfulConditions
		}
		return !dontResolveFailedConditions
	}
	if strings.Contains(condition, " == ") {
		parameters, resolvedParameters := sanitizeAndResolveWithContext(strings.Split(condition, " == "), result, context)
		success = isEqual(resolvedParameters[0], resolvedParameters[1])
		if shouldResolveCondition(success) {
			conditionToDisplay = prettify(parameters, resolvedParameters, "==")
		}
	} else if strings.Contains(condition, " != ") {
		parameters, resolvedParameters := sanitizeAndResolveWithContext(strings.Split(condition, " != "), result, context)
		success = !isEqual(resolvedParameters[0], resolvedParameters[1])
		if shouldResolveCondition(success) {
			conditionToDisplay = prettify(parameters, resolvedParameters, "!=")
		}
	} else if strings.Contains(condition, " <= ") {
		parameters, resolvedParameters := sanitizeAndResolveNumericalWithContext(strings.Split(condition, " <= "), result, context)
		success = resolvedParameters[0] <= resolvedParameters[1]
		if shouldResolveCondition(success) {
			conditionToDisplay = prettifyNumericalParameters(parameters, resolvedParameters, "<=")
		}
	} else if strings.Contains(condition, " >= ") {
		parameters, resolvedParameters := sanitizeAndResolveNumericalWithContext(strings.Split(condition, " >= "), result, context)
		success = resolvedParameters[0] >= resolvedParameters[1]
		if shouldResolveCondition(success) {
			conditionToDisplay = prettifyNumericalParameters(parameters, resolvedParameters, ">=")
		}
	} else if strings.Contains(condition, " > ") {
		parameters, resolvedParameters := sanitizeAndResolveNumericalWithContext(strings.Split(condition, " > "), result, context)
		success = resolvedParameters[0] > resolvedParameters[1]
		if shouldResolveCondition(success) {
			conditionToDisplay = prettifyNumericalParameters(parameters, resolvedParameters, ">")
		}
	} else if strings.Contains(condition, " < ") {
		parameters, resolvedParameters := sanitizeAndResolveNumericalWithContext(strings.Split(condition, " < "), result, context)
		success = resolvedParameters[0] < resolvedParameters[1]
		if shouldResolveCondition(success) {
			conditionToDisplay = prettifyNumericalParameters(parameters, resolvedParameters, "<")
		}
	} else {
		result.AddError(fmt.Sprintf("invalid condition: %s", condition))
		return false
	}
	if !success {
		//logr.Debugf("[Condition.evaluate] Condition '%s' did not succeed because '%s' is false", condition, condition)
	}
	result.ConditionResults = append(result.ConditionResults, &ConditionResult{Condition: conditionToDisplay, Success: success})
	return success
}

// hasBodyPlaceholder checks whether the condition has a BodyPlaceholder
// Used for determining whether the response body should be read or not
func (c Condition) hasBodyPlaceholder() bool {
	return strings.Contains(string(c), BodyPlaceholder)
}

// hasDomainExpirationPlaceholder checks whether the condition has a DomainExpirationPlaceholder
// Used for determining whether a whois operation is necessary
func (c Condition) hasDomainExpirationPlaceholder() bool {
	return strings.Contains(string(c), DomainExpirationPlaceholder)
}

// hasIPPlaceholder checks whether the condition has an IPPlaceholder
// Used for determining whether an IP lookup is necessary
func (c Condition) hasIPPlaceholder() bool {
	return strings.Contains(string(c), IPPlaceholder)
}

// isEqual compares two strings.
//
// Supports the "pat" and the "any" functions.
// i.e. if one of the parameters starts with PatternFunctionPrefix and ends with FunctionSuffix, it will be treated like
// a pattern.
func isEqual(first, second string) bool {
	firstHasFunctionSuffix := strings.HasSuffix(first, FunctionSuffix)
	secondHasFunctionSuffix := strings.HasSuffix(second, FunctionSuffix)
	if firstHasFunctionSuffix || secondHasFunctionSuffix {
		var isFirstPattern, isSecondPattern bool
		if strings.HasPrefix(first, PatternFunctionPrefix) && firstHasFunctionSuffix {
			isFirstPattern = true
			first = strings.TrimSuffix(strings.TrimPrefix(first, PatternFunctionPrefix), FunctionSuffix)
		}
		if strings.HasPrefix(second, PatternFunctionPrefix) && secondHasFunctionSuffix {
			isSecondPattern = true
			second = strings.TrimSuffix(strings.TrimPrefix(second, PatternFunctionPrefix), FunctionSuffix)
		}
		if isFirstPattern && !isSecondPattern {
			return pattern.Match(first, second)
		} else if !isFirstPattern && isSecondPattern {
			return pattern.Match(second, first)
		}
		var isFirstAny, isSecondAny bool
		if strings.HasPrefix(first, AnyFunctionPrefix) && firstHasFunctionSuffix {
			isFirstAny = true
			first = strings.TrimSuffix(strings.TrimPrefix(first, AnyFunctionPrefix), FunctionSuffix)
		}
		if strings.HasPrefix(second, AnyFunctionPrefix) && secondHasFunctionSuffix {
			isSecondAny = true
			second = strings.TrimSuffix(strings.TrimPrefix(second, AnyFunctionPrefix), FunctionSuffix)
		}
		if isFirstAny && !isSecondAny {
			options := strings.Split(first, ",")
			for _, option := range options {
				if strings.TrimSpace(option) == second {
					return true
				}
			}
			return false
		} else if !isFirstAny && isSecondAny {
			options := strings.Split(second, ",")
			for _, option := range options {
				if strings.TrimSpace(option) == first {
					return true
				}
			}
			return false
		}
	}

	// test if inputs are integers
	firstInt, err1 := strconv.ParseInt(first, 0, 64)
	secondInt, err2 := strconv.ParseInt(second, 0, 64)
	if err1 == nil && err2 == nil {
		return firstInt == secondInt
	}

	return first == second
}

// sanitizeAndResolveWithContext sanitizes and resolves a list of elements with an optional context
func sanitizeAndResolveWithContext(elements []string, result *Result, context *gontext.Gontext) ([]string, []string) {
	parameters := make([]string, len(elements))
	resolvedParameters := make([]string, len(elements))
	for i, element := range elements {
		element = strings.TrimSpace(element)
		parameters[i] = element

		// Use the unified ResolvePlaceholder function
		resolved, err := ResolvePlaceholder(element, result, context)
		if err != nil {
			// If there's an error, add it to the result
			result.AddError(err.Error())
			resolvedParameters[i] = element + " " + InvalidConditionElementSuffix
		} else {
			resolvedParameters[i] = resolved
		}
	}
	return parameters, resolvedParameters
}

func sanitizeAndResolveNumericalWithContext(list []string, result *Result, context *gontext.Gontext) (parameters []string, resolvedNumericalParameters []int64) {
	parameters, resolvedParameters := sanitizeAndResolveWithContext(list, result, context)
	for _, element := range resolvedParameters {
		if duration, err := time.ParseDuration(element); duration != 0 && err == nil {
			// If the string is a duration, convert it to milliseconds
			resolvedNumericalParameters = append(resolvedNumericalParameters, duration.Milliseconds())
		} else if number, err := strconv.ParseInt(element, 0, 64); err != nil {
			// It's not an int, so we'll check if it's a float
			if f, err := strconv.ParseFloat(element, 64); err == nil {
				// It's a float, but we'll convert it to an int. We're losing precision here, but it's better than
				// just returning 0.
				resolvedNumericalParameters = append(resolvedNumericalParameters, int64(f))
			} else {
				// Default to 0 if the string couldn't be converted to an integer or a float
				resolvedNumericalParameters = append(resolvedNumericalParameters, 0)
			}
		} else {
			resolvedNumericalParameters = append(resolvedNumericalParameters, number)
		}
	}
	return parameters, resolvedNumericalParameters
}

func prettifyNumericalParameters(parameters []string, resolvedParameters []int64, operator string) string {
	resolvedStrings := make([]string, 2)
	for i := range 2 {
		// Check if the parameter is a certificate or domain expiration placeholder
		if parameters[i] == CertificateExpirationPlaceholder || parameters[i] == DomainExpirationPlaceholder {
			// Format as duration string (convert milliseconds back to duration)
			duration := time.Duration(resolvedParameters[i]) * time.Millisecond
			resolvedStrings[i] = formatDuration(duration)
		} else if _, err := time.ParseDuration(parameters[i]); err == nil {
			// If the original parameter was a duration string (like "48h"), format the resolved value
			// as a duration string too so it matches and doesn't show in parentheses
			duration := time.Duration(resolvedParameters[i]) * time.Millisecond
			resolvedStrings[i] = formatDuration(duration)
		} else {
			// Format as integer
			resolvedStrings[i] = strconv.Itoa(int(resolvedParameters[i]))
		}
	}
	return prettify(parameters, resolvedStrings, operator)
}

// formatDuration formats a duration in a clean, human-readable way by removing unnecessary zero components.
// For example: 336h0m0s becomes 336h, 1h30m0s becomes 1h30m, but 1h0m15s stays as 1h0m15s.
// Truncates to whole seconds to avoid decimal values like 7353h5m54.67s.
func formatDuration(d time.Duration) string {
	// Truncate to whole seconds to avoid decimal seconds
	d = d.Truncate(time.Second)
	s := d.String()
	// Special case: if duration is zero, return "0s"
	if s == "0s" {
		return "0s"
	}
	// Remove trailing "0s" if present
	if strings.HasSuffix(s, "0s") {
		s = strings.TrimSuffix(s, "0s")
		// Remove trailing "0m" if present after removing "0s"
		s = strings.TrimSuffix(s, "0m")
	}
	return s
}

// prettify returns a string representation of a condition with its parameters resolved between parentheses
func prettify(parameters []string, resolvedParameters []string, operator string) string {
	// Handle pattern function truncation first
	if strings.HasPrefix(parameters[0], PatternFunctionPrefix) && strings.HasSuffix(parameters[0], FunctionSuffix) && len(resolvedParameters[1]) > maximumLengthBeforeTruncatingWhenComparedWithPattern {
		resolvedParameters[1] = fmt.Sprintf("%.25s...(truncated)", resolvedParameters[1])
	}
	if strings.HasPrefix(parameters[1], PatternFunctionPrefix) && strings.HasSuffix(parameters[1], FunctionSuffix) && len(resolvedParameters[0]) > maximumLengthBeforeTruncatingWhenComparedWithPattern {
		resolvedParameters[0] = fmt.Sprintf("%.25s...(truncated)", resolvedParameters[0])
	}
	// Determine the state of each parameter
	leftChanged := parameters[0] != resolvedParameters[0]
	rightChanged := parameters[1] != resolvedParameters[1]
	leftInvalid := resolvedParameters[0] == parameters[0]+" "+InvalidConditionElementSuffix
	rightInvalid := resolvedParameters[1] == parameters[1]+" "+InvalidConditionElementSuffix
	// Build the output based on what was resolved
	var left, right string
	// Format left side
	if leftChanged && !leftInvalid {
		left = parameters[0] + " (" + resolvedParameters[0] + ")"
	} else if leftInvalid {
		left = resolvedParameters[0] // Already has (INVALID)
	} else {
		left = parameters[0] // Unchanged
	}
	// Format right side
	if rightChanged && !rightInvalid {
		right = parameters[1] + " (" + resolvedParameters[1] + ")"
	} else if rightInvalid {
		right = resolvedParameters[1] // Already has (INVALID)
	} else {
		right = parameters[1] // Unchanged
	}
	return left + " " + operator + " " + right
}
```

**`placeholder.go` inteiro:**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/config/endpoint/placeholder.go#L1-L273 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package endpoint

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/TwiN/gatus/v5/config/gontext"
	"github.com/TwiN/gatus/v5/jsonpath"
)

// Placeholders
const (
	// StatusPlaceholder is a placeholder for a HTTP status.
	//
	// Values that could replace the placeholder: 200, 404, 500, ...
	StatusPlaceholder = "[STATUS]"

	// IPPlaceholder is a placeholder for an IP.
	//
	// Values that could replace the placeholder: 127.0.0.1, 10.0.0.1, ...
	IPPlaceholder = "[IP]"

	// DNSRCodePlaceholder is a placeholder for DNS_RCODE
	//
	// Values that could replace the placeholder: NOERROR, FORMERR, SERVFAIL, NXDOMAIN, NOTIMP, REFUSED
	DNSRCodePlaceholder = "[DNS_RCODE]"

	// ResponseTimePlaceholder is a placeholder for the request response time, in milliseconds.
	//
	// Values that could replace the placeholder: 1, 500, 1000, ...
	ResponseTimePlaceholder = "[RESPONSE_TIME]"

	// BodyPlaceholder is a placeholder for the Body of the response
	//
	// Values that could replace the placeholder: {}, {"data":{"name":"john"}}, ...
	BodyPlaceholder = "[BODY]"

	// ConnectedPlaceholder is a placeholder for whether a connection was successfully established.
	//
	// Values that could replace the placeholder: true, false
	ConnectedPlaceholder = "[CONNECTED]"

	// CertificateExpirationPlaceholder is a placeholder for the duration before certificate expiration, in milliseconds.
	//
	// Values that could replace the placeholder: 4461677039 (~52 days)
	CertificateExpirationPlaceholder = "[CERTIFICATE_EXPIRATION]"

	// DomainExpirationPlaceholder is a placeholder for the duration before the domain expires, in milliseconds.
	DomainExpirationPlaceholder = "[DOMAIN_EXPIRATION]"

	// ContextPlaceholder is a placeholder for suite context values
	// Usage: [CONTEXT].path.to.value
	ContextPlaceholder = "[CONTEXT]"
)

// Functions
const (
	// LengthFunctionPrefix is the prefix for the length function
	//
	// Usage: len([BODY].articles) == 10, len([BODY].name) > 5
	LengthFunctionPrefix = "len("

	// HasFunctionPrefix is the prefix for the has function
	//
	// Usage: has([BODY].errors) == true
	HasFunctionPrefix = "has("

	// PatternFunctionPrefix is the prefix for the pattern function
	//
	// Usage: [IP] == pat(192.168.*.*)
	PatternFunctionPrefix = "pat("

	// AnyFunctionPrefix is the prefix for the any function
	//
	// Usage: [IP] == any(1.1.1.1, 1.0.0.1)
	AnyFunctionPrefix = "any("

	// FunctionSuffix is the suffix for all functions
	FunctionSuffix = ")"
)

// Other constants
const (
	// InvalidConditionElementSuffix is the suffix that will be appended to an invalid condition
	InvalidConditionElementSuffix = "(INVALID)"
)

// functionType represents the type of function wrapper
type functionType int

const (
	// Note that not all functions are handled here. Only len() and has() directly impact the handler
	// e.g. "len([BODY].name) > 0" vs pat() or any(), which would be used like "[BODY].name == pat(john*)"

	noFunction functionType = iota
	functionLen
	functionHas
)

// ResolvePlaceholder resolves all types of placeholders to their string values.
//
// Supported placeholders:
//   - [STATUS]: HTTP status code (e.g., "200", "404")
//   - [IP]: IP address from the response (e.g., "127.0.0.1")
//   - [RESPONSE_TIME]: Response time in milliseconds (e.g., "250")
//   - [DNS_RCODE]: DNS response code (e.g., "NOERROR", "NXDOMAIN")
//   - [CONNECTED]: Connection status (e.g., "true", "false")
//   - [CERTIFICATE_EXPIRATION]: Certificate expiration time in milliseconds
//   - [DOMAIN_EXPIRATION]: Domain expiration time in milliseconds
//   - [BODY]: Full response body
//   - [BODY].path: JSONPath expression on response body (e.g., [BODY].status, [BODY].data[0].name)
//   - [CONTEXT].path: Suite context values (e.g., [CONTEXT].user_id, [CONTEXT].session_token)
//
// Function wrappers:
//   - len(placeholder): Returns the length of the resolved value
//   - has(placeholder): Returns "true" if the placeholder exists and is non-empty, "false" otherwise
//
// Examples:
//   - ResolvePlaceholder("[STATUS]", result, nil) → "200"
//   - ResolvePlaceholder("len([BODY].items)", result, nil) → "5" (for JSON array with 5 items)
//   - ResolvePlaceholder("has([CONTEXT].user_id)", result, ctx) → "true" (if context has user_id)
//   - ResolvePlaceholder("[BODY].user.name", result, nil) → "john" (for {"user":{"name":"john"}})
//
// Case-insensitive: All placeholder names are handled case-insensitively, but paths preserve original case.
func ResolvePlaceholder(placeholder string, result *Result, ctx *gontext.Gontext) (string, error) {
	placeholder = strings.TrimSpace(placeholder)
	originalPlaceholder := placeholder

	// Extract function wrapper if present
	fn, innerPlaceholder := extractFunctionWrapper(placeholder)
	placeholder = innerPlaceholder

	// Handle CONTEXT placeholders
	uppercasePlaceholder := strings.ToUpper(placeholder)
	if strings.HasPrefix(uppercasePlaceholder, ContextPlaceholder) && ctx != nil {
		return resolveContextPlaceholder(placeholder, fn, originalPlaceholder, ctx)
	}

	// Handle basic placeholders (try uppercase first for backward compatibility)
	switch uppercasePlaceholder {
	case StatusPlaceholder:
		return formatWithFunction(strconv.Itoa(result.HTTPStatus), fn), nil
	case IPPlaceholder:
		return formatWithFunction(result.IP, fn), nil
	case ResponseTimePlaceholder:
		return formatWithFunction(strconv.FormatInt(result.Duration.Milliseconds(), 10), fn), nil
	case DNSRCodePlaceholder:
		return formatWithFunction(result.DNSRCode, fn), nil
	case ConnectedPlaceholder:
		return formatWithFunction(strconv.FormatBool(result.Connected), fn), nil
	case CertificateExpirationPlaceholder:
		return formatWithFunction(strconv.FormatInt(result.CertificateExpiration.Milliseconds(), 10), fn), nil
	case DomainExpirationPlaceholder:
		return formatWithFunction(strconv.FormatInt(result.DomainExpiration.Milliseconds(), 10), fn), nil
	case BodyPlaceholder:
		body := strings.TrimSpace(string(result.Body))
		if fn == functionHas {
			return strconv.FormatBool(len(body) > 0), nil
		}
		if fn == functionLen {
			// For len([BODY]), we need to check if it's JSON and get the actual length
			// Use jsonpath to evaluate the root element
			_, resolvedLength, err := jsonpath.Eval("", result.Body)
			if err == nil {
				return strconv.Itoa(resolvedLength), nil
			}
			// Fall back to string length if not valid JSON
			return strconv.Itoa(len(body)), nil
		}
		return body, nil
	}

	// Handle JSONPath expressions on BODY (including array indexing)
	if strings.HasPrefix(uppercasePlaceholder, BodyPlaceholder+".") || strings.HasPrefix(uppercasePlaceholder, BodyPlaceholder+"[") {
		return resolveJSONPathPlaceholder(placeholder, fn, originalPlaceholder, result)
	}

	// Not a recognized placeholder
	if fn != noFunction {
		if fn == functionHas {
			return "false", nil
		}
		// For len() with unrecognized placeholder, return with INVALID suffix
		return originalPlaceholder + " " + InvalidConditionElementSuffix, nil
	}

	// Return the original placeholder if we can't resolve it
	// This allows for literal string comparisons
	return originalPlaceholder, nil
}

// extractFunctionWrapper detects and extracts function wrappers (len, has)
func extractFunctionWrapper(placeholder string) (functionType, string) {
	if strings.HasPrefix(placeholder, LengthFunctionPrefix) && strings.HasSuffix(placeholder, FunctionSuffix) {
		inner := strings.TrimSuffix(strings.TrimPrefix(placeholder, LengthFunctionPrefix), FunctionSuffix)
		return functionLen, inner
	}
	if strings.HasPrefix(placeholder, HasFunctionPrefix) && strings.HasSuffix(placeholder, FunctionSuffix) {
		inner := strings.TrimSuffix(strings.TrimPrefix(placeholder, HasFunctionPrefix), FunctionSuffix)
		return functionHas, inner
	}
	return noFunction, placeholder
}

// resolveJSONPathPlaceholder handles [BODY].path and [BODY][index] placeholders
func resolveJSONPathPlaceholder(placeholder string, fn functionType, originalPlaceholder string, result *Result) (string, error) {
	// Extract the path after [BODY] (case insensitive)
	uppercasePlaceholder := strings.ToUpper(placeholder)
	path := ""
	if strings.HasPrefix(uppercasePlaceholder, BodyPlaceholder) {
		path = placeholder[len(BodyPlaceholder):]
	} else {
		path = strings.TrimPrefix(placeholder, BodyPlaceholder)
	}
	// Remove leading dot if present
	path = strings.TrimPrefix(path, ".")
	resolvedValue, resolvedLength, err := jsonpath.Eval(path, result.Body)
	if fn == functionHas {
		return strconv.FormatBool(err == nil), nil
	}
	if err != nil {
		return originalPlaceholder + " " + InvalidConditionElementSuffix, nil
	}
	if fn == functionLen {
		return strconv.Itoa(resolvedLength), nil
	}
	return resolvedValue, nil
}

// resolveContextPlaceholder handles [CONTEXT] placeholder resolution
func resolveContextPlaceholder(placeholder string, fn functionType, originalPlaceholder string, ctx *gontext.Gontext) (string, error) {
	contextPath := strings.TrimPrefix(placeholder, ContextPlaceholder)
	contextPath = strings.TrimPrefix(contextPath, ".")
	if contextPath == "" {
		if fn == functionHas {
			return "false", nil
		}
		return originalPlaceholder + " " + InvalidConditionElementSuffix, nil
	}
	value, err := ctx.Get(contextPath)
	if fn == functionHas {
		return strconv.FormatBool(err == nil), nil
	}
	if err != nil {
		return originalPlaceholder + " " + InvalidConditionElementSuffix, nil
	}
	if fn == functionLen {
		switch v := value.(type) {
		case string:
			return strconv.Itoa(len(v)), nil
		case []interface{}:
			return strconv.Itoa(len(v)), nil
		case map[string]interface{}:
			return strconv.Itoa(len(v)), nil
		default:
			return strconv.Itoa(len(fmt.Sprintf("%v", v))), nil
		}
	}
	return fmt.Sprintf("%v", value), nil
}

// formatWithFunction applies len/has functions to any value
func formatWithFunction(value string, fn functionType) string {
	switch fn {
	case functionHas:
		return strconv.FormatBool(value != "")
	case functionLen:
		return strconv.Itoa(len(value))
	default:
		return value
	}
}
```

**Tipos usados (`condition_result.go` e `Result`):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/config/endpoint/condition_result.go#L1-L10 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package endpoint

// ConditionResult result of a Condition
type ConditionResult struct {
	// Condition that was evaluated
	Condition string `json:"condition"`

	// Success whether the condition was met (successful) or not (failed)
	Success bool `json:"success"`
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/config/endpoint/result.go#L1-L73 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package endpoint

import (
	"slices"
	"time"
)

// Result of the evaluation of an Endpoint
type Result struct {
	// HTTPStatus is the HTTP response status code
	HTTPStatus int `json:"status,omitempty"`

	// DNSRCode is the response code of a DNS query in a human-readable format
	//
	// Possible values: NOERROR, FORMERR, SERVFAIL, NXDOMAIN, NOTIMP, REFUSED
	DNSRCode string `json:"-"`

	// Hostname extracted from Endpoint.URL
	Hostname string `json:"hostname,omitempty"`

	// IP resolved from the Endpoint URL
	IP string `json:"-"`

	// Connected whether a connection to the host was established successfully
	Connected bool `json:"-"`

	// Duration time that the request took
	Duration time.Duration `json:"duration"`

	// Errors encountered during the evaluation of the Endpoint's health
	Errors []string `json:"errors,omitempty"`

	// ConditionResults are the results of each of the Endpoint's Condition
	ConditionResults []*ConditionResult `json:"conditionResults,omitempty"`

	// Success whether the result signifies a success or not
	Success bool `json:"success"`

	// Timestamp when the request was sent
	Timestamp time.Time `json:"timestamp"`

	// CertificateExpiration is the duration before the certificate expires
	CertificateExpiration time.Duration `json:"-"`

	// DomainExpiration is the duration before the domain expires
	DomainExpiration time.Duration `json:"-"`

	// Body is the response body
	//
	// Note that this field is not persisted in the storage.
	// It is used for health evaluation as well as debugging purposes.
	Body []byte `json:"-"`

	///////////////////////////////////////////////////////////////////////
	// Below is used only for the UI and is not persisted in the storage //
	///////////////////////////////////////////////////////////////////////
	port string `yaml:"-"` // used for endpoints[].ui.hide-port

	///////////////////////////////////
	// BELOW IS ONLY USED FOR SUITES //
	///////////////////////////////////
	// Name of the endpoint (ONLY USED FOR SUITES)
	// Group is not needed because it's inherited from the suite
	Name string `json:"name,omitempty"`
}

// AddError adds an error to the result's list of errors.
// It also ensures that there are no duplicates.
func (r *Result) AddError(error string) {
	if !slices.Contains(r.Errors, error) {
		r.Errors = append(r.Errors, error+"")
	}
}
```

**`pattern/pattern.go` (usado por `pat()`):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/pattern/pattern.go#L1-L20 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package pattern

import (
	"path/filepath"
	"strings"
)

// Match checks whether a string matches a pattern
func Match(pattern, s string) bool {
	if pattern == "*" {
		return true
	}
	// Separators found in the string break filepath.Match, so we'll remove all of them.
	// This has a pretty significant impact on performance when there are separators in
	// the strings, but at least it doesn't break filepath.Match.
	s = strings.ReplaceAll(s, string(filepath.Separator), "")
	pattern = strings.ReplaceAll(pattern, string(filepath.Separator), "")
	matched, _ := filepath.Match(pattern, s)
	return matched
}
```

**`jsonpath/jsonpath.go` (usado por `[BODY].x.y[0]` e `len()`):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/jsonpath/jsonpath.go#L1-L178 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package jsonpath

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

// Eval is a half-baked json path implementation that needs some love
//
// Keys are separated by dots (i.e. data.name). Array elements are addressed by their index
// between brackets (i.e. data[0].name). Object keys that contain dots must be wrapped in
// single or double quotes between brackets (i.e. data["name.with.dots"]), because an unquoted
// dot is always treated as a key separator.
func Eval(path string, b []byte) (string, int, error) {
	if len(path) == 0 && !(len(b) != 0 && b[0] == '[' && b[len(b)-1] == ']') {
		// if there's no path AND the value is not a JSON array, then there's nothing to walk
		return string(b), len(b), nil
	}
	var object interface{}
	if err := json.Unmarshal(b, &object); err != nil {
		return "", 0, err
	}
	return walk(path, object)
}

// walk traverses the object and returns the value as a string as well as its length
func walk(path string, object interface{}) (string, int, error) {
	var keys []string
	startOfCurrentKey, bracketDepth := 0, 0
	var quoteCharacter byte
	for i := range path {
		// If we're inside a quoted accessor, everything up to the closing quote is part of the key
		if quoteCharacter != 0 {
			if path[i] == quoteCharacter {
				quoteCharacter = 0
			}
			continue
		}
		if (path[i] == '"' || path[i] == '\'') && bracketDepth > 0 {
			quoteCharacter = path[i]
			continue
		}
		if path[i] == '[' {
			bracketDepth++
		} else if path[i] == ']' {
			bracketDepth--
		}
		// If we encounter a dot, we've reached the end of a key unless we're inside a bracket
		if path[i] == '.' && bracketDepth == 0 {
			keys = append(keys, path[startOfCurrentKey:i])
			startOfCurrentKey = i + 1
		}
	}
	if startOfCurrentKey <= len(path) {
		keys = append(keys, path[startOfCurrentKey:])
	}
	currentKey := keys[0]
	switch value := extractValue(currentKey, object).(type) {
	case map[string]interface{}:
		newPath := strings.Replace(path, fmt.Sprintf("%s.", currentKey), "", 1)
		if path == newPath {
			// If the path hasn't changed, it means we're at the end of the path
			// So we'll treat it as a string by re-marshaling it to JSON since it's a map.
			// Note that the output JSON will be minified.
			b, err := json.Marshal(value)
			return string(b), len(b), err
		}
		return walk(newPath, value)
	case string:
		if len(keys) > 1 {
			return "", 0, fmt.Errorf("couldn't walk through '%s', because '%s' was a string instead of an object", keys[1], currentKey)
		}
		return value, len(value), nil
	case []interface{}:
		return fmt.Sprintf("%v", value), len(value), nil
	case float64:
		// %v would print 1e+06 and up in exponent form
		newValue := strconv.FormatFloat(value, 'f', -1, 64)
		return newValue, len(newValue), nil
	case interface{}:
		newValue := fmt.Sprintf("%v", value)
		return newValue, len(newValue), nil
	default:
		return "", 0, fmt.Errorf("couldn't walk through '%s' because type was '%T', but expected 'map[string]interface{}'", currentKey, value)
	}
}

func extractValue(currentKey string, value interface{}) interface{} {
	// Check if the current key has an accessor, i.e. [#] for an array index or ["key"] for an object key
	if strings.HasSuffix(currentKey, "]") && strings.Contains(currentKey, "[") {
		var hasMoreAccessors bool
		var accessor string
		startOfBracket, endOfBracket, bracketDepth := 0, 0, 0
		var quoteCharacter byte
		for i := range currentKey {
			// If we're inside a quoted accessor, everything up to the closing quote is part of the key
			if quoteCharacter != 0 {
				if currentKey[i] == quoteCharacter {
					quoteCharacter = 0
				}
				continue
			}
			if (currentKey[i] == '"' || currentKey[i] == '\'') && bracketDepth == 1 {
				quoteCharacter = currentKey[i]
			} else if currentKey[i] == '[' {
				startOfBracket = i
				bracketDepth++
			} else if currentKey[i] == ']' && bracketDepth == 1 {
				bracketDepth--
				endOfBracket = i
				accessor = currentKey[startOfBracket+1 : i]
				if len(currentKey) > i+1 && currentKey[i+1] == '[' {
					hasMoreAccessors = true // there's more accessors.
				}
				break
			}
		}
		// Resolve the value that the accessor applies to. If there's a key before the accessor
		// (i.e. data[0]), then the accessor applies to the value behind that key.
		target := value
		if keyBeforeAccessor := currentKey[:startOfBracket]; len(keyBeforeAccessor) > 0 {
			valueAsMap, ok := value.(map[string]interface{})
			if !ok || valueAsMap[keyBeforeAccessor] == nil {
				return nil
			}
			target = valueAsMap[keyBeforeAccessor]
		}
		var extractedValue interface{}
		if key, isQuoted := unquote(accessor); isQuoted {
			// A quoted accessor (i.e. ["key"]) is an object key rather than an array index.
			// This is the only way to address keys that contain dots, because an unquoted dot
			// is always treated as a key separator.
			valueAsMap, ok := target.(map[string]interface{})
			if !ok {
				return nil
			}
			extractedValue = valueAsMap[key]
		} else {
			arrayIndex, err := strconv.Atoi(accessor)
			if err != nil || arrayIndex < 0 {
				return nil
			}
			array, _ := target.([]interface{})
			if len(array) <= arrayIndex {
				return nil
			}
			extractedValue = array[arrayIndex]
		}
		if hasMoreAccessors {
			return extractValue(currentKey[endOfBracket+1:], extractedValue)
		}
		return extractedValue
	}
	if valueAsSlice, ok := value.([]interface{}); ok {
		// If the type is a slice, return it
		// This happens when the body (value) is a JSON array
		return valueAsSlice
	}
	if valueAsMap, ok := value.(map[string]interface{}); ok {
		// If the value is a map, then we get the currentKey from that map
		// This happens when the body (value) is a JSON object
		return valueAsMap[currentKey]
	}
	// If the value is neither a map, nor a slice, nor an index, then we cannot retrieve the currentKey
	// from said value. This usually happens when the body (value) is null.
	return value
}

// unquote removes the surrounding single or double quotes from s, if there are any.
// The second return value indicates whether s was quoted.
func unquote(s string) (string, bool) {
	if len(s) >= 2 && (s[0] == '"' || s[0] == '\'') && s[len(s)-1] == s[0] {
		return s[1 : len(s)-1], true
	}
	return s, false
}
```

O `gontext` (contexto das suites) está em https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/config/gontext/gontext.go; para nós basta passar `nil` e apagar
o ramo `[CONTEXT]`.

**Como importar.**
- **Node (recomendado: as condições ficam no cadastro do "monitor de site" no Patrimônio):** porte direto para JS —
  `evaluate(cond, result)` com a mesma ordem de operadores, `resolve(lado)` com um `switch` dos marcadores, `len/has`,
  `pat` (converta o curinga em `RegExp`: escape tudo, `*`→`.*`, `?`→`.`, ancore `^...$`) e `any`. Para `[BODY].a.b[0]`
  use `JSON.parse` + caminhar pelas chaves (o `jsonpath.go` é a referência de comportamento: devolve também o tamanho).
  Durações: aceite `\d+(ms|s|m|h)` somadas.
- **Go:** copie os quatro arquivos como estão (package `endpoint`, `pattern`, `jsonpath`), removendo `gontext`.
- **Armadilhas:** a ordem dos operadores importa (`" <= "` antes de `" < "`); os espaços em volta do operador são
  obrigatórios; `pat()` remove `/` antes de comparar (limitação do `filepath.Match`); float é truncado para inteiro
  (`0.9 < 1` vira `0 < 1`); **não use `eval`** no Node — só o analisador limitado acima (condição é digitada por usuário).
- **Testes:** portar a tabela de `config/endpoint/condition_test.go` (centenas de casos prontos) para um teste do
  `zima/testes`: é a forma mais barata de garantir que o porte se comporta igual.
- **Esforço:** médio.

### 4. Verificador de conectividade (`connectivity.go`)

**O que faz.** Antes de rodar os testes, confirma que o próprio monitor tem internet abrindo TCP para um alvo DNS
(`1.1.1.1:53`), no máximo uma vez por intervalo (padrão 60 s, mínimo 5 s). Se não tiver, **pula a rodada** em vez de
acusar todos os sites do cliente como fora do ar.

**Código (Apache-2.0):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/config/connectivity/connectivity.go#L1-L54 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package connectivity

import (
	"errors"
	"strings"
	"time"

	"github.com/TwiN/gatus/v5/client"
)

var (
	ErrInvalidInterval  = errors.New("connectivity.checker.interval must be 5s or higher")
	ErrInvalidDNSTarget = errors.New("connectivity.checker.target must be suffixed with :53")
)

// Config is the configuration for the connectivity checker.
type Config struct {
	Checker *Checker `yaml:"checker,omitempty"`
}

func (c *Config) ValidateAndSetDefaults() error {
	if c.Checker != nil {
		if c.Checker.Interval == 0 {
			c.Checker.Interval = 60 * time.Second
		} else if c.Checker.Interval < 5*time.Second {
			return ErrInvalidInterval
		}
		if !strings.HasSuffix(c.Checker.Target, ":53") {
			return ErrInvalidDNSTarget
		}
	}
	return nil
}

// Checker is the configuration for making sure Gatus has access to the internet.
type Checker struct {
	Target   string        `yaml:"target"` // e.g. 1.1.1.1:53
	Interval time.Duration `yaml:"interval,omitempty"`

	isConnected bool
	lastCheck   time.Time
}

func (c *Checker) Check() bool {
	connected, _ := client.CanCreateNetworkConnection("tcp", c.Target, "", &client.Config{Timeout: 5 * time.Second})
	return connected
}

func (c *Checker) IsConnected() bool {
	if now := time.Now(); now.After(c.lastCheck.Add(c.Interval)) {
		c.lastCheck, c.isConnected = now, c.Check()
	}
	return c.isConnected
}
```

**Como importar.** No pmon-server/agente Go já existe ping de internet; use a mesma regra para o monitor de sites:
"se a mãe não alcança 1.1.1.1:53 **e** 8.8.8.8:53, marque a rodada como 'sem internet no local' e não abra alerta por
site". No Node: `net.connect({ host: '1.1.1.1', port: 53, timeout: 5000 })`. Esforço: pequeno.

### 5. Janelas de manutenção (`maintenance.go`)

**O que faz.** Janela com `start` (`hh:mm`), `duration` (até 24 h), `timezone` IANA (ex.: `America/Sao_Paulo`) e
`every` (dias da semana; vazio = todo dia). `IsUnderMaintenance` calcula se "agora" cai dentro da janela, inclusive
quando a janela começou ontem e atravessa a meia-noite. Durante a janela os testes continuam, mas **alertas não são enviados**.

**Código (Apache-2.0):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/config/maintenance/maintenance.go#L1-L148 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package maintenance

import (
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"
	_ "time/tzdata" // Required for IANA timezone support
)

var (
	errInvalidMaintenanceStartFormat = errors.New("invalid maintenance start format: must be hh:mm, between 00:00 and 23:59 inclusively (e.g. 23:00)")
	errInvalidMaintenanceDuration    = errors.New("invalid maintenance duration: must be bigger than 0 (e.g. 30m)")
	errInvalidDayName                = fmt.Errorf("invalid value specified for 'on'. supported values are %s", longDayNames)
	errInvalidTimezone               = errors.New("invalid timezone specified or format not supported. Use IANA timezone format (e.g. America/Sao_Paulo)")

	longDayNames = []string{
		"Sunday",
		"Monday",
		"Tuesday",
		"Wednesday",
		"Thursday",
		"Friday",
		"Saturday",
	}
)

// Config allows for the configuration of a maintenance period.
// During this maintenance period, no alerts will be sent.
//
// Uses UTC by default.
type Config struct {
	Enabled  *bool         `yaml:"enabled"`            // Whether the maintenance period is enabled. Enabled by default if nil.
	Start    string        `yaml:"start,omitempty"`    // Time at which the maintenance period starts (e.g. 23:00)
	Duration time.Duration `yaml:"duration,omitempty"` // Duration of the maintenance period (e.g. 4h)
	Timezone string        `yaml:"timezone,omitempty"` // Timezone in string format which the maintenance period is configured (e.g. America/Sao_Paulo)

	// Every is a list of days of the week during which maintenance period applies.
	// See longDayNames for list of valid values.
	// Every day if empty.
	Every []string `yaml:"every,omitempty"`

	timezoneLocation            *time.Location
	durationToStartFromMidnight time.Duration
}

func GetDefaultConfig() *Config {
	defaultValue := false
	return &Config{
		Enabled: &defaultValue,
	}
}

// IsEnabled returns whether maintenance is enabled or not
func (c *Config) IsEnabled() bool {
	if c.Enabled == nil {
		return true
	}
	return *c.Enabled
}

// ValidateAndSetDefaults validates the maintenance configuration and sets the default values if necessary.
//
// Must be called once in the application's lifecycle before IsUnderMaintenance is called, since it
// also sets durationToStartFromMidnight.
func (c *Config) ValidateAndSetDefaults() error {
	if c == nil || !c.IsEnabled() {
		// Don't waste time validating if maintenance is not enabled.
		return nil
	}
	for _, day := range c.Every {
		isDayValid := slices.Contains(longDayNames, day)
		if !isDayValid {
			return errInvalidDayName
		}
	}
	var err error
	c.durationToStartFromMidnight, err = hhmmToDuration(c.Start)
	if err != nil {
		return err
	}
	if c.Duration <= 0 || c.Duration > 24*time.Hour {
		return errInvalidMaintenanceDuration
	}
	if c.Timezone != "" {
		c.timezoneLocation, err = time.LoadLocation(c.Timezone)
		if err != nil {
			return fmt.Errorf("%w: %w", errInvalidTimezone, err)
		}
	} else {
		c.Timezone = "UTC"
		c.timezoneLocation = time.UTC
	}
	return nil
}

// IsUnderMaintenance checks whether the endpoints that Gatus monitors are within the configured maintenance window
func (c *Config) IsUnderMaintenance() bool {
	if !c.IsEnabled() {
		return false
	}
	now := time.Now()
	if c.timezoneLocation != nil {
		now = now.In(c.timezoneLocation)
	}
	adjustedDate := now.Day()
	if now.Hour() < int(c.durationToStartFromMidnight.Hours()) {
		// if time in maintenance window is later than now, treat it as yesterday
		adjustedDate--
	}
	// Set to midnight prior to adding duration
	dayWhereMaintenancePeriodWouldStart := time.Date(now.Year(), now.Month(), adjustedDate, 0, 0, 0, 0, now.Location())
	hasMaintenanceEveryDay := len(c.Every) == 0
	hasMaintenancePeriodScheduledToStartOnThatWeekday := slices.Contains(c.Every, dayWhereMaintenancePeriodWouldStart.Weekday().String())
	if !hasMaintenanceEveryDay && !hasMaintenancePeriodScheduledToStartOnThatWeekday {
		// The day when the maintenance period would start is not scheduled
		// to have any maintenance, so we can just return false.
		return false
	}
	startOfMaintenancePeriod := dayWhereMaintenancePeriodWouldStart.Add(c.durationToStartFromMidnight)
	endOfMaintenancePeriod := startOfMaintenancePeriod.Add(c.Duration)
	return now.After(startOfMaintenancePeriod) && now.Before(endOfMaintenancePeriod)
}

func hhmmToDuration(s string) (time.Duration, error) {
	if len(s) != 5 {
		return 0, errInvalidMaintenanceStartFormat
	}
	var hours, minutes int
	var err error
	if hours, err = extractNumericalValueFromPotentiallyZeroPaddedString(s[:2]); err != nil {
		return 0, err
	}
	if minutes, err = extractNumericalValueFromPotentiallyZeroPaddedString(s[3:5]); err != nil {
		return 0, err
	}
	duration := (time.Duration(hours) * time.Hour) + (time.Duration(minutes) * time.Minute)
	if hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || duration < 0 || duration >= 24*time.Hour {
		return 0, errInvalidMaintenanceStartFormat
	}
	return duration, nil
}

func extractNumericalValueFromPotentiallyZeroPaddedString(s string) (int, error) {
	return strconv.Atoi(strings.TrimPrefix(s, "0"))
}
```

**Como importar.** Tabela `janelas_manutencao (cliente_id, alvo_id NULL, inicio 'HH:MM', duracao_min, dias 'Mon,Tue', ativo)`
e uma função JS `emManutencao(janela, agora)` que faz a mesma conta em horário de Brasília (use
`Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', ... })` para obter dia/hora locais).
Use também para suprimir alertas do PMon quando o técnico agenda manutenção do Windows. **Armadilhas:** o código
original faz `adjustedDate--` comparando só a hora (não os minutos) — uma janela `23:30` às `23:10` é tratada como "de
hoje"; está correto, mas teste os limites (`23:59`, `00:00`, duração de 24 h). Esforço: pequeno.

### 6. Endpoints externos + heartbeat (batimento)

**O que faz.** Um script do cliente (backup do servidor, rotina do ERP, tarefa agendada) faz
`POST /api/v1/endpoints/<grupo>_<nome>/external?success=true|false&error=<texto>&duration=<5s>` com
`Authorization: Bearer <token>`. O Gatus grava o resultado e passa pelo mesmo motor de alertas. Com `heartbeat.interval`
(mín. 10 s), um laço verifica se chegou resultado dentro do intervalo; se não, grava uma falha
`heartbeat: no update received within <intervalo>` e alerta ("o backup não rodou").

**Código (Apache-2.0):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/config/endpoint/external_endpoint.go#L1-L113 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package endpoint

import (
	"errors"
	"time"

	"github.com/TwiN/gatus/v5/alerting/alert"
	"github.com/TwiN/gatus/v5/config/endpoint/heartbeat"
	"github.com/TwiN/gatus/v5/config/key"
	"github.com/TwiN/gatus/v5/config/maintenance"
)

var (
	// ErrExternalEndpointWithNoToken is the error with which Gatus will panic if an external endpoint is configured without a token.
	ErrExternalEndpointWithNoToken = errors.New("you must specify a token for each external endpoint")

	// ErrExternalEndpointHeartbeatIntervalTooLow is the error with which Gatus will panic if an external endpoint's heartbeat interval is less than 10 seconds.
	ErrExternalEndpointHeartbeatIntervalTooLow = errors.New("heartbeat interval must be at least 10 seconds")
)

// ExternalEndpoint is an endpoint whose result is pushed from outside Gatus, which means that
// said endpoints are not monitored by Gatus itself; Gatus only displays their results and takes
// care of alerting
type ExternalEndpoint struct {
	// Enabled defines whether to enable the monitoring of the endpoint
	Enabled *bool `yaml:"enabled,omitempty"`

	// Name of the endpoint. Can be anything.
	Name string `yaml:"name"`

	// Group the endpoint is a part of. Used for grouping multiple endpoints together on the front end.
	Group string `yaml:"group,omitempty"`

	// Token is the bearer token that must be provided through the Authorization header to push results to the endpoint
	Token string `yaml:"token,omitempty"`

	// Alerts is the alerting configuration for the endpoint in case of failure
	Alerts []*alert.Alert `yaml:"alerts,omitempty"`

	// MaintenanceWindow is the configuration for per-endpoint maintenance windows
	MaintenanceWindows []*maintenance.Config `yaml:"maintenance-windows,omitempty"`

	// Heartbeat is the configuration that checks if the external endpoint has received new results when it should have.
	Heartbeat heartbeat.Config `yaml:"heartbeat,omitempty"`

	// NumberOfFailuresInARow is the number of unsuccessful evaluations in a row
	NumberOfFailuresInARow int `yaml:"-"`

	// NumberOfSuccessesInARow is the number of successful evaluations in a row
	NumberOfSuccessesInARow int `yaml:"-"`

	// LastReminderSent is the time at which the last reminder was sent for this endpoint.
	// External endpoints run alerting against a converted copy (see ToEndpoint),
	// so the copy's value must be synced back here after every HandleAlerting
	// call, or every heartbeat tick / pushed result would see a zero value and
	// re-send the alert, ignoring minimum-reminder-interval (#1765).
	LastReminderSent time.Time `yaml:"-"`
}

// ValidateAndSetDefaults validates the ExternalEndpoint and sets the default values
func (externalEndpoint *ExternalEndpoint) ValidateAndSetDefaults() error {
	if err := validateEndpointNameGroupAndAlerts(externalEndpoint.Name, externalEndpoint.Group, externalEndpoint.Alerts); err != nil {
		return err
	}
	if len(externalEndpoint.Token) == 0 {
		return ErrExternalEndpointWithNoToken
	}
	if externalEndpoint.Heartbeat.Interval != 0 && externalEndpoint.Heartbeat.Interval < 10*time.Second {
		// If the heartbeat interval is set (non-0), it must be at least 10 seconds.
		return ErrExternalEndpointHeartbeatIntervalTooLow
	}
	for _, maintenanceWindow := range externalEndpoint.MaintenanceWindows {
		if err := maintenanceWindow.ValidateAndSetDefaults(); err != nil {
			return err
		}
	}
	return nil
}

// IsEnabled returns whether the endpoint is enabled or not
func (externalEndpoint *ExternalEndpoint) IsEnabled() bool {
	if externalEndpoint.Enabled == nil {
		return true
	}
	return *externalEndpoint.Enabled
}

// DisplayName returns an identifier made up of the Name and, if not empty, the Group.
func (externalEndpoint *ExternalEndpoint) DisplayName() string {
	if len(externalEndpoint.Group) > 0 {
		return externalEndpoint.Group + "/" + externalEndpoint.Name
	}
	return externalEndpoint.Name
}

// Key returns the unique key for the Endpoint
func (externalEndpoint *ExternalEndpoint) Key() string {
	return key.ConvertGroupAndNameToKey(externalEndpoint.Group, externalEndpoint.Name)
}

// ToEndpoint converts the ExternalEndpoint to an Endpoint
func (externalEndpoint *ExternalEndpoint) ToEndpoint() *Endpoint {
	endpoint := &Endpoint{
		Enabled:                 externalEndpoint.Enabled,
		Name:                    externalEndpoint.Name,
		Group:                   externalEndpoint.Group,
		Alerts:                  externalEndpoint.Alerts,
		NumberOfFailuresInARow:  externalEndpoint.NumberOfFailuresInARow,
		NumberOfSuccessesInARow: externalEndpoint.NumberOfSuccessesInARow,
		LastReminderSent:        externalEndpoint.LastReminderSent,
	}
	return endpoint
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/config/endpoint/heartbeat/heartbeat.go#L1-L11 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package heartbeat

import "time"

// Config used to check if the external endpoint has received new results when it should have.
// This configuration is used to trigger alerts when an external endpoint has no new results for a defined period of time
type Config struct {
	// Interval is the time interval at which Gatus verifies whether the external endpoint has received new results
	// If no new result is received within the interval, the endpoint is marked as failed and alerts are triggered
	Interval time.Duration `yaml:"interval"`
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/api/external_endpoint.go#L1-L97 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package api

import (
	"errors"
	"strings"
	"time"

	"github.com/TwiN/gatus/v5/config"
	"github.com/TwiN/gatus/v5/config/endpoint"
	"github.com/TwiN/gatus/v5/metrics"
	"github.com/TwiN/gatus/v5/storage/store"
	"github.com/TwiN/gatus/v5/storage/store/common"
	"github.com/TwiN/gatus/v5/watchdog"
	"github.com/TwiN/logr"
	"github.com/gofiber/fiber/v2"
)

func CreateExternalEndpointResult(cfg *config.Config) fiber.Handler {
	extraLabels := cfg.GetUniqueExtraMetricLabels()
	return func(c *fiber.Ctx) error {
		// Check if the success query parameter is present
		success, exists := c.Queries()["success"]
		if !exists || (success != "true" && success != "false") {
			return c.Status(400).SendString("missing or invalid success query parameter")
		}
		// Check if the authorization bearer token header is correct
		authorizationHeader := string(c.Request().Header.Peek("Authorization"))
		if !strings.HasPrefix(authorizationHeader, "Bearer ") {
			return c.Status(401).SendString("invalid Authorization header")
		}
		token := strings.TrimSpace(strings.TrimPrefix(authorizationHeader, "Bearer "))
		if len(token) == 0 {
			return c.Status(401).SendString("bearer token must not be empty")
		}
		key := c.Params("key")
		externalEndpoint := cfg.GetExternalEndpointByKey(key)
		if externalEndpoint == nil {
			logr.Errorf("[api.CreateExternalEndpointResult] External endpoint with key=%s not found", key)
			return c.Status(404).SendString("not found")
		}
		if externalEndpoint.Token != token {
			logr.Errorf("[api.CreateExternalEndpointResult] Invalid token for external endpoint with key=%s", key)
			return c.Status(401).SendString("invalid token")
		}
		// Persist the result in the storage
		result := &endpoint.Result{
			Timestamp: time.Now(),
			Success:   c.QueryBool("success"),
			Errors:    []string{},
		}
		if len(c.Query("duration")) > 0 {
			parsedDuration, err := time.ParseDuration(c.Query("duration"))
			if err != nil {
				logr.Errorf("[api.CreateExternalEndpointResult] Invalid duration from string=%s with error: %s", c.Query("duration"), err.Error())
				return c.Status(400).SendString("invalid duration: " + err.Error())
			}
			result.Duration = parsedDuration
		}
		if errorFromQuery := c.Query("error"); !result.Success && len(errorFromQuery) > 0 {
			result.AddError(errorFromQuery)
		}
		convertedEndpoint := externalEndpoint.ToEndpoint()
		if err := store.Get().InsertEndpointResult(convertedEndpoint, result); err != nil {
			if errors.Is(err, common.ErrEndpointNotFound) {
				return c.Status(404).SendString(err.Error())
			}
			logr.Errorf("[api.CreateExternalEndpointResult] Failed to insert result in storage: %s", err.Error())
			return c.Status(500).SendString(err.Error())
		}
		logr.Infof("[api.CreateExternalEndpointResult] Successfully inserted result for external endpoint with key=%s and success=%s", c.Params("key"), success)
		inEndpointMaintenanceWindow := false
		for _, maintenanceWindow := range externalEndpoint.MaintenanceWindows {
			if maintenanceWindow.IsUnderMaintenance() {
				logr.Debug("[api.CreateExternalEndpointResult] Under endpoint maintenance window")
				inEndpointMaintenanceWindow = true
			}
		}
		// Check if an alert should be triggered or resolved
		if !cfg.Maintenance.IsUnderMaintenance() && !inEndpointMaintenanceWindow {
			watchdog.HandleAlerting(convertedEndpoint, result, cfg.Alerting)
			// Sync the counters and the reminder clock back; LastReminderSent
			// lives on the converted copy and would otherwise reset to zero on
			// every pushed result, re-sending the alert and ignoring
			// minimum-reminder-interval (#1765).
			externalEndpoint.NumberOfSuccessesInARow = convertedEndpoint.NumberOfSuccessesInARow
			externalEndpoint.NumberOfFailuresInARow = convertedEndpoint.NumberOfFailuresInARow
			externalEndpoint.LastReminderSent = convertedEndpoint.LastReminderSent
		} else {
			logr.Debug("[api.CreateExternalEndpointResult] Not handling alerting because currently in the maintenance window")
		}
		if cfg.Metrics {
			metrics.PublishMetricsForEndpoint(convertedEndpoint, result, extraLabels)
		}
		// Return the result
		return c.Status(200).SendString("")
	}
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/watchdog/external_endpoint.go#L1-L89 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
package watchdog

import (
	"context"
	"time"

	"github.com/TwiN/gatus/v5/config"
	"github.com/TwiN/gatus/v5/config/endpoint"
	"github.com/TwiN/gatus/v5/metrics"
	"github.com/TwiN/gatus/v5/storage/store"
	"github.com/TwiN/logr"
)

func monitorExternalEndpointHeartbeat(ee *endpoint.ExternalEndpoint, cfg *config.Config, extraLabels []string, ctx context.Context) {
	ticker := time.NewTicker(ee.Heartbeat.Interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			logr.Warnf("[watchdog.monitorExternalEndpointHeartbeat] Canceling current execution of group=%s; endpoint=%s; key=%s", ee.Group, ee.Name, ee.Key())
			return
		case <-ticker.C:
			executeExternalEndpointHeartbeat(ee, cfg, extraLabels)
		}
	}
}

func executeExternalEndpointHeartbeat(ee *endpoint.ExternalEndpoint, cfg *config.Config, extraLabels []string) {
	// Acquire semaphore to limit concurrent external endpoint monitoring
	if err := monitoringSemaphore.Acquire(ctx, 1); err != nil {
		// Only fails if context is cancelled (during shutdown)
		logr.Debugf("[watchdog.executeExternalEndpointHeartbeat] Context cancelled, skipping execution: %s", err.Error())
		return
	}
	defer monitoringSemaphore.Release(1)
	// If there's a connectivity checker configured, check if Gatus has internet connectivity
	if cfg.Connectivity != nil && cfg.Connectivity.Checker != nil && !cfg.Connectivity.Checker.IsConnected() {
		logr.Infof("[watchdog.monitorExternalEndpointHeartbeat] No connectivity; skipping execution")
		return
	}
	logr.Debugf("[watchdog.monitorExternalEndpointHeartbeat] Checking heartbeat for group=%s; endpoint=%s; key=%s", ee.Group, ee.Name, ee.Key())
	convertedEndpoint := ee.ToEndpoint()
	hasReceivedResultWithinHeartbeatInterval, err := store.Get().HasEndpointStatusNewerThan(ee.Key(), time.Now().Add(-ee.Heartbeat.Interval))
	if err != nil {
		logr.Errorf("[watchdog.monitorExternalEndpointHeartbeat] Failed to check if endpoint has received a result within the heartbeat interval: %s", err.Error())
		return
	}
	if hasReceivedResultWithinHeartbeatInterval {
		// If we received a result within the heartbeat interval, we don't want to create a successful result, so we
		// skip the rest. We don't have to worry about alerting or metrics, because if the previous heartbeat failed
		// while this one succeeds, it implies that there was a new result pushed, and that result being pushed
		// should've resolved the alert.
		logr.Infof("[watchdog.monitorExternalEndpointHeartbeat] Checked heartbeat for group=%s; endpoint=%s; key=%s; success=%v; errors=%d", ee.Group, ee.Name, ee.Key(), hasReceivedResultWithinHeartbeatInterval, 0)
		return
	}
	// All code after this point assumes the heartbeat failed
	result := &endpoint.Result{
		Timestamp: time.Now(),
		Success:   false,
		Errors:    []string{"heartbeat: no update received within " + ee.Heartbeat.Interval.String()},
	}
	if cfg.Metrics {
		metrics.PublishMetricsForEndpoint(convertedEndpoint, result, extraLabels)
	}
	UpdateEndpointStatus(convertedEndpoint, result)
	logr.Infof("[watchdog.monitorExternalEndpointHeartbeat] Checked heartbeat for group=%s; endpoint=%s; key=%s; success=%v; errors=%d; duration=%s", ee.Group, ee.Name, ee.Key(), result.Success, len(result.Errors), result.Duration.Round(time.Millisecond))
	inEndpointMaintenanceWindow := false
	for _, maintenanceWindow := range ee.MaintenanceWindows {
		if maintenanceWindow.IsUnderMaintenance() {
			logr.Debug("[watchdog.monitorExternalEndpointHeartbeat] Under endpoint maintenance window")
			inEndpointMaintenanceWindow = true
		}
	}
	if !cfg.Maintenance.IsUnderMaintenance() && !inEndpointMaintenanceWindow {
		HandleAlerting(convertedEndpoint, result, cfg.Alerting)
		// Sync the failure/success counters and the reminder clock back to
		// the external endpoint; alert Triggered flags already stick because
		// ToEndpoint shares the Alerts slice, but LastReminderSent lives on
		// the converted copy and would otherwise reset to zero on every
		// heartbeat tick, re-sending the alert and ignoring
		// minimum-reminder-interval (#1765).
		ee.NumberOfSuccessesInARow = convertedEndpoint.NumberOfSuccessesInARow
		ee.NumberOfFailuresInARow = convertedEndpoint.NumberOfFailuresInARow
		ee.LastReminderSent = convertedEndpoint.LastReminderSent
	} else {
		logr.Debug("[watchdog.monitorExternalEndpointHeartbeat] Not handling alerting because currently in the maintenance window")
	}
	logr.Debugf("[watchdog.monitorExternalEndpointHeartbeat] Waiting for interval=%s before checking heartbeat for group=%s endpoint=%s (key=%s) again", ee.Heartbeat.Interval, ee.Group, ee.Name, ee.Key())
}
```

**Como importar (Node/Express).** Rota `POST /api/pulso/:chave` **sem sessão**, autenticada por token próprio de cada
pulso (guarde só o hash SHA-256 do token; compare com `crypto.timingSafeEqual`), limite de taxa por IP, e registro em
`pulsos_resultados`. Um `setInterval` de 1 min procura pulsos com `ultimo_resultado < agora − intervalo` e gera evento
"Rotina X do cliente Y não avisou há N h" pelo mesmo canal de alertas do Monitor. Respeite as janelas de manutenção.
**Armadilhas:** (1) o token vem no cabeçalho, nunca na URL (fica em log do Cloudflare); (2) rota pública precisa entrar
nas permissões/limites do `security.js`; (3) o bug #1765 do próprio Gatus (contador de lembrete zerado a cada chamada
porque o alerta roda numa cópia) — guarde `ultimo_lembrete` no banco, não em objeto temporário; (4) isolar por empresa
(`req.company` / tenant). Testes: pulso chega → ok; não chega → evento; token errado → 401 sem vazar se a chave existe
(o Gatus devolve 404 para chave inexistente, o que revela quais chaves existem — prefira 401 nos dois casos).
Esforço: pequeno a médio.

### 7. Motor de alerta com limiar e lembrete (`watchdog/alerting.go`)

**O que faz.** Conta falhas e sucessos seguidos. Abre o alerta quando `falhas_seguidas >= failure-threshold` (padrão 3),
reenvia lembrete se `minimum-reminder-interval` passou, e resolve quando `sucessos_seguidos >= success-threshold`
(padrão 2), avisando "resolvido" se `send-on-resolved`. Evita alerta por uma falha isolada.

**Código (Apache-2.0):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/watchdog/alerting.go#L15-L25 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
// HandleAlerting takes care of alerts to resolve and alerts to trigger based on result success or failure
func HandleAlerting(ep *endpoint.Endpoint, result *endpoint.Result, alertingConfig *alerting.Config) {
	if alertingConfig == nil {
		return
	}
	if result.Success {
		handleAlertsToResolve(ep, result, alertingConfig)
	} else {
		handleAlertsToTrigger(ep, result, alertingConfig)
	}
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/watchdog/alerting.go#L27-L81 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
func handleAlertsToTrigger(ep *endpoint.Endpoint, result *endpoint.Result, alertingConfig *alerting.Config) {
	ep.NumberOfSuccessesInARow = 0
	ep.NumberOfFailuresInARow++
	// Store the current LastReminderSent time so all alert providers use the same reference time for reminder checks
	// This is important in case there are multiple alerts: if the first one sends a reminder, it would update the value
	// of ep.LastReminderSent (since ep is a pointer), so the second one would never send a reminder, even if it was due.
	// By storing the value in a local variable, we ensure all alerts use the same reference
	lastReminderSent := ep.LastReminderSent
	for _, endpointAlert := range ep.Alerts {
		// If the alert hasn't been triggered, move to the next one
		if !endpointAlert.IsEnabled() || endpointAlert.FailureThreshold > ep.NumberOfFailuresInARow {
			continue
		}
		// Determine if an initial alert should be sent
		sendInitialAlert := !endpointAlert.Triggered
		// Determine if a reminder should be sent
		sendReminder := endpointAlert.Triggered && endpointAlert.MinimumReminderInterval > 0 && time.Since(lastReminderSent) >= endpointAlert.MinimumReminderInterval
		// If neither initial alert nor reminder needs to be sent, skip to the next alert
		if !sendInitialAlert && !sendReminder {
			logr.Debugf("[watchdog.handleAlertsToTrigger] Alert for endpoint=%s with description='%s' is not due for triggering or reminding, skipping", ep.Name, endpointAlert.GetDescription())
			continue
		}
		alertProvider := alertingConfig.GetAlertingProviderByAlertType(endpointAlert.Type)
		if alertProvider != nil {
			logr.Infof("[watchdog.handleAlertsToTrigger] Sending %s alert because alert for endpoint with key=%s with description='%s' has been TRIGGERED", endpointAlert.Type, ep.Key(), endpointAlert.GetDescription())
			var err error
			alertType := "reminder"
			if sendInitialAlert {
				alertType = "initial"
			}
			log.Printf("[watchdog.handleAlertsToTrigger] Sending %s %s alert because alert for endpoint=%s with description='%s' has been TRIGGERED", alertType, endpointAlert.Type, ep.Name, endpointAlert.GetDescription())
			if os.Getenv("MOCK_ALERT_PROVIDER") == "true" {
				if os.Getenv("MOCK_ALERT_PROVIDER_ERROR") == "true" {
					err = errors.New("error")
				}
			} else {
				err = alertProvider.Send(ep, endpointAlert, result, false)
			}
			if err != nil {
				logr.Errorf("[watchdog.handleAlertsToTrigger] Failed to send an alert for endpoint with key=%s: %s", ep.Key(), err.Error())
			} else {
				// Mark initial alert as triggered and update last reminder time
				if sendInitialAlert {
					endpointAlert.Triggered = true
				}
				ep.LastReminderSent = time.Now()
				if err := store.Get().UpsertTriggeredEndpointAlert(ep, endpointAlert); err != nil {
					logr.Errorf("[watchdog.handleAlertsToTrigger] Failed to persist triggered endpoint alert for endpoint with key=%s: %s", ep.Key(), err.Error())
				}
			}
		} else {
			logr.Warnf("[watchdog.handleAlertsToTrigger] Not sending alert of type=%s endpoint with key=%s despite being TRIGGERED, because the provider wasn't configured properly", endpointAlert.Type, ep.Key())
		}
	}
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/watchdog/alerting.go#L83-L118 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
func handleAlertsToResolve(ep *endpoint.Endpoint, result *endpoint.Result, alertingConfig *alerting.Config) {
	ep.NumberOfSuccessesInARow++
	for _, endpointAlert := range ep.Alerts {
		isStillBelowSuccessThreshold := endpointAlert.SuccessThreshold > ep.NumberOfSuccessesInARow
		if isStillBelowSuccessThreshold && endpointAlert.IsEnabled() && endpointAlert.Triggered {
			// Persist NumberOfSuccessesInARow
			if err := store.Get().UpsertTriggeredEndpointAlert(ep, endpointAlert); err != nil {
				logr.Errorf("[watchdog.handleAlertsToResolve] Failed to update triggered endpoint alert for endpoint with key=%s: %s", ep.Key(), err.Error())
			}
		}
		if !endpointAlert.IsEnabled() || !endpointAlert.Triggered || isStillBelowSuccessThreshold {
			continue
		}
		// Even if the alert provider returns an error, we still set the alert's Triggered variable to false.
		// Further explanation can be found on Alert's Triggered field.
		endpointAlert.Triggered = false
		if err := store.Get().DeleteTriggeredEndpointAlert(ep, endpointAlert); err != nil {
			logr.Errorf("[watchdog.handleAlertsToResolve] Failed to delete persisted triggered endpoint alert for endpoint with key=%s: %s", ep.Key(), err.Error())
		}
		if !endpointAlert.IsSendingOnResolved() {
			logr.Debugf("[watchdog.handleAlertsToResolve] Not sending request to provider of alert with type=%s for endpoint with key=%s despite being RESOLVED, because send-on-resolved is set to false", endpointAlert.Type, ep.Key())
			continue
		}
		alertProvider := alertingConfig.GetAlertingProviderByAlertType(endpointAlert.Type)
		if alertProvider != nil {
			logr.Infof("[watchdog.handleAlertsToResolve] Sending %s alert because alert for endpoint with key=%s with description='%s' has been RESOLVED", endpointAlert.Type, ep.Key(), endpointAlert.GetDescription())
			err := alertProvider.Send(ep, endpointAlert, result, true)
			if err != nil {
				logr.Errorf("[watchdog.handleAlertsToResolve] Failed to send an alert for endpoint with key=%s: %s", ep.Key(), err.Error())
			}
		} else {
			logr.Warnf("[watchdog.handleAlertsToResolve] Not sending alert of type=%s for endpoint with key=%s despite being RESOLVED, because the provider wasn't configured properly", endpointAlert.Type, ep.Key())
		}
	}
	ep.NumberOfFailuresInARow = 0
}
```

**Como importar.** Mesma lógica em JS, com estado no SQLite (`falhas_seguidas`, `sucessos_seguidos`, `alerta_aberto`,
`ultimo_lembrete`) para sobreviver a reinício do container. Esforço: pequeno.

### 8. Selos SVG (`api/badge.go`)

**O que faz.** Gera SVG de 2 cores ("uptime 7d | 99.95%", "health | up") calculando a largura pelo número de caracteres,
com cor pela faixa (≥ 97,5% verde … < 92,5% vermelho; tempo de resposta por limiares configuráveis).

**Código (Apache-2.0):**

```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/api/badge.go#L20-L38 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
const (
	badgeColorHexAwesome  = "#40cc11"
	badgeColorHexGreat    = "#94cc11"
	badgeColorHexGood     = "#ccd311"
	badgeColorHexPassable = "#ccb311"
	badgeColorHexBad      = "#cc8111"
	badgeColorHexVeryBad  = "#c7130a"
)

const (
	HealthStatusUp      = "up"
	HealthStatusDown    = "down"
	HealthStatusUnknown = "?"
)

var (
	badgeColors = []string{badgeColorHexAwesome, badgeColorHexGreat, badgeColorHexGood, badgeColorHexPassable, badgeColorHexBad}
)

```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/api/badge.go#L178-L229 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
func generateUptimeBadgeSVG(duration string, uptime float64) []byte {
	var labelWidth, valueWidth, valueWidthAdjustment int
	switch duration {
	case "30d":
		labelWidth = 70
	case "7d":
		labelWidth = 65
	case "24h":
		labelWidth = 70
	case "1h":
		labelWidth = 65
	default:
	}
	color := getBadgeColorFromUptime(uptime)
	sanitizedValue := strings.TrimRight(strings.TrimRight(fmt.Sprintf("%.2f", uptime*100), "0"), ".") + "%"
	if strings.Contains(sanitizedValue, ".") {
		valueWidthAdjustment = -10
	}
	valueWidth = (len(sanitizedValue) * 11) + valueWidthAdjustment
	width := labelWidth + valueWidth
	labelX := labelWidth / 2
	valueX := labelWidth + (valueWidth / 2)
	svg := []byte(fmt.Sprintf(`<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="20">
  <linearGradient id="b" x2="0" y2="100%%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <mask id="a">
    <rect width="%d" height="20" rx="3" fill="#fff"/>
  </mask>
  <g mask="url(#a)">
    <path fill="#555" d="M0 0h%dv20H0z"/>
    <path fill="%s" d="M%d 0h%dv20H%dz"/>
    <path fill="url(#b)" d="M0 0h%dv20H0z"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11">
    <text x="%d" y="15" fill="#010101" fill-opacity=".3">
      uptime %s
    </text>
    <text x="%d" y="14">
      uptime %s
    </text>
    <text x="%d" y="15" fill="#010101" fill-opacity=".3">
      %s
    </text>
    <text x="%d" y="14">
      %s
    </text>
  </g>
</svg>`, width, width, labelWidth, color, labelWidth, valueWidth, labelWidth, width, labelX, duration, labelX, duration, valueX, sanitizedValue, valueX, sanitizedValue))
	return svg
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/api/badge.go#L231-L244 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
func getBadgeColorFromUptime(uptime float64) string {
	if uptime >= 0.975 {
		return badgeColorHexAwesome
	} else if uptime >= 0.95 {
		return badgeColorHexGreat
	} else if uptime >= 0.9 {
		return badgeColorHexGood
	} else if uptime >= 0.8 {
		return badgeColorHexPassable
	} else if uptime >= 0.65 {
		return badgeColorHexBad
	}
	return badgeColorHexVeryBad
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/api/badge.go#L246-L294 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
func generateResponseTimeBadgeSVG(duration string, averageResponseTime int, key string, cfg *config.Config) []byte {
	var labelWidth, valueWidth int
	switch duration {
	case "30d":
		labelWidth = 110
	case "7d":
		labelWidth = 105
	case "24h":
		labelWidth = 110
	case "1h":
		labelWidth = 105
	default:
	}
	color := getBadgeColorFromResponseTime(averageResponseTime, key, cfg)
	sanitizedValue := strconv.Itoa(averageResponseTime) + "ms"
	valueWidth = len(sanitizedValue) * 11
	width := labelWidth + valueWidth
	labelX := labelWidth / 2
	valueX := labelWidth + (valueWidth / 2)
	svg := []byte(fmt.Sprintf(`<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="20">
  <linearGradient id="b" x2="0" y2="100%%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <mask id="a">
    <rect width="%d" height="20" rx="3" fill="#fff"/>
  </mask>
  <g mask="url(#a)">
    <path fill="#555" d="M0 0h%dv20H0z"/>
    <path fill="%s" d="M%d 0h%dv20H%dz"/>
    <path fill="url(#b)" d="M0 0h%dv20H0z"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11">
    <text x="%d" y="15" fill="#010101" fill-opacity=".3">
      response time %s
    </text>
    <text x="%d" y="14">
      response time %s
    </text>
    <text x="%d" y="15" fill="#010101" fill-opacity=".3">
      %s
    </text>
    <text x="%d" y="14">
      %s
    </text>
  </g>
</svg>`, width, width, labelWidth, color, labelWidth, valueWidth, labelWidth, width, labelX, duration, labelX, duration, valueX, sanitizedValue, valueX, sanitizedValue))
	return svg
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/api/badge.go#L296-L308 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
func getBadgeColorFromResponseTime(responseTime int, key string, cfg *config.Config) string {
	thresholds := ui.GetDefaultConfig().Badge.ResponseTime.Thresholds
	if endpoint := cfg.GetEndpointByKey(key); endpoint != nil {
		thresholds = endpoint.UIConfig.Badge.ResponseTime.Thresholds
	}
	// the threshold config requires 5 values, so we can be sure it's set here
	for i := range 5 {
		if responseTime <= thresholds[i] {
			return badgeColors[i]
		}
	}
	return badgeColorHexVeryBad
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/api/badge.go#L310-L357 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
func generateHealthBadgeSVG(healthStatus string) []byte {
	var labelWidth, valueWidth int
	switch healthStatus {
	case HealthStatusUp:
		valueWidth = 28
	case HealthStatusDown:
		valueWidth = 44
	case HealthStatusUnknown:
		valueWidth = 10
	default:
	}
	color := getBadgeColorFromHealth(healthStatus)
	labelWidth = 48

	width := labelWidth + valueWidth
	labelX := labelWidth / 2
	valueX := labelWidth + (valueWidth / 2)
	svg := []byte(fmt.Sprintf(`<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="20">
  <linearGradient id="b" x2="0" y2="100%%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <mask id="a">
    <rect width="%d" height="20" rx="3" fill="#fff"/>
  </mask>
  <g mask="url(#a)">
    <path fill="#555" d="M0 0h%dv20H0z"/>
    <path fill="%s" d="M%d 0h%dv20H%dz"/>
    <path fill="url(#b)" d="M0 0h%dv20H0z"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11">
    <text x="%d" y="15" fill="#010101" fill-opacity=".3">
      health
    </text>
    <text x="%d" y="14">
      health
    </text>
    <text x="%d" y="15" fill="#010101" fill-opacity=".3">
      %s
    </text>
    <text x="%d" y="14">
      %s
    </text>
  </g>
</svg>`, width, width, labelWidth, color, labelWidth, valueWidth, labelWidth, width, labelX, labelX, valueX, healthStatus, valueX, healthStatus))

	return svg
}
```
```go
// Origem: https://github.com/TwiN/gatus/blob/d3d15d0577b96e0076952006f2a700df650674e7/api/badge.go#L370-L377 — Copyright TwiN (Gatus contributors) — Licença Apache-2.0 (ver licencas/07-gatus-LICENSE.txt)
func getBadgeColorFromHealth(healthStatus string) string {
	if healthStatus == HealthStatusUp {
		return badgeColorHexAwesome
	} else if healthStatus == HealthStatusDown {
		return badgeColorHexVeryBad
	}
	return badgeColorHexPassable
}
```

**Como importar.** Função JS que devolve a string SVG (`res.type('image/svg+xml')`), com `Cache-Control: max-age=60`.
Útil em relatório PDF do cliente e numa futura página de status. **Escape** o texto (nome do serviço) com `&amp;`/`&lt;`
antes de colocar no SVG. O selo é público por natureza: só gere para serviços marcados como "públicos". Esforço: pequeno.

## Avisos

- **Apache-2.0:** manter o aviso de licença e marcar modificações em cada arquivo derivado (ver topo).
- **Logo/nome "Gatus"**: a licença não cede marca; não use o nome/logo no Patrimônio.
- **RDAP/WHOIS**: servidores de registro (Registro.br, Verisign, IANA) têm limite de consultas e termos de uso que
  proíbem consulta em massa/automatizada abusiva. Consulte cada domínio no máximo uma vez por dia, com cache.
- **Provedores de alerta** (Twilio, PagerDuty, Telegram…) têm termos próprios e custos; não copiar credenciais de exemplo.
- **Monitor de site de terceiros**: só monitore endereços do próprio cliente (contrato), com intervalo razoável (≥ 1 min).
- O painel Vue (`web/app`) também é Apache-2.0, mas segue outro padrão visual; nossas telas seguem `ui.js`/`style.css`.
