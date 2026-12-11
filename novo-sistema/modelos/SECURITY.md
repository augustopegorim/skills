# Política de segurança — <NOME DO SISTEMA>

<!-- Modelo da skill novo-sistema. Copie para SECURITY.md na raiz (o GitHub mostra na aba "Security").
     Troque o que está entre < >. Mantenha curto. -->

## Como avisar de uma falha

**Não abra issue pública** sobre falha de segurança (ela fica visível para todo mundo antes do conserto).

Use um destes caminhos, nesta ordem:
1. **GitHub → aba Security → "Report a vulnerability"** (aviso privado; precisa estar ligado em
   Settings › Code security › Private vulnerability reporting).
2. E-mail: **<seguranca@dominio.com.br>** (assunto começando com `[SEGURANCA]`).

Conte, se puder: o que encontrou, onde (endereço/tela/arquivo), como repetir passo a passo e o que alguém conseguiria
fazer com isso. **Não** mande dado de cliente real nem senha: um exemplo com dado falso basta.

## O que esperar

- Resposta confirmando o recebimento em até **<3> dias úteis**.
- Avaliação e plano em até **<10> dias úteis**; falha grave sendo explorada é tratada no mesmo dia.
- Avisamos quando estiver corrigido e, se você quiser, citamos seu nome no registro da correção.

## O que está no escopo

- O sistema publicado em **<https://dominio.com.br>** e esta base de código.
- <App Android / agentes / API, se houver>.

Fora do escopo: ataque de negação de serviço (derrubar o sistema), engenharia social com a equipe ou clientes, teste físico,
e qualquer teste que leia, altere ou apague dado de cliente real. Teste só o que é seu ou com autorização por escrito.

## Boa-fé

Quem pesquisa de boa-fé, dentro destas regras, e avisa em particular antes de divulgar, não será tratado como atacante.
Pedimos até **<90> dias** (ou até a correção sair, o que vier antes) antes de qualquer divulgação pública.

## Versões que recebem correção

Só a versão publicada mais recente (o sistema é atualizado continuamente).

<!-- Publique também https://dominio.com.br/.well-known/security.txt (RFC 9116) apontando para este contato:
     Contact: mailto:seguranca@dominio.com.br
     Expires: <data até 1 ano à frente, ex.: 2027-12-31T23:59:59-03:00>
     Policy: https://github.com/<dono>/<repo>/security/policy
     Preferred-Languages: pt-BR, en
     O /auditoria-borda-web confere se ele existe. -->
