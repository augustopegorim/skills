# Modelos nuclei da casa (zima/nuclei/)

Testes de **regressão de exposição** do Patrimônio, só leitura (GET, sem login, sem enviar dado). Cada modelo que
"acende" é um problema: o que deveria estar fechado ficou aberto.

| Modelo | Confere |
|---|---|
| `arquivos-expostos.yaml` | `.git`, `.env`, compose, Dockerfile, package*.json, banco SQLite e mapas `.map` não podem ser baixados |
| `api-sem-login.yaml` | sem sessão, toda rota de dados da API responde 401 |
| `telas-internas-sem-login.yaml` | o código das telas internas (financeiro, chamados, monitor...) só sai para quem está logado |
| `cabecalhos-obrigatorios.yaml` | HSTS longo, CSP sem `unsafe-eval` e com `frame-ancestors 'none'`, nosniff, X-Frame-Options, Referrer-Policy, sem X-Powered-By |
| `erro-sem-vazamento.yaml` | endereço malformado não mostra rastro de pilha, caminho do servidor nem erro do SQLite |

## Como rodar (versão e digest FIXOS, nunca `latest`)

```bash
docker run --rm -v /DATA/AppData/patrimonio-app/zima/nuclei:/modelos:ro \
  projectdiscovery/nuclei:v3.11.1@sha256:582d5546902e67052097cb2d07296c642d50a1afc5e44623cb038845df9a32eb \
  -t /modelos -u https://patrimoniocode.com -duc -ni -rl 20 -etags dos,fuzz,intrusive -silent
```

- `-duc`: não procura versão nova nem baixa os modelos da comunidade; `-ni`: sem interactsh (nada sai para servidor de terceiros);
  `-rl 20`: no máximo 20 pedidos por segundo.
- Saída vazia = tudo certo. Cada linha impressa é um achado: `[modelo:o-que-acendeu] [http] [severidade] endereço`.
- `-dut` (só modelos assinados) não é usado: exigiria assinar estes modelos com uma chave própria a cada mudança. Eles são nossos e vêm
  do Git; modelo de fora nunca entra sem ser lido antes. Se um dia rodarem fora do Zima, assinar (`nuclei -sign`) e passar a usar `-dut`.
- Conferido em 10/12/2026: em https://patrimoniocode.com nenhum achado. Prova de que os modelos acendem: contra a origem direta
  (`--network host ... -u http://127.0.0.1:3000`) acende `sem-hsts-longo`, como esperado (o HSTS é posto pela Cloudflare).
- Nunca habilite modelos de código (`-code`) nem rode modelos de fora sem ler antes.
- Rota nova importante (dados de cliente) → acrescente em `api-sem-login.yaml`; tela interna nova → em `telas-internas-sem-login.yaml`.
