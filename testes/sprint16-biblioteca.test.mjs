import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as L from '../app/js/logica.js';
import * as B from '../app/js/biblioteca.js';

const lerJson = (c) => JSON.parse(readFileSync(new URL(c, import.meta.url), 'utf8'));
const grupos = lerJson('../app/dados/grupos.json');
const cat = B.comGrupos(lerJson('../app/dados/biblioteca.json').exercicios, grupos); // como o app monta (grupos de grupos.json, 0.16.0)
const guia = lerJson('../app/dados/como-fazer.json');

test('catálogo: todo anim existe em app/animacoes e tem "Como fazer?"', () => {
  for (const e of cat) for (const a of [e.anim, e.animMasc].filter(Boolean)) {
    assert.ok(existsSync(new URL(`../app/animacoes/${a}.webp`, import.meta.url)), 'sem animação ' + a);
    assert.ok(guia[a], 'sem Como fazer? para ' + a);
  }
});
test('catálogo: campos válidos, ids únicos, sem remada-articulada e nenhuma animação repetida', () => {
  const ids = new Set(), anims = new Set();
  for (const e of cat) {
    assert.ok(e.id && e.nome && e.anim); assert.ok(!ids.has(e.id)); ids.add(e.id);
    assert.ok(e.grupo.length >= 1 && e.grupo.every((g) => grupos.grupos.includes(g)), e.id);
    assert.ok(B.EQUIPAMENTOS.includes(e.equipamento), e.id);
    assert.ok(Number.isInteger(e.series) && e.series >= 1 && typeof e.reps === 'string');
    for (const a of [e.anim, e.animMasc].filter(Boolean)) { assert.ok(!a.includes('remada-articulada')); assert.ok(!anims.has(a), 'repetida ' + a); anims.add(a); }
  }
});
test('catálogo: cobre toda animação do app, menos remada-articulada', () => {
  const todas = [...L.ANIMACOES, ...L.ANIMACOES_MASC].map((a) => a.id).filter((id) => !id.includes('remada-articulada'));
  const usadas = new Set(cat.flatMap((e) => [e.anim, e.animMasc].filter(Boolean)));
  assert.deepEqual(todas.filter((id) => !usadas.has(id)), []);
  assert.equal(cat.filter((e) => e.animMasc).length, 15);
});
test('animDaFicha: feminina usa anim, masculina usa animMasc quando existe', () => {
  const dupla = cat.find((e) => e.id === 'leg-press-45'), soMasc = cat.find((e) => e.id === 'voador'), soFem = cat.find((e) => e.id === 'prancha');
  assert.equal(B.animDaFicha(dupla, 'feminina'), 'leg-press-45');
  assert.equal(B.animDaFicha(dupla, 'masculina'), 'masc/leg-press-45');
  assert.equal(B.animDaFicha(soMasc, 'feminina'), 'masc/voador');
  assert.equal(B.animDaFicha(soFem, 'masculina'), 'prancha');
});
test('busca: sem acento nem maiúscula; filtro por grupo; combinados', () => {
  assert.ok(B.filtrarBiblioteca(cat, { busca: 'TRICEPS' }).some((e) => e.id === 'triceps-polia'));
  assert.ok(B.filtrarBiblioteca(cat, { busca: 'agachamento sumô' }).some((e) => e.id === 'agachamento-sumo'));
  assert.equal(B.filtrarBiblioteca(cat, { busca: 'zzz' }).length, 0);
  assert.equal(B.filtrarBiblioteca(cat).length, cat.length);
  const peito = B.filtrarBiblioteca(cat, { grupo: 'Peito' });
  assert.ok(peito.length >= 4 && peito.every((e) => e.grupo.includes('Peito')));
  assert.deepEqual(B.filtrarBiblioteca(cat, { grupo: 'Peito', busca: 'voador' }).map((e) => e.id), ['voador']);
  assert.deepEqual(B.gruposUsados(cat, grupos.grupos), grupos.grupos); // todo grupo tem exercício
});
test('exercicioDaBiblioteca: séries/reps padrão, anim pela ficha, prancha por tempo, passa no normalizarExercicio', () => {
  const lp = cat.find((e) => e.id === 'leg-press-45');
  const x = L.normalizarExercicio(B.exercicioDaBiblioteca(lp, { ficha: 'masculina', id: 'ex-1' }));
  assert.deepEqual([x.id, x.nome, x.series, x.reps, x.anim, x.carga, x.tipo], ['ex-1', 'Leg press 45°', 3, '10-12', 'masc/leg-press-45', null, 'reps']);
  const p = L.normalizarExercicio(B.exercicioDaBiblioteca(cat.find((e) => e.id === 'prancha'), { id: 'ex-2' }));
  assert.equal(p.tipo, 'tempo'); assert.equal(p.tempo, 30);
  const ab = cat.find((e) => e.id === 'abdominal-solo'); assert.equal(ab.reps, '15-20');
});
test('jaNoDia: acha pela animação (qualquer versão) ou pelo nome', () => {
  const lp = cat.find((e) => e.id === 'leg-press-45');
  assert.equal(B.jaNoDia({ exercicios: [{ nome: 'Outro', anim: 'masc/leg-press-45' }] }, lp), true);
  assert.equal(B.jaNoDia({ exercicios: [{ nome: 'LEG PRESS 45°', anim: '' }] }, lp), true);
  assert.equal(B.jaNoDia({ exercicios: [{ nome: 'Prancha', anim: 'prancha' }] }, lp), false);
  assert.equal(B.jaNoDia({ exercicios: [] }, lp), false);
});
test('app: o service worker guarda a biblioteca e o app não sobe a versão aqui', () => {
  const sw = readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes('js/biblioteca.js') && sw.includes('dados/biblioteca.json'));
});
