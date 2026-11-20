---
name: usertest
description: Teste de carga do Patrimônio. Simula 100 usuários por 10 minutos e depois 1000 usuários por 10 minutos (consultas, lançamentos, relatórios/PDF) num contêiner descartável com cópia do banco, e aponta os gargalos. Use quando o Augusto pedir "usertest", teste de carga/estresse/desempenho, ou antes de uma mudança grande que possa deixar o sistema lento.
---

> Feita para o projeto **Patrimônio** (Pegorim Serviços): usa `zima/usertest.sh`, `zima/usertest.js` e `docs/USERTEST-RESULTADO.md` desse repositório. Em outro projeto, adapte os caminhos e o que o teste simula.

# usertest — teste de carga do Patrimônio

**Nunca contra a produção.** O teste sobe um contêiner descartável com **cópia** do banco real (igual ao `zima/teste-completo.sh`), cria usuários `ut-*` só nessa cópia e ataca `localhost:3999` dentro dele. O gerador recusa qualquer outro endereço. Só roda no Zima (precisa do Docker e do contêiner `patrimonio` de onde sai a cópia).

## Como rodar

1. `git pull --ff-only`. Avise o Augusto: o teste completo leva **cerca de 35 minutos** e deixa o Zima ocupado (o sistema em produção pode ficar mais lento enquanto roda — sugira fazer fora do horário de uso).
2. Primeiro um **ensaio de 3 min** para ver se tudo funciona: `zima/usertest.sh --rapido` (20 e 100 usuários, 1 min cada).
3. O teste de verdade, em segundo plano (`run_in_background`), porque passa de 30 min: `zima/usertest.sh`
   - fase 1: **100 usuários, 10 min**; pausa de 30 s; fase 2: **1000 usuários, 10 min** (subida gradual de 30 s e 120 s).
   - Variações: `--usuarios 50,500 --minutos 5`; limitar o servidor para parecer com o Zima: `USERTEST_CPUS=2 USERTEST_MEM=4g zima/usertest.sh`.
4. Leia `docs/USERTEST-RESULTADO.md` (gerado no fim) e conte ao Augusto, **em português simples**, o que achou — veja abaixo.

## O que cada "usuário" faz (com pausa de 2 a 6 s entre ações, como gente de verdade)

Painel Início/Hoje e alertas · lista e ficha de clientes · chamados · Financeiro (resumo, cobranças do mês, despesas) · Estoque · busca global · **lançar dados** (cliente, equipamento, chamado, cobrança, recebimento, entrada de estoque) · **relatórios em PDF** (documentação da rede, RAT, recibo). Cada usuário tem sessão própria e IP próprio (para o limite de requisições por IP/usuário não mascarar o resultado — se o limite barrar, aparece como 429).

## Como interpretar e responder ao Augusto

- Comece pelo **diagnóstico automático** do relatório e pela tabela da fase de 1000: quais telas passam de 3 s, quais dão erro (5xx/tempo esgotado) e a partir de quantos usuários simultâneos o sistema degrada.
- Traduza em efeito: "a tela Financeiro leva 4 s para abrir quando há 1000 pessoas", não "p95 de 4000 ms".
- **Só aponte onde dói; não corrija sem ele pedir.** Para cada gargalo, abra o código do endpoint e diga a provável causa (consulta sem índice, PDF no Chromium serializado, escrita do SQLite, lista sem paginação…) com confiança [Certa]/[Provável]/[Chute].
- Lembre os limites do teste: o gerador roda na **mesma máquina** do servidor de teste (os números de CPU/tempo são um pouco piores que o real); 1000 usuários simultâneos é muito mais do que o uso real (dezenas); a cópia do banco é a de produção, então volumes reais entram.
- Guarde o resultado: acrescente em `docs/ESTADO-DO-SISTEMA.md` (seção do dia: o que foi rodado, gargalos, pendências) e faça commit de `docs/USERTEST-RESULTADO.md` — **sem push sem o Augusto pedir**.

## Arquivos

`zima/usertest.sh` (orquestra: contêiner, usuários, amostra de CPU/memória, fases, relatório) · `zima/usertest.js` (gerador de carga e relatório; sem dependências; modos `setup`, `run`, `report`) · saída em `docs/USERTEST-RESULTADO.md`.
