# O que estava exposto no Zima em 30/11/2026 (de dentro, sem testar senhas)

Portas abertas para a LAN inteira (0.0.0.0) e a correção sugerida. **Exposição à internet depende do roteador** (encaminhamentos):
confira no roteador quais portas vão para o Zima — o esperado é só o RustDesk (21115–21119).

| Porta | Serviço | Risco | Correção |
|---|---|---|---|
| **7681** | **ttyd — terminal web** (responde 200 sem pedir nada antes da página) | **ALTO**: terminal do servidor pelo navegador; se não tiver senha forte, quem estiver na rede manda no Zima | Confirmar se é o terminal do ZimaOS e se exige login; se não exigir, desligar ou prender a 127.0.0.1 + Tailscale |
| 8200 | Duplicati (painel de backup) | ALTO: pode apagar/restaurar backups e ver senhas dos destinos | Senha no painel + só 127.0.0.1/Tailscale |
| 8384 | Syncthing (painel) | MÉDIO/ALTO: compartilhar pastas com qualquer aparelho | Senha no painel + só 127.0.0.1/Tailscale |
| 10081/10443 | Nextcloud | MÉDIO (tem login) | Só Tailscale (já tem :8448) → prender em 127.0.0.1 |
| 2283 | Immich | MÉDIO (tem login) | Só Tailscale (criar serve) → 127.0.0.1 |
| 8765 | Vidraçaria | MÉDIO | 127.0.0.1 se o acesso for pelo túnel |
| 4533 | Navidrome | BAIXO | Tailscale |
| 5216 / 7575 | MySpeed / Netronome | BAIXO | Tailscale |
| 8097 / 8921 / 7359 / 1901 | Jellyfin | BAIXO | Tailscale (DLNA 1900 só se usar na TV) |
| 531/853/784 | AdGuard (DNS) | esperado na LAN | manter só LAN; nunca encaminhar no roteador |
| 22000/21027 | Syncthing (sincronização) | esperado | ok na LAN |
| 22, 139, 445 | SSH e compartilhamento do ZimaOS | MÉDIO | SSH só da LAN/Tailscale (já é LAN); SMB só LAN |
| 21115–21119 | RustDesk (internet) | esperado | limite por origem + log + Sigma |

Prioridade: 1) ttyd 7681  2) Duplicati 8200  3) Syncthing 8384  4) prender o resto em 127.0.0.1 com Tailscale serve.
Fazer junto com a mudança para o Proxmox (o novo nasce fechado) ou antes, item a item, com o OK do Augusto.
