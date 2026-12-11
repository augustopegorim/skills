---
name: rede-antes-de-mexer
description: Roteiro para conferir ANTES de mexer na rede do escritório ou de um cliente — inventário, separação em VLANs (confiável, câmeras/IoT, visitante, gestão), DNS local (AdGuard no Raspberry), VPN (WireGuard/Tailscale), ordem das mudanças com plano de volta, janela de manutenção e teste do acesso remoto antes de cortar qualquer coisa. Use ao ouvir "vou mexer na rede", "separar as câmeras", "criar VLAN", "rede de visitante", "trocar o DNS do DHCP", "instalar o OPNsense", "firewall novo", "configurar o GWN7003", "VPN para o cliente", "Tailscale", "WireGuard", ou antes de qualquer atendimento de rede.
---

# Rede: conferir antes de mexer

Pergunta que esta skill responde: **"se eu fizer esta mudança agora, alguém (eu inclusive) fica sem acesso? e como eu volto?"**
É planejamento e revisão. A primeira resposta é **só leitura**: inventário, riscos, plano em etapas, como conferir e como voltar.
Comando de roteador/firewall/VPN só depois de saber o aparelho exato, a versão, o plano de volta e quem está perto do equipamento.

Inspirada na `homelab-network-readiness` e na `network-config-validation` do ECC (MIT, ver `ORIGEM.md`), reescrita em português
e com a rede real do Augusto como exemplo.

## Regras de ouro

1. **Nunca cortar o caminho por onde você está entrando.** Antes de mexer em VLAN de gestão, porta tronco, regra padrão do
   firewall, DHCP ou DNS: alguém no local (ou acesso por console/cabo direto) e um segundo caminho de acesso testado.
2. **Teste o acesso remoto ANTES de cortar**, não depois. Ex.: Tailscale do Zima e túnel Cloudflare respondendo por fora
   (4G do celular) antes de trocar o firewall da frente.
3. **Uma mudança por vez, cada uma com volta escrita** ("se quebrar, faço X na tela Y do aparelho Z").
4. **Painel de administração nunca na internet** (roteador, AdGuard, Zima, NAS, câmeras, OPNsense, switch). Acesso de fora = VPN.
5. **Visitante e câmeras/IoT são zonas diferentes** da rede confiável até o dono decidir o contrário.
6. **Comando de outro fabricante ou outra versão não se copia** sem conferir a sintaxe do aparelho exato.

## 1. Inventário (preencher antes de propor qualquer passo)

| Parte | Perguntas |
|---|---|
| Entrada da internet | Qual operadora e aparelho (ex.: Claro 1 Gbps, roteador da Claro em modo roteador)? Tem IP público ou CGNAT? Duas saídas? |
| Roteador/firewall | Quem roteia, filtra, entrega DHCP e fecha VPN? (hoje: Grandstream **GWN7003**; chegando: **OPNsense** na frente) |
| Switch | Quais portas são uplink, acesso, tronco (com VLAN marcada) ou switch "burro" sem VLAN? |
| Wi-Fi | Cada SSID vai para qual rede? APs com cabo ou em malha? |
| Endereços | Quais faixas existem? Alguma **igual à de um cliente ou da VPN** (192.168.0.x/1.x são as que mais colidem)? IP repetido? |
| DNS/DHCP | Quem entrega o endereço e o DNS hoje? (escritório: DNS provisório no Zima 192.168.10.93; alvo: AdGuard no Raspberry **192.168.10.115**, Zima de reserva) |
| Gestão | Por onde você entra no roteador, switch, AP, AdGuard **depois** da mudança? |
| Volta | O que dá para desfazer no local se DNS, DHCP, VLAN ou VPN quebrarem? Tem cópia da configuração atual (exportada)? |

Conferências rápidas no inventário (ideia da `network-config-validation`): **IP repetido**, **faixas que se sobrepõem**
(entre VLANs e entre o escritório e as redes dos clientes acessadas por VPN), **gestão aberta** para visitante/IoT/internet,
regra "libera tudo" esquecida, SNMP com comunidade `public`, telnet ligado, senha padrão.

## 2. Zonas (pensar na intenção antes do número da VLAN)

| Zona | O que fica nela | Regra padrão |
|---|---|---|
| Confiável | PCs, celulares, notebook de administração | Chega aos serviços e à gestão só quando precisa |
| Servidores | Zima, Raspberry (AdGuard), NAS, impressora de rede | Recebe só o que a confiável precisa (portas nomeadas) |
| Câmeras / IoT | Câmeras, NVR, TV, tomada inteligente | Só internet (ou nem isso, no caso do NVR) + exceções nomeadas |
| Visitante | Celular de visita | Só internet, nada da rede local (isolamento entre clientes ligado) |
| Gestão | GWN7003, switch, APs, OPNsense, controladora | Só a partir do aparelho de administração |
| VPN | Acesso de fora (Tailscale/WireGuard) | **Igual ou menor** que a confiável, nunca "tudo liberado" |

Antes de sugerir número de VLAN e faixa, confirme: o roteador roteia e filtra entre VLANs; o switch faz porta marcada/não marcada;
o AP liga SSID a VLAN; você sabe **em qual porta está ligado** durante a mudança; a gestão continua alcançável depois da troca do tronco.
Entre zonas: **bloqueia tudo por padrão e libera com nome** ("Confiável → Zima 443", "Confiável → impressora 9100").

## 3. DNS local (AdGuard) sem virar ponto único de falha

1. Raspberry com **IP fixo/reservado** antes de entrar no DHCP (hoje 192.168.10.115).
2. Confere que resolve nomes de fora e os nomes locais (zima, impressora…) e a reescrita que o GWN7003 precisa (ele **não faz NAT loopback**).
3. **DNS secundário** no DHCP (Zima ou 9.9.9.9) enquanto o Pi não se provar estável (a fonte de 2 A já derrubou o Pi uma vez).
4. Testar **um aparelho ou uma VLAN** antes de trocar o DHCP de todas.
5. Anotar quais redes podem pular o filtro e por quê; conferir que o bloqueio não quebra portal de visitante, VPN de trabalho,
   atualização de firmware, câmeras, maquininha de cartão.
6. Lista "nunca bloquear" igual à do PMon.

Prova que funcionou (anotar o resultado de cada uma):
```
aparelho de teste recebeu o IP esperado do DHCP
recebeu o DNS esperado (ipconfig /all ou nslookup sem servidor)
nslookup de um site de fora funciona
nome local (zima) resolve
domínio de teste bloqueado só onde devia
painel do roteador e do AdGuard NÃO abrem a partir da rede de visitante e de câmeras
```

## 4. Acesso de fora (VPN)

Decida **o que a VPN alcança** antes de gerar chave ou abrir porta.

| Jeito | Quando | Cuidado |
|---|---|---|
| Tailscale (rede sobreposta) | Acesso do Augusto e de técnicos, sem abrir porta | Rever as regras de acesso (ACL); desligar aparelho perdido |
| WireGuard só para uma faixa | Administração de um cliente | Lista de rotas curta |
| WireGuard túnel completo | Wi-Fi não confiável em viagem | Mais banda e o DNS passa a ser responsabilidade sua |

Abrir porta no roteador só se: o servidor de VPN está atualizado; a porta vai **só** para a VPN (nunca para painel);
IP público/DDNS/CGNAT entendidos; dá para revogar a chave de uma pessoa sem refazer tudo; dá para ver quem conectou e quando.

## 5. Ordem das mudanças (pequenas e com volta)

1. **Fotografar o estado atual**: exportar a configuração do GWN7003/OPNsense, print das telas de DHCP, DNS, VLAN, regras e encaminhamentos.
2. **Janela de manutenção** combinada (fora do expediente do cliente; no escritório, com alguém lá ou com a tomada inteligente para religar).
3. **Testar o acesso de fora agora** (Tailscale, túnel Cloudflare, RustDesk) pelo 4G — e anotar que funciona.
4. Reservar IP dos equipamentos de infraestrutura (roteador, DNS, APs, Zima, Pi, VPN).
5. Criar a zona/VLAN nova **sem mover nada importante**.
6. Mover **um aparelho de teste** e conferir DHCP, DNS, rota, internet e bloqueio.
7. Liberar só as exceções necessárias, com nome.
8. Mover um grupo de baixo risco (ex.: TV antes das câmeras).
9. VPN com a menor rota possível.
10. **Testar de novo o acesso de fora** antes de ir embora.
11. Escrever o estado final, exceções e **como voltar** (no vocabulário da tela do aparelho).

Exemplo — OPNsense chegando na frente do GWN7003: Claro porta 1 → OPNsense → WAN1 do GWN7003; Claro porta 2 → WAN2 como reserva
automática. Ordem: ligar o OPNsense sem tirar a WAN2 → conferir que o GWN troca sozinho se o OPNsense cair (desligar o cabo e ver o
Tailscale/túnel continuarem) → só então mover regras. Na reserva, RustDesk por porta aberta não funciona: avisar antes.

## 6. Lista final (revisão)

- Cada rede tem motivo e fronteira clara.
- Nenhuma gestão alcançável de visitante, IoT ou internet.
- Se o DNS cair, ainda dá para consertar no local.
- DHCP testado em um aparelho antes de todos.
- VPN recebe só as rotas e o DNS que precisa.
- Entre zonas: bloqueia por padrão, exceções com nome.
- Você ainda alcança roteador, switch, AP, DNS e VPN.
- A volta está escrita e foi testada pelo menos em parte.

## Erros comuns

- Separar VLAN sem saber qual porta/SSID leva qual VLAN.
- Tirar o próprio notebook da única rede que alcança a gestão.
- Apontar todo o DHCP para o Pi sem DNS reserva.
- Publicar painel de NAS, roteador, AdGuard ou Zima direto na internet.
- Tratar VPN como "rede confiável inteira".
- Regra "libera tudo" temporária que fica para sempre.
- Faixa do escritório igual à do cliente (a VPN para de rotear sem erro claro).

## Ligações

- `/protecao-de-borda`: firewall que nasce fechado, porta fechada como sensor, o que fazer quando o alerta toca.
- `/referencia-rede-github`: depois da mudança, conferir com as ferramentas de lá (DHCP pirata, topologia por SNMP/LLDP,
  histórico de mudanças da rede, Wi-Fi vizinho/AP falso, detecção de varredura) e registrar o desenho no Patrimônio (Rede e documentação).
- `/auditoria-borda-web`: depois de mexer em túnel/Cloudflare, sondar o site por fora.
