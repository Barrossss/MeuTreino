// Junta os quadros PNG em um WebP animado. Uso: node ferramentas/montar-animacao.mjs [qualidade]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = path.join(raiz, 'amostras', 'extensor-quadros');
const qualidade = Number(process.argv[2] || 92);
const arqs = fs.readdirSync(pasta).filter((f) => /^quadro-\d+\.png$/.test(f)).sort();
const bufs = [];
let w = 0, h = 0;
for (const f of arqs) {
  const { data, info } = await sharp(path.join(pasta, f)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  w = info.width; h = info.height; bufs.push(data);
}
const empilhado = Buffer.concat(bufs);
const saida = path.join(raiz, 'amostras', 'extensor.webp');
await sharp(empilhado, { raw: { width: w, height: h * arqs.length, channels: 3 } })
  .webp({ quality: qualidade, effort: 6, loop: 0, delay: arqs.map(() => 100), pageHeight: h })
  .toFile(saida);
console.log(arqs.length, 'quadros', w + 'x' + h, '->', saida, (fs.statSync(saida).size / 1024).toFixed(0) + ' KB');
