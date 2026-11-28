# 08 — gping (orf/gping)

| Campo | Valor |
|---|---|
| Link | https://github.com/orf/gping |
| Estrelas | ~12.761 (28/11/2026) |
| Commit analisado | `fad1ee3c02fd` (22/09/2026) |
| Linguagem | Rust (dois crates: `gping` = interface de terminal; `pinger` = biblioteca de ping) |
| Licença | **MIT** (Copyright (c) 2020 Tom Forbes) — permite copiar, modificar e usar comercialmente; basta manter o aviso de copyright e a licença. |
| Maturidade | Alta: versão 1.21, empacotado em quase todas as distros, CI com testes de parser por sistema operacional. |

## O que o projeto faz

gping é o "ping com gráfico": roda o `ping` do sistema (ou um ping TCP próprio) para um ou vários alvos ao mesmo tempo e
desenha no terminal um gráfico de linhas da latência dos últimos N segundos, com estatísticas no topo de cada alvo
(último, mínimo, máximo, média, **jitter**, **p95** e quantidade de **timeouts**). Também mede o tempo de execução de
comandos (`--cmd`). A parte reaproveitável para nós não é a tela de terminal, e sim: (1) o **cálculo das estatísticas
numa janela deslizante**, (2) o **ping TCP** (mede latência abrindo conexão TCP, útil onde ICMP é bloqueado) e (3) os
**analisadores da saída do `ping`** de cada sistema operacional, com **arquivos de exemplo reais** que servem de dados de
teste.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Gráfico de latência de vários alvos | linhas coloridas em braille/pontos, eixo de tempo deslizante | `gping/src/main.rs`, `plot_data.rs` (`From<&PlotData> for Dataset`) | ideia sim (gráfico na tela do Monitor), código não (é TUI) |
| Estatísticas por alvo | last/min/max/avg/jitter/p95/timeouts na janela | `gping/src/plot_data.rs` (`header_stats`, `jitter`) | **sim** |
| Janela deslizante (`--buffer`, padrão 30 s) | descarta pontos mais velhos que a janela | `plot_data.rs` (`update`) | **sim** |
| Intervalo configurável (`-n`, padrão 0,2 s) | frequência das medições | `main.rs`, `PingOptions.interval` | referência |
| IPv4/IPv6 forçado (`-4`/`-6`) | resolve o nome só na família pedida | `pinger/src/target.rs` | referência |
| Interface de saída (`-i`) | `ping -I <iface>` | `pinger/src/linux.rs` | talvez (mãe com 2 placas) |
| Ping TCP (`--tcp`, `--port`, `--rst pong/drop`) | latência por `connect()`; RST conta como resposta ou não | `pinger/src/tcp.rs`, `lib.rs` (`PingMode`, `RstBehaviour`) | **sim** |
| Medir comando (`--cmd`) | tempo de execução de um comando repetido | `main.rs` | não |
| Atalhos de nuvem (`aws:eu-west-1`) | troca por `ec2.<região>.amazonaws.com` | `gping/src/region_map.rs` | não |
| Detecção do `ping` do Linux | `ping -V`: iputils (usa `-O` p/ timeouts), BusyBox (sem `-O`), recusa inetutils | `pinger/src/linux.rs` | **sim** (agente Linux) |
| Parsers por SO | regex `time=<ms>.<frac> ms` para Linux/macOS/BSD/Windows, `LANG=C` | `linux.rs`, `macos.rs`, `bsd.rs`, `windows.rs`, `lib.rs` (`extract_regex`, `run_ping`) | **sim** |
| Ping nativo no Windows | API ICMP do Windows (`winping`, IcmpSendEcho) sem chamar `ping.exe` | `pinger/src/windows.rs` | referência (o PMon já faz) |
| Arquivos de exemplo de saída do ping | saídas reais + resultado esperado, para teste de parser | `pinger/src/tests/*.txt`, `pinger/src/test.rs` | **sim** (dados de teste) |
| Ping falso | gerador aleatório para testes (`PINGER_FAKE_PING=1`) | `pinger/src/fake.rs` | ideia sim |
| Cores, margens, eixo Y fixo (`--ymin/--ymax/-0`), `--clear`, gráficos simples | aparência do terminal | `main.rs`, `colors.rs` | não |

## Funções úteis em detalhe

### 1. Estatísticas da janela: last / min / max / média / jitter / p95 / timeouts (`plot_data.rs`)

**O que faz / como faz.** Guarda pares `(timestamp_em_segundos, latência_em_µs)`; um timeout é guardado como `NaN`.
A cada nova medição, remove todos os pontos mais antigos que `agora − buffer`. Para as estatísticas: ignora os `NaN`,
ordena para min/max/p95, usa a **ordem cronológica** para o jitter. **Jitter** = média do valor absoluto da diferença
entre medições consecutivas (`Σ|xᵢ − xᵢ₋₁| / (n−1)`, com 0 se houver menos de 2) — é a definição "média das variações",
parecida com a do RFC 3550 sem a suavização exponencial. **p95** = elemento na posição `round(0,95 × n)` da lista
ordenada. **Timeouts** = quantidade de `NaN` na janela.

**Entradas/saídas.** Entrada: sequência de `Option<Duration>` (Some = resposta, None = timeout). Saída: last, min,
max, avg, jtr, p95, t/o.

**Dependências.** `chrono` (MIT/Apache-2.0), `itertools` (MIT/Apache-2.0), `ratatui` (MIT, só a parte visual), `anyhow` (MIT/Apache-2.0).

**Código (MIT) — `plot_data.rs` inteiro, com os testes (que documentam o comportamento):**

```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/gping/src/plot_data.rs#L1-L200 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
use anyhow::Context;
use chrono::prelude::*;
use core::option::Option;
use core::option::Option::{None, Some};
use core::time::Duration;
use itertools::Itertools;
use tui::style::Style;
use tui::symbols;
use tui::widgets::{Dataset, GraphType, Paragraph};

pub struct PlotData {
    pub display: String,
    pub data: Vec<(f64, f64)>,
    pub style: Style,
    buffer: chrono::Duration,
    simple_graphics: bool,
}

impl PlotData {
    pub fn new(display: String, buffer: u64, style: Style, simple_graphics: bool) -> PlotData {
        PlotData {
            display,
            data: Vec::with_capacity(150),
            style,
            buffer: chrono::Duration::try_seconds(buffer as i64)
                .with_context(|| format!("Error converting {buffer} to seconds"))
                .unwrap(),
            simple_graphics,
        }
    }
    pub fn update(&mut self, item: Option<Duration>) {
        let now = Local::now();
        let idx = now.timestamp_millis() as f64 / 1_000f64;
        match item {
            Some(dur) => self.data.push((idx, dur.as_micros() as f64)),
            None => self.data.push((idx, f64::NAN)),
        }
        // Find the last index that we should remove.
        let earliest_timestamp = (now - self.buffer).timestamp_millis() as f64 / 1_000f64;
        let last_idx = self
            .data
            .iter()
            .enumerate()
            .filter(|(_, (timestamp, _))| *timestamp < earliest_timestamp)
            .map(|(idx, _)| idx)
            .next_back();
        if let Some(idx) = last_idx {
            // `idx` itself is still stale (it matched the filter above), so it must be
            // included in the drained range too, otherwise one out-of-window point is
            // always left behind.
            self.data.drain(0..=idx).for_each(drop)
        }
    }

    pub fn header_stats(&self) -> Vec<Paragraph<'_>> {
        let ping_header = Paragraph::new(self.display.clone()).style(self.style);
        // Chronologically-ordered (i.e. not sorted) latencies, used for the jitter
        // calculation which needs to compare consecutive samples in the order they
        // actually occurred.
        let chronological: Vec<f64> = self
            .data
            .iter()
            .filter(|(_, x)| !x.is_nan())
            .map(|(_, v)| *v)
            .collect();
        let items: Vec<&f64> = self
            .data
            .iter()
            .filter(|(_, x)| !x.is_nan())
            .map(|(_, v)| v)
            .sorted_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal))
            .collect();
        if items.is_empty() {
            return vec![ping_header];
        }

        let min = **items.first().unwrap();
        let max = **items.last().unwrap();
        let avg = items.iter().copied().sum::<f64>() / items.len() as f64;
        let jtr = jitter(&chronological);

        let percentile_position = 0.95 * items.len() as f32;
        let rounded_position = percentile_position.round() as usize;
        let p95 = items.get(rounded_position).map(|i| **i).unwrap_or(0f64);

        // count timeouts
        let to = self.data.iter().filter(|(_, x)| x.is_nan()).count();

        let last = self.data.last().unwrap_or(&(0f64, 0f64)).1;

        vec![
            ping_header,
            Paragraph::new(format!("last {:?}", Duration::from_micros(last as u64)))
                .style(self.style),
            Paragraph::new(format!("min {:?}", Duration::from_micros(min as u64)))
                .style(self.style),
            Paragraph::new(format!("max {:?}", Duration::from_micros(max as u64)))
                .style(self.style),
            Paragraph::new(format!("avg {:?}", Duration::from_micros(avg as u64)))
                .style(self.style),
            Paragraph::new(format!("jtr {:?}", Duration::from_micros(jtr as u64)))
                .style(self.style),
            Paragraph::new(format!("p95 {:?}", Duration::from_micros(p95 as u64)))
                .style(self.style),
            Paragraph::new(format!("t/o {to:?}")).style(self.style),
        ]
    }
}

/// Average absolute difference between consecutive values, taken in the order
/// they are given (i.e. the caller is responsible for passing them in
/// chronological order, not sorted). With fewer than two values there is no
/// consecutive pair to compare, so jitter is reported as 0.
fn jitter(values: &[f64]) -> f64 {
    if values.len() < 2 {
        return 0.0;
    }
    values
        .iter()
        .zip(values.iter().skip(1))
        .map(|(prev, curr)| (curr - prev).abs())
        .sum::<f64>()
        / (values.len() - 1) as f64
}

impl<'a> From<&'a PlotData> for Dataset<'a> {
    fn from(plot: &'a PlotData) -> Self {
        let slice = plot.data.as_slice();
        Dataset::default()
            .marker(if plot.simple_graphics {
                symbols::Marker::Dot
            } else {
                symbols::Marker::Braille
            })
            .style(plot.style)
            .graph_type(GraphType::Line)
            .data(slice)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Regression test for the buffer trim in `PlotData::update`: every point older than
    // `buffer` seconds should be dropped, including the single oldest stale point, which
    // used to survive because `drain(0..idx)` excluded the boundary index itself.
    #[test]
    fn update_drops_all_points_outside_the_buffer_window() {
        let buffer_secs = 5u64;
        let mut plot = PlotData::new("host".to_string(), buffer_secs, Style::default(), false);

        let now = Local::now().timestamp_millis() as f64 / 1_000f64;

        // Seed with a mix of stale (older than the buffer window) and fresh points,
        // pushed in ascending timestamp order like the real update loop would.
        plot.data.push((now - 10.0, 100.0)); // stale
        plot.data.push((now - 8.0, 200.0)); // stale
        plot.data.push((now - 6.0, 300.0)); // stale, closest to the boundary
        plot.data.push((now - 2.0, 400.0)); // fresh
        plot.data.push((now - 1.0, 500.0)); // fresh

        // Triggers the trim logic; also appends one brand-new point.
        plot.update(Some(Duration::from_millis(42)));

        let earliest_allowed = now - buffer_secs as f64;
        for &(timestamp, _) in &plot.data {
            assert!(
                timestamp >= earliest_allowed,
                "found a point at {timestamp}, which is older than the buffer window start {earliest_allowed}; data: {:?}",
                plot.data
            );
        }
    }

    #[test]
    fn test_jitter_uses_chronological_order() {
        // Oscillating latencies: sorted-order "jitter" would telescope down to
        // (max - min) / (n - 1) = (90 - 10) / 5 = 16, which is really a range
        // statistic, not jitter. In chronological order every consecutive pair
        // differs by 80, so the real jitter should be 80.
        let values = vec![10.0, 90.0, 10.0, 90.0, 10.0, 90.0];

        let sorted_order_value = (90.0 - 10.0) / (values.len() - 1) as f64;
        let result = jitter(&values);

        assert_eq!(result, 80.0);
        assert_ne!(result, sorted_order_value);
    }

    #[test]
    fn test_jitter_single_sample_is_zero() {
        assert_eq!(jitter(&[42.0]), 0.0);
    }

    #[test]
    fn test_jitter_empty_is_zero() {
        assert_eq!(jitter(&[]), 0.0);
    }
}
```

**Como importar.**
- **Go (agente PMon / mãe — onde as medições acontecem):** guarde as amostras do minuto num `[]float64` com `math.NaN()`
  para perdas e mande ao Patrimônio, junto com o lote, os agregados prontos: `min, max, avg, jitter, p95, perdas, total`.
  Assim o servidor não precisa guardar cada ping.
  ```go
  // Porte para Go da lógica acima (gping/plot_data.rs, MIT, Copyright (c) 2020 Tom Forbes) — Modificado: p95 por "nearest-rank".
  func jitter(v []float64) float64 {
      if len(v) < 2 { return 0 }
      s := 0.0
      for i := 1; i < len(v); i++ { s += math.Abs(v[i] - v[i-1]) }
      return s / float64(len(v)-1)
  }
  func p95(sorted []float64) float64 {
      if len(sorted) == 0 { return 0 }
      i := int(math.Ceil(0.95*float64(len(sorted)))) - 1
      return sorted[i]
  }
  ```
- **Node (relatórios e gráficos no Patrimônio):** mesma conta em JS ao gerar o gráfico "latência ao longo do tempo"
  de um alvo arbitrário (o que hoje não temos), com faixa p95 e marcação dos timeouts.
- **Armadilha importante (defeito do original):** `round(0,95 × n)` usado como **índice** (que começa em 0) passa do fim
  quando `n` é pequeno — com n = 10, `round(9,5) = 10` e `items.get(10)` não existe, então o p95 sai **0**; com n = 30 sai o
  máximo. Use "nearest-rank": índice `ceil(0,95 × n) − 1` (código acima). Anote no comentário que foi modificado.
- **Outras armadilhas:** jitter tem que usar a ordem cronológica, nunca a lista ordenada (o teste
  `test_jitter_uses_chronological_order` mostra a diferença: 80 vs 16); não misture amostras de alvos diferentes;
  guarde perdas como `NaN`/`null`, não como 0.
- **Testes sugeridos:** portar os quatro testes do arquivo; acrescentar p95 com n = 1, 10, 20, 100.
- **Esforço:** pequeno.

### 2. Ping TCP (`tcp.rs` + tipos de `lib.rs`)

**O que faz / como faz.** Resolve o nome **uma vez** no início (nome errado vira erro imediato, não uma sequência de
falhas). Em laço: marca o tempo, chama `TcpStream::connect_timeout(endereço, intervalo)`; se conectou, o tempo do
handshake (SYN → SYN/ACK) é a latência. Se veio **RST** (`ConnectionRefused`, porta fechada) e o modo é `Pong`, também
conta como resposta (o host está vivo, só não escuta a porta); no modo `Drop` conta como falha (interessa se o serviço
está no ar). Qualquer outro erro = timeout. Porta padrão 80. Não precisa de privilégio (ao contrário do ICMP bruto).

**Entradas/saídas.** Entrada: alvo, porta, intervalo (também usado como timeout), comportamento do RST. Saída: fluxo de
`Pong(duração, endereço)` ou `Timeout(endereço)`.

**Dependências.** Só biblioteca padrão do Rust.

**Código (MIT):**

```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/lib.rs#L46-L73 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
/// What a connection refused (RST) means for a TCP ping.
///
/// An RST *is* a response: the host answered, it just isn't listening on that port,
/// and the time it took to arrive is a valid round-trip measurement. That differs
/// from a real timeout, where nothing came back at all.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum RstBehaviour {
    /// Record the RST as a pong, with the round-trip time it took to arrive.
    #[default]
    Pong,
    /// Treat the RST as a failed ping, the same as no response at all. Useful when
    /// you care whether a service is actually listening, not whether the host is up.
    Drop,
}

/// How to probe the target. The TCP options only apply to TCP pings, so they live
/// inside that variant rather than sitting unused alongside an ICMP ping.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub enum PingMode {
    #[default]
    ICMP,
    TCP {
        /// How to treat a connection refused; see [`RstBehaviour`].
        rst: RstBehaviour,
        /// Port to connect to; defaults to 80 when unset.
        port: Option<u16>,
    },
}
```
```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/lib.rs#L75-L82 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
#[derive(Debug, Clone)]
pub struct PingOptions {
    pub target: Target,
    pub interval: Duration,
    pub interface: Option<String>,
    pub raw_arguments: Option<Vec<String>>,
    pub mode: PingMode,
}
```
```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/lib.rs#L201-L207 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
#[derive(Debug)]
pub enum PingResult {
    Pong(Duration, String),
    Timeout(String),
    Unknown(String),
    PingExited(ExitStatus, String),
}
```
```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/tcp.rs#L1-L90 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
use std::io;
use std::io::ErrorKind;
use std::net::{SocketAddr, TcpStream, ToSocketAddrs};
use std::sync::mpsc;
use std::thread;
use std::time::Instant;

use crate::{PingCreationError, PingMode, PingOptions, PingResult, Pinger, RstBehaviour};

pub struct TcpPinger {
    options: PingOptions,
    rst: RstBehaviour,
    port: u16,
}

impl TcpPinger {
    /// Resolve the target once, up front, so that a bad hostname surfaces as an error
    /// from `start` rather than as an endless stream of failed pings.
    fn resolve(&self) -> Result<SocketAddr, PingCreationError> {
        let hostname = self.options.target.to_string();
        let socket_str = format!("{hostname}:{}", self.port);
        socket_str
            .to_socket_addrs()
            .map_err(|err| PingCreationError::HostnameError {
                hostname: hostname.clone(),
                err,
            })?
            .next()
            .ok_or_else(|| PingCreationError::HostnameError {
                hostname,
                err: io::Error::other("name resolved to no addresses"),
            })
    }
}

impl Pinger for TcpPinger {
    fn from_options(options: PingOptions) -> Result<Self, PingCreationError> {
        match options.mode {
            PingMode::TCP { rst, port } => Ok(TcpPinger {
                rst,
                port: port.unwrap_or(80),
                options,
            }),
            PingMode::ICMP => Err(PingCreationError::InternalError(
                "ICMP ping options passed to TcpPinger".to_string(),
            )),
        }
    }

    fn parse_fn(&self) -> fn(String) -> Option<PingResult> {
        |_| None // TCP doesn't parse lines
    }

    fn ping_args(&self) -> (&str, Vec<String>) {
        ("tcp", vec![]) // unused
    }

    fn start(&self) -> Result<mpsc::Receiver<PingResult>, PingCreationError> {
        let (tx, rx) = mpsc::channel();
        let addr = self.resolve()?;
        let interval = self.options.interval;
        let rst = self.rst;

        thread::spawn(move || {
            loop {
                let start = Instant::now();
                let sent = match TcpStream::connect_timeout(&addr, interval) {
                    Ok(_) => tx.send(PingResult::Pong(start.elapsed(), addr.to_string())),
                    // A RST means the host is up, it just isn't listening on this port
                    Err(e)
                        if rst == RstBehaviour::Pong
                            && e.kind() == ErrorKind::ConnectionRefused =>
                    {
                        tx.send(PingResult::Pong(start.elapsed(), addr.to_string()))
                    }
                    Err(_) => tx.send(PingResult::Timeout(addr.to_string())),
                };

                // The receiver has hung up, so nothing will read any further pings.
                if sent.is_err() {
                    break;
                }

                thread::sleep(interval);
            }
        });

        Ok(rx)
    }
}
```

**Como importar.**
- **Go (mãe/agente, onde fica a nossa medição):** `net.DialTimeout("tcp", host+":"+porta, timeout)`; tempo =
  `time.Since(inicio)`; `errors.Is(err, syscall.ECONNREFUSED)` = RST. Feche a conexão logo (`conn.Close()`). Serve para
  "latência até o servidor do ERP na porta 1433", "até o RDP 3389", "até o site do cliente na 443", e para equipamentos
  que não respondem ICMP (firewalls, alguns NVR).
- **Node:** `net.connect({ host, port, timeout })`, eventos `connect` (latência com `process.hrtime.bigint()`), `error`
  com `err.code === 'ECONNREFUSED'` (RST) e `timeout`.
- **Armadilhas:** (1) resolver o nome a cada medição infla a latência — resolva uma vez e reresolva de tempos em tempos;
  (2) cada medição abre uma conexão: em intervalo curto (0,2 s do gping) isso enche o log do firewall/servidor do
  cliente e pode disparar proteção contra varredura — use ≥ 10 s; (3) no Windows, porta filtrada demora até o timeout,
  porta fechada responde rápido (RST) — mostre os dois casos de forma diferente; (4) o original usa o *intervalo* como
  timeout; separe os dois.
- **Testes:** servidor TCP local (porta aberta → Pong), porta sem ninguém em 127.0.0.1 (→ RST/Pong ou Drop), IP de
  documentação `192.0.2.1` (→ Timeout).
- **Esforço:** pequeno.

### 3. Leitura da saída do `ping` do sistema (`lib.rs` `run_ping`/`extract_regex` + `linux.rs`)

**O que faz / como faz.** Roda `ping` com `LANG=C`/`LC_ALL=C` (para o texto vir em inglês e com ponto decimal), lê linha
a linha e aplica a regex `time=(?P<ms>\d+)(?:\.(?P<ns>\d+))? *ms`. A parte fracionária é convertida conforme o número de
dígitos (`21.308` → 21 ms + 308 000 ns). No Linux detecta a variante: `ping -V` com "iputils" → usa `-O` (imprime
`no answer yet for icmp_seq=N` em cada perda, que vira Timeout); "BusyBox" → sem `-O` (perdas só aparecem pela falta);
"inetutils" → não suportado. No Windows procura "timed out"/"failure" para timeout.

**Código (MIT):**

```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/lib.rs#L124-L137 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
pub fn run_ping(
    cmd: impl AsRef<OsStr> + Debug,
    args: Vec<impl AsRef<OsStr> + Debug>,
) -> Result<Child, PingCreationError> {
    Ok(Command::new(cmd.as_ref())
        .args(&args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        // Required to ensure that the output is formatted in the way we expect, not
        // using locale specific delimiters.
        .env("LANG", "C")
        .env("LC_ALL", "C")
        .spawn()?)
}
```
```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/lib.rs#L139-L158 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
pub(crate) fn extract_regex(regex: &Regex, line: String) -> Option<PingResult> {
    let cap = regex.captures(&line)?;
    let ms = cap
        .name("ms")
        .expect("No capture group named 'ms'")
        .as_str()
        .parse::<u64>()
        .ok()?;
    let ns = match cap.name("ns") {
        None => 0,
        Some(cap) => {
            let matched_str = cap.as_str();
            let number_of_digits = matched_str.len() as u32;
            let fractional_ms = matched_str.parse::<u64>().ok()?;
            fractional_ms * (10u64.pow(6 - number_of_digits))
        }
    };
    let duration = Duration::from_millis(ms) + Duration::from_nanos(ns);
    Some(PingResult::Pong(duration, line))
}
```
```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/linux.rs#L1-L112 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
use crate::{extract_regex, run_ping, PingCreationError, PingOptions, PingResult, Pinger};
use lazy_regex::*;

pub static UBUNTU_RE: Lazy<Regex> = lazy_regex!(r"(?i-u)time=(?P<ms>\d+)(?:\.(?P<ns>\d+))? *ms");

#[derive(Debug)]
pub enum LinuxPinger {
    // Alpine
    BusyBox(PingOptions),
    // Debian, Ubuntu, etc
    IPTools(PingOptions),
}

impl LinuxPinger {
    pub fn detect_platform_ping(options: PingOptions) -> Result<Self, PingCreationError> {
        let child = run_ping("ping", vec!["-V".to_string()])?;
        let output = child.wait_with_output()?;
        let stdout = String::from_utf8(output.stdout).expect("Error decoding ping stdout");
        let stderr = String::from_utf8(output.stderr).expect("Error decoding ping stderr");

        if stderr.contains("BusyBox") {
            Ok(LinuxPinger::BusyBox(options))
        } else if stdout.contains("iputils") {
            Ok(LinuxPinger::IPTools(options))
        } else if stdout.contains("inetutils") {
            Err(PingCreationError::NotSupported {
                alternative: "Please use iputils ping, not inetutils.".to_string(),
            })
        } else {
            let first_two_lines_stderr: Vec<String> =
                stderr.lines().take(2).map(str::to_string).collect();
            let first_two_lines_stout: Vec<String> =
                stdout.lines().take(2).map(str::to_string).collect();
            Err(PingCreationError::UnknownPing {
                stdout: first_two_lines_stout,
                stderr: first_two_lines_stderr,
            })
        }
    }
}

impl Pinger for LinuxPinger {
    fn from_options(options: PingOptions) -> Result<Self, PingCreationError>
    where
        Self: Sized,
    {
        Self::detect_platform_ping(options)
    }

    fn parse_fn(&self) -> fn(String) -> Option<PingResult> {
        |line| {
            #[cfg(test)]
            eprintln!("Got line {line}");
            if line.contains("bytes from") {
                return extract_regex(&UBUNTU_RE, line);
            } else if line.starts_with("no answer yet") {
                return Some(PingResult::Timeout(line));
            }
            None
        }
    }

    fn ping_args(&self) -> (&str, Vec<String>) {
        match self {
            // Alpine doesn't support timeout notifications, so we don't add the -O flag here.
            LinuxPinger::BusyBox(options) => {
                let cmd = "ping";

                let mut args = vec![
                    options.target.to_string(),
                    format!("-i{:.1}", options.interval.as_millis() as f32 / 1_000_f32),
                ];

                if options.target.is_ipv6() {
                    args.push("-6".to_string());
                }

                if let Some(raw_args) = &options.raw_arguments {
                    args.extend(raw_args.iter().cloned());
                }

                (cmd, args)
            }
            LinuxPinger::IPTools(options) => {
                let cmd = "ping";

                // The -O flag ensures we "no answer yet" messages from ping
                // See https://superuser.com/questions/270083/linux-ping-show-time-out
                let mut args = vec![
                    "-O".to_string(),
                    format!("-i{:.1}", options.interval.as_millis() as f32 / 1_000_f32),
                ];

                if options.target.is_ipv6() {
                    args.push("-6".to_string());
                }

                if let Some(interface) = &options.interface {
                    args.push("-I".into());
                    args.push(interface.clone());
                }
                if let Some(raw_args) = &options.raw_arguments {
                    args.extend(raw_args.iter().cloned());
                }

                args.push(options.target.to_string());
                (cmd, args)
            }
        }
    }
}

```
```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/windows.rs#L11-L11 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
pub static RE: Lazy<Regex> = lazy_regex!(r"(?ix-u)time=(?P<ms>\d+)(?:\.(?P<ns>\d+))?");
```
```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/macos.rs#L5-L5 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
pub static RE: Lazy<Regex> = lazy_regex!(r"time=(?:(?P<ms>[0-9]+).(?P<ns>[0-9]+)\s+ms)");
```

**Como importar.** Só vale onde não dá para usar ICMP direto (o PMon em Go já usa ICMP próprio). Útil se algum dia a
"mãe" rodar dentro de um contêiner sem `CAP_NET_RAW`: chame `ping` com `LANG=C`, aplique a regex e trate `no answer
yet` como perda. **Armadilha:** o `ping.exe` do Windows em português escreve `tempo=12ms` e `Esgotado o tempo limite`
(e `LANG=C` não muda isso no Windows) — por isso o gping usa a API ICMP no Windows; faça o mesmo. Esforço: pequeno.

### 4. Arquivos de exemplo de saída do ping (dados de teste)

O crate `pinger` traz saídas reais do comando `ping` de vários sistemas, cada uma seguida de `-----` e da lista do
resultado esperado linha a linha (`None`, `Timeout`, ou a duração formatada pelo Rust, ex.: `21.308ms`). O teste
`run_parser_test` (em `pinger/src/test.rs`) divide o arquivo em `-----`, aplica o parser a cada linha de entrada e compara
com a linha esperada. São MIT como o resto do repositório; podem ser copiados para `monitor-agent/internal/.../testdata/`
mantendo o aviso de origem num `README` ao lado.

- `alpine.txt` (12 linhas) — https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/tests/alpine.txt
- `android.txt` (25 linhas) — https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/tests/android.txt
- `bsd.txt` (13 linhas) — https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/tests/bsd.txt
- `debian.txt` (15 linhas) — https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/tests/debian.txt
- `macos.txt` (25 linhas) — https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/tests/macos.txt
- `ubuntu.txt` (29 linhas) — https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/tests/ubuntu.txt
- `windows.txt` (19 linhas) — https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/tests/windows.txt

Exemplo (arquivo `debian.txt` completo, MIT):

```text
# Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/tests/debian.txt#L1-L15 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
PING google.com (216.58.209.78): 56 data bytes
64 bytes from 216.58.209.78: icmp_seq=0 ttl=37 time=21.308 ms
64 bytes from 216.58.209.78: icmp_seq=1 ttl=37 time=15.769 ms
^C--- google.com ping statistics ---
8 packets transmitted, 8 packets received, 0% packet loss
round-trip min/avg/max/stddev = 15.282/20.347/41.775/8.344 ms

-----

None
21.308ms
15.769ms
None
None
None
```

E o laço de teste que usa esses arquivos:

```rust
// Origem: https://github.com/orf/gping/blob/fad1ee3c02fdc45751271778814cec452a45f2ab/pinger/src/test.rs#L87-L113 — Copyright (c) 2020 Tom Forbes — Licença MIT (ver licencas/08-gping-LICENSE.txt)
    fn run_parser_test(contents: &str, pinger: &impl Pinger) {
        let parser = pinger.parse_fn();
        let test_file: Vec<&str> = contents.split("-----").collect();
        let input = test_file[0].trim().split('\n');
        let expected: Vec<&str> = test_file[1].trim().split('\n').collect();
        let parsed: Vec<Option<PingResult>> = input.map(|l| parser(l.to_string())).collect();

        assert_eq!(
            parsed.len(),
            expected.len(),
            "Parsed: {:?}, Expected: {:?}",
            parsed,
            expected
        );

        for (idx, (output, expected)) in parsed.into_iter().zip(expected).enumerate() {
            if let Some(value) = output {
                assert_eq!(
                    format!("{value}").trim(),
                    expected.trim(),
                    "Failed at idx {idx}"
                )
            } else {
                assert_eq!("None", expected.trim(), "Failed at idx {idx}")
            }
        }
    }
```

**Como importar.** Para o PMon: um teste Go `TestParsePing` que lê `testdata/*.txt`, divide em `-----` e compara. Para o
Patrimônio: se algum dia aceitarmos "colar a saída do ping" num chamado (RAT) para gerar o gráfico, estes arquivos são
os casos de teste. **Acrescente** saídas do `ping.exe` em português do Brasil (não existe no repositório). Esforço: pequeno.

## Avisos

- MIT: em todo arquivo que receber código copiado, manter `Copyright (c) 2020 Tom Forbes` e a licença
  (`licencas/08-gping-LICENSE.txt`).
- Dependência `winping` (Windows) é MIT/Apache-2.0; `ratatui` é MIT; nada com licença restritiva.
- Ping TCP/ICMP em intervalo curto contra equipamentos de terceiros pode ser visto como varredura/ataque: só em
  equipamentos do cliente sob contrato e com intervalo ≥ 10 s.
- O atalho `aws:<região>` aponta para hosts da Amazon; não usar como alvo automático de teste.
