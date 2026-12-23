// Sprint 25 (0.24.0): montador de ficha.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../app/js/logica.js';
import * as B from '../app/js/biblioteca.js';
import * as MO from '../app/js/montador.js';

const ler = (c) => JSON.parse(readFileSync(new URL('../app/dados/' + c, import.meta.url), 'utf8')), dados = ler('grupos.json'), cat = B.comGrupos(ler('biblioteca.json').exercicios, dados);
const todas = MO.DIAS_POSSIVEIS.flatMap((dias) => MO.DIVISOES[dias].flatMap((d) => ['normal', 'curto'].flatMap((tamanho) => ['', ...dados.grupos].map((foco) => ({ dias, divisao: d.id, tamanho, foco })))));
const nomes = (f) => f.treinos.map((t) => t.exercicios.map((e) => e.nome));

test('toda combinação dá uma ficha válida: dias certos, sem repetir exercício no dia, semana ligada e backup que abre', () => {
  for (const op of todas) for (const ficha of ['feminina', 'masculina']) {
    const f = MO.montarFicha(op, cat, { ficha }), n = JSON.stringify(op); assert.equal(f.treinos.length, op.dias, n); assert.equal(f.semana.filter(Boolean).length, op.dias, n);
    for (const t of f.treinos) { const l = t.exercicios.map((e) => e.nome); assert.equal(new Set(l).size, l.length, n + ' repetiu'); assert.ok(l.length >= 3 && l.length <= 9, n + ' tem ' + l.length); assert.ok(f.semana.includes(t.id)); }
    assert.equal(new Set(f.treinos.flatMap((t) => t.exercicios.map((e) => e.id))).size, f.treinos.flatMap((t) => t.exercicios).length, 'ids únicos');
    assert.equal(L.importar(L.exportar(L.aplicarFicha({ ...L.estadoVazio(), nome: 'Ana' }, f, 'substituir'))).treinos.length, op.dias);
  }
});
test('toda ficha normal trabalha o corpo inteiro na semana', () => {
  for (const op of todas.filter((o) => o.tamanho === 'normal' && !o.foco)) { const g = new Set(MO.seriesDaFicha(MO.montarFicha(op, cat), cat).filter((s) => s.series >= 2).map((s) => s.grupo)); for (const x of dados.grupos) assert.ok(g.has(x), JSON.stringify(op) + ' sem ' + x); }
});
test('mesmas escolhas, mesma ficha; curto tem menos; foco soma no músculo pedido', () => {
  const op = { dias: 3, divisao: 'abc', tamanho: 'normal', foco: '' }, f = MO.montarFicha(op, cat), n = (x) => x.treinos.reduce((s, t) => s + t.exercicios.length, 0), gl = (x) => MO.seriesDaFicha(x, cat).find((s) => s.grupo === 'Glúteo').series;
  assert.deepEqual(nomes(f), nomes(MO.montarFicha(op, cat))); assert.ok(n(MO.montarFicha({ ...op, tamanho: 'curto' }, cat)) < n(f)); assert.ok(gl(MO.montarFicha({ ...op, foco: 'Glúteo' }, cat)) > gl(f));
});
test('usa a animação da ficha em uso, a última carga, o descanso maior nos exercícios de mais de um músculo e a prancha por tempo', () => {
  const m = MO.montarFicha({ dias: 3, divisao: 'abc', tamanho: 'normal', foco: 'Abdome' }, cat, { ficha: 'masculina', cargaDe: (n) => (n === 'Leg press 45°' ? 120 : null) }), todos = m.treinos.flatMap((t) => t.exercicios), leg = todos.find((e) => e.nome === 'Leg press 45°'), pr = todos.find((e) => e.tipo === 'tempo');
  assert.equal(leg.anim, 'masc/leg-press-45'); assert.equal(leg.carga, 120); assert.equal(leg.descanso, 90); assert.ok(pr && pr.carga === null && pr.tempo === 30);
});
test('trocar pega outro do mesmo músculo que não está no dia; sem outro, não muda; tirar não esvazia o dia', () => {
  let f = MO.montarFicha({ dias: 3, divisao: 'abc', tamanho: 'normal', foco: '' }, cat); const antes = nomes(f)[0], g = MO.trocarNoDia(f, 0, 0, cat), depois = nomes(g)[0]; assert.notEqual(depois[0], antes[0]); assert.deepEqual(depois.slice(1), antes.slice(1)); assert.equal(cat.find((e) => e.nome === depois[0]).grupo[0], 'Quadríceps'); assert.deepEqual(nomes(f)[0], antes, 'não altera a original');
  const c = MO.montarFicha({ dias: 5, divisao: 'abcde', tamanho: 'normal', foco: '' }, cat), i = c.treinos[2].exercicios.findIndex((e) => e.nome.startsWith('Remada')); const tres = cat.filter((e) => e.id !== 'puxada-triangulo'); assert.equal(MO.podeTrocarNoDia(c, 2, i, tres), false, 'já tem as 3 costas'); assert.equal(MO.podeTrocarNoDia(c, 2, i, cat), true, 'com a puxada com triângulo há uma quarta'); assert.equal(MO.trocarNoDia(c, 9, 0, cat), c);
  while (f.treinos[0].exercicios.length > 1) f = MO.tirarDoDia(f, 0, 0); assert.equal(MO.tirarDoDia(f, 0, 0), f);
});
