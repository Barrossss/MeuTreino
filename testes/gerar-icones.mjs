// Gera os ícones PNG do app (halter desenhado por código). Uso: node testes/gerar-icones.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const rr = (x, y, x0, y0, x1, y1, r) => {
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};
function png(n) {
  const raw = Buffer.alloc((n * 4 + 1) * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n, y = (j + 0.5) / n;
      const branco = rr(x, y, 0.30, 0.46, 0.70, 0.54, 0.04) || rr(x, y, 0.20, 0.34, 0.30, 0.66, 0.04) || rr(x, y, 0.70, 0.34, 0.80, 0.66, 0.04)
        || rr(x, y, 0.12, 0.41, 0.20, 0.59, 0.03) || rr(x, y, 0.80, 0.41, 0.88, 0.59, 0.03);
      const c = branco ? [255, 255, 255] : [15, 118, 110];
      const o = j * (n * 4 + 1) + 1 + i * 4; raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
mkdirSync(new URL('../app/icones/', import.meta.url), { recursive: true });
for (const [nome, n] of [['icone-192', 192], ['icone-512', 512], ['apple-touch-icon', 180]]) writeFileSync(new URL(`../app/icones/${nome}.png`, import.meta.url), png(n));
