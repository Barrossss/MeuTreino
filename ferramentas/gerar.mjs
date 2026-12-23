// Gera as animações dos exercícios. Uso (na raiz do projeto):
//   node ferramentas/gerar.mjs <id>            um exercício  (id = arquivo em ferramentas/exercicios/)
//   node ferramentas/gerar.mjs todos           todos os exercícios da pasta
//   node ferramentas/gerar.mjs id1 id2 ...     vários
// Opções:
//   --previa              só 4 quadros (0%, 25%, 50%, 75% do ciclo) em ferramentas/.previa/<id>.png (rápido, para ajustar)
//   --folha=<arquivo>     monta uma folha de conferência (4 quadros de cada exercício) no arquivo dado
//   --saida=<pasta>       pasta dos WebP (padrão: app/animacoes)
// Precisa do Microsoft Edge ou Chrome instalado (usado sem janela para desenhar o 3D). Nada é baixado.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { iniciarServidor, RAIZ, PASTA_QUADROS } from './servidor.mjs';

const args = process.argv.slice(2);
const opc = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const pedidos = args.filter((a) => !a.startsWith('--'));
const pastaEx = path.join(RAIZ, 'ferramentas', 'exercicios');
const todos = fs.readdirSync(pastaEx).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();
// Exercícios da ficha masculina (personagem masculino) e testes: só rodam se pedidos pelo nome, nunca em `todos`.
const SO_TESTE = new Set(["cadeira-flexora-masc", "rosca-direta-halteres-masc", "triceps-testa-masc", "panturrilha-leg-press-masc", "elevacao-pernas-masc", "puxada-triangulo-masc", "cardio-esteira-masc", "cardio-bicicleta-masc", "cardio-eliptico-masc", "cardio-escada-masc", "cardio-caminhada-masc", "puxada-frontal-aberta", "remada-baixa-triangulo", "remada-serrote", "remada-articulada", "crucifixo-invertido", "rosca-polia-barra-w", "rosca-martelo", "agachamento-hack", "leg-press-45-masc", "mesa-flexora-masc", "panturrilha-em-pe-masc", "masc-elevacao-lateral", "masc-elevacao-frontal", "desenvolvimento-halteres", "encolhimento-halteres", "supino-inclinado-halteres", "voador", "crossover-polia-alta", "crossover-polia-baixa", "triceps-polia-barra-w", "triceps-frances-polia"]);
const ids = pedidos.includes('todos') ? todos.filter((x) => !SO_TESTE.has(x)) : pedidos;
if (!ids.length) { console.log('Uso: node ferramentas/gerar.mjs <id>|todos [--previa] [--folha=arquivo]\nExercícios:', todos.join(', ')); process.exit(1); }
for (const id of ids) if (!todos.includes(id)) { console.error('Exercício não encontrado:', id); process.exit(1); }

const saidaWebp = path.resolve(RAIZ, opc.saida || path.join('app', 'animacoes'));
const previaDir = path.join(RAIZ, 'ferramentas', '.previa');
const INDICES_FOLHA = [0, 6, 12, 18];
const ALVO_KB = 400;

function achaNavegador() {
  const cand = [process.env.NAVEGADOR,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const ok = cand.find((c) => c && fs.existsSync(c));
  if (!ok) throw new Error('Edge/Chrome não encontrado. Defina a variável NAVEGADOR com o caminho do executável.');
  return ok;
}

// cliente mínimo do protocolo de depuração do Chrome (sem dependências)
async function abrirNavegador(portaDbg) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'meutreino-nav-'));
  const proc = spawn(achaNavegador(), ['--headless=new', `--remote-debugging-port=${portaDbg}`, `--user-data-dir=${tmp}`, '--no-first-run',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1300,1300', 'about:blank'], { stdio: 'ignore' });
  let alvo;
  for (let i = 0; i < 100 && !alvo; i++) {
    try {
      const lista = await (await fetch(`http://127.0.0.1:${portaDbg}/json/list`)).json();
      alvo = lista.find((t) => t.type === 'page');
    } catch { /* ainda subindo */ }
    if (!alvo) await new Promise((r) => setTimeout(r, 200));
  }
  if (!alvo) { proc.kill(); throw new Error('navegador não respondeu'); }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((ok, err) => { ws.onopen = ok; ws.onerror = err; });
  let n = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
  const cmd = (method, params = {}) => new Promise((ok) => { const id = ++n; pend.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const avaliar = async (expr) => {
    const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails));
    return r.result?.result?.value;
  };
  const fechar = () => {
    try { ws.close(); } catch { /* */ }
    try {
      if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      else proc.kill();
    } catch { /* já encerrado */ }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* */ }
  };
  return { cmd, avaliar, fechar };
}

async function montarWebp(id) {
  const pasta = path.join(PASTA_QUADROS, id);
  const arqs = fs.readdirSync(pasta).filter((f) => /^quadro-\d+\.png$/.test(f)).sort();
  if (arqs.length !== 24) throw new Error(`${id}: esperava 24 quadros, achei ${arqs.length}`);
  fs.mkdirSync(saidaWebp, { recursive: true });
  const saida = path.join(saidaWebp, id + '.webp');
  let q = 92;
  for (;;) {
    await sharp(arqs.map((f) => path.join(pasta, f)), { join: { animated: true } })
      .webp({ quality: q, effort: 6, loop: 0, delay: arqs.map(() => 100) }).toFile(saida);
    const kb = fs.statSync(saida).size / 1024;
    if (kb <= ALVO_KB || q <= 70) { console.log(`  ${id}.webp: ${kb.toFixed(0)} KB (qualidade ${q})`); break; }
    q -= 6;
  }
  const m = await sharp(saida, { pages: -1 }).metadata();
  console.log(`  quadros: ${m.pages}, ${m.width}x${m.pageHeight}, loop: ${m.loop}`);
  return m;
}

async function folha(lista, arquivo) {
  const T = 400, M = 6, ROT = 34;
  const colunas = INDICES_FOLHA.length;
  const W = colunas * (T + M) + M, H = lista.length * (T + ROT + M) + M;
  const comp = [];
  const svg = (txt, w, h, x) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="${x}" y="${h - 10}" font-family="sans-serif" font-size="22" fill="#222">${txt}</text></svg>`);
  for (let r = 0; r < lista.length; r++) {
    const y0 = M + r * (T + ROT + M);
    comp.push({ input: svg(`${lista[r]}  -  ciclo 0%, 25%, 50%, 75%`, W, ROT, 8), left: 0, top: y0 });
    for (let c = 0; c < colunas; c++) {
      const f = path.join(PASTA_QUADROS, lista[r], `quadro-${String(INDICES_FOLHA[c]).padStart(2, '0')}.png`);
      comp.push({ input: await sharp(f).resize(T, T).png().toBuffer(), left: M + c * (T + M), top: y0 + ROT });
    }
  }
  await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } }).composite(comp).png().toFile(arquivo);
  console.log('folha de conferência:', arquivo);
}

const srv = await iniciarServidor(0);
const porta = srv.address().port;
const nav = await abrirNavegador(9333 + Math.floor(Math.random() * 500));
let falhou = false;
try {
  for (const id of ids) {
    console.log('>', id);
    fs.rmSync(path.join(PASTA_QUADROS, id), { recursive: true, force: true });
    await nav.cmd('Page.navigate', { url: `http://127.0.0.1:${porta}/ferramentas/gerar-quadros.html?ex=${id}` });
    for (let i = 0; i < 300; i++) {
      if (await nav.avaliar('window.PRONTO || window.ERRO || false')) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const erro = await nav.avaliar('window.ERRO || null');
    if (erro) throw new Error(`${id}: ${erro}`);
    if (!(await nav.avaliar('!!window.PRONTO'))) throw new Error(id + ': a página não ficou pronta');
    if (opc.fotos && opc.fotos !== true) {
      // fotos de conferência: arquivo JSON com [{u, pos, alvo, fov, tam, arquivo}]
      const lista = JSON.parse(fs.readFileSync(path.resolve(RAIZ, opc.fotos), 'utf8'));
      for (const f of lista) {
        const b64 = await nav.avaliar(`window.foto(${f.u}, ${JSON.stringify(f.pos)}, ${JSON.stringify(f.alvo)}, ${f.fov || 30}, ${f.tam || 900})`);
        const dest = path.resolve(RAIZ, f.arquivo);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, Buffer.from(b64, 'base64'));
        console.log('  foto:', dest);
      }
    } else if (opc.previa) {
      await nav.avaliar(`window.gerar(${JSON.stringify(INDICES_FOLHA)})`);
      fs.mkdirSync(previaDir, { recursive: true });
      await folha([id], path.join(previaDir, id + '.png'));
    } else {
      await nav.avaliar('window.gerar()');
      await montarWebp(id);
    }
  }
  if (opc.folha && opc.folha !== true) await folha(ids, path.resolve(RAIZ, opc.folha));
} catch (e) {
  falhou = true;
  console.error('ERRO:', e.message);
} finally {
  nav.fechar();
  srv.close();
}
process.exit(falhou ? 1 : 0);
