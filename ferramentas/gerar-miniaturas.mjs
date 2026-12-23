// Gera app/animacoes/mini/<id>.webp (160x160, um quadro parado) a partir de cada animação. Usado nas listas: leve e sem movimento.
// Uso: node ferramentas/gerar-miniaturas.mjs   (precisa de Edge ou Chrome; não baixa nada). Rode depois de criar ou trocar uma animação.
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { iniciarServidor } from '../testes/servidor-estatico.mjs';
const exe = [process.env.NAVEGADOR, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].filter(Boolean).find((c) => fs.existsSync(c));
if (!exe) { console.error('Nenhum Edge/Chrome encontrado (defina NAVEGADOR=caminho).'); process.exit(1); }
const pasta = 'app/animacoes', lista = [...fs.readdirSync(pasta), ...fs.readdirSync(pasta + '/masc').map((f) => 'masc/' + f)].filter((f) => f.endsWith('.webp')).map((f) => f.replace(/\.webp$/, ''));
const { srv, porta } = await iniciarServidor(0), perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'meutreino-mini-'));
const nav = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = await new Promise((ok) => { let b = ''; nav.stderr.on('data', (d) => { b += d; const m = b.match(/ws:\/\/[^\s]+/); if (m) ok(m[0]); }); });
const s = new WebSocket(ws); await new Promise((ok) => s.addEventListener('open', ok));
let n = 0; const pend = new Map(); s.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d.result || d); pend.delete(d.id); } });
const cmd = (method, params = {}, sessionId) => new Promise((ok) => { const id = ++n; pend.set(id, ok); s.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetId } = await cmd('Target.createTarget', { url: `http://127.0.0.1:${porta}/icones/icone-192.png` }), { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true });
await new Promise((ok) => setTimeout(ok, 800));
let total = 0; const feitas = [];
for (const id of lista) {
  const r = await cmd('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => { const i = new Image(); i.src = '/animacoes/${id}.webp'; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 160, 160); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 160, 160); return c.toDataURL('image/webp', 0.82).split(',')[1]; })()` }, sessionId);
  if (!r.result?.value) { console.error('falhou', id, JSON.stringify(r).slice(0, 200)); process.exitCode = 1; continue; }
  const arq = `${pasta}/mini/${id}.webp`; fs.mkdirSync(path.dirname(arq), { recursive: true }); const b = Buffer.from(r.result.value, 'base64'); fs.writeFileSync(arq, b); total += b.length; feitas.push(id);
}
// Cardio: dados/cardio.json diz ao app e ao service worker quais animações de cardio existem (só as que ganharam miniatura).
fs.writeFileSync('app/dados/cardio.json', JSON.stringify({ animacoes: feitas.filter((id) => /^(masc\/)?cardio-/.test(id)).sort() }) + '\n');
console.log(`${lista.length} miniaturas, ${Math.round(total / 1024)} KB no total`);
nav.kill(); srv.close(); setTimeout(() => { try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {} process.exit(process.exitCode || 0); }, 400);
