---
name: referencia-rede-github
description: Referência dos 20 projetos de rede (LAN/Wi-Fi) com mais estrelas no GitHub — o que cada um faz, todas as funções, como funcionam, licença e, quando a licença permite (MIT/Apache/BSD), cópia literal do código com a origem fixada no commit. Use ao implementar num sistema de gestão de TI/MSP: monitor de sites/serviços/certificado/domínio, nobreak (NUT), DHCP pirata, WS-Discovery, topologia por SNMP/LLDP/CDP/VLAN, histórico de mudanças da rede, IPAM, DNS filtrado, tráfego por programa, Wi-Fi vizinho/AP falso, detecção de varredura e beacon, disponibilidade %, página de status.
---

# Referência: 20 projetos de rede do GitHub

Montado em 28/11/2026 para o Patrimônio (Pegorim Serviços) e para reaproveitar em outros sistemas.
Cada projeto tem um arquivo em `projetos/` e a licença integral em `licencas/`.

## Regra de licença (ler antes de copiar qualquer coisa)
- **MIT, Apache-2.0, BSD:** o código está copiado literalmente nos arquivos, cada bloco com `Origem:` (link fixo no commit) e o titular.
  Ao usar: manter o aviso de copyright e a licença junto; na Apache-2.0, manter o NOTICE (se houver) e marcar o que foi modificado.
- **GPL, AGPL, EUPL e a NPSL do Nmap:** **não há código copiado** (seria obrigatório abrir o sistema inteiro).
  O arquivo explica a lógica, os protocolos e os formatos para **reescrever do zero**. O link é só para consulta.
- **Dados com licença à parte (não usar):** Trails do Maltrail (proíbe uso por MSP), arquivos de dados do Nmap, GeoLite2 (MaxMind), `services.txt` do Sniffnet (derivado do Nmap), regras ET Open/Pro e JA4+ (FoxIO).
- Itens marcados "conferir" nos arquivos (OIDs, licenças de bibliotecas citadas) não foram confirmados na fonte.

## Índice

| # | Arquivo | Projeto | Licença | Código copiado | Melhor para |
|---|---|---|---|---|---|
| 01 | projetos/01-ruview.md | ruvnet/RuView | MIT/Apache | sim | listar redes Wi-Fi vizinhas (netsh/wlanapi), canal/banda. ⚠️ projeto com alegações não comprovadas |
| 02 | projetos/02-uptime-kuma.md | louislam/uptime-kuma | MIT | sim | monitor HTTP/palavra/JSON/DNS/NTP/SNMP/TCP, certificado, domínio (RDAP), uptime %, manutenção, página de status |
| 03 | projetos/03-pi-hole.md | pi-hole/pi-hole (+FTL) | EUPL-1.2 | não | integrar pela API v6; DNS filtrado como serviço |
| 04 | projetos/04-sniffnet.md | GyulyVGC/sniffnet | MIT/Apache | sim | coletor IPFIX (fluxos do roteador), IPs especiais (bogon) |
| 05 | projetos/05-netbox.md | netbox-community/netbox | Apache-2.0 | sim | IPAM (uso de prefixo, IPs livres), VLAN, histórico antes/depois, rastreio de cabo |
| 06 | projetos/06-nmap.md | nmap/nmap | NPSL | não | ideias: serviço por banner, DHCP discover, WS-Discovery, certificado, RDP/SMB info |
| 07 | projetos/07-gatus.md | TwiN/gatus | Apache-2.0 | sim | condições de checagem, RDAP/WHOIS, TLS/STARTTLS, heartbeat, manutenção, selos SVG |
| 08 | projetos/08-gping.md | orf/gping | MIT | sim | estatística de latência (p95, jitter), ping TCP, parsers de saída do ping |
| 09 | projetos/09-checkmate.md | bluewave-labs/Checkmate | AGPL-3.0 | não | ciclo monitor→incidente, Globalping, PageSpeed, Docker |
| 10 | projetos/10-maltrail.md | stamparm/maltrail | MIT (Trails não) | sim | detectar varredura, beacon, NXDOMAIN, homógrafo; atualização segura de listas |
| 11 | projetos/11-ntopng.md | ntop/ntopng | GPL-3.0 | não | "servidor DHCP/DNS/gateway inesperado", diário de ativos |
| 12 | projetos/12-zeek.md | zeek/zeek | BSD-3 | sim | certificado vencendo, hosts/serviços conhecidos, software vulnerável, força bruta, SO pelo DHCP |
| 13 | projetos/13-netalertx.md | netalertx/NetAlertX | GPL-3.0 | não | eventos de presença ("pode dormir"), DHCP pirata, Wi-Fi Canary, importadores MikroTik/UniFi/Omada |
| 14 | projetos/14-blocky.md | 0xERR0R/blocky | Apache-2.0 | sim | DNS filtrado em Go (dependência testada), estatística 24 h, grupos/horários |
| 15 | projetos/15-suricata.md | OISF/suricata | GPL-2.0 | não | ler eve.json de um Suricata existente, JA3/JA4 |
| 16 | projetos/16-zabbix.md | zabbix/zabbix | AGPL-3.0 | não | gatilhos com histerese/nodata, manutenção, linha de base, OIDs de nobreak APC/UPS-MIB |
| 17 | projetos/17-scanopy.md | scanopy/scanopy | AGPL-3.0 | não | topologia automática: FDB, LLDP sem chute, CDP, VLAN (TP-Link), ARP, ENTITY-MIB, diff de varredura |
| 17b | projetos/17b-recog.md | rapid7/recog | BSD-2 | sim (XML) | identificar aparelho por sysDescr, banner, título HTTP, SSH |
| 18 | projetos/18-rustnet.md | domcyrus/rustnet | Apache-2.0 | sim (+port Go) | processo dono de cada conexão no Windows, achados de saúde da rede, troca de MAC (ARP spoofing) |
| 19 | projetos/19-librenms.md | librenms/librenms | GPL-3.0 | não | dependência entre aparelhos, disponibilidade %, STP, backup de config (Oxidized), busca de MAC |
| 20 | projetos/20-nut.md | networkupstools/nut | GPL-2.0+ | não (cliente Go próprio, livre) | ler nobreak pela rede (porta 3493), status OL/OB/LB, drivers brasileiros |

## Como usar
1. Ache a função na tabela e abra o arquivo do projeto: cada função útil tem "o que faz", "como faz", dependências, código (quando permitido) e **"como importar para outro sistema"** (Node/Express ou Go) com armadilhas e testes sugeridos.
2. Copiou código: leve junto o cabeçalho `Origem:` e a licença de `licencas/`.
3. Licença copyleft: implemente a partir da descrição, sem abrir o código original ao lado.
