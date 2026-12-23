// Servidor estático mínimo para servir app/ nos testes e na conferência manual. Uso avulso: node testes/servidor-estatico.mjs [porta]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

// os testes mudam isto: sufixoSw simula uma versão nova do service worker; fora = sem internet; trocar = { '/js/x.js': 'conteúdo' ou null (404) }
export const opcoes = { sufixoSw: '', fora: false, trocar: {} };

export function iniciarServidor(porta = 0) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    if (opcoes.fora) { req.socket.destroy(); return; }
    if (p in opcoes.trocar) { const t = opcoes.trocar[p]; res.writeHead(t === null ? 404 : 200, { 'content-type': tipos[path.extname(p)], 'cache-control': 'no-store' }).end(t ?? 'nao achei'); return; }
    const arq = path.join(RAIZ, p);
    if (!arq.startsWith(RAIZ) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404).end('nao achei'); return; }
    res.writeHead(200, { 'content-type': tipos[path.extname(arq)] || 'application/octet-stream', 'cache-control': 'no-store' });
    if (p === '/sw.js' && opcoes.sufixoSw) { res.end(fs.readFileSync(arq, 'utf8') + opcoes.sufixoSw); return; }
    fs.createReadStream(arq).pipe(res);
  });
  return new Promise((ok) => srv.listen(porta, '127.0.0.1', () => ok({ srv, porta: srv.address().port })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { porta } = await iniciarServidor(Number(process.argv[2]) || 8124);
  console.log(`Servindo app/ em http://127.0.0.1:${porta}/`);
}
