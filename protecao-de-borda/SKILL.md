---
name: protecao-de-borda
description: Proteção dos sistemas expostos ("da beira") e detecção de varredura de portas — firewall que nasce fechado (nftables, entrada e saída), limite por origem, porta fechada virando sensor (log com prefixo → rsyslog TLS → coletor), Windows evento 5157, regras Sigma de varredura (15 portas/1 min; 10 sistemas/5 min) e o que fazer quando o alerta toca. Use ao publicar/expor qualquer sistema do Augusto (Patrimônio, Midermato, Lunamar, Armazém, Vidraçaria, Zima/Proxmox), ao revisar portas abertas, ou ao pedirem "proteção de borda", "exposição", "varredura de portas", "nftables", "Sigma".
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
