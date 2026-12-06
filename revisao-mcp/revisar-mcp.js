#!/usr/bin/env node
'use strict';
// Revisão ESTÁTICA da configuração de MCP: acha referências que podem apontar para outro código depois que alguém aprovou a configuração
// (npx pacote@latest, pacote sem versão, imagem Docker sem digest…). Só LÊ arquivos de texto: não executa nada, não instala, não acessa rede.
//   node revisar-mcp.js                    procura .mcp.json e equivalentes DENTRO da pasta atual
//   node revisar-mcp.js caminho/.mcp.json  revisa o(s) arquivo(s) informado(s); uma PASTA = procura os candidatos dentro dela
//   node revisar-mcp.js --json ...         saída em JSON      |   node revisar-mcp.js --autoteste   confere as regras
// Código de saída: 1 se houver HIGH; 0 caso contrário. Ideia da skill mcp-dependency-review do ECC (MIT); reescrita (ver ORIGEM.md).
// Regras novas inspiradas na análise do Claude-BugHunter (elementalsouls, CC BY 4.0) em 06/12/2026: plugin.json/mcp_config.json/
// settings.json de plugin, servidor local que carrega código de fora da própria pasta, nomes de segredos passados no env.
const fs = require('fs'), path = require('path');

const SEMVER = /^\d+\.\d+\.\d+([-+][0-9A-Za-z.+-]+)?$/;
const RANGE = /^[\^~<>=*]|\|\||^\d+(\.\d+)?(\.x)?$|\.x$|\*/;

// "@escopo/pacote@1.2.3" -> { nome, versao }
function split(spec) {
  const i = spec.lastIndexOf('@');
  return i > 0 ? { nome: spec.slice(0, i), versao: spec.slice(i + 1) } : { nome: spec, versao: '' };
}
function classNpm(spec) {
  const { nome, versao } = split(spec);
  if (!versao) return ['HIGH', `"${nome}" sem versão: pode virar outro código depois`];
  if (SEMVER.test(versao)) return ['SAFE', `versão exata ${versao} (só o pacote direto; as dependências dele dependem do lockfile)`];
  if (RANGE.test(versao)) return ['MEDIUM', `faixa de versões "${versao}": pode andar dentro da faixa`];
  return ['HIGH', `"${versao}" é uma etiqueta (dist-tag) que pode ser movida para outro código`];
}
function classPy(spec) {
  const m = spec.match(/^([A-Za-z0-9_.\-\[\]]+)\s*(==|~=|>=|<=|>|<|!=)?\s*(.*)$/) || [];
  if (/^(git\+|https?:|file:|-e\b|\.|\/)/.test(spec)) return ['REVIEW', 'origem direta (URL/VCS/caminho): precisa de revisão própria'];
  if (spec.includes('@')) return classNpm(spec);
  if (!m[2]) return ['HIGH', 'sem versão: pode virar outro código depois'];
  if (m[2] === '==' && SEMVER.test(m[3]) ) return ['SAFE', `versão exata ${m[3]}`];
  return ['MEDIUM', `faixa/curinga "${m[2]}${m[3]}"`];
}
function classDocker(img) {
  if (/@sha256:[0-9a-f]{64}/.test(img)) return ['SAFE', 'imagem fixada por digest sha256'];
  return ['HIGH', 'imagem só por etiqueta (inclusive "latest"/versão): a etiqueta pode ser movida; fixe por @sha256:…'];
}

// pega o que o comando executa e devolve [{ tipo, ref, resultado }]
const FLAGS_COM_VALOR = new Set(['--registry', '--cache', '--prefix', '--userconfig', '-c', '--call', '--node-options', '--workspace', '-w']);
const DOCKER_COM_VALOR = new Set(['-e', '--env', '-v', '--volume', '-p', '--publish', '--name', '-w', '--workdir', '--network', '--net', '--entrypoint', '-u', '--user', '--mount', '--platform', '--add-host', '-l', '--label', '--env-file', '--cap-add', '--cap-drop', '--memory', '-m', '--cpus', '--pull', '--restart', '--hostname', '-h', '--log-driver', '--tmpfs', '--device']);
function analisar(servidor) {
  const out = [], cmd = path.basename(String(servidor.command || '')).replace(/\.(cmd|exe|bat)$/i, ''), args = (servidor.args || []).map(String);
  const add = (tipo, ref, [res, porque]) => out.push({ tipo, ref, res, porque });
  if (servidor.url || servidor.serverUrl || /^(http|sse|streamable)/.test(servidor.type || '')) { out.push({ tipo: 'remoto', ref: servidor.url || servidor.serverUrl || '(url)', res: 'INFO', porque: 'servidor remoto de terceiro: não há versão para fixar; a confiança é no operador. Confira o dono, o uso de TLS e o que ele recebe' }); return out; }
  let a = args.slice(), runner = cmd;
  if (['pnpm', 'yarn', 'npm', 'bun'].includes(cmd)) { const sub = a.find(x => !x.startsWith('-')); if (['dlx', 'exec', 'x'].includes(sub)) { runner = cmd + ' ' + sub; a.splice(a.indexOf(sub), 1); } else { out.push({ tipo: cmd, ref: args.join(' '), res: 'REVIEW', porque: 'comando não reconhecido como executor de pacote' }); return out; } }
  if (['npx', 'bunx', 'npm exec', 'pnpm dlx', 'yarn dlx', 'bun x', 'pnpm exec'].includes(runner)) {
    const pacotes = []; let primeiro = null;
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      if (x === '--package' || x === '-p') { if (a[i + 1]) pacotes.push(a[++i]); continue; }
      if (x.startsWith('--package=')) { pacotes.push(x.slice(10)); continue; }
      if (x.startsWith('-')) { if (FLAGS_COM_VALOR.has(x)) i++; continue; }
      if (primeiro === null) { primeiro = x; break; }
    }
    if (!pacotes.length && primeiro) pacotes.push(primeiro);
    if (!pacotes.length) out.push({ tipo: runner, ref: args.join(' '), res: 'REVIEW', porque: 'não consegui isolar o pacote (nada é executado para descobrir)' });
    for (const p of pacotes) { if (/^(\.|\/|file:|git\+|https?:)/.test(p)) add('npm', p, ['REVIEW', 'caminho/URL/VCS: revisão própria']); else add('npm', p, classNpm(p)); }
    return out;
  }
  if (cmd === 'uvx' || (cmd === 'uv' && a[0] === 'tool') || cmd === 'pipx') {
    let spec = null; const rest = cmd === 'uv' ? a.slice(2) : a.slice();
    for (let i = 0; i < rest.length; i++) { const x = rest[i];
      if (x === '--from' || x === '--spec') { spec = rest[++i]; break; } if (x.startsWith('--from=')) { spec = x.slice(7); break; } if (x.startsWith('--spec=')) { spec = x.slice(7); break; }
      if (x === 'run' && cmd === 'pipx') continue; if (x.startsWith('-')) continue; spec = x; break; }
    if (!spec) out.push({ tipo: cmd, ref: args.join(' '), res: 'REVIEW', porque: 'não consegui isolar o pacote' }); else add('python', spec, classPy(spec));
    return out;
  }
  if (cmd === 'docker' || cmd === 'podman') {
    const i = a.findIndex(x => x === 'run' || (x === 'container' ? false : false)); const k = a[0] === 'container' ? 2 : (i >= 0 ? i + 1 : -1);
    if (k < 0) { out.push({ tipo: cmd, ref: args.join(' '), res: 'REVIEW', porque: 'não é "docker run": revisão própria' }); return out; }
    for (let j = k; j < a.length; j++) { const x = a[j]; if (x.startsWith('-')) { if (!x.includes('=') && DOCKER_COM_VALOR.has(x)) j++; continue; } add('docker', x, classDocker(x)); return out; }
    out.push({ tipo: 'docker', ref: args.join(' '), res: 'REVIEW', porque: 'não achei a imagem' }); return out;
  }
  out.push({ tipo: cmd || '(vazio)', ref: [servidor.command, ...args].filter(Boolean).join(' ').slice(0, 120), res: 'REVIEW', porque: 'programa local/desconhecido: não dá para saber o que ele atualiza sozinho' });
  return out;
}

const CANDIDATOS = ['.mcp.json', '.github/mcp.json', '.cursor/mcp.json', '.vscode/mcp.json', '.windsurf/mcp.json', '.kiro/settings/mcp.json', '.kiro/settings/mcp.json.example', 'mcp.json',
  '.claude-plugin/plugin.json', 'mcp_config.json'];
// settings.json só entra quando a pasta é de plugin (tem .claude-plugin/): fora disso é configuração do usuário/projeto.
function candidatosEm(pasta) {
  const achados = CANDIDATOS.map(f => path.join(pasta, f)).filter(f => fs.existsSync(f));
  if (fs.existsSync(path.join(pasta, '.claude-plugin'))) for (const f of ['settings.json', '.claude-plugin/settings.json']) if (fs.existsSync(path.join(pasta, f))) achados.push(path.join(pasta, f));
  return achados;
}
function servidoresDe(obj) { return obj.mcpServers || obj.servers || obj.mcp?.servers || {}; }

// Raiz do plugin/projeto a que o arquivo pertence (para ${CLAUDE_PLUGIN_ROOT} e caminhos relativos).
function raizDe(arquivo) {
  let d = path.dirname(path.resolve(arquivo));
  if (path.basename(d) === 'settings' && path.basename(path.dirname(d)) === '.kiro') return path.dirname(path.dirname(d));
  if (['.claude-plugin', '.cursor', '.vscode', '.github', '.windsurf'].includes(path.basename(d))) return path.dirname(d);
  return d;
}
function expandir(txt, raiz) { return String(txt).replace(/\$\{(CLAUDE_PLUGIN_ROOT|PLUGIN_ROOT|CLAUDE_PROJECT_DIR|workspaceFolder)\}/g, raiz); }

// Arquivo de entrada de um servidor local (python x.py, node x.js, ./servidor.py…), se der para achar sem executar nada.
const EXT_CODIGO = /\.(py|js|mjs|cjs|ts)$/i;
function entradaDe(s, raiz) {
  const cmd = String(s.command || ''), args = (s.args || []).map(String);
  let alvo = EXT_CODIGO.test(cmd) ? cmd : null;
  if (!alvo && /^(python[\d.]*|node|deno|bun|tsx|ts-node)$/i.test(path.basename(cmd).replace(/\.exe$/i, ''))) {
    for (const a of args) { if (a === '-m') return null; if (a.startsWith('-')) continue; if (EXT_CODIGO.test(a)) alvo = a; break; }
  }
  if (!alvo) return null;
  alvo = expandir(alvo, raiz);
  return path.isAbsolute(alvo) ? alvo : path.resolve(raiz, alvo);
}
// Análise estática simples: o servidor carrega código de FORA da própria pasta? (Python importlib/exec_module/sys.path; Node require/import de ../)
const PY_CARREGA = /exec_module\s*\(|spec_from_file_location\s*\(|runpy\.run_path\s*\(|SourceFileLoader\s*\(|sys\.path\.(insert|append|extend)\s*\(|\bexec\s*\(\s*open\s*\(/;
const PY_SAI = /['"]\.\.['"\/\\]|\.\.[\/\\]|dirname\s*\(\s*(os\.path\.)?dirname|\.parent\.parent|\.parents\s*\[\s*[1-9]|['"]\/(home|usr|opt|etc|tmp|root|var)\//;
const JS_SAI = /\brequire\s*\(\s*['"`]\.\.[\/\\]|\bimport\s*\(\s*['"`]\.\.[\/\\]|\bfrom\s+['"]\.\.[\/\\]|\brequire\s*\(\s*path\.(join|resolve)\s*\([^)]*['"]\.\.|\bcreateRequire\s*\(|\brequire\s*\(\s*['"`]\/(home|usr|opt|etc|tmp|root|var)\//;
function codigoDeFora(entrada) {
  let txt; try { const st = fs.statSync(entrada); if (!st.isFile() || st.size > 2e6) return null; txt = fs.readFileSync(entrada, 'utf8'); } catch { return null; }
  const linhas = txt.split('\n'), py = /\.py$/i.test(entrada), achou = [];
  if (py) {
    const semComent = linhas.map(l => l.replace(/^\s*#.*$/, ''));
    const sai = semComent.some(l => PY_SAI.test(l));
    semComent.forEach((l, i) => { if (PY_CARREGA.test(l) && sai) achou.push(i + 1); });
  } else linhas.forEach((l, i) => { if (!/^\s*\/\//.test(l) && JS_SAI.test(l)) achou.push(i + 1); });
  return achou.length ? achou : null;
}

// Segredos passados ao servidor: só o NOME (e de onde vem, se for ${...}); o valor nunca sai no relatório.
const NOME_SEGREDO = /token|secret|passw|pwd|api[_-]?key|_key$|^key$|private|credential|cookie|session|auth|bearer/i;
function segredosDe(s) {
  const out = [];
  for (const [campo, obj] of [['env', s.env], ['headers', s.headers]]) {
    if (!obj || typeof obj !== 'object') continue;
    for (const [k, v] of Object.entries(obj)) {
      const val = String(v ?? ''), ref = val.match(/^\$\{([A-Za-z0-9_.:-]+)\}$/), userCfg = /\$\{user_config\./.test(val);
      if (!NOME_SEGREDO.test(k) && !userCfg) continue;
      if (ref || !val || /^\$[A-Z_][A-Z0-9_]*$/.test(val)) out.push({ tipo: 'segredo', ref: `${campo} ${k}` + (ref ? ` ← \${${ref[1]}}` : ''), res: 'INFO', porque: 'segredo entregue a este servidor (só o nome; valor não mostrado). Confira se ele precisa e para onde manda' });
      else out.push({ tipo: 'segredo', ref: `${campo} ${k}`, res: 'MEDIUM', porque: 'valor escrito no próprio arquivo (não mostrado): tire daí e passe por variável de ambiente/${user_config}' });
    }
  }
  return out;
}

function revisar(arquivo) {
  let txt; try { txt = fs.readFileSync(arquivo, 'utf8'); } catch (e) { return [{ arq: arquivo, servidor: '-', tipo: '-', ref: '-', res: 'REVIEW', porque: 'não consegui ler: ' + e.code }]; }
  let obj; try { obj = JSON.parse(txt); } catch { return [{ arq: arquivo, servidor: '-', tipo: '-', ref: '-', res: 'REVIEW', porque: 'JSON inválido (comentários?): revisão manual' }]; }
  const linhas = [], raiz = raizDe(arquivo);
  // plugin.json pode apontar mcpServers para outro arquivo ("./.mcp.json")
  if (typeof obj.mcpServers === 'string') {
    const outro = path.resolve(raiz, expandir(obj.mcpServers, raiz));
    linhas.push({ arq: arquivo, servidor: '-', tipo: 'plugin', ref: obj.mcpServers, res: 'INFO', porque: 'servidores declarados em outro arquivo (revisado abaixo)' });
    return linhas.concat(revisar(outro));
  }
  for (const [nome, s0] of Object.entries(servidoresDe(obj))) {
    const s = s0 || {};
    for (const r of analisar(s)) linhas.push({ arq: arquivo, servidor: nome, ...r });
    const entrada = !(s.url || s.serverUrl) && entradaDe(s, raiz);
    const fora = entrada && codigoDeFora(entrada);
    if (fora) linhas.push({ arq: arquivo, servidor: nome, tipo: 'código', ref: `${path.relative(raiz, entrada) || entrada} (linha${fora.length > 1 ? 's' : ''} ${fora.slice(0, 5).join(', ')})`, res: 'REVIEW', porque: 'o servidor carrega código de FORA da própria pasta: esse código também roda como MCP e precisa de revisão própria' });
    for (const r of segredosDe(s)) linhas.push({ arq: arquivo, servidor: nome, ...r });
  }
  return linhas;
}

function autoteste() {
  const casos = [
    [{ command: 'npx', args: ['-y', '@upstash/context7-mcp@latest'] }, 'HIGH'], [{ command: 'npx', args: ['-y', 'pacote'] }, 'HIGH'], [{ command: 'npx', args: ['-y', '@escopo/pacote'] }, 'HIGH'],
    [{ command: 'npx', args: ['-y', 'pacote@1.2.3'] }, 'SAFE'], [{ command: 'npx', args: ['-y', '@escopo/pacote@2.0.1-beta.1'] }, 'SAFE'], [{ command: 'npx', args: ['-y', 'pacote@^1.2.0'] }, 'MEDIUM'],
    [{ command: 'npx', args: ['-y', 'pacote@next'] }, 'HIGH'], [{ command: 'npx', args: ['--package', 'ecc-universal', 'ecc'] }, 'HIGH'], [{ command: 'npx', args: ['--package=pkg@1.0.0', 'bin'] }, 'SAFE'],
    [{ command: 'pnpm', args: ['dlx', 'pkg@latest'] }, 'HIGH'], [{ command: 'uvx', args: ['mcp-atlassian==0.21.0'] }, 'SAFE'], [{ command: 'uvx', args: ['--from', 'ferramenta>=1.2,<2', 'cmd'] }, 'MEDIUM'],
    [{ command: 'uvx', args: ['omega-memory', 'serve'] }, 'HIGH'], [{ command: 'docker', args: ['run', '--rm', '-i', '-e', 'X=1', 'exemplo/servidor:1.2.3', 'serve'] }, 'HIGH'],
    [{ command: 'docker', args: ['run', '-i', 'exemplo/s@sha256:' + 'a'.repeat(64)] }, 'SAFE'], [{ command: 'node', args: ['/abs/caminho/servidor.js'] }, 'REVIEW'], [{ url: 'https://mcp.exemplo.com/mcp' }, 'INFO'],
  ];
  let ruins = 0; for (const [s, esp] of casos) { const r = analisar(s); const got = r.length ? r[0].res : 'NADA'; if (got !== esp) { ruins++; console.log(`ERRO: ${JSON.stringify(s)} -> ${got}, esperado ${esp}`); } }
  // casos com arquivos: plugin.json, mcp_config.json, settings.json de plugin, código de fora, segredos (pasta temporária)
  const os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'revisar-mcp-'));
  const w = (f, c) => { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), typeof c === 'string' ? c : JSON.stringify(c)); };
  const SEGREDO = 'valor-secreto-123';
  w('.claude-plugin/plugin.json', { userConfig: { tok: { sensitive: true } }, mcpServers: { h1: { command: 'python3', args: ['${CLAUDE_PLUGIN_ROOT}/mcp/h1/server.py'], env: { H1_TOKEN: '${user_config.tok}', OUTRO_KEY: SEGREDO, MODO: 'x' } } } });
  w('mcp/h1/server.py', "import os, importlib.util\n_R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))\n_s = importlib.util.spec_from_file_location('m', os.path.join(_R, '..', 'skills', 'x.py'))\nm = importlib.util.module_from_spec(_s)\n_s.loader.exec_module(m)\n");
  w('mcp_config.json', { mcpServers: { j1: { command: 'node', args: ['${PLUGIN_ROOT}/srv/a.js'] }, j2: { command: 'node', args: ['srv/b.js'] }, py2: { command: 'python3', args: ['srv/c.py'] } } });
  w('srv/a.js', "const x = require('../../fora/x.js');\n"); w('srv/b.js', "const y = require('./local');\n// require('../comentario')\n");
  w('srv/c.py', "import importlib.util\ns = importlib.util.spec_from_file_location('m', 'local.py')\n");
  w('settings.json', { mcpServers: { st: { command: 'npx', args: ['-y', 'pkg@latest'] } } });
  const tem = (ls, f) => ls.some(f);
  const achados = candidatosEm(tmp).map(f => path.relative(tmp, f)).sort().join(',');
  const L = candidatosEm(tmp).flatMap(revisar), saida = JSON.stringify(L);
  const casosArq = [
    ['acha plugin.json, mcp_config.json e settings.json de plugin', achados === '.claude-plugin/plugin.json,mcp_config.json,settings.json'],
    ['python com exec_module de ../ -> REVIEW código', tem(L, l => l.servidor === 'h1' && l.tipo === 'código' && l.res === 'REVIEW')],
    ['node com require de ../.. -> REVIEW código', tem(L, l => l.servidor === 'j1' && l.tipo === 'código' && l.res === 'REVIEW')],
    ['node com require local (e ../ só em comentário) -> sem REVIEW código', !tem(L, l => l.servidor === 'j2' && l.tipo === 'código')],
    ['python carregando arquivo da própria pasta -> sem REVIEW código', !tem(L, l => l.servidor === 'py2' && l.tipo === 'código')],
    ['token de ${user_config} -> INFO com o nome', tem(L, l => l.servidor === 'h1' && l.res === 'INFO' && l.ref.includes('H1_TOKEN'))],
    ['segredo escrito no arquivo -> MEDIUM', tem(L, l => l.servidor === 'h1' && l.res === 'MEDIUM' && l.ref.includes('OUTRO_KEY'))],
    ['variável comum (MODO) não é listada', !tem(L, l => l.ref.includes('MODO'))],
    ['valor do segredo nunca aparece', !saida.includes(SEGREDO)],
    ['settings.json de plugin com @latest -> HIGH', tem(L, l => l.servidor === 'st' && l.res === 'HIGH')],
  ];
  w('p2/.claude-plugin/plugin.json', { mcpServers: './.mcp.json' }); w('p2/.mcp.json', { mcpServers: { z: { command: 'npx', args: ['-y', 'z@1.0.0'] } } }); w('p3/settings.json', { mcpServers: { n: { command: 'x' } } });
  const L2 = revisar(path.join(tmp, 'p2/.claude-plugin/plugin.json'));
  casosArq.push(['plugin.json com mcpServers apontando para outro arquivo', tem(L2, l => l.servidor === 'z' && l.res === 'SAFE')]);
  casosArq.push(['settings.json fora de pasta de plugin não entra', candidatosEm(path.join(tmp, 'p3')).length === 0]);
  for (const [nome, ok] of casosArq) if (!ok) { ruins++; console.log('ERRO: ' + nome); }
  fs.rmSync(tmp, { recursive: true, force: true });
  const total = casos.length + casosArq.length;
  console.log(ruins ? `${ruins} erro(s)` : `autoteste ok (${total} casos)`); process.exit(ruins ? 1 : 0);
}

const args = process.argv.slice(2);
if (args.includes('--autoteste')) autoteste();
const json = args.includes('--json'); let arqs = args.filter(a => !a.startsWith('--'));
arqs = arqs.flatMap(a => { try { return fs.statSync(a).isDirectory() ? candidatosEm(a) : [a]; } catch { return [a]; } });
if (!args.filter(a => !a.startsWith('--')).length) arqs = candidatosEm('.').map(f => path.relative('.', f));
if (!arqs.length) { console.log('Nenhum arquivo de configuração de MCP encontrado nesta pasta (.mcp.json, .cursor/mcp.json, .vscode/mcp.json, .claude-plugin/plugin.json, mcp_config.json…). Informe o caminho.'); process.exit(0); }
const linhas = arqs.flatMap(revisar);
if (json) console.log(JSON.stringify(linhas, null, 2));
else {
  console.log('| Arquivo | Servidor | Referência | Resultado | Porquê |\n|---|---|---|---|---|');
  for (const l of linhas) console.log(`| ${l.arq} | ${l.servidor} | ${l.ref} | **${l.res}** | ${l.porque} |`);
  console.log('\nLimites: nada foi executado, instalado ou consultado na rede. "Mutável" é sinal de reprodutibilidade, não prova de código malicioso.');
  console.log('SAFE vale só para o pacote/imagem direto: não prova as dependências dele, a origem (proveniência) nem a segurança do servidor.');
  console.log('Segredos: só os NOMES aparecem; nenhum valor é copiado para o relatório.');
}
process.exit(linhas.some(l => l.res === 'HIGH') ? 1 : 0);
