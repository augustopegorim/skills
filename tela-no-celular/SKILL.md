---
name: tela-no-celular
description: Revisão de telas web e de app com WebView no celular — destaque de toque preso, piscada ao tocar, 100vh e barras do sistema (WebView do Android por baixo do relógio/botões), campo que dá zoom (letra menor que 16px), toque lento, área de toque menor que 44px, rolagem lateral, teclado cobrindo o campo, área segura (notch), tela que "pula" ao carregar e teste com dados de pior caso (nome enorme, lista vazia, valor gigante). Use ao criar ou revisar tela pensando no celular, ou ao ouvir "no celular fica estranho", "a tela pula", "deu zoom no campo", "o botão fica marcado", "o teclado cobre", "o relógio ficou por cima", "não cabe na tela", "rolagem para o lado", "app Android".
---

# Tela no celular

Tira, uma por uma, as marcas de "site espremido no celular" e testa a tela com o pior dado realista.
**O celular de verdade é quem manda**: emulação do Chrome não mostra destaque preso, zoom do campo, barra do navegador
mudando a altura, teclado nem barras do Android. Diga sempre o que foi conferido pelo código e o que precisa de aparelho.

Inspirada em `mobile-native`, `break-ui` e `fix-layout-shift` (emilkowalski/skills, MIT) e nos roteiros audit/harden/adapt
do `impeccable` (pbakaus, Apache-2.0) — ver `ORIGEM.md`. Texto reescrito em português.

## No Patrimônio (e nos sistemas no mesmo molde)
- Padrão visual do celular: `public/ui.js` + o fim de `public/style.css`. **Reuse** (`uiCards`, folha de baixo, `#mtabs`), não invente.
- Regras de `public/CLAUDE.md`: 390 px primeiro, **sem rolagem lateral**, alvo de toque ≥ 44 px, tabelas viram cartões,
  nada de JavaScript inline (CSP), `esc()` em todo texto vindo do banco.
- Prova: teste de tela em 390 px (Playwright em `zima/testes/`, modelos 85-desenho-celular, 115-monitor-rolagem-celular,
  159-comprovante-celular; criar com `/novo-teste`). Mudou `public/*.js`? Avisar o Augusto para fechar e abrir o app.

## Tabela de sintomas (comece por aqui)

| O que acontece | Causa | Conserto |
|---|---|---|
| Botão fica "marcado" depois do toque | `:hover` sem condição; o toque simula hover e ele fica | Pôr os `:hover` dentro de `@media (hover: hover) and (pointer: fine)`; dar `:active` para o toque |
| Piscada cinza/azul ao tocar | destaque padrão do navegador | `-webkit-tap-highlight-color: transparent` (ou cor discreta, como o Patrimônio faz) **e** `:active` em tudo que é tocável |
| Altura errada / botão de baixo escondido | `100vh` = altura com a barra do navegador recolhida | `100dvh` para casca do app e folhas; `100svh` para a primeira tela fixa |
| Relógio por cima do cabeçalho, botões do Android por cima da caixa de texto (app) | WebView desenhando por baixo das barras do sistema (Android 15 força tela cheia) | No app: WebView dentro de uma **moldura (FrameLayout) que recebe os insets das barras** — padding direto na WebView é ignorado (lição do app 1.0.3). Na web: `viewport-fit=cover` + `env(safe-area-inset-*)` |
| Campo dá zoom e não volta | fonte do campo < 16px (iPhone) | `input, select, textarea { font-size: 16px }` (no mínimo em `@media (pointer: coarse)`). **Nunca** `user-scalable=no`/`maximum-scale=1` |
| Toque parece lento | espera do duplo toque; resposta só no `click` | `touch-action: manipulation` em botões/links; resposta no `:active` (100–160 ms) |
| Puxar para baixo recarrega a página / fundo arrasta junto | rolagem encadeada | `overscroll-behavior: contain` em listas e folhas que rolam |
| Conteúdo cortado no notch | sem área segura | `viewport-fit=cover` no meta + `padding: env(safe-area-inset-*)` em cabeçalho, barra de baixo, folhas e botão flutuante |
| Segurar o botão seleciona o texto | texto de controle selecionável | `user-select: none` só em botões/abas/chips — **nunca no body** (endereço e número de pedido o cliente copia) |
| Carrossel/abas roladas puxam a página na vertical | gesto ambíguo | `touch-action: pan-y` na faixa horizontal; `none` só em área de arrastar (desenho, quadro elétrico) |
| Barra de status com cor errada no escuro | um só `theme-color` | um `theme-color` por `prefers-color-scheme`, igual à cor do topo da página |
| Teclado cobre o campo ou o botão Salvar | altura fixa e botão preso embaixo | `interactive-widget=resizes-content` no viewport (Android), `100dvh`, rodapé do formulário `position: sticky` (como o `dialog form` do Patrimônio), `scrollIntoView` no foco se precisar |
| Página rola para o lado | largura fixa, tabela larga, texto sem quebra | `max-width: 100%`, `min-width: 0` no filho de flex/grid, `overflow-wrap: anywhere` em e-mail/URL, tabela → cartões |
| Botão pequeno demais | ícone sem área | mínimo **44×44 px** (aumente com padding, não com o ícone) |
| Tela "pula" ao carregar | imagem sem tamanho, dado que chega depois, aviso que empurra | reservar o espaço (`width`/`height` ou `aspect-ratio` na imagem, esqueleto com a altura final, aviso por cima com `popover`/fixo) |

Teclado certo em cada campo: `inputmode="decimal"` para valor, `numeric` para código, `type="tel"`, `type="email"`,
`autocapitalize="none"` em login/e-mail.

## Dados de pior caso (a tela só presta se aguentar)
Troque os dados, **não** a tela. Use valores realistas, não "aaaaaaa":

| Campo | Valores |
|---|---|
| Nome | `Maria Aparecida dos Santos Albuquerque Cavalcanti` · `Jô` · `João D'Ávila` · `🦊 Loja` · `  Ana   Lima ` · vazio |
| Empresa/cliente | `Condomínio Residencial Jardim das Palmeiras — Bloco B (Administração)` |
| E-mail / URL | `financeiro.contasapagar@construtora-litoral-norte.example.com` · URL longa sem espaço |
| Valor | `0` · `0,01` · `999.999.999,99` · negativo · `null`/vazio (não pode aparecer `NaN` nem `undefined`) |
| Contagem | 0 (tela vazia tem mensagem?) · 1 (singular: "1 chamado") · página cheia e +1 · 1.000+ itens |
| Texto livre | 2.000 caracteres colados · quebra de linha em campo de uma linha · `<b>` e `&amp;` (tem que aparecer literal) |
| Data | hoje às 23h30 (fuso!) · vencido · daqui a 10 anos |

Confira em **390 px**, em **320 px**, na largura de computador, com **zoom de 200%** e no **modo escuro**.
Os mesmos valores servem de dados no modelo da `/novo-teste`.

Sinais e consertos mais comuns: ícone virando oval (`flex-shrink: 0`), texto vazando (`min-width: 0`), menu "•••" empurrado
para fora (`min-width: 0` no meio, `flex-shrink: 0` no botão), selo quebrando em duas linhas (`white-space: nowrap`),
número tremendo ao atualizar (`font-variant-numeric: tabular-nums`), número cru (`toLocaleString('pt-BR')`),
"1 itens" (plural certo), texto cortado com "…" sem jeito de ler o resto (`title` ou tela de detalhe).

## Roteiro de revisão (em 4 olhadas, ideia do impeccable)
1. **Auditoria**: contraste (4,5:1), foco visível, rótulo em todo campo, alvo de toque, rolagem lateral, cor fixa fora dos tokens.
2. **Pior caso**: tabela acima + sem internet (mensagem e botão de tentar de novo), erro do servidor (o `guard()` mostra?),
   carregando (algo aparece logo, não tela branca), duplo toque em "Salvar" (não grava duas vezes).
3. **Adaptação**: navegação com o polegar (ações principais embaixo), conteúdo mais importante primeiro, paisagem uma vez.
4. **Toque de verdade**: arrastar/deslizar funciona com o dedo e rolar por cima do controle rola a página.

## Nunca entregar
`user-scalable=no` · `:hover` sem condição · `100vh` em casca de app · `user-select: none` no body ·
`env(safe-area-inset-*)` sem `viewport-fit=cover` · "consertado" só pela emulação.

## Como responder
Curto: **o que estava errado** (sintoma da tabela + porquê numa linha), **o que mudou** (arquivo e regra, uma linha cada),
**o que precisa do celular** (o que só o Augusto confirma no aparelho). Para o Augusto, em termos de tela: "o botão Salvar
não fica mais escondido pelo teclado no formulário da RAT".
