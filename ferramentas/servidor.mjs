// Servidor local de desenvolvimento: serve a pasta do projeto e recebe os quadros PNG
// enviados pela página de geração. Uso: node ferramentas/servidor.mjs [porta]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const porta = Number(process.argv[2] || 8123);
const saida = path.join(raiz, 'amostras', 'extensor-quadros');
const LADO = 640; // tamanho final do quadro
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.css': 'text/css', '.svg': 'image/svg+xml' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'POST' && url.pathname === '/salvar') {
      const nome = (url.searchParams.get('nome') || '').replace(/[^0-9a-z_-]/gi, '');
      const chunks = [];
      for await (const c of req) chunks.push(c);
      fs.mkdirSync(saida, { recursive: true });
      await sharp(Buffer.concat(chunks)).resize(LADO, LADO, { kernel: 'lanczos3' })
        .png({ compressionLevel: 9, palette: false }).toFile(path.join(saida, `quadro-${nome}.png`));
      res.writeHead(200).end('ok');
      return;
    }
    let p = path.normalize(path.join(raiz, decodeURIComponent(url.pathname)));
    if (!p.startsWith(raiz) || p.includes('node_modules')) { res.writeHead(403).end(); return; }
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
    if (!fs.existsSync(p)) { res.writeHead(404).end('nao encontrado'); return; }
    res.writeHead(200, { 'Content-Type': tipos[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(p).pipe(res);
  } catch (e) { res.writeHead(500).end(String(e)); }
}).listen(porta, '127.0.0.1', () => console.log('http://127.0.0.1:' + porta));
