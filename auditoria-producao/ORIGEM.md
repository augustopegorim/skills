# Origem

Ideia e estrutura inspiradas na skill `production-audit` do repositório **affaan-m/ECC** (licença MIT, cópia em `LICENSE-ECC`),
analisada em 20/11/2026. **Texto reescrito do zero em português**, não é cópia literal.

Alterações em relação à original:
- critérios novos para sistema com dados de clientes: backup recente fora da máquina e **teste de restauração**, isolamento entre
  empresas, dado que não pode sair em documento do cliente (custo/lucro), migração idempotente, celular;
- teto de nota 69 também para "sem backup/sem como voltar atrás" e "dado restrito em documento do cliente";
- veredito e formato da resposta em português simples para o dono (não programador);
- referências ao `/checkup-seguranca`, `/auditoria-borda-web`, `/revisao-mcp`, e a seção "Neste projeto (Patrimônio)";
- removidas as referências às skills do ECC (`security-review`, `deployment-patterns`, `verification-loop`…) e o exemplo com Stripe.

Sem scripts, sem rede, sem ganchos: só instruções. Auditada por leitura (não há código executável).

Itens adaptados do Claude-BugHunter (elementalsouls, CC BY 4.0) em 06/12/2026: passo 1 comparando com a última versão publicada (rota nova, permissão mudada, rota aberta, segredo novo); teto 84 para bug corrigido sem teste que o prenda; evidência = resultado lido (não "deu 200"), redirecionamento seguido até o fim; duas tentativas iguais falharam → mudar o jeito de verificar e registrar "verificado: não acontece".
