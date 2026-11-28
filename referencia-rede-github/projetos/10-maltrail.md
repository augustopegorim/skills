# 10 — Maltrail (stamparm/maltrail)

| Campo | Valor |
|---|---|
| Link | https://github.com/stamparm/maltrail |
| Estrelas | ~8.670 (28/11/2026) |
| Commit analisado | `858f7fb43bda` (28/11/2026) |
| Linguagem | Rust (sensor de captura, `sensor/`), Python (servidor, atualizador de trilhas, `core/`, `feeds/`) |
| Licença | **Código: MIT** (Copyright (c) 2014-present Maltrail developers) — pode copiar, modificar e usar comercialmente mantendo o aviso. **Dados "Trails" (repositório separado `stamparm/trails`): "Maltrail Trails Community Data License 1.0" — NÃO pode ser usado por nós** (ver abaixo). |
| Maturidade | Alta: desde 2014, sensor reescrito em Rust (v3.6) com limites de memória pensados contra ataque, testes com pcap. |

> **Resumo da licença para o Patrimônio**
> - O **código** (heurísticas, atualizador de feeds) é MIT: copiado abaixo, com cabeçalho de origem em cada bloco.
>   Cópia da licença: `licencas/10-maltrail-LICENSE.txt`.
> - As **Trails** (`https://github.com/stamparm/trails`, arquivo `trails.csv.gz` baixado por `STATIC_TRAILS_URL`)
>   **não podem ser usadas pela Pegorim Serviços**: a licença comunitária (cópia em
>   `licencas/10-maltrail-trails-LICENSE.md.txt`) só libera de graça o "Uso Defensivo Interno" (proteger a **própria**
>   rede) e pesquisa/ensino. Usar as Trails, ou qualquer coisa derivada delas, para **monitorar, proteger ou produzir
>   relatórios para terceiros como serviço comercial** é "Service Provider Use" (seção 1.11: MSSP, MDR, SOC gerenciado,
>   **monitoramento de segurança**, consultoria…), e isso vale **mesmo que o cliente não veja a lista, mesmo que não se
>   cobre à parte e mesmo que seja só uma entrada escondida no sistema** — precisa de permissão escrita (possivelmente
>   paga) dos licenciantes (Mikhail Kasimov e Miroslav Stampar). Um MSP que monitora a rede dos clientes pelo PMon é
>   exatamente esse caso. Cada item só vira CC BY 4.0 três anos depois de publicado; o material publicado até o commit
>   `e7d704c8c18f` do repositório trails continua MIT para sempre (seção 8), mas é antigo e misturá-lo com o novo é
>   arriscado — **decisão: não usar Trails de nenhuma época; usar feeds direto da fonte (com os termos de cada uma) e
>   lista própria.**
> - Os arquivos `data/*.txt` do repositório **maltrail** ficam **fora** da licença das Trails (seção 1.2(e)) e têm
>   cabeçalho MIT, **mas** vários contêm dados de terceiros com termos próprios (Spamhaus, Public Suffix List, listas de
>   CDN). Ver a tabela da seção 5.

## O que o projeto faz

Maltrail é um detector de tráfego malicioso: um **sensor** escuta a rede (libpcap, espelhamento de porta ou o próprio
host) e compara cada pacote com **trilhas** — domínios, URLs, IPs, IP:porta, User-Agents, impressões JA3/JA4 de TLS e
hashes de certificado — vindas de ~38 listas públicas, da lista curada "Trails" e de listas próprias do operador. Além das
listas, roda **heurísticas** que pegam o que ainda não está em lista nenhuma: varredura de portas TCP/UDP, "infecção"
(uma máquina da rede tentando muitas outras em portas de worm como 445/3389), varredura web, excesso de NXDOMAIN e nomes
com cara de DGA, esgotamento de DNS, túnel DNS e ICMP, **beaconing** (conexões a intervalos regulares, típico de malware
falando com o comando) e **homógrafos IDN** (`аpple.com` com "а" cirílico). Os eventos vão para um **servidor** Python com
interface web, API, syslog/CEF e Logstash.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Sensor de captura | libpcap, `PACKET_FANOUT` multi-thread, leitura de pcap, IPv4/IPv6, VLAN | `sensor/src/capture`, `sensor/src/packet`, `worker.rs` | não (o PMon não captura pacotes) |
| Casamento de trilhas | domínio (com pais), URL, IP, CIDR, IP:porta, UA, JA3/JA4, certificado | `sensor/src/trails`, `process.rs` | **sim — o padrão** (com feeds livres) |
| **Varredura de portas TCP** | ≥ 10 portas distintas de um IP para outro na janela (30 s); inclui scans NULL/FIN/XMAS | `sensor/src/heuristics/scan.rs`, `process.rs` (`heuristics_sweep`) | **sim** |
| **Varredura UDP** | o mesmo para UDP (descontando respostas a pedidos que o alvo fez) | `sensor/src/heuristics/scan.rs` (`track_udp`) | **sim** |
| **"Infecção"** | uma máquina da rede local tenta ≥ 32 destinos distintos na mesma porta de worm (135, 139, 445, 1433, 3389, 6379…) | `sensor/src/heuristics/scan.rs` (`track_infection`) | **sim** (movimento lateral / worm) |
| **Varredura web** | ≥ 10 caminhos HTTP distintos de um IP para um servidor | `sensor/src/heuristics/scan.rs` (`track_path`) | talvez |
| **Excesso de NXDOMAIN** | > 20 respostas "domínio não existe" por hora para o mesmo nome ou `*.dominio` | `sensor/src/heuristics/nxdomain.rs`, `process.rs` | **sim** |
| **Domínio com cara de DGA** | NXDOMAIN de nome com entropia > 3,5 ou > 9 consoantes | `sensor/src/heuristics/nxdomain.rs` (`label_entropy`, `consonant_count`) | **sim** |
| Esgotamento de DNS | ≥ 1000 subdomínios aleatórios de um domínio (ataque de "water torture") | `sensor/src/heuristics/dns_exhaustion.rs` | talvez |
| Túnel DNS | ≥ 150 consultas, 95% distintas, 90% longas, entropia ≥ 3, ≥ 6 KB em 15 min | `sensor/src/heuristics/dns_tunneling.rs` | talvez |
| Túnel ICMP | cargas ICMP variadas entre dois hosts | `sensor/src/heuristics/icmp.rs`, `scan.rs` (`track_icmp`) | talvez |
| **Beaconing** | ≥ 9 conexões a mesmo IP:porta externo com intervalos regulares (CV ≤ 0,2, entre 5 s e 6 h), sem ser "enxame" | `sensor/src/heuristics/beacon.rs`, `process.rs` | **sim** |
| **Homógrafo IDN** | `xn--` decodificado (RFC 3492) e letras "gêmeas" (cirílico/grego/armênio) trocadas: se vira um domínio famoso | `sensor/src/heuristics/homograph.rs` | **sim** |
| Downloads suspeitos, sinkhole, proxy probe, UA suspeito, IP direto em URL com arquitetura | regexes do `settings_gen.rs` | `sensor/src/settings_gen.rs`, `process.rs` | talvez |
| QUIC SNI, TLS JA3/JA4, certificado | extrai SNI e impressões do handshake | `core/quic_sni.py`, `core/tls_intel.py`, `sensor/src/protocols` | não |
| **Atualização de feeds** | 1 módulo Python por fonte com `fetch()` → `{indicador: (info, referência)}`; tentativas 0/10/30 s; ETag; troca atômica; aviso de feed vazio; nota de confiança por concordância | `core/update.py`, `core/common.py`, `feeds/*.py` | **sim** (seção 6) |
| Trilhas próprias e remotas | `CUSTOM_TRAILS_DIR`, `CUSTOM_TRAILS_URL` | `core/custom_trails.py`, `core/update.py` | **sim** |
| Lista branca e eventos ignorados | `data/whitelist.txt`, `USER_WHITELIST`, `ignore_events.txt` (`src_ip;src_port;dst_ip;dst_port`, `*` = qualquer) | `sensor/src/whitelist.rs`, `sensor/src/ignore.rs` | **sim — a ideia** |
| GeoIP de país, ASN "ruins", faixas de CDN, bogons | apoio às decisões | `core/geo.py`, `data/` | bogons sim |
| Limites de memória contra inundação | cada estrutura recusa chave nova no teto (50 mil), nunca expulsa as antigas | `sensor/src/heuristics/mod.rs` (`HEURISTIC_MAX_KEYS`) | **sim — a lição** |
| Servidor/interface web, API, SSE | linha do tempo, filtros, busca de indicador | `server.py`, `core/httpd.py`, `html/` | não |
| Saídas | log diário, servidor remoto, CEF/syslog, Logstash JSON, Prometheus | `sensor/src/output.rs`, `core/log.py` | não |
| Autoteste (`-T`), tráfego sintético | validação da instalação | `sensor/src/selftest.rs`, `core/testing.py` | não |
| Integrações | Wazuh, Splunk, OPNsense | `integrations/` | não |

## Onde isso entra no Patrimônio (contexto)

O PMon **não captura pacotes**, então as heurísticas abaixo precisam de **outra fonte de eventos** que já temos ou podemos
ter barato:
- **Tabela de conexões** que o agente Go lê do sistema (Windows: `GetExtendedTcpTable` / `netstat -ano`; Linux:
  `/proc/net/tcp` e `/proc/net/tcp6`) a cada poucos segundos → cada conexão nova (SYN_SENT/ESTABLISHED) vira um
  "evento de conexão" `(src, dst, porta, segundo)`. Serve para **beaconing**, **infecção** (a máquina tentando muitos IPs
  na 445) e **varredura de portas** saindo da máquina.
- **Log do servidor DNS do cliente** (Windows Server DNS analítico, Pi-hole/AdGuard/blocky na mãe, ou `dnsmasq` com log)
  → respostas NXDOMAIN e nomes consultados: **NXDOMAIN/DGA** e **homógrafo**.
- **Log do firewall/roteador** (syslog do MikroTik/pfSense) → **varredura vinda de fora**.
As funções foram feitas para receber exatamente esses eventos simples; o porte é trocar a entrada.

## Funções úteis em detalhe

Dependências do código Rust abaixo: só biblioteca padrão + tipos internos do sensor (`crate::addr::Ip`,
`crate::fasthash::{FastMap, FastSet, StrMap, StrSet}` = `HashMap`/`HashSet` com hasher rápido,
`crate::settings` = constantes, `crate::whitelist::Whitelist`). Os tipos necessários estão copiados a seguir; para portar
para Go, `FastMap` = `map`, `Ip` = `netip.Addr`.

**Tipos de apoio (MIT):**

```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/addr.rs#L18-L23 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
/// Native IP address used throughout the hot path (no text until an event is emitted).
#[derive(Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Debug)]
pub enum Ip {
    V4(u32),
    V6(u128),
}
```
```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/addr.rs#L48-L59 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
    /// `core/common.py:is_local()` — its regex only ever matches IPv4 text.
    #[inline]
    pub fn is_local(self) -> bool {
        match self {
            Ip::V4(v) => {
                let a = (v >> 24) as u8;
                let b = (v >> 16) as u8;
                a == 127 || a == 10 || (a == 172 && (16..=31).contains(&b)) || (a == 192 && b == 168)
            }
            Ip::V6(_) => false,
        }
    }
```
```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/settings_gen.rs#L17-L21 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
pub const PORT_SCANNING_THRESHOLD: usize = 10;
pub const WEB_SCANNING_THRESHOLD: usize = 10;
pub const INFECTION_SCANNING_THRESHOLD: usize = 32;
pub const DNS_EXHAUSTION_THRESHOLD: usize = 1000;
pub const NO_SUCH_NAME_PER_HOUR_THRESHOLD: u32 = 20;
```
```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/settings_gen.rs#L32-L33 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
pub const SUSPICIOUS_DOMAIN_CONSONANT_THRESHOLD: usize = 9;
pub const SUSPICIOUS_DOMAIN_ENTROPY_THRESHOLD: f64 = 3.5;
```
```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/settings_gen.rs#L41-L41 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
pub const CONSONANTS: &str = "bcdfghjklmnpqrstvwxyz";
```
```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/settings_gen.rs#L48-L52 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
/// POTENTIAL_INFECTION_PORTS
pub const POTENTIAL_INFECTION_PORTS: &[u16] = &[135, 139, 445, 1433, 3389, 6379, 6892, 6893, 6901];

/// TCP flag bytes of stealth scans (NULL / bare-FIN / XMAS)
pub const STEALTH_FLAGS: &[u8] = &[0x00, 0x01, 0x29];
```

`heuristics/mod.rs` inteiro (teto de chaves e prefixo da rede local):

```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/heuristics/mod.rs#L1-L150 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
//! Heuristic detectors and their bounded state.

pub mod beacon;
pub mod dns_exhaustion;
pub mod dns_tunneling;
pub mod homograph;
pub mod icmp;
pub mod nxdomain;
pub mod scan;

use crate::addr::Ip;

/// The heuristics an operator can mute individually via `DISABLED_HEURISTICS`.
pub const HEURISTIC_NAMES: [&str; 9] = [
    "port_scanning",
    "udp_scanning",
    "infection",
    "web_scanning",
    "dns_exhaustion",
    "beaconing",
    "dns_tunneling",
    "icmp_tunneling",
    "idn_homograph",
];

/// Removed heuristics: still accepted in `DISABLED_HEURISTICS`, so an old config raises no warning.
pub const RETIRED_HEURISTIC_NAMES: [&str; 1] = ["long_domain"];

/// Hard cap on the number of distinct keys any one heuristic accumulator may hold.
///
/// Every one of these structures is keyed by something an ATTACKER chooses — a queried domain,
/// a source/destination pair — so "it resets every hour" is a time bound, not a memory bound: a
/// fast link gives an adversary an hour to insert as many keys as it can send packets.
///
/// The policy at the cap is to REFUSE THE NEW KEY, never to evict an existing one. Eviction
/// under flood would let an attacker push their own earlier evidence out of the window, which
/// is a detection-evasion primitive; refusal means the sensor keeps what it already saw and
/// merely stops learning new *heuristic* subjects. Exact trail matching is completely
/// unaffected — it does not consult these maps — so a saturated sensor still detects every
/// known-bad indicator. That is the degraded mode: heuristics narrow, IOC coverage does not.
///
/// Matches `scan::SCAN_MAX_KEYS`, which has always enforced exactly this.
pub const HEURISTIC_MAX_KEYS: usize = scan::SCAN_MAX_KEYS;

/// The most common `A.B.` prefix among the source
/// addresses currently tracked by the scan accumulators.
///
/// The candidate is `re.sub(r"\d+\.\d+\Z", "", ip)` of the *rendered* address, so an
/// IPv4 source contributes `A.B.` and an IPv6 source contributes its whole rendered form
/// (the pattern does not match there). Ties are broken by the larger candidate string,
/// matching `sorted(..., reverse=True)`.
pub fn local_prefix(sources: impl Iterator<Item = Ip>, cached: &mut Option<String>) -> String {
    let mut counts: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    for ip in sources {
        let rendered = ip.render();
        let candidate = strip_last_two_octets(rendered.as_str());
        *counts.entry(candidate).or_insert(0) += 1;
    }
    let best = counts
        .into_iter()
        .max_by(|(a_key, a_count), (b_key, b_count)| a_count.cmp(b_count).then_with(|| a_key.cmp(b_key)))
        .map(|(key, _)| key)
        .unwrap_or_default();

    if !best.is_empty() {
        *cached = Some(best.clone());
        return best;
    }
    // Fall back to the last non-empty value cached, then to '_', which no address starts with.
    cached.clone().unwrap_or_else(|| "_".to_string())
}

/// `re.sub(r"\d+\.\d+\Z", "", value)`, borrowing — the hot path counts prefixes without
/// allocating one `String` per source address.
pub fn strip_last_two_octets_str(value: &str) -> &str {
    let b = value.as_bytes();
    // Walk back over: digits, '.', digits anchored at the end.
    let mut i = b.len();
    let mut digits2 = 0;
    while i > 0 && b[i - 1].is_ascii_digit() {
        i -= 1;
        digits2 += 1;
    }
    if digits2 == 0 || i == 0 || b[i - 1] != b'.' {
        return value;
    }
    i -= 1; // the '.'
    let mut digits1 = 0;
    while i > 0 && b[i - 1].is_ascii_digit() {
        i -= 1;
        digits1 += 1;
    }
    if digits1 == 0 {
        return value;
    }
    &value[..i]
}

fn strip_last_two_octets(value: &str) -> String {
    strip_last_two_octets_str(value).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::addr::{addr_to_int, parse_ipv6};

    fn v4(s: &str) -> Ip {
        Ip::V4(addr_to_int(s).unwrap())
    }

    #[test]
    fn strips_last_two_octets_like_python() {
        assert_eq!(strip_last_two_octets("10.0.0.5"), "10.0.");
        assert_eq!(strip_last_two_octets("192.168.1.1"), "192.168.");
        assert_eq!(strip_last_two_octets("dead::beef"), "dead::beef");
        assert_eq!(strip_last_two_octets("1.2"), "");
        assert_eq!(strip_last_two_octets("nodigits"), "nodigits");
    }

    #[test]
    fn most_common_prefix_wins() {
        let sources = vec![v4("10.0.0.5"), v4("10.0.1.6"), v4("172.16.0.1")];
        let mut cached = None;
        assert_eq!(local_prefix(sources.into_iter(), &mut cached), "10.0.");
        assert_eq!(cached.as_deref(), Some("10.0."));
    }

    #[test]
    fn ties_break_on_the_larger_string() {
        let sources = vec![v4("10.0.0.5"), v4("172.16.0.1")];
        let mut cached = None;
        assert_eq!(local_prefix(sources.into_iter(), &mut cached), "172.16.");
    }

    #[test]
    fn empty_falls_back_to_cache_then_underscore() {
        let mut cached = None;
        assert_eq!(local_prefix(std::iter::empty(), &mut cached), "_");
        let mut cached = Some("10.0.".to_string());
        assert_eq!(local_prefix(std::iter::empty(), &mut cached), "10.0.");
    }

    #[test]
    fn ipv6_sources_contribute_their_whole_rendering() {
        let sources = vec![Ip::V6(parse_ipv6("dead::1").unwrap())];
        let mut cached = None;
        assert_eq!(local_prefix(sources.into_iter(), &mut cached), "dead::1");
    }
}
```

### 1. Varredura de portas, varredura UDP e "infecção" (`scan.rs`)

**O que faz / como faz.** Acumula, numa **janela de 30 s** (`SCAN_WINDOW`, apagada inteira ao fim da janela):
- `track_port(src, dst, porta)`: conjunto de **portas distintas** que `src` tentou em `dst` (SYN sem ACK, ou NULL/FIN/XMAS).
  Ao passar de **10** → evento "potential port scanning" com o IP de origem, uma vez por par (marcado como alertado).
  **Não** é suprimido quando é interno→interno: reconhecimento lateral é detecção real.
- `track_udp`: o mesmo para UDP, mas cada datagrama é primeiro conferido contra uma tabela de "quem mandou o quê
  recentemente" (`UDP_SENT_SLOTS`, 64 mil impressões), para não contar **respostas** (DNS, NTP) como varredura.
- `track_infection(src, porta, dst)`: conjunto de **destinos distintos** que `src` tentou **na mesma porta** de worm
  (`135, 139, 445, 1433, 3389, 6379, 6892, 6893, 6901`). Ao passar de **32** → "potential infection", **só se a origem é
  da rede local** (o prefixo `A.B.` mais comum entre as origens vistas — `local_prefix` em `mod.rs`).
- `track_path`: caminhos HTTP distintos por par → "potential web scanning" (≥ 10), ignorando interno↔interno.
- Memória: até 50 mil chaves no total; por chave, só guarda até cruzar o limiar (não 1024 itens), com os primeiros 12
  itens num vetor fixo antes de virar `HashSet`. No teto, **recusa chave nova** em vez de expulsar antigas (expulsar
  deixaria o atacante apagar a própria pista inundando a tabela).

**Entradas/saídas.** Entrada: eventos `(src, dst, porta, segundo, detalhe)`. Saída: candidatos `(src, dst, detalhe)` a
cada segundo (varredura), marcados para não repetir na janela.

**Código (MIT) — `scan.rs` inteiro:**

```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/heuristics/scan.rs#L1-L723 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
//! Sliding-window scan accumulators and the per-second sweep that runs ahead of each packet.
//!
//! Memory is bounded per key and in keys: `SCAN_MAX_KEYS` keys in total, and per key no more
//! items than it takes to cross its threshold. Keeping `SCAN_TRACK_PER_KEY` (1024) per key would
//! be pointless: nothing reads past threshold+1 - the crossing is reported once, and repeats are
//! blocked by the alerted sets - so the rest would be memory a flood could fill for nothing: 50k
//! infection keys of 1024 addresses each is ~3 GB, which on a Pi is the OOM killer. The total
//! cap is one budget shared by the port-scan and infection accumulators.

use crate::addr::Ip;
use crate::fasthash::{FastMap, FastSet};

/// Slots in the recent-UDP-senders table: 512 KB, enough for the replies of a busy network to find
/// their request within the seconds that separate them.
const UDP_SENT_SLOTS: usize = 1 << 16;

/// 64-bit fingerprint of "`sender` sent from `port` to `peer`", never 0 (an empty slot).
fn sender_fingerprint(sender: Ip, port: u16, peer: Ip) -> u64 {
    use std::hash::{Hash, Hasher};
    let mut h = crate::fasthash::FxHasher::default();
    (sender, port, peer).hash(&mut h);
    h.finish() | 1
}
use std::collections::hash_map::Entry;

/// Upper bound on items tracked per key.
pub const SCAN_TRACK_PER_KEY: usize = 1024;
/// Upper bound on keys across the port-scan and infection accumulators together.
pub const SCAN_MAX_KEYS: usize = 50000;

/// The representative detail an event reports. The first inserted detail is used, so events
/// are deterministic.
#[derive(Clone, Copy, Debug)]
pub struct PortDetail {
    pub sec: u64,
    pub usec: u32,
    pub src_port: u16,
    pub dst_port: u16,
}

#[derive(Clone, Copy, Debug)]
pub struct InfectionDetail {
    pub sec: u64,
    pub usec: u32,
    pub src_port: u16,
    pub dst_ip: Ip,
}

#[derive(Clone, Debug)]
pub struct PathDetail {
    pub sec: u64,
    pub usec: u32,
    pub src_port: u16,
    pub dst_port: u16,
}

/// The distinct items seen under one accumulator key.
///
/// Starts as a fixed inline array and only spills to a hash set past `INLINE`. The overwhelming
/// majority of `(src, dst)` pairs are ordinary traffic touching one or two ports, and allocating a
/// `HashSet` for each of them put ~13% of the SYN path in malloc/free. The detection thresholds
/// (10 for port/UDP/web scanning) are below `INLINE`, so a scan is *recognised* before the set
/// ever allocates; the spill only exists to keep counting up to `SCAN_TRACK_PER_KEY`.
enum Items<T, S> {
    Inline { len: u8, slots: [Option<T>; INLINE] },
    Spilled(std::collections::HashSet<T, S>),
}

const INLINE: usize = 12;

impl<T: std::hash::Hash + Eq + Clone, S: std::hash::BuildHasher + Default> Default for Items<T, S> {
    fn default() -> Self {
        Items::Inline { len: 0, slots: std::array::from_fn(|_| None) }
    }
}

impl<T: std::hash::Hash + Eq + Clone, S: std::hash::BuildHasher + Default> Items<T, S> {
    #[inline]
    fn len(&self) -> usize {
        match self {
            Items::Inline { len, .. } => *len as usize,
            Items::Spilled(set) => set.len(),
        }
    }

    /// Borrowed lookup, so a `Box<str>` set can be probed with a `&str` and nothing is allocated
    /// just to ask the question.
    #[inline]
    fn contains<Q>(&self, item: &Q) -> bool
    where
        T: std::borrow::Borrow<Q>,
        Q: std::hash::Hash + Eq + ?Sized,
    {
        match self {
            // A linear scan over <=12 inline entries beats hashing them.
            Items::Inline { len, slots } => {
                slots[..*len as usize].iter().any(|s| s.as_ref().map(|v| v.borrow()) == Some(item))
            }
            Items::Spilled(set) => set.contains(item),
        }
    }

    /// The items in first-seen order (inline), or sorted once spilled, so output is deterministic.
    fn ordered(&self) -> Vec<&T>
    where
        T: Ord,
    {
        match self {
            Items::Inline { len, slots } => slots[..*len as usize].iter().flatten().collect(),
            Items::Spilled(set) => {
                let mut v: Vec<&T> = set.iter().collect();
                v.sort();
                v
            }
        }
    }

    /// Returns true when the item was NEW.
    fn insert(&mut self, item: T) -> bool {
        match self {
            Items::Inline { len, slots } => {
                if slots[..*len as usize].iter().any(|s| s.as_ref() == Some(&item)) {
                    return false;
                }
                if (*len as usize) < INLINE {
                    slots[*len as usize] = Some(item);
                    *len += 1;
                    return true;
                }
                let mut set: std::collections::HashSet<T, S> = std::collections::HashSet::default();
                for slot in slots.iter_mut() {
                    if let Some(v) = slot.take() {
                        set.insert(v);
                    }
                }
                let fresh = set.insert(item);
                *self = Items::Spilled(set);
                fresh
            }
            Items::Spilled(set) => set.insert(item),
        }
    }
}

/// `S` selects the hasher for the spilled form: `FxBuildHasher` for integer items (ports,
/// addresses), `SeededBuildHasher` for items an attacker chooses (URL path segments).
struct Bucket<T, D, S = crate::fasthash::FxBuildHasher> {
    items: Items<T, S>,
    detail: Option<D>,
}

impl<T: std::hash::Hash + Eq + Clone, D, S: std::hash::BuildHasher + Default> Default for Bucket<T, D, S> {
    fn default() -> Self {
        Bucket { items: Items::default(), detail: None }
    }
}

/// Insert into a bucket and report whether this insert took it PAST `threshold`.
///
/// The crossing happens exactly once per key per window (the length only ever grows by one), so
/// the caller can queue the key for the sweep instead of the sweep rescanning every key.
#[inline]
fn insert_and_crossed<T: std::hash::Hash + Eq + Clone, D, S: std::hash::BuildHasher + Default>(
    bucket: &mut Bucket<T, D, S>,
    item: T,
    threshold: usize,
) -> bool {
    // Nothing is read past the crossing (see the module doc).
    if bucket.items.len() > threshold || bucket.items.len() >= SCAN_TRACK_PER_KEY {
        return false;
    }
    if !bucket.items.insert(item) {
        return false;
    }
    bucket.items.len() == threshold + 1
}

/// Thresholds a key must EXCEED to become a sweep candidate. Held here so `track_*` can detect
/// the crossing as it happens; the values come from `settings` and never change at runtime.
/// The `A.B.` prefix of a tracked source address, without text.
///
/// The text form is `re.sub(r"\d+\.\d+\Z", "", rendered)`, which strips the last two octets of an
/// IPv4 address and leaves an IPv6 address untouched (the pattern cannot match one).
#[derive(Clone, Copy, PartialEq, Eq, Hash)]
enum PrefixKey {
    /// top 16 bits of an IPv4 address -> "A.B."
    V4(u16),
    /// an IPv6 source contributes its whole rendered form
    V6(u128),
}

impl PrefixKey {
    #[inline]
    fn of(ip: Ip) -> PrefixKey {
        match ip {
            Ip::V4(v) => PrefixKey::V4((v >> 16) as u16),
            Ip::V6(v) => PrefixKey::V6(v),
        }
    }

    /// The text form. Only called when the prefix is actually needed.
    fn render(self) -> String {
        match self {
            PrefixKey::V4(top) => format!("{}.{}.", top >> 8, top & 0xff),
            PrefixKey::V6(v) => Ip::V6(v).render().as_str().to_string(),
        }
    }
}

#[derive(Clone, Copy)]
pub struct Thresholds {
    pub port: usize,
    pub infection: usize,
    pub web: usize,
    pub udp: usize,
}

pub struct ScanState {
    /// `(src_ip, dst_ip) -> {dst_port}` — port scanning (SYN and stealth flags)
    port_scan: FastMap<(Ip, Ip), Bucket<u16, PortDetail>>,
    /// `(src_ip, dst_port) -> {dst_ip}` — infection scanning
    infection: FastMap<(Ip, u16), Bucket<Ip, InfectionDetail>>,
    /// `(src_ip, dst_ip) -> {first path segment}` — web scanning
    web_scan: FastMap<(Ip, Ip), Bucket<Box<str>, PathDetail, crate::fasthash::SeededBuildHasher>>,
    /// `(src_ip, dst_ip) -> {udp dst_port}` — UDP scanning
    udp_scan: FastMap<(Ip, Ip), Bucket<u16, PortDetail>>,
    /// Recent UDP senders: a fingerprint of (sender, sender port, peer) per slot, direct-mapped.
    /// A datagram to a port that has just sent to its source is a reply, not a probe (see
    /// `track_udp`). Fixed size, nothing allocated per packet; an overwritten slot only means a
    /// reply is counted as before.
    udp_sent: Box<[u64]>,
    /// (src, dst) -> digests of the distinct non-standard echo payloads (`heuristics::icmp`).
    icmp_tunnel: FastMap<(Ip, Ip), Bucket<u64, PortDetail>>,

    alerted_port: FastSet<(Ip, Ip)>,
    alerted_infection: FastSet<(Ip, u16)>,
    alerted_path: FastSet<(Ip, Ip)>,
    alerted_udp: FastSet<(Ip, Ip)>,
    alerted_icmp: FastSet<(Ip, Ip)>,

    // Keys that have crossed their threshold, queued as it happens.
    //
    // The sweep used to filter all four accumulators on every pass, once per second. With
    // SCAN_MAX_KEYS = 50,000 that is 200,000 hash-map entries visited and four vectors sorted
    // per second of traffic - work proportional to how much the sensor is TRACKING rather than
    // to how much it is DETECTING. Queueing the crossing makes the sweep proportional to the
    // number of alerts instead.
    ready_port: Vec<(Ip, Ip)>,
    ready_infection: Vec<(Ip, u16)>,
    ready_web: Vec<(Ip, Ip)>,
    ready_udp: Vec<(Ip, Ip)>,
    ready_icmp: Vec<(Ip, Ip)>,

    /// `_get_local_prefix()` support: how many tracked source addresses share each `A.B.`
    /// prefix, keyed NATIVELY. Rendering the address and hashing the resulting `String` showed up
    /// as ~7% of the SYN path (a `String` allocation plus SipHash per new accumulator key); the
    /// prefix of an IPv4 address is just its top 16 bits, and the text form is only needed when
    /// `local_prefix()` is actually asked for — once per second at most.
    prefix_counts: FastMap<PrefixKey, usize>,

    thresholds: Thresholds,
    /// Shared key budget across port_scan + infection.
    connect_keys: usize,
    pub window_start: u64,
}

impl Default for ScanState {
    fn default() -> ScanState {
        ScanState::new(Thresholds {
            port: crate::settings::PORT_SCANNING_THRESHOLD,
            infection: crate::settings::INFECTION_SCANNING_THRESHOLD,
            web: crate::settings::WEB_SCANNING_THRESHOLD,
            udp: crate::settings::PORT_SCANNING_THRESHOLD,
        })
    }
}

impl ScanState {
    pub fn new(thresholds: Thresholds) -> ScanState {
        ScanState {
            port_scan: FastMap::default(),
            infection: FastMap::default(),
            web_scan: FastMap::default(),
            udp_scan: FastMap::default(),
            udp_sent: vec![0u64; UDP_SENT_SLOTS].into_boxed_slice(),
            icmp_tunnel: FastMap::default(),
            alerted_port: FastSet::default(),
            alerted_infection: FastSet::default(),
            alerted_path: FastSet::default(),
            alerted_udp: FastSet::default(),
            alerted_icmp: FastSet::default(),
            ready_port: Vec::new(),
            ready_infection: Vec::new(),
            ready_web: Vec::new(),
            ready_udp: Vec::new(),
            ready_icmp: Vec::new(),
            prefix_counts: FastMap::default(),
            thresholds,
            connect_keys: 0,
            window_start: 0,
        }
    }

    /// Count one more tracked source address towards its `A.B.` prefix (`_get_local_prefix`).
    /// Called once per NEW accumulator key, not per packet. Distinct prefixes are few, so the
    /// `get_mut` path hits almost always and nothing is allocated.
    #[inline]
    fn note_source(&mut self, src: Ip) {
        *self.prefix_counts.entry(PrefixKey::of(src)).or_insert(0) += 1;
    }

    /// `_scan_track(_connect_src_dst, ..., (src, dst), dst_port, ...)`
    pub fn track_port(&mut self, src: Ip, dst: Ip, port: u16, detail: PortDetail) {
        let threshold = self.thresholds.port;
        // One hash per packet: `entry`, not `get_mut` and then `insert` on a miss.
        match self.port_scan.entry((src, dst)) {
            Entry::Occupied(mut e) => {
                let bucket = e.get_mut();
                if bucket.detail.is_none() {
                    bucket.detail = Some(detail);
                }
                if insert_and_crossed(bucket, port, threshold) {
                    self.ready_port.push((src, dst));
                }
            }
            Entry::Vacant(v) => {
                if self.connect_keys >= SCAN_MAX_KEYS {
                    return;
                }
                self.connect_keys += 1;
                let bucket = v.insert(Bucket::default());
                bucket.items.insert(port);
                bucket.detail = Some(detail);
                if 1 > threshold {
                    self.ready_port.push((src, dst));
                }
                self.note_source(src);
            }
        }
    }

    /// `_scan_track(_connect_src_dst, ..., (src, dst_port), dst_ip, ...)`
    pub fn track_infection(&mut self, src: Ip, dst_port: u16, dst: Ip, detail: InfectionDetail) {
        let threshold = self.thresholds.infection;
        match self.infection.entry((src, dst_port)) {
            Entry::Occupied(mut e) => {
                let bucket = e.get_mut();
                if bucket.detail.is_none() {
                    bucket.detail = Some(detail);
                }
                if insert_and_crossed(bucket, dst, threshold) {
                    self.ready_infection.push((src, dst_port));
                }
            }
            Entry::Vacant(v) => {
                if self.connect_keys >= SCAN_MAX_KEYS {
                    return;
                }
                self.connect_keys += 1;
                let bucket = v.insert(Bucket::default());
                bucket.items.insert(dst);
                bucket.detail = Some(detail);
                if 1 > threshold {
                    self.ready_infection.push((src, dst_port));
                }
                self.note_source(src);
            }
        }
    }

    /// `_scan_track(_path_src_dst, ..., (src, dst), first_segment, ...)`
    pub fn track_path(&mut self, src: Ip, dst: Ip, segment: &str, detail: PathDetail) {
        let threshold = self.thresholds.web;
        match self.web_scan.get_mut(&(src, dst)) {
            Some(bucket) => {
                if bucket.detail.is_none() {
                    bucket.detail = Some(detail);
                }
                // `contains` first: the segment is only turned into an owned Box<str> when it is
                // genuinely new, so a client hammering one path allocates nothing per packet.
                if bucket.items.len() <= threshold
                    && bucket.items.len() < SCAN_TRACK_PER_KEY
                    && !bucket.items.contains(segment)
                {
                    bucket.items.insert(segment.into());
                    if bucket.items.len() == threshold + 1 {
                        self.ready_web.push((src, dst));
                    }
                }
            }
            None => {
                if self.web_scan.len() >= SCAN_MAX_KEYS {
                    return;
                }
                let mut bucket = Bucket::default();
                bucket.items.insert(segment.into());
                bucket.detail = Some(detail);
                self.web_scan.insert((src, dst), bucket);
                if 1 > threshold {
                    self.ready_web.push((src, dst));
                }
            }
        }
    }

    /// `_scan_track(_udp_scan, ..., (src, dst), dst_port, ...)`
    ///
    /// A datagram to a port that has just sent to its source is an answer, and is not counted. A
    /// BitTorrent client announcing to a UDP tracker asks from a new local port each time, so the
    /// tracker's replies fan out over many of the client's ports - and on a live network every
    /// tracker it used was reported as UDP-scanning it, 471 times in three hours. `nmap -sU` and
    /// other scans hit ports that never sent anything to the scanner, so they still count.
    pub fn track_udp(&mut self, src: Ip, dst: Ip, port: u16, detail: PortDetail) {
        let sent = sender_fingerprint(src, detail.src_port, dst);
        let reply = sender_fingerprint(dst, port, src);
        let slots = &mut self.udp_sent;
        let mask = slots.len() - 1;
        slots[(sent >> 32) as usize & mask] = sent;
        if slots[(reply >> 32) as usize & mask] == reply {
            return;
        }
        let threshold = self.thresholds.udp;
        match self.udp_scan.get_mut(&(src, dst)) {
            Some(bucket) => {
                if bucket.detail.is_none() {
                    bucket.detail = Some(detail);
                }
                if insert_and_crossed(bucket, port, threshold) {
                    self.ready_udp.push((src, dst));
                }
            }
            None => {
                if self.udp_scan.len() >= SCAN_MAX_KEYS {
                    return;
                }
                let mut bucket = Bucket::default();
                bucket.items.insert(port);
                bucket.detail = Some(detail);
                self.udp_scan.insert((src, dst), bucket);
                if 1 > threshold {
                    self.ready_udp.push((src, dst));
                }
            }
        }
    }

    /// Candidates for the sweep, in a stable order so events are deterministic.
    ///
    /// Drawn from the queue of keys that crossed the threshold, minus the ones already alerted.
    /// A key that the sweep looks at but does NOT alert on (a whitelisted source, an infection
    /// candidate outside the current local prefix) stays queued, because the decision can change
    /// as the prefix evolves - that is what re-scanning every second used to provide.
    pub fn port_scan_candidates(&mut self, _threshold: usize) -> Vec<(Ip, Ip, PortDetail)> {
        let alerted = &self.alerted_port;
        self.ready_port.retain(|k| !alerted.contains(k));
        let mut out: Vec<(Ip, Ip, PortDetail)> = self
            .ready_port
            .iter()
            .filter_map(|(src, dst)| self.port_scan.get(&(*src, *dst)).and_then(|b| b.detail).map(|d| (*src, *dst, d)))
            .collect();
        out.sort_by_key(|(src, dst, _)| (*src, *dst));
        out
    }

    pub fn infection_candidates(&mut self, _threshold: usize) -> Vec<(Ip, u16, InfectionDetail)> {
        let alerted = &self.alerted_infection;
        self.ready_infection.retain(|k| !alerted.contains(k));
        let mut out: Vec<(Ip, u16, InfectionDetail)> = self
            .ready_infection
            .iter()
            .filter_map(|(src, port)| {
                self.infection.get(&(*src, *port)).and_then(|b| b.detail).map(|d| (*src, *port, d))
            })
            .collect();
        out.sort_by_key(|(src, port, _)| (*src, *port));
        out
    }

    pub fn web_scan_candidates(&mut self, _threshold: usize) -> Vec<(Ip, Ip, PathDetail)> {
        let alerted = &self.alerted_path;
        self.ready_web.retain(|k| !alerted.contains(k));
        let mut out: Vec<(Ip, Ip, PathDetail)> = self
            .ready_web
            .iter()
            .filter_map(|(src, dst)| {
                self.web_scan.get(&(*src, *dst)).and_then(|b| b.detail.clone()).map(|d| (*src, *dst, d))
            })
            .collect();
        out.sort_by_key(|(src, dst, _)| (*src, *dst));
        out
    }

    /// The distinct first path segments a web scan requested, as the event's trail
    /// (`/admin, /wp-login.php, ...`), instead of a bare `*` (#18247). Each segment is clipped,
    /// because the scanner chooses them.
    pub fn scanned_paths(&self, src: Ip, dst: Ip) -> String {
        const CLIP: usize = 40;
        let paths: Vec<String> = self
            .web_scan
            .get(&(src, dst))
            .map(|b| b.items.ordered())
            .unwrap_or_default()
            .into_iter()
            .map(|s| match s.char_indices().nth(CLIP) {
                Some((i, _)) => format!("/{}...", &s[..i]),
                None => format!("/{s}"),
            })
            .collect();
        if paths.is_empty() {
            "*".to_string()
        } else {
            paths.join(", ")
        }
    }

    pub fn udp_scan_candidates(&mut self, _threshold: usize) -> Vec<(Ip, Ip, PortDetail)> {
        let alerted = &self.alerted_udp;
        self.ready_udp.retain(|k| !alerted.contains(k));
        let mut out: Vec<(Ip, Ip, PortDetail)> = self
            .ready_udp
            .iter()
            .filter_map(|(src, dst)| self.udp_scan.get(&(*src, *dst)).and_then(|b| b.detail).map(|d| (*src, *dst, d)))
            .collect();
        out.sort_by_key(|(src, dst, _)| (*src, *dst));
        out
    }

    pub fn mark_port_alerted(&mut self, src: Ip, dst: Ip) {
        self.alerted_port.insert((src, dst));
    }

    pub fn mark_infection_alerted(&mut self, src: Ip, port: u16) {
        self.alerted_infection.insert((src, port));
    }

    pub fn mark_path_alerted(&mut self, src: Ip, dst: Ip) {
        self.alerted_path.insert((src, dst));
    }

    pub fn mark_udp_alerted(&mut self, src: Ip, dst: Ip) {
        self.alerted_udp.insert((src, dst));
    }

    /// One echo request whose payload matched no known ping pattern; `digest` identifies the
    /// payload, so a constant one counts once however often it repeats.
    pub fn track_icmp(&mut self, src: Ip, dst: Ip, digest: u64, detail: PortDetail) {
        let threshold = crate::heuristics::icmp::ICMP_TUNNEL_THRESHOLD;
        match self.icmp_tunnel.get_mut(&(src, dst)) {
            Some(bucket) => {
                if insert_and_crossed(bucket, digest, threshold) {
                    self.ready_icmp.push((src, dst));
                }
            }
            None => {
                if self.icmp_tunnel.len() >= SCAN_MAX_KEYS {
                    return;
                }
                let mut bucket = Bucket::default();
                bucket.items.insert(digest);
                bucket.detail = Some(detail);
                self.icmp_tunnel.insert((src, dst), bucket);
            }
        }
    }

    pub fn icmp_tunnel_candidates(&mut self) -> Vec<(Ip, Ip, PortDetail)> {
        let alerted = &self.alerted_icmp;
        self.ready_icmp.retain(|k| !alerted.contains(k));
        let mut out: Vec<(Ip, Ip, PortDetail)> = self
            .ready_icmp
            .iter()
            .filter_map(|(src, dst)| {
                self.icmp_tunnel.get(&(*src, *dst)).and_then(|b| b.detail).map(|d| (*src, *dst, d))
            })
            .collect();
        out.sort_by_key(|(src, dst, _)| (*src, *dst));
        out
    }

    pub fn mark_icmp_alerted(&mut self, src: Ip, dst: Ip) {
        self.alerted_icmp.insert((src, dst));
    }

    /// The most common `A.B.` prefix among tracked source addresses (`_get_local_prefix`).
    /// O(distinct prefixes) rather than O(tracked keys). Ties break on the larger string.
    pub fn local_prefix(&self) -> Option<String> {
        // Ties break on the LARGER rendered string, so the
        // few distinct prefixes are rendered here rather than stored as text all along.
        self.prefix_counts
            .iter()
            .map(|(key, count)| (key.render(), *count))
            .max_by(|(a_key, a_count), (b_key, b_count)| a_count.cmp(b_count).then_with(|| a_key.cmp(b_key)))
            .map(|(key, _)| key)
            .filter(|key| !key.is_empty())
    }

    /// The sliding-window boundary clear.
    pub fn clear_window(&mut self, sec: u64) {
        self.port_scan.clear();
        self.infection.clear();
        self.web_scan.clear();
        self.udp_scan.clear();
        self.icmp_tunnel.clear();
        self.alerted_port.clear();
        self.alerted_infection.clear();
        self.alerted_path.clear();
        self.alerted_udp.clear();
        self.alerted_icmp.clear();
        self.ready_port.clear();
        self.ready_infection.clear();
        self.ready_web.clear();
        self.ready_udp.clear();
        self.ready_icmp.clear();
        self.prefix_counts.clear();
        self.connect_keys = 0;
        self.window_start = sec;
    }

    pub fn key_count(&self) -> usize {
        self.connect_keys + self.web_scan.len() + self.udp_scan.len() + self.icmp_tunnel.len()
    }

    #[cfg(test)]
    pub fn port_scan_len(&self, src: Ip, dst: Ip) -> usize {
        self.port_scan.get(&(src, dst)).map(|b| b.items.len()).unwrap_or(0)
    }

    #[cfg(test)]
    pub fn connect_key_count(&self) -> usize {
        self.connect_keys
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ip(v: u32) -> Ip {
        Ip::V4(v)
    }

    fn detail() -> PortDetail {
        PortDetail { sec: 1, usec: 0, src_port: 40000, dst_port: 80 }
    }

    #[test]
    fn per_key_and_total_caps() {
        let mut s = ScanState::default();
        for p in 0..(SCAN_TRACK_PER_KEY * 4) {
            s.track_port(ip(1), ip(2), (p % 65536) as u16, detail());
        }
        assert!(s.port_scan_len(ip(1), ip(2)) <= SCAN_TRACK_PER_KEY);
        // ...and in fact no more than it takes to cross the threshold, which still reports.
        let threshold = crate::settings::PORT_SCANNING_THRESHOLD;
        assert_eq!(s.port_scan_len(ip(1), ip(2)), threshold + 1, "items past the crossing are kept for nothing");
        assert_eq!(s.port_scan_candidates(threshold).len(), 1, "the capped key must still be reported");

        let mut s2 = ScanState::default();
        for i in 0..(SCAN_MAX_KEYS + 5000) {
            s2.track_port(ip(i as u32), ip(0xffff_ffff), 80, detail());
        }
        assert!(s2.connect_key_count() <= SCAN_MAX_KEYS);
    }

    #[test]
    fn shared_key_budget_across_both_accumulators() {
        let mut s = ScanState::default();
        for i in 0..SCAN_MAX_KEYS {
            s.track_port(ip(i as u32), ip(9), 80, detail());
        }
        // the infection accumulator must be refused too, because the key budget is shared
        s.track_infection(ip(12345), 445, ip(7), InfectionDetail { sec: 1, usec: 0, src_port: 1, dst_ip: ip(7) });
        assert_eq!(s.connect_key_count(), SCAN_MAX_KEYS);
        assert!(s.infection_candidates(0).is_empty());
    }

    #[test]
    fn candidates_respect_threshold_and_alert_marks() {
        let mut s = ScanState::default();
        for p in 0..11u16 {
            s.track_port(ip(1), ip(2), 1000 + p, detail());
        }
        assert_eq!(s.port_scan_candidates(10).len(), 1);
        s.mark_port_alerted(ip(1), ip(2));
        assert!(s.port_scan_candidates(10).is_empty());
        assert_eq!(s.port_scan_candidates(11).len(), 0);
    }

    #[test]
    fn window_clear_resets_everything() {
        let mut s = ScanState::default();
        for p in 0..11u16 {
            s.track_port(ip(1), ip(2), 1000 + p, detail());
        }
        s.mark_port_alerted(ip(1), ip(2));
        s.clear_window(100);
        assert_eq!(s.key_count(), 0);
        assert_eq!(s.window_start, 100);
        for p in 0..11u16 {
            s.track_port(ip(1), ip(2), 1000 + p, detail());
        }
        assert_eq!(s.port_scan_candidates(10).len(), 1, "alert marks must be cleared with the window");
    }

    #[test]
    fn deterministic_candidate_order() {
        let mut s = ScanState::default();
        for src in [5u32, 1, 3] {
            for p in 0..11u16 {
                s.track_port(ip(src), ip(9), 1000 + p, detail());
            }
        }
        let got: Vec<u32> = s
            .port_scan_candidates(10)
            .into_iter()
            .map(|(src, _, _)| match src {
                Ip::V4(v) => v,
                _ => 0,
            })
            .collect();
        assert_eq!(got, vec![1, 3, 5]);
    }
}
```

**O laço que transforma candidatos em eventos (`process.rs`, `heuristics_sweep`):**

```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/process.rs#L720-L865 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
/// One last sweep when the packets stop (end of a replay, or shutdown). The sweep otherwise runs
/// only when a LATER packet arrives, so a threshold crossed in the final second of a capture was
/// never reported. Stamped with the last packet's own second.
pub fn final_heuristics_sweep(st: &mut WorkerState) {
    if st.cfg.use_heuristics && st.last_sec > 0 {
        // the sweep runs at most once per second; this is the one for the last packet's second
        st.connect_sec = st.last_sec - 1;
        heuristics_sweep(st, st.last_sec, 0);
    }
}

fn heuristics_sweep(st: &mut WorkerState, sec: u64, usec: u32) {
    let connect_sec = st.connect_sec;
    st.connect_sec = sec;
    if sec <= connect_sec {
        return;
    }

    // --- port scanning ---
    if st.heuristic_enabled("port_scanning") {
        for (src, dst, detail) in st.scan.port_scan_candidates(settings::PORT_SCANNING_THRESHOLD) {
            // NOT locality-suppressed: internal->internal lateral recon is a real detection.
            if st.whitelist.check_whitelisted_ip(src) {
                continue;
            }
            let trail = src.render().as_str().to_string();
            emit_ep(
                st,
                sec,
                usec,
                Endpoints { src, src_port: detail.src_port, dst, dst_port: detail.dst_port },
                PROTO::TCP,
                TRAIL::IP,
                Field::Text(trail),
                "potential port scanning (suspicious)",
                "(heuristic)",
            );
            st.scan.mark_port_alerted(src, dst);
        }
    } else {
        // Nothing is marked and nothing is logged; the accumulator keeps growing until the
        // window boundary.
    }

    // --- infection scanning ---
    if st.heuristic_enabled("infection") {
        let prefix = st.local_prefix();
        for (src, dst_port, detail) in st.scan.infection_candidates(settings::INFECTION_SCANNING_THRESHOLD) {
            if !src.render().as_str().starts_with(&prefix) {
                continue;
            }
            emit_ep(
                st,
                sec,
                usec,
                Endpoints { src, src_port: detail.src_port, dst: detail.dst_ip, dst_port },
                PROTO::TCP,
                TRAIL::PORT,
                Field::Int(dst_port as i64),
                "potential infection (suspicious)",
                "(heuristic)",
            );
            st.scan.mark_infection_alerted(src, dst_port);
        }
    }

    // --- web scanning ---
    if st.heuristic_enabled("web_scanning") {
        for (src, dst, detail) in st.scan.web_scan_candidates(settings::WEB_SCANNING_THRESHOLD) {
            // FP guards: whitelisted sources and internal<->internal traffic (reverse
            // proxies, service meshes, health checks) are not web scanning.
            if st.whitelist.check_whitelisted_ip(src) || (src.is_local() && dst.is_local()) {
                continue;
            }
            emit_ep(
                st,
                detail.sec,
                detail.usec,
                Endpoints { src, src_port: detail.src_port, dst, dst_port: detail.dst_port },
                PROTO::TCP,
                TRAIL::PATH,
                Field::Text(st.scan.scanned_paths(src, dst)),
                "potential web scanning (suspicious)",
                "(heuristic)",
            );
            st.scan.mark_path_alerted(src, dst);
        }
    }

    // --- UDP scanning ---
    if st.heuristic_enabled("udp_scanning") {
        for (src, dst, detail) in st.scan.udp_scan_candidates(settings::PORT_SCANNING_THRESHOLD) {
            if st.whitelist.check_whitelisted_ip(src) {
                continue;
            }
            let trail = src.render().as_str().to_string();
            emit_ep(
                st,
                sec,
                usec,
                Endpoints { src, src_port: detail.src_port, dst, dst_port: detail.dst_port },
                PROTO::UDP,
                TRAIL::IP,
                Field::Text(trail),
                "potential udp scanning (suspicious)",
                "(heuristic)",
            );
            st.scan.mark_udp_alerted(src, dst);
        }
    }

    // --- ICMP tunneling --- (the trail is the far end: that is where the data goes)
    if st.heuristic_enabled("icmp_tunneling") {
        for (src, dst, _) in st.scan.icmp_tunnel_candidates() {
            if st.whitelist.check_whitelisted_ip(src) || st.whitelist.check_whitelisted_ip(dst) {
                continue;
            }
            let label = match dst {
                Ip::V4(_) => PROTO::ICMP,
                Ip::V6(_) => settings::ipproto_label(58).unwrap_or(PROTO::ICMP),
            };
            let trail = dst.render().as_str().to_string();
            emit_ep(
                st,
                sec,
                usec,
                Endpoints { src, src_port: 0, dst, dst_port: 0 },
                label,
                TRAIL::IP,
                Field::Text(trail),
                "potential icmp tunneling (suspicious)",
                "(heuristic)",
            );
            st.scan.mark_icmp_alerted(src, dst);
        }
    }

    // Hourly prune of beacon flows gone quiet; the call is a no-op except on the hour change.
    st.beacon.maybe_prune(sec);

    // SLIDING WINDOW: state is cleared only at the window boundary, so a scan spread over
    // up to SCAN_WINDOW seconds still accumulates.
    if sec.saturating_sub(st.scan.window_start) >= st.cfg.scan_window {
        st.scan.clear_window(sec);
    }
}
```

**Como importar.**
- **Go, no agente PMon (Windows/Linux):** a cada 5 s ler a tabela de conexões; para cada conexão **nova** saindo da
  máquina chamar `trackPort(localIP, remoteIP, remotePort)` e, se a porta estiver na lista de worm,
  `trackInfection(localIP, remotePort, remoteIP)`. Janela de 30–60 s. Limiar de infecção em PC de usuário: 32 destinos
  na 445 em 30 s é muito acima do normal (o Windows normal fala com 1–3 servidores de arquivo). Evento enviado no lote:
  `{ tipo: "infeccao", porta: 445, destinos: 37, exemplo: [...] }`.
- **Na mãe (pmon-server):** a varredura completa que **nós mesmos** fazemos geraria falso positivo se a mãe também
  observasse — exclua o IP da mãe e o horário das nossas varreduras (lista branca dinâmica).
- **Armadilhas:** a tabela de conexões amostrada perde conexões que abrem e fecham entre duas leituras (scan rápido) — o
  limiar precisa ser menor (ex.: 6 portas) ou usar ETW (Windows, `Microsoft-Windows-Kernel-Network`) para ver cada
  tentativa; servidores de arquivos, controladores de domínio, antivírus corporativo e o próprio RMM tocam muitas
  máquinas na 445/135 — lista branca por equipamento (o "papel" do aparelho no patrimônio). Use **porta de destino**
  remota, não a local.
- **Testes:** portar os testes do próprio arquivo (`#[cfg(test)]` no fim) para Go: 9 portas não alerta, 11 alerta,
  alerta uma vez, janela limpa.
- **Esforço:** médio.

### 2. Beaconing — conexões em intervalos regulares (`beacon.rs`)

**O que faz / como faz.** Para cada `(origem, destino, porta)` guarda o último segundo e um anel com os **16 últimos
intervalos** entre conexões novas. Regras: intervalo < 5 s = mesma rajada (ignorado, para tentativas repetidas não
fabricarem regularidade); > 6 h = padrão quebrado (zera). Com **≥ 8 intervalos** (9 conexões), calcula o **coeficiente de
variação** (desvio padrão ÷ média) — independe da escala, então um beacon de 30 s e um de 30 min pontuam igual. **CV ≤
0,2** → "potential periodic beaconing", uma vez por fluxo, **exceto** se a mesma origem mantém esse ritmo com ≥ 8
destinos (é cliente de "enxame", ex.: BitTorrent). Só conta conexões **para fora** da rede privada (C2 não está na LAN)
e respeita lista branca dos dois lados. Limpeza a cada hora dos fluxos parados há 24 h.

**Código (MIT) — `beacon.rs` inteiro (com testes):**

```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/heuristics/beacon.rs#L1-L305 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
//! Periodic-beacon detection.
//!
//! An implant that phones home does the one thing neither a human nor an exploit kit does
//! reliably: it reconnects to the same address on a timer. Maltrail's existing heuristics all
//! answer "how MUCH is this host talking"; this one answers "how REGULARLY", which survives
//! exactly the traffic the volume heuristics miss - a low-and-slow C2 channel deliberately
//! staying under any per-second threshold.
//!
//! The statistic is the coefficient of variation of the inter-arrival gaps between consecutive
//! SYNs to one `(src_ip, dst_ip, dst_port)`: mean/stddev at or below [`MAX_CV`] over at least
//! [`MIN_INTERVALS`] gaps. CV is used instead of raw stdev because it is scale-free - a 30 s and
//! a 30 min beacon score identically - which is what lets the interval bounds stay wide.
//!
//! False-positive honesty: anything built as a poller scores as a beacon, because it IS one -
//! uptime monitors, mail clients, license checks. That is why every event is rated
//! `potential periodic beaconing (suspicious)` with a `(heuristic)` reference, never `malware`,
//! and why the whole heuristic can be silenced by name through `DISABLED_HEURISTICS beaconing`.
//! A single noisy poller is quieter to silence than that: whitelisting its ADDRESS (the
//! destination side is checked too) or an `IGNORE_EVENTS_REGEX` on the info text both work.
//!
//! Cost discipline: the hot path here is one hash lookup plus O(1) arithmetic on the crossing
//! check; the variance is only computed when a new gap is appended. State is bounded two ways -
//! new flows are refused at [`super::HEURISTIC_MAX_KEYS`] (counted in `state_saturations`), and
//! an hourly tick drops flows silent for [`STALE_AFTER_SECS`].

use crate::addr::Ip;
use crate::fasthash::FastMap;
use std::collections::hash_map::Entry;

/// Distinct inter-arrival gaps required before a verdict (so 9 connections).
pub const MIN_INTERVALS: usize = 8;

/// Coefficient of variation (stdev/mean) at or below which the gaps count as periodic.
pub const MAX_CV: f64 = 0.2;

/// Gaps outside this range are not implant timers: below ~5 s is retransmission/backoff noise,
/// above 6 h is longer than any dwell this sensor can plausibly confirm within its state budget.
pub const MIN_INTERVAL_SECS: u64 = 5;
pub const MAX_INTERVAL_SECS: u64 = 6 * 3600;

/// Repeatedly-contacted destinations (counting the one being judged) at which a source is a
/// swarm client rather than a beacon. See `BeaconTracker::is_swarm`.
pub const SWARM_PEERS: usize = 8;

/// An hourly tick drops flows whose last SYN is older than this.
pub const STALE_AFTER_SECS: u64 = 24 * 3600;

/// How many recent gaps are kept. More history would only sharpen the estimate past the point
/// where the CV bound already separates timers from humans.
const KEPT_INTERVALS: usize = MIN_INTERVALS * 2;

#[derive(Clone, Copy)]
struct Flow {
    last_sec: u64,
    /// Ring buffer of the most recent accepted gaps, seconds.
    gaps: [u16; KEPT_INTERVALS],
    len: usize,
    head: usize,
    alerted: bool,
}

impl Flow {
    fn new(sec: u64) -> Flow {
        Flow { last_sec: sec, gaps: [0; KEPT_INTERVALS], len: 0, head: 0, alerted: false }
    }

    fn push_gap(&mut self, gap: u64) {
        self.gaps[self.head] = gap.min(u16::MAX as u64) as u16;
        self.head = (self.head + 1) % KEPT_INTERVALS;
        self.len = (self.len + 1).min(KEPT_INTERVALS);
    }

    /// Coefficient of variation over the `len` freshest gaps.
    fn cv(&self) -> f64 {
        let n = self.len;
        if n < 2 {
            return f64::INFINITY;
        }
        let gaps = &self.gaps[..n];
        let sum: u64 = gaps.iter().map(|&g| g as u64).sum();
        let mean = sum as f64 / n as f64;
        if mean <= 0.0 {
            return f64::INFINITY;
        }
        let var: f64 = gaps
            .iter()
            .map(|&g| {
                let d = g as f64 - mean;
                d * d
            })
            .sum();
        (var / n as f64).sqrt() / mean
    }
}

#[derive(Default)]
pub struct BeaconTracker {
    flows: FastMap<(Ip, Ip, u16), Flow>,
    /// New keys refused because `HEURISTIC_MAX_KEYS` was reached. Folded into the sensor's
    /// `state_saturations` metric like the other heuristics'.
    saturations: u64,
    pruned_hour: Option<u64>,
}

impl BeaconTracker {
    /// Record one connection attempt; `true` exactly when THIS packet completes the verdict.
    ///
    /// Gap handling: below `MIN_INTERVAL_SECS` the attempt is treated as part of the same burst
    /// (the clock does not move, so a retry storm cannot manufacture tiny regular gaps);
    /// above `MAX_INTERVAL_SECS` the pattern is considered broken and the history resets.
    pub fn observe(&mut self, src: Ip, dst: Ip, dst_port: u16, sec: u64) -> bool {
        let full = self.flows.len() >= super::HEURISTIC_MAX_KEYS;
        match self.flows.entry((src, dst, dst_port)) {
            Entry::Occupied(mut e) => {
                let flow = e.get_mut();
                if sec <= flow.last_sec {
                    return false; // replayed/reordered pcap clock: no gap at all
                }
                let gap = sec - flow.last_sec;
                flow.last_sec = sec;
                if gap > MAX_INTERVAL_SECS {
                    flow.len = 0;
                    flow.head = 0;
                    return false;
                }
                if gap < MIN_INTERVAL_SECS {
                    return false;
                }
                flow.push_gap(gap);
                if flow.alerted || flow.len < MIN_INTERVALS {
                    return false;
                }
                if flow.cv() > MAX_CV {
                    return false;
                }
                flow.alerted = true;
                !self.is_swarm(src, sec)
            }
            Entry::Vacant(v) => {
                if full {
                    self.saturations += 1;
                    return false;
                }
                v.insert(Flow::new(sec));
                false
            }
        }
    }

    /// Is `src` keeping a timer to many peers at once? An implant beacons to one or two addresses;
    /// a BitTorrent client retries every peer in its swarm on a timer, and on a live network that
    /// was 28 "beacons" from one host in 3 hours, one per peer. Only asked on a verdict, which is
    /// rare, so a scan of the table here costs nothing on the packet path.
    fn is_swarm(&self, src: Ip, sec: u64) -> bool {
        let mut peers = 0;
        for (&(s, _, _), flow) in &self.flows {
            if s == src && flow.len >= MIN_INTERVALS / 2 && sec - flow.last_sec.min(sec) <= MAX_INTERVAL_SECS {
                peers += 1;
                if peers >= SWARM_PEERS {
                    return true;
                }
            }
        }
        false
    }

    /// Hourly prune of flows gone quiet (`maybe_prune` idiom shared with the NX counters).
    pub fn maybe_prune(&mut self, sec: u64) {
        let hour = sec / 3600;
        if self.pruned_hour == Some(hour) {
            return;
        }
        self.pruned_hour = Some(hour);
        self.flows.retain(|_, flow| sec.saturating_sub(flow.last_sec) <= STALE_AFTER_SECS);
    }

    pub fn saturations(&self) -> u64 {
        self.saturations
    }

    pub fn len(&self) -> usize {
        self.flows.len()
    }

    pub fn is_empty(&self) -> bool {
        self.flows.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_regular_timer_is_caught_exactly_once() {
        let mut b = BeaconTracker::default();
        let mut fired = 0;
        for i in 0..=MIN_INTERVALS + 3 {
            // first SYN seeds the flow, then MIN_INTERVALS regular 30 s gaps
            if b.observe(Ip::V4(1), Ip::V4(2), 443, 1000 + 30 * i as u64) {
                fired += 1;
            }
        }
        assert_eq!(fired, 1, "one alert at the eighth regular gap, never again");
    }

    #[test]
    fn human_jitter_does_not_cross() {
        let mut b = BeaconTracker::default();
        // ±35% swing around 60 s - well past what any timer produces
        let gaps = [52u64, 71, 44, 83, 39, 66, 91, 48, 77, 55];
        let mut sec = 10_000u64;
        let mut fired = false;
        for g in gaps {
            sec += g;
            fired |= b.observe(Ip::V4(1), Ip::V4(2), 443, sec);
        }
        assert!(!fired);
    }

    #[test]
    fn retries_do_not_count_as_gaps() {
        let mut b = BeaconTracker::default();
        // nine regular 30 s beacons, each preceded by 1 s/2 s SYN retransmissions
        let mut fired_at = None;
        for beacon in 0..12u64 {
            let base = 1000 + 30 * beacon;
            for retry in [0u64, 1, 3] {
                if b.observe(Ip::V4(1), Ip::V4(2), 443, base + retry) && fired_at.is_none() {
                    fired_at = Some(beacon);
                }
            }
        }
        assert_eq!(fired_at, Some(8), "fires on the ninth beacon (eighth full gap), retries ignored");
    }

    #[test]
    fn a_long_outage_resets_the_pattern() {
        let mut b = BeaconTracker::default();
        for i in 0..=MIN_INTERVALS {
            b.observe(Ip::V4(1), Ip::V4(2), 443, 1000 + 30 * i as u64);
        }
        // the outage itself must not be read as a verdict
        assert!(!b.observe(Ip::V4(1), Ip::V4(2), 443, 1000 + 30 * MIN_INTERVALS as u64 + MAX_INTERVAL_SECS + 1));
        let before = b.len();
        // after the reset the counter starts from scratch: no second alert from stale history
        let mut fired = false;
        for i in 0..MIN_INTERVALS {
            fired |= b.observe(Ip::V4(1), Ip::V4(2), 443, 20_000 + 30 * i as u64);
        }
        assert!(!fired, "history must have been wiped by the outage");
        assert_eq!(b.len(), before);
    }

    #[test]
    fn the_flow_table_is_bounded_and_pruned() {
        let mut b = BeaconTracker::default();
        for i in 0..super::super::HEURISTIC_MAX_KEYS + 100 {
            b.observe(Ip::V4(i as u32), Ip::V4(2), 443, 10);
        }
        assert_eq!(b.len(), super::super::HEURISTIC_MAX_KEYS);
        assert!(b.saturations() > 0);

        // an hourly tick drops everything silent for over STALE_AFTER_SECS
        b.maybe_prune(25 * 3600); // 24 h + a bit past the sec=10 seeds
        assert!(b.is_empty());
        b.observe(Ip::V4(7), Ip::V4(8), 443, 25 * 3600 + 1);
        b.maybe_prune(25 * 3600 + 5); // same hour: no-op
        assert_eq!(b.len(), 1);
    }

    #[test]
    fn distinct_destinations_are_independent() {
        let mut b = BeaconTracker::default();
        for i in 0..=MIN_INTERVALS {
            assert!(!b.observe(Ip::V4(1), Ip::V4(2), 443 + (i % 2) as u16, 1000 + 30 * i as u64));
        }
        // alternating ports split the history: neither side reaches MIN_INTERVALS
        assert!(!b.observe(Ip::V4(1), Ip::V4(2), 443, 1000 + 30 * (MIN_INTERVALS + 1) as u64));
    }

    #[test]
    fn hostile_clocks_stay_bounded() {
        let mut b = BeaconTracker::default();
        // u64 extremes: the seed itself alerts nothing...
        assert!(!b.observe(Ip::V4(1), Ip::V4(2), 443, u64::MAX));
        // ...a clock jumping backwards records no gap at all...
        assert!(!b.observe(Ip::V4(1), Ip::V4(2), 443, 0));
        // ...and an equal or overflowing second neither wraps nor fires
        assert!(!b.observe(Ip::V4(1), Ip::V4(2), 443, u64::MAX));

        // a gap of EXACTLY MAX_INTERVAL_SECS is still a plausible timer
        let mut exact = BeaconTracker::default();
        let fired =
            (0..=MIN_INTERVALS).any(|i| exact.observe(Ip::V4(3), Ip::V4(4), 443, 1000 + i as u64 * MAX_INTERVAL_SECS));
        assert!(fired);

        // a permanent sub-MIN_INTERVAL drumbeat manufactures no history to judge
        let mut drum = BeaconTracker::default();
        for i in 0..200u64 {
            assert!(!drum.observe(Ip::V4(5), Ip::V4(6), 443, 1000 + i * (MIN_INTERVAL_SECS - 1)));
        }
        assert_eq!(drum.len(), 1);
    }
}
```

**Onde é chamado (`process.rs`), com os filtros de falso positivo:**

```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/process.rs#L1047-L1078 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
    // Beacon heuristic: a timer-driven reconnect pattern to one
    // destination - the low-and-slow C2 shape every volume heuristic is built to miss. See
    // heuristics/beacon.rs for the statistic and its false-positive honesty.
    //
    // Both ends honour the whitelist. The DESTINATION is the side worth tuning here: the
    // source is the victim, so silencing an NTP pool or a monitoring endpoint by whitelisting
    // the local host would blind every other detection for that host.
    //
    // Only connections out of private address space count: a C2 server is not on the LAN. An
    // internet client connecting IN is a visitor to a server - on a live network with a web server
    // exposed, 51 of 54 beaconing events were monitors, crawlers and returning clients - and LAN to
    // LAN is a phone polling a Chromecast or the router's UPnP, 7 of the next 10.
    if st.cfg.use_heuristics
        && !ep.dst.is_localhost()
        && !ep.dst.is_local()
        && st.heuristic_enabled("beaconing")
        && st.beacon.observe(ep.src, ep.dst, ep.dst_port, sec)
        && !st.whitelist.check_whitelisted_ip(ep.src)
        && !st.whitelist.check_whitelisted_ip(ep.dst)
    {
        emit_ep(
            st,
            sec,
            usec,
            ep,
            PROTO::TCP,
            TRAIL::IPORT,
            Field::Text(ep.dst.addr_port(ep.dst_port).as_str().to_string()),
            "potential periodic beaconing (suspicious)",
            "(heuristic)",
        );
    }
```

**Como importar.** No agente PMon, com a tabela de conexões (seção "Onde isso entra"): cada conexão nova para IP público
chama `observe`. É a heurística **mais valiosa** para nós porque funciona sem lista nenhuma e pega malware "silencioso".
**Armadilhas (o próprio autor avisa):** tudo que é "sondador" é beacon de verdade — o **próprio agente PMon** (envia a cada
10 s!), RustDesk, antivírus, Windows Update, sincronizador do OneDrive, cliente de e-mail, licença de software, NTP.
Portanto: (1) lista branca obrigatória por **destino** (IP/ASN da Microsoft, do nosso servidor, do antivírus do cliente) e
por **processo** (o agente sabe o PID e o executável da conexão — vantagem que o Maltrail não tem: ignore
`pmon-agent.exe`, `rustdesk.exe`, `svchost` de serviços conhecidos); (2) classificar sempre como "suspeito", nunca
"vírus"; (3) mostrar no evento o executável e o caminho. **Testes:** os do arquivo + "agente PMon a cada 10 s não alerta
com a lista branca". **Esforço:** pequeno (lógica) + médio (lista branca).

### 3. Excesso de NXDOMAIN e nomes com cara de DGA (`nxdomain.rs`)

**O que faz / como faz.** Para cada resposta DNS **NXDOMAIN** (flags `0x83` no byte baixo = resposta, recursão
disponível, "nome não existe"), ignorando: domínios esgotados (outra heurística), domínios na lista branca, nomes que já
são trilha conhecida, nomes que terminam em número, consultas de DNSBL (4 primeiros rótulos numéricos) e consultas para
servidor DNS interno. Conta, **por hora**, a chave exata (`abc.exemplo.com`) e a curinga (`*.exemplo.com`); passou de **20**
na hora → evento "excessive no such domain" com a trilha `(nome1,nome2,...).exemplo.com`. Para nomes de 2 rótulos
(`xkqjzv.com`), calcula **entropia de Shannon** do rótulo (> 3,5 bits) ou **número de consoantes** (> 9) → "entropy/consonant
threshold no such domain" (com cache do veredito por rótulo).

**Código (MIT) — `nxdomain.rs` inteiro (com testes):**

```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/heuristics/nxdomain.rs#L1-L193 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
//! The NXDOMAIN ("excessive no such domain") counters, including the hourly prune that bounds
//! them.

use crate::fasthash::{StrMap, StrSet};

use crate::settings;

struct Counter {
    hour: u64,
    count: u32,
    names: StrSet<String>,
}

#[derive(Default)]
pub struct NxCounters {
    counters: StrMap<String, Counter>,
    /// New keys refused because `HEURISTIC_MAX_KEYS` was reached. Non-zero means this
    /// heuristic is running degraded and an operator should know.
    saturations: u64,
    /// `_no_such_name_hour` — the last hour bucket that was pruned.
    pruned_hour: Option<u64>,
}

/// What crossing the threshold produced.
pub enum NxAlert {
    /// A wildcard key (`*.example.com`) tripped: the trail is `(<labels>).example.com`.
    Wildcard { trail: String, names: Vec<String> },
    /// An exact name tripped: the trail is the name itself.
    Exact { trail: String },
}

impl NxCounters {
    /// Prune the previous hour's entries once per hour (bounded memory under DGA traffic).
    pub fn maybe_prune(&mut self, sec: u64) {
        let hour = sec / 3600;
        if self.pruned_hour == Some(hour) {
            return;
        }
        self.pruned_hour = Some(hour);
        self.counters.retain(|_, c| c.hour == hour);
    }

    /// Record one NXDOMAIN observation for `key` (either the full query or the `*.domain`
    /// wildcard) and report an alert when the hourly threshold is exceeded.
    ///
    /// A fresh key (or a key from an older hour) is reset
    /// to count 1 with an empty name set, so the very first observation never alerts.
    pub fn observe(&mut self, key: &str, query: &str, sec: u64) -> Option<NxAlert> {
        let hour = sec / 3600;
        match self.counters.get_mut(key) {
            Some(c) if c.hour == hour => {
                c.count += 1;
                c.names.insert(query.to_string());
                if c.count <= settings::NO_SUCH_NAME_PER_HOUR_THRESHOLD {
                    return None;
                }
                let alert = if let Some(suffix) = key.strip_prefix('*') {
                    // trail = "(<names with the suffix stripped>)" + suffix
                    let mut names: Vec<String> = c.names.iter().cloned().collect();
                    names.sort();
                    let joined = names.iter().map(|item| item.replace(suffix, "")).collect::<Vec<_>>().join(",");
                    NxAlert::Wildcard { trail: format!("({joined}){suffix}"), names }
                } else {
                    NxAlert::Exact { trail: key.to_string() }
                };
                // The tracked names and the key itself are deleted after alerting.
                if let NxAlert::Wildcard { names, .. } = &alert {
                    for name in names {
                        self.counters.remove(name);
                    }
                }
                self.counters.remove(key);
                Some(alert)
            }
            _ => {
                // Bounded: the hourly prune is a TIME bound, not a memory one, and every key
                // here is a domain the sender chose. Refuse new subjects at the cap rather than
                // evicting tracked ones — see `heuristics::HEURISTIC_MAX_KEYS`.
                if self.counters.len() >= super::HEURISTIC_MAX_KEYS {
                    self.saturations += 1;
                    return None;
                }
                self.counters.insert(key.to_string(), Counter { hour, count: 1, names: StrSet::default() });
                None
            }
        }
    }

    /// New keys refused at the cap since start.
    pub fn saturations(&self) -> u64 {
        self.saturations
    }

    pub fn len(&self) -> usize {
        self.counters.len()
    }

    pub fn is_empty(&self) -> bool {
        self.counters.is_empty()
    }

    #[cfg(test)]
    pub fn keys(&self) -> Vec<String> {
        let mut k: Vec<String> = self.counters.keys().cloned().collect();
        k.sort();
        k
    }
}

/// Shannon entropy of a label (base 2, over the distinct characters). Reference: https://github.com/exp0se/dga_detector
pub fn label_entropy(part: &str) -> f64 {
    if part.is_empty() {
        return 0.0;
    }
    let chars: Vec<char> = part.chars().collect();
    let len = chars.len() as f64;
    let distinct: std::collections::BTreeSet<char> = chars.iter().copied().collect();
    let mut entropy = 0.0;
    for c in distinct {
        let p = chars.iter().filter(|x| **x == c).count() as f64 / len;
        entropy -= p * p.log2();
    }
    entropy
}

/// `sum(_ in CONSONANTS for _ in part)`
pub fn consonant_count(part: &str) -> usize {
    part.chars().filter(|c| settings::CONSONANTS.contains(*c)).count()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stale_hour_entries_are_pruned() {
        let mut nx = NxCounters::default();
        const H1: u64 = 3600;
        for i in 0..5 {
            nx.maybe_prune(H1 + i);
            nx.observe(&format!("dga{i}.com"), &format!("dga{i}.com"), H1 + i);
        }
        assert_eq!(nx.len(), 5);
        nx.maybe_prune(7200);
        nx.observe("fresh.com", "fresh.com", 7200);
        assert_eq!(nx.keys(), vec!["fresh.com".to_string()]);
    }

    #[test]
    fn first_observation_never_alerts() {
        let mut nx = NxCounters::default();
        assert!(nx.observe("a.com", "a.com", 0).is_none());
    }

    #[test]
    fn exact_key_alerts_past_threshold() {
        let mut nx = NxCounters::default();
        let mut alerts = 0;
        for _ in 0..(settings::NO_SUCH_NAME_PER_HOUR_THRESHOLD + 5) {
            if let Some(NxAlert::Exact { trail }) = nx.observe("a.com", "a.com", 10) {
                assert_eq!(trail, "a.com");
                alerts += 1;
            }
        }
        assert_eq!(alerts, 1, "the key is dropped after alerting, so it fires once");
    }

    #[test]
    fn wildcard_key_builds_the_python_trail() {
        let mut nx = NxCounters::default();
        let key = "*.evil.com";
        let mut trail = None;
        for i in 0..(settings::NO_SUCH_NAME_PER_HOUR_THRESHOLD + 2) {
            if let Some(NxAlert::Wildcard { trail: t, .. }) = nx.observe(key, &format!("h{i}.evil.com"), 10) {
                trail = Some(t);
            }
        }
        let trail = trail.expect("wildcard alert");
        assert!(trail.starts_with('('), "{trail}");
        assert!(trail.ends_with(").evil.com"), "{trail}");
        assert!(trail.contains("h1,"), "{trail}");
    }

    #[test]
    fn entropy_and_consonants() {
        // sanity: a high-entropy DGA-looking label beats the 3.5 threshold
        assert!(label_entropy("xkqwzlvbnmfghjd") > settings::SUSPICIOUS_DOMAIN_ENTROPY_THRESHOLD);
        assert!(label_entropy("aaaa") < 0.001);
        assert_eq!(label_entropy(""), 0.0);
        assert_eq!(consonant_count("google"), 3);
        assert!(consonant_count("xkqwzlvbnmf") > settings::SUSPICIOUS_DOMAIN_CONSONANT_THRESHOLD);
    }
}
```

**Onde é chamado (`process.rs`, ramo NXDOMAIN):**

```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/process.rs#L2157-L2256 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
    if flags_low != 0x83 {
        return;
    }

    // --- recursion available, no such name (NXDOMAIN) ---
    let parts = parts();
    let parent = parts[parts.len().saturating_sub(2)..].join(".");
    if st.dns_exhaustion.is_exhausted(&parent)
        || st.check_domain_whitelisted(query)
        || st.trails.db().contains_domain_member(query)
    {
        return;
    }
    if parts[parts.len() - 1].bytes().all(|b| b.is_ascii_digit()) && !parts[parts.len() - 1].is_empty() {
        return;
    }
    // generic check for DNSBL IP lookups
    let dnsbl_lookup = parts.len() > 4
        && parts[..4].iter().all(|p| {
            !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit()) && p.parse::<u32>().map(|v| v < 256).unwrap_or(false)
        });

    if !dnsbl_lookup {
        if !ep.dst.is_local() {
            st.nxdomain.maybe_prune(sec);

            let wildcard = if query.matches('.').count() > 1 {
                Some(format!("*.{}", parts[parts.len() - 2..].join(".")))
            } else {
                None
            };
            let keys: Vec<String> = std::iter::once(query.to_string()).chain(wildcard).collect();

            for key in keys {
                match st.nxdomain.observe(&key, query, sec) {
                    None => {}
                    Some(NxAlert::Wildcard { trail, .. }) => {
                        if !st.statics.local_subdomain_lookups.is_match(&trail) {
                            emit_ep(
                                st,
                                sec,
                                usec,
                                ep,
                                proto,
                                TRAIL::DNS,
                                Field::Text(trail),
                                "excessive no such domain (suspicious)",
                                "(heuristic)",
                            );
                        }
                        break;
                    }
                    Some(NxAlert::Exact { trail }) => {
                        emit_ep(
                            st,
                            sec,
                            usec,
                            ep,
                            proto,
                            TRAIL::DNS,
                            Field::Text(trail),
                            "excessive no such domain (suspicious)",
                            "(heuristic)",
                        );
                        break;
                    }
                }
            }
        }

        if parts.len() == 2 && !parts[0].is_empty() && !parts[0].contains('-') {
            let part = parts[0].to_string();
            let trail = format!("({}).{}", parts[0], parts[1]);

            let result = match st.dga_findings.get(&part).cloned() {
                Some(v) => {
                    st.metrics.cache_hits += 1;
                    v
                }
                None => {
                    st.metrics.cache_misses += 1;
                    // Reference: https://github.com/exp0se/dga_detector
                    let mut verdict = None;
                    if label_entropy(&part) > settings::SUSPICIOUS_DOMAIN_ENTROPY_THRESHOLD {
                        verdict = Some("entropy threshold no such domain (suspicious)".to_string());
                    }
                    if verdict.is_none() && consonant_count(&part) > settings::SUSPICIOUS_DOMAIN_CONSONANT_THRESHOLD {
                        verdict = Some("consonant threshold no such domain (suspicious)".to_string());
                    }
                    st.dga_findings.insert(part.clone(), verdict.clone());
                    verdict
                }
            };

            if let Some(info) = result {
                emit_ep(st, sec, usec, ep, proto, TRAIL::DNS, Field::Text(trail), &info, "(heuristic)");
            }
        }
    }
}
```

**Como importar.** Fonte de dados: log de consultas do DNS que a mãe ou o servidor do cliente já usa (blocky/Pi-hole/
AdGuard/dnsmasq com `log-queries`; Windows DNS Server com log analítico). Um PC que gera dezenas de NXDOMAIN de nomes
aleatórios por hora está, com boa chance, infectado (DGA) ou com software quebrado — os dois merecem chamado. Em Go
(mãe) ou Node (se o log subir para o Patrimônio). **Armadilhas:** antivírus e navegadores (Chrome faz 3 consultas
aleatórias de 7–15 letras para detectar sequestro de DNS — o famoso "Chromium probe") — filtre nomes de 1 rótulo sem
ponto e o sufixo de busca do domínio (`*.cliente.local`); domínio do Active Directory gera NXDOMAIN legítimo em massa;
entropia de rótulo curto é instável (só aplique em rótulos ≥ 8 caracteres, por exemplo). **Esforço:** pequeno.

### 4. Homógrafo IDN (`homograph.rs`)

**O que faz / como faz.** Só olha nomes com `xn--`. Decodifica cada rótulo Punycode (RFC 3492, implementação própria no
arquivo), troca cada caractere não-ASCII pela "letra latina gêmea" de uma tabela pequena (cirílico `а е о р с у х і ј ѕ`…,
grego `ο ν α`…, armênio `օ ս`…); se o rótulo inteiro virou ASCII e o nome resultante é (subdomínio de) um domínio da
**lista branca de marcas** — enquanto o nome real não é — é homógrafo: "potential idn homograph" de `<marca>`. Acentos
latinos (`ü`, `é`) **não** são trocados (seriam falso positivo com IDN europeu legítimo); o disfarce precisa estar
**dentro** do nome imitado (um subdomínio IDN de site real não conta).

**Código (MIT) — `homograph.rs` inteiro (com testes):**

```rust
// Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/sensor/src/heuristics/homograph.rs#L1-L201 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
//! IDN homographs (`аpple.com` with a Cyrillic `а`).
//!
//! Every `xn--` label is Punycode-decoded (RFC 3492) and each character mapped through a small
//! table of glyphs that render IDENTICALLY to a Latin letter. If that turns the whole label into
//! ASCII, and the rewritten name is (a subdomain of) an entry in `data/whitelist.txt` — the
//! popular domains a lookalike is built to impersonate — while the real name is not, the name is
//! a homograph of that entry. A legitimate IDN never collapses onto `paypal.com` exactly.
//!
//! Deliberately narrow: accented Latin (`ü`, `é`) is NOT mapped. Those letters look different in
//! an address bar, and mapping them would flag ordinary European IDNs (`münchen`) that happen to
//! spell a listed ASCII name. Unicode's full confusables table is far larger; this subset covers
//! the Cyrillic, Greek and Armenian lookalikes that real homograph registrations use.

use crate::whitelist::Whitelist;

/// The Latin letter `c` renders identically to, or `None`.
fn latin_twin(c: char) -> Option<char> {
    Some(match c {
        // Cyrillic
        'а' => 'a',
        'с' => 'c',
        'ԁ' => 'd',
        'е' => 'e',
        'һ' => 'h',
        'і' => 'i',
        'ј' => 'j',
        'ӏ' => 'l',
        'о' => 'o',
        'р' => 'p',
        'ԛ' => 'q',
        'ѕ' => 's',
        'у' => 'y',
        'ԝ' => 'w',
        'х' => 'x',
        // Greek
        'α' => 'a',
        'ϲ' => 'c',
        'ι' => 'i',
        'ϳ' => 'j',
        'κ' => 'k',
        'ν' => 'v',
        'ο' => 'o',
        'ρ' => 'p',
        'υ' => 'u',
        'χ' => 'x',
        // Armenian
        'հ' => 'h',
        'ո' => 'n',
        'օ' => 'o',
        'ս' => 'u',
        // Latin lookalikes outside ASCII
        'ı' => 'i',
        'ɑ' => 'a',
        'ɡ' => 'g',
        'ɩ' => 'i',
        _ => return None,
    })
}

/// RFC 3492 decoding of one label's Punycode part (after `xn--`). `None` on malformed input.
pub fn punycode_decode(input: &str) -> Option<String> {
    const BASE: u32 = 36;
    const TMIN: u32 = 1;
    const TMAX: u32 = 26;
    fn adapt(delta: u32, points: u32, first: bool) -> u32 {
        let mut delta = if first { delta / 700 } else { delta / 2 };
        delta += delta / points;
        let mut k = 0;
        while delta > ((BASE - TMIN) * TMAX) / 2 {
            delta /= BASE - TMIN;
            k += BASE;
        }
        k + (BASE - TMIN + 1) * delta / (delta + 38)
    }
    if input.len() > 63 {
        return None;
    }
    let (basic, extended) = match input.rfind('-') {
        Some(i) => (&input[..i], &input[i + 1..]),
        None => ("", input),
    };
    if !basic.is_ascii() {
        return None;
    }
    let mut out: Vec<char> = basic.chars().collect();
    let (mut n, mut i, mut bias) = (128u32, 0u32, 72u32);
    let mut digits = extended.bytes();
    let mut pending = digits.len();
    while pending > 0 {
        let old_i = i;
        let mut w = 1u32;
        let mut k = BASE;
        loop {
            let c = digits.next()?;
            pending -= 1;
            let digit = match c {
                b'a'..=b'z' => c - b'a',
                b'A'..=b'Z' => c - b'A',
                b'0'..=b'9' => c - b'0' + 26,
                _ => return None,
            } as u32;
            i = i.checked_add(digit.checked_mul(w)?)?;
            let t = if k <= bias {
                TMIN
            } else if k >= bias + TMAX {
                TMAX
            } else {
                k - bias
            };
            if digit < t {
                break;
            }
            w = w.checked_mul(BASE - t)?;
            k += BASE;
        }
        let points = out.len() as u32 + 1;
        bias = adapt(i - old_i, points, old_i == 0);
        n = n.checked_add(i / points)?;
        i %= points;
        out.insert(i as usize, char::from_u32(n)?);
        i += 1;
    }
    Some(out.into_iter().collect())
}

/// The whitelisted domain `query` impersonates, if it is a homograph of one.
pub fn impersonated<'a>(query: &str, whitelist: &'a Whitelist) -> Option<&'a str> {
    if !crate::protocols::has(query, "xn--") {
        return None;
    }
    let labels: Vec<&str> = query.split('.').collect();
    let mut rewritten: Vec<bool> = Vec::with_capacity(labels.len());
    let mut skeleton: Vec<String> = Vec::with_capacity(labels.len());
    for label in &labels {
        let twin = label
            .get(..4)
            .filter(|p| p.eq_ignore_ascii_case("xn--"))
            .and_then(|_| punycode_decode(&label[4..]))
            .and_then(|decoded| decoded.chars().map(|c| if c.is_ascii() { Some(c) } else { latin_twin(c) }).collect());
        rewritten.push(twin.is_some());
        skeleton.push(twin.unwrap_or_else(|| label.to_string()));
    }
    let entry = whitelist.check_domain_member_entry(&skeleton.join("."))?;
    // The disguise must be INSIDE the impersonated name: `xn--...example.com` matching a listed
    // `example.com` is just an IDN subdomain of a real site.
    let covered = entry.split('.').count();
    if covered < 2 || covered > labels.len() || !rewritten[labels.len() - covered..].contains(&true) {
        return None;
    }
    Some(entry)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn whitelist(entries: &[&str]) -> Whitelist {
        let mut w = Whitelist::default();
        for e in entries {
            w.insert_for_test(e);
        }
        w
    }

    #[test]
    fn decodes_rfc3492_labels() {
        // reference values from CPython's `str.encode("punycode")`
        assert_eq!(punycode_decode("pple-43d").as_deref(), Some("\u{430}pple"));
        assert_eq!(punycode_decode("80ak6aa92e").as_deref(), Some("\u{430}\u{440}\u{440}\u{4cf}\u{435}"));
        assert_eq!(punycode_decode("mnchen-3ya").as_deref(), Some("m\u{fc}nchen"));
        assert_eq!(punycode_decode("p1ai").as_deref(), Some("\u{440}\u{444}"));
        assert_eq!(punycode_decode("bcher-kva").as_deref(), Some("b\u{fc}cher"));
        assert_eq!(punycode_decode("!!"), None);
        assert_eq!(punycode_decode("zzzzzzzzzzzz"), None, "overflow must fail, not wrap");
    }

    #[test]
    fn a_lookalike_of_a_listed_domain_is_caught() {
        let w = whitelist(&["apple.com", "paypal.com", "example.com", "co.uk"]);
        // Cyrillic а + pple
        assert_eq!(impersonated("xn--pple-43d.com", &w), Some("apple.com"));
        // all-Cyrillic аррӏе
        assert_eq!(impersonated("xn--80ak6aa92e.com", &w), Some("apple.com"));
        // a subdomain of the lookalike still names what it impersonates
        assert_eq!(impersonated("login.xn--pple-43d.com", &w), Some("apple.com"));
    }

    #[test]
    fn ordinary_idns_are_left_alone() {
        let w = whitelist(&["apple.com", "munchen.de", "bucher.de", "example.com", "co.uk"]);
        // accented letters are not mapped: münchen.de is not a homograph of munchen.de
        assert_eq!(impersonated("xn--mnchen-3ya.de", &w), None);
        assert_eq!(impersonated("xn--bcher-kva.de", &w), None);
        // an IDN subdomain of a real site is not a disguise of that site
        assert_eq!(impersonated("xn--pple-43d.example.com", &w), None);
        // a Cyrillic word that is no listed name
        assert_eq!(impersonated("xn--80ak6aa92e.xn--p1ai", &w), None);
        // the plain ASCII names themselves
        assert_eq!(impersonated("apple.com", &w), None);
    }
}
```

**Como importar.** (a) No log de DNS (como a seção 3); (b) **no próprio Patrimônio**, ao receber links em chamado/
WhatsApp/e-mail do cliente ("este link é seguro?"): função Node `ehHomografo(host)` usando `url.domainToUnicode()` do Node
(dispensa o Punycode próprio) + a tabela de gêmeas + **a nossa lista de marcas** (bancos e serviços brasileiros: `itau.com.br`,
`bb.com.br`, `caixa.gov.br`, `nubank.com.br`, `mercadolivre.com.br`, `gov.br`, Microsoft/Google…). A lista branca do
Maltrail (`data/whitelist.txt`, MIT, https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/data/whitelist.txt) tem outro propósito (não alertar); monte a nossa.
**Armadilhas:** a tabela cobre só os casos reais mais comuns; a tabela completa de "confusables" do Unicode (UTS #39) é
muito maior e tem licença própria (Unicode License, permissiva) — se usar, cite. **Esforço:** pequeno.

### 5. Arquivos `data/*.txt` do repositório maltrail

| Arquivo | Cabeçalho | Origem dos dados | Pode copiar? |
|---|---|---|---|
| `bogon_ranges.txt` (23 linhas) | MIT (Maltrail developers) | faixas reservadas/privadas da IANA (RFC 1918, 6598, 5737, 3927, 6890…) — fatos públicos | **sim** (copiado abaixo) |
| `cdn_ranges.txt` (911 linhas) | MIT | listas publicadas por Cloudflare, AWS CloudFront, Fastly, Akamai, Imperva, Azure… (referências no próprio arquivo) | sim, mas **melhor baixar direto** de cada CDN (listas mudam) — https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/data/cdn_ranges.txt |
| `mass_scanner.txt` (19 mil linhas, 650 KB) e `mass_scanner_cidr.txt` | MIT | IPs de varredores em massa conhecidos (Shodan, Censys, BinaryEdge, Stretchoid…), referências a tweets/VirusTotal/listas no GitHub | sim (MIT), avisando a origem; útil para **rebaixar** a gravidade de "varredura vinda da internet" — https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/data/mass_scanner.txt (grande demais para este arquivo) |
| `whitelist.txt` (4,5 mil linhas) | MIT | domínios/IPs que não devem alertar, montado pelos mantenedores | sim (MIT) — https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/data/whitelist.txt |
| `ua.txt` (3 mil linhas) | MIT | expressões de User-Agent suspeito | sim (MIT), pouco útil para nós — https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/data/ua.txt |
| `worst_asns.txt` (8 mil linhas) | MIT | faixas de ASNs de hospedagem muito usados por atacantes (Linode, etc.) | sim (MIT); **não** use para bloquear (hospedagens legítimas) — https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/data/worst_asns.txt |
| `ignore_events.txt` | **sem cabeçalho** (só exemplo de sintaxe) | — | não precisa: o formato `src_ip;src_port;dst_ip;dst_port` com `*` está descrito acima |
| `drop.txt` | MIT no topo, **mas** conteúdo é **Spamhaus DROP** "(c) The Spamhaus Project SLU", termos em https://www.spamhaus.org/drop/ | Spamhaus | **não copiar**; se usar, baixar direto da Spamhaus seguindo os termos dela |
| `public_suffix_icann.txt`, `public_suffix_private.txt` | **sem MIT** — derivados da Public Suffix List (Mozilla, **MPL-2.0**) | publicsuffix.org | **não copiar daqui**; baixar `public_suffix_list.dat` de https://publicsuffix.org (MPL-2.0) |
| `ip2cc.csv.gz`, `ip2cc6.csv.gz` | binário, sem cabeçalho legível | base de país por IP (origem não indicada no arquivo) | **não copiar** (origem/licença incerta) |

**`bogon_ranges.txt` (MIT) — copiado na íntegra:**

```text
# Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/data/bogon_ranges.txt#L1-L23 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
# Copyright (c) 2014-present Maltrail developers (https://github.com/stamparm/maltrail/)
# See the file 'LICENSE' for copying permission

0.0.0.0/8
10.0.0.0/8
100.64.0.0/10
127.0.0.0/8
169.254.0.0/16
172.16.0.0/12
192.0.0.0/24
192.0.2.0/24
192.168.0.0/16
198.18.0.0/15
198.51.100.0/24
203.0.113.0/24
224.0.0.0/3

# Reference: https://twitter.com/bad_packets/status/1036706786009481216

# 223.130.8.0/24
# 223.130.9.0/24
# 223.130.10.0/24
# 223.130.11.0/24
```

Uso: descartar/rebaixar eventos cuja origem ou destino é bogon (ex.: "varredura vinda de 10.x" num log de WAN = falsificação).
Note que faltam `100.64.0.0/10` (está), `::/128`, `fc00::/7`, `fe80::/10` (IPv6) — complete com o registro IANA de IPv6.

### 6. Padrão de atualização de feeds (`core/update.py`, `core/common.py`, `feeds/*.py`)

**O que faz / como faz.**
1. **Um módulo por fonte** em `feeds/`: define `__url__`, `__check__` (texto que **precisa** aparecer no conteúdo baixado,
   senão é página de erro/bloqueio), `__reference__` (nome da fonte) e opcional `__requires__` (nome da variável com a
   chave de API — sem ela a fonte é **pulada com aviso**, não tratada como "morta"), e uma função `fetch()` que devolve
   `{indicador: (descrição, referência)}`.
2. **Baixar** com `retrieve_content`: User-Agent próprio, `gzip/deflate`, cookies só durante a chamada (algumas fontes
   respondem 307 + cookie), timeout de 30 s, **nunca recua para HTTP sem TLS** (isso já vazou segredo antes), e **em
   erro devolve vazio — nunca o corpo do erro** (página de erro/WAF interpretada como lista = "envenenamento" do feed).
3. **Tentar de novo no lugar** (0, 10 e 30 s) se veio vazio ou deu exceção — no lugar e não no fim, porque a ordem de
   mesclagem importa.
4. **Avisar feed vazio** pelo nome, sempre, e listar todos no fim ("feed vazio toda vez = feed morto: remova").
5. **Mesclar** na ordem: feeds → próprias → estáticas → listas do motor → remotas (não sobrescrevem próprias/estáticas).
   Cada indicador recebe **nota de confiança** = 40 + 15 × (nº de outras fontes que concordam, até 4), 100 para as
   próprias.
6. **Só publicar se o resultado é bom** (ex.: não troca uma lista que funciona por uma montada sem a parte principal) e
   **trocar o arquivo de forma atômica** (`grava .new` → `os.replace`), para quem lê ver sempre o arquivo velho inteiro
   ou o novo inteiro.
7. **ETag / If-None-Match** ao baixar o conjunto de um servidor central: `304` = nada a fazer; o ETag só é guardado
   **depois** do arquivo, e só é oferecido se o arquivo ainda existe e não está vazio.

**Código (MIT):**

```python
# Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/core/update.py#L101-L125 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
# seconds to wait before each attempt at a feed that came back empty or raised
FEED_RETRY_DELAYS = (0, 10, 30)


def _fetch_feed(function, filename):
    """
    A feed's results, or None if every attempt raised.

    Retried in place, not at the end of the run: the merge rule depends on order, so a late retry
    would build a different set than a clean run. The first live run lost sslbl (cert + JA3) and
    Tor exits for a whole day to one network blip - all three fetched fine moments later.
    """

    results = None
    for delay in FEED_RETRY_DELAYS:
        if delay:
            time.sleep(delay)
        try:
            results = function()
        except Exception as ex:
            print("[x] something went wrong during processing of feed file '%s' ('%s')" % (filename, ex))
            continue
        if results:
            break
    return results
```
```python
# Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/core/update.py#L147-L202 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
NOT_MODIFIED = 304   # the only status this module reasons about beyond "did the body arrive"

def _stored_etag(path):
    """The validator for the trail set we are holding, or None.

    Deliberately conditional on the trail set still being there and non-empty: an `If-None-Match`
    we cannot back with content would earn a 304 and leave the deployment with no trails at all.
    A validator without its bytes is worse than no validator.
    """

    try:
        if not os.path.isfile(config.TRAILS_FILE) or os.path.getsize(config.TRAILS_FILE) == 0:
            return None
        with open(path, "r") as f:
            return f.read().strip() or None
    except (IOError, OSError):
        return None

def _store_etag(path, etag):
    """Record `etag` for the set just written, or clear a stale one when the server sent none.

    Leaving the previous file in place when the server stops sending validators would offer a tag
    describing a trail set we no longer hold.
    """

    try:
        if etag:
            with open(path, "w") as f:
                f.write(etag.strip())
            _chown(path)
        elif os.path.exists(path):
            os.remove(path)
    except (IOError, OSError):
        pass

def _atomic_replace(src, dst):
    # NOTE: rename within the same directory is atomic on POSIX, so concurrent readers (sensor worker reloads,
    # the httpd '/trails' endpoint, downstream UPDATE_SERVER sensors) always see either the old or the new
    # complete file - never a half-written truncation.
    os.replace(src, dst)  # atomic, and overwrites an existing destination on both POSIX and Windows

def confidence_score(reference, agreeing_sources):
    """
    0-100 confidence for one trail, from how many distinct feeds listed it.

    `duplicates` in update_trails() collects the references of every feed that re-listed an
    already-known trail, so its length is the agreement count (0 = single source). One feed
    saying "malware" is exactly how a park page or a vendored blocklist mistake gets into
    trails.csv; four feeds independently agreeing is not. The floor of 40 keeps every published
    trail actionable - this is a prioritization signal, not a second verdict - and the operator's
    own custom/static entries score full marks by definition.
    """

    if any(_ in (reference or "") for _ in ("custom", "static")):
        return 100
    return min(100, 40 + 15 * max(0, min(agreeing_sources, 4)))
```
```python
# Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/core/common.py#L72-L142 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
def retrieve_content(url, data=None, headers=None, binary=False, response=None):
    """
    Retrieves page content from given URL

    `binary=True` returns the raw bytes instead of decoded text, for a payload that is not text -
    the gzipped trail aggregate. Decoding that with errors="replace" would corrupt it silently.

    `response`, when a dict is passed, is filled with the status code and the reply headers (keys
    lower-cased). The body alone cannot express a conditional fetch: a 304 raises out of urlopen()
    and its body is empty, which is indistinguishable from the failure this function deliberately
    reports as empty content. Callers that do not pass it are unaffected, which is what keeps the
    43 feed modules out of this.
    """

    def _record(code, hdrs):
        if response is None:
            return
        response["code"] = code
        response["headers"] = dict((k.lower(), v) for k, v in dict(hdrs or {}).items())

    # Cookies, kept for the duration of this one call. urlopen() has no cookie support, so a site
    # that answers the first request with "307 + Set-Cookie -> same URL with a token" is
    # unreachable: the redirect is followed WITHOUT the cookie, the challenge is re-issued, and
    # urllib gives up with HTTPError 307. That is not a dead feed and not user-agent blocking -
    # cybercrime-tracker.net does exactly this, which is why its three feeds returned nothing
    # while the same links opened fine in a browser (issue #19545). A fresh jar per call keeps
    # this a transport detail: nothing is carried between feeds or between updates.
    try:
        # NOTE: percent-encode spaces only in the query string (chars after the first '?'); if there's no '?', encode them all.
        # (Was an O(n^2) char-by-char comprehension that recomputed url.find('?') for every character.)
        _ = url.find('?')
        url = url.replace(' ', "%20") if _ == -1 else url[:_ + 1] + url[_ + 1:].replace(' ', "%20")
        req = _urllib.request.Request(url, data, headers or {"User-agent": USER_AGENT, "Accept-encoding": "gzip, deflate"})
        opener = _urllib.request.build_opener(_urllib.request.HTTPCookieProcessor(_cookiejar.CookieJar()))
        resp = opener.open(req, timeout=TIMEOUT)
        retval = resp.read()
        encoding = resp.headers.get("Content-Encoding")
        _record(resp.getcode(), resp.headers)
        resp.close()

        if encoding:
            if encoding.lower() == "deflate":
                data = io.BytesIO(zlib.decompress(retval, -15))
                retval = data.read()
            elif encoding.lower() == "gzip":
                data = gzip.GzipFile("", "rb", 9, io.BytesIO(retval))
                retval = data.read()
            # NOTE: any other Content-Encoding (e.g. "identity") leaves retval as the raw response body
    except Exception as ex:
        _record(getattr(ex, "code", None), getattr(ex, "headers", None))

        # There used to be a retry over plain HTTP here on a TLS "handshake failure", for every
        # caller - which re-sent the alert webhook's secret-bearing URL and payload in cleartext,
        # and fetched the static trails AND their sha256 over a channel anyone in the path could
        # rewrite, so the checksum vouched for nothing. A feed whose TLS is broken fails, and the
        # update reports it as a feed that produced nothing.

        # NOTE: on failure return EMPTY, never the error body/message. Feeds gate parsing on a `__check__` substring and a
        # few have no guard at all - returning an HTTP error page / WAF block / timeout string here let that text get parsed
        # into bogus "trails" (feed poisoning). Empty content makes feeds yield nothing and update_trails report the failure.
        retval = b""

    retval = retval or b""

    if binary:
        return retval if isinstance(retval, bytes) else retval.encode(UNICODE_ENCODING)

    if isinstance(retval, bytes):
        retval = retval.decode(UNICODE_ENCODING, errors="replace")

    return retval
```

**Exemplo de módulo de fonte (`feeds/feodotrackerip.py`, MIT):**

```python
# Origem: https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/feeds/feodotrackerip.py#L1-L39 — Copyright (c) 2014-present Maltrail developers — Licença MIT (ver licencas/10-maltrail-LICENSE.txt)
#!/usr/bin/env python

"""
Copyright (c) 2014-present Maltrail developers (https://github.com/stamparm/maltrail/)
See the file 'LICENSE' for copying permission
"""

from core.common import retrieve_content

# The 'ipblocklist_recommended.txt' this used to read now returns a header and nothing else, so
# the feed had been contributing zero indicators. The CSV is the one Feodo Tracker still fills.
__url__ = "https://feodotracker.abuse.ch/downloads/ipblocklist.csv"
__check__ = "dst_ip"
__reference__ = "abuse.ch"

# Only currently-online C2s. The CSV also carries offline history, and an address that stopped
# serving a botnet years ago has usually been reassigned to something innocent since - listing
# those trades a dead detection for a live false positive.
def fetch():
    retval = {}
    content = retrieve_content(__url__)

    if __check__ in content:
        for line in content.split('\n'):
            line = line.strip()
            if not line or line.startswith('#'):
                continue

            parts = [_.strip().strip('"') for _ in line.split(',')]
            if len(parts) < 6 or parts[1] == "dst_ip":
                continue

            ip, status, malware = parts[1], parts[3].lower(), parts[5].lower()
            if status != "online" or not ip:
                continue

            retval[ip] = ("%s (malware)" % (malware or "feodo"), __reference__)

    return retval
```

O laço que importa cada módulo, pula os sem chave, tenta de novo, mescla e avisa os vazios está em
https://github.com/stamparm/maltrail/blob/858f7fb43bdaa607eb6a487dc00d6444f94f4e73/core/update.py#L1084-L1389 (300 linhas, muito
amarrado ao resto do Maltrail; a descrição acima basta para reescrever).

**Como importar (Node, no Patrimônio).** Módulo `ameacas.js` (novo; lembrar do `COPY` no Dockerfile) com uma pasta
`ameacas-fontes/` onde cada fonte é um objeto `{ nome, url, confere, requer, analisa(texto) }`. Rodar 1×/dia (ou 4×),
grava em tabela `indicadores (valor, tipo 'ip'|'dominio'|'url', descricao, fontes, confianca, atualizado_em)` dentro de
uma transação "apaga tudo + insere" (equivalente à troca atômica). O agente/mãe baixa a lista compacta (só IP/domínio +
confiança) com ETag. **Fontes candidatas** (conferir os termos de **cada uma** no dia, guardar o texto no diário): abuse.ch
Feodo Tracker (IP de C2 ativos), abuse.ch URLhaus (exige chave grátis `ABUSE_CH_AUTH_KEY` desde 2025), abuse.ch SSLBL,
Tor exit list (torproject.org), lista do CINS Army, blocklist.de, Spamhaus DROP (termos próprios: uso gratuito limitado).
**Nunca** a `trails.csv.gz` nem o repositório `stamparm/trails`. **Armadilhas:** feed que muda de formato silenciosamente
(o `__check__` resolve); IP de CDN/hospedagem compartilhada em lista = falso positivo enorme (exija ≥ 2 fontes para IP,
como o `IP_MINIMUM_FEEDS 3` do Maltrail); não mande a lista inteira a cada agente (use diferença/ETag). **Esforço:** médio.

## Avisos

- **Trails (`stamparm/trails`, `trails.csv.gz`, `maltrail-malware-domains.txt` e derivados): proibido para nós** sem
  permissão escrita dos licenciantes — uso por MSP para monitorar clientes é "Service Provider Use" (seção 1.11 da
  "Maltrail Trails Community Data License 1.0"), mesmo como entrada escondida e mesmo sem cobrar à parte. Não copiar,
  não baixar no agente, não "converter" para outro formato (também é material licenciado, seção 1.2).
- **Código MIT**: manter `Copyright (c) 2014-present Maltrail developers` e a licença em cada arquivo que receber código.
- **Feeds de terceiros** (`feeds/*.py` só contém o *código* que baixa): cada fonte tem termos próprios (abuse.ch, Spamhaus,
  Emerging Threats/Proofpoint, AlienVault, blocklist.de, Tor…). O Maltrail não concede direito nenhum sobre elas (a própria
  licença das Trails diz isso, seção 1.2(d)). Ler e registrar os termos antes de usar comercialmente.
- `data/drop.txt` é Spamhaus; `data/public_suffix_*` é derivado da PSL (MPL-2.0); `data/ip2cc*.csv.gz` sem origem clara —
  não copiar.
- Heurísticas são "suspeito", nunca "vírus confirmado": a tela e o relatório ao cliente devem dizer isso.
