// Fotos de conferência em várias câmeras e quadros, montadas em uma folha.
// node ferramentas/conferir.mjs <id> "<u1,u2,..>" "<cam1;cam2;...>" <saida.png> [tam]
//   cam = px,py,pz,ax,ay,az,fov  (alvo em metros)   ou   dx,dy,dz,osso,fov  (câmera a dx,dy,dz do osso, olhando para ele)
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [id, us, cams, saida, tam = '420'] = process.argv.slice(2);
const U = us.split(',').map(Number), C = cams.split(';').map((c) => c.split(',').map((x) => (isNaN(+x) ? x : +x)));
const lista = [], arqs = [];
for (const c of C) for (const u of U) {
  const a = `ferramentas/.conf/${arqs.length}.png`;
  arqs.push(a); lista.push({ u, ...(typeof c[3] === "string" ? { pos: c.slice(0, 3), alvo: c[3], fov: c[4] || 30 } : { pos: c.slice(0, 3), alvo: c.slice(3, 6), fov: c[6] || 30 }), tam: 700, arquivo: a });
}
fs.mkdirSync('ferramentas/.conf', { recursive: true });
fs.writeFileSync('ferramentas/.conf/lista.json', JSON.stringify(lista));
execFileSync('node', ['ferramentas/gerar.mjs', id, '--fotos=ferramentas/.conf/lista.json'], { stdio: 'inherit' });
// colunas = quadros, linhas = câmeras
const sharp = (await import('sharp')).default; const T = +tam;
const comp = await Promise.all(arqs.map(async (f, i) => ({ input: await sharp(f).resize(T, T).toBuffer(), left: (i % U.length) * T, top: Math.floor(i / U.length) * T })));
await sharp({ create: { width: U.length * T, height: C.length * T, channels: 3, background: '#fff' } }).composite(comp).png().toFile(saida);
console.log('folha:', saida);
