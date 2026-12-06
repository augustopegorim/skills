# O que estava exposto no Zima em 30/11/2026 (de dentro, sem testar senhas)

Portas abertas para a LAN inteira (0.0.0.0) e a correção sugerida. **Exposição à internet depende do roteador** (encaminhamentos):
confira no roteador quais portas vão para o Zima — o esperado é só o RustDesk (21115–21119).

| Porta | Serviço | Risco | Correção | Situação |
|---|---|---|---|---|
| **7681** | **ttyd — terminal web** (responde 200 sem pedir nada antes da página) | **ALTO**: terminal do servidor pelo navegador; se não tiver senha forte, quem estiver na rede manda no Zima | Confirmar se é o terminal do ZimaOS e se exige login; se não exigir, desligar ou prender a 127.0.0.1 + Tailscale | não tratado nesta rodada (fora do pedido de 30/11) |
| 8200 | Duplicati (painel de backup) | ALTO: pode apagar/restaurar backups e ver senhas dos destinos | Senha no painel + só 127.0.0.1/Tailscale | **CORRIGIDO 30/11**: 127.0.0.1 + Tailscale :8449 (backups continuam rodando) |
| 8384 | Syncthing (painel) | MÉDIO/ALTO: compartilhar pastas com qualquer aparelho | Senha no painel + só 127.0.0.1/Tailscale | pendente (Augusto fecha o painel depois); **/DATA tirado do Syncthing em 30/11** — só vê as 6 pastas em /media/Main-Storage |
| 10081/10443 | Nextcloud | MÉDIO (tem login) | Só Tailscale (já tem :8448) → prender em 127.0.0.1 | **CORRIGIDO 30/11**: 127.0.0.1; Tailscale :8448 (a 10443 nunca respondeu: o Nextcloud só escuta HTTP) |
| 2283 | Immich | MÉDIO (tem login) | Só Tailscale (criar serve) → 127.0.0.1 | **CORRIGIDO 30/11**: 127.0.0.1 + Tailscale :8450 |
| 8765 | Vidraçaria | MÉDIO | 127.0.0.1 se o acesso for pelo túnel | Augusto: era teste, pode ficar DESLIGADA. `docker stop` + `--restart=no` foi barrado pela permissão do agente → **pendente: Augusto aprovar/fazer** (não apagar nada) |
| 4533 | Navidrome | BAIXO | Tailscale | **CORRIGIDO 30/11**: 127.0.0.1 + Tailscale :8452 |
| 5216 / 7575 | MySpeed / Netronome | BAIXO | Tailscale | **CORRIGIDO 30/11**: 127.0.0.1 + Tailscale :8453 / :8454 |
| 8097 / 8921 / 7359 / 1901 | Jellyfin | BAIXO | Tailscale (DLNA 1900 só se usar na TV) | **CORRIGIDO 30/11**: todas em 127.0.0.1 + Tailscale :8451 (descoberta automática na TV/DLNA deixa de funcionar). **06/12 (pedido do Augusto, "acessar pela rede da casa, somente")**: 8097 também em `192.168.10.93` (só a rede local; roteador não encaminha; DLNA continua fechado). Cópia anterior: `docker-compose.yml.antes-rede-casa` |
| 531/853/784 | AdGuard (DNS) | esperado na LAN | manter só LAN; nunca encaminhar no roteador | mantido (pedido); painel 3001 também segue na LAN |
| 22000/21027 | Syncthing (sincronização) | esperado | ok na LAN | mantido na LAN |
| 22, 139, 445 | SSH e compartilhamento do ZimaOS | MÉDIO | SSH só da LAN/Tailscale (já é LAN); SMB só LAN | não tratado nesta rodada |
| 21115–21119 | RustDesk (internet) | esperado | limite por origem + log + Sigma | mantido (internet); conferir no roteador |

**30/11: ttyd 7681 FECHADO** (serviço `ttyd.service` do ZimaOS parado e mascarado: `systemctl unmask ttyd && systemctl start ttyd` para religar; conferir depois de um reinício do Zima se continua fechado).

Prioridade: 1) ttyd 7681 (feito)  2) Duplicati 8200  3) Syncthing 8384  4) prender o resto em 127.0.0.1 com Tailscale serve.
Fazer junto com a mudança para o Proxmox (o novo nasce fechado) ou antes, item a item, com o OK do Augusto.

## Correções de 30/11/2026 (pedido do Augusto: "só pelo Tailscale")

Como foi feito: no compose do CasaOS (`/var/lib/casaos/apps/<app>/docker-compose.yml`) a porta publicada ganhou
`host_ip: 127.0.0.1`; cópia anterior em `docker-compose.yml.antes-tailscale` na mesma pasta (para voltar: copiar de
volta e recriar). Conferido em cada um: responde em 127.0.0.1, responde pelo Tailscale e **não** responde mais em 192.168.10.93.

**Endereços pelo Tailscale (só aparelhos da tailnet):**

| App | Endereço | Porta local |
|---|---|---|
| Nextcloud | https://zimaos.tailf48206.ts.net:8448 | 127.0.0.1:10081 |
| Duplicati | https://zimaos.tailf48206.ts.net:8449 | 127.0.0.1:8200 |
| Immich (app do celular: usar este endereço) | https://zimaos.tailf48206.ts.net:8450 | 127.0.0.1:2283 |
| Jellyfin | https://zimaos.tailf48206.ts.net:8451 | 127.0.0.1:8097 |
| Navidrome | https://zimaos.tailf48206.ts.net:8452 | 127.0.0.1:4533 |
| MySpeed | https://zimaos.tailf48206.ts.net:8453 | 127.0.0.1:5216 |
| Netronome | https://zimaos.tailf48206.ts.net:8454 | 127.0.0.1:7575 |
| (já existiam) Armazém :443, Lunamar :8443, Paperless :8444, Midermato :8445, AFFiNE :8446, AppFlowy :8447 | | |

Observações:
- Jellyfin: o compose do CasaOS listava dispositivos de Raspberry (`/dev/vcsm`, `/dev/vchiq`, `/dev/video10-12`) que não
  existem no Zima; o `docker compose` recusa (o CasaOS os ignora). Foram tirados (fica só `/dev/dri`). Jellyfin ficou ~1 min fora.
- Immich: o compose reiniciou junto o banco e o redis do Immich (dados em pasta própria, intactos).
- Apps com `$AppID`/`$TZ` no compose (Navidrome, MySpeed, Netronome) foram recriados passando `AppID=<app>` e o mesmo TZ de antes.
- Syncthing: tirado o volume `/DATA:/DATA` (dava acesso aos bancos e chaves de todos os sistemas). Nenhuma pasta usava /DATA;
  as 6 pastas (MINHA_NUVEM, BACKUPS/MERCADOTUBARAO, MVDOCES, LUNAMAR, LITORALDELIVERY, KARTAL) ficaram "idle", 0 erros.
  Painel 8384 e sincronização 22000/21027 continuam na LAN.
- Duplicati: o compose guarda a `SETTINGS_ENCRYPTION_KEY` em texto puro — trocar quando migrar para o Proxmox.

**Roteador (Grandstream, 192.168.10.1), sem senha:** não respondeu a UPnP/SSDP (M-SEARCH em multicast e direto) nem a
NAT-PMP (UDP 5351) → UPnP desligado ou bloqueado, logo nenhum mapeamento automático visível (e nenhum criado por app).
Encaminhamentos **manuais** não aparecem por UPnP: conferir na tela do roteador (Grandstream GWN: *Roteamento/Firewall →
Encaminhamento de portas* / *Port Forwarding*, e também *DMZ* e *UPnP*). Esperado: só 21115–21119 → 192.168.10.93; DMZ desligado; UPnP desligado.
