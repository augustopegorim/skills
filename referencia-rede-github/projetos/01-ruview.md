# 01 · RuView (ruvnet/RuView)

| Campo | Valor |
|---|---|
| Link | https://github.com/ruvnet/RuView |
| Estrelas | ~105.400 (levantamento de 28/11/2026) |
| Commit analisado | `20fba4d97bb7` (25/11/2026) |
| Linguagem | Rust (núcleo `v2/crates`), Python (`archive/v1`, PyPI), C (firmware ESP32), TypeScript (harness/UI) |
| Licença | `MIT OR Apache-2.0` (declarado em `v2/Cargo.toml`; o arquivo `LICENSE` só traz o texto MIT). Itens de terceiros listados no `NOTICE` têm licença própria (patch MediaTek mt76 = BSD-3-Clause-Clear). |
| O que a licença permite | Copiar, modificar e usar comercialmente, desde que se mantenha o aviso de copyright e o texto da licença (escolhemos o lado **MIT** da licença dupla, que é o mais simples). |
| Maturidade | **Beta declarado pelo próprio autor.** Ver aviso abaixo. |

> **Aviso importante sobre o projeto.** O repositório parece ter sido **em boa parte gerado por IA**: um único autor de commit,
> centenas de ADRs (328 arquivos em `docs/adr/`), `CLAUDE.md`/`AGENTS.md`, "witness logs", "trust kill switch",
> catálogo de ~100 "módulos" com nomes chamativos (detector de arma, de convulsão, de apneia, contagem de pessoas
> "através de paredes"). As **alegações de sensoriamento (ver através de paredes, batimento cardíaco, pose do corpo) não
> são comprovadas**: o próprio README admite que o modelo de pose embarcado tem PCK@20 = 3,0 % (meta era 35 %), que o
> caminho de inferência ainda é um *stub* que devolve `confidence=0`, que o número antigo de "100 % de presença" foi
> retirado e que a precisão do "modelo de mundo RF" "ainda é sintética". **Não usar nada de sensoriamento/saúde/segurança
> física deste projeto em cliente.** O que vale a pena é a parte "chata" e verificável: **ler a lista de redes Wi-Fi
> vizinhas (BSSID, sinal, canal, banda, padrão) no Windows e no Linux** e converter frequência em canal.

## O que o projeto faz

RuView se apresenta como uma plataforma de "sensoriamento por Wi-Fi": placas ESP32 (ou roteadores com firmware
modificado) capturam o CSI (Channel State Information — como o sinal Wi-Fi se espalha pelo ambiente) e modelos de
aprendizado de máquina tentariam deduzir presença de pessoas, movimento, respiração, batimento e até a pose do corpo.
Inclui firmware para ESP32-S3/C6, um servidor de "sensing" em Rust com painel web, integração com Home Assistant/MQTT,
pacote Python, modelos no Hugging Face, um "harness" para agentes de IA (MCP) e um catálogo de módulos WASM.
Há também um caminho mais simples, sem hardware especial: no Windows, ler a lista de BSSIDs pelo `netsh` ou pela
`wlanapi.dll` e usar o RSSI de vários pontos de acesso como "pseudo-CSI" — é daí que tiramos o código útil.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Captura de CSI em ESP32-S3/C6 | Firmware que lê CSI do rádio e envia por UDP | `firmware/esp32-csi-node/` | não |
| CSI em roteador OpenWrt (mt7915) | Patch de driver mt76 para exportar CSI | `firmware/openwrt-wn586x3/` (patch BSD-3-Clause-Clear) | não |
| Presença / ocupação / contagem | Detecta pessoas e conta a partir do CSI (não comprovado) | `v2/crates/wifi-densepose-signal/`, `cog-person-count` | não |
| Sinais vitais (respiração, batimento) | Extração por filtragem espectral do CSI (não validado) | `v2/crates/wifi-densepose-signal/`, `wifiscan/src/pipeline/breathing_extractor.rs` | não |
| Reconhecimento de atividade / queda | Classificadores temporais | catálogo de módulos (`v2/crates/cog-*`) | não |
| Pose do corpo (17 pontos) | Rede neural CSI→pose (PCK@20 baixo, stub) | `v2/crates/cog-pose-estimation/` | não |
| Impressão digital de ambiente (RF fingerprint) | Compara assinatura do ambiente | `wifiscan/src/pipeline/fingerprint_matcher.rs` | não |
| Varredura multi-BSSID no Windows via `netsh` | Roda `netsh wlan show networks mode=bssid` e interpreta o texto | `v2/crates/wifi-densepose-wifiscan/src/adapter/netsh_scanner.rs` | **sim** |
| Varredura nativa via `wlanapi.dll` | `WlanOpenHandle` → `WlanEnumInterfaces` → `WlanGetNetworkBssList` | `wifiscan/src/adapter/wlanapi_native.rs` | **sim** |
| Varredura no Linux via `iw` | Interpreta `iw dev <if> scan [dump]` | `wifiscan/src/adapter/linux_scanner.rs` | **sim** |
| Varredura no macOS | Interpreta saída do `airport`/CoreWLAN | `wifiscan/src/adapter/macos_scanner.rs` | não (não temos agente Mac) |
| Conversão frequência→canal/banda, PHY→padrão | Tabelas 2,4/5/6 GHz e `DOT11_PHY_TYPE` | `wlanapi_native.rs`, `linux_scanner.rs`, `domain/bssid.rs` | **sim** |
| Percentual de sinal ↔ dBm | `dBm = pct/2 − 100` (mapeamento do Windows) | `domain/bssid.rs` | **sim** |
| Registro de BSSIDs / janelas de observação | Mantém histórico por BSSID | `wifiscan/src/domain/registry.rs` | talvez (ideia, não código) |
| Métricas e benchmark da varredura | Mede tempo por varredura, netsh × nativo | `wifiscan/src/adapter/wlanapi_scanner.rs` | não |
| Pipeline "quality gate / attention / correlator / motion" | Processamento do pseudo-CSI | `wifiscan/src/pipeline/*` | não |
| Servidor de sensing + painel web | HTTP/WebSocket com dados ao vivo | `v2/crates/wifi-densepose-sensing-server/`, `ui/`, `dashboard/` | não |
| Integração Home Assistant / MQTT / HomeKit (HOMECORE) | Automação local | `integrations/`, `harness/homecore/` | não |
| Pacote Python (PyPI `ruview`/`wifi_densepose`) | Bindings PyO3 | `python/` | não |
| Modelos no Hugging Face | Pesos de presença/pose | README, seção "Pretrained model" | não |
| MetaHarness / MCP para agentes de IA | CLI `npx @ruvnet/ruview`, servidor MCP | `harness/ruview/` | não |
| "Prova determinística" / witness logs | Hash SHA-256 da saída de um pipeline fixo | `archive/v1/data/proof/`, `docs/WITNESS-LOG-*.md` | não |
| Catálogo de ~100 módulos WASM (saúde, segurança, varejo, indústria…) | Detectores diversos (muitos são só esboço) | README "Edge Module Catalog", `v2/crates/cog-*` | não |
| Radar 60 GHz / UWB / celular ("RF world model") | Fusão multissensor (sintética) | `v2/crates/*world*`, README | não |
| Docker com dados simulados | Sobe o painel sem hardware | `docker/` | não |

## Funções úteis em detalhe

Contexto: o PMon já manda **SSID e sinal da rede conectada**. O que falta é a **lista das redes vizinhas** (quantos
pontos de acesso, em que canal, com que força), que permite ao Patrimônio mostrar "canal congestionado",
"AP do próprio cliente fraco nesta sala", "rede desconhecida com o mesmo nome (evil twin)" e histórico de APs.

### 1. Leitor do `netsh wlan show networks mode=bssid` (Windows, sem dependências)

**O que faz e como faz.** Executa `netsh wlan show networks mode=bssid`, lê a saída de texto linha a linha e monta
uma observação por BSSID (MAC do ponto de acesso): SSID, sinal em %, sinal em dBm aproximado, padrão (802.11n/ac/ax/be),
banda e canal. O parser é tolerante: linhas desconhecidas são ignoradas; separa chave/valor pelo primeiro `" : "`
(espaço-dois-pontos-espaço) para não quebrar no `:` do MAC; se a banda faltar, deduz pelo canal; se o MAC for inválido,
abre um bloco "vazio" para não atribuir os campos seguintes ao BSSID anterior.

**Permissões.** Usuário comum basta. **Armadilha conhecida (Windows 11 24H2 em diante):** a Microsoft passou a exigir
a permissão de **Localização** para listar redes; sem ela o `netsh` devolve uma mensagem pedindo para ligar a localização
e nenhuma rede. Como o PMon roda como serviço (LocalSystem), teste na prática; se falhar, registre "sem permissão de
localização" em vez de "nenhuma rede". Também: o driver só atualiza a lista a cada ~10 s (cache), e o comando
**não força** uma varredura nova.

**Entradas e saídas.** Entrada: texto do `netsh`. Saída: lista de `{bssid, rssi_dbm, signal_pct, channel, band, radio_type, ssid}`.

**Dependências.** Nenhuma (só `std::process::Command`). Em Go: `os/exec`.

**Armadilha grave para nós: idioma.** O parser procura as palavras em inglês (`SSID`, `BSSID`, `Signal`, `Radio type`,
`Band`, `Channel`). Num Windows em **português** a saída é `Sinal`, `Tipo de rádio`, `Banda`, `Canal` (e `SSID`/`BSSID`
iguais). Ou seja: **copiado como está, só acha o MAC e o SSID**; sinal fica 0 e canal 0. Ao portar, aceite os dois
idiomas (veja a sugestão em Go mais abaixo) ou prefira o caminho nativo (`wlanapi`, item 2), que não depende de idioma.

Tipos usados (valor do BSSID, banda, padrão, observação e conversões %↔dBm):

```rust
// Origem: https://github.com/ruvnet/RuView/blob/20fba4d97bb718f3f5a8e165ad810442d481443e/v2/crates/wifi-densepose-wifiscan/src/domain/bssid.rs#L14-L216 — Copyright (c) 2024 rUv — Licença MIT (ver licencas/01-ruview-LICENSE.txt)
// ---------------------------------------------------------------------------
// BssidId -- Value Object
// ---------------------------------------------------------------------------

/// A unique BSSID identifier wrapping a 6-byte IEEE 802.11 MAC address.
///
/// This is the primary identity for access points in the multi-BSSID scanning
/// pipeline. Two `BssidId` values are equal when their MAC bytes match.
#[derive(Clone, Copy, Hash, Eq, PartialEq, Ord, PartialOrd)]
pub struct BssidId(pub [u8; 6]);

impl BssidId {
    /// Create a `BssidId` from a byte slice.
    ///
    /// Returns an error if the slice is not exactly 6 bytes.
    pub fn from_bytes(bytes: &[u8]) -> Result<Self, WifiScanError> {
        let arr: [u8; 6] = bytes
            .try_into()
            .map_err(|_| WifiScanError::InvalidMac { len: bytes.len() })?;
        Ok(Self(arr))
    }

    /// Parse a `BssidId` from a colon-separated hex string such as
    /// `"aa:bb:cc:dd:ee:ff"`.
    pub fn parse(s: &str) -> Result<Self, WifiScanError> {
        let parts: Vec<&str> = s.split(':').collect();
        if parts.len() != 6 {
            return Err(WifiScanError::MacParseFailed {
                input: s.to_owned(),
            });
        }

        let mut bytes = [0u8; 6];
        for (i, part) in parts.iter().enumerate() {
            bytes[i] = u8::from_str_radix(part, 16).map_err(|_| WifiScanError::MacParseFailed {
                input: s.to_owned(),
            })?;
        }
        Ok(Self(bytes))
    }

    /// Return the raw 6-byte MAC address.
    pub fn as_bytes(&self) -> &[u8; 6] {
        &self.0
    }
}

impl fmt::Debug for BssidId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "BssidId({self})")
    }
}

impl fmt::Display for BssidId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let [a, b, c, d, e, g] = self.0;
        write!(f, "{a:02x}:{b:02x}:{c:02x}:{d:02x}:{e:02x}:{g:02x}")
    }
}

// ---------------------------------------------------------------------------
// BandType -- Value Object
// ---------------------------------------------------------------------------

/// The WiFi frequency band on which a BSSID operates.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "serde", derive(Serialize, Deserialize))]
pub enum BandType {
    /// 2.4 GHz (channels 1-14)
    Band2_4GHz,
    /// 5 GHz (channels 36-177)
    Band5GHz,
    /// 6 GHz (Wi-Fi 6E / 7)
    Band6GHz,
}

impl BandType {
    /// Infer the band from an 802.11 channel number.
    pub fn from_channel(channel: u8) -> Self {
        match channel {
            1..=14 => Self::Band2_4GHz,
            32..=177 => Self::Band5GHz,
            _ => Self::Band6GHz,
        }
    }
}

impl fmt::Display for BandType {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Band2_4GHz => write!(f, "2.4 GHz"),
            Self::Band5GHz => write!(f, "5 GHz"),
            Self::Band6GHz => write!(f, "6 GHz"),
        }
    }
}

// ---------------------------------------------------------------------------
// RadioType -- Value Object
// ---------------------------------------------------------------------------

/// The 802.11 radio standard reported by the access point.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "serde", derive(Serialize, Deserialize))]
pub enum RadioType {
    /// 802.11n (Wi-Fi 4)
    N,
    /// 802.11ac (Wi-Fi 5)
    Ac,
    /// 802.11ax (Wi-Fi 6 / 6E)
    Ax,
    /// 802.11be (Wi-Fi 7)
    Be,
}

impl RadioType {
    /// Parse a radio type from a `netsh` output string such as `"802.11ax"`.
    ///
    /// Returns `None` for unrecognised strings.
    pub fn from_netsh_str(s: &str) -> Option<Self> {
        let lower = s.trim().to_ascii_lowercase();
        if lower.contains("802.11be") || lower.contains("be") {
            Some(Self::Be)
        } else if lower.contains("802.11ax") || lower.contains("ax") || lower.contains("wi-fi 6") {
            Some(Self::Ax)
        } else if lower.contains("802.11ac") || lower.contains("ac") || lower.contains("wi-fi 5") {
            Some(Self::Ac)
        } else if lower.contains("802.11n") || lower.contains("wi-fi 4") {
            Some(Self::N)
        } else {
            None
        }
    }
}

impl fmt::Display for RadioType {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::N => write!(f, "802.11n"),
            Self::Ac => write!(f, "802.11ac"),
            Self::Ax => write!(f, "802.11ax"),
            Self::Be => write!(f, "802.11be"),
        }
    }
}

// ---------------------------------------------------------------------------
// BssidObservation -- Value Object
// ---------------------------------------------------------------------------

/// A single observation of a BSSID from a WiFi scan.
///
/// This is the fundamental measurement unit: one access point observed once
/// at a specific point in time.
#[derive(Clone, Debug)]
pub struct BssidObservation {
    /// The MAC address of the observed access point.
    pub bssid: BssidId,
    /// Received signal strength in dBm (typically -30 to -90).
    pub rssi_dbm: f64,
    /// Signal quality as a percentage (0-100), as reported by the driver.
    pub signal_pct: f64,
    /// The 802.11 channel number.
    pub channel: u8,
    /// The frequency band.
    pub band: BandType,
    /// The 802.11 radio standard.
    pub radio_type: RadioType,
    /// The SSID (network name). May be empty for hidden networks.
    pub ssid: String,
    /// When this observation was captured.
    pub timestamp: Instant,
}

impl BssidObservation {
    /// Convert signal percentage (0-100) to an approximate dBm value.
    ///
    /// Uses the common linear mapping: `dBm = (pct / 2) - 100`.
    /// This matches the conversion used by Windows WLAN API.
    pub fn pct_to_dbm(pct: f64) -> f64 {
        (pct / 2.0) - 100.0
    }

    /// Convert dBm to a linear amplitude suitable for pseudo-CSI frames.
    ///
    /// Formula: `10^((rssi_dbm + 100) / 20)`, mapping -100 dBm to 1.0.
    pub fn rssi_to_amplitude(rssi_dbm: f64) -> f64 {
        10.0_f64.powf((rssi_dbm + 100.0) / 20.0)
    }

    /// Return the amplitude of this observation (linear scale).
    pub fn amplitude(&self) -> f64 {
        Self::rssi_to_amplitude(self.rssi_dbm)
    }

    /// Encode the channel number as a pseudo-phase value in `[0, pi]`.
    ///
    /// This provides downstream pipeline compatibility with code that expects
    /// phase data, even though RSSI-based scanning has no true phase.
    pub fn pseudo_phase(&self) -> f64 {
        (self.channel as f64 / 48.0) * std::f64::consts::PI
    }
}
```

O leitor do `netsh` completo (execução + parser + parsers de cada linha):

```rust
// Origem: https://github.com/ruvnet/RuView/blob/20fba4d97bb718f3f5a8e165ad810442d481443e/v2/crates/wifi-densepose-wifiscan/src/adapter/netsh_scanner.rs#L17-L350 — Copyright (c) 2024 rUv — Licença MIT (ver licencas/01-ruview-LICENSE.txt)
use std::process::Command;
use std::time::Instant;

use crate::domain::bssid::{BandType, BssidId, BssidObservation, RadioType};
use crate::error::WifiScanError;

// ---------------------------------------------------------------------------
// NetshBssidScanner
// ---------------------------------------------------------------------------

/// Synchronous WiFi scanner that shells out to `netsh wlan show networks mode=bssid`.
///
/// Each call to [`scan_sync`](Self::scan_sync) spawns a new subprocess,
/// captures its stdout, and parses the result into a vector of
/// [`BssidObservation`] values.
///
/// # Platform
///
/// Windows only. On other platforms the subprocess will fail with a
/// [`WifiScanError::ProcessError`].
pub struct NetshBssidScanner;

impl NetshBssidScanner {
    /// Create a new scanner instance.
    pub fn new() -> Self {
        Self
    }

    /// Run `netsh wlan show networks mode=bssid` and parse the output
    /// synchronously.
    ///
    /// Returns one [`BssidObservation`] per BSSID seen in the output.
    pub fn scan_sync(&self) -> Result<Vec<BssidObservation>, WifiScanError> {
        let output = Command::new("netsh")
            .args(["wlan", "show", "networks", "mode=bssid"])
            .output()
            .map_err(|e| WifiScanError::ProcessError(format!("failed to run netsh: {e}")))?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(WifiScanError::ScanFailed {
                reason: format!("netsh exited with {}: {}", output.status, stderr.trim()),
            });
        }

        let stdout = String::from_utf8_lossy(&output.stdout);
        parse_netsh_output(&stdout)
    }
}

impl Default for NetshBssidScanner {
    fn default() -> Self {
        Self::new()
    }
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

/// Intermediate accumulator for fields within a single BSSID sub-block.
///
/// All fields are optional because individual lines may be missing or
/// malformed. When the block is flushed, missing fields fall back to
/// sensible defaults.
#[derive(Default)]
struct BssidBlock {
    mac: Option<BssidId>,
    signal_pct: Option<f64>,
    radio_type: Option<RadioType>,
    band: Option<BandType>,
    channel: Option<u8>,
}

impl BssidBlock {
    /// Convert the accumulated block into a [`BssidObservation`].
    ///
    /// Returns `None` when the mandatory MAC address is missing (e.g.
    /// because the BSSID line contained an unparseable MAC).
    fn into_observation(self, ssid: &str, timestamp: Instant) -> Option<BssidObservation> {
        let bssid = self.mac?;
        let signal_pct = self.signal_pct.unwrap_or(0.0);
        let rssi_dbm = BssidObservation::pct_to_dbm(signal_pct);
        let channel = self.channel.unwrap_or(0);
        let band = self.band.unwrap_or_else(|| BandType::from_channel(channel));
        let radio_type = self.radio_type.unwrap_or(RadioType::N);

        Some(BssidObservation {
            bssid,
            rssi_dbm,
            signal_pct,
            channel,
            band,
            radio_type,
            ssid: ssid.to_owned(),
            timestamp,
        })
    }
}

/// Parse the text output of `netsh wlan show networks mode=bssid` into a
/// vector of [`BssidObservation`] values.
///
/// The parser walks line-by-line, tracking the current SSID context and
/// accumulating fields for each BSSID sub-block. When a new SSID header,
/// a new BSSID header, or the end of input is reached the accumulated
/// block is flushed as a complete observation.
///
/// Lines that do not match any expected pattern are silently skipped so
/// that headers such as `"Interface name : Wi-Fi"` or localised messages
/// never cause an error.
///
/// # Example
///
/// ```text
/// SSID 1 : MyNetwork
///     Network type            : Infrastructure
///     Authentication          : WPA2-Personal
///     Encryption              : CCMP
///     BSSID 1                 : aa:bb:cc:dd:ee:ff
///          Signal             : 84%
///          Radio type         : 802.11ax
///          Band               : 5 GHz
///          Channel            : 36
/// ```
pub fn parse_netsh_output(output: &str) -> Result<Vec<BssidObservation>, WifiScanError> {
    let timestamp = Instant::now();
    let mut results: Vec<BssidObservation> = Vec::new();

    let mut current_ssid = String::new();
    let mut current_block: Option<BssidBlock> = None;

    for line in output.lines() {
        let trimmed = line.trim();

        // -- SSID header: "SSID 1 : MyNetwork" --------------------------------
        if let Some(ssid_value) = try_parse_ssid_line(trimmed) {
            // Flush the previous BSSID block before switching SSIDs.
            if let Some(block) = current_block.take() {
                if let Some(obs) = block.into_observation(&current_ssid, timestamp) {
                    results.push(obs);
                }
            }
            current_ssid = ssid_value;
            continue;
        }

        // -- BSSID header: "BSSID 1 : d8:32:14:b0:a0:3e" ---------------------
        if let Some(mac) = try_parse_bssid_line(trimmed) {
            // Flush the previous BSSID block before starting a new one.
            if let Some(block) = current_block.take() {
                if let Some(obs) = block.into_observation(&current_ssid, timestamp) {
                    results.push(obs);
                }
            }
            current_block = Some(BssidBlock {
                mac: Some(mac),
                ..Default::default()
            });
            continue;
        }

        // If we see a "BSSID" prefix but the MAC was unparseable, we still
        // want to start a new block (with mac = None) so subsequent field
        // lines are consumed rather than attributed to the previous block.
        if trimmed.to_ascii_uppercase().starts_with("BSSID") && split_kv(trimmed).is_some() {
            if let Some(block) = current_block.take() {
                if let Some(obs) = block.into_observation(&current_ssid, timestamp) {
                    results.push(obs);
                }
            }
            current_block = Some(BssidBlock::default());
            continue;
        }

        // The remaining fields are only meaningful inside a BSSID block.
        let Some(block) = current_block.as_mut() else {
            continue;
        };

        // -- Signal: "Signal             : 84%" --------------------------------
        if let Some(pct) = try_parse_signal_line(trimmed) {
            block.signal_pct = Some(pct);
            continue;
        }

        // -- Radio type: "Radio type         : 802.11ax" -----------------------
        if let Some(radio) = try_parse_radio_type_line(trimmed) {
            block.radio_type = Some(radio);
            continue;
        }

        // -- Band: "Band               : 5 GHz" --------------------------------
        if let Some(band) = try_parse_band_line(trimmed) {
            block.band = Some(band);
            continue;
        }

        // -- Channel: "Channel            : 48" --------------------------------
        if let Some(ch) = try_parse_channel_line(trimmed) {
            block.channel = Some(ch);
        }

        // Unknown lines are silently ignored (graceful handling of
        // malformed or localised output).
    }

    // Flush the final BSSID block.
    if let Some(block) = current_block.take() {
        if let Some(obs) = block.into_observation(&current_ssid, timestamp) {
            results.push(obs);
        }
    }

    Ok(results)
}

// ---------------------------------------------------------------------------
// Individual line parsers
// ---------------------------------------------------------------------------

/// Parse an SSID header line (`"SSID <N> : <name>"`).
///
/// The SSID name may be empty for hidden networks. Returns `None` when
/// the line does not match.
fn try_parse_ssid_line(line: &str) -> Option<String> {
    let upper = line.to_ascii_uppercase();
    // Must start with "SSID" but must NOT start with "BSSID".
    if !upper.starts_with("SSID") || upper.starts_with("BSSID") {
        return None;
    }
    let (_key, value) = split_kv(line)?;
    Some(value.to_owned())
}

/// Parse a BSSID header line and extract the MAC address.
///
/// Accepts `"BSSID <N>                 : aa:bb:cc:dd:ee:ff"`.
/// Returns `None` if the line is not a BSSID header or the MAC is
/// malformed.
fn try_parse_bssid_line(line: &str) -> Option<BssidId> {
    let upper = line.to_ascii_uppercase();
    if !upper.starts_with("BSSID") {
        return None;
    }
    let (_key, mac_str) = split_kv(line)?;
    BssidId::parse(mac_str.trim()).ok()
}

/// Parse a Signal line and return the percentage value.
///
/// Accepts `"Signal             : 84%"` and returns `84.0`.
/// Also handles values without the trailing `%` sign.
fn try_parse_signal_line(line: &str) -> Option<f64> {
    let upper = line.to_ascii_uppercase();
    if !upper.starts_with("SIGNAL") {
        return None;
    }
    let (_key, value) = split_kv(line)?;
    let digits = value.trim_end_matches('%').trim();
    digits.parse::<f64>().ok()
}

/// Parse a Radio type line.
///
/// Accepts `"Radio type         : 802.11ax"`.
fn try_parse_radio_type_line(line: &str) -> Option<RadioType> {
    let upper = line.to_ascii_uppercase();
    if !upper.starts_with("RADIO TYPE") {
        return None;
    }
    let (_key, value) = split_kv(line)?;
    RadioType::from_netsh_str(value)
}

/// Parse a Band line.
///
/// Accepts `"Band               : 5 GHz"` and variations such as
/// `"2.4 GHz"` and `"6 GHz"`.
fn try_parse_band_line(line: &str) -> Option<BandType> {
    let upper = line.to_ascii_uppercase();
    if !upper.starts_with("BAND") {
        return None;
    }
    let (_key, value) = split_kv(line)?;
    let v = value.to_ascii_lowercase();
    if v.contains("2.4") {
        Some(BandType::Band2_4GHz)
    } else if v.contains('5') && !v.contains('6') {
        Some(BandType::Band5GHz)
    } else if v.contains('6') {
        Some(BandType::Band6GHz)
    } else {
        None
    }
}

/// Parse a Channel line.
///
/// Accepts `"Channel            : 48"`.
fn try_parse_channel_line(line: &str) -> Option<u8> {
    let upper = line.to_ascii_uppercase();
    if !upper.starts_with("CHANNEL") {
        return None;
    }
    let (_key, value) = split_kv(line)?;
    value.trim().parse::<u8>().ok()
}

/// Split a netsh key-value line on the first `" : "` separator.
///
/// The `" : "` (space-colon-space) convention avoids mis-splitting on
/// the colons inside MAC addresses or SSID names that happen to contain
/// colons.
///
/// Also handles the case where the value is empty and the line ends with
/// `" :"` (e.g. `"SSID 1 :"` for hidden networks).
///
/// Returns `(key, value)` with whitespace trimmed from both parts, or
/// `None` when no separator is found.
fn split_kv(line: &str) -> Option<(&str, &str)> {
    // Try " : " first (most common case).
    if let Some(idx) = line.find(" : ") {
        let key = line[..idx].trim();
        let value = line[idx + 3..].trim();
        return Some((key, value));
    }
    // Fall back to " :" at the end of the line (empty value).
    if let Some(stripped) = line.strip_suffix(" :") {
        let key = stripped.trim();
        return Some((key, ""));
    }
    None
}
```

Amostra de saída usada nos testes do projeto (boa como "fixture"):

```rust
// Origem: https://github.com/ruvnet/RuView/blob/20fba4d97bb718f3f5a8e165ad810442d481443e/v2/crates/wifi-densepose-wifiscan/src/adapter/netsh_scanner.rs#L362-L388 — Copyright (c) 2024 rUv — Licença MIT (ver licencas/01-ruview-LICENSE.txt)
    const SAMPLE_OUTPUT: &str = "\
SSID 1 : NETGEAR85-5G
    Network type            : Infrastructure
    Authentication          : WPA2-Personal
    Encryption              : CCMP
    BSSID 1                 : d8:32:14:b0:a0:3e
         Signal             : 84%
         Radio type         : 802.11ax
         Band               : 5 GHz
         Channel            : 48

    BSSID 2                 : d8:32:14:b0:a0:3d
         Signal             : 86%
         Radio type         : 802.11n
         Band               : 2.4 GHz
         Channel            : 5

SSID 2 : NeighborNet
    Network type            : Infrastructure
    Authentication          : WPA2-Personal
    Encryption              : CCMP
    BSSID 1                 : aa:bb:cc:dd:ee:ff
         Signal             : 45%
         Radio type         : 802.11ac
         Band               : 5 GHz
         Channel            : 36
";
```

**Como importar (Go, no `pmon-agent`).**
1. Criar `internal/wifi/scan_windows.go` com `exec.Command("netsh","wlan","show","networks","mode=bssid")` e
   `CombinedOutput()` com `context.WithTimeout` de 10 s; esconder a janela (`SysProcAttr{HideWindow:true}`).
2. A saída do `netsh` vem na **página de código OEM** (CP850 em Windows PT-BR), não UTF-8: SSID com acento chega
   quebrado. Converter com `golang.org/x/text/encoding/charmap.CodePage850` (BSD-3) ou usar o caminho nativo.
3. Portar o parser com as chaves em PT e EN. Esboço (código nosso, não copiado):
   ```go
   // chaves aceitas (minúsculas, sem acento)
   var kSinal = []string{"signal", "sinal"}
   var kRadio = []string{"radio type", "tipo de radio"}
   var kBanda = []string{"band", "banda"}
   var kCanal = []string{"channel", "canal"}
   func splitKV(l string) (k, v string, ok bool) {
       if i := strings.Index(l, " : "); i >= 0 { return strings.TrimSpace(l[:i]), strings.TrimSpace(l[i+3:]), true }
       if strings.HasSuffix(l, " :") { return strings.TrimSpace(strings.TrimSuffix(l, " :")), "", true }
       return "", "", false
   }
   ```
   (normalize removendo acento: "rádio" → "radio").
4. Mandar no lote que o agente já envia (a cada 10 s o agente mede; a lista de vizinhos pode ir a cada 5 min — é
   pesada e muda pouco). No servidor: tabela `wifi_vizinhos(item_id, ts, bssid, ssid, canal, banda, dbm, padrao)`
   com `ALTER TABLE` idempotente.
5. **Testes sugeridos:** as mesmas amostras do projeto (3 BSSIDs, SSID oculto, SSID com `:`, CRLF, sinal 0 %/100 %,
   banda ausente) **mais uma amostra real de Windows em português** capturada num PC de cliente.

**Esforço:** pequeno.

### 2. Leitura nativa pela `wlanapi.dll` (Windows, sem idioma, mais rápida)

**O que faz e como faz.** Abre uma sessão no serviço WLAN (`WlanOpenHandle`, versão de cliente 2), lista as placas
(`WlanEnumInterfaces`) e, para cada uma, lê o **cache de BSS** do driver (`WlanGetNetworkBssList` com SSID nulo =
todas as redes, `dot11_BSS_type_any`). De cada `WLAN_BSS_ENTRY` tira: `dot11Bssid` (MAC), `lRssi` (dBm real, não %),
`ulChCenterFrequency` (kHz → canal e banda), `dot11BssPhyType` (padrão) e `dot11Ssid` (bytes, até 32). Libera tudo
com `WlanFreeMemory` e fecha com `WlanCloseHandle`, inclusive nos caminhos de erro. Interface com erro é pulada.

**Permissões.** As mesmas do item 1 (Localização no Windows 11 24H2+; ver nota). Não força varredura; para forçar,
existe `WlanScan` (não usado aqui) — chamar com moderação, derruba throughput por ~1-2 s.

**Entradas e saídas.** Sem entrada. Saída: a mesma lista do item 1, mas com dBm real e canal exato.

**Dependências.** Crate `windows-sys` 0.59 (MIT OR Apache-2.0). Em Go: `golang.org/x/sys/windows` (BSD-3) +
`windows.NewLazySystemDLL("wlanapi.dll")` (sem cgo).

```rust
// Origem: https://github.com/ruvnet/RuView/blob/20fba4d97bb718f3f5a8e165ad810442d481443e/v2/crates/wifi-densepose-wifiscan/src/adapter/wlanapi_native.rs#L36-L251 — Copyright (c) 2024 rUv — Licença MIT (ver licencas/01-ruview-LICENSE.txt)

use crate::domain::bssid::{BandType, BssidId, BssidObservation, RadioType};
use crate::error::WifiScanError;

/// Map a center frequency in kHz to an 802.11 channel number.
///
/// Covers 2.4 GHz (ch 1-14), 5 GHz (ch 36-177) and 6 GHz (Wi-Fi 6E).
/// Shared by the native path and unit tests; returns 0 for unknown
/// frequencies so the caller can fall back to band-only classification.
#[allow(clippy::cast_possible_truncation)] // channel numbers always fit u8
pub(crate) fn freq_khz_to_channel(frequency_khz: u32) -> u8 {
    let mhz = frequency_khz / 1000;
    match mhz {
        2412..=2472 => ((mhz - 2407) / 5) as u8,
        2484 => 14,
        5170..=5825 => ((mhz - 5000) / 5) as u8,
        5955..=7115 => ((mhz - 5950) / 5) as u8,
        _ => 0,
    }
}

/// Map a center frequency in kHz to a [`BandType`].
pub(crate) fn freq_khz_to_band(frequency_khz: u32) -> BandType {
    let mhz = frequency_khz / 1000;
    match mhz {
        5000..=5900 => BandType::Band5GHz,
        5925..=7200 => BandType::Band6GHz,
        _ => BandType::Band2_4GHz,
    }
}

/// Map a `DOT11_PHY_TYPE` discriminant to our [`RadioType`].
///
/// Values per `windows_sys` (`dot11_phy_type_*`): ht=7 → n, vht=8 → ac,
/// he=10 → ax, eht=11 → be. Anything older (erp/ofdm/dsss) is treated as
/// 802.11n for downstream purposes since this crate targets HT-or-newer
/// CSI-capable APs; `None` is never returned because callers need a
/// concrete radio type for the observation.
pub(crate) fn phy_type_to_radio(phy: i32) -> RadioType {
    match phy {
        11 => RadioType::Be, // dot11_phy_type_eht
        10 => RadioType::Ax, // dot11_phy_type_he
        8 => RadioType::Ac,  // dot11_phy_type_vht
        _ => RadioType::N,   // dot11_phy_type_ht and legacy/erp/ofdm
    }
}

/// Whether a radio type advertises a sounding-capable PHY (HT/VHT/HE/EHT)
/// and is therefore a candidate CSI source. All four 802.11 generations
/// we model expose channel-sounding, so this is `true` for every
/// [`RadioType`] — it exists so callers can filter once legacy
/// (non-HT) APs start appearing in the list with a future `RadioType`.
pub(crate) fn is_csi_capable(_radio: RadioType) -> bool {
    true
}

/// Perform one native BSS-list read across all WLAN interfaces.
///
/// Returns every cached BSS entry as a [`BssidObservation`] with real
/// RSSI (dBm), channel/band derived from `ulChCenterFrequency`, and radio
/// type from `dot11BssPhyType`. `timestamp` is stamped at read time.
///
/// # Errors
///
/// - [`WifiScanError::Unsupported`] on non-Windows targets.
/// - [`WifiScanError::ScanFailed`] if a WLAN API call returns a non-zero
///   Win32 error code or yields no usable interface.
#[cfg(windows)]
#[allow(unsafe_code)]
pub(crate) fn scan_native() -> Result<Vec<BssidObservation>, WifiScanError> {
    use std::ptr;
    use windows_sys::Win32::NetworkManagement::WiFi::{
        dot11_BSS_type_any, WlanCloseHandle, WlanEnumInterfaces, WlanFreeMemory,
        WlanGetNetworkBssList, WlanOpenHandle, WLAN_BSS_LIST, WLAN_INTERFACE_INFO_LIST,
    };

    const WLAN_CLIENT_VERSION_2: u32 = 2;

    // 1) Open a session handle to the WLAN service.
    let mut negotiated: u32 = 0;
    let mut handle: windows_sys::Win32::Foundation::HANDLE = ptr::null_mut();
    // SAFETY: out-params are valid local addresses; `preserved` must be null.
    let rc = unsafe {
        WlanOpenHandle(
            WLAN_CLIENT_VERSION_2,
            ptr::null(),
            &mut negotiated,
            &mut handle,
        )
    };
    if rc != 0 {
        return Err(WifiScanError::ScanFailed {
            reason: format!("WlanOpenHandle failed (Win32 error {rc})"),
        });
    }

    // Guard so the handle is always closed, even on early return.
    let result = (|| -> Result<Vec<BssidObservation>, WifiScanError> {
        // 2) Enumerate WLAN interfaces.
        let mut iface_list: *mut WLAN_INTERFACE_INFO_LIST = ptr::null_mut();
        // SAFETY: `handle` is a live WLAN session; out-ptr is a local address.
        let rc = unsafe { WlanEnumInterfaces(handle, ptr::null(), &mut iface_list) };
        if rc != 0 || iface_list.is_null() {
            return Err(WifiScanError::ScanFailed {
                reason: format!("WlanEnumInterfaces failed (Win32 error {rc})"),
            });
        }

        let now = Instant::now();
        let mut observations = Vec::new();

        // SAFETY: `iface_list` is non-null and points at a driver-allocated
        // WLAN_INTERFACE_INFO_LIST; `dwNumberOfItems` bounds the trailing
        // flexible array `InterfaceInfo`.
        let n_ifaces = unsafe { (*iface_list).dwNumberOfItems } as usize;
        let iface_base = unsafe { ptr::addr_of!((*iface_list).InterfaceInfo).cast::<
            windows_sys::Win32::NetworkManagement::WiFi::WLAN_INTERFACE_INFO,
        >() };

        for i in 0..n_ifaces {
            // SAFETY: `i < dwNumberOfItems`, so this element is in-bounds.
            let iface = unsafe { &*iface_base.add(i) };
            let guid = iface.InterfaceGuid;

            // 3) Read the cached BSS list for this interface (no SSID
            //    filter, any BSS type, security flag ignored).
            let mut bss_list: *mut WLAN_BSS_LIST = ptr::null_mut();
            // SAFETY: `handle` is live; `&guid` is a valid GUID; null SSID
            // means "all networks"; out-ptr is a local address.
            let rc = unsafe {
                WlanGetNetworkBssList(
                    handle,
                    &guid,
                    ptr::null(),
                    dot11_BSS_type_any,
                    0, // bSecurityEnabled = FALSE → include open + secured
                    ptr::null(),
                    &mut bss_list,
                )
            };
            if rc != 0 || bss_list.is_null() {
                // Interface may be down / mid-reset; skip it rather than
                // failing the whole scan.
                continue;
            }

            // SAFETY: non-null driver-allocated list; `dwNumberOfItems`
            // bounds the trailing `wlanBssEntries` flexible array.
            let n_bss = unsafe { (*bss_list).dwNumberOfItems } as usize;
            let bss_base = unsafe {
                ptr::addr_of!((*bss_list).wlanBssEntries).cast::<
                    windows_sys::Win32::NetworkManagement::WiFi::WLAN_BSS_ENTRY,
                >()
            };

            for b in 0..n_bss {
                // SAFETY: `b < dwNumberOfItems`, element is in-bounds.
                let entry = unsafe { &*bss_base.add(b) };

                let bssid = BssidId(entry.dot11Bssid);
                let rssi_dbm = f64::from(entry.lRssi);
                let signal_pct = ((rssi_dbm + 100.0) * 2.0).clamp(0.0, 100.0);
                let channel = freq_khz_to_channel(entry.ulChCenterFrequency);
                let band = freq_khz_to_band(entry.ulChCenterFrequency);
                let radio_type = phy_type_to_radio(entry.dot11BssPhyType);

                // SSID: `ucSSID[..uSSIDLength]`, may be non-UTF8 → lossy.
                let ssid_len = (entry.dot11Ssid.uSSIDLength as usize).min(32);
                let ssid = String::from_utf8_lossy(&entry.dot11Ssid.ucSSID[..ssid_len])
                    .trim_end_matches('\0')
                    .to_string();

                observations.push(BssidObservation {
                    bssid,
                    rssi_dbm,
                    signal_pct,
                    channel,
                    band,
                    radio_type,
                    ssid,
                    timestamp: now,
                });
            }

            // 5a) Release the per-interface BSS list.
            // SAFETY: `bss_list` was allocated by the WLAN API and is not
            // used after this call.
            unsafe { WlanFreeMemory(bss_list.cast()) };
        }

        // 5b) Release the interface list.
        // SAFETY: `iface_list` was allocated by the WLAN API; not used after.
        unsafe { WlanFreeMemory(iface_list.cast()) };

        Ok(observations)
    })();

    // 6) Always close the session handle.
    // SAFETY: `handle` is a live WLAN session handle obtained above and not
    // used after this call.
    unsafe { WlanCloseHandle(handle, ptr::null()) };

    result
}

/// Non-Windows fallback: the native `wlanapi.dll` path does not exist, so
/// this returns a typed [`WifiScanError::Unsupported`] rather than
/// fabricating data.
#[cfg(not(windows))]
pub(crate) fn scan_native() -> Result<Vec<BssidObservation>, WifiScanError> {
    Err(WifiScanError::Unsupported(
        "native wlanapi.dll scan is only available on Windows; \
         use the netsh fallback or a platform adapter"
            .to_string(),
    ))
}
```

Testes das conversões (servem de tabela de verificação):

```rust
// Origem: https://github.com/ruvnet/RuView/blob/20fba4d97bb718f3f5a8e165ad810442d481443e/v2/crates/wifi-densepose-wifiscan/src/adapter/wlanapi_native.rs#L253-L296 — Copyright (c) 2024 rUv — Licença MIT (ver licencas/01-ruview-LICENSE.txt)
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn freq_to_channel_2_4ghz() {
        assert_eq!(freq_khz_to_channel(2_412_000), 1);
        assert_eq!(freq_khz_to_channel(2_437_000), 6);
        assert_eq!(freq_khz_to_channel(2_462_000), 11);
        assert_eq!(freq_khz_to_channel(2_484_000), 14);
    }

    #[test]
    fn freq_to_channel_5ghz() {
        assert_eq!(freq_khz_to_channel(5_180_000), 36);
        assert_eq!(freq_khz_to_channel(5_745_000), 149);
    }

    #[test]
    fn freq_to_channel_6ghz() {
        assert_eq!(freq_khz_to_channel(5_955_000), 1);
        assert_eq!(freq_khz_to_channel(5_975_000), 5);
    }

    #[test]
    fn freq_to_channel_unknown_is_zero() {
        assert_eq!(freq_khz_to_channel(900_000), 0);
    }

    #[test]
    fn freq_to_band_classification() {
        assert_eq!(freq_khz_to_band(2_437_000), BandType::Band2_4GHz);
        assert_eq!(freq_khz_to_band(5_180_000), BandType::Band5GHz);
        assert_eq!(freq_khz_to_band(5_975_000), BandType::Band6GHz);
    }

    #[test]
    fn phy_type_maps_to_radio() {
        assert_eq!(phy_type_to_radio(7), RadioType::N); // ht
        assert_eq!(phy_type_to_radio(8), RadioType::Ac); // vht
        assert_eq!(phy_type_to_radio(10), RadioType::Ax); // he
        assert_eq!(phy_type_to_radio(11), RadioType::Be); // eht
        assert_eq!(phy_type_to_radio(4), RadioType::N); // ofdm → n
    }
```

**Como importar (Go).**
1. `wlanapi := windows.NewLazySystemDLL("wlanapi.dll")`; procs `WlanOpenHandle`, `WlanEnumInterfaces`,
   `WlanGetNetworkBssList`, `WlanFreeMemory`, `WlanCloseHandle`.
2. Declarar as structs com o **layout exato** do SDK (`WLAN_INTERFACE_INFO` = GUID 16 + `WCHAR[256]` + estado 4 =
   532 bytes; `WLAN_BSS_ENTRY` = 360 bytes com `ulIeOffset/ulIeSize` no fim). Erro de alinhamento aqui = lixo ou queda
   do agente; escrever um teste que confira `unsafe.Sizeof`.
3. Ler a lista "flexível" com `unsafe.Slice((*T)(unsafe.Pointer(&lista.Itens[0])), n)`.
4. `defer` para `WlanFreeMemory` de cada lista e `WlanCloseHandle`.
5. Usar `freqParaCanal` (abaixo) e mapear `dot11BssPhyType`: 7=n, 8=ac, 10=ax, 11=be; menor que 7 = legado (a/b/g) —
   **o projeto joga legado em "n", o que esconde AP antigo; nós devemos mostrar "a/b/g (antigo)"**, que é informação útil
   para o técnico.
6. Bônus que o projeto não faz: os *Information Elements* (`ulIeOffset`/`ulIeSize`) trazem a **largura do canal**
   (HT/VHT Operation), o nome do AP em alguns fabricantes e se há WPA3 — dá para mostrar "AP em 80 MHz" etc.

**Esforço:** médio (FFI + layout de structs).

### 3. Conversão frequência → canal e banda (2,4 / 5 / 6 GHz) e leitor do `iw` (Linux)

**O que faz.** Fórmulas padrão IEEE: 2,4 GHz canal = (MHz − 2407)/5 (2484 = canal 14); 5 GHz canal = (MHz − 5000)/5;
6 GHz canal = (MHz − 5950)/5. No Linux, lê `iw dev <if> scan dump` (blocos `BSS aa:bb:…`, `SSID:`, `signal: -52.00 dBm`,
`freq: 5180`, `DS Parameter set: channel 6`).

**Permissões.** `iw ... scan` (varredura nova) exige root/CAP_NET_ADMIN; `scan dump` (cache) funciona sem root na maioria
das distros. A saída do `iw` é marcada pelos autores como "não estável, não use em scripts" — tolere campos ausentes.

```rust
// Origem: https://github.com/ruvnet/RuView/blob/20fba4d97bb718f3f5a8e165ad810442d481443e/v2/crates/wifi-densepose-wifiscan/src/adapter/linux_scanner.rs#L110-L251 — Copyright (c) 2024 rUv — Licença MIT (ver licencas/01-ruview-LICENSE.txt)
// Parser
// ---------------------------------------------------------------------------

/// Intermediate accumulator for fields within a single BSS stanza.
#[derive(Default)]
struct BssStanza {
    bssid: Option<String>,
    ssid: Option<String>,
    signal_dbm: Option<f64>,
    freq_mhz: Option<u32>,
    channel: Option<u8>,
}

impl BssStanza {
    /// Flush this stanza into a [`BssidObservation`], if we have enough data.
    fn flush(self, timestamp: Instant) -> Option<BssidObservation> {
        let bssid_str = self.bssid?;
        let bssid = BssidId::parse(&bssid_str).ok()?;
        let rssi_dbm = self.signal_dbm.unwrap_or(-90.0);

        // Determine channel from explicit field or frequency.
        let channel = self
            .channel
            .or_else(|| self.freq_mhz.map(freq_to_channel))
            .unwrap_or(0);

        let band = BandType::from_channel(channel);
        let radio_type = infer_radio_type_from_freq(self.freq_mhz.unwrap_or(0));
        let signal_pct = ((rssi_dbm + 100.0) * 2.0).clamp(0.0, 100.0);

        Some(BssidObservation {
            bssid,
            rssi_dbm,
            signal_pct,
            channel,
            band,
            radio_type,
            ssid: self.ssid.unwrap_or_default(),
            timestamp,
        })
    }
}

/// Parse the text output of `iw dev <iface> scan [dump]`.
///
/// The output consists of BSS stanzas, each starting with:
/// ```text
/// BSS aa:bb:cc:dd:ee:ff(on wlan0)
/// ```
/// followed by indented key-value lines.
pub fn parse_iw_scan_output(output: &str) -> Result<Vec<BssidObservation>, WifiScanError> {
    let now = Instant::now();
    let mut results = Vec::new();
    let mut current: Option<BssStanza> = None;

    for line in output.lines() {
        // New BSS stanza starts with "BSS " at column 0.
        if let Some(rest) = line.strip_prefix("BSS ") {
            // Flush previous stanza.
            if let Some(stanza) = current.take() {
                if let Some(obs) = stanza.flush(now) {
                    results.push(obs);
                }
            }

            // Parse BSSID from "BSS aa:bb:cc:dd:ee:ff(on wlan0)" or
            // "BSS aa:bb:cc:dd:ee:ff -- associated".
            let mac_end = rest
                .find(|c: char| !c.is_ascii_hexdigit() && c != ':')
                .unwrap_or(rest.len());
            let mac = &rest[..mac_end];

            if mac.len() == 17 {
                current = Some(BssStanza {
                    bssid: Some(mac.to_lowercase()),
                    ..Default::default()
                });
            }
            continue;
        }

        // Indented lines belong to the current stanza.
        let trimmed = line.trim();
        if let Some(ref mut stanza) = current {
            if let Some(rest) = trimmed.strip_prefix("SSID:") {
                stanza.ssid = Some(rest.trim().to_owned());
            } else if let Some(rest) = trimmed.strip_prefix("signal:") {
                // "signal: -52.00 dBm"
                stanza.signal_dbm = parse_signal_dbm(rest);
            } else if let Some(rest) = trimmed.strip_prefix("freq:") {
                // "freq: 5180"
                stanza.freq_mhz = rest.trim().parse().ok();
            } else if let Some(rest) = trimmed.strip_prefix("DS Parameter set: channel") {
                // "DS Parameter set: channel 6"
                stanza.channel = rest.trim().parse().ok();
            }
        }
    }

    // Flush the last stanza.
    if let Some(stanza) = current.take() {
        if let Some(obs) = stanza.flush(now) {
            results.push(obs);
        }
    }

    Ok(results)
}

/// Convert a frequency in MHz to an 802.11 channel number.
fn freq_to_channel(freq_mhz: u32) -> u8 {
    match freq_mhz {
        // 2.4 GHz: channels 1-14.  Max result (2472-2407)/5 = 13 — fits u8.
        2412..=2472 => u8::try_from((freq_mhz - 2407) / 5).unwrap_or(0),
        2484 => 14,
        // 5 GHz: channels 36-177. Max result (5885-5000)/5 = 177 — fits u8.
        5170..=5885 => u8::try_from((freq_mhz - 5000) / 5).unwrap_or(0),
        // 6 GHz (Wi-Fi 6E).       Max result (7115-5950)/5 = 233 — fits u8.
        5955..=7115 => u8::try_from((freq_mhz - 5950) / 5).unwrap_or(0),
        _ => 0,
    }
}

/// Parse a signal strength string like "-52.00 dBm" into dBm.
fn parse_signal_dbm(s: &str) -> Option<f64> {
    let s = s.trim();
    // Take everything up to " dBm" or just parse the number.
    let num_part = s.split_whitespace().next()?;
    num_part.parse().ok()
}

/// Infer radio type from frequency (best effort).
fn infer_radio_type_from_freq(freq_mhz: u32) -> RadioType {
    match freq_mhz {
        5955..=7115 => RadioType::Ax, // 6 GHz → Wi-Fi 6E
        5170..=5885 => RadioType::Ac, // 5 GHz → likely 802.11ac
        _ => RadioType::N,            // 2.4 GHz → at least 802.11n
    }
}

// ---------------------------------------------------------------------------
// Tests
```

**Inconsistências a corrigir ao portar.**
- O fim da faixa de 5 GHz difere entre os arquivos (5825 no `wlanapi_native.rs`, 5885 no `linux_scanner.rs`). Use **5885**
  (canal 177, UNII-4).
- `BandType::from_channel` assume canal 1-14 = 2,4 GHz, mas **no 6 GHz os canais também começam em 1**. Guarde sempre a
  **frequência** (ou a banda vinda da frequência) e não deduza a banda só pelo número do canal.
- `RadioType::from_netsh_str` procura "be"/"ax"/"ac" soltos dentro do texto — qualquer palavra com essas letras casa.
  Compare com o texto inteiro (`802.11be` etc.).
- `infer_radio_type_from_freq` (Linux) "chuta" o padrão pela banda; prefira ler as linhas `HT/VHT/HE capabilities` do `iw`.

**Como importar.** Função pura de 10 linhas em Go e em JS (no servidor, para exibir); teste com a tabela dos testes acima
(2412→1, 2437→6, 2484→14, 5180→36, 5745→149, 5955→1 [6 GHz], 9999→0).

**Esforço:** pequeno.

### 4. Ideia (sem código): histórico por BSSID

`domain/registry.rs` mantém, por BSSID, uma janela das últimas observações (média/variância do RSSI). Para nós, a ideia
útil é simples e não exige portar nada: guardar por cliente "APs vistos" com primeira/última vez visto e sinal médio
por máquina, para gerar alertas "AP novo com o mesmo SSID do cliente" (possível *evil twin*) e "AP do cliente sumiu".
Esforço: pequeno/médio (só servidor).

## Avisos

- **Não usar** nada de sensoriamento de pessoas, sinais vitais, "segurança" (arma, intrusão, queda) ou pose: alegações sem
  validação independente; números do próprio README são fracos; risco jurídico e de LGPD (dado de saúde é sensível).
- Pesos de modelos no Hugging Face têm termos próprios; não baixar nem embutir.
- O patch MediaTek (`firmware/openwrt-wn586x3`) é BSD-3-Clause-Clear e não interessa.
- Mesmo o código copiado aqui foi provavelmente gerado por IA: **revise e teste** (as inconsistências da seção 3 mostram
  isso). Manter o cabeçalho de origem e o texto da licença MIT (`licencas/01-ruview-LICENSE.txt`) junto do código portado.
- Listar redes vizinhas é dado de rede, não pessoal, mas SSIDs de vizinhos podem conter nomes de pessoas: mostrar só ao
  técnico, não em relatório para o cliente, e reter por pouco tempo (ex.: 30 dias).
