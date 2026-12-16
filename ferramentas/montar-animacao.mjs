// Junta os quadros PNG em um WebP animado. Uso: node ferramentas/montar-animacao.mjs [qualidade]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = path.join(raiz, 'amostras', 'extensor-quadros');
const qualidade = Number(process.argv[2] || 92);
const arqs = fs.readdirSync(pasta).filter((f) => /^quadro-\d+\.png$/.test(f)).sort();
const saida = path.join(raiz, 'amostras', 'extensor.webp');
await sharp(arqs.map((f) => path.join(pasta, f)), { join: { animated: true } })
  .webp({ quality: qualidade, effort: 6, loop: 0, delay: arqs.map(() => 100) })
  .toFile(saida);
const m = await sharp(saida, { pages: -1 }).metadata();
console.log(arqs.length, 'quadros ->', saida, (fs.statSync(saida).size / 1024).toFixed(0) + ' KB', '| paginas:', m.pages, 'altura quadro:', m.pageHeight, 'loop:', m.loop);
