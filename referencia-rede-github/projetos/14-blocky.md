# 14 · blocky (0xERR0R/blocky)

| Campo | Valor |
|---|---|
| Link | https://github.com/0xERR0R/blocky |
| Estrelas | ~7.260 (levantamento de 28/11/2026) |
| Commit analisado | `520f5982f587` (27/11/2026); última versão publicada no proxy Go: **v0.37.0** |
| Linguagem | Go (módulo `github.com/0xERR0R/blocky`, `go 1.27.1`) |
| Licença | `Apache-2.0` (arquivo `LICENSE`; **não há arquivo `NOTICE`** no commit analisado; os arquivos `.go` não têm cabeçalho de copyright individual — o titular é o autor do repositório, 0xERR0R, e os contribuidores) |
| O que a licença permite | Copiar, modificar e usar comercialmente (inclusive em código fechado), desde que se inclua a licença, se mantenham os avisos, se **marquem os arquivos modificados** e se repasse o `NOTICE` se existir; dá licença de patente dos contribuidores. |
| Maturidade | **Madura e estável**: projeto de 2020, releases frequentes, imagem Docker multi-arquitetura, cobertura de testes alta (Ginkgo), documentação completa, roda em Raspberry Pi e OpenWrt. |

> **Aviso Apache-2.0 (obrigatório ao usar o código abaixo):** ao copiar qualquer trecho para o Patrimônio, mantenha o
> comentário `// Origem: ... Licença Apache-2.0` no arquivo, inclua uma cópia de `licencas/14-blocky-LICENSE.txt` junto
> do código (o projeto **não tem `NOTICE`** no commit analisado — se uma versão futura tiver, ele também precisa ir
> junto) e **marque o que foi modificado** (ex.: `// Modificado por Pegorim Serviços em 2026-11: removido logrus`).
> Usar o blocky **como dependência Go** (`go get`) sem copiar os arquivos também exige levar a licença junto do
> binário distribuído (ex.: pasta `licencas/` dentro do instalador do agente).

## O que o projeto faz

blocky é um **servidor DNS de rede local com bloqueio de anúncios/malware** (concorrente leve do Pi-hole e do AdGuard
Home), escrito em Go, num binário único e sem banco de dados obrigatório. Os PCs do cliente usam o blocky como DNS;
ele encaminha as consultas para resolvedores externos (UDP, DoT, DoH, DoQ), guarda as respostas em cache e **bloqueia**
os domínios que estão em listas (de anúncios, rastreadores, malware, sites adultos) — inclusive quando o bloqueio só
aparece na **resposta** (CNAME ou IP de destino). Tem **grupos por cliente** (o PC da recepção usa as listas "ads" e
"adulto"; o servidor usa só "malware"), **horários** (redes sociais bloqueadas no horário comercial), DNS próprio
para nomes internos, encaminhamento condicional (`empresa.local` → controlador de domínio), registro de consultas em
CSV/MySQL/PostgreSQL, métricas Prometheus, API REST e, desde versões recentes, **estatísticas de 24 h em memória**
(`GET /api/stats`). É exatamente o "DNS filtrado" que o contexto diz que o Patrimônio não tem.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Bloqueio por listas (deny/allow) | Listas externas (HTTP/HTTPS), arquivos locais ou texto embutido no YAML; formato hosts, domínio por linha, curinga `*.x.com` e regex `/.../` | `lists/`, `lists/parsers/`, `resolver/blocking_resolver.go` | **sim** |
| Grupos por cliente | Listas aplicadas por nome do cliente (com curinga `*` e `[0-9]`), IP, sub-rede CIDR ou FQDN | `resolver/blocking_resolver.go` (`clientGroupsIndex`) | **sim** |
| Modo "só lista de permitidos" | Se todos os grupos de um cliente só têm allowlist, tudo fora dela é bloqueado | `determineAllowlistOnlyGroups` | **sim** |
| Bloqueio por horário | Agendas por dia da semana e HH:MM (inclusive atravessando a meia-noite), ligadas a grupos | `config/schedule.go`, `isAnyScheduleActive` | **sim** |
| Inspeção profunda de CNAME e IP de resposta | Bloqueia se o CNAME ou o IP retornado está na lista | `Resolve`, `extractEntryToCheckFromResponse` | **sim** |
| Tipos de resposta ao bloquear | `zeroIp` (0.0.0.0/::), `nxDomain`, `refused` ou IPs próprios (página "bloqueado") | `createBlockHandler`, `*BlockHandler` | **sim** |
| TTL de bloqueio | TTL das respostas bloqueadas (`blockTTL`) | `config.Blocking` | sim |
| Desligar bloqueio temporariamente | API `/api/blocking/disable?duration=5m&groups=ads` e `enable`, `status` | `DisableBlocking`, `api/` | **sim** |
| Recarga periódica das listas | `refreshPeriod` (padrão 4 h), concorrência, estratégia de início (`blocking`/`failOnError`/`fast`), limite de erros por lista | `lists/list_cache.go` | **sim** |
| Download robusto de listas | Tempo-limite, tentativas, espera entre tentativas, cache em disco com ETag/Last-Modified e uso da cópia antiga se a fonte cair | `lists/downloader.go`, `lists/download_cache.go` | **sim** |
| Cache de respostas | TTL mínimo/máximo, cache negativo, pré-busca dos nomes mais usados, Redis para várias instâncias | `resolver/caching_resolver.go`, `redis/` | talvez |
| Resolvedores externos | Grupos de upstream por cliente; estratégias `parallel_best` (2 aleatórios, o mais rápido), `strict` (em ordem), `random`; DoT/DoH/DoQ/DNS Stamps | `resolver/upstream_*`, `parallel_best_resolver.go`, `strict_resolver.go` | talvez |
| Bootstrap DNS | Resolve o nome dos upstreams DoH/DoT na partida | `resolver/bootstrap.go` | não |
| DNS próprio (custom DNS) | Mapeamento nome→IP, subdomínios, reescrita de domínio, arquivo de zona, CNAME, DNS reverso | `resolver/custom_dns_resolver.go`, `rewrite_helper.go` | **sim** |
| Encaminhamento condicional | `empresa.local` → 192.168.0.10; TLD inteiro | `resolver/conditional_upstream_resolver.go` | **sim** |
| Arquivo hosts | Serve `/etc/hosts` (ou outro) como DNS | `resolver/hosts_file_resolver.go` | talvez |
| Nome do cliente | Descobre o nome do cliente por DNS reverso (no roteador), mapeamento fixo ou nome na URL do DoH | `resolver/client_names_resolver.go` | **sim** |
| Filtro por tipo de consulta | Ex.: não responder AAAA | `resolver/filtering_resolver.go` | não |
| FQDN only | Recusa nomes sem ponto | `resolver/fqdn_only_resolver.go` | não |
| Proteção contra DNS rebinding | Descarta respostas públicas que apontam para IP privado | `resolver/rebinding_resolver.go` | sim |
| Limite de taxa por IP | Token bucket por IP; filtro de exemplo para fail2ban | `resolver/rate_limiting_resolver.go`, `rate_limit_store.go` | talvez |
| DNSSEC | Validação própria das respostas (RFC 4033-4035, NSEC/NSEC3), âncoras de confiança | `resolver/dnssec_resolver.go`, `resolver/dnssec/` | não |
| EDE / ECS / DNS64 / SUDN | Códigos de erro estendidos, EDNS Client Subnet, DNS64, nomes de uso especial (RFC 6761) | `resolver/ede_resolver.go`, `ecs_resolver.go`, `dns64_resolver.go`, `sudn_resolver.go` | não |
| Registro de consultas (query log) | Console, CSV por dia, CSV por cliente, MySQL/MariaDB, PostgreSQL, TimescaleDB; retenção em dias; campos escolhíveis | `querylog/`, `resolver/query_logging_resolver.go` | **sim** |
| Estatísticas 24 h em memória | Totais, por tipo de resposta/consulta/código, por hora, top 20 domínios/bloqueados/clientes | `stats/collector.go`, `resolver/stats_resolver.go`, `GET /api/stats` | **sim** |
| Métricas Prometheus + painéis Grafana | Contadores de consultas, cache, listas, erros | `metrics/`, `docs/blocky-grafana.json` | talvez |
| API REST + OpenAPI + CLI | `/api/blocking/*`, `/api/lists/refresh`, `/api/query`, `/api/cache/flush`, `/api/stats`; comando `blocky` | `api/`, `cmd/`, `docs/api/openapi.yaml` | **sim** |
| Protocolos de escuta | DNS UDP/TCP, DoT, DoH (HTTP/2 e HTTP/3), certificado próprio ou gerado | `server/` | talvez |
| Configuração YAML | Um ou vários arquivos, esquema JSON para editor, migração de nomes antigos | `config/`, `docs/config.schema.json` | sim |
| Docker multi-arquitetura, Helm (comunidade) | amd64/arm/arm64/mips | `Dockerfile`, `docs/installation.md` | sim |

## Funções úteis em detalhe

Como o Patrimônio usaria o blocky: há dois caminhos (ver item 6). **(A) rodar o blocky pronto** (contêiner ou binário)
no servidor do cliente, ao lado da mãe, e o Patrimônio só configura (gera o YAML) e lê a API (`/api/stats`,
`/api/blocking/*`) e o registro de consultas; **(B) importar pacotes do blocky dentro da mãe** (Go) para reaproveitar
listas, horários e estatísticas. Os itens 1 a 5 trazem o código literal dos pedaços que valem nos dois casos.

---

### 1. Estatísticas de DNS em janela de 24 h (`stats/collector.go`)

**O que faz e como faz.** Cada consulta vira uma `Sample` (só tipos primitivos — nunca guarda o pacote DNS): tipo de
resposta (`RESOLVED`, `CACHED`, `BLOCKED`, `CUSTOMDNS`, `HOSTSFILE`, `FILTERED`, `NOTFQDN`, `CONDITIONAL`, `SPECIAL`...),
destino final (respondida/descartada/erro), tipo de consulta (A, AAAA, ...), código (NOERROR, NXDOMAIN...), domínio,
cliente e duração. O `Collector` agrega em **baldes por hora** (chave `AAAAMMDDHH` em UTC), mantém só as **últimas
24 horas** (apaga baldes antigos na virada de hora), limita a memória: até 10.000 nomes distintos por hora no balde
atual e, quando o balde fecha, guarda só os 200 maiores de cada mapa (`keepPerHour`), suficiente para um "top 20" de
24 h aproximado. `Snapshot()` funde os baldes e devolve: resumo (consultas, em cache, encaminhadas, bloqueadas,
filtradas, locais, descartadas, erros, tempo médio, taxa de acerto do cache), mapas por tipo, série por hora e
tops (domínios, domínios bloqueados, clientes). Seguro para uso concorrente (`sync.RWMutex`).

**Entradas:** `Sample` por consulta. **Saídas:** `Result` (pronto para JSON).

**Dependências:** só biblioteca padrão + o pacote `model` do blocky (apenas para os nomes de tipo de resposta —
ver `categorize`).

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/stats/collector.go#L1-L531 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
// Package stats provides an in-memory, bounded aggregation of DNS activity
// over a rolling 24h window. It has no dependency on resolvers or HTTP.
package stats

import (
	"maps"
	"sort"
	"sync"
	"time"

	"github.com/0xERR0R/blocky/model"
)

const (
	topN = 20
	// keepPerHour caps the per-hour working set retained for top-N lists once a
	// bucket is closed. It is generous headroom over topN because the window-wide
	// top-N is approximate: a name that never ranks in an hour's top keepPerHour
	// is dropped from that bucket, so under very high cardinality the 24h lists
	// can miss a name whose total would otherwise place it in the top topN.
	keepPerHour       = 10 * topN
	windowHours       = 24
	maxTrackedPerHour = 10_000
	hourLayout        = "2006010215"
)

// Disposition is the final outcome class of a query.
type Disposition int

const (
	DispositionAnswered Disposition = iota
	DispositionDropped
	DispositionErrored
)

// Sample is a single recorded query — primitives only; never retains *dns.Msg.
// Whether the query was blocked is derived from RType (see isBlockedRType), so
// there is a single source of truth for the "blocked" classification.
type Sample struct {
	RType       string
	Disposition Disposition
	QType       string
	RCode       string
	Domain      string
	Client      string
	DurationMs  int64
}

// NameCount is a (name, count) pair for top-N lists.
type NameCount struct {
	Name  string
	Count int
}

// Summary holds the curated outcome categories over the window.
type Summary struct {
	Queries       int
	Cached        int
	Forwarded     int
	Blocked       int
	Filtered      int
	Local         int
	Dropped       int
	Errors        int
	AvgResponseMs int
	CacheHitRate  float64
}

// HourPoint is one point in the per-hour time series.
type HourPoint struct {
	Hour     time.Time
	Queries  int
	Blocked  int
	Filtered int
}

// ListCounts holds current per-group list entry counts (point-in-time).
type ListCounts struct {
	Denylist  map[string]int
	Allowlist map[string]int
}

// Result is the full snapshot returned to the API layer.
type Result struct {
	Start             time.Time
	End               time.Time
	Summary           Summary
	ByResponseType    map[string]int
	ByQueryType       map[string]int
	ByResponseCode    map[string]int
	PerHour           []HourPoint
	TopDomains        []NameCount
	TopBlockedDomains []NameCount
	TopClients        []NameCount
	Lists             ListCounts
	CacheEntries      int
}

type bucket struct {
	hourStart      time.Time
	dropped        int
	errors         int
	durationSumMs  int64
	byResponseType map[string]int
	byQueryType    map[string]int
	byResponseCode map[string]int
	domains        map[string]int
	blockedDomains map[string]int
	clients        map[string]int
}

func newBucket(hourStart time.Time) *bucket {
	return &bucket{
		hourStart:      hourStart,
		byResponseType: map[string]int{},
		byQueryType:    map[string]int{},
		byResponseCode: map[string]int{},
		domains:        map[string]int{},
		blockedDomains: map[string]int{},
		clients:        map[string]int{},
	}
}

// Collector aggregates samples into hourly buckets with a 24h sliding window.
type Collector struct {
	mu           sync.RWMutex
	buckets      map[string]*bucket
	currentKey   string
	startTime    time.Time
	cacheEntries int
	lists        ListCounts
	now          func() time.Time
}

// NewCollector returns a Collector using the wall clock.
func NewCollector() *Collector {
	return newCollectorWithClock(time.Now)
}

func newCollectorWithClock(now func() time.Time) *Collector {
	return &Collector{
		buckets: map[string]*bucket{},
		// Normalize to UTC so every timestamp the API reports (start/end/perHour)
		// is in a single zone, consistent with the UTC-keyed buckets.
		startTime: now().UTC(),
		lists:     ListCounts{Denylist: map[string]int{}, Allowlist: map[string]int{}},
		now:       now,
	}
}

// Record adds one sample. Safe for concurrent use.
func (c *Collector) Record(s Sample) {
	c.mu.Lock()
	defer c.mu.Unlock()

	b := c.currentBucket(c.now())

	// Only answered queries contribute to the response-time average; drops and
	// errors have no meaningful "response" latency.
	if s.Disposition == DispositionAnswered {
		b.durationSumMs += s.DurationMs
	}

	if s.QType != "" {
		b.byQueryType[s.QType]++
	}

	if s.Domain != "" {
		b.domains[s.Domain]++

		if isBlockedRType(s.RType) {
			b.blockedDomains[s.Domain]++
		}
	}

	if s.Client != "" {
		b.clients[s.Client]++
	}

	switch s.Disposition {
	case DispositionDropped:
		b.dropped++
	case DispositionErrored:
		b.errors++
	case DispositionAnswered:
		if s.RType != "" {
			b.byResponseType[s.RType]++
		}

		if s.RCode != "" {
			b.byResponseCode[s.RCode]++
		}
	}
}

// currentBucket returns the bucket for `now`, rolling over on hour change:
// it prunes the just-closed bucket, evicts buckets older than the window, and
// caps the current bucket's working set.
func (c *Collector) currentBucket(now time.Time) *bucket {
	// Key and hourStart both derive from the absolute, UTC-normalized truncated
	// hour, so they can never disagree and every reported timestamp stays in UTC.
	// Formatting the local wall-clock instead would collide across a DST
	// fall-back (two physical hours share one key, skipping rollover) and
	// mislabel buckets in sub-hour-offset zones.
	hourStart := now.Truncate(time.Hour).UTC()
	key := hourStart.Format(hourLayout)

	if key != c.currentKey {
		if old, ok := c.buckets[c.currentKey]; ok {
			pruneBucket(old)
		}

		c.currentKey = key
		c.evict(now)
	}

	b, ok := c.buckets[key]
	if !ok {
		b = newBucket(hourStart)
		c.buckets[key] = b
	}

	capWorkingSet(b)

	return b
}

func (c *Collector) evict(now time.Time) {
	cutoff := now.Add(-windowHours * time.Hour)
	for k, b := range c.buckets {
		// Keep only buckets whose hour starts strictly within the window, so the
		// oldest retained data is never older than windowHours.
		if !b.hourStart.After(cutoff) {
			delete(c.buckets, k)
		}
	}
}

// trackedMaps returns the high-cardinality maps that are bounded by pruning, so
// pruneBucket and capWorkingSet stay in sync when a dimension is added.
func (b *bucket) trackedMaps() []*map[string]int {
	return []*map[string]int{&b.domains, &b.blockedDomains, &b.clients}
}

func pruneBucket(b *bucket) {
	for _, m := range b.trackedMaps() {
		*m = pruneMap(*m)
	}
}

func capWorkingSet(b *bucket) {
	for _, m := range b.trackedMaps() {
		if len(*m) > maxTrackedPerHour {
			*m = pruneMap(*m)
		}
	}
}

// pruneMap keeps only the keepPerHour highest-count entries of m.
func pruneMap(m map[string]int) map[string]int {
	if len(m) <= keepPerHour {
		return m
	}

	top := topNList(m, keepPerHour)
	out := make(map[string]int, keepPerHour)

	for _, nc := range top {
		out[nc.Name] = nc.Count
	}

	return out
}

// SetCacheEntries records the current result-cache size (point-in-time).
func (c *Collector) SetCacheEntries(n int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.cacheEntries = n
}

// SetDenylistCount records the current entry count for a denylist group.
func (c *Collector) SetDenylistCount(group string, n int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.lists.Denylist[group] = n
}

// SetAllowlistCount records the current entry count for an allowlist group.
func (c *Collector) SetAllowlistCount(group string, n int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.lists.Allowlist[group] = n
}

// liveAggregate is the merge of all in-window buckets, computed under the lock.
type liveAggregate struct {
	byResponseType, byQueryType, byResponseCode map[string]int
	domains, blockedDomains, clients            map[string]int
	hourly                                      []*bucket
	durationSum                                 int64
	dropped, errs                               int
	oldest                                      time.Time
}

// mergeLiveBuckets aggregates all buckets within the window. Caller holds the lock.
func (c *Collector) mergeLiveBuckets(now time.Time) liveAggregate {
	agg := liveAggregate{
		byResponseType: map[string]int{},
		byQueryType:    map[string]int{},
		byResponseCode: map[string]int{},
		domains:        map[string]int{},
		blockedDomains: map[string]int{},
		clients:        map[string]int{},
		hourly:         make([]*bucket, 0, len(c.buckets)),
	}

	cutoff := now.Add(-windowHours * time.Hour)

	for _, b := range c.buckets {
		if !b.hourStart.After(cutoff) {
			continue // stale; not yet evicted by a Record
		}

		addInto(agg.byResponseType, b.byResponseType)
		addInto(agg.byQueryType, b.byQueryType)
		addInto(agg.byResponseCode, b.byResponseCode)
		addInto(agg.domains, b.domains)
		addInto(agg.blockedDomains, b.blockedDomains)
		addInto(agg.clients, b.clients)
		agg.dropped += b.dropped
		agg.errs += b.errors
		agg.durationSum += b.durationSumMs
		agg.hourly = append(agg.hourly, b)

		if agg.oldest.IsZero() || b.hourStart.Before(agg.oldest) {
			agg.oldest = b.hourStart
		}
	}

	return agg
}

// Snapshot merges all live buckets into a Result.
func (c *Collector) Snapshot() Result {
	c.mu.RLock()
	defer c.mu.RUnlock()

	now := c.now().UTC()
	agg := c.mergeLiveBuckets(now)

	res := Result{
		Summary:           curatedSummary(agg.byResponseType, agg.dropped, agg.errs, agg.durationSum),
		ByResponseType:    agg.byResponseType,
		ByQueryType:       agg.byQueryType,
		ByResponseCode:    agg.byResponseCode,
		PerHour:           perHour(agg.hourly),
		TopDomains:        topNList(agg.domains, topN),
		TopBlockedDomains: topNList(agg.blockedDomains, topN),
		TopClients:        topNList(agg.clients, topN),
		Lists: ListCounts{
			Denylist:  copyIntMap(c.lists.Denylist),
			Allowlist: copyIntMap(c.lists.Allowlist),
		},
		CacheEntries: c.cacheEntries,
		Start:        c.startTime,
		End:          now,
	}

	if agg.oldest.After(res.Start) {
		res.Start = agg.oldest
	}

	return res
}

// responseCategory is the curated outcome bucket a model.ResponseType maps to.
type responseCategory int

const (
	categoryOther responseCategory = iota
	categoryCached
	categoryForwarded
	categoryBlocked
	categoryFiltered
	categoryLocal
	categoryError
)

// categorize is the single source of truth that maps a model.ResponseType string
// to its curated outcome category. Referencing the model constants (rather than
// bare string literals) keeps this in lockstep with the enum at compile time.
func categorize(rtype string) responseCategory {
	switch rtype {
	case model.ResponseTypeCACHED.String():
		return categoryCached
	case model.ResponseTypeRESOLVED.String(), model.ResponseTypeCONDITIONAL.String():
		return categoryForwarded
	// A denylist hit and a rebinding-protection hit are both queries blocked to
	// protect the client, so both belong in "blocked".
	case model.ResponseTypeBLOCKED.String(), model.ResponseTypeREBIND.String():
		return categoryBlocked
	case model.ResponseTypeFILTERED.String(), model.ResponseTypeNOTFQDN.String():
		// Query-type filtering (e.g. AAAA via filtering.queryTypes) and NOTFQDN
		// rejections are not blocks, so they get their own bucket and no longer
		// inflate "blocked" or the Top Blocked table (#2151). NOTFQDN sits here
		// even though model.ResponseType.ToExtendedErrorCode reports it to DNS
		// clients as "Blocked": the EDE code answers "did the server refuse this?",
		// while this bucket answers "was something harmful blocked?".
		return categoryFiltered
	case model.ResponseTypeCUSTOMDNS.String(), model.ResponseTypeHOSTSFILE.String(),
		model.ResponseTypeSPECIAL.String(), model.ResponseTypeSYNTHESIZED.String():
		return categoryLocal
	case model.ResponseTypeBOGUS.String():
		// A DNSSEC validation failure is a SERVFAIL: the resolver could not produce a
		// trustworthy answer. That is a resolution error, not a query blocked to protect
		// the client, so it belongs with the other errors rather than in "blocked".
		return categoryError
	default:
		return categoryOther
	}
}

// isBlockedRType reports whether a response type is a true block: a denylist hit
// (BLOCKED) or a rebinding-protection hit (REBIND). It gates the Top Blocked table
// only — the summary and the per-hour series categorize on their own — so the
// domains it admits are exactly those blocky blocked. Query-type-filtered / NOTFQDN
// responses (#2151) and DNSSEC failures are none of them, and stay out.
func isBlockedRType(rtype string) bool {
	return categorize(rtype) == categoryBlocked
}

// curatedSummary maps the raw per-RType counts into blocky's outcome categories.
// Queries counts every answered response (even one whose type maps to no named
// category) plus drops and errors, so a future model.ResponseType can never
// silently vanish from the total. answeredDurationSum already excludes
// drop/error latency, so the average is over answered responses only.
func curatedSummary(rt map[string]int, dropped, errs int, answeredDurationSum int64) Summary {
	s := Summary{Dropped: dropped, Errors: errs}

	answered := 0

	for rtype, n := range rt {
		answered += n

		switch categorize(rtype) {
		case categoryCached:
			s.Cached += n
		case categoryForwarded:
			s.Forwarded += n
		case categoryBlocked:
			s.Blocked += n
		case categoryFiltered:
			s.Filtered += n
		case categoryLocal:
			s.Local += n
		case categoryError:
			// Errors already holds the chain-level failures (a resolver returned an
			// error); a BOGUS answer is the same outcome for the client — the query
			// did not resolve — so it is added here rather than to a category of its own.
			s.Errors += n
		case categoryOther:
		}
	}

	s.Queries = answered + dropped + errs

	if lookups := s.Cached + s.Forwarded; lookups > 0 {
		s.CacheHitRate = float64(s.Cached) / float64(lookups)
	}

	if answered > 0 {
		s.AvgResponseMs = int(answeredDurationSum / int64(answered))
	}

	return s
}

func addInto(dst, src map[string]int) {
	for k, v := range src {
		dst[k] += v
	}
}

func copyIntMap(src map[string]int) map[string]int {
	out := make(map[string]int, len(src))
	maps.Copy(out, src)

	return out
}

func topNList(m map[string]int, n int) []NameCount {
	cs := make([]NameCount, 0, len(m))
	for k, v := range m {
		cs = append(cs, NameCount{Name: k, Count: v})
	}

	sort.Slice(cs, func(i, j int) bool {
		if cs[i].Count != cs[j].Count {
			return cs[i].Count > cs[j].Count
		}

		return cs[i].Name < cs[j].Name
	})

	if len(cs) > n {
		cs = cs[:n]
	}

	return cs
}

func perHour(buckets []*bucket) []HourPoint {
	points := make([]HourPoint, 0, len(buckets))
	for _, b := range buckets {
		// Derive the point from the same function that builds the window summary, so the
		// two can never disagree on what counts as blocked or filtered: a category added
		// to categorize() lands in both at once, with no second switch to keep in step.
		s := curatedSummary(b.byResponseType, b.dropped, b.errors, b.durationSumMs)

		points = append(points, HourPoint{
			Hour: b.hourStart, Queries: s.Queries, Blocked: s.Blocked, Filtered: s.Filtered,
		})
	}

	sort.Slice(points, func(i, j int) bool {
		return points[i].Hour.Before(points[j].Hour)
	})

	return points
}
```

**Como importar.**
- **Caminho A (blocky pronto):** ligar `statistics: enable: true` e `ports.http: 4000` no YAML; a mãe faz
  `GET http://127.0.0.1:4000/api/stats` a cada 5 min e manda o JSON no lote; o servidor guarda um resumo por hora
  (`dns_hora (cliente_id, hora, consultas, bloqueadas, cache, erros, media_ms)`) e o top 20 do dia. Tela: "DNS do
  escritório — 18.230 consultas, 12 % bloqueadas, top domínios bloqueados, PCs que mais consultam".
- **Caminho B / reutilizar em outro contexto:** o mesmo `Collector` serve para **qualquer contagem com top-N em 24 h**
  — por exemplo, contar destinos de tráfego por PC no agente. Copie o arquivo, troque o `import model` por constantes
  próprias em `categorize`, e marque como modificado.
- Para o relatório mensal, a janela de 24 h não basta: grave o snapshot de hora em hora no SQLite do Patrimônio.

**Armadilhas:** horas em **UTC** (converter para Brasília só na tela); `TopClients` usa o nome resolvido do cliente —
configure `clientLookup` (DNS reverso no roteador/servidor DHCP) senão aparece só IP; consultas descartadas pelo
limitador de taxa contam sempre por IP.

**Testes:** o próprio projeto usa relógio injetável (`newCollectorWithClock`); repita: 25 horas de amostras sintéticas
→ só 24 baldes; 10.001 domínios numa hora → limite respeitado; `BLOCKED` aparece em `TopBlockedDomains`.

**Esforço:** pequeno (A) / pequeno (B).

---

### 2. Leitura de listas: hosts, uma por linha, curinga e regex, com tolerância a erros (`lists/parsers/*`)

**O que faz e como faz.**
- `Lines(r)`: lê linha a linha, remove BOM UTF-8, espaços e **comentários** (`#` em qualquer posição), pula linhas
  vazias, guarda a posição ("linha 42") para mensagens de erro, respeita `context` (cancelável).
- `Hosts(r)`: aceita numa mesma lista três formatos: **hosts** (`0.0.0.0 ads.x.com tracker.y.net`), **um nome por linha**
  (`ads.x.com`, também IP/CIDR para listas de IP) e **curinga** (`*.doubleclick.net`); **regex** entre barras
  (`/^banners?[_.-]/`). Converte nomes internacionais para ASCII (IDNA/punycode), valida rótulos DNS, remove o ponto
  final, normaliza IPv6 entre colchetes.
- `HostsFile(r)`: formato do `/etc/hosts` (IP%interface nome aliases...).
- `AllowErrors(p, n)`: deixa passar até `n` linhas com erro (padrão do blocky: 5 por fonte; `NoErrorLimit = -1` = sem
  limite) e avisa cada uma por `OnErr`; erros "não retomáveis" (I/O) abortam.
- `ForEach(ctx, parser, callback)`: laço genérico (Go generics) com a posição anexada ao erro.

**Entradas:** `io.Reader` (arquivo baixado). **Saídas:** sequência de nomes/IPs/regex.

**Dependências:** `golang.org/x/net/idna` (BSD-3), `github.com/hashicorp/go-multierror` (MPL-2.0 — permissiva por
arquivo: usar sem modificar não impõe nada ao nosso código; se modificar o próprio arquivo dela, ele continua MPL).

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/lists/parsers/parser.go#L1-L93 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
package parsers

import (
	"context"
	"errors"
	"fmt"
	"io"
)

// SeriesParser parses a series of `T`.
type SeriesParser[T any] interface {
	// Next advances the cursor in the underlying data source,
	// and returns a `T`, or an error.
	//
	// Fatal parse errors, where no more calls to `Next` should
	// be made are of type `NonResumableError`.
	// Other errors apply to the item being parsed, and have no
	// impact on the rest of the series.
	Next(ctx context.Context) (T, error)

	// Position returns a string that gives an user readable indication
	// as to where in the parser's underlying data source the cursor is.
	//
	// The string should be understandable easily by the user.
	Position() string
}

// ForEach is a helper for consuming a parser.
//
// It stops iteration at the first error encountered.
// If that error is `io.EOF`, `nil` is returned instead.
// Any other error is wrapped with the parser's position using `ErrWithPosition`.
//
// To continue iteration on resumable errors, use with `FilterErrors`.
func ForEach[T any](ctx context.Context, parser SeriesParser[T], callback func(T) error) (rerr error) {
	defer func() {
		rerr = ErrWithPosition(parser, rerr)
	}()

	for {
		if err := ctx.Err(); err != nil {
			return fmt.Errorf("context cancelled during parsing: %w", err)
		}

		res, err := parser.Next(ctx)
		if err != nil {
			if errors.Is(err, io.EOF) {
				return nil
			}

			return fmt.Errorf("failed to get next item from parser: %w", err)
		}

		err = callback(res)
		if err != nil {
			return err
		}
	}
}

// ErrWithPosition adds the `parser`'s position to the given `err`.
func ErrWithPosition[T any](parser SeriesParser[T], err error) error {
	if err == nil {
		return nil
	}

	return fmt.Errorf("%s: %w", parser.Position(), err)
}

// IsNonResumableErr is a helper to check if an error returned by a parser is resumable.
func IsNonResumableErr(err error) bool {
	var nonResumableError *NonResumableError

	return errors.As(err, &nonResumableError)
}

// NonResumableError represents an error from which a parser cannot recover.
type NonResumableError struct {
	inner error
}

// NewNonResumableError creates and returns a new `NonResumableError`.
func NewNonResumableError(inner error) error {
	return &NonResumableError{inner}
}

func (e *NonResumableError) Error() string {
	return "non resumable parse error: " + e.inner.Error()
}

func (e *NonResumableError) Unwrap() error {
	return e.inner
}
```

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/lists/parsers/lines.go#L1-L105 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
package parsers

import (
	"bufio"
	"context"
	"encoding"
	"fmt"
	"io"
	"strings"
	"unicode"
)

const utf8BOM = "\uFEFF"

// Lines splits `r` into a series of lines.
//
// Empty lines are skipped, and comments are stripped.
func Lines(r io.Reader) SeriesParser[string] {
	return newLines(r)
}

// LinesAs returns a parser that parses each line of `r` as a `T`.
func LinesAs[TPtr TextUnmarshaler[T], T any](r io.Reader) SeriesParser[*T] {
	return UnmarshalEach[TPtr](Lines(r))
}

// UnmarshalEach returns a parser that unmarshals each string of `inner` as a `T`.
func UnmarshalEach[TPtr TextUnmarshaler[T], T any](inner SeriesParser[string]) SeriesParser[*T] {
	stringToBytes := func(s string) []byte {
		return []byte(s)
	}

	return TryAdaptMethod(Adapt(inner, stringToBytes), TPtr.UnmarshalText)
}

type TextUnmarshaler[T any] interface {
	encoding.TextUnmarshaler
	*T
}

type lines struct {
	scanner *bufio.Scanner
	lineNo  uint
}

func newLines(r io.Reader) SeriesParser[string] {
	scanner := bufio.NewScanner(r)
	scanner.Split(bufio.ScanLines)

	return &lines{scanner: scanner}
}

func (l *lines) Position() string {
	return fmt.Sprintf("line %d", l.lineNo)
}

func (l *lines) Next(ctx context.Context) (string, error) {
	for {
		l.lineNo++

		if err := ctx.Err(); err != nil {
			return "", NewNonResumableError(err)
		}

		if !l.scanner.Scan() {
			break
		}

		text := l.scanner.Text()
		if l.lineNo == 1 {
			// Editors on Windows often save lists with a UTF-8 byte order mark
			text = strings.TrimPrefix(text, utf8BOM)
		}

		text = strings.TrimSpace(text)

		if len(text) == 0 {
			continue // empty line
		}

		if strings.HasPrefix(text, "!") || (l.lineNo == 1 && strings.HasPrefix(text, "[Adblock")) {
			continue // Adblock comment or identifier header
		}

		if idx := strings.IndexRune(text, '#'); idx != -1 {
			if idx == 0 {
				continue // commented line
			}

			// end of line comment
			text = text[:idx]
			text = strings.TrimRightFunc(text, unicode.IsSpace)
		}

		return text, nil
	}

	err := l.scanner.Err()
	if err != nil {
		// bufio.Scanner does not support continuing after an error
		return "", NewNonResumableError(err)
	}

	return "", NewNonResumableError(io.EOF)
}
```

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/lists/parsers/hosts.go#L1-L522 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
package parsers

import (
	"bytes"
	"encoding"
	"errors"
	"fmt"
	"io"
	"net"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/hashicorp/go-multierror"
	"golang.org/x/net/idna"
)

const (
	maxDomainNameLength = 255 // https://www.rfc-editor.org/rfc/rfc1034#section-3.1
	maxDNSLabelLength   = 63  // https://www.rfc-editor.org/rfc/rfc1034#section-3.1
)

// idnaProfile maps an entry to the form DNS clients put on the wire: the UTS #46
// lookup mapping (case folding, NFC, width folding, ignored code points dropped),
// then punycode encoding of non-ASCII labels. Malformed punycode labels fail.
// The STD3 and label validity checks are off: they reject entries for reasons
// that amount to "that domain should not be used", and that decision belongs
// to the list.
//
//nolint:gochecknoglobals
var idnaProfile = idna.New(idna.MapForLookup(), idna.StrictDomainName(false), idna.ValidateLabels(false))

// Hosts parses `r` as a series of `HostsIterator`.
// It supports both the hosts file and host list formats.
//
// Each item being an iterator was chosen to abstract the difference between the
// two formats where each host list entry is a single host, but a hosts file
// entry can be multiple due to aliases.
// It also avoids allocating intermediate lists.
func Hosts(r io.Reader) SeriesParser[*HostsIterator] {
	return LinesAs[*HostsIterator](r)
}

type HostsIterator struct {
	hostsIterator
}

type hostsIterator interface {
	encoding.TextUnmarshaler

	forEachHost(callback func(string) error) error
}

func (h *HostsIterator) ForEach(callback func(string) error) error {
	return h.forEachHost(callback)
}

func (h *HostsIterator) UnmarshalText(data []byte) error {
	var mErr *multierror.Error

	// Try each entry type in order; the first that parses wins. Candidates are
	// created one at a time so the common case (a host-list entry) only allocates
	// the type that matches, not all three.
	hostList := new(HostListEntry)
	if err := hostList.UnmarshalText(data); err != nil {
		mErr = multierror.Append(mErr, err)
	} else {
		h.hostsIterator = hostList

		return nil
	}

	hostsFile := new(HostsFileEntry)
	if err := hostsFile.UnmarshalText(data); err != nil {
		mErr = multierror.Append(mErr, err)
	} else {
		h.hostsIterator = hostsFile

		return nil
	}

	wildcard := new(WildcardEntry)
	if err := wildcard.UnmarshalText(data); err != nil {
		mErr = multierror.Append(mErr, err)
	} else {
		h.hostsIterator = wildcard

		return nil
	}

	flatErr := multierror.Flatten(mErr)
	if flatErr != nil {
		return fmt.Errorf("failed to parse hosts entry: %w", flatErr)
	}

	return nil
}

// HostList parses `r` as a series of `HostListEntry`.
//
// This is for the host list format commonly used by ad blockers.
func HostList(r io.Reader) SeriesParser[*HostListEntry] {
	return LinesAs[*HostListEntry](r)
}

// HostListEntry is a single host.
type HostListEntry string

func (e HostListEntry) String() string {
	return string(e)
}

// We assume this is used with `Lines`:
// - data will never be empty
// - comments are stripped
func (e *HostListEntry) UnmarshalText(data []byte) error {
	fields := bytes.Fields(data)
	if len(fields) == 0 {
		return errors.New("empty entry")
	}

	host, err := normalizeHostsListEntry(string(fields[0]))
	if err != nil {
		return err
	}

	if len(fields) > 1 {
		return fmt.Errorf("unexpected second column: %s", fields[1])
	}

	*e = HostListEntry(host)

	return nil
}

func (e HostListEntry) forEachHost(callback func(string) error) error {
	return callback(e.String())
}

// HostsFile parses `r` as a series of `HostsFileEntry`.
//
// This is for the hosts file format used by OSes, usually `/etc/hosts`.
func HostsFile(r io.Reader) SeriesParser[*HostsFileEntry] {
	return LinesAs[*HostsFileEntry](r)
}

// HostsFileEntry is an entry from an OS hosts file.
type HostsFileEntry struct {
	IP        net.IP
	Interface string
	Name      string
	Aliases   []string
}

// We assume this is used with `Lines`:
// - data will never be empty
// - comments are stripped
func (e *HostsFileEntry) UnmarshalText(data []byte) error {
	fields := bytes.Fields(data)
	if len(fields) == 0 {
		return errors.New("empty entry")
	}

	ipStr := string(fields[0])

	var netInterface string

	// Remove interface part
	if idx := strings.IndexRune(ipStr, '%'); idx != -1 {
		// if `netInterface` is empty it's technically an invalid entry, but we'll ignore that here
		netInterface = ipStr[idx+1:]
		ipStr = ipStr[:idx]
	}

	ip := net.ParseIP(ipStr)
	if ip == nil {
		return fmt.Errorf("invalid ip: %s", fields[0])
	}

	hosts := make([]string, 0, len(fields)-1) // there must be at least one host for the line to be valid

	for _, field := range fields[1:] {
		host, err := toASCII(string(field))
		if err != nil {
			return err
		}

		if err := validateDomainName(host); err != nil {
			return err
		}

		hosts = append(hosts, trimRootDot(host))
	}

	if len(hosts) == 0 {
		return errors.New("expected at least one host following IP")
	}

	*e = HostsFileEntry{
		IP:        ip,
		Interface: netInterface,
		Name:      hosts[0],
		Aliases:   hosts[1:],
	}

	return nil
}

func (e HostsFileEntry) forEachHost(callback func(string) error) error {
	err := callback(e.Name)
	if err != nil {
		return err
	}

	for _, alias := range e.Aliases {
		err := callback(alias)
		if err != nil {
			return err
		}
	}

	return nil
}

// WildcardEntry is single domain wildcard.
type WildcardEntry string

func (e WildcardEntry) String() string {
	return string(e)
}

// We assume this is used with `Lines`:
// - data will never be empty
// - comments are stripped
func (e *WildcardEntry) UnmarshalText(data []byte) error {
	fields := bytes.Fields(data)
	if len(fields) == 0 {
		return errors.New("empty entry")
	}

	entry := string(fields[0])

	if !strings.HasPrefix(entry, "*.") || strings.Count(entry, "*") > 1 {
		return fmt.Errorf("unsupported wildcard '%s': must start with '*.' and contain no other '*'", entry)
	}

	entry, err := toASCII(entry)
	if err != nil {
		return err
	}

	// The cache strips the "*." and any surrounding dots, so an empty label here
	// widens the rule: "*..com" would match every .com name.
	if err := validateDomainName(entry[len("*."):]); err != nil {
		return err
	}

	*e = WildcardEntry(trimRootDot(entry))

	return nil
}

func (e WildcardEntry) forEachHost(callback func(string) error) error {
	return callback(e.String())
}

func normalizeHostsListEntry(host string) (string, error) {
	// remove optional start and end markers for ABP styled lists
	host = strings.TrimPrefix(host, "||")
	host = strings.TrimSuffix(host, "^")

	// URL-style IPv6 literal, as in "||[2001:db8::1]^"
	if ip, ok := unwrapIPv6Literal(host); ok {
		return ip, nil
	}

	if !isRegex(host) {
		var err error

		host, err = toASCII(host)
		if err != nil {
			return "", err
		}
	}

	if err := validateHostsListEntry(host); err != nil {
		return "", err
	}

	return trimRootDot(host), nil
}

// trimRootDot drops the trailing root dot of a validated entry. Lookups strip
// it from the query name (util.ExtractDomain), so a cache key or hosts file
// name stored as "example.com." never matches. Callers validate first, which
// keeps "example.com.." rejected.
func trimRootDot(host string) string {
	return strings.TrimSuffix(host, ".")
}

// unwrapIPv6Literal strips the brackets of a URL-style IPv6 literal such as
// "[2001:db8::1]". Brackets only wrap IPv6 addresses (RFC 3986), so the domain
// name validation rejects anything else between them.
func unwrapIPv6Literal(s string) (string, bool) {
	if len(s) < 2 || s[0] != '[' || s[len(s)-1] != ']' {
		return "", false
	}

	ip := s[1 : len(s)-1]
	if !strings.Contains(ip, ":") || net.ParseIP(ip) == nil {
		return "", false
	}

	return ip, true
}

// toASCII returns host in the ASCII (A-label) form that DNS queries carry, so
// an entry matches queries however the list spelled it. It keeps ASCII case:
// the caches fold it, and error messages echo the entry as written.
//
// Only entries with non-ASCII (Unicode) characters or an "xn--" ACE prefix
// (which IDNA validates even in ASCII input) need IDNA. Pure-ASCII entries come
// back as is: IDNA is slow next to a byte scan, and most list entries are plain
// ASCII.
func toASCII(host string) (string, error) {
	if !needsIDNA(host) {
		return host, nil
	}

	return idnaToASCII(host)
}

// idnaToASCII maps host with idnaProfile and rejects it when a label vanishes
// in the mapping. An empty "xn--" payload decodes to nothing, and a label made
// only of ignored code points (soft hyphen, zero-width space) maps to nothing;
// either turns "*.com.xn--" into "*.com.", which the cache widens to every
// .com name. The mapping never removes a label separator, so a drop in the
// number of non-empty labels is the sign of a vanished label. A trailing root
// dot in the input stays legitimate; the entry types drop it after validation.
func idnaToASCII(host string) (string, error) {
	ascii, err := idnaProfile.ToASCII(host)
	if err != nil {
		return "", fmt.Errorf("%w: %s", err, host)
	}

	if nonEmptyLabels(ascii) < nonEmptyLabels(host) {
		return "", fmt.Errorf("label vanishes in IDNA mapping: %s", host)
	}

	return ascii, nil
}

// nonEmptyLabels counts the labels of s that have content. Besides '.', the
// separators are the ideographic and fullwidth full stops that UTS #46 maps to
// '.', so the count of an entry and of its mapping line up.
func nonEmptyLabels(s string) int {
	n, inLabel := 0, false

	for _, r := range s {
		switch r {
		case '.', '\u3002', '\uff0e', '\uff61':
			inLabel = false
		default:
			if !inLabel {
				n++
				inLabel = true
			}
		}
	}

	return n
}

// needsIDNA reports whether host requires IDNA processing: any non-ASCII byte
// needs it, and so does an "xn--" ACE prefix (matched case-insensitively and
// conservatively anywhere in the string), since IDNA validates punycode labels
// even for ASCII input. Pure-ASCII input without an ACE prefix differs from its
// IDNA mapping by ASCII case alone, which the caches fold, so it skips IDNA.
func needsIDNA(host string) bool {
	for i := range len(host) {
		c := host[i]
		if c >= utf8.RuneSelf {
			return true
		}

		if (c == 'x' || c == 'X') && i+3 < len(host) &&
			(host[i+1] == 'n' || host[i+1] == 'N') &&
			host[i+2] == '-' && host[i+3] == '-' {
			return true
		}
	}

	return false
}

func validateDomainName(host string) error {
	if len(host) > maxDomainNameLength {
		return fmt.Errorf("domain name is too long: %s", host)
	}

	if isValidDomainName(host) {
		return nil
	}

	return fmt.Errorf("invalid domain name: %s", host)
}

// isValidDomainName reports whether host matches the (relaxed) domain grammar
// `^[a-zA-Z0-9_-]{1,63}(\.[a-zA-Z0-9_-]{1,63})*[\._]?$`: dot-separated labels of
// 1..63 label characters, with an optional single trailing '.' or '_'.
//
// Labels have no restriction on their start or end (e.g. leading/trailing
// hyphens are allowed) to avoid rejecting list entries for reasons that amount
// to "that domain should not be used"; deciding that is the list's job.
//
// This replaces a regexp; the two trailing-character possibilities ("" or the
// final '.'/'_') mirror the regex's optional `[\._]?` group exactly.
func isValidDomainName(host string) bool {
	if isLabelSequence(host) {
		return true
	}

	// The grammar allows one optional trailing '.' or '_' after the last label.
	if n := len(host); n > 0 {
		if last := host[n-1]; last == '.' || last == '_' {
			return isLabelSequence(host[:n-1])
		}
	}

	return false
}

// isLabelSequence reports whether s is `LABEL("."LABEL)*` with each LABEL being
// 1..63 domain-label characters.
func isLabelSequence(s string) bool {
	labelLen := 0

	for i := range len(s) {
		c := s[i]

		if c == '.' {
			if labelLen == 0 {
				return false // empty label (leading dot or "..")
			}

			labelLen = 0

			continue
		}

		if !isDNSLabelChar(c) {
			return false
		}

		labelLen++
		if labelLen > maxDNSLabelLength {
			return false
		}
	}

	return labelLen != 0 // reject empty input and a trailing '.'
}

func isDNSLabelChar(c byte) bool {
	switch {
	case c >= 'a' && c <= 'z',
		c >= 'A' && c <= 'Z',
		c >= '0' && c <= '9',
		c == '-', c == '_':
		return true
	default:
		return false
	}
}

func isRegex(host string) bool {
	// A regex entry is delimited by slashes (/regex/), so it needs at least an
	// opening and a closing one. Without the length check a lone "/" counts as
	// both prefix and suffix, gets accepted here, and later panics the regex
	// cache when both delimiters are stripped (entry[1:len-1]).
	return len(host) >= 2 && strings.HasPrefix(host, "/") && strings.HasSuffix(host, "/")
}

// MightBeIP reports whether s could possibly be parsed as an IP by net.ParseIP,
// i.e. it is non-empty and contains only characters that appear in IPv4/IPv6
// literals. It is a cheap pre-check used to avoid calling net.ParseIP (which
// allocates) on the overwhelming majority of entries, which are domain names.
// It never returns false for a string that net.ParseIP would accept.
func MightBeIP(s string) bool {
	if s == "" {
		return false
	}

	for i := range len(s) {
		switch c := s[i]; {
		case c >= '0' && c <= '9',
			c >= 'a' && c <= 'f',
			c >= 'A' && c <= 'F',
			c == '.', c == ':':
		default:
			return false
		}
	}

	return true
}

func validateHostsListEntry(host string) error {
	if MightBeIP(host) && net.ParseIP(host) != nil {
		return nil
	}

	if isRegex(host) {
		if _, err := regexp.Compile(host); err != nil {
			return fmt.Errorf("invalid regex in hosts entry '%s': %w", host, err)
		}

		return nil
	}

	return validateDomainName(host)
}
```

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/lists/parsers/adapt.go#L1-L66 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
package parsers

import (
	"context"
	"fmt"
)

// Adapt returns a parser that wraps `inner` converting each parsed value.
func Adapt[From, To any](inner SeriesParser[From], adapt func(From) To) SeriesParser[To] {
	return TryAdapt(inner, func(from From) (To, error) {
		return adapt(from), nil
	})
}

// TryAdapt returns a parser that wraps `inner` and tries to convert each parsed value.
func TryAdapt[From, To any](inner SeriesParser[From], adapt func(From) (To, error)) SeriesParser[To] {
	return newAdapter(inner, adapt)
}

// TryAdaptMethod returns a parser that wraps `inner` and tries to convert each parsed value
// using the given method with pointer receiver of `To`.
func TryAdaptMethod[ToPtr *To, From, To any](
	inner SeriesParser[From], method func(ToPtr, From) error,
) SeriesParser[*To] {
	return TryAdapt(inner, func(from From) (*To, error) {
		res := new(To)

		err := method(res, from)
		if err != nil {
			return nil, err
		}

		return res, nil
	})
}

type adapter[From, To any] struct {
	inner SeriesParser[From]
	adapt func(From) (To, error)
}

func newAdapter[From, To any](inner SeriesParser[From], adapt func(From) (To, error)) SeriesParser[To] {
	return &adapter[From, To]{inner, adapt}
}

func (a *adapter[From, To]) Position() string {
	return a.inner.Position()
}

func (a *adapter[From, To]) Next(ctx context.Context) (To, error) {
	from, err := a.inner.Next(ctx)
	if err != nil {
		var zero To

		return zero, fmt.Errorf("inner parser failed: %w", err)
	}

	res, err := a.adapt(from)
	if err != nil {
		var zero To

		return zero, err
	}

	return res, nil
}
```

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/lists/parsers/filtererrors.go#L1-L93 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
package parsers

import (
	"context"
	"errors"
	"fmt"
)

// NoErrorLimit can be used to continue parsing until EOF.
const NoErrorLimit = -1

var ErrTooManyErrors = errors.New("too many parse errors")

type FilteredSeriesParser[T any] interface {
	SeriesParser[T]

	// OnErr registers a callback invoked for each error encountered.
	OnErr(onErrFn func(error))
}

// AllowErrors returns a parser that wraps `inner` and tries to continue parsing.
//
// After `n` errors, it returns any error `inner` does.
func FilterErrors[T any](inner SeriesParser[T], filter func(error) error) FilteredSeriesParser[T] {
	return newErrorFilter(inner, filter)
}

// AllowErrors returns a parser that wraps `inner` and tries to continue parsing.
//
// After `n` errors, it returns any error `inner` does.
func AllowErrors[T any](inner SeriesParser[T], n int) FilteredSeriesParser[T] {
	if n == NoErrorLimit {
		return FilterErrors(inner, func(error) error { return nil })
	}

	count := 0

	return FilterErrors(inner, func(err error) error {
		count++

		if count > n {
			return ErrTooManyErrors
		}

		return nil
	})
}

type errorFilter[T any] struct {
	inner  SeriesParser[T]
	filter func(error) error
}

func newErrorFilter[T any](inner SeriesParser[T], filter func(error) error) FilteredSeriesParser[T] {
	return &errorFilter[T]{inner, filter}
}

func (f *errorFilter[T]) OnErr(callback func(error)) {
	filter := f.filter

	f.filter = func(err error) error {
		callback(ErrWithPosition(f.inner, err))

		return filter(err)
	}
}

func (f *errorFilter[T]) Position() string {
	return f.inner.Position()
}

func (f *errorFilter[T]) Next(ctx context.Context) (T, error) {
	var zero T

	for {
		res, err := f.inner.Next(ctx)
		if err != nil {
			if IsNonResumableErr(err) {
				// bypass the filter, and just propagate the error
				return zero, fmt.Errorf("non-resumable parse error: %w", err)
			}

			err = f.filter(err)
			if err != nil {
				return zero, err
			}

			continue
		}

		return res, nil
	}
}
```

**Como importar.** Testado em 28/11/2026 (Go 1.27.1) como dependência, sem copiar nada:

```go
// Exemplo nosso (não é cópia): lê uma lista no formato hosts com o pacote do blocky v0.37.0
import (
	"context"
	"strings"

	"github.com/0xERR0R/blocky/lists/parsers"
)

func lerLista(texto string) ([]string, error) {
	var nomes []string
	p := parsers.AllowErrors(parsers.Hosts(strings.NewReader(texto)), 5)
	p.OnErr(func(err error) { /* registrar "linha N inválida" */ })
	err := parsers.ForEach[*parsers.HostsIterator](context.Background(), p, func(it *parsers.HostsIterator) error {
		return it.ForEach(func(h string) error { nomes = append(nomes, h); return nil })
	})
	return nomes, err
}
// Saída real para "0.0.0.0 ads.example.com tracker.example.net\n127.0.0.1 localhost\n*.doubleclick.net\n/^banners?[_.-]/":
// ads.example.com, tracker.example.net, localhost, *.doubleclick.net, /^banners?[_.-]/
```

Observação: o parser **não descarta** `localhost`/`0.0.0.0` — quem usa a lista deve filtrar (o blocky faz isso na
camada de cache). Em Node, a mesma lógica é ~40 linhas: tirar comentário, `split(/\s+/)`, se o 1º campo é IP pegar os
demais, `url.domainToASCII()` para IDNA.

**Usos no Patrimônio:** importar a lista de bloqueio do cliente para mostrar "quantos domínios estão bloqueados";
validar uma lista que o Augusto cola na tela (com "linha 12: nome inválido"); ler arquivos hosts dos PCs no agente
(detectar **hosts sequestrado** — entrada `x.x.x.x www.banco.com.br` em `C:\Windows\System32\drivers\etc\hosts` é
sinal clássico de malware bancário: `HostsFile()` dá o IP e os nomes prontos).

**Esforço:** pequeno.

---

### 3. Download com tentativas e cache em disco com ETag/Last-Modified (`lists/downloader.go`, `lists/download_cache.go`)

**O que faz e como faz.**
- `httpDownloader.download`: GET com cabeçalhos opcionais; **tenta de novo** (`Attempts`, padrão 3) com espera fixa
  (`Cooldown`, 500 ms) via `retry-go`; 200 e 304 contam como sucesso; outros códigos viram `httpStatusError` e são
  re-tentados; tempo-limite de rede vira `TransientError`; esvazia o corpo antes de fechar para reaproveitar a conexão.
- `cachingDownloader` (só se `cachePath` estiver configurado): guarda o corpo em `<dir>/<sha256(url)>` e os
  validadores **ETag / Last-Modified** em memória; na próxima vez manda `If-None-Match`/`If-Modified-Since`; se vier
  **304**, serve do disco; se a fonte estiver **inacessível** (erro de rede/DNS/tempo), serve a cópia antiga do disco;
  se a fonte responder **erro HTTP** (404/500), **não** mascara: devolve o erro. A gravação é "em espelho" (`TeeReader`)
  num arquivo temporário renomeado atomicamente só quando o corpo foi lido inteiro; falha de disco no meio não quebra
  a leitura (`tolerantFileWriter`); se o consumidor parar antes do fim, `Close` drena o resto para o cache ficar completo.

**Entradas:** URL. **Saídas:** `io.ReadCloser` do conteúdo (novo ou do cache).

**Dependências:** `github.com/avast/retry-go/v5` (MIT), pacotes internos `config` (struct `Downloader`) e `evt`
(barramento de eventos — só para métricas; pode ser removido).

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/lists/downloader.go#L1-L194 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
package lists

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"

	"github.com/0xERR0R/blocky/config"
	"github.com/0xERR0R/blocky/evt"
	"github.com/avast/retry-go/v5"
)

// cacheDirPermission is used when creating the on-disk download cache directory.
const cacheDirPermission os.FileMode = 0o750

// TransientError represents a temporary error like timeout, network errors...
type TransientError struct {
	inner error
}

func (e *TransientError) Error() string {
	return fmt.Sprintf("temporary error occurred: %v", e.inner)
}

func (e *TransientError) Unwrap() error {
	return e.inner
}

// httpStatusError represents a download that reached the server but received a
// non-success HTTP status. It is distinct from connection/timeout/DNS errors so
// callers can tell "the host answered with an error" apart from "the host was
// unreachable" (only the latter justifies falling back to a stale cached copy).
type httpStatusError struct {
	code int
}

func (e *httpStatusError) Error() string {
	return fmt.Sprintf("got status code %d", e.code)
}

// FileDownloader is able to download some text file
type FileDownloader interface {
	DownloadFile(ctx context.Context, link string) (io.ReadCloser, error)
}

// httpDownloader downloads files via HTTP protocol
type httpDownloader struct {
	cfg config.Downloader

	client http.Client
}

func NewDownloader(cfg config.Downloader, transport http.RoundTripper) FileDownloader {
	inner := newDownloader(cfg, transport)

	if cfg.CachePath == "" {
		return inner
	}

	if err := os.MkdirAll(cfg.CachePath, cacheDirPermission); err != nil {
		logger().WithError(err).Warnf(
			"cannot create download cache dir %s, continuing without on-disk cache", cfg.CachePath)

		return inner
	}

	return newCachingDownloader(inner, cfg.CachePath)
}

func newDownloader(cfg config.Downloader, transport http.RoundTripper) *httpDownloader {
	return &httpDownloader{
		cfg: cfg,

		client: http.Client{
			Transport: transport,
			Timeout:   cfg.Timeout.ToDuration(),
		},
	}
}

// downloadResponse is the result of a single (retried) HTTP download attempt.
type downloadResponse struct {
	statusCode int
	header     http.Header
	body       io.ReadCloser // nil iff statusCode == http.StatusNotModified
}

func (d *httpDownloader) DownloadFile(ctx context.Context, link string) (io.ReadCloser, error) {
	resp, err := d.download(ctx, link, nil)
	if err != nil {
		return nil, err
	}

	if resp.body == nil {
		// DownloadFile never sends conditional headers, so a 304 (nil body) should be
		// impossible here; guard defensively rather than returning a nil reader.
		return nil, fmt.Errorf("unexpected 304 Not Modified for unconditional request to '%s'", link)
	}

	return resp.body, nil
}

// download performs a GET (with the given optional request headers) and retries on
// transient errors. 200 and 304 are both treated as success; any other status retries.
func (d *httpDownloader) download(ctx context.Context, link string, reqHeader http.Header) (*downloadResponse, error) {
	var result *downloadResponse

	err := retry.New(
		retry.Attempts(d.cfg.Attempts),
		retry.DelayType(retry.FixedDelay),
		retry.Delay(d.cfg.Cooldown.ToDuration()),
		retry.LastErrorOnly(true),
		retry.OnRetry(d.logRetry(link))).Do(
		func() error {
			req, err := http.NewRequestWithContext(ctx, http.MethodGet, link, nil)
			if err != nil {
				return fmt.Errorf("failed to create HTTP request for '%s': %w", link, err)
			}

			for name, values := range reqHeader {
				for _, value := range values {
					req.Header.Add(name, value)
				}
			}

			resp, httpErr := d.client.Do(req)
			if httpErr == nil {
				if resp.StatusCode == http.StatusOK || resp.StatusCode == http.StatusNotModified {
					result = &downloadResponse{statusCode: resp.StatusCode, header: resp.Header, body: resp.Body}

					if resp.StatusCode == http.StatusNotModified {
						// Drain body before closing to allow connection reuse
						_, _ = io.Copy(io.Discard, resp.Body)
						_ = resp.Body.Close()
						result.body = nil
					}

					return nil
				}

				// Drain body before closing to allow connection reuse
				// See: https://pkg.go.dev/net/http#Response.Body
				_, _ = io.Copy(io.Discard, resp.Body)
				_ = resp.Body.Close()

				return &httpStatusError{code: resp.StatusCode}
			}

			var netErr net.Error
			if errors.As(httpErr, &netErr) && netErr.Timeout() {
				return &TransientError{inner: netErr}
			}

			return fmt.Errorf("HTTP request to '%s' failed: %w", link, httpErr)
		})
	if err != nil {
		return nil, fmt.Errorf("failed to download file from '%s': %w", link, err)
	}

	return result, nil
}

// logRetry returns a retry.OnRetry callback that logs the cause of each failed
// download attempt and emits the failed-download event.
func (d *httpDownloader) logRetry(link string) func(n uint, err error) {
	return func(n uint, err error) {
		var transientErr *TransientError

		var dnsErr *net.DNSError

		logger := logger().
			WithField("link", link).
			WithField("attempt", fmt.Sprintf("%d/%d", n+1, d.cfg.Attempts))

		switch {
		case errors.As(err, &transientErr):
			logger.Warnf("Temporary network err / Timeout occurred: %s", transientErr)
		case errors.As(err, &dnsErr):
			logger.Warnf("Name resolution err: %s", dnsErr.Err)
		default:
			logger.Warnf("Can't download file: %s", err)
		}

		onDownloadError(link)
	}
}

func onDownloadError(link string) {
	evt.Bus().Publish(evt.CachingFailedDownloadChanged, link)
}
```

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/lists/download_cache.go#L1-L248 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
package lists

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
)

// cacheFilePath returns the on-disk path for a source URL: <dir>/<sha256hex(url)>.
func cacheFilePath(dir, url string) string {
	sum := sha256.Sum256([]byte(url))

	return filepath.Join(dir, hex.EncodeToString(sum[:]))
}

// openCached returns a reader over the on-disk body for link, or an error if absent.
func openCached(dir, link string) (io.ReadCloser, error) {
	return os.Open(cacheFilePath(dir, link))
}

// cacheValidators holds the HTTP validators last seen for a source URL.
type cacheValidators struct {
	etag         string
	lastModified string
}

// cachingDownloader decorates an httpDownloader with an on-disk body cache and
// HTTP conditional requests. Validators are kept in memory only (lost on restart).
type cachingDownloader struct {
	inner *httpDownloader
	dir   string

	mu         sync.Mutex
	validators map[string]cacheValidators
}

func newCachingDownloader(inner *httpDownloader, dir string) *cachingDownloader {
	return &cachingDownloader{
		inner:      inner,
		dir:        dir,
		validators: make(map[string]cacheValidators),
	}
}

func (c *cachingDownloader) setValidators(link, etag, lastModified string) {
	if etag == "" && lastModified == "" {
		return
	}

	c.mu.Lock()
	c.validators[link] = cacheValidators{etag: etag, lastModified: lastModified}
	c.mu.Unlock()
}

func (c *cachingDownloader) conditionalHeader(link string) http.Header {
	c.mu.Lock()
	v, ok := c.validators[link]
	c.mu.Unlock()

	if !ok {
		return nil
	}

	// setValidators only stores an entry when at least one validator is non-empty,
	// so a present entry always yields at least one conditional header.
	h := make(http.Header, 2)
	if v.etag != "" {
		h.Set("If-None-Match", v.etag)
	}

	if v.lastModified != "" {
		h.Set("If-Modified-Since", v.lastModified)
	}

	return h
}

func (c *cachingDownloader) DownloadFile(ctx context.Context, link string) (io.ReadCloser, error) {
	resp, err := c.inner.download(ctx, link, c.conditionalHeader(link))
	if err != nil {
		// Only serve the stale cached copy when the source was unreachable
		// (connection/timeout/DNS error). If the host answered with an HTTP error
		// status (4xx/5xx) it is reachable, so we surface the error and let the
		// existing in-memory cache stand rather than masking a removed/changed source.
		if _, ok := errors.AsType[*httpStatusError](err); !ok {
			if cached, openErr := openCached(c.dir, link); openErr == nil {
				logger().WithField("link", link).WithError(err).Warn("download failed, using cached copy")

				return cached, nil
			}
		}

		return nil, err
	}

	if resp.statusCode == http.StatusNotModified {
		cached, openErr := openCached(c.dir, link)
		if openErr == nil {
			logger().WithField("link", link).Debug("source not modified, using cached copy")

			return cached, nil
		}

		// Validators say unchanged but the cache file is gone: force a full download.
		resp, err = c.inner.download(ctx, link, nil)
		if err != nil {
			return nil, err
		}

		if resp.body == nil {
			// A forced unconditional GET sends no validators, so a 304 (nil body) is impossible.
			return nil, fmt.Errorf("unexpected 304 Not Modified on forced unconditional request for '%s'", link)
		}
	}

	return c.serveAndStore(link, resp)
}

// serveAndStore returns a reader over the 200 body that tees into a temp file and,
// once fully read, atomically renames it to the cache file and stores the validators.
func (c *cachingDownloader) serveAndStore(link string, resp *downloadResponse) (io.ReadCloser, error) {
	tmp, err := os.CreateTemp(c.dir, "dl-*.tmp")
	if err != nil {
		logger().WithError(err).Warnf("cannot create temp cache file in %s, serving without caching", c.dir)

		return resp.body, nil
	}

	finalPath := cacheFilePath(c.dir, link)
	etag := resp.header.Get("ETag")
	lastModified := resp.header.Get("Last-Modified")

	tw := &tolerantFileWriter{w: tmp}

	fin := &cacheFinalizer{
		body: resp.body,
		tmp:  tmp,
	}
	fin.tee = io.TeeReader(resp.body, tw)
	fin.finalize = func() {
		if tw.failed {
			// a mid-stream write error already abandoned the cache copy
			_ = tmp.Close()
			_ = os.Remove(tmp.Name())

			return
		}

		// No fsync: the cache is regenerable disposable state. A torn write after a
		// crash is tolerated by the parser and corrected by the next refresh, so the
		// durability cost of fsync-per-download is not worth it.
		_ = tmp.Close()

		if err := os.Rename(tmp.Name(), finalPath); err != nil {
			logger().WithError(err).Warnf("cannot finalize cache file %s", finalPath)
			_ = os.Remove(tmp.Name())

			return
		}

		c.setValidators(link, etag, lastModified)
	}

	return fin, nil
}

// tolerantFileWriter writes to an underlying writer but never propagates a write
// error to its caller. Used with io.TeeReader so that a mid-stream disk write
// failure (e.g. the disk fills up during a download) does NOT surface as a read
// error to the list parser: the download/parse still succeeds over the network and
// only the on-disk cache copy is abandoned. The first failure is logged and sets
// failed; subsequent writes are silently skipped.
type tolerantFileWriter struct {
	w      io.Writer
	failed bool
}

func (w *tolerantFileWriter) Write(p []byte) (int, error) {
	if w.failed {
		return len(p), nil
	}

	if _, err := w.w.Write(p); err != nil {
		w.failed = true

		logger().WithError(err).Warn("cache write failed, abandoning on-disk copy")
	}

	return len(p), nil
}

// cacheFinalizer tees the network body into a temp file and finalizes (rename +
// store validators) exactly once when the whole body has been teed to disk.
// If the consumer stops before EOF (e.g. the parser aborts after too many errors),
// Close drains the rest of the body into the temp file so the cache still captures
// the full download and the HTTP connection can be reused; a read error during the
// drain (e.g. context cancellation or a mid-stream network failure) leaves the temp
// file discarded and any previous cached copy untouched.
// It is not safe for concurrent use; it follows the single-consumer io.ReadCloser contract.
type cacheFinalizer struct {
	body     io.ReadCloser
	tee      io.Reader
	tmp      *os.File
	finalize func()
	done     bool
}

func (f *cacheFinalizer) Read(p []byte) (int, error) {
	n, err := f.tee.Read(p)
	if errors.Is(err, io.EOF) && !f.done {
		f.done = true
		f.finalize()
	}

	return n, err
}

func (f *cacheFinalizer) Close() error {
	if !f.done {
		// Drain whatever the consumer left unread through the tee so the cache file
		// holds the complete body. io.Copy treats io.EOF as success; any other error
		// (cancelled context, mid-stream reset) leaves done=false and the temp file is
		// discarded below.
		if _, err := io.Copy(io.Discard, f.tee); err == nil {
			f.done = true
			f.finalize()
		}
	}

	err := f.body.Close()

	if !f.done {
		_ = f.tmp.Close()
		_ = os.Remove(f.tmp.Name())
	}

	return err
}

// Ensure cachingDownloader satisfies the FileDownloader interface.
var _ FileDownloader = (*cachingDownloader)(nil)
```

**Como importar.** Este padrão é útil **fora do DNS**: a mãe/servidor baixam arquivos periodicamente — base OUI do
IEEE (`oui.csv`, vários MB), listas de IPs maliciosos, faixas de software vulnerável, versões novas do agente. Copiar
os dois arquivos para `monitor-agent/internal/baixar/`, trocar `config.Downloader` por uma struct local com os mesmos
campos (`Timeout, ReadTimeout, ReadHeaderTimeout, WriteTimeout, Attempts, Cooldown, CachePath`), trocar `logger()`
(logrus) pelo log do agente, remover `evt.Bus()`; marcar "Modificado por Pegorim Serviços". No Node (servidor do
Patrimônio) o equivalente é `fetch` com `If-None-Match` + gravar `ETag` ao lado do arquivo.

**Armadilhas:** os validadores ficam só **em memória** — após reiniciar, a 1ª atualização baixa tudo de novo (o
blocky aceita isso); se precisar sobreviver a reinício, grave o ETag num arquivo `.etag`. `errors.AsType` exige Go
≥ 1.26. Servidores que não mandam ETag nem Last-Modified sempre baixam completo.

**Testes:** `httptest.Server` que responde 200 com ETag, depois 304 (deve vir do disco), depois cai (deve vir do disco),
depois 404 (deve dar erro).

**Esforço:** pequeno.

---

### 4. Resolver de bloqueio: grupos por cliente, horários, allowlist exclusiva, CNAME/IP na resposta (`resolver/blocking_resolver.go`)

**O que faz e como faz** (ordem por consulta):
1. Se não há grupos configurados, passa adiante.
2. `groupsToCheckForClient`: junta os grupos do cliente por **nome** (exato ou curinga `filepath.Match`, ex.: `laptop*`),
   **IP** exato, **CIDR** (`192.168.178.0/24`) e **FQDN** (resolve o nome configurado e compara IPs, com cache); se
   nada casou, usa `default`. Calcula se é modo **allowlist exclusiva** (todos os grupos do cliente só têm allowlist).
   Remove grupos desligados pela API (`disabledGroups`) e grupos cujo **horário** não está ativo (grupo com horário
   mapeado mas que não resolveu nenhuma agenda é tratado como **inativo**, para um erro de digitação não deixar o
   bloqueio sempre ligado).
3. `handleDenylist`: se o domínio está na allowlist de algum grupo → libera; senão, se está na denylist → bloqueia;
   em modo exclusivo, o que não está na allowlist é bloqueado.
4. Se passou, resolve normalmente e **inspeciona a resposta**: para cada A/AAAA/CNAME da resposta aplica a mesma
   regra (allowlist primeiro) — bloqueia `site-limpo.com` que é CNAME para `rastreador.net`.
5. Resposta de bloqueio conforme `blockType`: `zeroIp` (A → 0.0.0.0, AAAA → ::), `nxDomain`, `refused` ou lista de IPs
   (uma página "acesso bloqueado" servida por nós); TTL `blockTTL`. O motivo ("BLOCKED (ads)") vai para o registro de
   consultas.
6. `DisableBlocking(duração, grupos)`: pausa (todos ou alguns grupos) e religa sozinho após a duração.

**Entradas:** consulta DNS + IP/nome do cliente. **Saídas:** resposta bloqueada ou repassada.

**Dependências:** `github.com/miekg/dns` (BSD-3), `github.com/sirupsen/logrus` (MIT), `github.com/hashicorp/go-multierror`
(MPL-2.0), `github.com/0xERR0R/expiration-cache` (Apache-2.0), pacotes internos do blocky (`config`, `lists`, `model`,
`evt`, `api`, `util`, `cache`).

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/resolver/blocking_resolver.go#L1-L912 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
package resolver

import (
	"context"
	"fmt"
	"maps"
	"net"
	"path/filepath"
	"slices"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/hashicorp/go-multierror"

	"github.com/0xERR0R/blocky/api"
	"github.com/0xERR0R/blocky/cache"
	expirationcache "github.com/0xERR0R/expiration-cache"

	"github.com/0xERR0R/blocky/config"
	"github.com/0xERR0R/blocky/evt"
	"github.com/0xERR0R/blocky/lists"
	"github.com/0xERR0R/blocky/log"
	"github.com/0xERR0R/blocky/model"
	"github.com/0xERR0R/blocky/util"

	"github.com/miekg/dns"
	"github.com/sirupsen/logrus"
)

const defaultBlockingCleanUpInterval = 5 * time.Second

func createBlockHandler(cfg config.Blocking) (blockHandler, error) {
	cfgBlockType := cfg.BlockType
	blockTime := cfg.BlockTTL.SecondsU32()

	switch strings.ToLower(cfgBlockType) {
	case "nxdomain":
		return nxDomainBlockHandler{
			BlockTimeSec: blockTime,
		}, nil
	case "zeroip":
		return zeroIPBlockHandler{
			BlockTimeSec: blockTime,
		}, nil
	case "refused":
		return refusedBlockHandler{}, nil
	default:
		// Try parsing as IP address(es)
		var ips []net.IP

		for part := range strings.SplitSeq(cfgBlockType, ",") {
			if ip := net.ParseIP(strings.TrimSpace(part)); ip != nil {
				ips = append(ips, ip)
			}
		}

		if len(ips) > 0 {
			return ipBlockHandler{
				destinations: ips,
				BlockTimeSec: blockTime,
				fallbackHandler: zeroIPBlockHandler{
					BlockTimeSec: blockTime,
				},
			}, nil
		}

		return nil, fmt.Errorf(
			"unknown blockType '%s', please use one of: ZeroIP, NxDomain, Refused "+
				"or specify destination IP address(es)",
			cfgBlockType)
	}
}

type status struct {
	// true: blocking of all groups is enabled
	// false: blocking is disabled, either for all groups or only for the
	// particular groups listed in disabledGroups
	enabled bool
	// disabledGroups must only ever be reassigned wholesale, never mutated in
	// place (no in-place append, no element writes): groupsToCheckForClient
	// snapshots the slice header under a brief read lock and then reads the
	// backing array after releasing the lock, so any in-place mutation would be
	// an unsynchronized write racing that lock-free read.
	disabledGroups []string
	enableTimer    *time.Timer
	disableEnd     time.Time
	lock           sync.RWMutex
}

// BlockingResolver checks request's question (domain name) against allow/denylists
type BlockingResolver struct {
	configurable[*config.Blocking]
	NextResolver
	typed

	denylistMatcher     *lists.ListCache
	allowlistMatcher    *lists.ListCache
	blockHandler        blockHandler
	allowlistOnlyGroups map[string]bool
	status              *status
	clientGroups        clientGroupsIndex
	fqdnIPCache         cache.ExpiringCache[[]net.IP]
}

// scheduledGroup pairs a list group name with optional schedules.
// If schedules has entries, at least one must be active (OR logic).
// If hasScheduleMapping is true but schedules is empty (unresolved names),
// the group is treated as inactive to avoid silent always-active fallback.
type scheduledGroup struct {
	group              string
	schedules          []*config.Schedule
	hasScheduleMapping bool
}

func clientGroupsBlock(cfg config.Blocking) map[string][]scheduledGroup {
	// Pre-resolve list schedules
	listScheds := make(map[string][]*config.Schedule, len(cfg.ListSchedules))

	for listName, schedNames := range cfg.ListSchedules {
		for _, schedName := range schedNames {
			if sched, ok := cfg.Schedules[schedName]; ok {
				sched.Compile()
				listScheds[listName] = append(listScheds[listName], &sched)
			} else {
				log.Log().Warnf("listSchedules '%s' references unknown schedule '%s', skipping", listName, schedName)
			}
		}
	}

	cgb := make(map[string][]scheduledGroup, len(cfg.ClientGroupsBlock))

	for identifier, cfgGroups := range cfg.ClientGroupsBlock {
		for ipart := range strings.SplitSeq(strings.ToLower(identifier), ",") {
			for _, g := range cfgGroups {
				_, hasMapped := cfg.ListSchedules[g]
				sg := scheduledGroup{group: g, schedules: listScheds[g], hasScheduleMapping: hasMapped}
				cgb[ipart] = append(cgb[ipart], sg)
			}
		}
	}

	return cgb
}

// clientGroupsIndex pre-classifies the client→group mapping once at config load
// so per-query resolution avoids re-parsing CIDRs and re-lowercasing identifiers
// on every request (see PERFORMANCE.md, finding #8). It is immutable after
// construction.
type clientGroupsIndex struct {
	// byID maps an exact, already-lowercased identifier (IP literal, FQDN, literal
	// client name or "default") to its groups. Used for exact ClientIP, "default"
	// and literal client-name lookups. Identifiers containing glob metacharacters
	// are not kept here; they live in names and are matched via filepath.Match.
	byID map[string][]scheduledGroup
	// cidrs holds identifiers that parse as a CIDR, with the network pre-parsed.
	cidrs []cidrGroups
	// fqdns holds identifiers classified as FQDN candidates (resolved via the
	// fqdnIPCache at query time).
	fqdns []fqdnGroups
	// names holds identifiers containing glob metacharacters, matched against
	// client names with filepath.Match. This is usually a tiny set, so literal
	// client names avoid scanning it via the byID exact lookup.
	names []nameGlob
}

type cidrGroups struct {
	ipNet  *net.IPNet
	groups []scheduledGroup
}

type fqdnGroups struct {
	identifier string
	groups     []scheduledGroup
}

type nameGlob struct {
	pattern string
	groups  []scheduledGroup
}

// isClientNameGlob reports whether an identifier contains filepath.Match
// metacharacters. Only such identifiers need a per-name filepath.Match; everything
// else matches a client name exactly and is resolved via the byID map.
func isClientNameGlob(identifier string) bool {
	return strings.ContainsAny(identifier, `*?[\`)
}

func newClientGroupsIndex(cfg config.Blocking) clientGroupsIndex {
	byID := clientGroupsBlock(cfg)

	idx := clientGroupsIndex{byID: byID}

	for id, groups := range byID {
		// Move glob identifiers out of byID into the names bucket: they are only
		// ever matched against client names via filepath.Match, never by exact
		// lookup, and a glob string is neither a valid CIDR nor a resolvable FQDN.
		// Removing them keeps the exact byID lookup faithful (a client whose name
		// literally equals a glob pattern must not match it as a literal).
		if isClientNameGlob(id) {
			idx.names = append(idx.names, nameGlob{pattern: id, groups: groups})
			delete(byID, id)

			continue
		}

		// Pre-parse CIDR identifiers so per-query matching is a cheap
		// ipNet.Contains instead of a net.ParseCIDR allocation per entry.
		if _, ipNet, err := net.ParseCIDR(id); err == nil {
			idx.cidrs = append(idx.cidrs, cidrGroups{ipNet: ipNet, groups: groups})
		}

		// Mirror the previous per-query isFQDN(identifier) check so FQDN
		// candidates are resolved via the fqdnIPCache without rescanning the
		// whole map. A CIDR identifier can also be an FQDN candidate (e.g.
		// "10.0.0.0/8" contains a dot); keeping it in both buckets is faithful
		// to the original branching.
		if isFQDN(id) {
			idx.fqdns = append(idx.fqdns, fqdnGroups{identifier: id, groups: groups})
		}
	}

	return idx
}

// NewBlockingResolver returns a new configured instance of the resolver
func NewBlockingResolver(ctx context.Context,
	cfg config.Blocking,
	bootstrap *Bootstrap,
) (r *BlockingResolver, err error) {
	blockHandler, err := createBlockHandler(cfg)
	if err != nil {
		return nil, fmt.Errorf("failed to create block handler: %w", err)
	}

	downloader := lists.NewDownloader(cfg.Loading.Downloads, bootstrap.NewHTTPTransport())

	denylistMatcher, blErr := lists.NewListCache(ctx, lists.ListCacheTypeDenylist,
		cfg.Loading, cfg.Denylists, downloader)
	allowlistMatcher, wlErr := lists.NewListCache(ctx, lists.ListCacheTypeAllowlist,
		cfg.Loading, cfg.Allowlists, downloader)
	allowlistOnlyGroups := determineAllowlistOnlyGroups(&cfg)

	err = multierror.Append(err, blErr, wlErr).ErrorOrNil()
	if err != nil {
		return nil, fmt.Errorf("failed to create denylist/allowlist cache: %w", err)
	}

	res := &BlockingResolver{
		configurable: withConfig(&cfg),
		typed:        withType("blocking"),

		blockHandler:        blockHandler,
		denylistMatcher:     denylistMatcher,
		allowlistMatcher:    allowlistMatcher,
		allowlistOnlyGroups: allowlistOnlyGroups,
		status: &status{
			enabled:     true,
			enableTimer: time.NewTimer(0),
		},
		clientGroups: newClientGroupsIndex(cfg),
	}

	res.fqdnIPCache = expirationcache.NewCacheWithOnExpired[[]net.IP](ctx, expirationcache.Options{
		CleanupInterval: defaultBlockingCleanUpInterval,
		Shards:          cache.ShardCount(),
	}, func(ctx context.Context, key string) (val *[]net.IP, ttl time.Duration) {
		return res.queryForFQIdentifierIPs(ctx, key)
	})

	if err := res.subscribeEvents(ctx); err != nil {
		return nil, err
	}

	return res, nil
}

func (r *BlockingResolver) subscribeEvents(ctx context.Context) error {
	err := evt.Bus().SubscribeOnce(evt.ApplicationStarted, func(_ ...string) {
		// Run off the publish path: the event bus holds a global lock while
		// invoking handlers, so publishing from within a handler would deadlock.
		go func() {
			// Re-emit the current list counts now that the whole resolver chain is
			// wired: the counts published while lists loaded during construction were
			// missed by subscribers built after this resolver (e.g. the stats resolver).
			r.denylistMatcher.PublishGroupCounts()
			r.allowlistMatcher.PublishGroupCounts()

			r.initFQDNIPCache(ctx)
		}()
	})
	if err != nil {
		return fmt.Errorf("failed to subscribe to ApplicationStarted event: %w", err)
	}

	remoteHandler := func(state evt.BlockingState) {
		go func() {
			if state.Enabled {
				r.internalEnableBlocking()
			} else {
				if disableErr := r.internalDisableBlocking(ctx, state.Duration, state.Groups); disableErr != nil {
					log.PrefixedLog("blocking").Warn("blocking couldn't be disabled: ", disableErr)
				}
			}
		}()
	}

	err = evt.Bus().Subscribe(evt.BlockingStateChangedRemote, remoteHandler)
	if err != nil {
		return fmt.Errorf("failed to subscribe to %s: %w", evt.BlockingStateChangedRemote, err)
	}

	go func() {
		<-ctx.Done()
		_ = evt.Bus().Unsubscribe(evt.BlockingStateChangedRemote, remoteHandler)
	}()

	return nil
}

// RefreshLists triggers the refresh of all allow/denylists in the cache
func (r *BlockingResolver) RefreshLists(ctx context.Context) error {
	var err *multierror.Error

	err = multierror.Append(err, r.denylistMatcher.Refresh(ctx))
	err = multierror.Append(err, r.allowlistMatcher.Refresh(ctx))

	if multiErr := err.ErrorOrNil(); multiErr != nil {
		return fmt.Errorf("failed to refresh blocking lists: %w", multiErr)
	}

	return nil
}

func (r *BlockingResolver) retrieveAllBlockingGroups() []string {
	result := slices.Collect(maps.Keys(r.cfg.Denylists))

	result = append(result, "default")
	slices.Sort(result)

	return result
}

// EnableBlocking enables the blocking against the denylists
func (r *BlockingResolver) EnableBlocking(ctx context.Context) {
	r.internalEnableBlocking()
	evt.Bus().Publish(evt.BlockingStateChanged, evt.BlockingState{Enabled: true})
}

func (r *BlockingResolver) internalEnableBlocking() {
	s := r.status
	s.lock.Lock()
	defer s.lock.Unlock()
	s.enableTimer.Stop()
	s.enabled = true
	s.disabledGroups = []string{}

	evt.Bus().Publish(evt.BlockingEnabledEvent, true)
}

// DisableBlocking deactivates the blocking for a particular duration (or forever if 0).
func (r *BlockingResolver) DisableBlocking(ctx context.Context, duration time.Duration, disableGroups []string) error {
	err := r.internalDisableBlocking(ctx, duration, disableGroups)
	if err == nil {
		evt.Bus().Publish(evt.BlockingStateChanged, evt.BlockingState{
			Enabled:  false,
			Duration: duration,
			Groups:   disableGroups,
		})
	}

	return err
}

func (r *BlockingResolver) internalDisableBlocking(ctx context.Context, duration time.Duration,
	disableGroups []string,
) error {
	s := r.status
	s.lock.Lock()
	defer s.lock.Unlock()
	s.enableTimer.Stop()

	allBlockingGroups := r.retrieveAllBlockingGroups()

	if len(disableGroups) == 0 {
		s.disabledGroups = allBlockingGroups
	} else {
		for _, g := range disableGroups {
			i := sort.SearchStrings(allBlockingGroups, g)
			if i >= len(allBlockingGroups) || allBlockingGroups[i] != g {
				return fmt.Errorf("group '%s' is unknown", g)
			}
		}

		// Clone so status owns the backing array: the caller keeps a reference to
		// disableGroups, and groupsToCheckForClient reads s.disabledGroups
		// lock-free, so an external in-place mutation must not be able to race it.
		s.disabledGroups = slices.Clone(disableGroups)
	}

	s.enabled = false
	evt.Bus().Publish(evt.BlockingEnabledEvent, false)

	s.disableEnd = time.Now().Add(duration)

	if duration == 0 {
		log.Log().Infof("disable blocking for group(s) '%s'", log.EscapeInput(strings.Join(s.disabledGroups, "; ")))
	} else {
		log.Log().Infof("disable blocking for %s for group(s) '%s'", duration,
			log.EscapeInput(strings.Join(s.disabledGroups, "; ")))

		s.enableTimer = time.AfterFunc(duration, func() {
			r.EnableBlocking(ctx)
			log.Log().Info("blocking enabled again")
		})
	}

	return nil
}

// BlockingStatus returns the current blocking status
func (r *BlockingResolver) BlockingStatus() api.BlockingStatus {
	var autoEnableDuration time.Duration

	r.status.lock.RLock()
	defer r.status.lock.RUnlock()

	if !r.status.enabled && r.status.disableEnd.After(time.Now()) {
		autoEnableDuration = time.Until(r.status.disableEnd)
	}

	return api.BlockingStatus{
		Enabled: r.status.enabled,
		// Clone so callers cannot mutate status.disabledGroups in place: it is
		// read lock-free in groupsToCheckForClient, so handing out the live slice
		// would let an external write race that read.
		DisabledGroups:  slices.Clone(r.status.disabledGroups),
		AutoEnableInSec: int(autoEnableDuration.Seconds()),
	}
}

// returns groups, which have only allowlist entries
func determineAllowlistOnlyGroups(cfg *config.Blocking) (result map[string]bool) {
	result = make(map[string]bool, len(cfg.Allowlists))

	for g, links := range cfg.Allowlists {
		if len(links) > 0 {
			if _, found := cfg.Denylists[g]; !found {
				result[g] = true
			}
		}
	}

	return result
}

// sets answer and/or return code for DNS response, if request should be blocked
func (r *BlockingResolver) handleBlocked(logger *logrus.Entry,
	request *model.Request, question dns.Question, reason, reasonLabel string,
) (*model.Response, error) {
	modelResp := model.NewResponseWithReason(request, model.ResponseTypeBLOCKED, reason)
	modelResp.ReasonLabel = reasonLabel
	r.blockHandler.handleBlock(question, modelResp.Res)

	logger.Debugf("blocking request '%s'", logReason(reason, reasonLabel))

	return modelResp, nil
}

// LogConfig implements `config.Configurable`.
func (r *BlockingResolver) LogConfig(logger *logrus.Entry) {
	r.cfg.LogConfig(logger)

	logger.Info("denylist cache entries:")
	log.WithIndent(logger, "  ", r.denylistMatcher.LogConfig)

	logger.Info("allowlist cache entries:")
	log.WithIndent(logger, "  ", r.allowlistMatcher.LogConfig)
}

func (r *BlockingResolver) handleDenylist(ctx context.Context, groupsToCheck []string, allowlistOnly bool,
	request *model.Request, logger *logrus.Entry,
) (bool, *model.Response, error) {
	if isDebugEnabled(logger) {
		logger.WithField("groupsToCheck", strings.Join(groupsToCheck, "; ")).Debug("checking groups for request")
	}

	for _, question := range request.Req.Question {
		domain := util.ExtractDomain(question)
		logger := withDebugField(logger, logFieldDomain, domain)

		if matches := r.matches(groupsToCheck, r.allowlistMatcher, domain); len(matches) > 0 {
			logger.WithField("matches", obfuscateMatches(matches)).Debug("domain is allowlisted")

			resp, err := r.next.Resolve(ctx, request)
			if err != nil {
				err = fmt.Errorf("failed to resolve allowlisted domain %s: %w", domain, err)
			}

			return true, resp, err
		}

		if allowlistOnly {
			resp, err := r.handleBlocked(logger, request, question, "BLOCKED (ALLOWLIST ONLY)", "")
			if err != nil {
				err = fmt.Errorf("failed to handle allowlist-only block for %s: %w", domain, err)
			}

			return true, resp, err
		}

		if matches := r.matches(groupsToCheck, r.denylistMatcher, domain); len(matches) > 0 {
			resp, err := r.handleBlocked(logger, request, question,
				formatBlockReason(matches, ""), formatBlockReasonLabel(matches, ""))

			return true, resp, err
		}
	}

	return false, nil, nil
}

// Resolve checks the query against the denylist and delegates to next resolver if domain is not blocked
func (r *BlockingResolver) Resolve(ctx context.Context, request *model.Request) (*model.Response, error) {
	// When no client groups are configured there is nothing to block, so skip the
	// per-request logger derivation and group resolution entirely (matches the
	// disabled-path early-return in hosts_file/rebinding resolvers).
	if !r.IsEnabled() {
		return r.next.Resolve(ctx, request)
	}

	ctx, logger := r.log(ctx)
	groupsToCheck, allowlistOnly := r.groupsToCheckForClient(request)

	if len(groupsToCheck) > 0 {
		handled, resp, err := r.handleDenylist(ctx, groupsToCheck, allowlistOnly, request, logger)
		if handled {
			return resp, err
		}
	}

	respFromNext, err := r.next.Resolve(ctx, request)

	if err == nil && len(groupsToCheck) > 0 && respFromNext.Res != nil {
		for _, rr := range respFromNext.Res.Answer {
			entryToCheck, tName := extractEntryToCheckFromResponse(rr)
			if len(entryToCheck) > 0 {
				logger := withDebugField(logger, "response_entry", entryToCheck)

				if matches := r.matches(groupsToCheck, r.allowlistMatcher, entryToCheck); len(matches) > 0 {
					logger.WithField("matches", obfuscateMatches(matches)).Debugf("%s is allowlisted", tName)
				} else if matches := r.matches(groupsToCheck, r.denylistMatcher, entryToCheck); len(matches) > 0 {
					return r.handleBlocked(logger, request, request.Req.Question[0],
						formatBlockReason(matches, tName), formatBlockReasonLabel(matches, tName))
				}
			}
		}
	}

	return respFromNext, err
}

func extractEntryToCheckFromResponse(rr dns.RR) (entryToCheck, tName string) {
	switch v := rr.(type) {
	case *dns.A:
		entryToCheck = v.A.String()
		tName = "IP"
	case *dns.AAAA:
		// net.IP.String already emits lower-case hex, so no ToLower is needed.
		entryToCheck = v.AAAA.String()
		tName = "IP"
	case *dns.CNAME:
		entryToCheck = util.ExtractDomainOnly(v.Target)
		tName = "CNAME"
	}

	return entryToCheck, tName
}

// groupsToCheckForClient returns the groups which should be checked for the client's
// request, and whether those groups form an exclusive allowlist (block everything not
// allowlisted).
func (r *BlockingResolver) groupsToCheckForClient(request *model.Request) ([]string, bool) {
	// Snapshot disabledGroups under a brief read lock, then release it before the
	// (lock-free) group collection and filtering below. The field's invariant
	// (reassigned wholesale, never mutated in place) is what keeps the captured
	// slice a stable view without holding the lock across the loop. Do not
	// re-acquire status.lock inside the loop: that recursive RLock deadlocks
	// against a pending writer, which Go's RWMutex forbids.
	r.status.lock.RLock()
	disabledGroups := r.status.disabledGroups
	r.status.lock.RUnlock()

	groups := r.collectGroupsForClient(request)

	if len(groups) == 0 {
		// return default
		groups = r.clientGroups.byID["default"]
	}

	// Exclusive mode is derived from the client's configured groups, not from the
	// active ones filtered below: a client that also has a denylist group uses its
	// allowlists as exceptions to that denylist, so deactivating the denylist group
	// -- via a schedule or the disable API -- must not promote those exceptions into
	// a whitelist that blocks everything else.
	allowlistOnly := len(groups) > 0

	for _, sg := range groups {
		if !r.allowlistOnlyGroups[sg.group] {
			allowlistOnly = false

			break
		}
	}

	// read the clock for the first group that has a schedule: most have none
	var now time.Time

	var result []string

	for _, sg := range groups {
		if slices.Contains(disabledGroups, sg.group) {
			continue
		}

		if sg.hasScheduleMapping && now.IsZero() {
			now = time.Now()
		}

		// Skip groups whose schedule is not currently active.
		// If hasScheduleMapping is set but no schedules resolved, treat as inactive
		// to avoid a typo silently making a group always-active.
		if sg.hasScheduleMapping && (len(sg.schedules) == 0 || !isAnyScheduleActive(sg.schedules, now)) {
			continue
		}

		result = append(result, sg.group)
	}

	// formatBlockReason renders groups in a stable order; a 0/1-element result is
	// already sorted, so only sort when there is something to order.
	if len(result) > 1 {
		sort.Strings(result)
	}

	return result, allowlistOnly
}

func isAnyScheduleActive(schedules []*config.Schedule, now time.Time) bool {
	for _, s := range schedules {
		if s.IsActive(now) {
			return true
		}
	}

	return false
}

func (r *BlockingResolver) collectGroupsForClient(request *model.Request) []scheduledGroup {
	var groups []scheduledGroup

	cg := r.clientGroups

	// try client names: identifiers are already lowercased at config load, so the
	// client name is lowered once here instead of both sides per map entry.
	for _, cName := range request.ClientNames {
		lowerName := strings.ToLower(cName)

		// Literal identifiers (the vast majority — IPs, FQDNs, plain names) match a
		// client name exactly, so resolve them with a single map lookup instead of
		// running filepath.Match against every entry.
		if groupsByName, found := cg.byID[lowerName]; found {
			groups = append(groups, groupsByName...)
		}

		// Only the (usually tiny) set of glob identifiers needs a pattern match.
		for _, ng := range cg.names {
			if matched, _ := filepath.Match(ng.pattern, lowerName); matched {
				groups = append(groups, ng.groups...)
			}
		}
	}

	// try IP
	if groupsByIP, found := cg.byID[request.ClientIP.String()]; found {
		groups = append(groups, groupsByIP...)
	}

	// try CIDR using the networks pre-parsed at config load
	for _, c := range cg.cidrs {
		if c.ipNet.Contains(request.ClientIP) {
			groups = append(groups, c.groups...)
		}
	}

	// try FQDN identifiers via their resolved IPs
	if r.fqdnIPCache != nil {
		for _, f := range cg.fqdns {
			ips, _ := r.fqdnIPCache.Get(f.identifier)
			if ips == nil {
				continue
			}

			for _, ip := range *ips {
				if ip.Equal(request.ClientIP) {
					groups = append(groups, f.groups...)
				}
			}
		}
	}

	return groups
}

func (r *BlockingResolver) matches(groupsToCheck []string, m lists.Matcher,
	domain string,
) map[string]string {
	return m.Match(domain, groupsToCheck)
}

// obfuscateMatches returns matches with each rule obfuscated when log privacy is enabled,
// for logging. Group names are configuration, so they are kept.
func obfuscateMatches(matches map[string]string) map[string]string {
	if !util.LogPrivacy.Load() {
		return matches
	}

	res := make(map[string]string, len(matches))
	for group, rule := range matches {
		res[group] = util.Obfuscate(rule)
	}

	return res
}

// formatBlockReason renders a block reason of the form
// "BLOCKED[ TYPE] (group: rule[, group: rule...])". Matched groups are sorted
// so the rendered reason is deterministic when more than one group matches.
func formatBlockReason(matches map[string]string, typeName string) string {
	return renderBlockReason(matches, typeName, true)
}

// formatBlockReasonLabel renders a low-cardinality block reason of the form
// "BLOCKED[ TYPE] (group[, group...])" — group names only, without the matched
// rule. It is used as the `reason` Prometheus metric label so the label stays
// bounded by the number of configured groups, regardless of deny-list size.
func formatBlockReasonLabel(matches map[string]string, typeName string) string {
	return renderBlockReason(matches, typeName, false)
}

// renderBlockReason runs twice for every blocked query, so it writes the reason
// into one buffer instead of formatting and joining its parts.
func renderBlockReason(matches map[string]string, typeName string, includeRules bool) string {
	const typicalLen = 64

	var reason strings.Builder

	reason.Grow(typicalLen)
	reason.WriteString("BLOCKED")

	if typeName != "" {
		reason.WriteByte(' ')
		reason.WriteString(typeName)
	}

	if len(matches) == 0 {
		return reason.String()
	}

	groups := make([]string, 0, len(matches))
	for group := range matches {
		groups = append(groups, group)
	}

	slices.Sort(groups)

	for i, group := range groups {
		if i == 0 {
			reason.WriteString(" (")
		} else {
			reason.WriteString(", ")
		}

		reason.WriteString(group)

		if includeRules {
			reason.WriteString(": ")
			reason.WriteString(matches[group])
		}
	}

	reason.WriteByte(')')

	return reason.String()
}

type blockHandler interface {
	handleBlock(question dns.Question, response *dns.Msg)
}

type zeroIPBlockHandler struct {
	BlockTimeSec uint32
}

type nxDomainBlockHandler struct {
	BlockTimeSec uint32
}

type refusedBlockHandler struct{}

type ipBlockHandler struct {
	destinations    []net.IP
	fallbackHandler blockHandler
	BlockTimeSec    uint32
}

func (b zeroIPBlockHandler) handleBlock(question dns.Question, response *dns.Msg) {
	var zeroIP net.IP

	switch question.Qtype {
	case dns.TypeAAAA:
		zeroIP = net.IPv6zero
	case dns.TypeA:
		zeroIP = net.IPv4zero
	default:
		response.Rcode = dns.RcodeNameError

		return
	}

	rr, _ := util.CreateAnswerFromQuestion(question, zeroIP, b.BlockTimeSec)

	response.Answer = append(response.Answer, rr)
}

func (b nxDomainBlockHandler) handleBlock(question dns.Question, response *dns.Msg) {
	response.Rcode = dns.RcodeNameError

	// Add SOA to authority section per RFC 2308
	soa := util.CreateSOAForNegativeResponse(question, b.BlockTimeSec)
	response.Ns = []dns.RR{soa}
}

func (b refusedBlockHandler) handleBlock(_ dns.Question, response *dns.Msg) {
	response.Rcode = dns.RcodeRefused
}

func (b ipBlockHandler) handleBlock(question dns.Question, response *dns.Msg) {
	for _, ip := range b.destinations {
		answer, _ := util.CreateAnswerFromQuestion(question, ip, b.BlockTimeSec)

		if (question.Qtype == dns.TypeAAAA && ip.To4() == nil) || (question.Qtype == dns.TypeA && ip.To4() != nil) {
			response.Answer = append(response.Answer, answer)
		}
	}

	if len(response.Answer) == 0 {
		// use fallback
		b.fallbackHandler.handleBlock(question, response)
	}
}

func (r *BlockingResolver) queryForFQIdentifierIPs(ctx context.Context, identifier string) (*[]net.IP, time.Duration) {
	ctx, logger := r.logWithFields(ctx, log.PrefixFields(r.Type()+".client_id_cache"))

	var result []net.IP

	var ttl time.Duration

	for _, qType := range []uint16{dns.TypeA, dns.TypeAAAA} {
		resp, err := r.next.Resolve(ctx, &model.Request{
			Req: util.NewMsgWithQuestion(identifier, dns.Type(qType)),
		})

		if err == nil && resp.Res.Rcode == dns.RcodeSuccess {
			for _, rr := range resp.Res.Answer {
				ttl = time.Duration(atomic.LoadUint32(&rr.Header().Ttl)) * time.Second

				switch v := rr.(type) {
				case *dns.A:
					result = append(result, v.A)
				case *dns.AAAA:
					result = append(result, v.AAAA)
				}
			}
		}
	}

	if len(result) != 0 {
		logger.WithFields(logrus.Fields{
			"ips":       result,
			"client_id": identifier,
		}).Debug("resolved client IPs")
	}

	return &result, ttl
}

func (r *BlockingResolver) initFQDNIPCache(ctx context.Context) {
	for _, f := range r.clientGroups.fqdns {
		iPs, ttl := r.queryForFQIdentifierIPs(ctx, f.identifier)
		r.fqdnIPCache.Put(f.identifier, iPs, ttl)
	}
}

func isFQDN(in string) bool {
	s := strings.Trim(in, ".")

	return strings.Contains(s, ".")
}
```

**Como importar.** Este arquivo depende de quase todo o blocky; **não vale copiá-lo isolado**. Use-o como
**especificação** para a tela "Filtro de DNS" do Patrimônio, que gera o YAML do blocky (caminho A):
- **Grupos** = perfis ("Padrão", "Recepção", "Diretoria", "Visitantes"); **listas** = catálogo mantido pelo Augusto
  (anúncios, malware, adulto, jogos, redes sociais) + lista de exceções por cliente.
- **Clientes** do grupo = itens do Patrimônio (IP fixo/reserva DHCP, ou sub-rede da rede de visitantes). Atenção:
  regra por IP só funciona se o DHCP der IP fixo; por isso o Patrimônio deve preferir **sub-rede** (VLAN de
  visitantes) ou nome (com `clientLookup` apontando para o servidor DHCP/AD).
- **Horários** = agenda por grupo (item 5).
- **Botão "liberar 15 minutos"** no celular do Augusto = `POST /api/blocking/disable?duration=15m&groups=social` —
  ótimo para atendimento ("o cliente precisa acessar X agora").
- Ordem allowlist > denylist e inspeção de CNAME vêm de graça.

**Armadilhas:** `refused` faz o Windows tentar o DNS secundário e **burlar** o bloqueio (a própria doc avisa); use
`zeroIp`. Se o DHCP entregar um 2º DNS público (8.8.8.8), o bloqueio vira loteria: o Patrimônio deve **alertar**
quando o agente vê um PC usando DNS diferente do blocky (o PMon já coleta a configuração de rede). DoH do navegador
(Chrome/Firefox "DNS seguro") ignora o blocky — bloquear os domínios de DoH conhecidos (`use-application-dns.net`
retorna NXDOMAIN para o Firefox desligar o DoH automático).

**Testes:** gerar YAML a partir de um cliente de teste e validar com `blocky validate --config` (existe no CLI) antes
de publicar; teste de unidade da geração do YAML (grupos, horários, listas).

**Esforço:** médio (tela + gerador de YAML + publicação no servidor do cliente).

---

### 5. Horários por dia da semana e faixa HH:MM, inclusive atravessando a meia-noite (`config/schedule.go`)

**O que faz e como faz.** Uma agenda tem `weekdays` (obrigatório: mon..sun) e, opcionalmente, `start`/`end` em HH:MM
(os dois juntos ou nenhum = dia inteiro). Ao validar, pré-calcula minutos do dia e uma **máscara de bits** dos dias.
`IsActive(agora)`: dia inteiro → só confere o bit do dia; faixa normal (`start <= end`) → dia marcado e
`start <= agora < end` (início == fim nunca é ativo); faixa noturna (`22:00`–`06:00`) → ativo se **hoje** está marcado e
já passou do início, **ou** se **ontem** estava marcado e ainda não chegou o fim. Várias agendas num grupo são
combinadas com **OU**.

```go
// Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/config/schedule.go#L1-L159 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
package config

import (
	"errors"
	"fmt"
	"strings"
	"time"
)

const (
	daysPerWeek    = 7
	minutesPerHour = 60
)

// Weekday represents a day of the week for schedule configuration.
type Weekday time.Weekday

func lookupWeekday(name string) (time.Weekday, bool) {
	days := map[string]time.Weekday{
		"sun": time.Sunday,
		"mon": time.Monday,
		"tue": time.Tuesday,
		"wed": time.Wednesday,
		"thu": time.Thursday,
		"fri": time.Friday,
		"sat": time.Saturday,
	}

	d, ok := days[name]

	return d, ok
}

// UnmarshalText implements `encoding.TextUnmarshaler`.
func (w *Weekday) UnmarshalText(data []byte) error {
	day, ok := lookupWeekday(strings.ToLower(strings.TrimSpace(string(data))))
	if !ok {
		return fmt.Errorf("invalid weekday '%s', use: mon, tue, wed, thu, fri, sat, sun", string(data))
	}

	*w = Weekday(day)

	return nil
}

func (w Weekday) String() string {
	return time.Weekday(w).String()
}

// Schedule defines a time-based schedule for blocking rules.
type Schedule struct {
	// Start time in HH:MM format; omit together with end for an all-day schedule.
	Start string `yaml:"start"`
	// End time in HH:MM format; if before start, the window is overnight (e.g. 22:00 to 06:00).
	End string `yaml:"end"`
	// Days of the week this schedule is active (mon, tue, wed, thu, fri, sat, sun).
	Weekdays []Weekday `yaml:"weekdays"`

	// Precomputed by validate() for allocation-free hot-path evaluation.
	startMin    int
	endMin      int
	weekdayMask uint8
}

// parseTimeOfDay parses an "HH:MM" string into hours and minutes.
func parseTimeOfDay(s string) (hour, minute int, err error) {
	t, err := time.Parse("15:04", s)
	if err != nil || t.Format("15:04") != s {
		return 0, 0, fmt.Errorf("invalid time format '%s', expected HH:MM", s)
	}

	return t.Hour(), t.Minute(), nil
}

func (s *Schedule) validate() error {
	// Both omitted = full day, both set = time range; partial = error
	if (s.Start == "") != (s.End == "") {
		return errors.New("both start and end must be set, or both omitted for full-day schedule")
	}

	if s.Start != "" {
		if _, _, err := parseTimeOfDay(s.Start); err != nil {
			return err
		}
	}

	if s.End != "" {
		if _, _, err := parseTimeOfDay(s.End); err != nil {
			return err
		}
	}

	if len(s.Weekdays) == 0 {
		return errors.New("schedule weekdays are required (use: mon, tue, wed, thu, fri, sat, sun)")
	}

	seen := make(map[Weekday]bool, len(s.Weekdays))

	for _, wd := range s.Weekdays {
		if seen[wd] {
			loadLogger().Warnf("schedule contains duplicate weekday '%s', possible typo?", wd)
		}

		seen[wd] = true
	}

	s.Compile()

	return nil
}

// Compile pre-parses Start/End and builds weekdayMask. Called automatically
// by validate(); callers that construct a Schedule without validate() must
// call this before IsActive.
func (s *Schedule) Compile() {
	s.startMin = 0
	s.endMin = 0
	s.weekdayMask = 0

	if s.Start != "" {
		if sh, sm, err := parseTimeOfDay(s.Start); err == nil {
			s.startMin = sh*minutesPerHour + sm
		}

		if eh, em, err := parseTimeOfDay(s.End); err == nil {
			s.endMin = eh*minutesPerHour + em
		}
	}

	for _, wd := range s.Weekdays {
		s.weekdayMask |= 1 << uint(time.Weekday(wd))
	}
}

// IsActive returns true if the schedule is active at the given time.
func (s *Schedule) IsActive(now time.Time) bool {
	todayBit := uint8(1) << uint(now.Weekday())

	if s.Start == "" {
		return s.weekdayMask&todayBit != 0
	}

	nowMin := now.Hour()*minutesPerHour + now.Minute()

	if s.startMin <= s.endMin {
		// Same-day range (e.g. 09:00 - 17:00), or zero-length window
		// (start == end), which is correctly never active.
		return s.weekdayMask&todayBit != 0 && nowMin >= s.startMin && nowMin < s.endMin
	}

	// Overnight range (e.g. 22:00 - 07:00): active if today is scheduled
	// and we're past the start time, OR yesterday was scheduled and we're
	// before the end time.
	yesterdayBit := uint8(1) << uint((now.Weekday()+daysPerWeek-1)%daysPerWeek)
	todayActive := s.weekdayMask&todayBit != 0 && nowMin >= s.startMin
	yesterdayActive := s.weekdayMask&yesterdayBit != 0 && nowMin < s.endMin

	return todayActive || yesterdayActive
}
```

**Como importar.** Útil em vários lugares do Patrimônio além do DNS: **janela de manutenção** (não alertar "PC
desligado" fora do expediente), **agenda de varredura**, horário de envio de avisos. Copiar o arquivo inteiro para o
agente (Go) é trivial (só depende de `time`, `errors`, `fmt`; trocar `loadLogger()` pelo nosso log). Para Node, a
tradução é direta (máscara `1 << date.getDay()`, `getHours()*60+getMinutes()`), **usando o fuso de Brasília**
(`Intl.DateTimeFormat(..., {timeZone: 'America/Sao_Paulo'})`), não o do servidor.

**Testes:** sexta 23:00 com agenda `fri 22:00-06:00` → ativo; sábado 05:59 → ativo (ontem era sexta); sábado 06:00 →
inativo; domingo 01:00 → inativo (sábado não marcado).

**Esforço:** pequeno.

---

### 6. Usar o blocky como dependência Go ou como serviço ao lado da mãe

**Caminho B — dependência Go (testado):**

```sh
# na pasta do módulo Go (ex.: monitor-agent/)
go get github.com/0xERR0R/blocky@v0.37.0
```

Resultado do teste em 28/11/2026: `go get` acrescentou **84 dependências indiretas** ao `go.mod` (o blocky declara
MySQL, PostgreSQL, SQLite, Redis, Prometheus...), mas um programa que importa só `lists/parsers` e `stats` gerou um
binário de **5,4 MB** com apenas **9 módulos** de fato ligados (o Go só compila o que é importado). Pacotes que fazem
sentido importar: `lists/parsers`, `stats`, `config` (só a struct `Schedule`), `lists` (o `ListCache` completo com
download e recarga). **Não** importar `resolver`/`server` dentro da mãe: é o servidor DNS inteiro.

Cuidados: o blocky **não promete API Go estável** (é um aplicativo, não biblioteca) — fixe a versão (`@v0.37.0`) e
rode os testes ao subir; o `go.mod` exige `go 1.27.1` (o mesmo do Zima). Registre no diário a versão usada, como já se
faz com o context7/playwright.

**Caminho A — serviço pronto (recomendado para o filtro de DNS):**
1. Imagem oficial `spx01/blocky` (Docker Hub / `ghcr.io/0xerr0r/blocky`), ou o binário único (Windows e Linux) baixado
   pela mãe e instalado como serviço — fixar versão e conferir SHA256, como o CADCraft.
2. O Patrimônio gera o `config.yml` (ver YAML abaixo) e o envia como **tarefa assinada** para a mãe (o mecanismo
   Ed25519 já existe), que grava o arquivo e chama `POST /api/lists/refresh` ou reinicia o serviço.
3. A mãe coleta `GET /api/stats` e `GET /api/blocking/status` no lote; o registro de consultas por cliente
   (`queryLog: type: csv-client`) pode ser lido sob demanda para "o que o PC da recepção acessou hoje" — cuidado com
   a **LGPD** (é dado pessoal do funcionário do cliente): desligado por padrão, retenção curta (`logRetentionDays: 7`),
   aviso no contrato.
4. A API do blocky **não tem autenticação**: escute só em `127.0.0.1` (`ports.http: 127.0.0.1:4000`) e deixe a mãe
   fazer a ponte.

**YAML de exemplo de grupos, listas e horários** (trecho literal da configuração de referência do projeto):

```yaml
# Origem: https://github.com/0xERR0R/blocky/blob/520f5982f5875cd29c20474b19b2418e4d3cc1c2/docs/config.yml#L81-L195 — Copyright 0xERR0R e contribuidores do blocky — Licença Apache-2.0 (ver licencas/14-blocky-LICENSE.txt)
# optional: use allow/denylists to block queries (for example ads, trackers, adult pages etc.)
blocking:
  # definition of denylist groups. Can be external link (http/https) or local file
  denylists:
    ads:
      - https://s3.amazonaws.com/lists.disconnect.me/simple_ad.txt
      - https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts
      - http://sysctl.org/cameleon/hosts
      - https://s3.amazonaws.com/lists.disconnect.me/simple_tracking.txt
      - |
        # inline definition with YAML literal block scalar style
        someadsdomain.com
        *.example.com
    special:
      - https://raw.githubusercontent.com/StevenBlack/hosts/master/alternates/fakenews/hosts
  # definition of allowlist groups.
  # Note: if the same group has both allow/denylists, allowlists take precedence. Meaning if a domain is both blocked and allowed, it will be allowed.
  # If every group assigned to a client has only allowlist entries, that client is in exclusive
  # allow mode: only domains from those lists are allowed, and all others are blocked.
  allowlists:
    ads:
      - allowlist.txt
      - |
        # inline definition with YAML literal block scalar style
        # hosts format
        allowlistdomain.com
        # this is a regex
        /^banners?[_.-]/
  # definition: which groups should be applied for which client
  clientGroupsBlock:
    # default will be used, if no special definition for a client name exists
    default:
      - ads
      - special
    # use client name (with wildcard support: * - sequence of any characters, [0-9] - range)
    # or single ip address / client subnet as CIDR notation
    laptop*:
      - ads
    192.168.178.1/24:
      - special
  # optional: define named schedules to control when list groups are active
  schedules:
    workhours:
      # required: allowed values mon, tue, wed, thu, fri, sat, sun
      weekdays: [mon, tue, wed, thu, fri]
      # optional: HH:MM (24h). Must be set together with end.
      start: "08:00"
      # optional: HH:MM (24h). If start > end, schedule spans overnight.
      end: "18:00"
    weekend:
      # full-day schedule on selected weekdays (omit start/end)
      weekdays: [sat, sun]
  # optional: map list group name to one or more schedule names
  # if omitted for a list, that list is always active
  # if multiple schedules are set, they are combined with OR logic
  listSchedules:
    special:
      - workhours
      - weekend
  # which response will be sent, if query is blocked:
  # zeroIp: 0.0.0.0 will be returned (default)
  # nxDomain: return NXDOMAIN as return code
  # refused: return REFUSED as return code, for every query type. Note that stub resolvers commonly treat REFUSED
  #   as a server failure and fall back to another configured DNS server, which bypasses blocking.
  # comma separated list of destination IP addresses (for example: 192.100.100.15, 2001:0db8:85a3:08d3:1319:8a2e:0370:7344). Should contain ipv4 and ipv6 to cover all query types. Useful with running web server on this address to display the "blocked" page.
  blockType: zeroIp
  # optional: TTL for answers to blocked domains
  # default: 6h
  blockTTL: 1m
  # optional: Configure how lists, AKA sources, are loaded
  loading:
    # optional: list refresh period in duration format.
    # Set to a value <= 0 to disable.
    # default: 4h
    refreshPeriod: 24h
    # optional: Applies only to lists that are downloaded (HTTP URLs).
    downloads:
      # optional: timeout for list download (each url). Use large values for big lists or slow internet connections
      # default: 5s
      timeout: 60s
      # optional: timeout for list write to disk (each url). Use larger values for big lists or in constrained environments
      # default: 20s
      writeTimeout: 60s
      # optional: timeout for reading the download (each url). Use large values for big lists or in constrained environments
      # To disable this timeout, set to 0.
      # default: 20s
      readTimeout: 60s
      # optional: timeout for reading request headers for the download (each url). Use large values for slow internet connections
      # to disable, set to -1.
      # default: 20s
      readHeaderTimeout: 60s
      # optional: Maximum download attempts
      # default: 3
      attempts: 5
      # optional: Time between the download attempts
      # default: 500ms
      cooldown: 10s
      # optional directory for an on-disk download cache. When set, blocky uses HTTP
      # conditional requests (it skips re-downloading unchanged lists) and serves a
      # source from disk when its host is temporarily unreachable. When unset (default),
      # downloads are fully stateless (nothing is written to disk).
      # cachePath: /var/cache/blocky/lists
    # optional: Maximum number of lists to process in parallel.
    # default: 4
    concurrency: 16
    # Configure startup behavior.
    # accepted: blocking, failOnError, fast
    # default: blocking
    strategy: failOnError
    # Number of errors allowed in a list before it is considered invalid.
    # A value of -1 disables the limit.
    # default: 5
    maxErrorsPerSource: 5

# optional: configuration for caching of DNS responses
```

**Esforço:** caminho A = médio (gerador de YAML, instalação e coleta); caminho B = pequeno por pacote.

## Avisos

- **Listas de bloqueio têm licenças próprias e não fazem parte do blocky**: StevenBlack/hosts (MIT, mas agrega fontes
  com termos diversos), Disconnect.me (o repositório `disconnectme/disconnect-tracking-protection` declara
  CC BY-NC-SA 4.0 — **uso não comercial**; conferir antes: um MSP cobrando pelo serviço provavelmente não pode usar),
  OISD, HaGeZi (repositório sob GPL-3.0), AdAway, etc. (licenças não conferidas nesta análise, exceto onde dito). Antes de oferecer o filtro como serviço pago,
  conferir a licença de **cada lista** e preferir as de uso comercial liberado; não copiar listas para o repositório
  do Patrimônio (baixar no cliente, da fonte).
- Os resolvedores do exemplo (digitalcourage.de, dismail.de, digitale-gesellschaft.ch, AdGuard) são serviços de
  terceiros com termos de uso próprios; para clientes no Brasil, preferir Cloudflare (1.1.1.2 = sem malware), Quad9
  (9.9.9.9, bloqueia malware) ou o resolvedor do provedor, e documentar a escolha no contrato.
- DNS filtrado **não é segurança completa**: DoH no navegador, VPNs, hotspot do celular e IP direto contornam. Vender
  como "filtro de conteúdo e proteção básica contra sites maliciosos", não como firewall.
- `hashicorp/go-multierror` é **MPL-2.0** (copyleft fraco por arquivo): usar como está é tranquilo; se modificar os
  arquivos dela, as modificações ficam MPL. Demais dependências citadas: MIT/BSD/Apache.
- Registro de consultas DNS identifica o que cada pessoa acessa: tratar como dado pessoal (LGPD), com base legal do
  cliente (empregador) e retenção mínima.
