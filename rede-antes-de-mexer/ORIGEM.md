# Origem

Fonte: repositório **affaan-m/ECC**, commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53` (lido em 11/12/2026, via raw.githubusercontent.com):
- `skills/homelab-network-readiness/SKILL.md` (base do roteiro)
- `skills/network-config-validation/SKILL.md` (só a ideia das conferências: IP repetido, faixas sobrepostas, gestão exposta, telnet/SNMP padrão)

Licença: MIT, Copyright (c) 2026 Affaan Mustafa — texto integral em `LICENSE-ECC` (mantido o aviso de copyright).

**Texto reescrito em português**, não é cópia literal. O que mudou:
- exemplos com a rede real: GWN7003 (sem NAT loopback), OPNsense na frente com a WAN2 de reserva, AdGuard no Raspberry 192.168.10.115
  com o Zima de reserva, Tailscale/túnel Cloudflare/RustDesk;
- regras de ouro novas: testar o acesso de fora ANTES de cortar, janela de manutenção, colisão de faixa com as redes dos clientes;
- zona "Servidores" com Zima/Pi/impressora; câmeras/IoT e visitante separadas;
- da network-config-validation entraram só as perguntas (sem os scripts Python de Cisco IOS);
- seção de ligações com `/protecao-de-borda`, `/referencia-rede-github` e `/auditoria-borda-web`;
- removidas as referências às skills do ECC (`homelab-network-setup`, `network-interface-health`).

Não trazido: nenhum script, gancho, instalador (o pacote ecc-universal do npm) ou agente do ECC. Só instruções.

Auditoria (11/12/2026): skill-security-auditor PASS. Na 1ª rodada deu 1 MEDIUM (SUPPLY-UNPINNED) por falso alarme: esta ORIGEM citava o instalador do ECC justamente para dizer que NÃO foi trazido; frase reescrita sem o comando e a 2ª rodada deu 0 achados.
