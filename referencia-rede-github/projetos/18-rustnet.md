# 18 — RustNet (domcyrus/rustnet)

| Campo | Valor |
|---|---|
| Link | https://github.com/domcyrus/rustnet |
| Estrelas | 5.274 (consulta à API do GitHub em 28/11/2026) |
| Commit analisado | `695a517db47d` (27/11/2026) |
| Linguagem | Rust (workspace: `rustnet-core`, `rustnet-host`, `rustnet-capture`, `rustnet-sandbox`; interface de terminal com ratatui) |
| Licença | **Apache-2.0** — permite copiar, modificar e usar comercialmente (inclusive em código fechado), desde que se mantenha o aviso de licença/direitos autorais e se marque o que foi modificado. |
| Titular | Marco Cadetg (domcyrus) e contribuidores (`authors = ["domcyrus"]` no Cargo.toml) |
| Maturidade | Ativo, versão 1.7.0, lançamentos frequentes, pacotes em Homebrew/Arch/Alpine/WinGet/Chocolatey/Fedora/Ubuntu PPA; testes automatizados extensos. Projeto de ~1 ano e meio (criado em 04/2025). |

> **Aviso Apache-2.0 (obrigatório ao usar):** ao copiar ou portar qualquer trecho abaixo, mantenha o texto da licença
> (`licencas/18-rustnet-LICENSE.txt`) junto com o código distribuído, mantenha o cabeçalho de origem de cada bloco e
> **marque claramente o que foi modificado** (ex.: "MODIFICADO: reescrito em Go"). O repositório **não tem arquivo
> NOTICE** no commit analisado (conferido), então não há NOTICE adicional a carregar; se uma versão futura incluir um,
> ele passa a ser obrigatório.

## O que o projeto faz

O RustNet é um monitor de rede de terminal (roda até por SSH) que mostra, ao vivo, cada conexão TCP/UDP/QUIC da
máquina com o **processo dono** (PID, nome, caminho do executável, pai), o tráfego de cada uma, o protocolo de
aplicação (HTTP, TLS com SNI, DNS, SSH, QUIC e outros, por inspeção de pacote) e diagnósticos passivos
("achados": falhas de handshake TCP, retransmissões, DNS lento/NXDOMAIN, alertas TLS, troca de MAC de um IP na LAN,
protocolos em texto puro). Captura pacotes com libpcap/Npcap e cruza com a tabela de sockets do sistema
operacional (no Windows: IP Helper + ETW; no Linux: eBPF/procfs; no macOS: PKTAP/lsof). Tem modo "headless" que
solta JSON versionado para scripts, exporta PCAP/PCAPNG anotado com o processo, e reduz privilégios depois de
iniciar (Landlock/seccomp no Linux, Seatbelt no macOS).

**Para o Patrimônio**, o interesse é o agente PMon no Windows: saber **qual programa** está falando com qual
endereço (sem instalar Npcap), listar portas abertas por processo, e reaproveitar a lógica de "achados" e de
"IP mudou de MAC" (detecção de ARP spoofing / IP duplicado), que o sistema hoje não tem.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Tabela de conexões ao vivo | Lista TCP/UDP/QUIC com estado, bytes, taxa, idade | `src/ui/connection_table.rs`, `crates/rustnet-core/src/network/tracker.rs` | sim (como dado do agente, não a interface) |
| Processo dono no Windows (IP Helper) | `GetExtendedTcpTable`/`GetExtendedUdpTable` com PID, nome via `QueryFullProcessImageNameW` | `crates/rustnet-host/src/windows/process.rs` | **sim** (copiado abaixo) |
| Processo dono no Windows (ETW) | Sessão ETW do provedor Microsoft-Windows-Kernel-Network: pega PID+tupla no momento do envio, cobre processos que já fecharam | `crates/rustnet-host/src/windows/etw.rs` | **sim** (copiado abaixo; porta opcional) |
| Busca "relaxada" do dono | Casa a tupla vista na rede com socket ligado em 0.0.0.0 / ouvindo; recusa quando é ambíguo | `crates/rustnet-host/src/lib.rs` (`relaxed_lookup`) | **sim** (copiado) |
| Linhagem de processos | Sobe a árvore de pais, parando quando um "pai" é mais novo que o filho (PID reaproveitado) | `crates/rustnet-host/src/lib.rs` (`collect_process_lineage`), `windows/process.rs` | sim (descrito) |
| Processo dono no Linux | eBPF (fentry/kprobe), procfs `/proc/net/tcp` + inodes | `crates/rustnet-host/src/linux/*` | não (agente Linux do PMon é secundário) |
| Processo dono no macOS/FreeBSD | PKTAP, `lsof`, `sockstat` | `crates/rustnet-host/src/macos/*`, `freebsd/*`, `lsof.rs`, `sockstat.rs` | não |
| Inventário de sockets do host | Portas em escuta/ligadas com dono, independente da captura | aba Host: `src/ui/tabs/host.rs`; `SocketSnapshot` em `rustnet-host/src/lib.rs` | **sim** (sai de graça do código Windows) |
| Captura de pacotes | libpcap/Npcap, filtro BPF, várias interfaces, TUN/TAP | `crates/rustnet-capture/src/lib.rs`, `src/app/capture.rs` | não (Npcap tem licença própria restritiva para redistribuir) |
| DPI (inspeção de protocolo) | HTTP, HTTPS/TLS (SNI, versão, ALPN, alertas), DNS, SSH, QUIC, DHCP, NTP, mDNS, LLMNR, NetBIOS, SSDP, SNMP, STUN, MQTT, BitTorrent, MySQL, PostgreSQL, Redis, FTP, WireGuard, OpenVPN | `crates/rustnet-core/src/network/dpi/*.rs` | talvez (precisa captura; ver Avisos) |
| Achados passivos (findings) | 12 detectores com gravidade erro/aviso/saudável | `crates/rustnet-core/src/network/findings.rs` | **sim** (copiado) |
| Cache de vizinhos ARP/NDP | IP→MAC+fabricante aprendido de ARP/NDP; registra troca de MAC de um IP | `crates/rustnet-core/src/network/neighbors.rs` | **sim** (copiado) |
| Fabricante pelo MAC (OUI) | Tabela IEEE embutida (`assets/oui.gz`) | `crates/rustnet-core/src/network/oui.rs` | não (já temos) |
| GeoIP país/ASN | MaxMind GeoLite2 com cache LRU | `crates/rustnet-core/src/network/geoip.rs` | não (dados com licença à parte) |
| Classificação de IP (bogon/privado) | Marca endereço privado, reservado, documentação etc. | `crates/rustnet-core/src/network/bogon.rs` | sim (trivial, reescrever) |
| Gateway padrão | Descobre o gateway e marca conexões com ele | `crates/rustnet-core/src/network/gateway.rs` | já temos |
| DNS reverso e atribuição de DNS | PTR assíncrono; liga a pergunta DNS ao fluxo seguinte | `network/dns.rs`, `network/dns_attribution.rs` | talvez |
| Análise passiva de DNS | Latência por resolvedor, timeouts, SERVFAIL, NXDOMAIN | `network/dns_analytics.rs` + `dns_analytics/` | talvez (precisa captura) |
| Tentativas TCP | SYN sem resposta, RST, retransmissão de SYN por destino | `network/tcp_attempts.rs` | talvez |
| RTT e análise TCP | RTT pelo handshake, janela zero, retransmissões, MSS | `network/types/rtt.rs`, `types/rates.rs` | talvez |
| Estatísticas de interface | Drops/erros RX/TX por placa | `network/interface_stats/` | sim (o agente pode ler `GetIfTable2`) |
| Atividade por processo | Tráfego agregado por programa, ao longo do tempo | `network/process_activity.rs`, `src/ui/tabs/activity.rs` | **sim** (relatório "quem gasta a banda") |
| Gráficos | Taxa e aplicações em braille no terminal | `src/ui/tabs/graph.rs`, `widgets/braille_graph.rs` | não |
| Filtros | `/` com palavras-chave (`port:`, `process:`, `state:`), regex | `network/filter.rs` | não |
| Modo headless / JSON | Snapshots versionados, JSONL incremental, esquema estável | `src/headless/*` | ideia útil (formato de lote) |
| Exportar PCAP/PCAPNG anotado | Comentário por pacote com PID/processo | `src/app/pcapng_export.rs` | não |
| Kubernetes | Atribui conexões a pods | `src/network/kubernetes.rs` | não |
| Sandbox / redução de privilégio | Landlock, seccomp, Seatbelt; diretórios confiáveis para saída | `crates/rustnet-sandbox/*`, `SECURITY.md` | ideia (o agente já roda como serviço) |
| Temas, teclado, mouse | Interface de terminal | `src/ui/*` | não |
| Registro (log) | Níveis, JSON, retenção | `src/app/logging.rs` | não |

## Funções úteis em detalhe

### 1. Processo dono de cada conexão no Windows (IP Helper)

**O que faz e como faz.** Chama `GetExtendedTcpTable` (IPv4 e IPv6, classe `TCP_TABLE_OWNER_PID_ALL` = 5) e
`GetExtendedUdpTable` (IPv4 e IPv6, classe `UDP_TABLE_OWNER_PID` = 1) da `iphlpapi.dll`. Cada tabela é um
`DWORD dwNumEntries` seguido de N linhas; cada linha traz endereço/porta local e remota, estado TCP e
`dwOwningPid`. O padrão é a "dança das duas chamadas": primeira chamada com buffer nulo devolve
`ERROR_INSUFFICIENT_BUFFER` (122) e o tamanho; aloca (alinhado a 4 bytes) e chama de novo. Para cada PID:

- PID 0 → linha sem dono (TIME_WAIT etc.): **não atribui** (senão vira atribuição falsa).
- PID 4 → "System" (dono de SMB/NetBIOS; não tem executável para consultar).
- `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` + `QueryFullProcessImageNameW` (buffer de 32.768 caracteres,
  para caminhos longos) → nome do executável. Acesso negado = processo vivo e protegido: mantém o PID com nome
  "Unknown". Qualquer outro erro = processo já morreu e o PID pode ter sido reaproveitado: **descarta** o dono.
- `CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS)` dá, de uma vez, nome e PID do pai de todos os processos.
- `GetProcessTimes` dá a hora de início; é usada para cortar a linhagem quando o "pai" é mais novo que o filho
  (o Windows nunca reescreve o PPID quando o pai morre, e PIDs são reciclados).
- Porta: os 16 bits de baixo do DWORD, em ordem de rede (`u16::from_be`). IPv4: o DWORD em ordem de rede; os
  bytes na memória já são a.b.c.d (`to_ne_bytes`).
- A tabela fica em cache por 2 s; uma busca que falha com tabela "fresca" vai para o cache ETW (processo que já
  saiu); com tabela velha, recarrega uma vez.
- Se alguma das 4 famílias falhar, o inventário fica marcado como **incompleto** e não serve como prova de que um
  socket fechou.

**Entradas:** nenhuma (lê o estado do sistema). **Saídas:** lista de `{protocolo, local, remoto, estado, PID, nome}`
e um mapa tupla→(PID, nome); por PID, caminho do executável, PPID e início.

**Permissões:** nenhum privilégio especial para listar; como serviço SYSTEM (caso do pmon-agent) o
`OpenProcess` consegue nome de quase tudo (só processos protegidos/PPL negam).

**Dependências:** crate `windows` 0.62 (MIT OR Apache-2.0, Microsoft), `anyhow` (MIT OR Apache-2.0), `log`
(MIT OR Apache-2.0). Em Go: só `golang.org/x/sys/windows` (BSD-3-Clause), que o `monitor-agent` já usa (v0.48.0).

**Código original (literal):**

```rust
// Origem: https://github.com/domcyrus/rustnet/blob/695a517db47db23c260f76883e63f88ba54c6f56/crates/rustnet-host/src/windows/mod.rs#L1-L37 — Copyright Marco Cadetg (domcyrus) e contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt)
// Windows process attribution via ETW with an IP Helper API fallback.

mod etw;
mod process;

use process::WindowsProcessLookup;

use crate::ProcessLookup;
use anyhow::Result;
use std::sync::{RwLock, RwLockReadGuard, RwLockWriteGuard};

/// Take the read lock, recovering the data behind a poisoned lock with a
/// warning that names `what`.
fn read_recovering<'a, T>(lock: &'a RwLock<T>, what: &str) -> RwLockReadGuard<'a, T> {
    lock.read().unwrap_or_else(|poisoned| {
        log::warn!("{what} lock was poisoned, recovering data");
        poisoned.into_inner()
    })
}

/// Take the write lock, recovering the data behind a poisoned lock with a
/// warning that names `what`.
fn write_recovering<'a, T>(lock: &'a RwLock<T>, what: &str) -> RwLockWriteGuard<'a, T> {
    lock.write().unwrap_or_else(|poisoned| {
        log::warn!("{what} lock was poisoned, recovering data");
        poisoned.into_inner()
    })
}

/// Create a Windows process lookup implementation and its initial IP Helper
/// snapshot. ETW collection remains deferred until
/// [`ProcessLookup::start_runtime`] is called.
/// The `_use_pktap` parameter is ignored on Windows (macOS only).
pub fn create_process_lookup(_use_pktap: bool) -> Result<Box<dyn ProcessLookup>> {
    log::info!("Preparing Windows process lookup (ETW + IP Helper API)");
    Ok(Box::new(WindowsProcessLookup::new()?))
}
```

```rust
// Origem: https://github.com/domcyrus/rustnet/blob/695a517db47db23c260f76883e63f88ba54c6f56/crates/rustnet-host/src/windows/process.rs#L1-L803 — Copyright Marco Cadetg (domcyrus) e contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt)
// Windows ETW process attribution with an IP Helper API fallback.

use super::etw::{EtwAttribution, EtwProcessCache};
use super::{read_recovering, write_recovering};
use crate::{
    ConnectionKey, DegradationReason, HostSocket, HostSocketState, HostTcpState, MatchQuality,
    ProcessAncestor, ProcessAttribution, ProcessLineage, ProcessLookup, SocketOwner,
    SocketSnapshot, collect_process_lineage, relaxed_lookup, remote_if_present,
};
use anyhow::{Context, Result};
use rustnet_core::network::types::{Connection, Protocol, UNKNOWN_PROCESS_NAME};
use std::collections::HashMap;
use std::ffi::OsString;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
use std::os::windows::ffi::OsStringExt;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};
use std::time::{Duration, Instant};
use windows::Win32::Foundation::{
    CloseHandle, ERROR_ACCESS_DENIED, ERROR_INSUFFICIENT_BUFFER, FILETIME, HANDLE, WIN32_ERROR,
};
use windows::Win32::NetworkManagement::IpHelper::{
    GetExtendedTcpTable, GetExtendedUdpTable, MIB_TCP6ROW_OWNER_PID, MIB_TCP6TABLE_OWNER_PID,
    MIB_TCPROW_OWNER_PID, MIB_TCPTABLE_OWNER_PID, MIB_UDP6ROW_OWNER_PID, MIB_UDP6TABLE_OWNER_PID,
    MIB_UDPROW_OWNER_PID, MIB_UDPTABLE_OWNER_PID, TCP_TABLE_OWNER_PID_ALL, UDP_TABLE_OWNER_PID,
};
use windows::Win32::Networking::WinSock::{AF_INET, AF_INET6};
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS,
};
use windows::Win32::System::Threading::{
    GetProcessTimes, OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
    QueryFullProcessImageNameW,
};

const CACHE_LOCK: &str = "Process cache";

type ProcessMap = HashMap<ConnectionKey, (u32, String)>;
// None marks a PID whose process no longer exists, so repeated rows for it
// skip the OpenProcess retry within one refresh pass.
type ProcessNameCache = HashMap<u32, Option<String>>;

enum ProcessNameLookup {
    Named(String),
    // The process exists but denies PROCESS_QUERY_LIMITED_INFORMATION
    // (protected/system processes); the kernel-provided owner PID is real.
    Denied,
    // OpenProcess says the PID is gone. IP Helper rows can outlive their
    // owner (TIME_WAIT, terminated UDP binders), and the PID may already
    // have been reused by an unrelated process.
    Gone,
}

fn allocate_table_buffer(size: u32) -> Vec<u32> {
    // IP Helper writes structs aligned to u32. Vec<u8> does not promise that
    // alignment, even though the Windows allocator commonly provides it.
    vec![0; (size as usize).div_ceil(std::mem::size_of::<u32>())]
}

fn table_buffer_len(table: &[u32]) -> usize {
    std::mem::size_of_val(table)
}

pub(super) struct WindowsProcessLookup {
    cache: RwLock<ProcessCache>,
    process_details: RwLock<HashMap<u32, WindowsProcessDetails>>,
    socket_snapshot: RwLock<SocketSnapshot>,
    etw_cache: Arc<EtwProcessCache>,
    etw: Option<EtwAttribution>,
    etw_start_attempted: bool,
}

struct ProcessCache {
    lookup: HashMap<ConnectionKey, (u32, String)>,
    last_refresh: Instant,
}

#[derive(Debug, Clone)]
struct WindowsProcessDetails {
    ppid: u32,
    name: String,
    executable: Option<PathBuf>,
    started_at_unix_ms: Option<u64>,
    runtime_resolved: bool,
}

#[derive(Debug)]
struct WindowsRuntimeDetails {
    executable: Option<PathBuf>,
    started_at_unix_ms: Option<u64>,
}

// The four IP Helper table refreshes share the same unsafe two-call dance:
// size probe, ERROR_INSUFFICIENT_BUFFER check, size sanity check, allocate,
// fetch, header and entry bounds checks, then a row loop ending in
// cache_process. A macro rather than a generic function keeps the exact
// Windows API types of each expansion intact; only the API function, address
// family, table class, table and row types, log labels, and per-row key
// construction vary.
macro_rules! refresh_table {
    (
        $fn_name:ident,
        $api:ident,
        $family:expr,
        $table_class:expr,
        $table_ty:ty,
        $row_ty:ty,
        $api_label:literal,
        $table_label:literal,
        $processing_label:literal,
        |$row:ident| $key:expr,
        |$state_row:ident| $state:expr $(,)?
    ) => {
        fn $fn_name(
            &self,
            cache: &mut ProcessMap,
            process_names: &mut ProcessNameCache,
            sockets: &mut Vec<HostSocket>,
        ) -> Result<()> {
            unsafe {
                let mut size: u32 = 0;

                let result = $api(None, &mut size, false, $family, $table_class, 0);

                if result == 0 {
                    return Ok(());
                }
                if WIN32_ERROR(result) != ERROR_INSUFFICIENT_BUFFER {
                    log::debug!(
                        concat!($api_label, " returned no data or error: {}"),
                        result
                    );
                    anyhow::bail!(concat!($api_label, " table scan incomplete"));
                }

                if size == 0 || size > 100_000_000 {
                    log::warn!(concat!($api_label, " returned invalid size: {}"), size);
                    anyhow::bail!(concat!($api_label, " table scan incomplete"));
                }

                let mut table = allocate_table_buffer(size);
                let result = $api(
                    Some(table.as_mut_ptr() as *mut _),
                    &mut size,
                    false,
                    $family,
                    $table_class,
                    0,
                );

                if result != 0 {
                    log::debug!(concat!($api_label, " second call failed: {}"), result);
                    anyhow::bail!(concat!($api_label, " table scan incomplete"));
                }

                if (size as usize) > table_buffer_len(&table)
                    || (size as usize) < std::mem::size_of::<u32>()
                {
                    log::warn!(concat!($table_label, " table buffer too small for header"));
                    anyhow::bail!(concat!($api_label, " table scan incomplete"));
                }

                let num_entries = table[0] as usize;
                let rows_offset = std::mem::offset_of!($table_ty, table);

                let required_size = num_entries
                    .checked_mul(std::mem::size_of::<$row_ty>())
                    .and_then(|bytes| rows_offset.checked_add(bytes))
                    .ok_or_else(|| anyhow::anyhow!(concat!($api_label, " table size overflow")))?;
                if (size as usize) < required_size {
                    log::warn!(
                        concat!(
                            $table_label,
                            " table buffer too small: got {} bytes, need {} for {} entries"
                        ),
                        table_buffer_len(&table),
                        required_size,
                        num_entries
                    );
                    anyhow::bail!(concat!($api_label, " table scan incomplete"));
                }

                log::debug!(
                    concat!("Processing {} ", $processing_label, " connections"),
                    num_entries
                );

                // An empty table need only contain its count. Do not create a
                // reference to a struct containing a row before checking it.
                let rows_ptr = table
                    .as_ptr()
                    .cast::<u8>()
                    .add(rows_offset)
                    .cast::<$row_ty>();

                for i in 0..num_entries {
                    let $row = &*rows_ptr.add(i);
                    let key = $key;
                    if key.protocol == Protocol::Udp && key.local_addr.port() == 0 {
                        continue;
                    }
                    let $state_row = $row;
                    let state = $state;
                    let owner = cache_process(cache, process_names, key, $row.dwOwningPid);
                    sockets.push(HostSocket {
                        protocol: key.protocol,
                        local_addr: key.local_addr,
                        remote_addr: remote_if_present(key.remote_addr),
                        state,
                        owner,
                        native_id: None,
                    });
                }
            }

            Ok(())
        }
    };
}

impl WindowsProcessLookup {
    pub(super) fn new() -> Result<Self> {
        // An old timestamp so the first lookup refreshes; shorter offsets on underflow.
        let now = Instant::now();
        let initial_refresh = now
            .checked_sub(Duration::from_secs(3600))
            .unwrap_or_else(|| now.checked_sub(Duration::from_secs(60)).unwrap_or(now));

        let etw_cache = Arc::new(EtwProcessCache::default());

        let lookup = Self {
            cache: RwLock::new(ProcessCache {
                lookup: HashMap::new(),
                last_refresh: initial_refresh,
            }),
            process_details: RwLock::new(HashMap::new()),
            socket_snapshot: RwLock::new(SocketSnapshot::default()),
            etw_cache,
            etw: None,
            etw_start_attempted: false,
        };
        lookup.refresh()?;
        Ok(lookup)
    }

    fn snapshot_processes() -> Result<HashMap<u32, WindowsProcessDetails>> {
        // SAFETY: the Tool Help APIs receive an initialized structure with the
        // documented size. The snapshot handle is closed on every path.
        unsafe {
            let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
                .context("failed to snapshot Windows processes")?;
            let result = (|| {
                let mut processes = HashMap::new();
                let mut entry = PROCESSENTRY32W {
                    dwSize: u32::try_from(std::mem::size_of::<PROCESSENTRY32W>())
                        .expect("PROCESSENTRY32W size fits in u32"),
                    ..Default::default()
                };

                Process32FirstW(snapshot, &mut entry)
                    .context("failed to enumerate Windows processes")?;
                loop {
                    let name = decode_wide_string(&entry.szExeFile);
                    processes.insert(
                        entry.th32ProcessID,
                        WindowsProcessDetails {
                            ppid: entry.th32ParentProcessID,
                            name,
                            executable: None,
                            started_at_unix_ms: None,
                            runtime_resolved: false,
                        },
                    );
                    if Process32NextW(snapshot, &mut entry).is_err() {
                        break;
                    }
                }
                Ok(processes)
            })();
            let _ = CloseHandle(snapshot);
            result
        }
    }

    fn process_details(&self, pid: u32) -> Option<WindowsProcessDetails> {
        let mut details = self
            .process_details
            .read()
            .expect("process details lock poisoned")
            .get(&pid)
            .cloned();

        if details.is_none() {
            let snapshot = Self::snapshot_processes().ok()?;
            details = snapshot.get(&pid).cloned();
            *self
                .process_details
                .write()
                .expect("process details lock poisoned") = snapshot;
        }

        let mut details = details?;
        if details.runtime_resolved {
            return Some(details);
        }

        if let Some(runtime) = query_process_runtime(pid) {
            details.executable = runtime.executable;
            details.started_at_unix_ms = runtime.started_at_unix_ms;
        }
        details.runtime_resolved = true;
        self.process_details
            .write()
            .expect("process details lock poisoned")
            .insert(pid, details.clone());
        Some(details)
    }

    fn process_lineage(&self, pid: u32, ppid: u32) -> Option<ProcessLineage> {
        // Windows never rewrites a child's parent PID when the parent exits,
        // and dead PIDs are recycled. A real ancestor always started no later
        // than its descendant, so a "parent" younger than the youngest child
        // seen so far is a recycled PID and ends the walk. The bound carries
        // across entries with unknown start times.
        let mut newest_descendant_start = self
            .process_details(pid)
            .and_then(|details| details.started_at_unix_ms);
        collect_process_lineage(pid, ppid, |ancestor_pid| {
            let details = self.process_details(ancestor_pid)?;
            if let (Some(descendant_start), Some(ancestor_start)) =
                (newest_descendant_start, details.started_at_unix_ms)
                && ancestor_start > descendant_start
            {
                return None;
            }
            if details.started_at_unix_ms.is_some() {
                newest_descendant_start = details.started_at_unix_ms;
            }
            Some((
                ProcessAncestor {
                    pid: ancestor_pid,
                    name: details.name,
                    executable: details.executable,
                    started_at_unix_ms: details.started_at_unix_ms,
                },
                details.ppid,
            ))
        })
    }

    refresh_table!(
        refresh_tcp_table_v4,
        GetExtendedTcpTable,
        AF_INET.0 as u32,
        TCP_TABLE_OWNER_PID_ALL,
        MIB_TCPTABLE_OWNER_PID,
        MIB_TCPROW_OWNER_PID,
        "GetExtendedTcpTable (IPv4)",
        "TCP",
        "TCP IPv4",
        |row| ConnectionKey {
            protocol: Protocol::Tcp,
            local_addr: SocketAddr::new(
                IpAddr::V4(Ipv4Addr::from(row.dwLocalAddr.to_ne_bytes())),
                u16::from_be(row.dwLocalPort as u16),
            ),
            remote_addr: SocketAddr::new(
                IpAddr::V4(Ipv4Addr::from(row.dwRemoteAddr.to_ne_bytes())),
                u16::from_be(row.dwRemotePort as u16),
            ),
        },
        |row| HostSocketState::Tcp(windows_tcp_state(row.dwState))
    );

    refresh_table!(
        refresh_tcp_table_v6,
        GetExtendedTcpTable,
        AF_INET6.0 as u32,
        TCP_TABLE_OWNER_PID_ALL,
        MIB_TCP6TABLE_OWNER_PID,
        MIB_TCP6ROW_OWNER_PID,
        "GetExtendedTcpTable (IPv6)",
        "TCP IPv6",
        "TCP IPv6",
        |row| ConnectionKey {
            protocol: Protocol::Tcp,
            local_addr: SocketAddr::new(
                IpAddr::V6(Ipv6Addr::from(row.ucLocalAddr)),
                u16::from_be(row.dwLocalPort as u16),
            ),
            remote_addr: SocketAddr::new(
                IpAddr::V6(Ipv6Addr::from(row.ucRemoteAddr)),
                u16::from_be(row.dwRemotePort as u16),
            ),
        },
        |row| HostSocketState::Tcp(windows_tcp_state(row.dwState))
    );

    refresh_table!(
        refresh_udp_table_v4,
        GetExtendedUdpTable,
        AF_INET.0 as u32,
        UDP_TABLE_OWNER_PID,
        MIB_UDPTABLE_OWNER_PID,
        MIB_UDPROW_OWNER_PID,
        "GetExtendedUdpTable (IPv4)",
        "UDP",
        "UDP IPv4",
        |row| ConnectionKey {
            protocol: Protocol::Udp,
            local_addr: SocketAddr::new(
                IpAddr::V4(Ipv4Addr::from(row.dwLocalAddr.to_ne_bytes())),
                u16::from_be(row.dwLocalPort as u16),
            ),
            // UDP doesn't have remote address in the table
            remote_addr: SocketAddr::new(IpAddr::V4(Ipv4Addr::new(0, 0, 0, 0)), 0),
        },
        |_row| HostSocketState::UdpBound
    );

    refresh_table!(
        refresh_udp_table_v6,
        GetExtendedUdpTable,
        AF_INET6.0 as u32,
        UDP_TABLE_OWNER_PID,
        MIB_UDP6TABLE_OWNER_PID,
        MIB_UDP6ROW_OWNER_PID,
        "GetExtendedUdpTable (IPv6)",
        "UDP IPv6",
        "UDP IPv6",
        |row| ConnectionKey {
            protocol: Protocol::Udp,
            local_addr: SocketAddr::new(
                IpAddr::V6(Ipv6Addr::from(row.ucLocalAddr)),
                u16::from_be(row.dwLocalPort as u16),
            ),
            // UDP doesn't have remote address in the table
            remote_addr: SocketAddr::new(IpAddr::V6(Ipv6Addr::UNSPECIFIED), 0),
        },
        |_row| HostSocketState::UdpBound
    );
}

impl WindowsProcessLookup {
    fn lookup_process(&self, conn: &Connection) -> Option<(u32, String)> {
        let key = ConnectionKey::from_connection(conn);

        // A fresh IP Helper snapshot reflects the kernel's current socket
        // owner and takes precedence over the ETW tuple cache, whose entries
        // can be up to ENTRY_TTL old and outlive a port reuse. ETW wins when
        // the table has no row: processes that exited between refreshes.
        let mut table_is_fresh = false;
        {
            let cache = read_recovering(&self.cache, CACHE_LOCK);

            if cache.last_refresh.elapsed() < Duration::from_secs(2) {
                table_is_fresh = true;
                if let Some(process_info) = cache.lookup.get(&key) {
                    log::trace!(
                        "✓ Cache hit: {:?} {} -> {} => {:?}",
                        key.protocol,
                        key.local_addr,
                        key.remote_addr,
                        process_info
                    );
                    return Some(process_info.clone());
                }
                // Exact match missed: try the wildcard fallback before declaring a miss.
                if let Some(result) =
                    relaxed_lookup(&cache.lookup, &key).map(|(process, _quality)| process.clone())
                {
                    log::trace!("✓ Fallback hit (cache): {:?} => {:?}", key, result);
                    return Some(result);
                }
                log::trace!(
                    "✗ Cache miss: {:?} {} -> {} (cache: {} entries, age: {}s)",
                    key.protocol,
                    key.local_addr,
                    key.remote_addr,
                    cache.lookup.len(),
                    cache.last_refresh.elapsed().as_secs()
                );
            }
        }

        if table_is_fresh {
            // The current table has no row for this tuple, so the socket is
            // already gone, exactly the case the ETW cache exists for.
            return self.etw_cache.lookup(&key);
        }

        // Serving an ETW hit here skips the refresh syscalls entirely, but
        // only a real name is worth that: for a placeholder the table may
        // still do better.
        let etw_process = self.etw_cache.lookup(&key);
        if let Some(process) = &etw_process
            && process.1 != UNKNOWN_PROCESS_NAME
        {
            return etw_process;
        }

        if self.refresh().is_ok() {
            let cache = read_recovering(&self.cache, CACHE_LOCK);
            let result = cache.lookup.get(&key).cloned().or_else(|| {
                relaxed_lookup(&cache.lookup, &key).map(|(process, _quality)| process.clone())
            });
            if result.is_some() {
                log::trace!("✓ Found after refresh: {:?} => {:?}", key, result);
            } else {
                log::trace!(
                    "✗ Still no match after refresh for: {:?} {} -> {}",
                    key.protocol,
                    key.local_addr,
                    key.remote_addr
                );
            }
            result.or(etw_process)
        } else {
            etw_process
        }
    }
}

impl ProcessLookup for WindowsProcessLookup {
    fn start_runtime(&mut self) -> Result<()> {
        if self.etw_start_attempted {
            return Ok(());
        }
        self.etw_start_attempted = true;

        match EtwAttribution::start(Arc::clone(&self.etw_cache)) {
            Ok(trace) => {
                log::info!("Windows ETW process attribution enabled");
                self.etw = Some(trace);
            }
            Err(error) => {
                log::warn!(
                    "Windows ETW process attribution unavailable; using IP Helper polling: {}",
                    error
                );
            }
        }

        Ok(())
    }

    fn get_process_attribution(&self, conn: &Connection) -> Option<ProcessAttribution> {
        let (pid, name) = self.lookup_process(conn)?;
        let mut attribution = ProcessAttribution::new(pid, name, MatchQuality::Unspecified);
        if let Some(details) = self.process_details(pid) {
            let lineage = self.process_lineage(pid, details.ppid);
            attribution = attribution.with_details(details.ppid, None, details.executable, lineage);
        }
        Some(attribution)
    }

    fn refresh(&self) -> Result<()> {
        let started = std::time::SystemTime::now();
        let mut new_cache = HashMap::new();
        let mut process_names = HashMap::new();
        let mut sockets = Vec::new();

        // Keep partial inventories useful for attribution, but never use them
        // as evidence that a socket closed. Try every family independently.
        let mut complete = true;
        for scan in [
            Self::refresh_tcp_table_v4,
            Self::refresh_tcp_table_v6,
            Self::refresh_udp_table_v4,
            Self::refresh_udp_table_v6,
        ] {
            if let Err(error) = scan(self, &mut new_cache, &mut process_names, &mut sockets) {
                log::debug!("Incomplete Windows socket inventory: {error}");
                complete = false;
            }
        }

        match Self::snapshot_processes() {
            Ok(processes) => {
                *self
                    .process_details
                    .write()
                    .expect("process details lock poisoned") = processes;
            }
            Err(error) => log::debug!("Windows process snapshot failed: {}", error),
        }

        let mut cache = write_recovering(&self.cache, CACHE_LOCK);

        let total_entries = new_cache.len();
        cache.lookup = new_cache;
        cache.last_refresh = Instant::now();
        let snapshot = SocketSnapshot::from_inventory(sockets, complete);
        *self
            .socket_snapshot
            .write()
            .expect("socket snapshot lock poisoned") = if complete {
            snapshot.with_closure_evidence(started)
        } else {
            snapshot
        };

        log::debug!(
            "Windows process lookup refresh complete: {} entries cached",
            total_entries
        );

        Ok(())
    }

    fn get_detection_method(&self) -> &str {
        if self.etw.is_some() {
            "windows-etw+iphlpapi"
        } else {
            "windows-iphlpapi"
        }
    }

    fn get_degradation_reason(&self) -> DegradationReason {
        if self.etw.is_some() {
            DegradationReason::None
        } else {
            DegradationReason::EtwUnavailable
        }
    }

    fn socket_snapshot(&self) -> SocketSnapshot {
        self.socket_snapshot
            .read()
            .expect("socket snapshot lock poisoned")
            .clone()
    }
}

fn windows_tcp_state(state: u32) -> HostTcpState {
    match state {
        1 => HostTcpState::Closed,
        2 => HostTcpState::Listen,
        3 => HostTcpState::SynSent,
        4 => HostTcpState::SynReceived,
        5 => HostTcpState::Established,
        6 => HostTcpState::FinWait1,
        7 => HostTcpState::FinWait2,
        8 => HostTcpState::CloseWait,
        9 => HostTcpState::Closing,
        10 => HostTcpState::LastAck,
        11 => HostTcpState::TimeWait,
        12 => HostTcpState::DeleteTcb,
        _ => HostTcpState::Unknown,
    }
}

fn decode_wide_string(buffer: &[u16]) -> String {
    let length = buffer
        .iter()
        .position(|value| *value == 0)
        .unwrap_or(buffer.len());
    OsString::from_wide(&buffer[..length])
        .to_string_lossy()
        .into_owned()
}

fn filetime_to_unix_ms(time: FILETIME) -> Option<u64> {
    const WINDOWS_TO_UNIX_EPOCH_100NS: u64 = 116_444_736_000_000_000;
    let ticks = (u64::from(time.dwHighDateTime) << 32) | u64::from(time.dwLowDateTime);
    ticks
        .checked_sub(WINDOWS_TO_UNIX_EPOCH_100NS)
        .map(|unix_ticks| unix_ticks / 10_000)
}

/// The full image path of the process behind `handle`, or `None` when the
/// query fails or returns an empty path.
///
/// # Safety
///
/// `handle` must be an open process handle with at least
/// `PROCESS_QUERY_LIMITED_INFORMATION` access.
unsafe fn query_image_path(handle: HANDLE) -> Option<PathBuf> {
    // QueryFullProcessImageNameW supports extended-length paths. A MAX_PATH
    // buffer silently loses attribution for executables installed below a
    // long path, so allocate the documented maximum Windows path instead.
    let mut size: u32 = 32_768;
    let mut buffer: Vec<u16> = vec![0; size as usize];

    // SAFETY: the buffer has exactly `size` elements and the caller
    // guarantees a valid process handle.
    let result = unsafe {
        QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            windows::core::PWSTR(buffer.as_mut_ptr()),
            &mut size,
        )
    };
    (result.is_ok() && size > 0)
        .then(|| PathBuf::from(OsString::from_wide(&buffer[..size as usize])))
}

fn query_process_runtime(pid: u32) -> Option<WindowsRuntimeDetails> {
    // SAFETY: the process handle is valid after `OpenProcess`, all buffers
    // have their exact lengths, and the handle is closed before returning.
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let executable = query_image_path(handle);

        let mut creation = FILETIME::default();
        let mut exit = FILETIME::default();
        let mut kernel = FILETIME::default();
        let mut user = FILETIME::default();
        let started_at_unix_ms =
            GetProcessTimes(handle, &mut creation, &mut exit, &mut kernel, &mut user)
                .is_ok()
                .then(|| filetime_to_unix_ms(creation))
                .flatten();

        let _ = CloseHandle(handle);
        Some(WindowsRuntimeDetails {
            executable,
            started_at_unix_ms,
        })
    }
}

fn cache_process(
    cache: &mut ProcessMap,
    process_names: &mut ProcessNameCache,
    key: ConnectionKey,
    pid: u32,
) -> Option<SocketOwner> {
    // PID 0 is used for TCP rows whose owner is no longer available (for
    // example TIME_WAIT), so treating it as a process would create false
    // attribution. The same applies when the owning process has already
    // exited. Access-denied is different: the process is alive, so preserve
    // the kernel-provided owner PID even without a name.
    if pid == 0 {
        return None;
    }

    let resolved = process_names
        .entry(pid)
        .or_insert_with(|| match query_process_name(pid) {
            ProcessNameLookup::Named(name) => Some(name),
            ProcessNameLookup::Denied => Some(UNKNOWN_PROCESS_NAME.to_string()),
            ProcessNameLookup::Gone => None,
        });
    let process_name = resolved.clone()?;

    log::trace!(
        "Cached: {:?} {} -> {} (PID: {}, {})",
        key.protocol,
        key.local_addr,
        key.remote_addr,
        pid,
        process_name
    );
    cache.insert(key, (pid, process_name.clone()));
    Some(SocketOwner {
        pid,
        name: process_name,
        uid: None,
    })
}

pub(super) fn get_process_name_from_pid(pid: u32) -> Option<String> {
    match query_process_name(pid) {
        ProcessNameLookup::Named(name) => Some(name),
        ProcessNameLookup::Denied | ProcessNameLookup::Gone => None,
    }
}

fn query_process_name(pid: u32) -> ProcessNameLookup {
    // PID 4 is the kernel's System process, fixed since Windows XP. It owns
    // real sockets (NetBIOS name service, SMB) but has no image to query
    // (QueryFullProcessImageNameW has nothing to return), so without this it
    // surfaces as the "Unknown" placeholder in every process list.
    if pid == 4 {
        return ProcessNameLookup::Named("System".to_string());
    }
    unsafe {
        let handle = match OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
            Ok(h) => h,
            Err(error) => {
                return if error.code() == ERROR_ACCESS_DENIED.to_hresult() {
                    ProcessNameLookup::Denied
                } else {
                    ProcessNameLookup::Gone
                };
            }
        };

        let image_path = query_image_path(handle);

        let _ = CloseHandle(handle);

        if let Some(filename) = image_path.as_deref().and_then(Path::file_name) {
            return ProcessNameLookup::Named(filename.to_string_lossy().into_owned());
        }

        // The open succeeded, so the process is alive; only the name query
        // failed.
        ProcessNameLookup::Denied
    }
}
```

Tipos usados pelo código acima (`ConnectionKey`, `MatchQuality`):

```rust
// Origem: https://github.com/domcyrus/rustnet/blob/695a517db47db23c260f76883e63f88ba54c6f56/crates/rustnet-core/src/network/types/identity.rs#L15-L41 — Copyright Marco Cadetg (domcyrus) e contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt)
/// [`Connection`](crate::network::types::Connection) carries it
/// and `rustnet-host` depends on this crate, not the other way round.
///
/// Marked `#[non_exhaustive]` so new relaxation shapes can be added without
/// breaking downstream `match` arms.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[non_exhaustive]
pub enum MatchQuality {
    /// Attribution is tied to the observed flow without relaxation, either by
    /// an exact 4-tuple match or by per-packet process metadata.
    ExactTuple,
    /// Matched only after zeroing the local address, i.e. the socket was
    /// recorded while bound to a wildcard address.
    WildcardLocalAddress,
    /// Matched a listening socket (the recorded entry has no remote peer).
    ListenerSocket,
    /// Exact 4-tuple match in the procfs socket table.
    ProcfsExact,
    /// procfs match that needed a relaxed key.
    ProcfsRelaxed,
    /// Matched the validated socket-table snapshot taken at startup. The
    /// owner came from BPF or a privileged procfs scan, and both the socket
    /// inode and process identity still match their startup values.
    StartupSnapshot,
    /// The backend reported an owner but could not report match provenance.
    Unspecified,
}
```

```rust
// Origem: https://github.com/domcyrus/rustnet/blob/695a517db47db23c260f76883e63f88ba54c6f56/crates/rustnet-core/src/network/types/identity.rs#L275-L314 — Copyright Marco Cadetg (domcyrus) e contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt)
/// Compact identity of a flow: protocol plus local/remote socket addresses.
///
/// Used as the connection-table key (and for matching pending TCP SYNs in RTT
/// tracking). `Copy` and fixed-size, so per-packet key construction, hashing,
/// and map lookups involve no heap allocation. The `Display` form matches the
/// historical string key format (`"TCP:1.2.3.4:80-TCP:5.6.7.8:443"`) so log
/// output is unchanged.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct ConnectionKey {
    pub protocol: Protocol,
    pub local_addr: SocketAddr,
    pub remote_addr: SocketAddr,
}

impl ConnectionKey {
    pub fn new(protocol: Protocol, local_addr: SocketAddr, remote_addr: SocketAddr) -> Self {
        Self {
            protocol,
            local_addr,
            remote_addr,
        }
    }

    /// The key a connection is tracked under: its protocol and 4-tuple as
    /// observed, without the historic disambiguation of
    /// [`Connection::key`].
    pub fn from_connection(conn: &Connection) -> Self {
        Self::new(conn.protocol, conn.local_addr, conn.remote_addr)
    }
}

impl std::fmt::Display for ConnectionKey {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(
            f,
            "{}:{}-{}:{}",
            self.protocol, self.local_addr, self.protocol, self.remote_addr
        )
    }
}
```

Busca relaxada (casa a tupla do fluxo com sockets ligados em 0.0.0.0 ou em escuta; recusa se dois donos diferentes
servirem) e `remote_if_present`:

```rust
// Origem: https://github.com/domcyrus/rustnet/blob/695a517db47db23c260f76883e63f88ba54c6f56/crates/rustnet-host/src/lib.rs#L269-L271 — Copyright Marco Cadetg (domcyrus) e contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt)
pub(crate) fn remote_if_present(addr: SocketAddr) -> Option<SocketAddr> {
    (addr.port() != 0 || !addr.ip().is_unspecified()).then_some(addr)
}
```

```rust
// Origem: https://github.com/domcyrus/rustnet/blob/695a517db47db23c260f76883e63f88ba54c6f56/crates/rustnet-host/src/lib.rs#L833-L912 — Copyright Marco Cadetg (domcyrus) e contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt)
/// Match a connection key against an OS socket table keyed by exact 4-tuples,
/// progressively relaxing the key, and report which shape matched.
///
/// Three shapes actually appear in OS socket tables:
///   1. (0:lport,  rip:rport): wildcard-bound socket with a known remote
///   2. (lip:lport, 0:0):      listening on a specific local IP
///   3. (0:lport,  0:0):       listening on the wildcard address
///
/// Candidates are tried most-specific first, so the reported
/// [`MatchQuality`] describes the tightest shape that matched.
///
/// Every candidate is still probed even after a hit: if two candidates resolve
/// to *different* owners the answer is ambiguous and `None` is returned rather
/// than a coin flip. Candidates that agree are not a conflict.
pub(crate) fn relaxed_lookup<'map, V: PartialEq>(
    map: &'map HashMap<ConnectionKey, V>,
    key: &ConnectionKey,
) -> Option<(&'map V, MatchQuality)> {
    // Only TCP and UDP sockets appear in OS network tables with wildcard
    // addresses. Other protocols (ICMP, IGMP, ARP) have no entries to fall back to.
    if !matches!(key.protocol, Protocol::Tcp | Protocol::Udp) {
        return None;
    }

    lookup_candidates(map, relaxed_candidates(key))
}

/// Socket-table shapes used by both attribution and inode verification.
pub(crate) fn relaxed_candidates(key: &ConnectionKey) -> [(ConnectionKey, MatchQuality); 3] {
    let zero = |addr: SocketAddr| -> IpAddr {
        match addr {
            SocketAddr::V4(_) => IpAddr::V4(Ipv4Addr::UNSPECIFIED),
            SocketAddr::V6(_) => IpAddr::V6(Ipv6Addr::UNSPECIFIED),
        }
    };

    let lip = key.local_addr.ip();
    let lport = key.local_addr.port();
    let rip = key.remote_addr.ip();
    let rport = key.remote_addr.port();
    let zlip = zero(key.local_addr);
    let zrip = zero(key.remote_addr);

    let candidates: [(IpAddr, u16, IpAddr, u16, MatchQuality); 3] = [
        // 1. wildcard local address, known remote
        (zlip, lport, rip, rport, MatchQuality::WildcardLocalAddress),
        // 2. listening on a specific local IP
        (lip, lport, zrip, 0, MatchQuality::ListenerSocket),
        // 3. listening on the wildcard address
        (zlip, lport, zrip, 0, MatchQuality::ListenerSocket),
    ];

    candidates.map(|(l_ip, l_port, r_ip, r_port, quality)| {
        (
            ConnectionKey {
                protocol: key.protocol,
                local_addr: SocketAddr::new(l_ip, l_port),
                remote_addr: SocketAddr::new(r_ip, r_port),
            },
            quality,
        )
    })
}

fn lookup_candidates<V: PartialEq>(
    map: &HashMap<ConnectionKey, V>,
    candidates: impl IntoIterator<Item = (ConnectionKey, MatchQuality)>,
) -> Option<(&V, MatchQuality)> {
    let mut found: Option<(&V, MatchQuality)> = None;
    for (candidate, quality) in candidates {
        if let Some(entry) = map.get(&candidate) {
            match found {
                None => found = Some((entry, quality)),
                Some((existing, _)) if existing == entry => {} // same owner, no conflict
                Some(_) => return None,                        // two different processes: ambiguous
            }
        }
    }
    found
}
```

**Como importar para o Patrimônio (Go, `golang.org/x/sys/windows`).** O `x/sys/windows` tem `OpenProcess`,
`QueryFullProcessImageName`, `CreateToolhelp32Snapshot`, `Process32First/Next`, `GetProcessTimes`, mas **não tem**
`GetExtendedTcpTable`/`GetExtendedUdpTable`: carregue com `windows.NewLazySystemDLL("iphlpapi.dll").NewProc(...)`,
exatamente como `cmd/pmon-agent/collect.go` já faz para `IcmpSendEcho`. O port abaixo foi **escrito para este
pacote** a partir do código acima, compila com `GOOS=windows go build` e `go vet` sem avisos, e o teste da busca
relaxada passa (`go test`, Go 1.27, x/sys v0.48.0). É trabalho derivado Apache-2.0: mantenha os cabeçalhos.

Passos:
1. Crie `monitor-agent/internal/connowner/` com os dois arquivos abaixo (`connowner_windows.go` só compila no
   Windows; `lookup.go` é portátil e testável no Zima).
2. No `pmon-agent`, a cada lote (10 s) chame `connowner.Snapshot()` e envie só o **resumo**: por processo, lista de
   destinos remotos distintos (IP:porta, contagem) e portas em escuta. Não mande a tabela inteira a cada 10 s
   (centenas de linhas): mande a cada 1–5 min ou só as mudanças.
3. Cruzando com o tráfego por minuto que o agente já mede, dá para mostrar "quem está usando a rede" de forma
   aproximada (o IP Helper não dá bytes por conexão; para isso veja `GetPerTcpConnectionEStats`, que exige
   ativar a coleta por conexão e privilégio de administrador, ou o ETW abaixo).
4. No Patrimônio (Node), tela do PC: "Conexões agora" (processo → destinos, com DNS reverso e fabricante) e
   "Portas abertas" (escuta em 0.0.0.0 por processo) — útil para achar RDP/SMB/VNC expostos.

Armadilhas:
- Tabela cresce entre as duas chamadas: repita enquanto vier `ERROR_INSUFFICIENT_BUFFER` (o port faz até 4 vezes;
  o original desiste e marca a família como incompleta).
- `dwLocalPort` só usa os 16 bits de baixo; não converta o DWORD inteiro.
- Em IPv6 os campos `ucLocalAddr` são `[16]byte` em ordem de rede; `dwLocalScopeId` vem antes da porta.
- PID 0 e processos mortos **não** podem receber nome (PID reciclado = atribuição errada a outro programa).
- O agente em 32 bits num Windows 64 bits continua funcionando (as estruturas só têm DWORD), mas
  `QueryFullProcessImageName` de processo 64 bits pode falhar em alguns casos: compile o agente em 64 bits.
- Custo: em servidor com milhares de conexões a chamada leva milissegundos; o cache de nomes por passada evita
  um `OpenProcess` por linha.

Testes sugeridos: (a) `lookup_test.go` no Zima (feito); (b) no Windows, abrir um `net.Listen("tcp","127.0.0.1:0")`
no próprio teste e conferir que `Snapshot()` devolve a porta com `PID == os.Getpid()` — é o teste
`attributes_ipv6_udp_socket_to_current_process` do original; (c) PID 4 aparece como "System" na porta 445.

**Port para Go (código derivado, Apache-2.0):**

`connowner_windows.go`:

```go
// Package connowner lista as conexões TCP/UDP do Windows com o processo dono
// (PID, nome do executável, caminho, PID do pai).
//
// Port para Go da lógica de crates/rustnet-host/src/windows/process.rs e
// crates/rustnet-host/src/lib.rs (relaxed_lookup) do RustNet
// (github.com/domcyrus/rustnet, commit 695a517db47d) — Copyright domcyrus e
// contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt).
// MODIFICADO em relação ao original: reescrito em Go; macro refresh_table!
// virou uma função genérica por família; segunda chamada repete se a tabela
// crescer (ERROR_INSUFFICIENT_BUFFER); sem ETW; sem linhagem de processos.
package connowner

import (
	"encoding/binary"
	"errors"
	"fmt"
	"net/netip"
	"path/filepath"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	iphlpapi                = windows.NewLazySystemDLL("iphlpapi.dll")
	procGetExtendedTcpTable = iphlpapi.NewProc("GetExtendedTcpTable")
	procGetExtendedUdpTable = iphlpapi.NewProc("GetExtendedUdpTable")
)

// Valores dos enums TCP_TABLE_CLASS / UDP_TABLE_CLASS (iprtrmib.h).
const (
	tcpTableOwnerPidAll = 5 // TCP_TABLE_OWNER_PID_ALL
	udpTableOwnerPid    = 1 // UDP_TABLE_OWNER_PID
	maxTableBytes       = 100_000_000
)

// Linhas das tabelas (tcpmib.h / udpmib.h). Todos os campos são DWORD/BYTE[16],
// então o layout Go bate com o C sem pragmas.
type mibTCPRowOwnerPID struct {
	State, LocalAddr, LocalPort, RemoteAddr, RemotePort, OwningPid uint32
}
type mibTCP6RowOwnerPID struct {
	LocalAddr     [16]byte
	LocalScopeID  uint32
	LocalPort     uint32
	RemoteAddr    [16]byte
	RemoteScopeID uint32
	RemotePort    uint32
	State         uint32
	OwningPid     uint32
}
type mibUDPRowOwnerPID struct{ LocalAddr, LocalPort, OwningPid uint32 }
type mibUDP6RowOwnerPID struct {
	LocalAddr    [16]byte
	LocalScopeID uint32
	LocalPort    uint32
	OwningPid    uint32
}

// Socket é uma linha da tabela com o dono resolvido.
type Socket struct {
	Key
	State string // estado TCP ("LISTEN", "ESTABLISHED"...); "BOUND" para UDP
	PID   uint32 // 0 = sem dono (TIME_WAIT etc.)
	Name  string // "System" para PID 4; "Unknown" se acesso negado
}

// Snapshot devolve todas as linhas TCP/UDP IPv4/IPv6. complete=false quando
// alguma família falhou (não use a ausência de uma linha como prova de que a
// conexão fechou — mesma regra do original).
func Snapshot() (socks []Socket, complete bool) {
	names := map[uint32]*string{} // cache por passada; nil = processo sumiu
	complete = true
	for _, f := range []func(map[uint32]*string) ([]Socket, error){tcp4, tcp6, udp4, udp6} {
		s, err := f(names)
		if err != nil {
			complete = false
		}
		socks = append(socks, s...)
	}
	return socks, complete
}

// fetchTable faz a "dança das duas chamadas": pergunta o tamanho, aloca
// buffer alinhado a uint32, busca; repete se a tabela cresceu no meio.
func fetchTable(proc *windows.LazyProc, family, class uint32) ([]uint32, error) {
	var size uint32
	r, _, _ := proc.Call(0, uintptr(unsafe.Pointer(&size)), 0, uintptr(family), uintptr(class), 0)
	if r == 0 {
		return nil, nil // tabela vazia
	}
	for attempt := 0; attempt < 4; attempt++ {
		if windows.Errno(r) != windows.ERROR_INSUFFICIENT_BUFFER {
			return nil, fmt.Errorf("%s: erro %d", proc.Name, r)
		}
		if size == 0 || size > maxTableBytes {
			return nil, fmt.Errorf("%s: tamanho inválido %d", proc.Name, size)
		}
		buf := make([]uint32, (size+3)/4)
		r, _, _ = proc.Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)), 0,
			uintptr(family), uintptr(class), 0)
		if r == 0 {
			if size < 4 || int(size) > len(buf)*4 {
				return nil, errors.New("buffer menor que o cabeçalho")
			}
			return buf[:(size+3)/4], nil
		}
	}
	return nil, fmt.Errorf("%s: tabela mudando sem parar", proc.Name)
}

// rows devolve as linhas do tipo T depois do campo dwNumEntries, conferindo limites.
// Em todas as tabelas *_OWNER_PID o vetor começa logo após o DWORD de contagem
// (offset 4), porque as linhas só têm campos de 4 bytes.
func rows[T any](buf []uint32) ([]T, error) {
	if len(buf) == 0 {
		return nil, nil
	}
	n := int(buf[0])
	var zero T
	need := 4 + n*int(unsafe.Sizeof(zero))
	if n < 0 || need > len(buf)*4 {
		return nil, fmt.Errorf("tabela curta: %d entradas, %d bytes", n, len(buf)*4)
	}
	if n == 0 {
		return nil, nil
	}
	p := unsafe.Add(unsafe.Pointer(&buf[0]), 4)
	return unsafe.Slice((*T)(p), n), nil
}

// port: o DWORD guarda a porta em ordem de rede nos 16 bits de baixo.
func port(dw uint32) uint16 { v := uint16(dw); return v>>8 | v<<8 }

// ip4: o DWORD está em ordem de rede; na memória (little-endian) os bytes já são a.b.c.d.
func ip4(dw uint32) netip.Addr {
	var b [4]byte
	binary.LittleEndian.PutUint32(b[:], dw)
	return netip.AddrFrom4(b)
}

func tcp4(names map[uint32]*string) ([]Socket, error) {
	buf, err := fetchTable(procGetExtendedTcpTable, windows.AF_INET, tcpTableOwnerPidAll)
	if err != nil {
		return nil, err
	}
	rs, err := rows[mibTCPRowOwnerPID](buf)
	if err != nil {
		return nil, err
	}
	out := make([]Socket, 0, len(rs))
	for _, r := range rs {
		k := Key{"tcp", netip.AddrPortFrom(ip4(r.LocalAddr), port(r.LocalPort)),
			netip.AddrPortFrom(ip4(r.RemoteAddr), port(r.RemotePort))}
		out = appendOwned(out, names, k, tcpState(r.State), r.OwningPid)
	}
	return out, nil
}

func tcp6(names map[uint32]*string) ([]Socket, error) {
	buf, err := fetchTable(procGetExtendedTcpTable, windows.AF_INET6, tcpTableOwnerPidAll)
	if err != nil {
		return nil, err
	}
	rs, err := rows[mibTCP6RowOwnerPID](buf)
	if err != nil {
		return nil, err
	}
	out := make([]Socket, 0, len(rs))
	for _, r := range rs {
		k := Key{"tcp", netip.AddrPortFrom(netip.AddrFrom16(r.LocalAddr), port(r.LocalPort)),
			netip.AddrPortFrom(netip.AddrFrom16(r.RemoteAddr), port(r.RemotePort))}
		out = appendOwned(out, names, k, tcpState(r.State), r.OwningPid)
	}
	return out, nil
}

func udp4(names map[uint32]*string) ([]Socket, error) {
	buf, err := fetchTable(procGetExtendedUdpTable, windows.AF_INET, udpTableOwnerPid)
	if err != nil {
		return nil, err
	}
	rs, err := rows[mibUDPRowOwnerPID](buf)
	if err != nil {
		return nil, err
	}
	out := make([]Socket, 0, len(rs))
	for _, r := range rs {
		if port(r.LocalPort) == 0 {
			continue
		}
		k := Key{"udp", netip.AddrPortFrom(ip4(r.LocalAddr), port(r.LocalPort)),
			netip.AddrPortFrom(netip.IPv4Unspecified(), 0)}
		out = appendOwned(out, names, k, "BOUND", r.OwningPid)
	}
	return out, nil
}

func udp6(names map[uint32]*string) ([]Socket, error) {
	buf, err := fetchTable(procGetExtendedUdpTable, windows.AF_INET6, udpTableOwnerPid)
	if err != nil {
		return nil, err
	}
	rs, err := rows[mibUDP6RowOwnerPID](buf)
	if err != nil {
		return nil, err
	}
	out := make([]Socket, 0, len(rs))
	for _, r := range rs {
		if port(r.LocalPort) == 0 {
			continue
		}
		k := Key{"udp", netip.AddrPortFrom(netip.AddrFrom16(r.LocalAddr), port(r.LocalPort)),
			netip.AddrPortFrom(netip.IPv6Unspecified(), 0)}
		out = appendOwned(out, names, k, "BOUND", r.OwningPid)
	}
	return out, nil
}

// appendOwned replica cache_process: PID 0 = sem dono; processo que já saiu
// (OpenProcess diz que não existe) não ganha nome (o PID pode ter sido reusado);
// acesso negado = processo vivo, mantém o PID com nome "Unknown".
func appendOwned(out []Socket, names map[uint32]*string, k Key, state string, pid uint32) []Socket {
	s := Socket{Key: k, State: state}
	if pid != 0 {
		n, ok := names[pid]
		if !ok {
			n = processName(pid)
			names[pid] = n
		}
		if n != nil {
			s.PID, s.Name = pid, *n
		}
	}
	return append(out, s)
}

// processName: nil = processo sumiu; "Unknown" = acesso negado; "System" para PID 4.
func processName(pid uint32) *string {
	str := func(s string) *string { return &s }
	if pid == 4 {
		return str("System")
	}
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		if errors.Is(err, windows.ERROR_ACCESS_DENIED) {
			return str("Unknown")
		}
		return nil
	}
	defer windows.CloseHandle(h)
	if p := ImagePath(h); p != "" {
		return str(filepath.Base(p))
	}
	return str("Unknown")
}

// ImagePath devolve o caminho completo do executável (buffer de 32768 u16,
// como no original, para caminhos longos).
func ImagePath(h windows.Handle) string {
	buf := make([]uint16, 32768)
	size := uint32(len(buf))
	if err := windows.QueryFullProcessImageName(h, 0, &buf[0], &size); err != nil || size == 0 {
		return ""
	}
	return windows.UTF16ToString(buf[:size])
}

// ProcInfo vem do Toolhelp32 (nome e PID do pai de todos os processos de uma vez).
type ProcInfo struct {
	PPID uint32
	Name string
}

// Processes tira uma foto de todos os processos (CreateToolhelp32Snapshot).
func Processes() (map[uint32]ProcInfo, error) {
	snap, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return nil, err
	}
	defer windows.CloseHandle(snap)
	var e windows.ProcessEntry32
	e.Size = uint32(unsafe.Sizeof(e))
	out := map[uint32]ProcInfo{}
	if err := windows.Process32First(snap, &e); err != nil {
		return nil, err
	}
	for {
		out[e.ProcessID] = ProcInfo{PPID: e.ParentProcessID, Name: windows.UTF16ToString(e.ExeFile[:])}
		if windows.Process32Next(snap, &e) != nil {
			break
		}
	}
	return out, nil
}

// StartTimeUnixMs: hora de início do processo (GetProcessTimes), usada no
// original para não seguir um "pai" cujo PID foi reaproveitado.
func StartTimeUnixMs(pid uint32) (uint64, bool) {
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return 0, false
	}
	defer windows.CloseHandle(h)
	var c, e, k, u windows.Filetime
	if windows.GetProcessTimes(h, &c, &e, &k, &u) != nil {
		return 0, false
	}
	const epoch = 116_444_736_000_000_000 // 1601→1970 em unidades de 100 ns
	t := uint64(c.HighDateTime)<<32 | uint64(c.LowDateTime)
	if t < epoch {
		return 0, false
	}
	return (t - epoch) / 10_000, true
}

func tcpState(s uint32) string {
	names := [...]string{"", "CLOSED", "LISTEN", "SYN_SENT", "SYN_RCVD", "ESTABLISHED",
		"FIN_WAIT1", "FIN_WAIT2", "CLOSE_WAIT", "CLOSING", "LAST_ACK", "TIME_WAIT", "DELETE_TCB"}
	if s >= 1 && int(s) < len(names) {
		return names[s]
	}
	return "UNKNOWN"
}
```

`lookup.go`:

```go
// Port para Go de relaxed_lookup/relaxed_candidates/lookup_candidates
// (crates/rustnet-host/src/lib.rs#L833-L913, RustNet commit 695a517db47d) —
// Copyright domcyrus e contribuidores — Licença Apache-2.0
// (ver licencas/18-rustnet-LICENSE.txt). MODIFICADO: reescrito em Go.
package connowner

import "net/netip"

// Key identifica um fluxo: protocolo + endereço local + remoto (como o
// ConnectionKey do RustNet). UDP não tem remoto na tabela: fica 0.0.0.0:0 / [::]:0.
type Key struct {
	Proto  string // "tcp" ou "udp"
	Local  netip.AddrPort
	Remote netip.AddrPort
}

// Owner é o dono de um socket.
type Owner struct {
	PID  uint32
	Name string
}

// Lookup procura o dono de um fluxo visto na rede. Primeiro o 4-tupla exato;
// depois as três formas que aparecem na tabela do sistema:
//  1. (0:lport, rip:rport) socket ligado em 0.0.0.0 com remoto conhecido
//  2. (lip:lport, 0:0)     escutando num IP específico
//  3. (0:lport, 0:0)       escutando em 0.0.0.0
//
// Se duas formas apontam para donos DIFERENTES, devolve ok=false (ambíguo)
// em vez de chutar.
func Lookup(m map[Key]Owner, k Key) (Owner, bool) {
	if o, ok := m[k]; ok {
		return o, true
	}
	if k.Proto != "tcp" && k.Proto != "udp" {
		return Owner{}, false
	}
	zero := func(a netip.Addr) netip.Addr {
		if a.Is4() {
			return netip.IPv4Unspecified()
		}
		return netip.IPv6Unspecified()
	}
	lp := k.Local.Port()
	zl, zr := zero(k.Local.Addr()), zero(k.Remote.Addr())
	cands := []Key{
		{k.Proto, netip.AddrPortFrom(zl, lp), k.Remote},
		{k.Proto, netip.AddrPortFrom(k.Local.Addr(), lp), netip.AddrPortFrom(zr, 0)},
		{k.Proto, netip.AddrPortFrom(zl, lp), netip.AddrPortFrom(zr, 0)},
	}
	var found *Owner
	for _, c := range cands {
		if o, ok := m[c]; ok {
			if found == nil {
				o := o
				found = &o
			} else if *found != o {
				return Owner{}, false
			}
		}
	}
	if found == nil {
		return Owner{}, false
	}
	return *found, true
}
```

`lookup_test.go`:

```go
package connowner

import (
	"net/netip"
	"testing"
)

func ap(s string) netip.AddrPort { return netip.MustParseAddrPort(s) }

func TestLookupWildcardListener(t *testing.T) {
	m := map[Key]Owner{{"tcp", ap("0.0.0.0:445"), ap("0.0.0.0:0")}: {4, "System"}}
	o, ok := Lookup(m, Key{"tcp", ap("192.168.0.10:445"), ap("192.168.0.20:51000")})
	if !ok || o.PID != 4 {
		t.Fatalf("esperava System, veio %v %v", o, ok)
	}
}

func TestLookupAmbiguous(t *testing.T) {
	m := map[Key]Owner{
		{"udp", ap("192.168.0.10:5353"), ap("0.0.0.0:0")}: {100, "a.exe"},
		{"udp", ap("0.0.0.0:5353"), ap("0.0.0.0:0")}:      {200, "b.exe"},
	}
	if _, ok := Lookup(m, Key{"udp", ap("192.168.0.10:5353"), ap("224.0.0.251:5353")}); ok {
		t.Fatal("dois donos diferentes deveriam dar ambíguo")
	}
}
```

**Esforço:** pequeno (1 dia com tela simples no Patrimônio; o código do agente está pronto acima).

### 2. Atribuição por ETW (processos de vida curta)

**O que faz e como faz.** O IP Helper é uma foto: um programa pode abrir uma conexão, mandar dados e sair entre
duas fotos (ex.: um instalador, um malware que "liga para casa" e fecha). O RustNet abre uma sessão ETW em tempo
real chamada `RustNet-ProcessAttribution` com dois provedores:

- **Microsoft-Windows-Kernel-Network** `{7dd42a49-5329-4832-8dfd-43d979153a88}`: eventos TCP IPv4/IPv6
  (IDs 10–16, 26–32: enviar, receber, conectar, aceitar, desconectar, retransmitir) e UDP (42/43, 58/59). Cada
  evento traz `PID`, `saddr`, `daddr`, `sport`, `dport` (portas em ordem de rede). Em "receber/aceitar"
  (IDs 11, 15, 27, 31, 43, 59) a origem é o remoto, então inverte.
- **Microsoft-Windows-Kernel-Process** `{22fb2cd6-0e7b-422b-a0c7-2fad1fd0e716}` com palavra-chave `0x10`
  (WINEVENT_KEYWORD_PROCESS): só início (ID 1) e fim (ID 2) de processo, com `ProcessID` e `ImageName` — guarda o
  nome mesmo depois que o processo sai. Ignora carga de DLL (traz `ImageName` da DLL, não do processo).
- Guarda tupla→(PID, nome) por 60 s e PID→nome por 120 s; limpeza a cada 5 s; evita trava de escrita por pacote
  (só regrava quando a tupla é nova ou venceu).
- Antes de começar, para uma sessão órfã com o mesmo nome (`stop_trace_by_name`) — sessões ETW sobrevivem ao
  processo que as criou e vazariam até o próximo boot.
- Se o ETW não abrir (sem privilégio), o sistema continua só com IP Helper.

**Permissões:** administrador ou membro de "Performance Log Users"; como serviço SYSTEM funciona.
**Dependências:** `ferrisetw` 1.2.0 (MIT OR Apache-2.0 — conferir o `Cargo.toml` da crate antes de copiar algo dela).

**Código original (literal):**

```rust
// Origem: https://github.com/domcyrus/rustnet/blob/695a517db47db23c260f76883e63f88ba54c6f56/crates/rustnet-host/src/windows/etw.rs#L1-L341 — Copyright Marco Cadetg (domcyrus) e contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt)
//! Event-driven Windows process attribution.
//!
//! IP Helper tables are snapshots, so a process can create traffic and exit
//! entirely between two refreshes. The Microsoft-Windows-Kernel-Network ETW
//! provider reports the PID and tuple at the time of the network operation.
//! We retain those tuples briefly and use the process provider to preserve
//! image names across process exit.

use super::process::get_process_name_from_pid;
use super::{read_recovering, write_recovering};
use crate::ConnectionKey;
use anyhow::{Result, anyhow};
use ferrisetw::parser::Parser;
use ferrisetw::provider::Provider;
use ferrisetw::trace::{TraceTrait, UserTrace, stop_trace_by_name};
use ferrisetw::{EventRecord, SchemaLocator};
use rustnet_core::network::types::{Protocol, UNKNOWN_PROCESS_NAME};
use std::collections::HashMap;
use std::net::{IpAddr, SocketAddr};
use std::sync::{Arc, RwLock};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

const NETWORK_PROVIDER: &str = "7dd42a49-5329-4832-8dfd-43d979153a88";
const PROCESS_PROVIDER: &str = "22fb2cd6-0e7b-422b-a0c7-2fad1fd0e716";
// A fixed session name lets a new run stop the orphaned session a crashed or
// killed previous run left behind in the kernel.
const TRACE_NAME: &str = "RustNet-ProcessAttribution";
// Microsoft-Windows-Kernel-Process WINEVENT_KEYWORD_PROCESS: process start
// and stop only, not the far noisier thread and image-load events.
const PROCESS_KEYWORD_PROCESS: u64 = 0x10;
const ENTRY_TTL: Duration = Duration::from_secs(60);
const PROCESS_NAME_TTL: Duration = Duration::from_secs(120);
const CLEANUP_INTERVAL: Duration = Duration::from_secs(5);
const CACHE_LOCK: &str = "Windows ETW process cache";

#[derive(Debug, Clone)]
struct TimedProcess {
    pid: u32,
    name: String,
    seen: Instant,
}

#[derive(Debug, Clone)]
struct TimedProcessName {
    name: String,
    seen: Instant,
}

#[derive(Debug)]
struct CacheInner {
    connections: HashMap<ConnectionKey, TimedProcess>,
    process_names: HashMap<u32, TimedProcessName>,
    last_cleanup: Instant,
}

impl Default for CacheInner {
    fn default() -> Self {
        Self {
            connections: HashMap::new(),
            process_names: HashMap::new(),
            last_cleanup: Instant::now(),
        }
    }
}

impl CacheInner {
    fn cleanup_if_due(&mut self, now: Instant) {
        if now.duration_since(self.last_cleanup) < CLEANUP_INTERVAL {
            return;
        }
        self.connections
            .retain(|_, entry| now.duration_since(entry.seen) <= ENTRY_TTL);
        self.process_names
            .retain(|_, entry| now.duration_since(entry.seen) <= PROCESS_NAME_TTL);
        self.last_cleanup = now;
    }
}

#[derive(Debug, Default)]
pub(super) struct EtwProcessCache {
    inner: RwLock<CacheInner>,
}

impl EtwProcessCache {
    pub(super) fn lookup(&self, key: &ConnectionKey) -> Option<(u32, String)> {
        let inner = read_recovering(&self.inner, CACHE_LOCK);
        inner.connections.get(key).and_then(|entry| {
            (entry.seen.elapsed() <= ENTRY_TTL).then(|| (entry.pid, entry.name.clone()))
        })
    }

    fn remember_process_name(&self, pid: u32, name: String) {
        if pid == 0 || name.is_empty() {
            return;
        }

        let now = Instant::now();
        let mut inner = write_recovering(&self.inner, CACHE_LOCK);
        inner.cleanup_if_due(now);
        let name = executable_name(&name);
        // Connections only carry the placeholder name when the pid resolved to
        // one earlier, so most lifecycle events (unrelated processes) skip the
        // full scan.
        let had_placeholder = inner
            .process_names
            .get(&pid)
            .is_some_and(|entry| entry.name == UNKNOWN_PROCESS_NAME);
        inner.process_names.insert(
            pid,
            TimedProcessName {
                name: name.clone(),
                seen: now,
            },
        );
        if had_placeholder {
            for entry in inner.connections.values_mut() {
                if entry.pid == pid && entry.name == UNKNOWN_PROCESS_NAME {
                    entry.name.clone_from(&name);
                }
            }
        }
    }

    fn remember_connection(&self, key: ConnectionKey, pid: u32) {
        if pid == 0 {
            return;
        }

        let now = Instant::now();

        // Send/receive ETW events can arrive for every packet. Once a tuple is
        // attributed, avoid a write lock and allocations until its retention
        // window expires.
        let known_name = {
            let inner = read_recovering(&self.inner, CACHE_LOCK);
            if inner.connections.get(&key).is_some_and(|entry| {
                entry.pid == pid && now.duration_since(entry.seen) <= ENTRY_TTL
            }) {
                return;
            }
            inner
                .process_names
                .get(&pid)
                .map(|entry| entry.name.clone())
        };

        // The OpenProcess/QueryFullProcessImageNameW pair is too slow to run
        // under the write lock; concurrent lookups would stall behind it.
        let resolved_name = known_name.or_else(|| get_process_name_from_pid(pid));

        let mut inner = write_recovering(&self.inner, CACHE_LOCK);
        inner.cleanup_if_due(now);

        let name = resolved_name
            // A lifecycle event may have supplied the name while the lock was
            // released.
            .or_else(|| {
                inner
                    .process_names
                    .get(&pid)
                    .map(|entry| entry.name.clone())
            })
            .unwrap_or_else(|| UNKNOWN_PROCESS_NAME.to_string());

        inner.process_names.insert(
            pid,
            TimedProcessName {
                name: name.clone(),
                seen: now,
            },
        );
        inner.connections.insert(
            key,
            TimedProcess {
                pid,
                name: name.clone(),
                seen: now,
            },
        );

        log::trace!(
            "Windows ETW attribution: {:?} {} -> {} (PID: {}, {})",
            key.protocol,
            key.local_addr,
            key.remote_addr,
            pid,
            name
        );
    }
}

pub(super) struct EtwAttribution {
    // Drop the trace before joining so ProcessTrace is told to return.
    trace: Option<UserTrace>,
    processor: Option<JoinHandle<()>>,
}

impl EtwAttribution {
    pub(super) fn start(cache: Arc<EtwProcessCache>) -> Result<Self> {
        let network_cache = Arc::clone(&cache);
        let network_provider = Provider::by_guid(NETWORK_PROVIDER)
            .add_callback(move |record, schema_locator| {
                process_network_event(record, schema_locator, &network_cache)
            })
            .build();

        let process_cache = cache;
        let process_provider = Provider::by_guid(PROCESS_PROVIDER)
            .any(PROCESS_KEYWORD_PROCESS)
            .add_callback(move |record, schema_locator| {
                process_lifecycle_event(record, schema_locator, &process_cache)
            })
            .build();

        // Sessions outlive their owning process; without this, a crashed run
        // would leak its session until reboot. Failure is fine: it means no
        // orphan exists.
        let _ = stop_trace_by_name(TRACE_NAME);

        let (trace, trace_handle) = UserTrace::new()
            .named(TRACE_NAME.to_string())
            .enable(network_provider)
            .enable(process_provider)
            .start()
            .map_err(|error| anyhow!("failed to start Windows ETW attribution: {error:?}"))?;

        let processor = thread::Builder::new()
            .name("windows-etw".to_string())
            .spawn(move || {
                if let Err(error) = UserTrace::process_from_handle(trace_handle) {
                    log::debug!("Windows ETW processor stopped with an error: {error:?}");
                }
            })
            .map_err(|error| anyhow!("failed to spawn Windows ETW processor: {error}"))?;

        Ok(Self {
            trace: Some(trace),
            processor: Some(processor),
        })
    }
}

impl Drop for EtwAttribution {
    fn drop(&mut self) {
        // UserTrace::drop stops the real-time session, which wakes ProcessTrace.
        drop(self.trace.take());
        if let Some(processor) = self.processor.take()
            && processor.join().is_err()
        {
            log::warn!("Windows ETW processor thread panicked");
        }
    }
}

fn process_network_event(
    record: &EventRecord,
    schema_locator: &SchemaLocator,
    cache: &EtwProcessCache,
) {
    let event_id = record.event_id();
    let (protocol, incoming) = match event_id {
        // TCP IPv4 and IPv6. Receive and accept tuples are oriented from the
        // peer to the local host; the other operations are local-to-remote.
        10 | 12 | 13 | 14 | 16 | 26 | 28 | 29 | 30 | 32 => (Protocol::Tcp, false),
        11 | 15 | 27 | 31 => (Protocol::Tcp, true),
        // UDP IPv4 and IPv6.
        42 | 58 => (Protocol::Udp, false),
        43 | 59 => (Protocol::Udp, true),
        _ => return,
    };

    let Ok(schema) = schema_locator.event_schema(record) else {
        return;
    };
    let parser = Parser::create(record, &schema);
    let (Ok(pid), Ok(source_ip), Ok(destination_ip), Ok(source_port), Ok(destination_port)) = (
        parser.try_parse::<u32>("PID"),
        parser.try_parse::<IpAddr>("saddr"),
        parser.try_parse::<IpAddr>("daddr"),
        parser.try_parse::<u16>("sport"),
        parser.try_parse::<u16>("dport"),
    ) else {
        return;
    };

    // ETW stores the MOF "Port" fields in network byte order.
    let source = SocketAddr::new(source_ip, u16::from_be(source_port));
    let destination = SocketAddr::new(destination_ip, u16::from_be(destination_port));
    let (local_addr, remote_addr) = if incoming {
        (destination, source)
    } else {
        (source, destination)
    };

    cache.remember_connection(
        ConnectionKey {
            protocol,
            local_addr,
            remote_addr,
        },
        pid,
    );
}

fn process_lifecycle_event(
    record: &EventRecord,
    schema_locator: &SchemaLocator,
    cache: &EtwProcessCache,
) {
    // 1 = ProcessStart, 2 = ProcessStop. Other events on this provider (image
    // load/unload in particular) also carry ProcessID + ImageName, but there
    // ImageName is the loaded DLL, which must not become the process name.
    if !matches!(record.event_id(), 1 | 2) {
        return;
    }

    let Ok(schema) = schema_locator.event_schema(record) else {
        return;
    };
    let parser = Parser::create(record, &schema);

    let pid = parser
        .try_parse::<u32>("ProcessID")
        .or_else(|_| parser.try_parse::<u32>("ProcessId"));
    let image_name = parser
        .try_parse::<String>("ImageName")
        .or_else(|_| parser.try_parse::<String>("ImageFileName"));

    if let (Ok(pid), Ok(image_name)) = (pid, image_name) {
        cache.remember_process_name(pid, image_name);
    }
}

fn executable_name(path: &str) -> String {
    path.trim_end_matches('\0')
        .rsplit(['\\', '/'])
        .next()
        .unwrap_or(path)
        .to_string()
}
```

**Como importar (Go).** Não há biblioteca ETW madura em `x/sys/windows`. Opções: (1) chamar direto
`StartTraceW`/`EnableTraceEx2`/`OpenTraceW`/`ProcessTrace` da `advapi32.dll` (grande: estruturas
`EVENT_TRACE_PROPERTIES`, callback com `windows.NewCallback`, e decodificação das propriedades com
`TdhGetEventInformation` da `tdh.dll`); (2) a biblioteca `github.com/bi-zone/etw` (MIT — verificar) ou
`github.com/0xrawsec/golang-etw` (conferir a licença antes; se for GPL, não usar). Para o Patrimônio, recomendo **não** portar ETW agora:
o IP Helper a cada 2–5 s cobre quase tudo que importa num MSP (programas residentes). Se um dia for preciso
"pegar o que abriu e fechou", use o desenho acima: sessão com nome fixo, parar a órfã antes, provedores por GUID,
IDs de evento listados, TTL de 60 s.

**Esforço:** grande (ETW em Go do zero); pequeno se só reaproveitar a ideia de TTL/orientação dos eventos.

### 3. Achados passivos (findings.rs)

**O que faz e como faz.** Motor de diagnósticos que olha as conexões e contadores e produz uma lista de
"achados" com gravidade (`error`, `warning`, `healthy`, `muted`), resumo, janela de tempo e até 32 exemplos.
Nunca guarda senha nem conteúdo. Os 12 detectores e os limites usados:

| Achado | Regra (resumo) |
|---|---|
| `tcp_handshakes` | Por destino: RST → erro; SYN sem resposta → aviso; captura incompleta → "evidência incompleta" |
| `tcp_flow_quality` | Janela zero (≥5 → erro); retransmissão (fast >0, ≥10, ou ≥5 com ≥2% dos pacotes; ≥10% com ≥20 pacotes → erro); fora de ordem ≥10; MSS < 1200 (fora de loopback) → aviso |
| `resets_and_icmp` | RST enviados/recebidos e erros ICMP (Packet Too Big, Prohibited, Port Unreachable) |
| `interface_drops` | Drops/erros RX/TX por placa (erro se houver erros, aviso se só drops) |
| `dns_replies` | Timeouts, SERVFAIL/REFUSED → erro; lento → aviso |
| `dns_nxdomain_burst` | NXDOMAIN ≥25, ou ≥10 e ≥25% das consultas → aviso, lista os nomes mais falhos |
| `tls_health` | Alerta TLS fatal → erro; SSL 3.0 → erro; TLS 1.0/1.1 → aviso |
| `http_errors` | HTTP em texto puro 5xx → erro, 4xx → aviso |
| `lan_and_dhcp` | DHCP NAK/DECLINE → erro; **IP trocou de MAC** → aviso (erro se o IP é o gateway) |
| `tunnel_health` | WireGuard/OpenVPN com ≥3 pacotes enviados e 0 recebidos → aviso |
| `cleartext_protocols` | HTTP Basic sem TLS, login FTP, SNMP v1/v2c → aviso |
| `capture_quality` | Erro/drops da captura; metade ou mais dos fluxos TCP sem handshake → nota |

**Entradas:** `FindingsInput` (conexões, tentativas TCP, eventos de rede, DNS, contadores de interface, trocas de
vizinho, janela). **Saídas:** `FindingsReport { summary {errors, warnings}, entries[] }`, ordenado por gravidade.

**Dependências:** só tipos internos do `rustnet-core` (Connection, DnsAnalyticsSnapshot, etc.), que dependem da
captura de pacotes. Para nós, o valor está nas **regras e limites** e no formato do relatório, não no código.

**Código original (literal, sem os testes):**

```rust
// Origem: https://github.com/domcyrus/rustnet/blob/695a517db47db23c260f76883e63f88ba54c6f56/crates/rustnet-core/src/network/findings.rs#L1-L1013 — Copyright Marco Cadetg (domcyrus) e contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt)
//! Shared passive diagnostic findings engine.
//!
//! Evaluates bounded, evidence-first findings from `rustnet-core` snapshots.
//! Findings describe observed wire behavior, never causal verdicts, and never
//! retain credentials or application payloads.

use std::collections::{HashMap, HashSet};
use std::net::SocketAddr;
use std::time::SystemTime;

use crate::network::dns_analytics::{DnsAnalyticsSnapshot, DnsHealth, DnsIssueKind};
use crate::network::interface_stats::InterfaceErrorCounts;
use crate::network::neighbors::NeighborChange;
use crate::network::tcp_attempts::TcpAttemptSnapshot;
use crate::network::time_window::TimeWindow;
use crate::network::types::{
    ApplicationProtocol, Connection, ConnectionKey, DhcpMessageType, NetworkEventKind,
    NetworkEventSnapshot, OpenVpnPacketType, Protocol, SnmpVersion, TlsAlertLevel, TlsInfo,
    TlsVersion, WireGuardPacketType,
};

const MAX_OBSERVATIONS: usize = 32;
const LOW_MSS_THRESHOLD: u16 = 1200;
const RETRANSMIT_WARN_COUNT: u64 = 5;
const RETRANSMIT_HIGH_COUNT: u64 = 10;
const OUT_OF_ORDER_WARN_COUNT: u64 = 10;
const ZERO_WINDOW_ERROR_COUNT: u64 = 5;
const NXDOMAIN_BURST_MIN_COUNT: usize = 10;
const NXDOMAIN_BURST_HIGH_COUNT: usize = 25;
const NXDOMAIN_BURST_PERCENT: usize = 25;
const TUNNEL_UNANSWERED_PACKETS: u64 = 3;
const MIDSTREAM_MIN_TCP_FLOWS: usize = 5;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum FindingSeverity {
    Error,
    Warning,
    Healthy,
    Muted,
}

impl FindingSeverity {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Error => "error",
            Self::Warning => "warning",
            Self::Healthy => "healthy",
            Self::Muted => "muted",
        }
    }

    pub const fn is_attention(self) -> bool {
        matches!(self, Self::Error | Self::Warning)
    }

    pub const fn observed(error: bool, warning: bool) -> Self {
        if error {
            Self::Error
        } else if warning {
            Self::Warning
        } else {
            Self::Muted
        }
    }

    fn escalate(&mut self, other: Self) {
        if other < *self {
            *self = other;
        }
    }

    const fn sort_rank(self) -> u8 {
        match self {
            Self::Error => 0,
            Self::Warning => 1,
            Self::Healthy | Self::Muted => 2,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum FindingCategory {
    Tcp,
    Path,
    NameAndAddress,
    Application,
    Tunnel,
    Security,
    HostAndCapture,
}

impl FindingCategory {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Tcp => "tcp",
            Self::Path => "path",
            Self::NameAndAddress => "name_and_address",
            Self::Application => "application",
            Self::Tunnel => "tunnel",
            Self::Security => "security",
            Self::HostAndCapture => "host_and_capture",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum FindingId {
    TcpHandshakes,
    TcpFlowQuality,
    ResetsAndIcmp,
    InterfaceDrops,
    DnsReplies,
    DnsNxdomainBurst,
    TlsHealth,
    HttpErrors,
    LanAndDhcp,
    TunnelHealth,
    CleartextProtocols,
    CaptureQuality,
}

struct FindingSpec {
    id: &'static str,
    title: &'static str,
    category: FindingCategory,
    hint: &'static str,
}

impl FindingId {
    const fn spec(self) -> FindingSpec {
        use FindingCategory as Cat;
        match self {
            Self::TcpHandshakes => FindingSpec {
                id: "tcp_handshakes",
                title: "TCP handshakes",
                category: Cat::Tcp,
                hint: "Resets often come from closed ports or middleboxes; unanswered SYNs can also reflect silent drops, routing issues, or capture gaps.",
            },
            Self::TcpFlowQuality => FindingSpec {
                id: "tcp_flow_quality",
                title: "TCP flow quality",
                category: Cat::Tcp,
                hint: "Inspect affected flows in Details for receive window, RTT, and retransmits; low MSS or repeated retransmits can signal MTU clamping or congestion.",
            },
            Self::ResetsAndIcmp => FindingSpec {
                id: "resets_and_icmp",
                title: "Resets and ICMP",
                category: Cat::Path,
                hint: "ICMP Packet Too Big points to path MTU limits; Administratively Prohibited or Port Unreachable indicates peer or router rejection.",
            },
            Self::InterfaceDrops => FindingSpec {
                id: "interface_drops",
                title: "Interface drops",
                category: Cat::HostAndCapture,
                hint: "OS interface drops/errors occur below the application layer; check NIC ring buffers, link errors, or saturation.",
            },
            Self::DnsReplies => FindingSpec {
                id: "dns_replies",
                title: "DNS replies",
                category: Cat::NameAndAddress,
                hint: "Timeouts or SERVFAIL/REFUSED point to unreachable or failing upstream resolvers; compare per-resolver latency and error counts.",
            },
            Self::DnsNxdomainBurst => FindingSpec {
                id: "dns_nxdomain_burst",
                title: "DNS NXDOMAIN bursts",
                category: Cat::NameAndAddress,
                hint: "High NXDOMAIN volume often comes from misconfigured search domains, stale service-discovery names, or client retry loops.",
            },
            Self::TlsHealth => FindingSpec {
                id: "tls_health",
                title: "TLS alerts & legacy versions",
                category: Cat::Application,
                hint: "Unencrypted TLS alerts pinpoint certificate, SNI, or version mismatches; upgrade legacy SSL 3.0 / TLS 1.0 / 1.1 endpoints.",
            },
            Self::HttpErrors => FindingSpec {
                id: "http_errors",
                title: "HTTP error responses",
                category: Cat::Application,
                hint: "Plaintext HTTP 5xx indicates upstream server errors; 4xx spikes typically indicate missing routes, bad requests, or rejected auth.",
            },
            Self::LanAndDhcp => FindingSpec {
                id: "lan_and_dhcp",
                title: "LAN & DHCP anomalies",
                category: Cat::NameAndAddress,
                hint: "DHCP NAK/DECLINE signals lease rejection or IP conflicts; IP-to-MAC changes can reflect failover, proxy ARP, duplicate IPs, or ARP spoofing.",
            },
            Self::TunnelHealth => FindingSpec {
                id: "tunnel_health",
                title: "VPN tunnel handshakes",
                category: Cat::Tunnel,
                hint: "Repeated unanswered WireGuard or OpenVPN handshakes usually indicate UDP filtering, stale endpoints, or mismatched keys.",
            },
            Self::CleartextProtocols => FindingSpec {
                id: "cleartext_protocols",
                title: "Cleartext & legacy protocols",
                category: Cat::Security,
                hint: "Plaintext credentials or legacy management traffic were observed; migrate the owning process to TLS, SFTP/FTPS, or SNMPv3.",
            },
            Self::CaptureQuality => FindingSpec {
                id: "capture_quality",
                title: "Capture quality",
                category: Cat::HostAndCapture,
                hint: "Dropped packets or mid-stream connections limit passive visibility; check capture buffers or filters before trusting missing-reply findings.",
            },
        }
    }

    pub const fn as_str(self) -> &'static str {
        self.spec().id
    }
    pub const fn title(self) -> &'static str {
        self.spec().title
    }
    pub const fn category(self) -> FindingCategory {
        self.spec().category
    }
    pub const fn hint(self) -> &'static str {
        self.spec().hint
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ConnectionRef {
    pub key: ConnectionKey,
    pub created_at: SystemTime,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FindingObservation {
    pub severity: FindingSeverity,
    pub subject: String,
    pub detail: String,
    pub process_name: Option<String>,
    pub pid: Option<u32>,
    pub remote_addr: Option<SocketAddr>,
    pub connection: Option<ConnectionRef>,
}

impl FindingObservation {
    fn note(
        severity: FindingSeverity,
        subject: impl Into<String>,
        detail: impl Into<String>,
    ) -> Self {
        Self {
            severity,
            subject: subject.into(),
            detail: detail.into(),
            process_name: None,
            pid: None,
            remote_addr: None,
            connection: None,
        }
    }

    fn for_conn(severity: FindingSeverity, conn: &Connection, detail: impl Into<String>) -> Self {
        let subject = match conn.authoritative_hostname() {
            Some(host) => format!("{host} ({})", conn.remote_addr),
            None => conn.remote_addr.to_string(),
        };
        Self {
            severity,
            subject,
            detail: detail.into(),
            process_name: conn.process_name.clone(),
            pid: conn.pid,
            remote_addr: Some(conn.remote_addr),
            connection: Some(ConnectionRef {
                key: ConnectionKey::from_connection(conn),
                created_at: conn.created_at,
            }),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FindingEntry {
    pub id: FindingId,
    pub severity: FindingSeverity,
    pub summary: String,
    pub window_label: &'static str,
    pub affected_count: usize,
    pub observations: Vec<FindingObservation>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct FindingsSummary {
    pub errors: usize,
    pub warnings: usize,
}

impl FindingsSummary {
    pub const fn attention_count(self) -> usize {
        self.errors + self.warnings
    }
}

#[derive(Debug, Clone, Default)]
pub struct FindingsReport {
    pub summary: FindingsSummary,
    pub entries: Vec<FindingEntry>,
}

pub struct FindingsInput<'a> {
    pub connections: &'a [Connection],
    pub tcp_attempts: &'a TcpAttemptSnapshot,
    pub network_events: &'a NetworkEventSnapshot,
    pub dns: &'a DnsAnalyticsSnapshot,
    pub interfaces: &'a HashMap<String, InterfaceErrorCounts>,
    pub interfaces_since_clear: bool,
    pub neighbor_changes: &'a [NeighborChange],
    pub window: TimeWindow,
    pub capture_error: Option<&'a str>,
    pub capture_drops: u64,
    pub interface_drops: u64,
    pub queue_drops: u64,
}

struct FindingAcc {
    id: FindingId,
    severity: FindingSeverity,
    affected_count: usize,
    observations: Vec<FindingObservation>,
}

impl FindingAcc {
    fn new(id: FindingId) -> Self {
        Self {
            id,
            severity: FindingSeverity::Muted,
            affected_count: 0,
            observations: Vec::new(),
        }
    }

    /// Count every match, but build only the examples that will be retained.
    fn record(
        &mut self,
        severity: FindingSeverity,
        build: impl FnOnce(FindingSeverity) -> FindingObservation,
    ) {
        self.severity.escalate(severity);
        self.affected_count += 1;
        if self.observations.len() < MAX_OBSERVATIONS {
            self.observations.push(build(severity));
        }
    }

    fn record_connection<S: Into<String>>(
        &mut self,
        severity: FindingSeverity,
        conn: &Connection,
        detail: impl FnOnce() -> S,
    ) {
        self.record(severity, |severity| {
            FindingObservation::for_conn(severity, conn, detail())
        });
    }

    fn finish(self, summary: impl Into<String>, window_label: &'static str) -> FindingEntry {
        FindingEntry {
            id: self.id,
            severity: self.severity,
            summary: summary.into(),
            window_label,
            affected_count: self.affected_count,
            observations: self.observations,
        }
    }
}

/// Evaluate all core and extended passive diagnostic detectors.
pub fn evaluate_findings(input: &FindingsInput<'_>) -> FindingsReport {
    let mut entries = vec![
        eval_tcp_handshakes(input),
        eval_resets_and_icmp(input),
        eval_interface_drops(input),
        eval_dns_replies(input),
        eval_capture_quality(input),
    ];
    entries.extend(evaluate_extended_findings(
        input.connections,
        input.dns,
        input.neighbor_changes,
    ));
    entries.sort_by_key(|e| e.severity.sort_rank());

    let mut summary = FindingsSummary::default();
    for entry in &entries {
        match entry.severity {
            FindingSeverity::Error => summary.errors += 1,
            FindingSeverity::Warning => summary.warnings += 1,
            FindingSeverity::Healthy | FindingSeverity::Muted => {}
        }
    }
    FindingsReport { summary, entries }
}

/// Single-pass evaluation of extended passive detectors (TCP flow quality,
/// TLS, HTTP, DNS NXDOMAIN bursts, LAN/DHCP, VPN tunnels, cleartext hygiene).
pub fn evaluate_extended_findings(
    connections: &[Connection],
    dns: &DnsAnalyticsSnapshot,
    neighbor_changes: &[NeighborChange],
) -> Vec<FindingEntry> {
    let mut tcp_flow = FindingAcc::new(FindingId::TcpFlowQuality);
    let mut tls = FindingAcc::new(FindingId::TlsHealth);
    let mut http = FindingAcc::new(FindingId::HttpErrors);
    let mut lan = FindingAcc::new(FindingId::LanAndDhcp);
    let mut tunnel = FindingAcc::new(FindingId::TunnelHealth);
    let mut cleartext = FindingAcc::new(FindingId::CleartextProtocols);

    let (mut zw_flows, mut loss_flows, mut low_mss_flows) = (0usize, 0usize, 0usize);
    let (mut tls_alerts, mut tls_legacy) = (0usize, 0usize);
    let (mut http_4xx, mut http_5xx) = (0usize, 0usize);
    let mut dhcp_errors = 0usize;
    let mut gateway_ips = HashSet::new();

    for conn in connections.iter().filter(|conn| !conn.is_historic) {
        if conn.remote_is_gateway {
            gateway_ips.insert(conn.remote_addr.ip());
        }
        inspect_tcp_flow(
            conn,
            &mut tcp_flow,
            &mut zw_flows,
            &mut loss_flows,
            &mut low_mss_flows,
        );
        if let Some(t) = tls_info_of(conn) {
            inspect_tls(conn, t, &mut tls, &mut tls_alerts, &mut tls_legacy);
        }
        let Some(app) = conn.dpi_info.as_ref().map(|d| &d.application) else {
            continue;
        };
        match app {
            ApplicationProtocol::Http(h) => {
                if let Some(code) = h.status_code.filter(|&c| c >= 400) {
                    let sev = if code >= 500 {
                        http_5xx += 1;
                        FindingSeverity::Error
                    } else {
                        http_4xx += 1;
                        FindingSeverity::Warning
                    };
                    http.record_connection(sev, conn, || match (&h.method, &h.path) {
                        (Some(m), Some(p)) => {
                            let short: String = p.chars().take(48).collect();
                            format!("HTTP {code} ({m} {short})")
                        }
                        (Some(m), None) => format!("HTTP {code} ({m})"),
                        _ => format!("HTTP {code}"),
                    });
                }
                if h.has_basic_auth {
                    cleartext.record_connection(
                        FindingSeverity::Warning,
                        conn,
                        || "HTTP Basic authorization over plaintext",
                    );
                }
            }
            ApplicationProtocol::Dhcp(d)
                if matches!(
                    d.message_type,
                    DhcpMessageType::Nak | DhcpMessageType::Decline
                ) =>
            {
                dhcp_errors += 1;
                lan.record_connection(FindingSeverity::Error, conn, || {
                    let host = d
                        .hostname
                        .as_deref()
                        .map(|h| format!(" ({h})"))
                        .unwrap_or_default();
                    format!("DHCP {} observed{host}", d.message_type)
                });
            }
            ApplicationProtocol::WireGuard(wg)
                if wg.packet_type == WireGuardPacketType::HandshakeInitiation
                    && conn.packets_sent >= TUNNEL_UNANSWERED_PACKETS
                    && conn.packets_received == 0 =>
            {
                tunnel.record_connection(FindingSeverity::Warning, conn, || {
                    format!(
                        "WireGuard handshake unanswered ({} sent, 0 received)",
                        conn.packets_sent
                    )
                });
            }
            ApplicationProtocol::OpenVpn(ovpn)
                if matches!(
                    ovpn.packet_type,
                    OpenVpnPacketType::ControlHardResetClientV2
                        | OpenVpnPacketType::ControlHardResetClientV3
                ) && conn.packets_sent >= TUNNEL_UNANSWERED_PACKETS
                    && conn.packets_received == 0 =>
            {
                tunnel.record_connection(FindingSeverity::Warning, conn, || {
                    format!(
                        "OpenVPN reset unanswered ({} sent, 0 received)",
                        conn.packets_sent
                    )
                });
            }
            ApplicationProtocol::Ftp(f)
                if f.username.is_some() || f.command.as_deref() == Some("PASS") =>
            {
                cleartext.record_connection(
                    FindingSeverity::Warning,
                    conn,
                    || "FTP cleartext login sequence",
                );
            }
            ApplicationProtocol::Snmp(s)
                if matches!(s.version, SnmpVersion::V1 | SnmpVersion::V2c) =>
            {
                cleartext.record_connection(
                    FindingSeverity::Warning,
                    conn,
                    || "SNMP v1/v2c plaintext community protocol",
                );
            }
            _ => {}
        }
    }

    for change in neighbor_changes {
        let is_gw = gateway_ips.contains(&change.ip);
        let sev = if is_gw {
            FindingSeverity::Error
        } else {
            FindingSeverity::Warning
        };
        lan.record(sev, |sev| {
            let subject = if is_gw {
                format!("{} (gateway)", change.ip)
            } else {
                change.ip.to_string()
            };
            FindingObservation::note(
                sev,
                subject,
                format!(
                    "MAC changed {} -> {}",
                    change.previous_mac, change.current_mac
                ),
            )
        });
    }

    let tcp_summary = join_counts(&[
        (zw_flows, "zero-window"),
        (loss_flows, "loss/reordering"),
        (low_mss_flows, "low-MSS"),
    ]);
    let tls_summary = join_counts(&[(tls_alerts, "TLS alerts"), (tls_legacy, "legacy TLS/SSL")]);
    let http_summary = format!(
        "{} plaintext error flows",
        join_counts(&[(http_5xx, "5xx"), (http_4xx, "4xx")])
    );
    let lan_summary = join_counts(&[
        (dhcp_errors, "DHCP NAK/DECLINE"),
        (neighbor_changes.len(), "IP-to-MAC changes"),
    ]);
    let tunnel_summary = format!("{} unanswered VPN handshake flows", tunnel.affected_count);
    let clear_summary = format!(
        "{} cleartext auth or legacy flows",
        cleartext.affected_count
    );

    let mut entries: Vec<FindingEntry> = [
        tcp_flow.finish(tcp_summary, "active"),
        tls.finish(tls_summary, "active"),
        http.finish(http_summary, "active"),
        eval_dns_nxdomain_burst(dns),
        lan.finish(lan_summary, "session"),
        tunnel.finish(tunnel_summary, "active"),
        cleartext.finish(clear_summary, "active"),
    ]
    .into_iter()
    .filter(|e| e.severity.is_attention())
    .collect();
    entries.sort_by_key(|e| e.severity.sort_rank());
    entries
}

fn join_counts(items: &[(usize, &str)]) -> String {
    items
        .iter()
        .filter(|(n, _)| *n > 0)
        .map(|(n, label)| format!("{n} {label}"))
        .collect::<Vec<_>>()
        .join(" · ")
}

fn tls_info_of(conn: &Connection) -> Option<&TlsInfo> {
    match &conn.dpi_info.as_ref()?.application {
        ApplicationProtocol::Https(h) => h.tls_info.as_ref(),
        ApplicationProtocol::MySql(m) => m.tls_info.as_ref(),
        ApplicationProtocol::PostgreSql(p) => p.tls_info.as_ref(),
        ApplicationProtocol::Quic(q) => q.tls_info.as_ref(),
        _ => None,
    }
}

fn inspect_tcp_flow(
    conn: &Connection,
    acc: &mut FindingAcc,
    zw_flows: &mut usize,
    loss_flows: &mut usize,
    low_mss_flows: &mut usize,
) {
    if conn.protocol != Protocol::Tcp {
        return;
    }
    let Some(tcp) = conn.tcp_analytics.as_ref() else {
        return;
    };
    let mut sev = FindingSeverity::Muted;

    let zw = tcp
        .zero_window_in_count
        .saturating_add(tcp.zero_window_out_count);
    if zw > 0 {
        *zw_flows += 1;
        sev.escalate(FindingSeverity::observed(
            zw >= ZERO_WINDOW_ERROR_COUNT,
            true,
        ));
    }

    let high_retrans = tcp.fast_retransmit_count > 0
        || tcp.retransmit_count >= RETRANSMIT_HIGH_COUNT
        || (tcp.retransmit_count >= RETRANSMIT_WARN_COUNT
            && tcp
                .retransmit_count
                .saturating_mul(100)
                .checked_div(conn.packets_sent)
                .unwrap_or(0)
                >= 2);
    let high_ooo = tcp.out_of_order_count >= OUT_OF_ORDER_WARN_COUNT;
    if high_retrans || high_ooo {
        *loss_flows += 1;
        let severe = conn.packets_sent >= 20
            && tcp.retransmit_count.saturating_mul(100) / conn.packets_sent >= 10;
        sev.escalate(FindingSeverity::observed(severe, true));
    }

    let loopback = conn.local_addr.ip().is_loopback() && conn.remote_addr.ip().is_loopback();
    let low_mss = [tcp.mss_out, tcp.mss_in]
        .into_iter()
        .flatten()
        .filter(|&m| !loopback && m > 0 && m < LOW_MSS_THRESHOLD)
        .min();
    if low_mss.is_some() {
        *low_mss_flows += 1;
        sev.escalate(FindingSeverity::Warning);
    }

    if sev.is_attention() {
        acc.record_connection(sev, conn, || {
            let mut reasons = Vec::new();
            if zw > 0 {
                reasons.push(format!(
                    "zero window ({} peer / {} local)",
                    tcp.zero_window_in_count, tcp.zero_window_out_count
                ));
            }
            if high_retrans || high_ooo {
                if tcp.retransmit_count > 0 {
                    reasons.push(format!("{} retransmits", tcp.retransmit_count));
                }
                if tcp.fast_retransmit_count > 0 {
                    reasons.push(format!("{} fast retransmits", tcp.fast_retransmit_count));
                }
                if high_ooo {
                    reasons.push(format!("{} out-of-order", tcp.out_of_order_count));
                }
            }
            if let Some(mss) = low_mss {
                reasons.push(format!("low MSS {mss} B"));
            }
            reasons.join(" · ")
        });
    }
}

fn inspect_tls(
    conn: &Connection,
    tls: &TlsInfo,
    acc: &mut FindingAcc,
    alerts: &mut usize,
    legacy: &mut usize,
) {
    let alert = tls.alert.filter(|a| a.description != 0);
    let legacy_version = tls.version.filter(|v| v.is_legacy());
    let mut sev = FindingSeverity::Muted;

    if let Some(alert) = alert {
        *alerts += 1;
        sev.escalate(FindingSeverity::observed(
            alert.level == TlsAlertLevel::Fatal,
            true,
        ));
    }
    if let Some(version) = legacy_version {
        *legacy += 1;
        sev.escalate(FindingSeverity::observed(
            version == TlsVersion::Ssl30,
            true,
        ));
    }
    if sev.is_attention() {
        acc.record_connection(sev, conn, || {
            let mut reasons = Vec::new();
            if let Some(alert) = alert {
                reasons.push(format!("TLS alert: {alert}"));
            }
            if let Some(version) = legacy_version {
                reasons.push(format!("deprecated {version}"));
            }
            reasons.join(" · ")
        });
    }
}

fn eval_dns_nxdomain_burst(dns: &DnsAnalyticsSnapshot) -> FindingEntry {
    let ratio = dns
        .nxdomain
        .saturating_mul(100)
        .checked_div(dns.lookups)
        .unwrap_or(0);
    let triggered = dns.nxdomain >= NXDOMAIN_BURST_HIGH_COUNT
        || (dns.nxdomain >= NXDOMAIN_BURST_MIN_COUNT && ratio >= NXDOMAIN_BURST_PERCENT);
    let mut acc = FindingAcc::new(FindingId::DnsNxdomainBurst);
    if triggered {
        acc.severity = FindingSeverity::Warning;
        let mut offenders: Vec<_> = dns.questions.iter().filter(|q| q.nxdomain > 0).collect();
        offenders.sort_by(|a, b| {
            b.nxdomain
                .cmp(&a.nxdomain)
                .then_with(|| a.name.cmp(&b.name))
        });
        for q in offenders {
            acc.record(FindingSeverity::Warning, |severity| {
                FindingObservation::note(
                    severity,
                    q.name.clone(),
                    format!("{} NXDOMAIN / {} lookups", q.nxdomain, q.lookups),
                )
            });
        }
        acc.affected_count = dns.nxdomain;
    }
    acc.finish(
        format!(
            "{} NXDOMAIN ({ratio}% of {} lookups)",
            dns.nxdomain, dns.lookups
        ),
        dns.window_label(),
    )
}

/// Interpret the observed outbound TCP attempts, including gaps in capture coverage.
pub fn tcp_handshake_status(
    snapshot: &TcpAttemptSnapshot,
    capture_incomplete: bool,
) -> (&'static str, FindingSeverity) {
    let c = &snapshot.total;
    if capture_incomplete || snapshot.omitted > 0 {
        ("incomplete evidence", FindingSeverity::Warning)
    } else if c.reset > 0 {
        ("degraded", FindingSeverity::Error)
    } else if c.no_handshake > 0 {
        ("degraded", FindingSeverity::Warning)
    } else if c.recovered_anomalies > 0 {
        ("recovered anomalies", FindingSeverity::Warning)
    } else if c.superseded > 0 {
        ("incomplete evidence", FindingSeverity::Warning)
    } else if snapshot.pending > 0 {
        ("checking", FindingSeverity::Muted)
    } else if c.established > 0 {
        ("healthy", FindingSeverity::Healthy)
    } else {
        ("not observed", FindingSeverity::Muted)
    }
}

pub fn dns_health_status(
    health: DnsHealth,
    capture_failed: bool,
) -> (&'static str, FindingSeverity) {
    if capture_failed {
        return ("unknown (capture stopped)", FindingSeverity::Warning);
    }
    match health {
        DnsHealth::NotObserved => ("not observed", FindingSeverity::Muted),
        DnsHealth::Checking => ("checking", FindingSeverity::Muted),
        DnsHealth::Responsive => ("responsive", FindingSeverity::Healthy),
        DnsHealth::Degraded => ("degraded", FindingSeverity::Warning),
        DnsHealth::Failing => ("failing", FindingSeverity::Error),
        DnsHealth::NoReplies => ("no replies", FindingSeverity::Error),
    }
}

fn eval_tcp_handshakes(input: &FindingsInput<'_>) -> FindingEntry {
    let snap = input.tcp_attempts;
    let c = &snap.total;
    let incomplete = input.capture_error.is_some()
        || input.capture_drops > 0
        || input.interface_drops > 0
        || input.queue_drops > 0;

    let mut acc = FindingAcc::new(FindingId::TcpHandshakes);
    for (&addr, counts) in &snap.destinations {
        if !counts.is_affected() {
            continue;
        }
        acc.record(
            FindingSeverity::observed(counts.reset > 0, true),
            |severity| {
                let mut obs = FindingObservation::note(
                    severity,
                    addr.to_string(),
                    format!(
                        "{}/{} reset or incomplete, {} anomalous, {} SYN retries",
                        counts.reset + counts.no_handshake,
                        counts.completed,
                        counts.anomalous,
                        counts.syn_retries,
                    ),
                );
                obs.remote_addr = Some(addr);
                obs
            },
        );
    }

    acc.severity = tcp_handshake_status(snap, incomplete).1;
    let summary = if c.completed == 0 && snap.pending == 0 {
        "No outbound TCP handshakes observed".to_string()
    } else {
        format!(
            "{}/{} reset or incomplete, {} anomalous ({} pending)",
            c.reset + c.no_handshake,
            c.completed,
            c.anomalous,
            snap.pending
        )
    };
    acc.finish(summary, "5m")
}

fn eval_resets_and_icmp(input: &FindingsInput<'_>) -> FindingEntry {
    let resets = input
        .network_events
        .selected
        .get(NetworkEventKind::TcpReset);
    let mut icmp = 0u64;
    let mut acc = FindingAcc::new(FindingId::ResetsAndIcmp);
    for (kind, counts) in input.network_events.selected.observed() {
        if kind != NetworkEventKind::TcpReset {
            icmp = icmp.saturating_add(counts.sent + counts.received);
        }
        acc.record(FindingSeverity::Warning, |severity| {
            FindingObservation::note(
                severity,
                kind.to_string(),
                format!("sent {} / received {}", counts.sent, counts.received),
            )
        });
    }
    acc.finish(
        format!(
            "RST {} sent / {} received · {icmp} ICMP errors",
            resets.sent, resets.received
        ),
        input
            .window
            .label_since_clear(input.network_events.since_clear),
    )
}

fn eval_interface_drops(input: &FindingsInput<'_>) -> FindingEntry {
    let mut acc = FindingAcc::new(FindingId::InterfaceDrops);
    if !input.interfaces.is_empty() {
        acc.severity = FindingSeverity::Healthy;
    }
    let (mut drops, mut errors) = (0u64, 0u64);
    let mut names: Vec<_> = input.interfaces.keys().collect();
    names.sort_unstable();
    for name in names {
        let c = &input.interfaces[name];
        let (d, e) = (c.rx_dropped + c.tx_dropped, c.rx_errors + c.tx_errors);
        drops += d;
        errors += e;
        if d > 0 || e > 0 {
            acc.record(FindingSeverity::observed(e > 0, d > 0), |severity| {
                FindingObservation::note(
                    severity,
                    name.clone(),
                    format!(
                        "RX/TX drops {}/{} · errors {}/{}",
                        c.rx_dropped, c.tx_dropped, c.rx_errors, c.tx_errors
                    ),
                )
            });
        }
    }
    let summary = if input.interfaces.is_empty() {
        "Waiting for interface statistics".to_string()
    } else if errors > 0 {
        format!("{drops} drops · {errors} errors observed")
    } else {
        format!("{drops} drops observed")
    };
    acc.finish(
        summary,
        input.window.label_since_clear(input.interfaces_since_clear),
    )
}

fn eval_dns_replies(input: &FindingsInput<'_>) -> FindingEntry {
    let dns = input.dns;
    let mut acc = FindingAcc::new(FindingId::DnsReplies);
    for issue in &dns.recent_issues {
        let sev = FindingSeverity::observed(issue.kind != DnsIssueKind::Slow, true);
        acc.record(sev, |severity| {
            let mut obs = FindingObservation::note(
                severity,
                issue
                    .query_name
                    .clone()
                    .unwrap_or_else(|| issue.resolver.to_string()),
                format!("{} via {}", issue.kind.label(), issue.resolver),
            );
            obs.remote_addr = Some(issue.resolver);
            obs
        });
    }
    acc.severity = if dns.failures > 0 {
        FindingSeverity::Error
    } else {
        dns_health_status(dns.health, input.capture_error.is_some()).1
    };
    acc.affected_count = dns.failures + dns.slow_responses;
    acc.finish(
        format!(
            "{} replies · {} timeouts · {} error replies",
            dns.answered,
            dns.timeouts,
            dns.failures.saturating_sub(dns.timeouts),
        ),
        dns.window_label(),
    )
}

fn eval_capture_quality(input: &FindingsInput<'_>) -> FindingEntry {
    let reported = input.capture_drops.saturating_add(input.interface_drops);
    let mut acc = FindingAcc::new(FindingId::CaptureQuality);
    acc.severity = FindingSeverity::Healthy;
    if let Some(error) = input.capture_error {
        acc.record(FindingSeverity::Error, |severity| {
            FindingObservation::note(severity, "Capture error", error)
        });
    }
    for (label, count) in [
        ("Capture backend drops", input.capture_drops),
        ("Interface-reported drops", input.interface_drops),
        ("Processing queue drops", input.queue_drops),
    ] {
        if count > 0 {
            acc.record(FindingSeverity::Warning, |severity| {
                FindingObservation::note(severity, label, format!("{count} packets dropped"))
            });
        }
    }
    let mut tcp_total = 0usize;
    let mut tcp_mid = 0;
    for conn in input
        .connections
        .iter()
        .filter(|c| !c.is_historic && c.protocol == Protocol::Tcp)
    {
        tcp_total += 1;
        tcp_mid += usize::from(conn.connection_direction.is_none());
    }
    if tcp_total >= MIDSTREAM_MIN_TCP_FLOWS && tcp_mid * 2 >= tcp_total {
        acc.observations.push(FindingObservation::note(
            FindingSeverity::Muted,
            "Mid-stream TCP connections",
            format!("{tcp_mid}/{tcp_total} TCP flows observed without initial handshake"),
        ));
    }
    let summary = if input.capture_error.is_some() {
        "Capture failed".to_string()
    } else {
        format!(
            "{reported} reported drops · {} queue drops",
            input.queue_drops
        )
    };
    acc.finish(
        summary,
        if input.network_events.since_clear {
            "since clear"
        } else {
            "since startup"
        },
    )
}

```

**Como importar.** No Patrimônio a captura de pacotes não existe; o que dá para alimentar sem Npcap:
- `interface_drops`: o agente lê `GetIfTable2` (`InDiscards`, `InErrors`, `OutDiscards`, `OutErrors`) e a mãe lê
  `ifInDiscards/ifInErrors` (IF-MIB) dos switches — já coletados em parte. Mesma regra: erro se `errors>0`.
- `lan_and_dhcp` (troca de MAC): a mãe já faz ARP na varredura — veja o item 4.
- `cleartext_protocols`: a varredura completa da mãe já sabe portas abertas; marque aviso para 21 (FTP), 23
  (Telnet), 80 com tela de login, 161 respondendo a `public`.
- `tls_health`: o monitor de sites (quando existir) aplica a mesma tabela de versões.
- `tcp_handshakes`: no agente, contar `connect()` falhos dos testes que ele já faz (ping/velocidade).
Formato sugerido no banco: tabela `achados (cliente, aparelho, id, gravidade, resumo, exemplos_json, visto_em)`,
reaproveitando `id`/título/dica da tabela `FindingSpec` (traduzidos). Mostrar na tela do Monitor como "Saúde da
rede" com os mesmos três níveis.

**Esforço:** médio (regras simples; trabalho está em coletar os contadores).

### 4. Troca de MAC de um IP (ARP/NDP) — detecção de ARP spoofing / IP duplicado

**O que faz e como faz.** Mantém IP → {MAC, fabricante, visto_em}, aprendido de pacotes ARP (o remetente sempre;
o alvo só em respostas) e NDP (só com hop limit 255, prova de que não foi roteado). Ignora IP não especificado,
multicast, broadcast e MAC zero/multicast. Quando um IP já conhecido aparece com outro MAC, registra
`NeighborChange {ip, mac_anterior, mac_atual, quando}` (até 64). Limite de 4.096 entradas contra inundação:
cheio, varre as entradas não vistas há 30 min (no máximo uma varredura por minuto); se continuar cheio, **descarta
a novidade** em vez de expulsar as antigas (senão um atacante empurraria os vizinhos legítimos para fora). Ordem de
pacotes: nunca deixa uma observação mais velha sobrescrever uma mais nova. No `findings.rs`, a troca vira aviso, e
**erro se o IP é o gateway** (o caso clássico de ataque).

**Dependências:** `dashmap` (MIT), `rustc-hash` (MIT OR Apache-2.0).

**Código original (literal, sem os testes):**

```rust
// Origem: https://github.com/domcyrus/rustnet/blob/695a517db47db23c260f76883e63f88ba54c6f56/crates/rustnet-core/src/network/neighbors.rs#L1-L258 — Copyright Marco Cadetg (domcyrus) e contribuidores — Licença Apache-2.0 (ver licencas/18-rustnet-LICENSE.txt)
//! Passive neighbor cache: IP address -> MAC address + OUI vendor, learned
//! from ARP (IPv4) and NDP (IPv6) traffic.
//!
//! Populated from ARP and NDP packets the parser already decodes, so it costs
//! nothing on the per-frame hot path. An entry exists only after such a frame
//! was observed on the local segment, which normally keeps the cache to
//! on-link addresses (ARP never crosses a router; NDP messages are only
//! accepted at hop limit 255, which proves they were not routed). The frames
//! themselves are trusted, though: under proxy ARP/NDP or spoofing an
//! off-link address can appear mapped to a local MAC; the entry then names
//! the L2 hop actually answering for that IP on this segment, not the remote
//! host itself.

use crate::network::types::{ArpInfo, ArpOperation, NdpNeighbor};
use dashmap::DashMap;
use rustc_hash::FxBuildHasher;
use std::collections::VecDeque;
use std::net::IpAddr;
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, SystemTime};

/// Bound against ARP-spoof floods and subnet scans. A real LAN segment holds
/// at most a few hundred neighbors. When full, stale entries are swept out
/// to make room (see [`STALE_AFTER`]); if none are stale, new keys are
/// dropped rather than evicting fresh ones: an eviction policy would let a
/// flood of forged sender IPs push out the legitimate neighbors (which are
/// always the stalest entries relative to the attacker's constantly-fresh
/// junk), while dropping keeps them intact and still lets them refresh.
const MAX_ENTRIES: usize = 4096;

/// Entries whose neighbor has not been seen in ARP/NDP traffic for this long
/// are dropped when the table is full and a new key needs room. Active
/// neighbors re-announce every few minutes, so only devices that left the
/// segment (or junk left over from a past flood) age this far. Sweeping
/// only at the cap keeps the hot path free of expiry bookkeeping, and
/// staleness-based sweeping cannot be weaponized by a live flood: the
/// flood's own entries are the freshest ones in the table.
const STALE_AFTER: Duration = Duration::from_secs(30 * 60);

/// Floor between two sweeps, so a sustained flood against a full table
/// cannot turn every dropped packet into a full-table scan.
const SWEEP_MIN_INTERVAL: Duration = Duration::from_secs(60);

/// Bound on retained IP-to-MAC change observations.
const MAX_CHANGES: usize = 64;

/// One observed IP-to-MAC change on the local segment (ARP or NDP).
/// Could reflect legitimate failover/DHCP reuse, proxy ARP, duplicate IP,
/// or ARP spoofing; kept as a passive observation.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NeighborChange {
    pub ip: IpAddr,
    pub previous_mac: String,
    pub current_mac: String,
    pub observed_at: SystemTime,
}

/// One learned neighbor.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NeighborEntry {
    /// Colon-separated lowercase MAC, as produced by
    /// `crate::network::oui::format_mac`.
    pub mac: String,
    /// OUI vendor, resolved by the parse path when the database is loaded.
    pub vendor: Option<String>,
    /// Capture timestamp of the ARP/NDP packet this entry was learned from
    /// or last refreshed by.
    pub last_seen: SystemTime,
}

/// IP -> [`NeighborEntry`] table with interior mutability, safe to share
/// behind an `Arc` between packet-processor threads and UI readers.
#[derive(Debug, Default)]
pub(crate) struct NeighborCache {
    entries: DashMap<IpAddr, NeighborEntry, FxBuildHasher>,
    /// Unix-epoch seconds of the last stale sweep; `0` means never swept.
    last_sweep_epoch_secs: AtomicU64,
    /// Bounded recent MAC changes for already-known neighbor IPs. Only locked
    /// when a neighbor's MAC actually changes, never on steady-state traffic.
    changes: Mutex<VecDeque<NeighborChange>>,
}

impl NeighborCache {
    /// Fold one decoded ARP packet into the table.
    ///
    /// The sender fields are authoritative in both operations: in a request
    /// the sender describes itself (this also covers gratuitous ARP), in a
    /// reply the sender is the answering host. A reply's target additionally
    /// echoes the original requester, so it is learned too; a request's
    /// target MAC is unspecified and ignored.
    pub(crate) fn learn_from_arp(&self, arp: &ArpInfo, now: SystemTime) {
        self.learn(arp.sender_ip, &arp.sender_mac, &arp.sender_vendor, now);
        if arp.operation == ArpOperation::Reply {
            self.learn(arp.target_ip, &arp.target_mac, &arp.target_vendor, now);
        }
    }

    /// Fold one NDP-carried mapping into the table. The parser extracts these
    /// only from messages that passed the hop-limit-255 check (RFC 4861), the
    /// IPv6 equivalent of ARP's on-link guarantee.
    pub(crate) fn learn_from_ndp(&self, neighbor: &NdpNeighbor, now: SystemTime) {
        self.learn(neighbor.ip, &neighbor.mac, &neighbor.vendor, now);
    }

    /// The learned entry for `ip`, if any.
    pub(crate) fn get(&self, ip: &IpAddr) -> Option<NeighborEntry> {
        self.entries.get(ip).map(|entry| entry.clone())
    }

    /// Recent IP-to-MAC changes, newest first.
    pub(crate) fn recent_changes(&self) -> Vec<NeighborChange> {
        self.changes
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .iter()
            .rev()
            .cloned()
            .collect()
    }

    /// Forget every learned neighbor. Part of the tracker-wide clear, so the
    /// user-facing reset also recovers from a poisoned or flood-filled table.
    pub(crate) fn clear(&self) {
        self.entries.clear();
        self.changes
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clear();
    }

    fn learn(&self, ip: IpAddr, mac: &str, vendor: &Option<String>, now: SystemTime) {
        // Unspecified covers ARP probes and DAD solicitations; a multicast or
        // limited-broadcast IP never names a neighbor (possible in a forged
        // NA target or ARP sender field). Subnet-directed broadcasts are not
        // recognizable here; that would need the interface prefixes.
        let is_v4_broadcast = matches!(ip, IpAddr::V4(v4) if v4.is_broadcast());
        if ip.is_unspecified()
            || ip.is_multicast()
            || is_v4_broadcast
            || !is_unicast_hardware_mac(mac)
        {
            return;
        }

        // The cap only gates brand-new keys; refreshing a known neighbor is
        // always allowed (see MAX_ENTRIES). When full, stale entries are
        // swept out to make room, so a transient flood or a long-gone scan
        // cannot poison the table for the rest of the process lifetime.
        // These checks run before the shard lock below, so racing processor
        // threads can overshoot the cap by at most a thread count's worth of
        // entries, which is harmless. `len()` must not be called while the entry
        // guard is held: it read-locks every shard.
        if !self.entries.contains_key(&ip) && self.entries.len() >= MAX_ENTRIES {
            self.sweep_stale(now);
            if self.entries.len() >= MAX_ENTRIES {
                return;
            }
        }

        let mut recorded_change = None;
        match self.entries.entry(ip) {
            dashmap::Entry::Occupied(mut entry) => {
                // Packet batches fan out across processor threads, so two
                // frames for the same IP can arrive here out of capture
                // order; never let the older observation overwrite the newer
                // one. A refresh that changes nothing but the timestamp
                // skips the string allocations, the common case for every
                // periodic re-announcement of a known neighbor.
                let entry = entry.get_mut();
                if entry.last_seen <= now {
                    if entry.mac != mac {
                        let prev = std::mem::replace(&mut entry.mac, mac.to_string());
                        recorded_change = Some(NeighborChange {
                            ip,
                            previous_mac: prev,
                            current_mac: mac.to_string(),
                            observed_at: now,
                        });
                    }
                    if entry.vendor.as_deref() != vendor.as_deref() {
                        entry.vendor = vendor.clone();
                    }
                    entry.last_seen = now;
                }
            }
            dashmap::Entry::Vacant(entry) => {
                entry.insert(NeighborEntry {
                    mac: mac.to_string(),
                    vendor: vendor.clone(),
                    last_seen: now,
                });
            }
        }
        if let Some(change) = recorded_change {
            let mut changes = self
                .changes
                .lock()
                .unwrap_or_else(std::sync::PoisonError::into_inner);
            if changes.len() >= MAX_CHANGES {
                changes.pop_front();
            }
            changes.push_back(change);
        }
    }

    /// Drop entries not refreshed within [`STALE_AFTER`], at most once per
    /// [`SWEEP_MIN_INTERVAL`]. Only called when the table is full and a new
    /// key needs room.
    fn sweep_stale(&self, now: SystemTime) {
        let now_secs = now
            .duration_since(SystemTime::UNIX_EPOCH)
            .map_or(0, |d| d.as_secs());
        let last = self.last_sweep_epoch_secs.load(Ordering::Relaxed);
        if now_secs < last.saturating_add(SWEEP_MIN_INTERVAL.as_secs()) {
            return;
        }
        // Losing the race means another thread is already sweeping.
        if self
            .last_sweep_epoch_secs
            .compare_exchange(last, now_secs, Ordering::Relaxed, Ordering::Relaxed)
            .is_err()
        {
            return;
        }
        self.entries
            .retain(|_, entry| match now.duration_since(entry.last_seen) {
                Ok(age) => age < STALE_AFTER,
                // `last_seen` ahead of `now`: a racing thread refreshed the
                // entry with a newer capture timestamp, certainly fresh.
                Err(_) => true,
            });
    }
}

/// Whether `mac` is a real device address worth learning: rejects the all-zero
/// placeholder (ARP probes, unfilled reply targets) and group addresses
/// (broadcast `ff:ff:...` and multicast, i.e. the first octet's I/G bit set).
fn is_unicast_hardware_mac(mac: &str) -> bool {
    match crate::network::oui::mac_first_octet(mac) {
        Some(first) => first & 0x01 == 0 && !is_zero_mac(mac),
        None => false,
    }
}

/// All-zero MAC in any separator format the OUI parser accepts, so the check
/// does not silently depend on the ARP parser's colon-lowercase formatting.
fn is_zero_mac(mac: &str) -> bool {
    let mut zero_digits = 0usize;
    for c in mac.trim().chars() {
        match c {
            '0' => zero_digits += 1,
            ':' | '-' => {}
            _ => return false,
        }
    }
    zero_digits == 12
}
```

**Como importar (Patrimônio).** A mãe (`pmon-server`) já tem ping+ARP a cada varredura e ping de equipamentos a
cada 15 s. Implementação em Go na mãe (ou em Node no servidor, comparando varreduras):
1. Tabela `vizinhos (cliente, ip, mac, fabricante, visto_em)`; a cada leitura ARP, aplique `learn` com as mesmas
   regras (ignorar MAC zero/multicast, não regredir no tempo, limite de entradas).
2. Troca de MAC → evento "IP 192.168.0.1 mudou de aa:.. para bb:.." (alerta **urgente** se for o gateway
   cadastrado do cliente; aviso para o resto). Junte com o fabricante (OUI) para a mensagem ficar clara.
3. Para reduzir alarme falso: ignore se o MAC novo é de um aparelho conhecido do mesmo cliente com aquele IP no
   DHCP, ou se é par VRRP/HSRP (MAC `00:00:5e:00:01:xx` / `00:00:0c:07:ac:xx`); exija ver a troca 2 vezes.
4. "IP duplicado": se dois MACs respondem ao mesmo IP alternadamente em poucos minutos, avise como conflito.
Teste: alimentar a função com sequência ARP (IP A com MAC1, depois MAC2) e conferir 1 troca; com MAC zero, nenhuma.

**Esforço:** pequeno a médio.

### 5. Atividade por processo e inventário de portas em escuta

Saem direto do item 1: agrupar `Snapshot()` por `Name` dá "programas com conexão" e filtrar `State == "LISTEN"`
(TCP) ou UDP ligado em `0.0.0.0`/`::` dá "portas abertas por programa". No RustNet isso alimenta as abas
*Activity* e *Host* (`src/ui/tabs/activity.rs`, `src/ui/tabs/host.rs`). Para o Patrimônio: alerta quando aparece
porta nova em escuta em 0.0.0.0 (ex.: 3389, 5900, 445 num notebook) e relatório mensal "programas que mais
conectam para fora". **Esforço:** pequeno.

## Avisos

- **Npcap** (captura no Windows) tem licença própria que **proíbe redistribuir** o instalador sem licença OEM paga;
  o RustNet exige que o usuário instale. Não empacote Npcap no PMon. Tudo dos itens 1, 4 (via ARP ativo da mãe)
  e 5 funciona **sem** captura.
- **GeoIP**: o RustNet usa bancos MaxMind GeoLite2 (licença/EULA própria, exige conta e atribuição). Não copie os
  bancos.
- **OUI**: `assets/oui.gz` é a lista pública do IEEE; já temos a nossa.
- **ferrisetw** e demais crates têm licenças próprias (em geral MIT OR Apache-2.0); confira a de cada uma antes de
  copiar código delas.
- O `README` diz que as APIs internas das crates "podem mudar sem aviso": ao comparar com versões futuras, use
  sempre o permalink do commit `695a517db47d`.
- Mostrar ao cliente "quais programas acessam quais sites" é dado pessoal sensível no contexto de funcionário:
  trate pela LGPD (finalidade = segurança/suporte, aviso ao cliente, acesso restrito ao técnico).
