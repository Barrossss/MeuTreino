// Sprint 19 (0.18.0): leve, rápido e confiável sem internet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import * as L from '../app/js/logica.js';

const app = new URL('../app/', import.meta.url), ler = (c) => readFileSync(new URL(c, app), 'utf8');
const sorteio = (semente) => () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };

test('recordesPorTreino dá exatamente o mesmo que recordesDoDia, treino a treino (sorteio com empates de horário, tempo e cargas vazias)', () => {
  for (let s = 1; s <= 25; s++) {
    const r = sorteio(s), h = Array.from({ length: 30 }, (_, i) => { const dia = String(1 + Math.floor(r() * 12)).padStart(2, '0'); return { id: 'h' + i, data: '2026-12-' + dia, ...(r() < 0.6 ? { concluidoEm: `2026-12-${dia}T10:00:00.000Z` } : {}),
      exercicios: Array.from({ length: 1 + Math.floor(r() * 4) }, () => { const nome = 'E' + Math.floor(r() * 4); return r() < 0.2 ? { nome, tipo: 'tempo', tempo: Math.floor(r() * 60) } : { nome, carga: r() < 0.15 ? null : Math.floor(r() * 50) }; }) }; });
    const m = L.recordesPorTreino(h); for (const x of h) assert.deepEqual(m.get(x), L.recordesDoDia(h, x), `semente ${s}, ${x.id}`);
  }
});
test('recordesPorTreino acompanha a troca da lista (apagar, editar, adicionar)', () => {
  const ex = (carga) => [{ nome: 'A', carga }], a = { id: 'a', data: '2026-12-01', exercicios: ex(40) }, b = { id: 'b', data: '2026-12-02', exercicios: ex(50) };
  assert.equal(L.recordesPorTreino([b, a]).get(b).length, 1); assert.equal(L.recordesPorTreino(L.removerRegistro([b, a], 'a')).get(b).length, 0);
  const l = [a]; L.recordesPorTreino(l); l.push(b); assert.equal(L.recordesPorTreino(l).get(b).length, 1, 'lista mexida no lugar');
});
test('600 treinos: os recordes leem cada exercício poucas vezes (antes, relia o histórico inteiro para cada treino)', () => {
  let leituras = 0; // conta leituras em vez de medir tempo: não depende do computador
  const h = Array.from({ length: 600 }, (_, i) => ({ id: 'p' + i, data: L.isoDeDiaNum(20000 + i * 2), exercicios: Array.from({ length: 7 }, (_, k) => ({ nome: 'E' + (i % 3) + k, get carga() { leituras++; return 20 + Math.floor(i / 20) + k; } })) }));
  assert.ok(L.recordesRecentes(h).length > 0); assert.ok(leituras <= 600 * 7 * 4, leituras + ' leituras');
});

test('busca no histórico: palavras em qualquer ordem, sem acento, por exercício, dia, mês, data e nota', () => {
  const h = [{ id: '1', data: '2026-12-14', treinoNome: 'Dia 1', nota: 'Joelho doendo', exercicios: [{ nome: 'Elevação pélvica' }] }, { id: '2', data: '2026-11-03', treinoNome: 'Dia 2', exercicios: [{ nome: 'Rosca direta', nota: 'barra W' }] }];
  const ids = (q) => L.buscarHistorico(h, q).map((r) => r.id).join();
  assert.equal(ids(''), '1,2'); assert.equal(ids('  '), '1,2'); assert.equal(ids('PELVICA elevacao'), '1'); assert.equal(ids('novembro 2026'), '2'); assert.equal(ids('14/12'), '1'); assert.equal(ids('joelho'), '1'); assert.equal(ids('barra w'), '2'); assert.equal(ids('dia 2 rosca'), '2'); assert.equal(ids('xyz'), '');
});

test('miniaturas: uma por animação, leves', () => {
  const lista = (p) => readdirSync(new URL(p, app)).filter((f) => f.endsWith('.webp'));
  let total = 0;
  for (const p of ['', 'masc/']) for (const f of lista('animacoes/' + p)) { const mini = new URL('animacoes/mini/' + p + f, app); assert.ok(existsSync(mini), 'falta a miniatura de ' + p + f + ' (node ferramentas/gerar-miniaturas.mjs)'); total += statSync(mini).size; }
  assert.ok(total < 300 * 1024, 'miniaturas pesadas: ' + total);
});

test('service worker: guarda todo arquivo do app (módulo esquecido quebraria a abertura sem internet)', () => {
  const sw = ler('sw.js'), base = [...sw.match(/const BASE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const f of base.filter((x) => x !== './')) assert.ok(existsSync(new URL(f, app)), 'BASE cita arquivo que não existe: ' + f);
  for (const f of readdirSync(new URL('js/', app))) assert.ok(base.includes('js/' + f), 'falta js/' + f + ' no BASE do sw.js');
  for (const f of readdirSync(new URL('dados/', app))) assert.ok(base.includes('dados/' + f), 'falta dados/' + f + ' no BASE do sw.js');
  for (const f of readdirSync(new URL('js/', app))) for (const m of ler('js/' + f).matchAll(/from '\.\/([^']+)'/g)) assert.ok(base.includes('js/' + m[1]), f + ' importa ' + m[1]);
  assert.ok(base.includes('index.html') && base.includes('css/app.css') && base.includes('manifest.webmanifest'));
});
