// Gera as fotos do personagem (frente, costas, lado) em ferramentas/saida/ (fora do Git).
//   node ferramentas/gerar-personagem.mjs masc|fem [vista ...]     (padrão: masc, as 3 vistas)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { iniciarServidor, RAIZ } from './servidor.mjs';

const [quem = 'masc', ...resto] = process.argv.slice(2);
const vistas = resto.length ? resto : (quem === 'fem' ? ['frente'] : ['frente', 'costas', 'lado']);
const saida = path.join(RAIZ, 'ferramentas', 'saida');
fs.mkdirSync(saida, { recursive: true });

const nav = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((c) => process.env.NAVEGADOR ? c === process.env.NAVEGADOR : fs.existsSync(c)) || process.env.NAVEGADOR;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'meutreino-nav-'));
const porta = 9333 + Math.floor(Math.random() * 500);
const proc = spawn(nav, ['--headless=new', `--remote-debugging-port=${porta}`, `--user-data-dir=${tmp}`, '--no-first-run',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1300,1300', 'about:blank'], { stdio: 'ignore' });
const srv = await iniciarServidor(0);
let ws, falhou = false;
try {
  let alvo;
  for (let i = 0; i < 100 && !alvo; i++) {
    try { alvo = (await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* subindo */ }
    if (!alvo) await new Promise((r) => setTimeout(r, 200));
  }
  ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((ok, err) => { ws.onopen = ok; ws.onerror = err; });
  let n = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
  const cmd = (method, params = {}) => new Promise((ok) => { const id = ++n; pend.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const aval = async (expr) => {
    const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails));
    return r.result?.result?.value;
  };
  await cmd('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/ferramentas/gerar-personagem.html?quem=${quem}` });
  for (let i = 0; i < 300; i++) { if (await aval('window.PRONTO || window.ERRO || false')) break; await new Promise((r) => setTimeout(r, 200)); }
  const erro = await aval('window.ERRO || null');
  if (erro) throw new Error(erro);
  if (process.env.INFO) console.log(JSON.stringify(await aval('window.INFO')));
  if (process.env.COR) await aval(`window.DBG(${process.env.COR})`);
  for (const vista of vistas) {
    const url = await aval(`window.foto(${JSON.stringify(vista)})`);
    const arq = path.join(saida, `personagem-${quem}-${vista}.png`);
    await sharp(Buffer.from(url.split(',')[1], 'base64')).resize(640, 640, { kernel: 'lanczos3' }).png().toFile(arq);
    console.log(arq);
  }
} catch (e) { falhou = true; console.error('ERRO:', e.message); }
finally {
  try { ws?.close(); } catch { /* */ }
  try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* */ }
  srv.close();
}
process.exit(falhou ? 1 : 0);
