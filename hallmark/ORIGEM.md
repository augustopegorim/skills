Origem: https://github.com/Nutlope/hallmark/tree/04977e15f3dfd6ee4b74c887dac3eb52665d6c92/skills/hallmark
Licença: MIT (ver LICENSE). Copiada em 02/12/2026, fixada neste commit (versão 2.0.0).

Retirados de propósito (decisão do Augusto, 02/12/2026):
- scripts/install-hook.mjs: altera o settings.json do Claude Code para rodar sozinho a cada edição. Configuração só muda com decisão do Augusto.
- scripts/imagegen.mjs (+ fixtures/imagegen): manda texto a um serviço pago de fora (Together AI, TOGETHER_API_KEY). Não usamos.
  Onde a skill mandar gerar imagem, use foto/ilustração própria ou deixe o espaço sem imagem.

Auditoria (02/12/2026): skill-security-auditor deu FAIL por falso alarme (118 ocorrências de RegExp .exec tomadas por execução de código).
Revisão manual: os scripts só leem/escrevem arquivos do próprio projeto (.hallmark/) e chamam a si mesmos com node; sem rede (fora o imagegen
retirado), sem telemetria. O caractere invisível em sloplint.mjs é o seletor de variação de emoji dentro do detector de emoji (inofensivo).
Uso no Patrimônio: telas de sistema = flow.md § App screens; verbos audit / restyle / redesign só quando o Augusto pedir pelo nome.
Atualizar = copiar de novo de um commit novo, refazer esta revisão e retirar os mesmos dois arquivos.
