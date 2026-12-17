// Entrega das elevações masculinas: node ferramentas/entregar-masc-elevacoes.mjs lateral|frontal
// Gera fotos de conferência (saida/masc-elevacao-<x>-{inicio,meio,fim}.png) e o WebP em app/animacoes/masc/elevacao-<x>.webp
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const CFG = { lateral: { cam: '1.7,1.55,3.1,0,1.0,0.1,30', us: '0,0.25,0.5' }, frontal: { cam: '2.7,1.5,2.0,0,1.0,0.3,30', us: '0.0,0.2,0.7' } };
const x = process.argv[2], c = CFG[x].cam.split(',').map(Number), U = CFG[x].us.split(',').map(Number);
const id = 'masc-elevacao-' + x, final = 'elevacao-' + x;
const lista = ['inicio', 'meio', 'fim'].map((n, i) => ({ u: U[i], pos: c.slice(0, 3), alvo: c.slice(3, 6), fov: c[6], tam: 800, arquivo: `ferramentas/saida/masc-${final}-${n}.png` }));
fs.mkdirSync('ferramentas/.conf', { recursive: true });
fs.writeFileSync('ferramentas/.conf/entrega.json', JSON.stringify(lista));
execFileSync('node', ['ferramentas/gerar.mjs', id, '--fotos=ferramentas/.conf/entrega.json'], { stdio: 'inherit' });
fs.mkdirSync('ferramentas/.conf/out', { recursive: true });
execFileSync('node', ['ferramentas/gerar.mjs', id, '--saida=ferramentas/.conf/out'], { stdio: 'inherit' });
fs.mkdirSync('app/animacoes/masc', { recursive: true });
fs.copyFileSync(`ferramentas/.conf/out/${id}.webp`, `app/animacoes/masc/${final}.webp`);
console.log('ok', final);
