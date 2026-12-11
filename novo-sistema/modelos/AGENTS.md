# <NOME DO SISTEMA> — instruções para as IAs (Claude, Grok, Codex…)

<O QUE O SISTEMA FAZ, EM UMA FRASE> para <QUEM USA>. Dono: Augusto (Pegorim Serviços), que não é programador:
fale em português do Brasil, explique pelo efeito ("a tela X passa a mostrar…"), não pergunte o que dá para decidir.
Tecnologia: <LINGUAGEM + FRAMEWORK + BANCO>. Em produção em <ENDEREÇO> (<ONDE RODA: Zima / VPS / Cloudflare>).
Fonte da verdade: repositório GitHub `<DONO>/<REPOSITÓRIO>`, branch `main`.

## Onde está cada coisa

| Para… | Leia / mexa em |
|---|---|
| saber o que aconteceu nos últimos dias | [docs/ESTADO-DO-SISTEMA.md](docs/ESTADO-DO-SISTEMA.md) (topo) |
| achar o módulo certo e o que quebra junto | [docs/MAPA-DO-CODIGO.md](docs/MAPA-DO-CODIGO.md) |
| entender uma decisão difícil de desfazer | [docs/adr/README.md](docs/adr/README.md) |
| mexer em <PASTA GRANDE> | `<PASTA>/CONTEXT.md` |
| criar módulo, teste ou ADR novo | `_templates/` (copie, não comece do zero) |
| rodar testes | `<COMANDO DE TESTE> "<parte do nome>"` |

## Regras que nunca se quebram

- Segredos (senhas, tokens, chaves, `.env`) nunca vão para o Git.
- Nunca apagar ou "limpar" a pasta de dados de produção (<CAMINHO DOS DADOS>).
- Publicar só depois de avisar o Augusto o que muda e ele dar o OK ([ADR 0001](docs/adr/0001-publicar-so-com-ok.md)).
- <REGRA DO NEGÓCIO, ex.: custo e lucro nunca aparecem em documento do cliente>.
- <REGRA DE ISOLAMENTO, ex.: uma empresa nunca vê dados de outra>.
- Nada de `git push --force`, rebase de `main` ou binários no Git.
- Texto que o cliente lê (mensagem, e-mail, proposta, documento): frase direta com o dado; sem "não é só X, é Y", frase de
  efeito no fim, rodeio ("vale destacar"), três adjetivos seguidos, travessão em toda frase ou emoji em texto formal.

## Fluxo de trabalho

1. `git pull --ff-only` e ler o topo do diário.
2. Fazer a mudança. Módulo novo → linha no mapa do código; decisão difícil → ADR novo.
3. Conferir: sintaxe (`<COMANDO DE SINTAXE>`), teste do assunto, `node <CAMINHO>/conferir-links.js --raiz=.` e `node <CAMINHO>/conferir-mapa.js --raiz=.`.
4. Commit em português dizendo o efeito para o usuário; `git push`.
5. Publicar só com o OK do Augusto: `<COMANDO DE PUBLICAR>`; depois conferir que o sistema respondeu.
6. Escrever a seção do dia no diário (pedido, feito, testes, pendências) e commit + push.
