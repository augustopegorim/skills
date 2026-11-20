#!/usr/bin/env node
'use strict';
// Revisão ESTÁTICA da configuração de MCP: acha referências que podem apontar para outro código depois que alguém aprovou a configuração
// (npx pacote@latest, pacote sem versão, imagem Docker sem digest…). Só LÊ arquivos de texto: não executa nada, não instala, não acessa rede.
//   node revisar-mcp.js                    procura .mcp.json e equivalentes DENTRO da pasta atual
//   node revisar-mcp.js caminho/.mcp.json  revisa o(s) arquivo(s) informado(s)
//   node revisar-mcp.js --json ...         saída em JSON      |   node revisar-mcp.js --autoteste   confere as regras
// Código de saída: 1 se houver HIGH; 0 caso contrário. Ideia da skill mcp-dependency-review do ECC (MIT); reescrita (ver ORIGEM.md).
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

const CANDIDATOS = ['.mcp.json', '.github/mcp.json', '.cursor/mcp.json', '.vscode/mcp.json', '.windsurf/mcp.json', '.kiro/settings/mcp.json', '.kiro/settings/mcp.json.example', 'mcp.json'];
function servidoresDe(obj) { return obj.mcpServers || obj.servers || obj.mcp?.servers || {}; }
function revisar(arquivo) {
  let txt; try { txt = fs.readFileSync(arquivo, 'utf8'); } catch (e) { return [{ arq: arquivo, servidor: '-', tipo: '-', ref: '-', res: 'REVIEW', porque: 'não consegui ler: ' + e.code }]; }
  let obj; try { obj = JSON.parse(txt); } catch { return [{ arq: arquivo, servidor: '-', tipo: '-', ref: '-', res: 'REVIEW', porque: 'JSON inválido (comentários?): revisão manual' }]; }
  const linhas = [];
  for (const [nome, s] of Object.entries(servidoresDe(obj))) for (const r of analisar(s || {})) linhas.push({ arq: arquivo, servidor: nome, ...r });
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
  console.log(ruins ? `${ruins} erro(s)` : `autoteste ok (${casos.length} casos)`); process.exit(ruins ? 1 : 0);
}

const args = process.argv.slice(2);
if (args.includes('--autoteste')) autoteste();
const json = args.includes('--json'); let arqs = args.filter(a => !a.startsWith('--'));
if (!arqs.length) arqs = CANDIDATOS.filter(f => fs.existsSync(f));
if (!arqs.length) { console.log('Nenhum arquivo de configuração de MCP encontrado nesta pasta (.mcp.json, .cursor/mcp.json, .vscode/mcp.json…). Informe o caminho.'); process.exit(0); }
const linhas = arqs.flatMap(revisar);
if (json) console.log(JSON.stringify(linhas, null, 2));
else {
  console.log('| Arquivo | Servidor | Referência | Resultado | Porquê |\n|---|---|---|---|---|');
  for (const l of linhas) console.log(`| ${l.arq} | ${l.servidor} | ${l.ref} | **${l.res}** | ${l.porque} |`);
  console.log('\nLimites: nada foi executado, instalado ou consultado na rede. "Mutável" é sinal de reprodutibilidade, não prova de código malicioso.');
  console.log('SAFE vale só para o pacote/imagem direto: não prova as dependências dele, a origem (proveniência) nem a segurança do servidor.');
}
process.exit(linhas.some(l => l.res === 'HIGH') ? 1 : 0);
