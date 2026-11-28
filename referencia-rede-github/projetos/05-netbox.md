# 05 · NetBox (netbox-community/netbox)

| Campo | Valor |
|---|---|
| Link | https://github.com/netbox-community/netbox |
| Estrelas | ~22.000 (levantamento de 28/11/2026) |
| Commit analisado | `04bdbf464c38` (26/11/2026), versão `4.7.6` (`netbox/release.yaml`) |
| Linguagem | Python 3 + Django + PostgreSQL (biblioteca `netaddr` para IPs) |
| Licença | `Apache-2.0` (Copyright DigitalOcean, LLC; ver `NOTICE`) |
| O que a licença permite | Copiar, modificar e usar comercialmente, desde que se mantenha o texto da licença e o `NOTICE`, e se **marque nos arquivos o que foi modificado**; dá também licença de patentes dos contribuidores. |
| Maturidade | Muito madura (desde 2016, padrão de mercado como "fonte da verdade" de redes/datacenter). |

> **Obrigações da Apache-2.0 ao usar o código abaixo:** (1) manter `licencas/05-netbox-LICENSE.txt` (licença + NOTICE)
> junto do código portado; (2) manter o cabeçalho de origem de cada bloco; (3) **escrever no arquivo portado que ele foi
> modificado** (ex.: `// Modificado por Pegorim Serviços em 2026: portado de Python/Django para JS/SQLite`); (4) não usar a
> marca "NetBox" como se fosse nossa. O próprio `NOTICE` avisa que o código foi feito para o NetBox e reaproveitá-lo pode
> trazer problemas de desempenho, integridade e segurança — por isso, testar bem.

## O que o projeto faz

NetBox é o "cadastro oficial" da infraestrutura de rede: onde fica cada coisa (sites, salas, racks), o que é cada coisa
(fabricantes, modelos, dispositivos, módulos, interfaces, portas de console/energia, patch panels), como está ligada
(cabos ponta a ponta, rastreamento de caminho), e o endereçamento (IPAM: agregados, prefixos, faixas, IPs, VRFs, VLANs,
ASNs) — tudo com **histórico de alterações** de cada objeto, permissões finas, API REST/GraphQL, webhooks, scripts e
plugins. Não monitora nada: é a documentação "como deveria ser", contra a qual ferramentas comparam a realidade.
Para o Patrimônio (que já tem racks, cabos, patch panel, topologia e planta), interessam quatro motores que faltam:
**utilização e IPs livres de um prefixo**, **VLANs com faixas e VIDs livres**, **registro de mudanças com antes/depois**
e **rastreamento do caminho de um cabo** passando por patch panels.

## Lista completa de funções/recursos

| Recurso | O que faz | Onde está no código | Útil para nós? |
|---|---|---|---|
| Organização: regiões, grupos de sites, sites, locais, empresas (tenants), contatos | Hierarquia física e de clientes | `netbox/dcim/models/sites.py`, `netbox/tenancy/` | já temos (clientes/grupos) |
| Racks, reservas de rack, elevação em SVG | Desenho do rack U a U | `netbox/dcim/models/racks.py`, `netbox/dcim/svg/racks.py` | já temos |
| Fabricantes, tipos de dispositivo/módulo (biblioteca), plataformas, papéis | Modelos com portas pré-definidas | `netbox/dcim/models/devices.py`, `device_component_templates.py` | já temos (fichas técnicas) |
| Dispositivos, módulos, componentes (interfaces, console, energia, front/rear ports) | Inventário detalhado | `netbox/dcim/models/device_components.py` | parcialmente |
| **Cabos e rastreamento de caminho (CablePath / trace)** | Segue o cabo por patch panels (front↔rear) até a outra ponta | `netbox/dcim/models/cables.py`, `netbox/dcim/utils.py`, `device_components.py` (`PathEndpoint.trace`) | **sim** |
| Perfis de cabo (breakout, MPO) e posições | Cabos com várias vias | `netbox/dcim/cable_profiles.py` | não (por ora) |
| Energia: painéis, alimentações, tomadas | Cálculo de carga | `netbox/dcim/models/power.py` | já temos (elétrica) |
| Circuitos e provedores | Links de operadora (A/Z) | `netbox/circuits/` | talvez (link do provedor do cliente) |
| **IPAM: agregados, prefixos, faixas, IPs, VRFs, RIRs, papéis** | Endereçamento hierárquico | `netbox/ipam/models/ip.py`, `vrfs.py` | **sim** |
| **Utilização e IPs/prefixos livres** | % usado, primeiro IP livre, lista de livres | `netbox/ipam/models/ip.py`, `netbox/ipam/querysets.py`, `netbox/ipam/utils.py` | **sim** |
| **VLANs e grupos de VLAN (faixas de VID), tradução de VLAN, Q-in-Q** | VIDs livres, utilização | `netbox/ipam/models/vlans.py`, `netbox/ipam/utils.py` | **sim** |
| ASNs e faixas de ASN, serviços (porta/protocolo), FHRP (VRRP/HSRP) | | `netbox/ipam/models/asns.py`, `services.py`, `fhrp.py` | talvez (serviços) |
| Virtualização: clusters, VMs, interfaces virtuais | | `netbox/virtualization/` | talvez |
| Wireless: LANs Wi-Fi, enlaces ponto a ponto | | `netbox/wireless/` | talvez |
| VPN: túneis, IPsec, L2VPN | | `netbox/vpn/` | não |
| **Registro de mudanças (change logging)** | Antes/depois em JSON, usuário, ID da requisição, mensagem, retenção | `netbox/core/models/change_logging.py`, `netbox/netbox/models/features.py`, `netbox/core/signals.py`, `netbox/utilities/serialization.py`, `netbox/utilities/data.py` | **sim** |
| Diário (journaling) por objeto | Anotações com data e tipo | `netbox/extras/models/models.py` (`JournalEntry`) | já temos (RAT) |
| Campos personalizados, tags, links personalizados, templates de exportação | Personalização | `netbox/extras/` | talvez |
| Contexto de configuração e renderização de config (Jinja) | Gera config de equipamento | `netbox/extras/models/configs.py` | não |
| Regras de evento, webhooks, notificações, inscrições | Automação | `netbox/extras/events.py`, `models/notifications.py` | ideia |
| Scripts e relatórios personalizados, jobs em segundo plano | | `netbox/extras/scripts.py`, `netbox/core/jobs.py` | não |
| Dados sincronizados (Git/S3) | | `netbox/core/data_backends.py` | não |
| Busca global | Índice de busca | `netbox/netbox/search/` | já temos |
| Permissões por objeto (com filtros), tokens de API, SSO | | `netbox/users/`, `netbox/netbox/authentication/` | já temos (perms.js) |
| API REST e GraphQL | | `netbox/*/api/`, `netbox/netbox/graphql/` | não |
| Plugins | Extensões | `netbox/netbox/plugins/` | não |

## Funções úteis em detalhe

### 1. Utilização do prefixo, IPs livres e prefixos livres (IPAM)

**O que faz e como faz.**
- **Faixa utilizável** (`usable_ip_bounds`): IPv4 tira rede e broadcast, exceto /31 e /32 e prefixos marcados como
  "pool" (todos utilizáveis); IPv6 tira só o primeiro endereço (anycast do roteador da sub-rede), exceto /127 e /128.
- **Utilização** (`get_utilization`): se marcado "utilizado", 100 %; se for "contêiner", soma o tamanho dos prefixos
  filhos (`IPSet`, sem contar sobreposição duas vezes) ÷ tamanho; senão, (IPs distintos cadastrados no prefixo + IPs de
  faixas marcadas "utilizadas", sem contar duas vezes) ÷ denominador (IPv4 não-pool < /31: tamanho − 2). Limita a 100 %.
- **IPs livres** (`_available_intervals` → `available_intervals`): varre em ordem os IPs ocupados (lidos do banco em
  lotes de 5.000, retomando após o último) intercalados (`heapq.merge`) com as faixas "populadas" já fundidas
  (`_merge_intervals`), e devolve os **intervalos livres** `(início, fim)` — sem materializar milhões de IPs (importante
  em IPv6). Primeiro livre = início do primeiro intervalo.
- **Prefixos livres** (`get_available_prefixes`): `IPSet(prefixo) − IPSet(filhos)`; `get_next_available_prefix(ipset,
  tamanho)` pega o primeiro bloco onde cabe um /N e o retira do conjunto.
- **Mapa do prefixo** (`annotate_ip_space`): lista ordenada de IPs/faixas com "N IPs livres" entre eles (é o que a tela
  do NetBox mostra).
- **Hierarquia** (`rebuild_prefixes`): ordena todos os prefixos por (endereço, máscara) e usa uma **pilha** para calcular
  profundidade e número de filhos de cada um em uma passada.

**Entradas e saídas.** Entrada: prefixo (`192.168.10.0/24`), lista de IPs cadastrados, faixas (com marcações
"populada"/"utilizada"), flag pool. Saída: % de utilização, quantidade livre, primeiro livre, intervalos livres, lista
para a tela.

**Dependências.** `netaddr` (BSD-3), Django ORM + PostgreSQL (tipos `inet`/`cidr`, operadores `<<=`, índice GiST).

Prefixos livres (mixin):

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/ipam/models/ip.py#L34-L57 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
class GetAvailablePrefixesMixin:

    def get_available_prefixes(self):
        """
        Return all available prefixes within this Aggregate or Prefix as an IPSet.
        """
        params = {
            'prefix__net_contained': str(self.prefix)
        }
        if hasattr(self, 'vrf'):
            params['vrf'] = self.vrf

        child_prefixes = Prefix.objects.filter(**params).values_list('prefix', flat=True)
        return netaddr.IPSet(self.prefix) - netaddr.IPSet(child_prefixes)

    def get_first_available_prefix(self):
        """
        Return the first available child prefix within the prefix (or None).
        """
        available_prefixes = self.get_available_prefixes()
        if not available_prefixes:
            return None
        return available_prefixes.iter_cidrs()[0]

```

Prefixo: filhos, faixa utilizável, IPs livres, contagem e utilização:

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/ipam/models/ip.py#L419-L646 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
    def get_child_prefixes(self):
        """
        Return all Prefixes within this Prefix and VRF. If this Prefix is a container in the global table, return child
        Prefixes belonging to any VRF.
        """
        if self.vrf is None and self.status == PrefixStatusChoices.STATUS_CONTAINER:
            return Prefix.objects.filter(prefix__net_contained=str(self.prefix))
        return Prefix.objects.filter(prefix__net_contained=str(self.prefix), vrf=self.vrf)

    @property
    def usable_ip_bounds(self):
        """
        Return the first and last IPs considered usable for available-IP calculations.

        Pools and IPv4 /31-/32 / IPv6 /127-/128 are fully usable; otherwise IPv4 excludes
        network and broadcast, IPv6 excludes the subnet-router anycast address.
        """
        network = netaddr.IPNetwork(self.prefix)
        family = network.version
        first = network.first
        last = network.last
        mask_length = network.prefixlen

        if (
            self.is_pool
            or (family == 4 and mask_length >= 31)
            or (family == 6 and mask_length >= 127)
        ):
            return (
                netaddr.IPAddress(first, version=family),
                netaddr.IPAddress(last, version=family),
            )

        if family == 4:
            return (
                netaddr.IPAddress(first + 1, version=family),
                netaddr.IPAddress(last - 1, version=family),
            )

        return (
            netaddr.IPAddress(first + 1, version=family),
            netaddr.IPAddress(last, version=family),
        )

    @property
    def usable_size(self):
        """
        The number of usable host addresses within the prefix (excludes reserved addresses).
        """
        first_ip, last_ip = self.usable_ip_bounds
        return int(last_ip) - int(first_ip) + 1

    def get_child_ranges(self, **kwargs):
        """
        Return all IPRanges within this Prefix and VRF.
        """
        # A host BETWEEN over the prefix span uses the ipam_iprange_*_host btree indexes.
        prefix = netaddr.IPNetwork(self.prefix)
        bounds = (
            netaddr.IPAddress(prefix.first, version=prefix.version),
            netaddr.IPAddress(prefix.last, version=prefix.version),
        )
        return IPRange.objects.filter(
            vrf=self.vrf,
            start_address__host_between=bounds,
            end_address__host_between=bounds,
            **kwargs
        )

    def get_child_ips(self):
        """
        Return all IPAddresses within this Prefix and VRF. If this Prefix is a container in the global table, return
        child IPAddresses belonging to any VRF.
        """
        # A host BETWEEN over the prefix span is index-sargable without the <<= containment recheck.
        prefix = netaddr.IPNetwork(self.prefix)
        bounds = (
            netaddr.IPAddress(prefix.first, version=prefix.version),
            netaddr.IPAddress(prefix.last, version=prefix.version),
        )
        if self.vrf is None and self.status == PrefixStatusChoices.STATUS_CONTAINER:
            return IPAddress.objects.filter(address__host_between=bounds)
        return IPAddress.objects.filter(address__host_between=bounds, vrf=self.vrf)

    def get_available_ips(self):
        """
        Return all available IPs within this prefix as an IPSet.
        """
        return netaddr.IPSet(
            cidr
            for start, end in self._available_intervals()
            for cidr in netaddr.iprange_to_cidrs(start, end)
        )

    def iter_available_ips(self):
        """
        Yield the available IPs within this prefix as netaddr.IPAddress objects, in
        ascending order. Unlike get_available_ips(), consumption is lazy: stopping
        early stops reading from the database.
        """
        for start, end in self._available_intervals():
            yield from netaddr.iter_iprange(start, end)

    def get_available_ip_count(self):
        """
        Return the number of available IPs within the prefix.
        """
        first_ip, last_ip = self.usable_ip_bounds
        usable_size = int(last_ip) - int(first_ip) + 1

        populated_intervals = self.get_child_ranges(mark_populated=True).get_intervals(first_ip, last_ip)
        populated_count = sum(int(end) - int(start) + 1 for start, end in populated_intervals)

        # Populated ranges already cover the usable span; skip the child-IP count entirely.
        if populated_count >= usable_size:
            return 0

        child_ip_count = (
            self.get_child_ips()
            .filter(address__host_between=(first_ip, last_ip))
            .count_distinct_hosts(exclude_intervals=populated_intervals)
        )

        return max(usable_size - populated_count - child_ip_count, 0)

    def get_ip_usage_summary(self):
        """
        Return the available IP count and utilization together as a dict, sharing a
        single distinct-host scan. Intended for detail views rendering both values;
        list views should call get_utilization() alone, which is cheaper per row.
        """
        # Marked-utilized and container utilization need no host scan; delegate.
        if self.mark_utilized or self.status == PrefixStatusChoices.STATUS_CONTAINER:
            return {
                'available_ip_count': self.get_available_ip_count(),
                'utilization': self.get_utilization(),
            }

        first_ip, last_ip = self.usable_ip_bounds
        usable_size = int(last_ip) - int(first_ip) + 1

        populated_intervals = self.get_child_ranges(mark_populated=True).get_intervals(first_ip, last_ip)
        utilized_intervals = self.get_child_ranges(mark_utilized=True).get_intervals()

        counts = self.get_child_ips().count_distinct_hosts_pair(
            bounds=(first_ip, last_ip),
            bounded_exclude=populated_intervals,
            total_exclude=utilized_intervals,
        )

        populated_count = sum(int(end) - int(start) + 1 for start, end in populated_intervals)
        utilized_range_count = sum(int(end) - int(start) + 1 for start, end in utilized_intervals)

        prefix_size = self._get_utilization_denominator()

        return {
            'available_ip_count': max(usable_size - populated_count - counts['bounded'], 0),
            'utilization': min(float(utilized_range_count + counts['total']) / prefix_size * 100, 100),
        }

    def get_first_available_ip(self):
        """
        Return the first available IP within the prefix (or None).
        """
        first_ip, last_ip = self.usable_ip_bounds
        populated_intervals = self.get_child_ranges(mark_populated=True).get_intervals(first_ip, last_ip)

        first_available_ip = self.get_child_ips().first_available_host(
            first_ip, last_ip, exclude_intervals=populated_intervals,
        )

        if first_available_ip is None:
            return None
        return f'{first_available_ip}/{self.prefix.prefixlen}'

    def get_utilization(self):
        """
        Determine the utilization of the prefix and return it as a percentage. For Prefixes with a status of
        "container", calculate utilization based on child prefixes. For all others, count child IP addresses.
        """
        if self.mark_utilized:
            return 100

        if self.status == PrefixStatusChoices.STATUS_CONTAINER:
            queryset = Prefix.objects.filter(
                prefix__net_contained=str(self.prefix),
                vrf=self.vrf
            )
            child_prefixes = netaddr.IPSet([p.prefix for p in queryset])
            utilization = float(child_prefixes.size) / self.prefix.size * 100
        else:
            prefix_size = self._get_utilization_denominator()
            utilized_intervals = self.get_child_ranges(mark_utilized=True).get_intervals()
            utilized_range_count = sum(int(end) - int(start) + 1 for start, end in utilized_intervals)

            # Utilized ranges already saturate the prefix; skip the child-IP count.
            if utilized_range_count >= prefix_size:
                return 100

            child_ip_count = self.get_child_ips().count_distinct_hosts(
                exclude_intervals=utilized_intervals,
            )

            utilization = float(utilized_range_count + child_ip_count) / prefix_size * 100

        return min(utilization, 100)

    def _available_intervals(self):
        """
        Yield the available (start, end) host intervals within the prefix.
        """
        first_ip, last_ip = self.usable_ip_bounds
        populated_intervals = self.get_child_ranges(mark_populated=True).get_intervals(first_ip, last_ip)

        return self.get_child_ips().available_intervals(
            first_ip, last_ip, exclude_intervals=populated_intervals,
        )

    def _get_utilization_denominator(self):
        """
        The address count utilization is measured against (IPv4 non-pool prefixes
        exclude the network and broadcast addresses; IPv6 uses the full prefix size).
        """
        prefix_size = self.prefix.size
        if self.prefix.version == 4 and self.prefix.prefixlen < 31 and not self.is_pool:
            return prefix_size - 2
        return prefix_size

```

Varredura de intervalos livres e contagem distinta (queryset):

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/ipam/querysets.py#L29-L47 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
def _merge_intervals(intervals):
    """
    Return the union of (start, end) netaddr.IPAddress intervals, merged and sorted.
    """
    if not intervals:
        return []

    intervals = sorted(intervals)
    merged = [intervals[0]]

    for start, end in intervals[1:]:
        current_start, current_end = merged[-1]
        # Adjacency math in int space; netaddr raises at the address-space maximum.
        if start.version == current_end.version and int(start) <= int(current_end) + 1:
            merged[-1] = (current_start, max(current_end, end))
        else:
            merged.append((start, end))

    return merged
```

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/ipam/querysets.py#L68-L221 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
class IPAddressQuerySet(RestrictedQuerySet):

    def count_distinct_hosts(self, exclude_intervals=()):
        """
        Count distinct host addresses, optionally excluding (start, end) netaddr.IPAddress intervals.
        """
        queryset = self
        for start, end in exclude_intervals:
            queryset = queryset.exclude(address__host_between=(start, end))

        return queryset.aggregate(count=Count(HOST_ADDRESS, distinct=True))['count']

    def count_distinct_hosts_pair(self, bounds, bounded_exclude=(), total_exclude=()):
        """
        Return two distinct host counts computed in a single scan, as a dict:
        'bounded' counts hosts within the (first_ip, last_ip) bounds excluding the
        bounded_exclude intervals; 'total' counts all hosts excluding the
        total_exclude intervals. Interval arguments match the output of
        IPRangeQuerySet.get_intervals(). Avoids a second scan of the host expression
        index when both counts are needed. Use only when both counts are needed (e.g.
        Prefix.get_ip_usage_summary()); single-purpose callers should prefer
        count_distinct_hosts().
        """
        # The deduplicated column is already a bare host; plain comparisons beat
        # the host_between lookup here, which would re-wrap it in HOST()::inet.
        bounded_q = Q(host_address__range=(str(bounds[0]), str(bounds[1])))
        for start, end in bounded_exclude:
            bounded_q &= ~Q(host_address__range=(str(start), str(end)))
        total_q = Q()
        for start, end in total_exclude:
            total_q &= ~Q(host_address__range=(str(start), str(end)))

        hosts = self.order_by().annotate(host_address=HOST_ADDRESS).values('host_address').distinct()
        return hosts.aggregate(
            bounded=Count('host_address', filter=bounded_q),
            # An empty Q is falsy; fall back to a plain count of all hosts.
            total=Count('host_address', filter=total_q or None),
        )

    def _iter_distinct_hosts(self, first_ip, last_ip, batch_size):
        """
        Yield the distinct occupied hosts in [first_ip, last_ip] in ascending order,
        fetched in LIMIT batches that resume just past the last seen host. (A
        server-side cursor is unsuitable here: on autocommit connections Django
        declares it WITH HOLD, which materializes the full result at DECLARE.)
        """
        resume = first_ip
        while True:
            # order_by() first clears the default ordering, which would otherwise
            # leak into SELECT and break distinct().
            hosts = list(
                self.filter(address__host_between=(resume, last_ip))
                .order_by()
                .annotate(host_address=HOST_ADDRESS)
                .values_list('host_address', flat=True)
                .distinct()
                .order_by('host_address')[:batch_size]
            )
            for host in hosts:
                yield host.ip
            if len(hosts) < batch_size:
                return
            last_host = hosts[-1].ip
            if int(last_host) >= int(last_ip):
                return
            resume = netaddr.IPAddress(int(last_host) + 1, version=last_host.version)

    def available_intervals(self, first_ip, last_ip, exclude_intervals=(), batch_size=5000):
        """
        Yield the unoccupied (start, end) netaddr.IPAddress intervals (inclusive)
        within [first_ip, last_ip], in ascending order. exclude_intervals are
        (start, end) netaddr.IPAddress pairs; they are merged and sorted internally,
        intervals of a foreign address family are ignored, and addresses they cover
        count as occupied. Consumption is lazy: a caller that stops early stops
        fetching host batches.
        """
        if batch_size < 1:
            raise ValueError('batch_size must be greater than zero')

        first_int, last_int = int(first_ip), int(last_ip)
        version = first_ip.version

        if first_int > last_int:
            return
        # Normalize: the sweep below requires sorted, non-overlapping, same-family intervals.
        exclude_intervals = _merge_intervals([
            (start, end)
            for start, end in exclude_intervals
            if start.version == end.version == version
        ])
        intervals = [(int(start), int(end)) for start, end in exclude_intervals]

        # Fast path: one merged excluded interval covers the entire span.
        if intervals and intervals[0][0] <= first_int and intervals[0][1] >= last_int:
            return

        hosts = (
            (int(host), int(host))
            for host in self._iter_distinct_hosts(first_ip, last_ip, batch_size)
        )

        candidate = first_int
        # Ties on `start` are harmless; the sweep handles overlapping intervals.
        for start, end in heapq.merge(intervals, hosts):
            if end < candidate:
                continue
            if start > candidate:
                yield (
                    netaddr.IPAddress(candidate, version=version),
                    netaddr.IPAddress(min(start - 1, last_int), version=version),
                )
            candidate = max(candidate, end + 1)
            if candidate > last_int:
                return

        if candidate <= last_int:
            yield (
                netaddr.IPAddress(candidate, version=version),
                netaddr.IPAddress(last_int, version=version),
            )

    def first_available_host(self, first_ip, last_ip, exclude_intervals=()):
        """
        Return the first host in [first_ip, last_ip] neither present nor in an excluded interval (or None).
        """
        interval = next(self.available_intervals(first_ip, last_ip, exclude_intervals), None)
        return interval[0] if interval else None


class IPRangeQuerySet(RestrictedQuerySet):

    def get_intervals(self, first_ip=None, last_ip=None):
        """
        Return ranges as merged (start, end) netaddr.IPAddress intervals, optionally clipped to the bounds.
        """
        intervals = []

        # order_by() clears the default ordering; _merge_intervals() sorts anyway.
        for start_address, end_address in self.order_by().values_list('start_address', 'end_address'):
            start, end = start_address.ip, end_address.ip

            if first_ip is not None:
                if end < first_ip:
                    continue
                start = max(start, first_ip)

            if last_ip is not None:
                if start > last_ip:
                    continue
                end = min(end, last_ip)

            intervals.append((start, end))

        return _merge_intervals(intervals)
```

Mapa do prefixo, prefixos disponíveis, hierarquia e próximo prefixo:

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/ipam/utils.py#L33-L154 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
class AvailableIPSpace:
    """
    A representation of available IP space between two IP addresses/ranges.
    """
    size: int
    first_ip: str

    @property
    def title(self):
        if self.size == 1:
            return _('1 IP available')
        if self.size <= 65536:
            return _('{count} IPs available').format(count=self.size)
        return _('Many IPs available')


def add_requested_prefixes(parent, prefix_list, show_available=True, show_assigned=True):
    """
    Return a list of requested prefixes using show_available, show_assigned filters. If available prefixes are
    requested, create fake Prefix objects for all unallocated space within a prefix.

    :param parent: Parent Prefix instance
    :param prefix_list: Child prefixes list (or queryset)
    :param show_available: Include available prefixes.
    :param show_assigned: Show assigned prefixes.
    """
    child_prefixes = []

    # Add available prefixes to the table if requested
    if prefix_list and show_available:
        Prefix = apps.get_model('ipam', 'Prefix')

        # Find all unallocated space, add fake Prefix objects to child_prefixes.
        # IMPORTANT: These are unsaved Prefix instances (pk=None). If this is ever changed to use
        # saved Prefix instances with real pks, bulk delete will fail for mixed-type selections
        # due to single-model form validation. See: https://github.com/netbox-community/netbox/issues/21176
        available_prefixes = netaddr.IPSet(parent) ^ netaddr.IPSet([p.prefix for p in prefix_list])
        available_prefixes = [Prefix(prefix=p, status=None) for p in available_prefixes.iter_cidrs()]
        child_prefixes = child_prefixes + available_prefixes

    # Add assigned prefixes to the table if requested
    if prefix_list and show_assigned:
        child_prefixes = child_prefixes + list(prefix_list)

    # Sort child prefixes after additions
    child_prefixes.sort(key=lambda p: p.prefix)

    return child_prefixes


def annotate_ip_space(prefix, *, ip_addresses=None, ip_ranges=None):
    """
    Return a prefix's child ranges and IPs interleaved with available space records.

    :param prefix: Parent Prefix instance
    :param ip_addresses: Child IP addresses queryset (defaults to all child IPs)
    :param ip_ranges: Child IP ranges queryset (defaults to all populated child ranges)
    """
    if ip_addresses is None:
        ip_addresses = prefix.get_child_ips()
    if ip_ranges is None:
        ip_ranges = prefix.get_child_ranges(mark_populated=True)

    # Compile child objects
    records = []
    records.extend([
        (iprange.start_address.ip, iprange) for iprange in ip_ranges
    ])
    records.extend([
        (ip.address.ip, ip) for ip in ip_addresses
    ])
    records = sorted(records, key=lambda x: x[0])

    # Determine the first & last valid IP addresses in the prefix
    first_ip_in_prefix, last_ip_in_prefix = prefix.usable_ip_bounds

    if not records:
        return [
            AvailableIPSpace(
                size=int(last_ip_in_prefix - first_ip_in_prefix + 1),
                first_ip=f'{first_ip_in_prefix}/{prefix.mask_length}'
            )
        ]

    output = []
    prev_ip = None

    # Account for any available IPs before the first real IP
    if records[0][0] > first_ip_in_prefix:
        output.append(AvailableIPSpace(
            size=int(records[0][0] - first_ip_in_prefix),
            first_ip=f'{first_ip_in_prefix}/{prefix.mask_length}'
        ))

    # Add IP ranges & addresses, annotating available space in between records
    for record in records:
        if prev_ip:
            # Annotate available space
            if (diff := int(record[0]) - int(prev_ip)) > 1:
                first_skipped = f'{prev_ip + 1}/{prefix.mask_length}'
                output.append(AvailableIPSpace(
                    size=diff - 1,
                    first_ip=first_skipped
                ))

        output.append(record[1])

        # Update the previous IP address
        if hasattr(record[1], 'end_address'):
            prev_ip = record[1].end_address.ip
        else:
            prev_ip = record[0]

    # Include any remaining available IPs
    if prev_ip < last_ip_in_prefix:
        output.append(AvailableIPSpace(
            size=int(last_ip_in_prefix - prev_ip),
            first_ip=f'{prev_ip + 1}/{prefix.mask_length}'
        ))

    return output

```

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/ipam/utils.py#L214-L286 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
def rebuild_prefixes(vrf):
    """
    Rebuild the prefix hierarchy for all prefixes in the specified VRF (or global table).
    """
    Prefix = apps.get_model('ipam', 'Prefix')
    prefix_queryset = Prefix.objects.filter(vrf=vrf)

    def contains(parent, child):
        return child in parent and child != parent

    def push_to_stack(prefix):
        # Increment child count on parent nodes
        for n in stack:
            n['children'] += 1
        stack.append({
            'pk': [prefix['pk']],
            'prefix': prefix['prefix'],
            'children': 0,
        })

    stack = []
    update_queue = []
    prefixes = prefix_queryset.order_by('prefix', 'pk').values('pk', 'prefix')

    # Iterate through all Prefixes in the table, growing and shrinking the stack as we go
    for p in prefixes:

        # Grow the stack if this is a child of the most recent prefix
        if not stack or contains(stack[-1]['prefix'], p['prefix']):
            push_to_stack(p)

        # Handle duplicate prefixes
        elif stack[-1]['prefix'] == p['prefix']:
            stack[-1]['pk'].append(p['pk'])

        # If this is a sibling or parent of the most recent prefix, pop nodes from the
        # stack until we reach a parent prefix (or the root)
        else:
            while stack and not contains(stack[-1]['prefix'], p['prefix']):
                node = stack.pop()
                for pk in node['pk']:
                    update_queue.append(
                        Prefix(pk=pk, _depth=len(stack), _children=node['children'])
                    )
            push_to_stack(p)

        # Flush the update queue once it reaches 100 Prefixes
        if len(update_queue) >= 100:
            Prefix.objects.bulk_update(update_queue, ['_depth', '_children'])
            update_queue = []

    # Clear out any prefixes remaining in the stack
    while stack:
        node = stack.pop()
        for pk in node['pk']:
            update_queue.append(
                Prefix(pk=pk, _depth=len(stack), _children=node['children'])
            )

    # Final flush of any remaining Prefixes
    Prefix.objects.bulk_update(update_queue, ['_depth', '_children'])


def get_next_available_prefix(ipset, prefix_size):
    """
    Given a prefix length, allocate the next available prefix from an IPSet.
    """
    for available_prefix in ipset.iter_cidrs():
        if prefix_size >= available_prefix.prefixlen:
            allocated_prefix = f"{available_prefix.network}/{prefix_size}"
            ipset.remove(allocated_prefix)
            return allocated_prefix
    return None
```

**O que adaptar do Django (para Node + SQLite).**
1. **Sem tipo `inet` no SQLite:** guardar IPv4 como inteiro (`INTEGER`, 0…2³²−1) em colunas `ip_num`, e o prefixo como
   `rede_num` + `mascara` (+ `fim_num` = rede + 2^(32−máscara) − 1). "IP dentro do prefixo" vira `ip_num BETWEEN rede_num
   AND fim_num` com índice comum — é exatamente a técnica `host_between` que o NetBox usa por desempenho. IPv6: guardar
   como texto hexadecimal de 32 caracteres com zeros à esquerda (ordenação lexicográfica = numérica) ou `BLOB` de 16 bytes.
2. **Sem `netaddr`:** em Node, `BigInt` para IPv6 e `number` para IPv4; `IPSet` vira lista ordenada de intervalos
   `[início, fim]` com fusão (o próprio `_merge_intervals` portado). Converter intervalo em CIDRs (para mostrar
   "192.168.10.64/26 livre"): maior bloco alinhado que cabe, repetido.
3. **ORM → SQL:** `get_child_ips()` = `SELECT DISTINCT ip_num FROM ip WHERE cliente_id=? AND vrf IS ? AND ip_num BETWEEN
   ? AND ? ORDER BY ip_num`; os "lotes de 5.000" podem virar `LIMIT 5000` retomando por `ip_num > último`.
4. **VRF → "rede do cliente/local":** no MSP o mesmo `192.168.0.0/24` existe em dezenas de clientes; a chave é
   `(empresa, cliente, local/VRF, prefixo)`. Nunca comparar IPs entre clientes. Com `empresas.js`, filtrar por
   `req.company` também.
5. **Fonte dos IPs ocupados:** além dos IPs cadastrados à mão, somar os que a **varredura da mãe** encontrou (ARP/ping) e
   os reservados do DHCP — e mostrar a diferença ("ocupado mas não documentado").
6. **Testes sugeridos:** /24 vazio → 254 livres, primeiro `.1`; /31 e /32; pool; faixa populada no meio; IPs duplicados
   contam uma vez; prefixo contêiner com filhos sobrepostos; /64 IPv6 sem estourar memória (só intervalos).

**Esforço:** médio.

### 2. VLANs: grupos com faixas de VID, VIDs livres e utilização

**O que faz.** Um grupo de VLAN (por cliente/site) tem uma ou mais faixas de VID válidas (padrão 1-4094); dentro do grupo
VID e nome são únicos. VIDs livres = união das faixas − VIDs usados; próximo livre = o menor. `available_vlans_from_range`
gera os "buracos" para a tela ("VLAN 11-19 livres"); utilização = nº de VLANs ÷ total de VIDs das faixas.

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/ipam/models/vlans.py#L159-L179 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
    def get_available_vids(self):
        """
        Return all available VLANs within this group.
        """
        available_vlans = set()
        for vlan_range in self.vid_ranges:
            lower_vid, upper_vid = get_inclusive_integer_range_bounds(vlan_range)
            available_vlans.update(range(lower_vid, upper_vid + 1))
        available_vlans -= set(VLAN.objects.filter(group=self).values_list('vid', flat=True))

        return sorted(available_vlans)

    def get_next_available_vid(self):
        """
        Return the first available VLAN ID (1-4094) in the group.
        """
        available_vids = self.get_available_vids()
        if available_vids:
            return available_vids[0]
        return None

```

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/ipam/utils.py#L156-L211 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
def available_vlans_from_range(vlans, vlan_group, vid_range):
    """
    Create fake records for all gaps between used VLANs
    """
    min_vid = int(vid_range.lower) if vid_range else VLAN_VID_MIN
    max_vid = int(vid_range.upper) if vid_range else VLAN_VID_MAX

    if not vlans:
        return [{
            'vid': min_vid,
            'vlan_group': vlan_group,
            'available': max_vid - min_vid
        }]

    prev_vid = min_vid - 1
    new_vlans = []
    for vlan in vlans:

        # Ignore VIDs outside the range
        if not min_vid <= vlan.vid < max_vid:
            continue

        # Annotate any available VIDs between the previous (or minimum) VID
        # and the current VID
        if vlan.vid - prev_vid > 1:
            new_vlans.append({
                'vid': prev_vid + 1,
                'vlan_group': vlan_group,
                'available': vlan.vid - prev_vid - 1,
            })

        prev_vid = vlan.vid

    # Annotate any remaining available VLANs
    if prev_vid < max_vid - 1:
        new_vlans.append({
            'vid': prev_vid + 1,
            'vlan_group': vlan_group,
            'available': max_vid - prev_vid - 1,
        })

    return new_vlans


def add_available_vlans(vlans, vlan_group):
    """
    Create fake records for all gaps between used VLANs
    """
    new_vlans = []
    for vid_range in vlan_group.vid_ranges:
        new_vlans.extend(available_vlans_from_range(vlans, vlan_group, vid_range))

    vlans = list(vlans) + new_vlans
    vlans.sort(key=lambda v: v['vid'] if isinstance(v, dict) else v.vid)

    return vlans
```

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/ipam/querysets.py#L249-L259 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
class VLANGroupQuerySet(RestrictedQuerySet):

    def annotate_utilization(self):
        from .models import VLAN

        # NullIf guards against legacy rows where total_vlan_ids was miscounted to
        # 0 by the pre-fix VLANGroup.save(); without it, the annotation 500s.
        return self.annotate(
            vlan_count=count_related(VLAN, 'group'),
            utilization=Round(F('vlan_count') * 100.0 / NullIf(F('total_vlan_ids'), Value(0)), 2),
        )
```

**O que adaptar.** `vid_ranges` é `ArrayField(IntegerRangeField)` do PostgreSQL com limites `[inferior, superior)` (o
superior é exclusivo — atenção ao portar: `available_vlans_from_range` usa `< max_vid` por isso). No SQLite: tabela
`vlan_grupo_faixa(grupo_id, vid_ini, vid_fim)` inclusiva, e checar sobreposição na gravação. **Integração forte com o que
já temos:** a mãe lê `Q-BRIDGE-MIB` dos switches → comparar as VLANs configuradas nos switches com as documentadas
("VLAN 30 existe no switch e não está documentada"; "porta 12 deveria estar na VLAN 20"). **Testes:** grupo vazio;
VLANs fora da faixa ignoradas; duas faixas; faixa cheia → nenhum livre.

**Esforço:** pequeno.

### 3. Registro de mudanças (ObjectChange) com antes/depois

**O que faz e como faz.**
1. Cada requisição recebe um **UUID** (`request.id`, no middleware) — todas as mudanças da mesma ação (ex.: edição em
   lote) ficam ligadas.
2. Antes de alterar, o objeto tira um **instantâneo** (`snapshot()` → `serialize_object`, JSON só com campos simples e IDs
   das chaves estrangeiras, tags por nome). Se esqueceram de tirar, o sinal `pre_save` lê do banco (`snapshot_from_db`).
3. Depois de salvar (`post_save`) ou antes de apagar (`pre_delete`), cria um `ObjectChange` com: hora, usuário (e o nome
   como texto, para sobreviver à exclusão do usuário), UUID da requisição, ação (criar/alterar/apagar), tipo + id do
   objeto, objeto relacionado (ex.: interface → dispositivo, para aparecer no histórico do pai), representação em texto,
   mensagem opcional (até 200 caracteres), JSON antes e JSON depois. Só grava se houve diferença (`has_changes`).
4. Mudança de muitos-para-muitos na mesma requisição **atualiza** o registro anterior em vez de criar outro.
5. Ao apagar, também registra a alteração nos objetos que apontavam para ele (FK que vira nulo).
6. `diff()` compara antes/depois recursivamente (`deep_compare_dict`), ignorando `created`/`last_updated` e campos
   internos (`_…`).
7. Retenção: tarefa diária apaga registros mais velhos que `CHANGELOG_RETENTION` (padrão **90 dias**), com opção de manter o
   registro de criação e a última alteração de cada objeto ainda existente.

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/core/models/change_logging.py#L20-L228 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
class ObjectChange(models.Model):
    """
    Record a change to an object and the user account associated with that change. A change record may optionally
    indicate an object related to the one being changed. For example, a change to an interface may also indicate the
    parent device. This will ensure changes made to component models appear in the parent model's changelog.
    """
    time = models.DateTimeField(
        verbose_name=_('time'),
        auto_now_add=True,
        editable=False,
        db_index=True
    )
    user = models.ForeignKey(
        to=settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='changes',
        blank=True,
        null=True
    )
    user_name = models.CharField(
        verbose_name=_('user name'),
        max_length=150,
        editable=False
    )
    request_id = models.UUIDField(
        verbose_name=_('request ID'),
        editable=False,
        db_index=True
    )
    action = models.CharField(
        verbose_name=_('action'),
        max_length=50,
        choices=ObjectChangeActionChoices
    )
    changed_object_type = models.ForeignKey(
        to='contenttypes.ContentType',
        on_delete=models.PROTECT,
        related_name='+'
    )
    changed_object_id = models.PositiveBigIntegerField()
    changed_object = GenericForeignKey(
        ct_field='changed_object_type',
        fk_field='changed_object_id'
    )
    related_object_type = models.ForeignKey(
        to='contenttypes.ContentType',
        on_delete=models.PROTECT,
        related_name='+',
        blank=True,
        null=True
    )
    related_object_id = models.PositiveBigIntegerField(
        blank=True,
        null=True
    )
    related_object = GenericForeignKey(
        ct_field='related_object_type',
        fk_field='related_object_id'
    )
    object_repr = models.CharField(
        max_length=200,
        editable=False
    )
    message = models.CharField(
        verbose_name=_('message'),
        max_length=200,
        editable=False,
        blank=True
    )
    prechange_data = models.JSONField(
        verbose_name=_('pre-change data'),
        editable=False,
        blank=True,
        null=True
    )
    postchange_data = models.JSONField(
        verbose_name=_('post-change data'),
        editable=False,
        blank=True,
        null=True
    )

    objects = ObjectChangeQuerySet.as_manager()

    class Meta:
        ordering = ['-time']
        indexes = (
            models.Index(fields=('changed_object_type', 'changed_object_id')),
            models.Index(fields=('related_object_type', 'related_object_id')),
        )
        verbose_name = _('object change')
        verbose_name_plural = _('object changes')

    def __str__(self):
        return '{} {} {} by {}'.format(
            self.changed_object_type,
            self.object_repr,
            self.get_action_display().lower(),
            self.user_name
        )

    def clean(self):
        super().clean()

        # Validate the assigned object type
        if not has_feature(self.changed_object_type, 'change_logging'):
            raise ValidationError(
                _("Change logging is not supported for this object type ({type}).").format(
                    type=self.changed_object_type
                )
            )

    def save(self, *args, **kwargs):

        # Record the user's name and the object's representation as static strings
        if not self.user_name:
            self.user_name = self.user.username
        if not self.object_repr:
            self.object_repr = str(self.changed_object)

        return super().save(*args, **kwargs)

    def get_absolute_url(self):
        return reverse('core:objectchange', args=[self.pk])

    def get_action_color(self):
        return ObjectChangeActionChoices.colors.get(self.action)

    @cached_property
    def has_changes(self):
        return self.prechange_data != self.postchange_data

    @cached_property
    def diff_exclude_fields(self):
        """
        Return a set of attributes which should be ignored when calculating a diff
        between the pre- and post-change data. (For instance, it would not make
        sense to compare the "last updated" times as these are expected to differ.)
        """
        model = self.changed_object_type.model_class()
        attrs = set()

        # model_class() returns None when the model's app is no longer installed
        # (e.g. a removed plugin); there are no fields to exclude, and the
        # issubclass() checks below would raise TypeError on None.
        if model is None:
            return attrs

        # Exclude auto-populated change tracking fields
        if issubclass(model, ChangeLoggingMixin):
            attrs.update({'created', 'last_updated'})

        # Exclude trigger-maintained ltree columns (path and the optional sort_path)
        from netbox.models.ltree import LtreeModel
        if issubclass(model, LtreeModel):
            attrs.update({'path', 'sort_path'})

        # Exclude MPTT bookkeeping columns for the deprecated MPTT-backed
        # NestedGroupModel still shipped for plugin compatibility.
        from mptt.models import MPTTModel
        if issubclass(model, MPTTModel):
            attrs.update({'lft', 'rght', 'tree_id', 'level'})

        return attrs

    def get_clean_data(self, prefix):
        """
        Return only the pre-/post-change attributes which are relevant for calculating a diff.
        """
        ret = {}
        change_data = getattr(self, f'{prefix}_data') or {}
        for k, v in change_data.items():
            if k not in self.diff_exclude_fields and not k.startswith('_'):
                ret[k] = v
        return ret

    @cached_property
    def prechange_data_clean(self):
        return self.get_clean_data('prechange')

    @cached_property
    def postchange_data_clean(self):
        return self.get_clean_data('postchange')

    def diff(self):
        """
        Return a dictionary of pre- and post-change values for attributes which have changed.
        """
        prechange_data = self.prechange_data_clean
        postchange_data = self.postchange_data_clean

        # Determine which attributes have changed
        if self.action == ObjectChangeActionChoices.ACTION_CREATE:
            changed_attrs = sorted(postchange_data.keys())
            return {
                'pre': {k: prechange_data.get(k) for k in changed_attrs},
                'post': {k: postchange_data.get(k) for k in changed_attrs},
            }
        if self.action == ObjectChangeActionChoices.ACTION_DELETE:
            changed_attrs = sorted(prechange_data.keys())
            return {
                'pre': {k: prechange_data.get(k) for k in changed_attrs},
                'post': {k: postchange_data.get(k) for k in changed_attrs},
            }
        diff_added, diff_removed = deep_compare_dict(prechange_data, postchange_data)
        return {
            'pre': dict(sorted(diff_removed.items())),
            'post': dict(sorted(diff_added.items())),
        }
```

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/netbox/models/features.py#L61-L148 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
class ChangeLoggingMixin(DeleteMixin, models.Model):
    """
    Provides change logging support for a model. Adds the `created` and `last_updated` fields.
    """
    created = models.DateTimeField(
        verbose_name=_('created'),
        auto_now_add=True,
        blank=True,
        null=True
    )
    last_updated = models.DateTimeField(
        verbose_name=_('last updated'),
        auto_now=True,
        blank=True,
        null=True
    )

    class Meta:
        abstract = True

    def __init__(self, *args, **kwargs):
        changelog_message = kwargs.pop('changelog_message', None)
        super().__init__(*args, **kwargs)
        self._changelog_message = changelog_message

    def serialize_object(self, exclude=None):
        """
        Return a JSON representation of the instance. Models can override this method to replace or extend the default
        serialization logic provided by the `serialize_object()` utility function.

        Args:
            exclude: An iterable of attribute names to omit from the serialized output
        """
        return serialize_object(self, exclude=exclude or [])

    def snapshot(self):
        """
        Save a snapshot of the object's current state in preparation for modification. The snapshot is saved as
        `_prechange_snapshot` on the instance.
        """
        exclude_fields = []
        if get_config().CHANGELOG_SKIP_EMPTY_CHANGES:
            exclude_fields = ['last_updated',]

        self._prechange_snapshot = self.serialize_object(exclude=exclude_fields)
    snapshot.alters_data = True

    def snapshot_from_db(self, using=None):
        """
        Snapshot the stored copy of an object being saved without a snapshot. The snapshot is discarded once the
        save has been logged.
        """
        model = self.__class__
        db = using or router.db_for_write(model, instance=self)
        if (original := model._base_manager.using(db).filter(pk=self.pk).first()) is None:
            return
        logger.warning(f"No pre-change snapshot taken for {model._meta.label} {self.pk}; reading it from the database")
        original.snapshot()
        self._prechange_snapshot = original._prechange_snapshot
        self._prechange_snapshot_from_db = True
    snapshot_from_db.alters_data = True

    def to_objectchange(self, action):
        """
        Return a new ObjectChange representing a change made to this object. This will typically be called automatically
        by ChangeLoggingMiddleware.
        """
        # TODO: Fix circular import
        from core.models import ObjectChange

        exclude = []
        if get_config().CHANGELOG_SKIP_EMPTY_CHANGES:
            exclude = ['last_updated']

        objectchange = ObjectChange(
            changed_object=self,
            object_repr=str(self)[:200],
            action=action,
            message=self._changelog_message or '',
        )
        if hasattr(self, '_prechange_snapshot'):
            objectchange.prechange_data = self._prechange_snapshot
        if action in (ObjectChangeActionChoices.ACTION_CREATE, ObjectChangeActionChoices.ACTION_UPDATE):
            self._postchange_snapshot = self.serialize_object(exclude=exclude)
            objectchange.postchange_data = self._postchange_snapshot

        return objectchange
    to_objectchange.alters_data = True
```

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/utilities/serialization.py#L15-L51 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
def serialize_object(obj, resolve_tags=True, extra=None, exclude=None):
    """
    Return a generic JSON representation of an object using Django's built-in serializer. (This is used for things like
    change logging, not the REST API.) Optionally include a dictionary to supplement the object data. A list of keys
    can be provided to exclude them from the returned dictionary.

    Args:
        obj: The object to serialize
        resolve_tags: If true, any assigned tags will be represented by their names
        extra: Any additional data to include in the serialized output. Keys provided in this mapping will
            override object attributes.
        exclude: An iterable of attributes to exclude from the serialized output
    """
    json_str = serializers.serialize('json', [obj])
    data = json.loads(json_str)[0]['fields']
    exclude = exclude or []

    # Include custom_field_data as "custom_fields"
    if 'custom_field_data' in data:
        data['custom_fields'] = data.pop('custom_field_data')

    # Resolve any assigned tags to their names. Check for tags cached on the instance;
    # fall back to using the manager.
    if resolve_tags and is_taggable(obj):
        tags = getattr(obj, '_tags', None) or obj.tags.all()
        data['tags'] = sorted([tag.name for tag in tags])

    # Skip any excluded attributes
    for key in list(data.keys()):
        if key in exclude:
            data.pop(key)

    # Append any extra data
    if extra is not None:
        data.update(extra)

    return data
```

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/utilities/data.py#L90-L116 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
def deep_compare_dict(source_dict, destination_dict, exclude=tuple()):
    """
    Return a two-tuple of dictionaries (added, removed) representing the differences between source_dict and
    destination_dict. For values which are themselves dicts, the comparison is performed recursively such that only
    the changed keys within the nested dict are included. `exclude` is a list or tuple of keys to be ignored.
    """
    added = {}
    removed = {}

    all_keys = set(source_dict) | set(destination_dict)
    for key in all_keys:
        if key in exclude:
            continue
        src_val = source_dict.get(key)
        dst_val = destination_dict.get(key)
        if src_val == dst_val:
            continue
        if isinstance(src_val, dict) and isinstance(dst_val, dict):
            sub_added, sub_removed = deep_compare_dict(src_val, dst_val)
            if sub_added or sub_removed:
                added[key] = sub_added
                removed[key] = sub_removed
        else:
            added[key] = dst_val
            removed[key] = src_val

    return added, removed
```

Os sinais que disparam o registro (criação/alteração e exclusão):

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/core/signals.py#L106-L187 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
@receiver((post_save, m2m_changed))
def handle_changed_object(sender, instance, **kwargs):
    """
    Fires when an object is created or updated.
    """
    m2m_changed = False

    if not hasattr(instance, 'to_objectchange'):
        return

    # Get the current request, or bail if not set
    request = current_request.get()
    if request is None:
        return

    # Determine the type of change being made
    if kwargs.get('created'):
        event_type = OBJECT_CREATED
    elif 'created' in kwargs:
        event_type = OBJECT_UPDATED
    elif kwargs.get('action') in ['post_add', 'post_remove'] and kwargs['pk_set']:
        # m2m_changed with objects added or removed
        m2m_changed = True
        event_type = OBJECT_UPDATED
    elif kwargs.get('action') == 'post_clear':
        # Handle clearing of an M2M field
        if kwargs.get('model') == Tag and getattr(instance, '_prechange_snapshot', {}).get('tags'):
            # Handle generation of M2M changes for Tags which have a previous value (ignoring changes where the
            # prechange snapshot is empty)
            m2m_changed = True
            event_type = OBJECT_UPDATED
        else:
            # Other endpoints are unimpacted as they send post_add and post_remove
            # This will impact changes that utilize clear() however so we may want to give consideration for this branch
            return
    else:
        return

    # Create/update an ObjectChange record for this change
    action = {
        OBJECT_CREATED: ObjectChangeActionChoices.ACTION_CREATE,
        OBJECT_UPDATED: ObjectChangeActionChoices.ACTION_UPDATE,
        OBJECT_DELETED: ObjectChangeActionChoices.ACTION_DELETE,
    }[event_type]
    objectchange = instance.to_objectchange(action)
    object_change_id = None
    # If this is a many-to-many field change, check for a previous ObjectChange instance recorded
    # for this object by this request and update it
    if m2m_changed and (
        prev_change := ObjectChange.objects.filter(
            changed_object_type=ContentType.objects.get_for_model(instance),
            changed_object_id=instance.pk,
            request_id=request.id
        ).first()
    ):
        prev_change.postchange_data = objectchange.postchange_data
        prev_change.save()
        object_change_id = prev_change.pk
    elif objectchange and objectchange.has_changes:
        objectchange.user = request.user
        objectchange.request_id = request.id
        objectchange.save()
        object_change_id = objectchange.pk

    # Ensure that we're working with fresh M2M assignments
    if m2m_changed:
        instance.refresh_from_db()

    # Enqueue the object for event processing
    queue = events_queue.get()
    enqueue_event(queue, instance, request, event_type, object_change_id=object_change_id)
    events_queue.set(queue)

    # Discard a snapshot read from the database only once the event has captured it
    if instance.__dict__.pop('_prechange_snapshot_from_db', False):
        instance.__dict__.pop('_prechange_snapshot', None)

    # Increment metric counters
    if event_type == OBJECT_CREATED:
        model_inserts.labels(instance._meta.model_name).inc()
    elif event_type == OBJECT_UPDATED:
        model_updates.labels(instance._meta.model_name).inc()
```

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/core/signals.py#L190-L286 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
@receiver(pre_delete)
def handle_deleted_object(sender, instance, **kwargs):
    """
    Fires when an object is deleted.
    """
    # Run any deletion protection rules for the object. Note that this must occur prior
    # to queueing any events for the object being deleted, in case a validation error is
    # raised, causing the deletion to fail.
    model_name = f'{sender._meta.app_label}.{sender._meta.model_name}'
    validators = get_config_value_ci(get_config().PROTECTION_RULES, model_name, default=[])
    try:
        run_validators(instance, validators)
    except ValidationError as e:
        raise AbortRequest(
            _("Deletion is prevented by a protection rule: {message}").format(message=e)
        )

    # Get the current request, or bail if not set
    request = current_request.get()
    if request is None:
        return

    # Check whether we've already processed a pre_delete signal for this object. (This can
    # happen e.g. when both a parent object and its child are deleted simultaneously, due
    # to cascading deletion.)
    if not hasattr(_signals_received, 'pre_delete'):
        _signals_received.pre_delete = set()
    signature = (ContentType.objects.get_for_model(instance), instance.pk)
    if signature in _signals_received.pre_delete:
        return
    _signals_received.pre_delete.add(signature)

    # Record an ObjectChange if applicable
    object_change_id = None
    if hasattr(instance, 'to_objectchange'):
        if hasattr(instance, 'snapshot') and not getattr(instance, '_prechange_snapshot', None):
            instance.snapshot()
        objectchange = instance.to_objectchange(ObjectChangeActionChoices.ACTION_DELETE)
        objectchange.user = request.user
        objectchange.request_id = request.id
        objectchange.save()
        object_change_id = objectchange.pk

    # Django does not automatically send an m2m_changed signal for the reverse direction of a
    # many-to-many relationship (see https://code.djangoproject.com/ticket/17688), so we need to
    # trigger one manually. We do this by checking for any reverse M2M relationships on the
    # instance being deleted, and explicitly call .remove() on the remote M2M field to delete
    # the association. This triggers an m2m_changed signal with the `post_remove` action type
    # for the forward direction of the relationship, ensuring that the change is recorded.
    # Similarly, for many-to-one relationships, we set the value on the related object to None
    # and save it to trigger a change record on that object.
    #
    # Skip this for private models (e.g. CablePath) whose lifecycle is an internal
    # implementation detail. Django's on_delete handlers (e.g. SET_NULL) already take
    # care of the database integrity; recording changelog entries for the related
    # objects would be spurious. (Ref: #21390)
    if not getattr(instance, '_netbox_private', False):
        for relation in instance._meta.related_objects:
            if type(relation) not in [ManyToManyRel, ManyToOneRel]:
                continue
            related_model = relation.related_model
            related_field_name = relation.remote_field.name
            if not issubclass(related_model, ChangeLoggingMixin):
                # We only care about triggering the m2m_changed signal for models which support
                # change logging
                continue
            related_object_type = ContentType.objects.get_for_model(related_model)
            for obj in related_model.objects.filter(**{related_field_name: instance.pk}):
                # Skip any related object that is itself being deleted as part of this same
                # operation (e.g. a sibling caught up in the same cascade). Its deletion has
                # already been recorded, so nulling the FK and saving here would record an
                # UPDATE ObjectChange *after* the object's DELETE, corrupting the changelog and
                # breaking branch replay. (Ref: #22270)
                #
                # Note this is order-dependent: it only fires once the related object's own
                # pre_delete has run (adding it to the set). If the cascade happens to delete
                # this instance *before* the related object, the guard won't trigger and the
                # related object still gets an UPDATE — but in the harmless UPDATE-then-DELETE
                # order, not the corrupting DELETE-then-UPDATE order. Fully suppressing it in
                # every ordering would require the complete deletion set, which isn't available
                # from a pre_delete signal.
                if (related_object_type, obj.pk) in _signals_received.pre_delete:
                    continue
                obj.snapshot()  # Ensure the change record includes the "before" state
                if type(relation) is ManyToManyRel:
                    getattr(obj, related_field_name).remove(instance)
                elif type(relation) is ManyToOneRel and relation.null and relation.on_delete not in (CASCADE, RESTRICT):
                    setattr(obj, related_field_name, None)
                    obj.save()

    # Enqueue the object for event processing
    queue = events_queue.get()
    enqueue_event(queue, instance, request, OBJECT_DELETED, object_change_id=object_change_id)
    events_queue.set(queue)

    # Increment metric counters
    model_deletes.labels(instance._meta.model_name).inc()
```

Retenção (`prune_changelog`, linhas 126-174): https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/core/jobs.py#L126-L174 . UUID por requisição:
https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/netbox/middleware.py#L63-L74 .

**O que adaptar do Django.** Não há "sinais" nem ORM no Patrimônio: o equivalente é **uma função central**
`registrarMudanca(db, req, {tipo, id, acao, antes, depois, relacionadoTipo, relacionadoId, mensagem})` chamada dentro da
mesma transação do `UPDATE/INSERT/DELETE` (o `better-sqlite3`/`node:sqlite` é síncrono, então `db.transaction()` cobre os
dois). Passos:
1. Middleware Express: `req.id = crypto.randomUUID()`.
2. Antes do `UPDATE`: `SELECT * FROM tabela WHERE id=?` → `antes`; depois: de novo → `depois`; tirar campos internos e
   **segredos** (senha SNMP, senha Wi-Fi, chave) — o NetBox não tem esse problema porque não guarda segredos; nós
   guardamos: gravar `"***alterado***"` em vez do valor.
3. Tabela `mudanca(id, ts, usuario_id, usuario_nome, req_id, acao, tipo, obj_id, rel_tipo, rel_id, repr, mensagem,
   antes_json, depois_json)` com índices `(tipo, obj_id)` e `(rel_tipo, rel_id)`; `ALTER TABLE` idempotente, também nos
   bancos das empresas (`tenants.js`), cada empresa com o seu histórico.
4. Tela "Histórico" em cada item/cliente com o `diff` (porta do `deep_compare_dict` em JS, 20 linhas).
5. **Mudanças que vêm da rede, não de pessoas** (o que o contexto pede: "aparelho novo", "porta mudou"): registrar com
   `usuario_nome = "Varredura automática"` e `rel = cliente`; assim o mesmo histórico mostra "porta 7 do switch: antes
   MAC aa:bb…, depois cc:dd…".
6. Retenção configurável (90 dias) por tarefa diária; LGPD: o histórico pode conter dado pessoal (nome de usuário, e-mail)
   — entra no relatório de dados do titular.
7. **Testes:** criar/alterar/apagar geram 1 registro cada; alteração sem diferença não gera; segredo nunca aparece no
   JSON; edição em lote compartilha o `req_id`; registro em empresa A não aparece na B.

**Esforço:** médio.

### 4. Rastreamento do caminho do cabo (CablePath / trace)

**O que faz e como faz.** O caminho é uma lista de "passos" alternando **pontas → cabos → pontas**: `[[Interface 1],
[Cabo A], [Front Port 1, Front Port 2], [Rear Port 1], [Cabo B], [Rear Port 2], [Front Port 3], [Cabo C], [Interface 2]]`
(cada nó é `"<tipo>:<id>"`). Algoritmo (`from_origin`), por segmento:
1. Registra as pontas de origem; acha os cabos (ou enlaces sem fio) ligados a elas; se nenhum, termina (se for a primeira,
   não há caminho).
2. Registra os cabos; se algum não está "conectado", o caminho fica "inativo".
3. Acha as pontas do outro lado do cabo (lado A ↔ B).
4. Decide o próximo salto: **porta frontal de patch panel → porta traseira** correspondente (tabela `PortMapping`, com
   **pilha de posições** para painéis/cassetes de várias vias), **traseira → frontal**, circuito A ↔ Z, ou fim (chegou numa
   interface = caminho **completo**).
5. Marca **dividido** (`is_split`) quando uma traseira de várias posições não tem contexto, quando os tipos divergem, ou
   quando ramos vão para destinos diferentes.
6. Grava `path`, `_nodes` (lista achatada para busca "quais caminhos passam por este cabo?") e um atalho `_path` na origem.
   Qualquer mudança em cabo/porta **refaz** os caminhos afetados (`rebuild_paths`: busca os caminhos que contêm o nó e os
   recria a partir das origens, numa transação).
7. `PathEndpoint.trace()` junta caminhos ligados por "ponte" (interface → interface) e devolve trincas
   `(pontas A, cabos, pontas B)` para desenhar em SVG; `get_total_length()` soma o comprimento dos cabos.

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/dcim/models/cables.py#L846-L1313 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
class CablePath(models.Model):
    """
    A CablePath instance represents the physical path from a set of origin nodes to a set of destination nodes,
    including all intermediate elements.

    `path` contains the ordered set of nodes, arranged in lists of (type, ID) tuples. (Each cable in the path can
    terminate to one or more objects.)  For example, consider the following
    topology:

                     A                              B                              C
        Interface 1 --- Front Port 1 | Rear Port 1 --- Rear Port 2 | Front Port 3 --- Interface 2
                        Front Port 2                                 Front Port 4

    This path would be expressed as:

    CablePath(
        path = [
            [Interface 1],
            [Cable A],
            [Front Port 1, Front Port 2],
            [Rear Port 1],
            [Cable B],
            [Rear Port 2],
            [Front Port 3, Front Port 4],
            [Cable C],
            [Interface 2],
        ]
    )

    `is_active` is set to True only if every Cable within the path has a status of "connected". `is_complete` is True
    if the instance represents a complete end-to-end path from origin(s) to destination(s). `is_split` is True if the
    path diverges across multiple cables.

    `_nodes` retains a flattened list of all nodes within the path to enable simple filtering.
    """
    path = models.JSONField(
        verbose_name=_('path'),
        default=list
    )
    is_active = models.BooleanField(
        verbose_name=_('is active'),
        default=False
    )
    is_complete = models.BooleanField(
        verbose_name=_('is complete'),
        default=False
    )
    is_split = models.BooleanField(
        verbose_name=_('is split'),
        default=False
    )
    _nodes = PathField()

    _netbox_private = True

    class Meta:
        indexes = (
            # GIN index supports @> operator used by `_nodes__contains` lookups,
            # which fire on every cable/termination delete and path retrace.
            GinIndex(fields=('_nodes',)),
        )
        verbose_name = _('cable path')
        verbose_name_plural = _('cable paths')

    def __str__(self):
        return f"Path #{self.pk}: {len(self.path)} hops"

    def save(self, *args, **kwargs):

        # Save the flattened nodes list
        self._nodes = list(itertools.chain(*self.path))

        super().save(*args, **kwargs)

        # Record a direct reference to this CablePath on its originating object(s). Only PathEndpoint
        # subclasses carry the denormalized `_path` back-reference; other valid origins (e.g.
        # CircuitTermination) do not, so skip the update for them.
        origin_model = self.origin_type.model_class()
        if issubclass(origin_model, PathEndpoint):
            origin_ids = [decompile_path_node(node)[1] for node in self.path[0]]
            chunked_update(origin_model.objects.filter(pk__in=origin_ids), _path=self.pk)

    def delete(self, *args, **kwargs):
        # Mirror save() - clear _path on origins to prevent stale references
        # in table views that render _path.destinations. Only PathEndpoint subclasses carry `_path`.
        if self.path:
            origin_model = self.origin_type.model_class()
            if issubclass(origin_model, PathEndpoint):
                origin_ids = [decompile_path_node(node)[1] for node in self.path[0]]
                chunked_update(origin_model.objects.filter(pk__in=origin_ids, _path=self.pk), _path=None)

        super().delete(*args, **kwargs)

    @property
    def origin_type(self):
        if self.path:
            ct_id, _ = decompile_path_node(self.path[0][0])
            return ContentType.objects.get_for_id(ct_id)
        return None

    @property
    def destination_type(self):
        if self.is_complete:
            ct_id, _ = decompile_path_node(self.path[-1][0])
            return ContentType.objects.get_for_id(ct_id)
        return None

    @property
    def _path_decompiled(self):
        res = []
        for step in self.path:
            nodes = []
            for node in step:
                nodes.append(decompile_path_node(node))
            res.append(nodes)
        return res

    path_objects = GenericArrayForeignKey("_path_decompiled")

    @property
    def origins(self):
        """
        Return the list of originating objects.
        """
        return self.path_objects[0]

    @property
    def destinations(self):
        """
        Return the list of destination objects, if the path is complete.
        """
        if not self.is_complete:
            return []
        return self.path_objects[-1]

    @property
    def segment_count(self):
        return int(len(self.path) / 3)

    @classmethod
    def from_origin(cls, terminations):
        """
        Create a new CablePath instance as traced from the given termination objects. These can be any object to which a
        Cable or WirelessLink connects (interfaces, console ports, circuit termination, etc.). All terminations must be
        of the same type and must belong to the same parent object.
        """
        from circuits.models import Circuit, CircuitTermination

        if not terminations:
            return None

        # Ensure all originating terminations are attached to the same link
        if len(terminations) > 1 and not all(t.link == terminations[0].link for t in terminations[1:]):
            raise UnsupportedCablePath(_("All originating terminations must be attached to the same link"))

        path = []
        position_stack = []
        is_complete = False
        is_active = True
        is_split = False
        # Whether the trace fanned out across a multi-position front port without positional context
        fanout = False
        diverged = False

        logger.debug(f'Tracing cable path from {terminations}...')

        segment = 0
        while terminations:
            segment += 1
            logger.debug(f'[Path segment #{segment}] Position stack: {position_stack}')
            logger.debug(f'[Path segment #{segment}] Local terminations: {terminations}')

            # Terminations must all be of the same type
            if not all(isinstance(t, type(terminations[0])) for t in terminations[1:]):
                raise UnsupportedCablePath(_("All mid-span terminations must have the same termination type"))

            # All mid-span terminations must all be attached to the same device
            if (
                not isinstance(terminations[0], PathEndpoint) and
                not isinstance(terminations[0].parent_object, Circuit) and
                not all(t.parent_object == terminations[0].parent_object for t in terminations[1:])
            ):
                if not fanout:
                    raise UnsupportedCablePath(_("All mid-span terminations must have the same parent object"))
                # Fanned-out branches crossing different devices are not followed, even if they reconverge later
                diverged = True
                break

            # Check for a split path (e.g. rear port fanning out to multiple front ports with
            # different cables attached)
            if len(set(t.link for t in terminations)) > 1 and (
                    position_stack and len(terminations) != len(position_stack[-1])
            ):
                is_split = True
                break

            # Step 1: Record the near-end termination object(s)
            path.append([
                object_to_path_node(t) for t in terminations
            ])
            # If not null, push cable positions onto the stack
            if isinstance(terminations[0], PathEndpoint) and terminations[0].cable_positions:
                position_stack.append(list(terminations[0].cable_positions))

            # Step 2: Determine the attached links (Cable or WirelessLink), if any
            links = list(dict.fromkeys(
                termination.link for termination in terminations if termination.link is not None
            ))
            logger.debug(f'[Path segment #{segment}] Links: {links}')
            if len(links) == 0:
                if len(path) == 1:
                    # If this is the start of the path and no link exists, return None
                    return None
                # Otherwise, halt the trace if no link exists
                break
            if not all(type(link) in (Cable, WirelessLink) for link in links):
                raise UnsupportedCablePath(_("All links must be cable or wireless"))
            if not all(isinstance(link, type(links[0])) for link in links):
                raise UnsupportedCablePath(_("All links must match first link type"))

            # Step 3: Record asymmetric paths as split
            not_connected_terminations = [termination.link for termination in terminations if termination.link is None]
            if len(not_connected_terminations) > 0:
                is_complete = False
                is_split = True

            # Step 4: Record the links, keeping cables in order to allow for SVG rendering
            cables = []
            for link in links:
                if object_to_path_node(link) not in cables:
                    cables.append(object_to_path_node(link))
            path.append(cables)

            # Step 5: Update the path status if a link is not connected
            links_status = [link.status for link in links if link.status != LinkStatusChoices.STATUS_CONNECTED]
            if any([status != LinkStatusChoices.STATUS_CONNECTED for status in links_status]):
                is_active = False

            # Step 6: Determine the far-end terminations
            if isinstance(links[0], Cable):
                # Profile-based tracing
                if links[0].profile:
                    cable_profile = links[0].profile_class()
                    if position_stack:
                        positions = position_stack.pop()
                    else:
                        # When the position stack is empty (e.g. the trace reached this
                        # profiled cable after crossing single-position pass-through ports
                        # which don't push onto the stack), derive positions from each
                        # termination's own cable_positions — which were set by this
                        # profiled cable when it was saved.
                        positions = [
                            pos for term in terminations for pos in (term.cable_positions or [])
                        ]
                    remote_terminations = []
                    new_positions = []

                    # Build (termination, position) pairs by matching stacked positions
                    # to each termination's cable_positions. This correctly handles
                    # multiple terminations on different connectors of the same cable.
                    remaining = Counter(positions)
                    term_position_pairs = []
                    for term in terminations:
                        if term.cable_positions:
                            for cp in term.cable_positions:
                                if remaining[cp]:
                                    term_position_pairs.append((term, cp))
                                    remaining[cp] -= 1

                    # Fallback for when positions don't match cable_positions
                    if not term_position_pairs:
                        term_position_pairs = [(terminations[0], pos) for pos in positions or [None]]

                    peer_results = cable_profile.get_peer_terminations(term_position_pairs)
                    seen = set()
                    for peer, new_pos in peer_results:
                        # If the far-end termination is a channelized interface, resolve to the specific channel
                        # subinterface bound to the mapped connector position (the far end is channelized on the same
                        # physical connector, so the peer lookup returns the parent rather than the channel). A
                        # channelized parent is never itself a path endpoint, so an unoccupied position yields no peer.
                        if new_pos is not None and getattr(peer, 'channels', None):
                            peer = peer.child_interfaces.filter(channel_id=new_pos).first()
                        # Skip positions with no far-end termination (e.g. an unpopulated breakout leg) so that
                        # a partially terminated cable still traces through to its connected peers. If no peers
                        # remain, the path is recorded as incomplete.
                        if peer is None:
                            continue
                        # Deduplicate peer terminations by model type & PK.
                        key = (peer._meta.concrete_model, peer.pk)
                        if key not in seen:
                            seen.add(key)
                            remote_terminations.append(peer)
                        new_positions.append(new_pos)

                    position_stack.append(new_positions)

                # Legacy (positionless) behavior
                else:
                    termination_type = ObjectType.objects.get_for_model(terminations[0])
                    local_cable_terminations = CableTermination.objects.filter(
                        termination_type=termination_type,
                        termination_id__in=[t.pk for t in terminations]
                    )

                    q_filter = Q()
                    for lct in local_cable_terminations:
                        cable_end = 'A' if lct.cable_end == 'B' else 'B'
                        q_filter |= Q(cable=lct.cable, cable_end=cable_end)

                    # Make sure this filter has been populated; if not, we have probably been given invalid data
                    if not q_filter:
                        break

                    remote_cable_terminations = CableTermination.objects.filter(q_filter).prefetch_related(
                        'termination'
                    )
                    remote_terminations = [ct.termination for ct in remote_cable_terminations]
            else:
                # WirelessLink
                remote_terminations = [
                    link.interface_b if link.interface_a is terminations[0] else link.interface_a for link in links
                ]

            logger.debug(f'[Path segment #{segment}] Remote terminations: {remote_terminations}')

            # Remote Terminations must all be of the same type, otherwise return a split path
            if not all(isinstance(t, type(remote_terminations[0])) for t in remote_terminations[1:]):
                is_complete = False
                is_split = True
                logger.debug('Remote termination types differ; aborting trace.')
                break

            # Step 7: Record the far-end termination object(s)
            path.append([
                object_to_path_node(t) for t in remote_terminations if t is not None
            ])

            # Step 8: Determine the "next hop" terminations, if applicable
            if not remote_terminations:
                break

            if isinstance(remote_terminations[0], FrontPort):
                # Follow FrontPorts to their corresponding RearPorts
                if remote_terminations[0].positions > 1 and position_stack:
                    positions = position_stack.pop()
                    q_filter = Q()
                    for rt in remote_terminations:
                        q_filter |= Q(front_port=rt, front_port_position__in=positions)
                    port_mappings = PortMapping.objects.filter(q_filter)
                else:
                    # Without positional context, follow all mappings; branches must converge on one endpoint
                    if any(t.positions > 1 for t in remote_terminations):
                        fanout = True
                    port_mappings = PortMapping.objects.filter(
                        front_port__in=remote_terminations
                    ).order_by('front_port', 'front_port_position')
                if not port_mappings:
                    break

                # Compile the list of RearPorts without duplication or altering their ordering
                terminations = list(dict.fromkeys(mapping.rear_port for mapping in port_mappings))
                if any(t.positions > 1 for t in terminations):
                    position_stack.append([mapping.rear_port_position for mapping in port_mappings])

            elif isinstance(remote_terminations[0], RearPort):
                # Follow RearPorts to their corresponding FrontPorts
                if remote_terminations[0].positions > 1 and position_stack:
                    positions = position_stack.pop()
                    q_filter = Q()
                    for rt in remote_terminations:
                        q_filter |= Q(rear_port=rt, rear_port_position__in=positions)
                    port_mappings = PortMapping.objects.filter(q_filter)
                elif remote_terminations[0].positions > 1:
                    is_split = True
                    logger.debug(
                        'Encountered rear port mapped to multiple front ports but position stack is empty; aborting '
                        'trace.'
                    )
                    break
                else:
                    port_mappings = PortMapping.objects.filter(rear_port__in=remote_terminations)
                if not port_mappings:
                    break

                # Compile the list of FrontPorts without duplication or altering their ordering
                terminations = list(dict.fromkeys(mapping.front_port for mapping in port_mappings))
                if any(t.positions > 1 for t in terminations):
                    position_stack.append([mapping.front_port_position for mapping in port_mappings])

            elif isinstance(remote_terminations[0], CircuitTermination):
                # Follow a CircuitTermination to its corresponding CircuitTermination (A to Z or vice versa)
                qs = Q()
                for remote_termination in remote_terminations:
                    qs |= Q(
                        circuit=remote_termination.circuit,
                        term_side='Z' if remote_termination.term_side == 'A' else 'A'
                    )

                # Get all circuit terminations
                circuit_terminations = CircuitTermination.objects.filter(qs)

                if not circuit_terminations.exists():
                    break
                if all([ct._provider_network for ct in circuit_terminations]):
                    # Circuit terminates to a ProviderNetwork
                    path.extend([
                        [object_to_path_node(ct) for ct in circuit_terminations],
                        [object_to_path_node(ct._provider_network) for ct in circuit_terminations],
                    ])
                    is_complete = True
                    break
                if all([ct.termination and not ct.cable for ct in circuit_terminations]):
                    # Circuit terminates to a Region/Site/etc.
                    path.extend([
                        [object_to_path_node(ct) for ct in circuit_terminations],
                        [object_to_path_node(ct.termination) for ct in circuit_terminations],
                    ])
                    break
                if any([ct.cable in links for ct in circuit_terminations]):
                    # No valid path
                    is_split = True
                    break

                terminations = circuit_terminations

            else:
                # Check for non-symmetric path
                # Fanned-out branches arriving over separate links reach different endpoints
                if fanout and len(links) > 1:
                    diverged = True
                elif all(isinstance(t, type(remote_terminations[0])) for t in remote_terminations[1:]):
                    is_complete = True
                elif len(remote_terminations) == 0:
                    is_complete = False
                else:
                    # Unsupported topology, mark as split and exit
                    is_complete = False
                    is_split = True
                    logger.warning('Encountered an unsupported topology; aborting trace.')
                break

        if diverged:
            # Keep the full trace so changes to any branch retrace this path
            logger.debug('Front port branches diverged; treating path as split.')
            is_complete = False
            is_split = True

        return cls(
            path=path,
            is_complete=is_complete,
            is_active=is_active,
            is_split=is_split
        )

    def retrace(self):
        """
        Retrace the path from the currently-defined originating termination(s)
        """
        _new = self.from_origin(self.origins)
        if _new:
            self.path = _new.path
            self.is_complete = _new.is_complete
            self.is_active = _new.is_active
            self.is_split = _new.is_split
            self.save()
        else:
            self.delete()
    retrace.alters_data = True
```

Representação dos nós:

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/dcim/utils.py#L112-L137 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
def compile_path_node(ct_id, object_id):
    return f'{ct_id}:{object_id}'


def decompile_path_node(repr):
    ct_id, object_id = repr.split(':')
    return int(ct_id), int(object_id)


def object_to_path_node(obj):
    """
    Return a representation of an object suitable for inclusion in a CablePath path. Node representation is in the
    form <ContentType ID>:<Object ID>.
    """
    ct = ContentType.objects.get_for_model(obj)
    return compile_path_node(ct.pk, obj.pk)


def path_node_to_object(repr):
    """
    Given the string representation of a path node, return the corresponding instance. If the object no longer
    exists, return None.
    """
    ct_id, object_id = decompile_path_node(repr)
    ct = ContentType.objects.get_for_id(ct_id)
    return ct.model_class().objects.filter(pk=object_id).first()
```

Montagem do trace completo para desenho:

```python
# Origem: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/dcim/models/device_components.py#L355-L385 — Copyright DigitalOcean, LLC — Licença Apache-2.0 (ver licencas/05-netbox-LICENSE.txt)
    def trace(self):
        origin = self
        path = []

        # Construct the complete path (including e.g. bridged interfaces)
        while origin is not None:
            # Go through the public accessor rather than dereferencing `_path`
            # directly. During cable edits, CablePath rows can be deleted and
            # recreated while this endpoint instance is still in memory.
            cable_path = origin.path
            if cable_path is None:
                break

            path.extend(cable_path.path_objects)

            # If the path ends at a non-connected pass-through port, pad out the link and far-end terminations
            if len(path) % 3 == 1:
                path.extend(([], []))
            # If the path ends at a site or provider network, inject a null "link" to render an attachment
            elif len(path) % 3 == 2:
                path.insert(-1, [])

            # Check for a bridged relationship to continue the trace.
            destinations = cable_path.destinations
            if len(destinations) == 1:
                origin = getattr(destinations[0], 'bridge', None)
            else:
                origin = None

        # Return the path as a list of three-tuples (A termination(s), cable(s), B termination(s))
        return list(zip(*[iter(path)] * 3))
```

Refazer caminhos após mudança: https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/dcim/utils.py#L364-L415 ; comprimento total:
https://github.com/netbox-community/netbox/blob/04bdbf464c380d2b4d1dc8d4f9c96fcc26f04981/netbox/dcim/models/cables.py#L1329-L1393 .

**O que adaptar do Django.**
1. O Patrimônio já tem racks, patch panel e cabos: falta a **tabela de mapeamento frente↔trás** de cada patch panel
   (`patch_mapa(painel_id, porta_frente, porta_tras, posicao)`) — num patch panel comum é 1:1 (porta 5 frente = porta 5
   trás), então pode ser gerada automaticamente ao cadastrar o painel.
2. Portar só o "caminho simples" primeiro: sem perfis de cabo (breakout/MPO), sem circuitos, sem posições múltiplas;
   isso cobre 95 % de um escritório (tomada na parede → cabo → traseira do patch panel → frente → cordão → switch).
   Deixar `is_split` para os casos não suportados, como o original.
3. `ContentType` → string fixa do tipo (`'porta_switch'`, `'patch_frente'`, `'patch_tras'`, `'tomada'`, `'cabo'`,
   `'item'`) + id; `_nodes` como tabela `caminho_no(caminho_id, no)` com índice em `no` (SQLite não tem o índice GIN usado
   no original).
4. Recalcular na gravação do cabo (dentro da transação), não na leitura; limitar a, por exemplo, 30 saltos para evitar laço
   por cadastro errado (o original confia nos tipos; nós temos cadastro manual mais solto).
5. Resultado na tela: "Tomada T-12 (sala 3) → cabo C-044 (18 m) → patch panel PP1 porta 12 → cordão C-101 → switch SW1
   porta 7" — e o inverso a partir da porta do switch, que é o que o técnico precisa na RAT. Combinar com o LLDP/BRIDGE-MIB
   que a mãe já lê para conferir "o que está documentado" × "o que o switch vê".
6. **Testes:** caminho completo de 3 cabos; cabo desconectado (inativo); patch panel sem cordão (incompleto); laço de
   cadastro (para no limite); apagar o cordão refaz o caminho.

**Esforço:** médio (caminho simples) / grande (perfis, posições, circuitos).

## Avisos

- Apache-2.0: manter NOTICE e licença (`licencas/05-netbox-LICENSE.txt`), cabeçalho de origem e **aviso de modificação**
  em cada arquivo portado.
- O código depende muito de PostgreSQL (tipos `inet`/`cidr`, `ArrayField`, `IntegerRangeField`, índices GiST/GIN,
  `ltree`) e do ORM do Django; o valor está nos **algoritmos** (intervalos livres, pilha da hierarquia, pilha de posições
  do trace, instantâneo + diff), não em copiar as classes como estão.
- A "device type library" (`netbox-community/devicetype-library`, modelos de equipamentos com portas) é outro repositório
  com licença própria (não verificada nesta análise; conferir o LICENSE de lá antes de importar).
- O NOTICE avisa: o código foi feito para o NetBox; reusá-lo pode introduzir problemas de desempenho, integridade e
  segurança — testes obrigatórios.
- "NetBox" é marca; não usar no nome de telas/produtos.
