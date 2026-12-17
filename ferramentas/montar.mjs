// Junta imagens lado a lado (conferência): node ferramentas/montar.mjs saida.png tam a.png b.png ...
import sharp from 'sharp';
const [saida, tam, ...arqs] = process.argv.slice(2); const T = +tam;
const cols = Math.min(arqs.length, 3), lin = Math.ceil(arqs.length / cols);
const comp = await Promise.all(arqs.map(async (f, i) => ({ input: await sharp(f).resize(T, T).toBuffer(), left: (i % cols) * T, top: Math.floor(i / cols) * T })));
await sharp({ create: { width: cols * T, height: lin * T, channels: 3, background: '#fff' } }).composite(comp).png().toFile(saida);
