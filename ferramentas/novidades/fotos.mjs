// Fotografa duas versões do app com os mesmos dados fictícios, para a página de novidades (antes e depois).
// Uso: node ferramentas/novidades/fotos.mjs <pasta app da versão> <pasta de saída> [só estes nomes...]
import { spawn } from 'node:child_process';
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { FOTOS } from './roteiro.mjs';

const [raiz, saida, ...so] = process.argv.slice(2);
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
let quebrar = null;
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const a = path.join(raiz, p); if (p === '/sw.js' || (quebrar && p.endsWith(quebrar)) || !fs.existsSync(a)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': tipos[path.extname(a)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(a).pipe(r); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${srv.address().port}/`;
export const navegador = () => [process.env.NAVEGADOR, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].filter(Boolean).find((c) => fs.existsSync(c));

// ---- dados fictícios: a "Ana" treina há 10 semanas; tudo criado pelas funções da própria versão ----
const L = await import(pathToFileURL(path.resolve(raiz, 'js/logica.js')).href), ficha = JSON.parse(fs.readFileSync(path.join(raiz, 'dados/ficha-inicial.json')));
function dados() {
  let e = L.estadoDaFichaInicial(ficha); e.nome = 'Ana'; e.config.ficha = 'feminina'; e.peso = []; const hoje = new Date(); hoje.setHours(18, 0, 0, 0);
  const x = e.treinos[0].exercicios; x[1].aquecimento = 2; x[1].carga = 60;
  for (let i = 27; i >= 0; i--) {
    const t = e.treinos[(27 - i) % 3], d = new Date(+hoje - (i * 2.5 + 1) * 86400000), passo = Math.floor((27 - i) / 3); let s = L.iniciarSessao(t, d);
    t.exercicios.forEach((q, k) => { const tempo = q.tipo === 'tempo', carga = q.nome.includes('Abdominal') || tempo ? null : 20 + ((k * 7) % 25) + passo * 2; if (!tempo) s = L.definirCarga(s, q.id, carga); for (let n = 0; n < s.feitas[q.id].length; n++) s = L.alternarSerie(s, q.id, n, tempo ? 30 : null, tempo ? null : Math.max(8, L.repsDeCima(q.reps) - (n > 1 ? n - 1 : 0))).sessao; });
    e = L.concluirSessao({ ...e, sessao: s }, new Date(+d + (46 + (i % 4) * 4) * 60000));
  }
  e.treinos[0].exercicios[1].carga = 60; e.historico[0].nota = 'Treino bom. Dormi bem e rendeu.'; return e;
}
const estado = JSON.stringify({ app: 'MeuTreino', ...dados() }), ids = JSON.parse(estado);

const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'meutreino-fotos-')), nav = spawn(navegador(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = await new Promise((ok) => { let b = ''; nav.stderr.on('data', (d) => { b += d; const m = b.match(/ws:\/\/[^\s]+/); if (m) ok(m[0]); }); });
const s = new WebSocket(ws); await new Promise((ok) => s.addEventListener('open', ok)); let n = 0; const pend = new Map();
s.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d.result || d); pend.delete(d.id); } });
const cmd = (method, params = {}, sessionId) => new Promise((ok) => { const id = ++n; pend.set(id, ok); s.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' }), { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true }), P = (m, p) => cmd(m, p, sessionId); await P('Page.enable');
await P('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: true });
const js = async (e) => (await P('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.value, dorme = (ms) => new Promise((ok) => setTimeout(ok, ms));
fs.mkdirSync(saida, { recursive: true }); await P('Page.navigate', { url: base + 'manifest.webmanifest' }); await dorme(300);
for (const f of FOTOS.filter((x) => !so.length || so.includes(x.nome))) {
  await P('Page.navigate', { url: base + 'manifest.webmanifest' }); await dorme(120);
  await js(`localStorage.clear(); localStorage.setItem('meutreino:v1', ${JSON.stringify(f.mexe ? JSON.stringify(f.mexe(JSON.parse(estado))) : estado)}); localStorage.setItem('meutreino:ultimo-backup', new Date().toISOString().slice(0, 10)); localStorage.setItem('meutreino:ultimo-backup-em', new Date().toISOString()); ${Object.entries(f.guardar || {}).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('')} 0`);
  quebrar = f.quebrar || null; const rota = typeof f.rota === 'function' ? f.rota(ids) : f.rota;
  if (f.passaPelo) { await P('Page.navigate', { url: base + '#/dia/' + f.passaPelo }); await dorme(900); await js(`location.hash = ${JSON.stringify(rota)}; 0`); await dorme(1200); } else { await P('Page.navigate', { url: base + rota }); await dorme(f.espera || 1700); }
  if (f.faz) { await js(`(async () => { const dorme = (ms) => new Promise((ok) => setTimeout(ok, ms)); const q = (s, t) => [...document.querySelectorAll(s)].find((e) => !t || e.textContent.includes(t)); ${f.faz} })()`); await dorme(f.depois || 700); }
  if (f.ver) await js(`(() => { const e = document.querySelector(${JSON.stringify(f.ver)}); e?.scrollIntoView({ block: ${JSON.stringify(f.bloco || 'center')} }); const a = document.querySelector('#aviso'); if (a && ${!f.comAviso}) a.hidden = true; return 0; })()`);
  if (!f.comAviso) await js(`(() => { const a = document.querySelector('#aviso'); if (a) a.hidden = true; return 0; })()`); // o aviso de atualização taparia o título
  await dorme(250); const { data } = await P('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(saida, f.nome + '.png'), Buffer.from(data, 'base64'));
}
console.log('fotos em', saida, fs.readdirSync(saida).length);
nav.kill(); srv.close(); setTimeout(() => { try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {} process.exit(0); }, 400);
