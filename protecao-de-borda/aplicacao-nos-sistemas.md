# Como aplicar nos sistemas do Augusto

## 1. Zima (e o Proxmox que vai substituí-lo)
- **Entrada pela internet:** só pelo túnel da Cloudflare (patrimoniocode.com, Midermato, Lunamar, Armazém) — o servidor não abre porta para eles. Manter assim.
- **Única porta aberta de propósito na internet:** RustDesk (21115–21119, encaminhadas no roteador). Fazer: limite por origem (20 novas/min) + log `BORDA-` + regras Sigma; se possível, liberar só para as faixas de IP dos clientes que usam.
- **LAN da casa:** containers publicam porta só em 127.0.0.1 e o acesso vai por `tailscale serve` (só os aparelhos do Augusto). Ver a lista em `achados-zima-2026-11-30.md`.
- **No Proxmox:** usar o firewall do próprio Proxmox (datacenter + por máquina virtual) com entrada `DROP` por padrão; a interface do Proxmox (8006) e o SSH só da rede de gestão/Tailscale.
- **Coletor:** o próprio Patrimônio pode receber os eventos de bloqueio (ver item 2) — ou um rsyslog no Zima/Proxmox recebendo TLS 6514 só da rede interna.

## 2. Patrimônio + PMon nos clientes (o maior ganho: serviço para os clientes)
- **Agente Windows:** tarefa assinada que roda `windows/ligar-auditoria-5157.ps1` (opcional, por cliente) e passa a ler o evento 5157 e mandar um resumo por minuto ao Patrimônio (origem, porta, quantidade) — sem guardar tudo, só agregado.
- **Mãe (pmon-server):** já enxerga a rede; acrescentar a detecção de **varredura feita de dentro** (um PC infectado procurando portas) — heurística do Maltrail (`sensor/src/heuristics/scan.rs`, MIT, ver skill `referencia-rede-github` projeto 10).
- **Servidor Linux do cliente (pmon-agent-linux/mãe Linux):** opcional instalar `regras/nftables-borda.nft` ajustado e mandar as linhas `BORDA-` à mãe.
- **Patrimônio = coletor + regra:** as duas correlações (15 portas/1 min; 10 sistemas/5 min) viram alerta CRÍTICO no celular ("O servidor X do cliente Y está sendo varrido por 1.2.3.4"), com botões dos 3 passos: bloquear a origem (tarefa assinada no firewall do Windows / mãe), ver o que foi aceito dessa origem, ver se o sistema tem dono (é item do patrimônio?).
- **Inventário = dono:** toda máquina/servidor exposto do cliente precisa estar no patrimônio; o Monitor já lista "Dispositivos da rede" fora do patrimônio — usar isso para o passo 3.

## 3. Midermato, Lunamar, Armazém, Vidraçaria
- Todos: porta do app só em 127.0.0.1, entrada pelo túnel da Cloudflare; nenhum painel exposto.
- **Vidraçaria:** hoje publica `0.0.0.0:8765` (LAN inteira) — trocar para `127.0.0.1:8765` se o acesso for pelo túnel.
- Ao revisar cada um: rodar `/auditoria-borda-web` de fora e conferir `docker ps` (portas 0.0.0.0) de dentro.
- Junto com o login por passkey (skill `login-passkey`), a borda fechada fecha os dois lados: quem entra e por onde entra.

## Checklist rápido (qualquer sistema)
- [ ] Nenhum container com `0.0.0.0:` sem motivo escrito.
- [ ] Painéis (backup, sincronização, terminal, banco, admin) só por Tailscale.
- [ ] Porta pública com limite por origem e log.
- [ ] Saída do servidor restrita (DNS, atualização, coletor) — pelo menos nos sistemas mais expostos.
- [ ] Log de bloqueio saindo da máquina por TLS.
- [ ] Regras Sigma carregadas e números ajustados com uma semana de log.
- [ ] Todo sistema exposto tem dono e está no inventário.
