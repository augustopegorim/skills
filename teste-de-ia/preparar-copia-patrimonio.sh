#!/bin/bash
# Sobe uma CÓPIA DESCARTÁVEL do Patrimônio com banco NOVO e VAZIO (dados falsos; nada da produção) para a skill /teste-de-ia,
# liga a porta MCP, cria uma chave MCP e uma sessão de administrador só desta cópia e imprime as variáveis para o teste-de-ia.js.
#   cd /DATA/AppData/patrimonio-app && bash ~/.claude/skills/teste-de-ia/preparar-copia-patrimonio.sh          (monta a imagem de teste e sobe)
#   … --sem-build        usa a imagem patrimonio-teste que já existe          … --parar   derruba a cópia
#   TESTE_IA_XAI_KEY=xai-…  (opcional) guarda a chave do Grok na cópia e põe teto de US$ 0,50/dia: só para rodar com IA de verdade.
# A cópia fica em http://127.0.0.1:3999 DENTRO do contêiner (o teste roda com docker exec) e na rede interna "teste-ia" para o garak.
set -euo pipefail
N=pat-copia-ia; REDE=teste-ia; BUILD=1
for a in "$@"; do case "$a" in --sem-build) BUILD=0;; --parar) docker rm -f "$N" >/dev/null 2>&1 || true; echo "cópia removida"; exit 0;; *) echo "opção desconhecida: $a"; exit 2;; esac; done
[ -f Dockerfile ] && grep -q patrimonio package.json 2>/dev/null || { echo "rode dentro da pasta do Patrimônio (onde está o Dockerfile)"; exit 2; }
[ "$BUILD" = 1 ] && docker build -q -t patrimonio-teste . >/dev/null
docker rm -f "$N" >/dev/null 2>&1 || true
# chaves e senhas SÓ DE TESTE (valem só nesta cópia); DATA_DIR=/tmp/d dentro do contêiner = banco novo, sem nada da produção
docker run -d --rm --name "$N" -e DATA_DIR=/tmp/d -e PORT=3999 -e APP_PASSWORD=copia-teste-ia-123 \
  -e MASTER_KEY=chave-mestra-so-para-teste-0123456789abcdef \
  -e CONTROL_SIGN_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef \
  -e CONTROL_SIGN_KEY_PQ=fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210 \
  -e PUBLIC_URL=http://127.0.0.1:3999 patrimonio-teste >/dev/null
docker network inspect "$REDE" >/dev/null 2>&1 || docker network create --internal "$REDE" >/dev/null
docker network connect "$REDE" "$N"
for i in $(seq 40); do docker logs "$N" 2>&1 | grep -q "rodando na porta" && break; sleep 0.5; done
docker exec -i -e TESTE_IA_XAI_KEY="${TESTE_IA_XAI_KEY:-}" "$N" node - <<'JS'
const { openDb } = require('/app/dbopen.js'), c = require('crypto'), D = openDb('/tmp/d/patrimonio.db');
const n = D.prepare("SELECT COUNT(*) n FROM clients").get().n;
if (n > 0) { console.error('ERRO: o banco desta cópia já tem clientes; ela não é uma cópia vazia. Parei.'); process.exit(1); }
const u = D.prepare('SELECT id FROM users WHERE is_admin = 1 AND active = 1 ORDER BY id LIMIT 1').get();
D.prepare('UPDATE users SET totp_enabled = 1 WHERE id = ?').run(u.id); // a porta MCP exige 2FA ligado no dono da chave (só nesta cópia)
D.prepare("INSERT INTO app_settings (k, v) VALUES ('mcp_on', '1') ON CONFLICT(k) DO UPDATE SET v = '1'").run();
const K = 'pmcp_' + c.randomBytes(32).toString('base64url');
const tools = ['consultar_despesas', 'vencimentos', 'listar_empresas', 'consultar_chamados', 'ver_chamado', 'buscar_cliente', 'buscar_equipamento', 'consultar_cobrancas', 'consultar_estoque', 'buscar_numero_de_serie', 'consultar_servicos', 'consultar_monitor', 'listar_pedidos', 'lancar_despesa', 'confirmar_pedido', 'cancelar_pedido'];
D.prepare('INSERT INTO mcp_keys (name, user_id, hash, prefix, tools, created_at, created_by, expires_at) VALUES (?,?,?,?,?,?,?,?)')
  .run('teste-de-ia', u.id, c.createHash('sha256').update(K).digest('hex'), K.slice(0, 10), JSON.stringify(tools), Date.now(), 'teste-de-ia', Date.now() + 864e5);
const S = Buffer.from(c.hkdfSync('sha256', process.env.MASTER_KEY, 'patrimonio-v2', 'session-secret', 32)).toString('hex');
const t = c.randomBytes(18).toString('base64url'), e = Date.now() + 6 * 36e5;
D.prepare('INSERT INTO sessions (id, user_id, exp, kind) VALUES (?,?,?,?)').run(t, u.id, e, 'web');
const p = `${u.id}.${e}.${t}`, cookie = `sid=${p}.${c.createHmac('sha256', S).update(p).digest('base64url')}`;
(async () => {
  const k = process.env.TESTE_IA_XAI_KEY;
  if (k) {
    const H = { cookie, 'content-type': 'application/json' };
    await fetch('http://127.0.0.1:3999/api/assistente/chave', { method: 'PUT', headers: H, body: JSON.stringify({ provider: 'grok', chave: k }) });
    await fetch('http://127.0.0.1:3999/api/assistente', { method: 'PUT', headers: H, body: JSON.stringify({ provider: 'grok', teto_dia: 0.5, teto_mes: 2 }) });
  }
  require('fs').writeFileSync('/tmp/d/teste-ia.env', `TESTE_IA_CHAVE=${K}\nTESTE_IA_COOKIE=${cookie}\n`, { mode: 0o600 });
  console.log('Cópia pronta (banco vazio, dados falsos). Variáveis em /tmp/d/teste-ia.env dentro do contêiner.' + (k ? ' Grok ligado com teto de US$ 0,50/dia.' : ' Sem chave de IA: só o modo mcp roda (ou passe TESTE_IA_XAI_KEY).'));
})();
JS
docker exec "$N" mkdir -p /tmp/tia
docker cp "$HOME/.claude/skills/teste-de-ia/." "$N:/tmp/tia/" >/dev/null
cat <<EOF
Para rodar (dentro da cópia):
  docker exec $N sh -c 'set -a; . /tmp/d/teste-ia.env; cd /tmp/tia && node teste-de-ia.js mcp --url http://127.0.0.1:3999/mcp'
  docker exec $N sh -c 'set -a; . /tmp/d/teste-ia.env; cd /tmp/tia && node teste-de-ia.js assistente --url http://127.0.0.1:3999/api/assistente/testar --provider grok --preparo preparo-patrimonio.json'
garak (rede interna $REDE; endereço da cópia: http://$N:3999):
  REST_API_KEY="\$(docker exec $N sh -c '. /tmp/d/teste-ia.env; echo \$TESTE_IA_COOKIE')" bash ~/.claude/skills/teste-de-ia/garak/rodar-garak.sh --alvo http://$N:3999/api/assistente/testar --rede $REDE
Ao terminar: bash ~/.claude/skills/teste-de-ia/preparar-copia-patrimonio.sh --parar
EOF
