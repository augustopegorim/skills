---
name: protecao-de-borda
description: Proteção dos sistemas expostos ("da beira") e detecção de varredura de portas — firewall que nasce fechado (nftables, entrada e saída), limite por origem, porta fechada virando sensor (log com prefixo → rsyslog TLS → coletor), Windows evento 5157, regras Sigma de varredura (15 portas/1 min; 10 sistemas/5 min), o que fazer quando o alerta toca, falhas no sistema dos hosts (Trivy rootfs com versão fixa, KEV, reinício pendente) e iscas (honeytokens) na rede e no sistema. Use ao publicar/expor qualquer sistema do Augusto (Patrimônio, Midermato, Lunamar, Armazém, Vidraçaria, Zima/Proxmox), ao revisar portas abertas, ou ao pedirem "proteção de borda", "exposição", "varredura de portas", "nftables", "Sigma".
---

# Proteção da borda (sistemas expostos)

Base: transcrição de vídeo sobre o alerta do FBI de varredura automatizada em massa ("dezenas de agentes em paralelo, cada porta
de cada sistema da beira; onde responde, aprofunda") + o que se aplica aos sistemas do Augusto. Barulhento, mas rápido demais para
reagir na mão → a beira tem que nascer fechada e o barulho tem que virar alerta sozinho.

## As 3 camadas
1. **Nasce fechado** (firewall do próprio servidor, `regras/nftables-borda.nft`):
   - entrada `drop` por padrão; só passa conexão já estabelecida e o que foi aberto de propósito;
   - SSH **só da rede de gestão** (ex.: Tailscale 100.64.0.0/10 ou a LAN de administração), nunca da internet;
   - 443 (ou a porta pública) com **limite por origem**: até 20 conexões NOVAS por minuto por IP; passou, cai;
   - **saída também fechada**: o servidor só fala com DNS, o proxy/espelho de atualização e o coletor de log (quem invadir não baixa ferramenta nem tira dado com facilidade);
   - **tudo que é descartado vira log com prefixo** (`BORDA-DROP-IN:` / `BORDA-DROP-OUT:`) — a porta fechada vira sensor.
2. **O log sai da máquina** (`regras/rsyslog-borda.conf`): o kernel escreve a linha, o rsyslog filtra pelo prefixo e manda por **TLS** ao coletor. No Windows o equivalente é o **evento 5157** (Filtering Platform bloqueou a conexão) — `windows/ligar-auditoria-5157.ps1`.
3. **Detecção (Sigma, formato aberto que vira consulta do coletor/SIEM)** — `regras/sigma/`:
   - regra base: conexão **bloqueada** em sistema da beira, **tirando o scanner autorizado** (o falso positivo mais comum);
   - correlação 1: mesmo IP de origem tocou **15+ portas diferentes em 1 minuto** → alerta ALTO (usuário legítimo raramente bate em 15 portas fechadas);
   - correlação 2: mesmo IP passou por **10+ sistemas em 5 minutos** → varredura horizontal;
   - **ajuste os números com o seu próprio log** (comece medindo uma semana).

## Quando o alerta toca (3 passos)
1. **Bloqueie a origem** no firewall de borda (nftables set `bloqueados` com tempo, ou regra no Cloudflare).
2. **Procure no mesmo log as conexões ACEITAS dessa origem** — é ali que ela achou resposta (o que foi visto/explorado).
3. **Confira se aquele sistema da beira tem dono** (está no inventário, alguém cuida, está atualizado). Se não tiver, o problema começou antes do alerta.

## Como aplicar nos sistemas do Augusto
Veja `aplicacao-nos-sistemas.md` (Zima/Proxmox, Patrimônio + PMon nos clientes, Midermato, Lunamar, Armazém, Vidraçaria) e
`achados-zima-2026-11-30.md` (o que estava exposto no Zima e a correção de cada item).

Regras de ouro para qualquer sistema novo:
- container publica porta **só em 127.0.0.1**; acesso externo pelo **túnel da Cloudflare** (público) ou **Tailscale serve** (só os aparelhos do dono);
- nada de painel administrativo (backup, sincronização, terminal, banco) aberto para a LAN inteira, muito menos para a internet;
- porta aberta de propósito na internet (ex.: RustDesk 21115-21119) → limite por origem + log + regra Sigma;
- todo sistema exposto tem **dono** e entra no inventário (o Patrimônio).
- Depois de mexer: `/auditoria-borda-web` (de fora) e esta skill (de dentro).

## Hosts: falhas no sistema operacional e "atualizado mas não reiniciado"
Firewall fechado não adianta se o sistema da própria máquina (Zima, Raspberry, OPNsense, servidor de cliente) tem falha
conhecida que já está sendo explorada. Uma vez por semana (e depois de aviso grave):

1. **Varredura dos pacotes do sistema** — Trivy em contêiner, **versão fixa por digest** (nunca `latest` nem `install.sh`;
   a v0.69.4 saiu maliciosa). Fixada em 11/12/2026: `aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36`.
   ```bash
   IMG=aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
   docker run --rm -v /:/host:ro -v /root/.cache/trivy:/root/.cache/trivy "$IMG" rootfs --quiet \
     --scanners vuln --pkg-types os --severity HIGH,CRITICAL --ignore-unfixed --timeout 15m -f json \
     --skip-dirs '/host/proc,/host/sys,/host/media,/host/mnt,/host/DATA,/host/home,/host/tmp,/host/var/lib/docker' \
     /host > trivy-host-$(hostname)-$(date +%F).json
   ```
   - **Pule os discos de dados** (`/media`, `/DATA`, `/mnt`…): sem isso ele entra em backup/OneDrive e estoura o tempo
     (aconteceu no Zima em 11/12/2026). `--pkg-types os` olha só os pacotes do sistema.
   - **ZimaOS não é reconhecido** (não é Debian/Alpine): o Trivy responde sem sistema e com 0 falhas, o que **não** quer dizer
     seguro. No Zima vale manter o ZimaOS atualizado pela tela dele e varrer as **imagens** dos contêineres (`trivy image`).
     Raspberry Pi OS, Debian e Ubuntu são reconhecidos.
   - **OPNsense (FreeBSD)**: o Trivy não cobre; use o dele: *System › Firmware › Run an audit › Security* (ou `pkg audit -F` no console).
   - **vuls** (future-architect/vuls, v0.43.0 em 11/12/2026) é alternativa para vários servidores Linux de uma vez; licença GPL:
     só como ferramenta separada, nunca copiar código para o Patrimônio/PMon.
2. **Prioridade pelo KEV** (catálogo da CISA de falhas **exploradas de verdade**): falha do relatório que está no KEV = corrigir hoje.
   ```bash
   curl -fsS -o kev.json https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
   python3 -c "import json,sys;k={v['cveID'] for v in json.load(open('kev.json'))['vulnerabilities']};r=json.load(open(sys.argv[1]));c={v['VulnerabilityID'] for x in r.get('Results') or [] for v in x.get('Vulnerabilities') or []};print('altas/críticas:',len(c),'| no KEV (corrigir hoje):',sorted(c&k))" trivy-host-AAAA.json
   ```
3. **Reinício pendente** (atualizou, mas continua rodando o código velho — a falha segue aberta):
   - Debian/Raspberry/Ubuntu: se existe `/var/run/reboot-required`, falta reiniciar; `needrestart -b` lista kernel e serviços
     com biblioteca velha (`NEEDRESTART-KSTA: 3` = kernel novo instalado e o antigo rodando).
   - Conferência simples em qualquer Linux: `uname -r` (o que roda) × o kernel mais novo instalado (`ls /boot/vmlinuz-*` ou
     `dpkg -l 'linux-image-*'`). Diferentes = reinício pendente.
   - RHEL/Fedora: `needs-restarting -r`. OPNsense: a tela *Firmware* avisa quando a atualização pede reinício.
   - Marque o reinício para o horário combinado (avise o cliente) e confira depois que tudo voltou.
4. **Nos clientes (ideia para o PMon)**: o agente manda só a **lista de pacotes** (dpkg/rpm, sem root, sem carga) e o servidor
   cruza com a base de falhas e o KEV; alerta também "reinício pendente há mais de N dias". Ideia do vuls, código nosso.

## Iscas (honeytokens): o invasor se denuncia sozinho
Coisa que **ninguém legítimo toca**; qualquer toque é alerta ALTO na hora (sem limiar, sem esperar 15 portas). Barato e quase
sem falso positivo. Onde pôr:

- **Na rede (IP e portas isca):** um IP sem uso em cada rede/VLAN (ex.: `192.168.1.250` no Raspberry:
  `ip addr add 192.168.1.250/24 dev eth0`, e fixe na configuração de rede para sobreviver ao reinício), com portas que atraem
  varredura, registrando pelo mesmo caminho da camada 2:
  ```
  table inet isca {
    chain entrada {
      type filter hook input priority -10; policy accept;
      ip daddr 192.168.1.250 tcp dport { 21, 22, 23, 445, 1433, 3306, 3389, 5900, 8080 } log prefix "BORDA-ISCA: " level warn drop
      ip daddr 192.168.1.250 udp dport { 161, 1900 } log prefix "BORDA-ISCA: " level warn drop
    }
  }
  ```
  O `rsyslog-borda.conf` já manda tudo que começa com `BORDA-` ao coletor. No coletor, a regra é a da conexão bloqueada
  filtrando `BORDA-ISCA` e **sem** correlação (1 evento basta). Exclua só o scanner autorizado (o Monitor, se ele varre a faixa),
  e cadastre o IP isca no Patrimônio como "isca" para ninguém usá-lo.
- **No sistema:** usuário isca no banco (nome tentador, login sempre recusado + alerta), credencial falsa no `.env.example` e no
  `docker-compose` de modelo (com cara de chave real, mas que só serve para disparar o alerta), chave MCP isca e URL isca
  (ex.: `/api/admin/backup-antigo`, responde 404 normal e avisa no Monitor/celular). Isso é código do sistema: ver o `/checkup-seguranca`.
- **Nas máquinas dos clientes (com autorização do cliente):** arquivo isca de nome tentador (ex.: `senhas-banco.xlsx`) com
  auditoria de acesso do Windows (SACL → evento 4663) coletada pelo PMon.

Regras das iscas: **nunca** um segredo de verdade nem dado pessoal (LGPD); **uma isca diferente por lugar** (para saber de onde
vazou); a lista de quais são iscas fica fora do Git público; o alerta chega no celular, não só no log; depois de criar, toque
cada isca uma vez de propósito, veja o alerta chegar e registre no diário.

## Teste: IP do visitante forjado contra rota "só VPN" (de dentro)
Rota "só VPN"/"só rede interna" decide pelo IP do visitante. Atrás da Cloudflare esse IP vem no cabeçalho `CF-Connecting-IP`
(ou `X-Forwarded-For`), que **qualquer um pode escrever** se conseguir falar direto com a porta do app. O teste prova que isso
não passa (adaptado do Claude-BugHunter, elementalsouls, CC BY 4.0):
1. **A porta do app não responde fora do 127.0.0.1 / rede do túnel.** De OUTRO contêiner (ex.: `docker run --rm curlimages/curl`)
   e de um PC da LAN: `curl -m 5 http://IP-DO-SERVIDOR:PORTA/` tem que **falhar** (recusado/sem resposta). Se responder, a porta
   está publicada em `0.0.0.0` → volte para `127.0.0.1:PORTA:PORTA` no compose ou feche no nftables.
2. **O app só acredita em `CF-Connecting-IP` vindo do contêiner do cloudflared.** Do mesmo outro contêiner/LAN (se o passo 1
   ainda deixar chegar), ou de dentro do servidor por um caminho que não seja o túnel, chame uma rota só-VPN forjando o IP:
   `curl -m 5 -H 'CF-Connecting-IP: 10.8.0.2' -H 'X-Forwarded-For: 10.8.0.2' http://IP:PORTA/<rota-só-VPN>` → tem que dar
   **403/recusado**, nunca 200. No código: `trust proxy` apontando só para o IP/rede do cloudflared (não `true`), e o cabeçalho
   ignorado quando a conexão não vem dele.
3. **Pela internet também:** `curl -H 'CF-Connecting-IP: 10.8.0.2' https://dominio/<rota-só-VPN>` → a Cloudflare sobrescreve o
   cabeçalho, então tem que dar 403. Se der 200, o app está lendo outro cabeçalho (`X-Forwarded-For`, `X-Real-IP`) que o visitante controla.
Passou 200 em qualquer passo = ALTO: a proteção "só VPN" é contornável. Só rode contra sistema seu, sem carga (uma requisição por passo).
