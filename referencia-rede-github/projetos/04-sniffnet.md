# 04 · Sniffnet (GyulyVGC/sniffnet)

| Campo | Valor |
|---|---|
| Link | https://github.com/GyulyVGC/sniffnet |
| Estrelas | ~43.400 (levantamento de 28/11/2026) |
| Commit analisado | `515fca3497a0` (27/11/2026), versão `1.6.0` |
| Linguagem | Rust (interface gráfica `iced`, captura `pcap`, parser `nom`) |
| Licença | `MIT OR Apache-2.0` (Copyright (c) 2022 Bellini Giuliano). **Exceções:** `resources/DB/GeoLite2-*.mmdb` (MaxMind) e `resources/services/services.txt` (derivado do `nmap-services`) têm licença própria. |
| O que a licença permite | Copiar, modificar e usar comercialmente, mantendo o aviso de copyright e o texto da licença escolhida (usamos o lado **MIT**; se usar o lado Apache-2.0, manter o NOTICE quando houver e marcar os arquivos modificados). |
| Maturidade | Madura e ativa (desde 2022; financiada pela NLnet; auditorias de segurança e acessibilidade em `resources/audits/`). O coletor IPFIX é recente (2026). |

## O que o projeto faz

Sniffnet é um programa de computador (Windows, macOS, Linux) para **ver o tráfego de rede** de um jeito amigável: escolhe a
placa de rede, aplica filtros, e mostra em tempo real gráficos de bytes/pacotes, as conexões abertas, para que países e
empresas (ASN) os dados vão, o nome DNS dos servidores, qual serviço (porta → "https", "rdp"…) e qual programa do PC
está usando a rede. Também importa e exporta arquivos PCAP, avisa por som/notificação quando algo acontece (ex.: tráfego
acima de um limite, IP de uma lista negra), e — desde 2026 — funciona como **coletor IPFIX**: em vez de capturar pacotes,
recebe por UDP os resumos de fluxo que roteadores/firewalls (MikroTik, pfSense/OPNsense, Fortinet…) exportam. Para o
Patrimônio, interessam o **decodificador IPFIX** (para a mãe do PMon receber fluxos do roteador do cliente e mostrar
"quem está usando a internet") e a **classificação de IPs especiais (bogon)**.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Captura em placa de rede (pcap/Npcap) | Lê pacotes da interface escolhida | `src/networking/capture.rs`, `parse_packets.rs` | não (o agente não deve capturar pacotes) |
| Filtros (IP, porta, protocolo, BPF) | Restringe o que é contado | `src/gui/types/filters.rs`, `src/networking/capture.rs` | não |
| Importar/exportar PCAP | Abre/salva capturas | `src/networking/capture.rs`, `src/gui/pages/*` | não |
| **Coletor IPFIX (RFC 7011/5103)** | Recebe fluxos por UDP (padrão 4739), templates por exportador, deltas e totais, biflow | `src/networking/ipfix/*`, `src/networking/types/ipfix_exporter.rs`, `src/gui/types/ipfix_socket.rs` | **sim** |
| Estatísticas e gráficos em tempo real | Bytes/pacotes por segundo, entrada/saída | `src/chart/*`, `src/networking/types/info_traffic.rs` | ideia |
| Conexões (inspeção) | Tabela de pares endereço:porta com bytes/pacotes/horários | `src/networking/manage_packets.rs`, `types/info_address_port_pair.rs` | ideia |
| Direção do tráfego e "minha rede local" | Classifica entrada/saída/local pelo endereço da placa | `src/networking/manage_packets.rs`, `types/traffic_direction.rs`, `types/my_device.rs` | ideia |
| **IPs especiais (bogon)** | Diz se um IP é privado, CGNAT, loopback, documentação, multicast… | `src/networking/types/bogon.rs` | **sim** |
| País e ASN do host remoto | Consulta MaxMind GeoLite2 (ou IPinfo) local | `src/mmdb/*`, `resources/DB/*.mmdb` | talvez (ver avisos) |
| DNS reverso dos hosts | Pool de resolução assíncrona | `src/networking/capture.rs` (`spawn_reverse_dns_pool`) | já temos |
| Serviço pela porta (6.000+) | Tabela porta/protocolo → serviço, com categoria | `src/networking/types/service.rs`, `service_query.rs`, `resources/services/*` | talvez (dados do nmap: não copiar) |
| Programa que usa a rede | Associa conexão ao processo do sistema | `src/networking/types/program_lookup.rs`, `program.rs` | ideia (agente Windows) |
| Lista negra de IPs (arquivo do usuário, com CIDR) | Destaca conexões com IPs listados | `src/networking/types/ip_blacklist.rs` | talvez |
| Favoritos | Marca hosts/serviços/programas | `src/gui/*` | não |
| Notificações (limite de dados, favorito, lista negra) | Som e aviso do sistema | `src/notifications/*` | ideia |
| Relatórios | Exporta dados das conexões | `src/report/*` | não |
| Temas, tradução para 20+ idiomas, CLI | | `src/gui/styles/*`, `src/translations/*`, `src/cli/*` | não |

## Funções úteis em detalhe

> Ao usar o código abaixo: manter os cabeçalhos de origem e `licencas/04-sniffnet-LICENSE.txt`. Optamos pelo lado MIT
> da licença dupla; se alguém preferir o lado Apache-2.0, precisa manter avisos (NOTICE, se houver) e marcar o que foi
> modificado.

### 1. Coletor IPFIX: formato no fio, templates e conversão de contadores

**O que faz e como faz (RFC 7011).** Um exportador (roteador) manda datagramas UDP para o coletor (porta **4739**).
Cada mensagem tem cabeçalho de 16 bytes: versão (`0x000A` = 10), tamanho total, hora da exportação, número de sequência e
**Observation Domain ID** (ODID). Depois vêm "sets": set 2 = **templates** (descrevem os campos: número do Information
Element — IE —, tamanho, e opcionalmente número de empresa "PEN"); set ≥ 256 = **dados**, que só podem ser lidos com o
template de mesmo número já recebido daquele exportador. O decodificador:
1. Valida versão e tamanhos (`nom`, sem `unsafe`); ignora sets de opções (3) e reservados.
2. Primeiro passe: registra os templates do datagrama no cache por `(endereço:porta do exportador, ODID, id do template)`
   (a RFC manda escopar por sessão de transporte + ODID); ignora "retirada de template" (template sem campos), como a RFC
   manda para UDP; remove campos de tamanho 0.
3. Segundo passe: para cada set de dados com template conhecido, decodifica registros em sequência (tamanho variável
   `0xFFFF`: 1 byte de tamanho, ou `0xFF` + 2 bytes), com proteção contra laço infinito.
4. Para cada IE conhecido preenche um `FlowRecord` (IPs v4/v6, portas, protocolo, MACs, VLAN, direção, início/fim em
   s/ms/µs/ns — os dois últimos em formato NTP —, contadores). Quando vários IEs preenchem o mesmo campo (ex.:
   `octetDeltaCount` e `layer2OctetDeltaCount`), uma tabela de **prioridade** decide qual vale.
5. **Biflow (RFC 5103):** IEs com PEN 29305 são o sentido inverso; viram um segundo registro com origem/destino trocados.
6. **Totais → deltas:** alguns equipamentos mandam só `octetTotalCount` (acumulado). O `BaselineCache` guarda o último
   total por fluxo e devolve a diferença; se o total diminuiu, assume que o fluxo recomeçou.
7. Caches com validade (30 min sem uso, varredura a cada 1 min, no máximo 1.000 templates e 100.000 fluxos; quando cheio,
   descarta os 25 % menos usados).

**Entradas e saídas.** Entrada: datagrama UDP + endereço de origem. Saída: registros `{src_ip, src_port, dst_ip,
dst_port, protocolo, bytes, pacotes, macs, vlan, direção, início, fim, exportador}`.

**Permissões e rede.** Só abrir uma porta UDP (sem root se ≥ 1024; 4739 já é). No roteador do cliente: configurar o
exportador IPFIX apontando para o IP da mãe (MikroTik: `/ip traffic-flow set enabled=yes` + `target` com `version=ipfix`;
pfSense/OPNsense: softflowd/NetFlow com IPFIX). **Só IPFIX (versão 10)**: NetFlow v5 e v9 têm cabeçalhos diferentes
(v9: 20 bytes, template no flowset 0) e **não** são aceitos por este código; sFlow também não.

**Dependências.** `nom` 8 (MIT), `std`. O resto (`async_channel`, `tokio::broadcast`, `InfoTraffic`, `MmdbReaders`) é da
interface do Sniffnet e deve ser trocado.

Números dos Information Elements usados (IANA):

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/ipfix/ie.rs#L1-L41 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
//! IANA-assigned IPFIX Information Element identifiers used by Sniffnet

pub(in crate::networking::ipfix) const OCTET_DELTA_COUNT: u16 = 1;
pub(in crate::networking::ipfix) const PACKET_DELTA_COUNT: u16 = 2;
pub(in crate::networking::ipfix) const PROTOCOL_IDENTIFIER: u16 = 4;
pub(in crate::networking::ipfix) const SOURCE_TRANSPORT_PORT: u16 = 7;
pub(in crate::networking::ipfix) const SOURCE_IPV4_ADDRESS: u16 = 8;
pub(in crate::networking::ipfix) const DESTINATION_TRANSPORT_PORT: u16 = 11;
pub(in crate::networking::ipfix) const DESTINATION_IPV4_ADDRESS: u16 = 12;
pub(in crate::networking::ipfix) const POST_OCTET_DELTA_COUNT: u16 = 23;
pub(in crate::networking::ipfix) const POST_PACKET_DELTA_COUNT: u16 = 24;
pub(in crate::networking::ipfix) const SOURCE_IPV6_ADDRESS: u16 = 27;
pub(in crate::networking::ipfix) const DESTINATION_IPV6_ADDRESS: u16 = 28;
pub(in crate::networking::ipfix) const SOURCE_MAC_ADDRESS: u16 = 56;
pub(in crate::networking::ipfix) const POST_DESTINATION_MAC_ADDRESS: u16 = 57;
pub(in crate::networking::ipfix) const VLAN_ID: u16 = 58;
pub(in crate::networking::ipfix) const POST_VLAN_ID: u16 = 59;
pub(in crate::networking::ipfix) const FLOW_DIRECTION: u16 = 61;
pub(in crate::networking::ipfix) const DESTINATION_MAC_ADDRESS: u16 = 80;
pub(in crate::networking::ipfix) const POST_SOURCE_MAC_ADDRESS: u16 = 81;
pub(in crate::networking::ipfix) const OCTET_TOTAL_COUNT: u16 = 85;
pub(in crate::networking::ipfix) const PACKET_TOTAL_COUNT: u16 = 86;
pub(in crate::networking::ipfix) const FLOW_START_SECONDS: u16 = 150;
pub(in crate::networking::ipfix) const FLOW_END_SECONDS: u16 = 151;
pub(in crate::networking::ipfix) const FLOW_START_MILLISECONDS: u16 = 152;
pub(in crate::networking::ipfix) const FLOW_END_MILLISECONDS: u16 = 153;
pub(in crate::networking::ipfix) const FLOW_START_MICROSECONDS: u16 = 154;
pub(in crate::networking::ipfix) const FLOW_END_MICROSECONDS: u16 = 155;
pub(in crate::networking::ipfix) const FLOW_START_NANOSECONDS: u16 = 156;
pub(in crate::networking::ipfix) const FLOW_END_NANOSECONDS: u16 = 157;
pub(in crate::networking::ipfix) const POST_OCTET_TOTAL_COUNT: u16 = 171;
pub(in crate::networking::ipfix) const POST_PACKET_TOTAL_COUNT: u16 = 172;
pub(in crate::networking::ipfix) const DOT1Q_VLAN_ID: u16 = 243;
pub(in crate::networking::ipfix) const ETHERNET_TYPE: u16 = 256;
pub(in crate::networking::ipfix) const DOT1Q_CUSTOMER_VLAN_ID: u16 = 245;
pub(in crate::networking::ipfix) const POST_DOT1Q_VLAN_ID: u16 = 254;
pub(in crate::networking::ipfix) const POST_DOT1Q_CUSTOMER_VLAN_ID: u16 = 255;
pub(in crate::networking::ipfix) const LAYER2_OCTET_DELTA_COUNT: u16 = 352;
pub(in crate::networking::ipfix) const LAYER2_OCTET_TOTAL_COUNT: u16 = 353;
pub(in crate::networking::ipfix) const POST_LAYER2_OCTET_DELTA_COUNT: u16 = 417;
pub(in crate::networking::ipfix) const POST_LAYER2_OCTET_TOTAL_COUNT: u16 = 420;
```

Formato no fio (cabeçalho, sets, templates, decodificação de registros e leitura de cada tipo de campo):

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/ipfix/wire.rs#L1-L557 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
//! RFC 7011 IPFIX wire format decoding

use crate::Protocol;
use crate::networking::ipfix::field_priority::{
    FieldPriority, bytes_delta_rank, bytes_total_rank, mac_rank, packets_delta_rank,
    packets_total_rank, timestamp_rank, vlan_rank,
};
use crate::networking::ipfix::flow_record::{FlowRecord, ReverseCounters};
use crate::networking::ipfix::ie;
use crate::networking::types::traffic_direction::TrafficDirection;
use crate::utils::types::timestamp::Timestamp;
use nom::IResult;
use nom::Parser;
use nom::bytes::complete::take;
use nom::combinator::{all_consuming, verify};
use nom::multi::many0;
use nom::number::complete::{be_u8, be_u16, be_u32};
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};

/// IPFIX version number (10)
pub(super) const IPFIX_VERSION: u16 = 0x000A;
/// The set id for a template set
pub(super) const SET_ID_TEMPLATE: u16 = 2;
/// Variable-length field length sentinel
pub(super) const VARIABLE_LENGTH: u16 = 0xFFFF;
/// Direction flag to export reverse-direction counterparts of standard IEs
pub(super) const REVERSE_PEN: u32 = 29305;
/// The minimum set id for a data set
const MIN_DATA_SET_ID: u16 = 256;
/// IPFIX header length in bytes
const MESSAGE_HEADER_LEN: u16 = 16;
/// Length of a set header in bytes
pub(super) const SET_HEADER_LEN: u16 = 4;

/// IPFIX complete message
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct IpfixMessage<'a> {
    pub(super) header: MessageHeader,
    pub(super) sets: Vec<Set<'a>>,
}

/// IPFIX message header
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct MessageHeader {
    version: u16,
    length: u16,
    export_time: u32,
    sequence_number: u32,
    pub(super) observation_domain_id: u32,
}

/// IPFIX set: either a template set or a data set
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) enum Set<'a> {
    Template(Vec<TemplateRecord>),
    Data { template_id: u16, payload: &'a [u8] },
    Ignored,
}

/// IPFIX template record, as carried in a template set
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct TemplateRecord {
    pub(super) template_id: u16,
    pub(super) fields: Vec<FieldSpec>,
}

/// IPFIX field specification, as carried in a template record
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) struct FieldSpec {
    pub(super) ie_id: u16,
    pub(super) length: u16,
    pub(super) enterprise: Option<u32>,
}

/// Parse a complete IPFIX message (header + sets)
pub(super) fn parse_message(input: &[u8]) -> IResult<&[u8], IpfixMessage<'_>> {
    let (input, header) = parse_message_header(input)?;
    // header.length includes the 16-byte header already parsed
    let payload_len = header.length - MESSAGE_HEADER_LEN;
    let (rest, payload) = take(payload_len)(input)?;
    let (_, sets) = all_consuming(many0(parse_set)).parse(payload)?;
    Ok((rest, IpfixMessage { header, sets }))
}

/// Parse an IPFIX message header (16 bytes)
fn parse_message_header(input: &[u8]) -> IResult<&[u8], MessageHeader> {
    let (input, version) = verify(be_u16, |v: &u16| *v == IPFIX_VERSION).parse(input)?;
    let (input, length) = verify(be_u16, |len| *len >= MESSAGE_HEADER_LEN).parse(input)?;
    let (input, export_time) = be_u32(input)?;
    let (input, sequence_number) = be_u32(input)?;
    let (input, observation_domain_id) = be_u32(input)?;
    Ok((
        input,
        MessageHeader {
            version,
            length,
            export_time,
            sequence_number,
            observation_domain_id,
        },
    ))
}

/// Parse a single IPFIX set
fn parse_set(input: &[u8]) -> IResult<&[u8], Set<'_>> {
    let (input, set_id) = be_u16(input)?;
    let (input, set_length) = verify(be_u16, |len| *len >= SET_HEADER_LEN).parse(input)?;
    // set_length includes the 4-byte set header already parsed
    let body_len = set_length - SET_HEADER_LEN;
    let (rest, body) = take(body_len)(input)?;

    let set = match set_id {
        SET_ID_TEMPLATE => {
            let (mut remaining, first) = parse_template_record(body)?;
            let mut templates = vec![first];
            // A UDP template definition needs a 4-byte header and at least one
            // 4-byte field specifier. A shorter tail can be set padding.
            while remaining.len() >= 8 {
                let (next, template) = parse_template_record(remaining)?;
                templates.push(template);
                remaining = next;
            }
            Set::Template(templates)
        }
        id if id >= MIN_DATA_SET_ID => Set::Data {
            template_id: id,
            payload: body,
        },
        _ => Set::Ignored,
    };

    Ok((rest, set))
}

/// Parse a single template record from a template set
fn parse_template_record(input: &[u8]) -> IResult<&[u8], TemplateRecord> {
    // ID 2 with zero fields withdraws all ordinary templates.
    let (input, (template_id, field_count)) = verify((be_u16, be_u16), |&(id, count)| {
        id >= MIN_DATA_SET_ID || (id == SET_ID_TEMPLATE && count == 0)
    })
    .parse(input)?;
    let mut remaining = input;
    let mut fields = Vec::with_capacity(field_count as usize);
    for _ in 0..field_count {
        let (next, spec) = parse_field_spec(remaining)?;
        remaining = next;
        fields.push(spec);
    }
    Ok((
        remaining,
        TemplateRecord {
            template_id,
            fields,
        },
    ))
}

/// Parse a single field specification from a template record
fn parse_field_spec(input: &[u8]) -> IResult<&[u8], FieldSpec> {
    let (input, raw_ie) = be_u16(input)?;
    let (input, length) = be_u16(input)?;
    let enterprise_bit = raw_ie & 0x8000 != 0;
    let ie_id = raw_ie & 0x7FFF;
    if enterprise_bit {
        let (input, enterprise) = be_u32(input)?;
        Ok((
            input,
            FieldSpec {
                ie_id,
                length,
                enterprise: Some(enterprise),
            },
        ))
    } else {
        Ok((
            input,
            FieldSpec {
                ie_id,
                length,
                enterprise: None,
            },
        ))
    }
}

/// Decode a single data record against its template
pub(super) fn decode_data_record<'a>(
    template: &[FieldSpec],
    input: &'a [u8],
) -> IResult<&'a [u8], FlowRecord> {
    let mut record = FlowRecord::default();
    let mut priority = FieldPriority::default();
    let mut reverse = FlowRecord::default();
    let mut reverse_priority = FieldPriority::default();
    let mut saw_reverse = false;

    let mut remaining = input;

    for spec in template {
        let (after, raw) = read_field_bytes(remaining, spec.length)?;
        remaining = after;

        match spec.enterprise {
            None => apply_ie(spec.ie_id, raw, &mut record, &mut priority),
            Some(REVERSE_PEN) => {
                saw_reverse = true;
                apply_ie(spec.ie_id, raw, &mut reverse, &mut reverse_priority);
            }
            Some(_) => {}
        }
    }

    record.reverse = saw_reverse.then_some(ReverseCounters {
        bytes_delta: reverse.bytes_delta,
        packets_delta: reverse.packets_delta,
        bytes_total: reverse.bytes_total,
        packets_total: reverse.packets_total,
    });

    Ok((remaining, record))
}

/// Read a field's bytes, handling the variable-length encoding if necessary
fn read_field_bytes(input: &[u8], declared_length: u16) -> IResult<&[u8], &[u8]> {
    if declared_length != VARIABLE_LENGTH {
        return take(declared_length)(input);
    }
    // variable length: 1-byte length, with 0xFF sentinel switching to 2-byte length
    let (input, first) = be_u8(input)?;
    if first == 0xFF {
        let (input, actual_len) = be_u16(input)?;
        return take(actual_len)(input);
    }
    take(first)(input)
}

/// Apply a single IE to the flow record, using the field priority to resolve conflicts
fn apply_ie(ie_id: u16, raw: &[u8], record: &mut FlowRecord, priority: &mut FieldPriority) {
    if apply_delta_counter_ie(ie_id, raw, record, priority)
        || apply_total_counter_ie(ie_id, raw, record, priority)
        || apply_timestamp_ie(ie_id, raw, record, priority)
        || apply_mac_ie(ie_id, raw, record, priority)
        || apply_vlan_ie(ie_id, raw, record, priority)
    {
        return;
    }

    match ie_id {
        ie::PROTOCOL_IDENTIFIER => {
            if let Some(n) = raw.first()
                && let Some(proto) = Protocol::from_number(*n)
            {
                record.protocol = Some(proto);
            }
        }
        ie::SOURCE_TRANSPORT_PORT => {
            if let Some(v) = read_port(raw) {
                record.src_port = Some(v);
            }
        }
        ie::DESTINATION_TRANSPORT_PORT => {
            if let Some(v) = read_port(raw) {
                record.dst_port = Some(v);
            }
        }
        ie::SOURCE_IPV4_ADDRESS => {
            if let Some(v) = read_ipv4(raw) {
                record.src_ip = Some(v);
            }
        }
        ie::DESTINATION_IPV4_ADDRESS => {
            if let Some(v) = read_ipv4(raw) {
                record.dst_ip = Some(v);
            }
        }
        ie::SOURCE_IPV6_ADDRESS => {
            if let Some(v) = read_ipv6(raw) {
                record.src_ip = Some(v);
            }
        }
        ie::DESTINATION_IPV6_ADDRESS => {
            if let Some(v) = read_ipv6(raw) {
                record.dst_ip = Some(v);
            }
        }
        ie::ETHERNET_TYPE => {
            if let Some(v) = read_unsigned(raw).and_then(|n| u16::try_from(n).ok()) {
                record.ether_type = Some(v);
            }
        }
        ie::FLOW_DIRECTION => {
            // 0x00 is ingress, 0x01 is egress
            if let Some(dir) = match raw.first() {
                Some(0x00) => Some(TrafficDirection::Incoming),
                Some(0x01) => Some(TrafficDirection::Outgoing),
                _ => None,
            } {
                record.direction = Some(dir);
            }
        }
        _ => {}
    }
}

/// Apply a delta counter IE, returning whether `ie_id` was one
fn apply_delta_counter_ie(
    ie_id: u16,
    raw: &[u8],
    record: &mut FlowRecord,
    priority: &mut FieldPriority,
) -> bool {
    let (rank, slot, slot_priority) = match ie_id {
        ie::OCTET_DELTA_COUNT
        | ie::LAYER2_OCTET_DELTA_COUNT
        | ie::POST_OCTET_DELTA_COUNT
        | ie::POST_LAYER2_OCTET_DELTA_COUNT => (
            bytes_delta_rank(ie_id),
            &mut record.bytes_delta,
            &mut priority.bytes_delta,
        ),
        ie::PACKET_DELTA_COUNT | ie::POST_PACKET_DELTA_COUNT => (
            packets_delta_rank(ie_id),
            &mut record.packets_delta,
            &mut priority.packets_delta,
        ),
        _ => return false,
    };

    if rank >= *slot_priority
        && let Some(v) = read_unsigned(raw)
    {
        *slot = Some(v);
        *slot_priority = rank;
    }
    true
}

/// Apply a cumulative counter IE, returning whether `ie_id` was one
fn apply_total_counter_ie(
    ie_id: u16,
    raw: &[u8],
    record: &mut FlowRecord,
    priority: &mut FieldPriority,
) -> bool {
    let (rank, slot, slot_priority) = match ie_id {
        ie::OCTET_TOTAL_COUNT
        | ie::LAYER2_OCTET_TOTAL_COUNT
        | ie::POST_OCTET_TOTAL_COUNT
        | ie::POST_LAYER2_OCTET_TOTAL_COUNT => (
            bytes_total_rank(ie_id),
            &mut record.bytes_total,
            &mut priority.bytes_total,
        ),
        ie::PACKET_TOTAL_COUNT | ie::POST_PACKET_TOTAL_COUNT => (
            packets_total_rank(ie_id),
            &mut record.packets_total,
            &mut priority.packets_total,
        ),
        _ => return false,
    };

    if rank >= *slot_priority
        && let Some(v) = read_unsigned(raw)
    {
        *slot = Some(v);
        *slot_priority = rank;
    }
    true
}

/// Apply a flow start timestamp or flow end timestamp IE, returning whether `ie_id` was one
fn apply_timestamp_ie(
    ie_id: u16,
    raw: &[u8],
    record: &mut FlowRecord,
    priority: &mut FieldPriority,
) -> bool {
    let (slot, slot_priority) = match ie_id {
        ie::FLOW_START_SECONDS
        | ie::FLOW_START_MILLISECONDS
        | ie::FLOW_START_MICROSECONDS
        | ie::FLOW_START_NANOSECONDS => (&mut record.flow_start, &mut priority.flow_start),
        ie::FLOW_END_SECONDS
        | ie::FLOW_END_MILLISECONDS
        | ie::FLOW_END_MICROSECONDS
        | ie::FLOW_END_NANOSECONDS => (&mut record.flow_end, &mut priority.flow_end),
        _ => return false,
    };

    let rank = timestamp_rank(ie_id);
    if rank >= *slot_priority
        && let Some(ts) = read_timestamp(ie_id, raw)
    {
        *slot = Some(ts);
        *slot_priority = rank;
    }
    true
}

/// Apply a MAC address IE, returning whether `ie_id` was one
fn apply_mac_ie(
    ie_id: u16,
    raw: &[u8],
    record: &mut FlowRecord,
    priority: &mut FieldPriority,
) -> bool {
    let (slot, slot_priority) = match ie_id {
        ie::SOURCE_MAC_ADDRESS | ie::POST_SOURCE_MAC_ADDRESS => {
            (&mut record.src_mac, &mut priority.src_mac)
        }
        ie::DESTINATION_MAC_ADDRESS | ie::POST_DESTINATION_MAC_ADDRESS => {
            (&mut record.dst_mac, &mut priority.dst_mac)
        }
        _ => return false,
    };

    let rank = mac_rank(ie_id);
    if rank >= *slot_priority
        && let Some(v) = read_mac(raw)
    {
        *slot = Some(v);
        *slot_priority = rank;
    }
    true
}

/// Apply a VLAN identifier IE, returning whether `ie_id` was one
fn apply_vlan_ie(
    ie_id: u16,
    raw: &[u8],
    record: &mut FlowRecord,
    priority: &mut FieldPriority,
) -> bool {
    let rank = vlan_rank(ie_id);
    if rank == 0 {
        return false;
    }

    if rank >= priority.vlan_id
        && let Some(v) = read_vlan_id(raw)
    {
        record.vlan_id = Some(v);
        priority.vlan_id = rank;
    }
    true
}

/// Read a timestamp field using the encoding its IE prescribes
fn read_timestamp(ie_id: u16, raw: &[u8]) -> Option<Timestamp> {
    match ie_id {
        ie::FLOW_START_SECONDS | ie::FLOW_END_SECONDS => read_timestamp_secs(raw),
        ie::FLOW_START_MILLISECONDS | ie::FLOW_END_MILLISECONDS => read_timestamp_ms(raw),
        ie::FLOW_START_MICROSECONDS
        | ie::FLOW_END_MICROSECONDS
        | ie::FLOW_START_NANOSECONDS
        | ie::FLOW_END_NANOSECONDS => read_timestamp_ntp(raw),
        _ => None,
    }
}

/// IPFIX `dateTimeSeconds` is 4 bytes big-endian, seconds since UNIX epoch
fn read_timestamp_secs(raw: &[u8]) -> Option<Timestamp> {
    if raw.len() != 4 {
        return None;
    }
    let secs = u32::from_be_bytes(raw.try_into().ok()?);
    Some(Timestamp::new(i64::from(secs), 0))
}

/// IPFIX `dateTimeMilliseconds` is 8 bytes big-endian, ms since UNIX epoch
fn read_timestamp_ms(raw: &[u8]) -> Option<Timestamp> {
    if raw.len() != 8 {
        return None;
    }
    let ms = u64::from_be_bytes(raw.try_into().ok()?);
    let secs = i64::try_from(ms / 1_000).ok()?;
    let usecs = i64::try_from((ms % 1_000) * 1_000).ok()?;
    Some(Timestamp::new(secs, usecs))
}

/// Seconds between the NTP epoch (1900-01-01) and the UNIX epoch (1970-01-01)
const NTP_UNIX_OFFSET: u64 = 2_208_988_800;

/// IPFIX `dateTimeMicroseconds` and `dateTimeNanoseconds` are 8-byte NTP timestamps:
/// 32 bits of seconds since 1900 followed by a 32-bit binary fraction of a second
fn read_timestamp_ntp(raw: &[u8]) -> Option<Timestamp> {
    if raw.len() != 8 {
        return None;
    }
    let ntp = u64::from_be_bytes(raw.try_into().ok()?);
    let ntp_secs = ntp >> 32;
    let fraction = ntp & 0xFFFF_FFFF;
    // pre-1970 timestamps aren't representable as a UNIX instant
    let secs = i64::try_from(ntp_secs.checked_sub(NTP_UNIX_OFFSET)?).ok()?;
    let usecs = i64::try_from((fraction * 1_000_000) >> 32).ok()?;
    Some(Timestamp::new(secs, usecs))
}

/// Read a big-endian unsigned integer of 1 to 8 bytes into a `u128`
fn read_unsigned(raw: &[u8]) -> Option<u128> {
    if raw.is_empty() || raw.len() > 8 {
        return None;
    }
    let mut buf = [0u8; 8];
    buf[8 - raw.len()..].copy_from_slice(raw);
    Some(u128::from(u64::from_be_bytes(buf)))
}

/// Read a VLAN identifier ensuring it's in the valid range
fn read_vlan_id(raw: &[u8]) -> Option<u16> {
    if raw.len() > 2 {
        return None;
    }
    let vlan_id = u16::try_from(read_unsigned(raw)?).ok()?;
    (1..4095).contains(&vlan_id).then_some(vlan_id)
}

/// Read a big-endian unsigned integer of 1 or 2 bytes into a `u16`, returning `None` for port 0
fn read_port(raw: &[u8]) -> Option<u16> {
    if raw.iter().all(|b| *b == 0) {
        return None;
    }
    match raw.len() {
        1 => Some(u16::from(raw[0])),
        2 => Some(u16::from_be_bytes([raw[0], raw[1]])),
        _ => None,
    }
}

/// Read a big-endian IPv4 address from 4 bytes
fn read_ipv4(raw: &[u8]) -> Option<IpAddr> {
    if raw.len() != 4 {
        return None;
    }
    Some(IpAddr::V4(Ipv4Addr::new(raw[0], raw[1], raw[2], raw[3])))
}

/// Read a big-endian IPv6 address from 16 bytes
fn read_ipv6(raw: &[u8]) -> Option<IpAddr> {
    if raw.len() != 16 {
        return None;
    }
    let mut octets = [0u8; 16];
    octets.copy_from_slice(raw);
    Some(IpAddr::V6(Ipv6Addr::from(octets)))
}

/// Read a big-endian MAC address from 6 bytes, returning `None` for all-zero addresses
fn read_mac(raw: &[u8]) -> Option<[u8; 6]> {
    if raw.len() != 6 || raw.iter().all(|b| *b == 0) {
        return None;
    }
    let mut mac = [0u8; 6];
    mac.copy_from_slice(raw);
    Some(mac)
}

```

Prioridade entre IEs equivalentes:

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/ipfix/field_priority.rs#L1-L82 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
use crate::networking::ipfix::ie;

/// Rank of the IE that supplied the value currently held in each record slot.
/// Used for slots that can be filled by multiple IEs, to ensure that the most preferred one is kept.
#[derive(Default)]
pub(super) struct FieldPriority {
    pub(super) bytes_delta: u8,
    pub(super) packets_delta: u8,
    pub(super) bytes_total: u8,
    pub(super) packets_total: u8,
    pub(super) flow_start: u8,
    pub(super) flow_end: u8,
    pub(super) src_mac: u8,
    pub(super) dst_mac: u8,
    pub(super) vlan_id: u8,
}

pub(super) fn bytes_delta_rank(ie_id: u16) -> u8 {
    match ie_id {
        ie::LAYER2_OCTET_DELTA_COUNT => 4,
        ie::POST_LAYER2_OCTET_DELTA_COUNT => 3,
        ie::OCTET_DELTA_COUNT => 2,
        ie::POST_OCTET_DELTA_COUNT => 1,
        _ => 0,
    }
}

pub(super) fn packets_delta_rank(ie_id: u16) -> u8 {
    match ie_id {
        ie::PACKET_DELTA_COUNT => 2,
        ie::POST_PACKET_DELTA_COUNT => 1,
        _ => 0,
    }
}

pub(super) fn bytes_total_rank(ie_id: u16) -> u8 {
    match ie_id {
        ie::LAYER2_OCTET_TOTAL_COUNT => 4,
        ie::POST_LAYER2_OCTET_TOTAL_COUNT => 3,
        ie::OCTET_TOTAL_COUNT => 2,
        ie::POST_OCTET_TOTAL_COUNT => 1,
        _ => 0,
    }
}

pub(super) fn packets_total_rank(ie_id: u16) -> u8 {
    match ie_id {
        ie::PACKET_TOTAL_COUNT => 2,
        ie::POST_PACKET_TOTAL_COUNT => 1,
        _ => 0,
    }
}

pub(super) fn timestamp_rank(ie_id: u16) -> u8 {
    match ie_id {
        ie::FLOW_START_NANOSECONDS | ie::FLOW_END_NANOSECONDS => 4,
        ie::FLOW_START_MICROSECONDS | ie::FLOW_END_MICROSECONDS => 3,
        ie::FLOW_START_MILLISECONDS | ie::FLOW_END_MILLISECONDS => 2,
        ie::FLOW_START_SECONDS | ie::FLOW_END_SECONDS => 1,
        _ => 0,
    }
}

pub(super) fn mac_rank(ie_id: u16) -> u8 {
    match ie_id {
        ie::SOURCE_MAC_ADDRESS | ie::DESTINATION_MAC_ADDRESS => 2,
        ie::POST_SOURCE_MAC_ADDRESS | ie::POST_DESTINATION_MAC_ADDRESS => 1,
        _ => 0,
    }
}

pub(super) fn vlan_rank(ie_id: u16) -> u8 {
    match ie_id {
        ie::DOT1Q_VLAN_ID => 6,
        ie::POST_DOT1Q_VLAN_ID => 5,
        ie::VLAN_ID => 4,
        ie::POST_VLAN_ID => 3,
        ie::DOT1Q_CUSTOMER_VLAN_ID => 2,
        ie::POST_DOT1Q_CUSTOMER_VLAN_ID => 1,
        _ => 0,
    }
}
```

Registro de fluxo, chave e biflow:

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/ipfix/flow_record.rs#L1-L102 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
use crate::Protocol;
use crate::networking::types::address_port_pair::AddressPortPair;
use crate::networking::types::ipfix_exporter::IpfixExporter;
use crate::networking::types::traffic_direction::TrafficDirection;
use crate::utils::types::timestamp::Timestamp;
use std::net::IpAddr;

/// `EtherType` of an ARP frame, the one non-IP flow Sniffnet keys
const ARP_ETHER_TYPE: u16 = 0x0806;

/// Decoded fields from a single data record
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(super) struct FlowRecord {
    pub(super) src_ip: Option<IpAddr>,
    pub(super) dst_ip: Option<IpAddr>,
    pub(super) src_port: Option<u16>,
    pub(super) dst_port: Option<u16>,
    pub(super) protocol: Option<Protocol>,
    pub(super) ether_type: Option<u16>,
    pub(super) bytes_delta: Option<u128>,
    pub(super) packets_delta: Option<u128>,
    pub(super) bytes_total: Option<u128>,
    pub(super) packets_total: Option<u128>,
    pub(super) src_mac: Option<[u8; 6]>,
    pub(super) dst_mac: Option<[u8; 6]>,
    pub(super) vlan_id: Option<u16>,
    pub(super) direction: Option<TrafficDirection>,
    pub(super) flow_start: Option<Timestamp>,
    pub(super) flow_end: Option<Timestamp>,
    /// Set only when the exporter sends a biflow (same flow in the opposite direction)
    pub(super) reverse: Option<ReverseCounters>,
}

impl FlowRecord {
    /// Return the key for this record, if the record is valid
    pub(super) fn get_key(&self, exporter: IpfixExporter) -> Option<AddressPortPair> {
        let src_ip = self.src_ip?;
        let dst_ip = self.dst_ip?;

        let protocol = self.protocol.or_else(|| {
            if self.ether_type == Some(ARP_ETHER_TYPE) {
                Some(Protocol::Arp)
            } else {
                None
            }
        })?;

        if !protocol.is_portless() && (self.src_port.is_none() || self.dst_port.is_none()) {
            return None;
        }

        if protocol.is_portless() && (self.src_port.is_some() || self.dst_port.is_some()) {
            return None;
        }

        let src_port = self.src_port;
        let dst_port = self.dst_port;

        Some(AddressPortPair {
            src_ip,
            src_port,
            dst_ip,
            dst_port,
            protocol,
            exporter: Some(exporter),
        })
    }

    /// The other half of an RFC 5103 biflow, as a full-fledged record
    pub(super) fn get_reverse_record(&self) -> Option<FlowRecord> {
        let reverse = self.reverse?;
        Some(FlowRecord {
            src_ip: self.dst_ip,
            dst_ip: self.src_ip,
            src_port: self.dst_port,
            dst_port: self.src_port,
            protocol: self.protocol,
            ether_type: self.ether_type,
            bytes_delta: reverse.bytes_delta,
            packets_delta: reverse.packets_delta,
            bytes_total: reverse.bytes_total,
            packets_total: reverse.packets_total,
            src_mac: self.dst_mac,
            dst_mac: self.src_mac,
            vlan_id: self.vlan_id,
            direction: self.direction.map(TrafficDirection::opposite),
            flow_start: self.flow_start,
            flow_end: self.flow_end,
            reverse: None,
        })
    }
}

/// The counters of an RFC 5103 biflow's reverse direction
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub(super) struct ReverseCounters {
    pub(super) bytes_delta: Option<u128>,
    pub(super) packets_delta: Option<u128>,
    pub(super) bytes_total: Option<u128>,
    pub(super) packets_total: Option<u128>,
}

```

Identidade do exportador:

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/types/ipfix_exporter.rs#L1-L21 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
//! Module defining the `IpfixExporter` struct, which identifies the origin of IPFIX flow records.

use std::fmt;
use std::net::IpAddr;

/// Struct representing the identity of an IPFIX exporter.
/// The transport source port is deliberately not part of the identity: it's ephemeral for most
/// exporters, so including it would make the same device appear as a new one after every restart.
#[derive(Clone, Copy, Debug, Hash, PartialEq, Eq, PartialOrd, Ord)]
pub struct IpfixExporter {
    /// Address the flow records were received from.
    pub addr: IpAddr,
    /// Observation domain declared in the IPFIX message header.
    pub observation_domain_id: u32,
}

impl fmt::Display for IpfixExporter {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{} (ODID {})", self.addr, self.observation_domain_id)
    }
}
```

Caches (templates, totais → deltas, mapa com validade):

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/ipfix/template_cache.rs#L1-L49 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
use std::net::SocketAddr;
use std::time::Instant;

use crate::networking::ipfix::ttl_map::TtlMap;
use crate::networking::ipfix::wire::FieldSpec;

/// Maximum number of templates cached
const MAX_TEMPLATES: usize = 1_000;

/// Per-exporter IPFIX template cache.
/// The cache is keyed by `(peer, observation_domain, template_id)`:
/// the spec requires scoping templates by transport session + ODID,
/// so we can't use `IpfixExporter` because also the port number is needed.
pub(super) struct TemplateCache {
    map: TtlMap<(SocketAddr, u32, u16), Vec<FieldSpec>>,
}

impl TemplateCache {
    pub(super) fn new(now: Instant) -> Self {
        Self {
            map: TtlMap::new(now, MAX_TEMPLATES),
        }
    }

    pub(super) fn insert(
        &mut self,
        peer: SocketAddr,
        observation_domain_id: u32,
        template_id: u16,
        fields: Vec<FieldSpec>,
        now: Instant,
    ) {
        self.map
            .insert((peer, observation_domain_id, template_id), fields, now);
    }

    pub(super) fn get(
        &mut self,
        peer: SocketAddr,
        observation_domain_id: u32,
        template_id: u16,
        now: Instant,
    ) -> Option<&[FieldSpec]> {
        self.map
            .get(&(peer, observation_domain_id, template_id), now)
            .map(Vec::as_slice)
    }
}

```

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/ipfix/baseline_cache.rs#L1-L62 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
use std::time::Instant;

use crate::networking::ipfix::ttl_map::TtlMap;
use crate::networking::types::address_port_pair::AddressPortPair;

/// Maximum number of baselines cached
const MAX_BASELINES: usize = 100_000;

/// Per-exporter flow cumulative counter tracking.
/// Useful because some exporters report `octetTotalCount` / `packetTotalCount` instead of the delta counters,
/// and we need to convert them to deltas for our own processing.
/// The cache is keyed by `AddressPortPair`, which already includes the exporter identity.
pub(super) struct BaselineCache {
    map: TtlMap<AddressPortPair, Baseline>,
}

#[derive(Debug, Default)]
struct Baseline {
    bytes: u128,
    packets: u128,
}

impl BaselineCache {
    pub(super) fn new(now: Instant) -> Self {
        Self {
            map: TtlMap::new(now, MAX_BASELINES),
        }
    }

    /// Turn a record's cumulative counters into the increment since the same flow's previous report
    pub(super) fn delta(
        &mut self,
        key: &AddressPortPair,
        bytes_total: Option<u128>,
        packets_total: Option<u128>,
        now: Instant,
    ) -> (u128, u128) {
        // no need to store a baseline for a flow that doesn't report any totals
        if bytes_total.is_none() && packets_total.is_none() {
            return (0, 0);
        }

        let baseline = self.map.get_or_insert_with(*key, now, Baseline::default);

        // advance stored baseline and return the increment it implies
        let step = |baseline: &mut u128, total: Option<u128>| {
            let Some(total) = total else {
                return 0;
            };
            // if total went backwards, assume the flow was restarted and take the new total in full
            let delta = total.checked_sub(*baseline).unwrap_or(total);
            *baseline = total;
            delta
        };

        (
            step(&mut baseline.bytes, bytes_total),
            step(&mut baseline.packets, packets_total),
        )
    }
}

```

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/ipfix/ttl_map.rs#L1-L115 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
use std::collections::HashMap;
use std::hash::Hash;
use std::time::{Duration, Instant};

/// How long an entry survives without being touched.
pub(super) const ENTRY_TTL: Duration = Duration::from_mins(30);

/// How often expired entries are checked for sweeping.
pub(super) const PRUNE_INTERVAL: Duration = Duration::from_mins(1);

/// Fraction of the entries evicted at once when a full map has nothing expired to drop
const EVICTION_FRACTION: usize = 4; // 25%

/// A hash map whose entries expire after a period without use, holding at most `max_entries`
pub(super) struct TtlMap<K, V> {
    map: HashMap<K, Aging<V>>,
    last_prune: Instant,
    max_entries: usize,
}

struct Aging<V> {
    value: V,
    last_used: Instant,
}

impl<K: Eq + Hash + Clone + Copy, V> TtlMap<K, V> {
    pub(super) fn new(now: Instant, max_entries: usize) -> Self {
        Self {
            map: HashMap::new(),
            last_prune: now,
            max_entries,
        }
    }

    pub(super) fn insert(&mut self, key: K, value: V, now: Instant) {
        self.maybe_prune(now);
        self.make_room(&key, now);

        self.map.insert(
            key,
            Aging {
                value,
                last_used: now,
            },
        );
    }

    pub(super) fn get(&mut self, key: &K, now: Instant) -> Option<&V> {
        self.maybe_prune(now);

        let aging = self.map.get_mut(key)?;
        aging.last_used = now;
        Some(&aging.value)
    }

    pub(super) fn get_or_insert_with(
        &mut self,
        key: K,
        now: Instant,
        default: impl FnOnce() -> V,
    ) -> &mut V {
        self.maybe_prune(now);
        self.make_room(&key, now);

        let aging = self.map.entry(key).or_insert_with(|| Aging {
            value: default(),
            last_used: now,
        });
        aging.last_used = now;
        &mut aging.value
    }

    fn maybe_prune(&mut self, now: Instant) {
        if now.duration_since(self.last_prune) < PRUNE_INTERVAL {
            return;
        }
        self.prune(now);
    }

    fn prune(&mut self, now: Instant) {
        self.map
            .retain(|_, aging| now.duration_since(aging.last_used) < ENTRY_TTL);
        self.last_prune = now;
    }

    fn make_room(&mut self, key: &K, now: Instant) {
        if self.map.len() < self.max_entries || self.map.contains_key(key) {
            return;
        }

        // expired entries are the natural candidates, whenever the last sweep happened
        self.prune(now);
        if self.map.len() < self.max_entries {
            return;
        }

        // nothing expired: drop the batch of least recently used entries
        let to_evict =
            self.map.len() - self.max_entries + (self.max_entries / EVICTION_FRACTION).max(1);
        let mut by_age: Vec<(Instant, K)> = self
            .map
            .iter()
            .map(|(key, aging)| (aging.last_used, *key))
            .collect();
        by_age.sort_unstable_by_key(|(last_used, _)| *last_used);
        for (_, key) in by_age.iter().take(to_evict) {
            self.map.remove(key);
        }
    }

    #[cfg(test)]
    pub(super) fn len(&self) -> usize {
        self.map.len()
    }
}
```

Laço do coletor e processamento do datagrama (dois passes, biflow, contadores):

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/ipfix/collect.rs#L1-L295 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
//! IPFIX collector runtime

use async_channel::Sender;
use std::net::{SocketAddr, UdpSocket};
use std::time::Instant;
use tokio::sync::broadcast::Receiver;

use crate::mmdb::types::mmdb_reader::MmdbReaders;
use crate::networking::capture::{
    AddressesResolutionState, BackendTrafficMessage, maybe_send_tick, spawn_reverse_dns_pool,
};
use crate::networking::ipfix::baseline_cache::BaselineCache;
use crate::networking::ipfix::flow_record::FlowRecord;
use crate::networking::ipfix::template_cache::TemplateCache;
use crate::networking::ipfix::wire::{Set, decode_data_record, parse_message};
use crate::networking::manage_packets::{modify_or_insert_in_map, update_connection_stats};
use crate::networking::types::address_port_pair::AddressPortPair;
use crate::networking::types::info_traffic::InfoTraffic;
use crate::networking::types::ip_blacklist::IpBlacklist;
use crate::networking::types::ipfix_exporter::IpfixExporter;
use crate::utils::types::timestamp::Timestamp;

/// Buffer size for a single UDP datagram
const RECV_BUF_LEN: usize = 65_535;

/// Max number of datagrams discarded when resuming a capture (queued on the socket while paused)
const MAX_RESUME_DRAIN: usize = 10_000;

/// State the collector needs to carry across datagrams: registered templates and cumulative counters
struct CollectorState {
    templates: TemplateCache,
    baselines: BaselineCache,
}

impl CollectorState {
    fn new(now: Instant) -> Self {
        Self {
            templates: TemplateCache::new(now),
            baselines: BaselineCache::new(now),
        }
    }
}

/// Entry point for the IPFIX collector thread (IPFIX mirror of PCAP's `parse_packets`)
pub(crate) fn collect_ipfix(
    cap_id: usize,
    socket: &UdpSocket,
    mmdb_readers: &MmdbReaders,
    ip_blacklist: &IpBlacklist,
    tx: &Sender<BackendTrafficMessage>,
    freeze_rxs: (Receiver<()>, Receiver<()>),
) {
    let (mut freeze_rx, _) = freeze_rxs;

    let mut info_traffic_msg = InfoTraffic::default();

    let mut resolutions_state = spawn_reverse_dns_pool(mmdb_readers);

    // instant of the first parsed packet plus multiples of 1 second
    let mut first_packet_ticks = None;

    // whether we've already reported to the GUI that a datagram was rejected as undecodable
    let mut rejection_reported = false;
    let mut state = CollectorState::new(Instant::now());
    let mut buf = vec![0u8; RECV_BUF_LEN];

    loop {
        // check if we need to freeze the parsing
        if freeze_rx.try_recv().is_ok() {
            // wait until unfreeze
            let _ = freeze_rx.blocking_recv();
            // discard whatever the socket queued while we were frozen
            if socket.set_nonblocking(true).is_ok() {
                let mut left = MAX_RESUME_DRAIN;
                while left > 0 && socket.recv_from(&mut buf).is_ok() {
                    left -= 1;
                }
                let _ = socket.set_nonblocking(false);
            }
            // reset the first packet ticks
            first_packet_ticks = Some(Instant::now());
        }

        let recv_res = socket.recv_from(&mut buf);

        if tx.is_closed() {
            return;
        }

        maybe_send_tick(
            cap_id,
            &mut info_traffic_msg,
            &mut first_packet_ticks,
            tx,
            &mut resolutions_state,
        );

        if let Ok((len, peer)) = recv_res {
            let Some(datagram) = buf.get(..len) else {
                continue;
            };

            if first_packet_ticks.is_none() {
                first_packet_ticks = Some(Instant::now());
            }

            info_traffic_msg.last_packet_timestamp = current_timestamp();

            let success = process_datagram(
                datagram,
                peer,
                &mut state,
                &mut info_traffic_msg,
                ip_blacklist,
                &mut resolutions_state,
            );

            if !success && !rejection_reported {
                rejection_reported = true;
                let _ = tx.send_blocking(BackendTrafficMessage::IpfixUndecodable(cap_id));
            }
        }
    }
}

fn current_timestamp() -> Timestamp {
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default();
    #[allow(clippy::cast_possible_wrap)]
    Timestamp::new(now.as_secs() as i64, i64::from(now.subsec_micros()))
}

/// Process the whole datagram and returns whether the parsing succeeded
fn process_datagram(
    bytes: &[u8],
    peer: SocketAddr,
    state: &mut CollectorState,
    info_traffic_msg: &mut InfoTraffic,
    ip_blacklist: &IpBlacklist,
    resolutions_state: &mut AddressesResolutionState,
) -> bool {
    let Ok((_, message)) = parse_message(bytes) else {
        return false;
    };

    let now = Instant::now();
    let odid = message.header.observation_domain_id;

    // first pass: parse templates so that later data sets in this datagram can reference them
    for set in &message.sets {
        if let Set::Template(records) = set {
            for record in records {
                // UDP collectors must ignore template withdrawals (RFC 7011 8.4)
                if record.fields.is_empty() {
                    continue;
                }
                // fields without bytes carry nothing but would be visited for every record:
                // without them each field takes at least one byte of the datagram
                let fields: Vec<_> = record
                    .fields
                    .iter()
                    .filter(|f| f.length != 0)
                    .copied()
                    .collect();
                state
                    .templates
                    .insert(peer, odid, record.template_id, fields, now);
            }
        }
    }

    // second pass: parse data sets and populate InfoTraffic
    for set in &message.sets {
        if let Set::Data {
            template_id,
            payload,
        } = *set
        {
            let Some(template) = state.templates.get(peer, odid, template_id, now) else {
                // no such template seen
                continue;
            };
            let mut remaining = payload;
            while !remaining.is_empty() {
                let Ok((rest, record)) = decode_data_record(template, remaining) else {
                    break;
                };
                if rest.len() >= remaining.len() {
                    // no progress: guard against infinite loops
                    break;
                }
                remaining = rest;
                // a biflow is accounted as two records
                let reverse = record.get_reverse_record();
                for flow in [Some(record), reverse].into_iter().flatten() {
                    ingest_flow_record(
                        &flow,
                        peer,
                        odid,
                        &mut state.baselines,
                        now,
                        info_traffic_msg,
                        ip_blacklist,
                        resolutions_state,
                    );
                }
            }
        }
    }

    true
}

/// Account a flow record into `InfoTraffic`
#[allow(clippy::too_many_arguments)]
fn ingest_flow_record(
    record: &FlowRecord,
    peer: SocketAddr,
    observation_domain_id: u32,
    baselines: &mut BaselineCache,
    now: Instant,
    info_traffic_msg: &mut InfoTraffic,
    ip_blacklist: &IpBlacklist,
    resolutions_state: &mut AddressesResolutionState,
) {
    let exporter = IpfixExporter {
        addr: peer.ip(),
        observation_domain_id,
    };

    let Some(key) = record.get_key(exporter) else {
        return;
    };

    let (bytes, packets) = resolve_data_amounts(record, &key, baselines, now);

    if bytes == 0 || packets == 0 {
        return;
    }

    let mac_addresses = (record.src_mac, record.dst_mac);
    let timestamps_hint = record.flow_start.zip(record.flow_end);

    let (traffic_direction, service) = modify_or_insert_in_map(
        info_traffic_msg,
        &key,
        &[],
        mac_addresses,
        None,
        record.vlan_id,
        packets,
        bytes,
        ip_blacklist,
        record.direction,
        timestamps_hint,
    );

    update_connection_stats(
        info_traffic_msg,
        resolutions_state,
        &key,
        &[],
        packets,
        bytes,
        traffic_direction,
        service,
    );
}

/// Find out how much data this flow actually carries
fn resolve_data_amounts(
    record: &FlowRecord,
    key: &AddressPortPair,
    baselines: &mut BaselineCache,
    now: Instant,
) -> (u128, u128) {
    // update baseline in any case for potential future delta computations
    let (bytes_from_baseline, packets_from_baseline) =
        baselines.delta(key, record.bytes_total, record.packets_total, now);

    let bytes = if let Some(bytes_delta) = record.bytes_delta {
        bytes_delta
    } else {
        bytes_from_baseline
    };
    let packets = if let Some(packets_delta) = record.packets_delta {
        packets_delta
    } else {
        packets_from_baseline
    };

    (bytes, packets)
}

```

**Como importar (Go, na mãe `pmon-server`).**
1. `net.ListenUDP("udp", :4739)`; buffer de 65.535; aceitar só exportadores cadastrados (lista de IPs do roteador do
   cliente) — qualquer um na rede pode mandar UDP falso.
2. Portar `wire.rs` para `encoding/binary.BigEndian` (é direto: `be_u16` → `binary.BigEndian.Uint16(b[i:])`, sempre
   conferindo o tamanho antes de fatiar). Portar `TemplateCache`/`BaselineCache`/`TtlMap` como `map` + `time.Time`.
   Esboço do cabeçalho (código nosso, não copiado):
   ```go
   type cabecalho struct{ Versao, Tam uint16; Export, Seq, ODID uint32 }
   func lerCabecalho(b []byte) (cabecalho, []byte, error) {
       if len(b) < 16 { return cabecalho{}, nil, errCurto }
       h := cabecalho{binary.BigEndian.Uint16(b), binary.BigEndian.Uint16(b[2:]),
           binary.BigEndian.Uint32(b[4:]), binary.BigEndian.Uint32(b[8:]), binary.BigEndian.Uint32(b[12:])}
       if h.Versao != 10 || int(h.Tam) < 16 || int(h.Tam) > len(b) { return h, nil, errInvalido }
       return h, b[16:h.Tam], nil
   }
   ```
3. **Agregar na mãe, não enviar fluxo a fluxo:** somar por minuto `(IP interno, IP externo/ASN, porta de destino)` e
   mandar só o "top 20 do minuto" no lote que já vai ao Patrimônio (o padrão do PMon é medir por segundo e mandar lote a
   cada 10 s). No servidor: "top consumidores de internet do cliente na última hora", "máquina X mandou 30 GB de madrugada".
4. Direção: um IP é "interno" se está nas sub-redes do cliente (já cadastradas na documentação de rede) ou é privado pelo
   `is_bogon` (item 2).
5. Usar `flow_end − flow_start` só como informação; para taxa, use os deltas por minuto (exportadores mandam fluxos
   longos em pedaços — "active timeout" — de 1 a 5 min).
6. **Testes sugeridos:** os do próprio projeto (linhas 558+ de `wire.rs` e 296+ de `collect.rs`) têm datagramas montados à
   mão — portar como tabelas em Go: template e dados no mesmo datagrama; dados de um template ainda não recebido (deve ignorar); campo de
   tamanho variável; PEN 29305 (biflow); total que volta para trás; campo truncado. Mais um teste com captura real de
   um MikroTik do cliente (gravar um datagrama em hex).

**Esforço:** médio.

### 2. Classificação de IPs especiais (bogon)

**O que faz.** Tabela fixa de faixas IPv4/IPv6 que não deveriam aparecer como endereço público na internet (RFC 6890 e
correlatas): "this network" 0/8, privados (10/8, 172.16/12, 192.168/16), CGNAT 100.64/10, loopback, link-local,
192.0.0/24, TEST-NET-1/2/3, 198.18/15 (testes de benchmark), multicast, 240/4; IPv6 `::`, `::1`, mapeado IPv4, compatível
IPv4, 100::/64, ORCHID, documentação (`2001:db8::/32`, `3fff::/20`), ULA `fc00::/7`, link-local `fe80::/10`, site-local
`fec0::/10`, multicast `ff00::/8`. `is_bogon(ip)` devolve a descrição da primeira faixa que contém o IP, ou nada.

**Usos no Patrimônio:** (a) na varredura e na topologia, marcar "IP de CGNAT" no WAN do roteador do cliente (explica
"não dá para acessar de fora" — sinal de que o provedor usa CGNAT); (b) alerta "roteador com IP de documentação/
reservado" (configuração errada); (c) no coletor IPFIX, separar tráfego interno de internet; (d) na proteção SSRF do
monitor de sites (bloquear alvos privados/loopback/link-local).

**Dependências.** `ipnet` (MIT OR Apache-2.0). Em Go: `net/netip.Prefix` (padrão); em Node: `net.BlockList` (padrão).

```rust
// Origem: https://github.com/GyulyVGC/sniffnet/blob/515fca3497a041bbc63e536858eb98e105f0abd2/src/networking/types/bogon.rs#L1-L174 — Copyright (c) 2022 Bellini Giuliano — Licença MIT (ver licencas/04-sniffnet-LICENSE.txt)
#![allow(clippy::unwrap_used)]

use ipnet::IpNet;
use std::net::IpAddr;

pub struct Bogon {
    pub ranges: Vec<IpNet>,
    pub description: &'static str,
}

// IPv4 bogons

static THIS_NETWORK: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["0.0.0.0/8".parse().unwrap()],
    description: "\"this\" network",
});

static PRIVATE_USE: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec![
        "10.0.0.0/8".parse().unwrap(),
        "172.16.0.0/12".parse().unwrap(),
        "192.168.0.0/16".parse().unwrap(),
    ],
    description: "private-use",
});

static CARRIER_GRADE: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["100.64.0.0/10".parse().unwrap()],
    description: "carrier-grade NAT",
});

static LOOPBACK: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["127.0.0.0/8".parse().unwrap()],
    description: "loopback",
});

static LINK_LOCAL: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["169.254.0.0/16".parse().unwrap()],
    description: "link local",
});

static IETF_PROTOCOL: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["192.0.0.0/24".parse().unwrap()],
    description: "IETF protocol assignments",
});

static TEST_NET_1: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["192.0.2.0/24".parse().unwrap()],
    description: "TEST-NET-1",
});

static NETWORK_INTERCONNECT: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["198.18.0.0/15".parse().unwrap()],
    description: "network interconnect device benchmark testing",
});

static TEST_NET_2: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["198.51.100.0/24".parse().unwrap()],
    description: "TEST-NET-2",
});

static TEST_NET_3: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["203.0.113.0/24".parse().unwrap()],
    description: "TEST-NET-3",
});

static MULTICAST: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["224.0.0.0/4".parse().unwrap()],
    description: "multicast",
});

static FUTURE_USE: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["240.0.0.0/4".parse().unwrap()],
    description: "future use",
});

// IPv6 bogons

static NODE_SCOPE_UNSPECIFIED: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["::/128".parse().unwrap()],
    description: "node-scope unicast unspecified",
});

static NODE_SCOPE_LOOPBACK: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["::1/128".parse().unwrap()],
    description: "node-scope unicast loopback",
});

static IPV4_MAPPED: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["::ffff:0.0.0.0/96".parse().unwrap()],
    description: "IPv4-mapped",
});

static IPV4_COMPATIBLE: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["::/96".parse().unwrap()],
    description: "IPv4-compatible",
});

static REMOTELY_TRIGGERED: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["100::/64".parse().unwrap()],
    description: "remotely triggered black hole",
});

static ORCHID: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["2001:10::/28".parse().unwrap()],
    description: "ORCHID",
});

static DOCUMENTATION_PREFIX: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec![
        "2001:db8::/32".parse().unwrap(),
        "3fff::/20".parse().unwrap(),
    ],
    description: "documentation prefix",
});

static ULA: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["fc00::/7".parse().unwrap()],
    description: "ULA",
});

static LINK_LOCAL_UNICAST: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["fe80::/10".parse().unwrap()],
    description: "link-local unicast",
});

static SITE_LOCAL_UNICAST: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["fec0::/10".parse().unwrap()],
    description: "site-local unicast",
});

static MULTICAST_V6: std::sync::LazyLock<Bogon> = std::sync::LazyLock::new(|| Bogon {
    ranges: vec!["ff00::/8".parse().unwrap()],
    description: "multicast v6",
});

// all bogons

static BOGONS: std::sync::LazyLock<Vec<&'static Bogon>> = std::sync::LazyLock::new(|| {
    vec![
        &THIS_NETWORK,
        &PRIVATE_USE,
        &CARRIER_GRADE,
        &LOOPBACK,
        &LINK_LOCAL,
        &IETF_PROTOCOL,
        &TEST_NET_1,
        &NETWORK_INTERCONNECT,
        &TEST_NET_2,
        &TEST_NET_3,
        &MULTICAST,
        &FUTURE_USE,
        &NODE_SCOPE_UNSPECIFIED,
        &NODE_SCOPE_LOOPBACK,
        &IPV4_MAPPED,
        &IPV4_COMPATIBLE,
        &REMOTELY_TRIGGERED,
        &ORCHID,
        &DOCUMENTATION_PREFIX,
        &ULA,
        &LINK_LOCAL_UNICAST,
        &SITE_LOCAL_UNICAST,
        &MULTICAST_V6,
    ]
});

pub fn is_bogon(address: &IpAddr) -> Option<&'static str> {
    for bogon in BOGONS.iter() {
        if bogon.ranges.iter().any(|net| net.contains(address)) {
            return Some(bogon.description);
        }
    }
    None
}
```

**Como importar.** Copiar a tabela para Go (`[]struct{p netip.Prefix; desc string}` com `netip.MustParsePrefix`) e para
o servidor Node (`net.BlockList` + `addSubnet`). Faltam na lista (acrescentar se usar para SSRF): `192.88.99.0/24`
(6to4 relay, obsoleto), `255.255.255.255/32` (já coberto por 240/4), `64:ff9b::/96` e `64:ff9b:1::/48` (NAT64; não são
bogon, mas apontam para IPv4 interno em algumas redes), `2002::/16` (6to4, embute IPv4 — pode embutir IP privado).
Descrições em português na tela ("rede privada", "CGNAT do provedor"…). **Testes:** os do arquivo original (linhas
176+), mais `100.64.0.1` → CGNAT, `::ffff:10.0.0.1` → mapeado IPv4.

**Esforço:** pequeno.

## Avisos

- **`resources/services/services.txt` e `categories.txt`**: o próprio arquivo diz que é gerado do `nmap-services`
  (https://raw.githubusercontent.com/nmap/nmap/master/nmap-services). O nmap usa a **Nmap Public Source License
  (NPSL)**, que restringe redistribuição em produto. **Não copiar** esses arquivos nem a tabela porta→serviço. Para
  nomes de serviço, usar o registro da IANA (`service-names-port-numbers`, domínio público na prática) ou uma lista
  própria curta (as 200 portas que importam para MSP).
- **`resources/DB/GeoLite2-Country.mmdb` e `GeoLite2-ASN.mmdb`**: base da MaxMind sob a **GeoLite2 End User License
  Agreement** (exige conta, aceitar termos, atualizar a cada 30 dias e não redistribuir livremente). **Não copiar** os
  `.mmdb`. Se quisermos país/ASN, criar conta MaxMind própria (ou IPinfo Lite, que tem licença CC BY-SA 4.0 com
  atribuição) e baixar no servidor, fora do Git.
- `resources/thesis.pdf`, auditorias e logos: não são código; não copiar.
- Capturar pacotes (pcap) nas máquinas dos clientes tem implicação forte de LGPD e de desempenho; o coletor IPFIX só
  recebe metadados (quem falou com quem, quanto), o que ainda é dado pessoal ligado ao usuário da máquina: mostrar só
  agregados ao técnico e reter por pouco tempo (ex.: 7 dias de detalhe, 90 dias de totais).
- Exportador IPFIX por UDP não tem autenticação: aceitar só de IPs cadastrados e descartar o resto.
