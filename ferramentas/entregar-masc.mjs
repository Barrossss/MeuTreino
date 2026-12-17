// Gera o WebP masculino em app/animacoes/masc/<id>.webp e as imagens de conferência em ferramentas/saida/masc-<id>-{inicio,meio,fim}.png
// node ferramentas/entregar-masc.mjs <id> "<px,py,pz,ax,ay,az,fov>" [u_inicio,u_meio,u_fim]
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [id, cam, us = '0,0.25,0.5'] = process.argv.slice(2);
const c = cam.split(',').map(Number), U = us.split(',').map(Number);
const lista = ['inicio', 'meio', 'fim'].map((n, i) => ({ u: U[i], pos: c.slice(0, 3), alvo: c.slice(3, 6), fov: c[6] || 30, tam: 800, arquivo: `ferramentas/saida/masc-${id}-${n}.png` }));
fs.mkdirSync('ferramentas/.conf', { recursive: true });
fs.writeFileSync('ferramentas/.conf/entrega.json', JSON.stringify(lista));
execFileSync('node', ['ferramentas/gerar.mjs', id, '--fotos=ferramentas/.conf/entrega.json'], { stdio: 'inherit' });
execFileSync('node', ['ferramentas/gerar.mjs', id, '--saida=app/animacoes/masc'], { stdio: 'inherit' });
