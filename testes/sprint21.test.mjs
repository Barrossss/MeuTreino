// Sprint 21 (0.20.0): exercício só hoje, ficha em texto, há quantos dias.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/js/logica.js';
import * as T from '../app/js/treino.js';

const ex = (id, extra = {}) => L.normalizarExercicio({ id, nome: 'Ex ' + id, series: 3, reps: '10-12', carga: 40, descanso: 60, anim: '', ...extra });
const estado = () => ({ ...L.estadoVazio(), nome: 'Ana', treinos: [{ id: 't1', nome: 'Dia 1', descricao: 'Pernas', exercicios: [ex('a'), ex('b')] }], semana: [null, 't1', null, null, 't1', null, null] });
const extra = { id: 'x', nome: 'Voador', series: 2, reps: '12', carga: 20, descanso: 45, anim: 'masc/voador', superserie: true };

test('extra: entra no fim do treino de hoje, conta no progresso, e a ficha não muda', () => {
  const e = estado(), t = e.treinos[0], s = L.adicionarExtra(L.iniciarSessao(t), extra), hoje = L.treinoEfetivo(t, s);
  assert.deepEqual(hoje.exercicios.map((x) => x.id), ['a', 'b', 'x']); assert.equal(hoje.exercicios[2].extra, true); assert.equal(hoje.exercicios[2].superserie, false); assert.equal(t.exercicios.length, 2);
  assert.equal(L.progresso(s).total, 8); assert.equal(s.cargas.x, 20); assert.equal(L.treinoEfetivo(t, L.iniciarSessao(t)), t, 'sem extra nem troca, é a própria ficha');
});
test('extra: tirar limpa tudo dele; com série marcada não sai; exercício da ficha não sai por aqui', () => {
  const t = estado().treinos[0], limpa = L.iniciarSessao(t), s = L.adicionarExtra(limpa, extra), sem = L.tirarExtra(s, 'x');
  assert.deepEqual(sem.extras, []); for (const k of ['feitas', 'cargas', 'aquec', 'tempos', 'porSerie']) assert.deepEqual(Object.keys(sem[k]), ['a', 'b'], k);
  const m = L.alternarSerie(s, 'x', 0, null, 12).sessao; assert.equal(L.tirarExtra(m, 'x'), m); assert.equal(L.tirarExtra(s, 'a'), s);
});
test('extra: concluir grava no histórico com marca e não mexe na carga da ficha; convive com troca de hoje', () => {
  const e = estado(); let s = L.trocarExercicioHoje(L.adicionarExtra(L.iniciarSessao(e.treinos[0]), extra), 'a', { nome: 'Outro', anim: '', tipo: 'reps', reps: '8', carga: 10 }).sessao;
  s = L.alternarSerie(L.alternarSerie(s, 'x', 0, null, 12).sessao, 'a', 0, null, 8).sessao;
  const f = L.concluirSessao({ ...e, sessao: s }, new Date('2026-12-21T10:30:00Z')); assert.deepEqual(f.historico[0].exercicios.map((x) => [x.nome, !!x.extra, !!x.trocado]), [['Outro', false, true], ['Voador', true, false]]); assert.deepEqual(f.treinos, e.treinos);
});
test('extra: backup no meio do treino mantém o extra com as marcas; extra corrompido é ignorado', () => {
  const e = estado(); e.sessao = L.alternarSerie(L.adicionarExtra(L.iniciarSessao(e.treinos[0]), extra), 'x', 1, null, 11).sessao;
  const v = L.importar(L.exportar(e)); assert.equal(v.sessao.extras[0].nome, 'Voador'); assert.deepEqual(v.sessao.feitas.x, [false, true]); assert.deepEqual(v.sessao.porSerie.x, [null, { carga: 20, reps: 11 }]);
  e.sessao = { ...e.sessao, extras: [null, { id: 'zzz', nome: 'Sem marcas' }, 5] }; assert.equal('extras' in L.importar(L.exportar(e)).sessao, false); e.sessao.extras = 'x'; assert.equal('extras' in L.importar(L.exportar(e)).sessao, false);
});
test('há quantos dias o dia da ficha foi feito', () => {
  const h = [{ data: '2026-12-14', treinoId: 't1' }, { data: '2026-12-01', treinoId: 't1' }, { data: '2026-12-21', treinoId: 't2' }];
  assert.equal(T.textoUltimoDia(h, 't1', '2026-12-22'), 'último há 8 dias'); assert.equal(T.textoUltimoDia(h, 't2', '2026-12-22'), 'último ontem'); assert.equal(T.textoUltimoDia(h, 't2', '2026-12-21'), 'feito hoje'); assert.equal(T.textoUltimoDia(h, 't3', '2026-12-21'), '');
});
test('ficha em texto: dias, semana, supersérie, tempo e aquecimento; sem carga, nome ou anotação', () => {
  const e = estado(); e.treinos[0].exercicios = [ex('a', { superserie: true, nota: 'segredo' }), ex('b', { aquecimento: 2 }), ex('p', { tipo: 'tempo', tempo: 30 })];
  assert.equal(T.fichaEmTexto(e), 'Minha ficha de treino\n\nDia 1 — Pernas (Segunda, Quinta)\n1. [A1] Ex a: 3 × 10-12, descanso 60 s\n2. [A2] Ex b: 3 × 10-12, descanso 60 s, 2 de aquecimento\n3. Ex p: 3 × 30 s, descanso 60 s\n\nA1 e A2: faça os dois seguidos e descanse no fim.');
  assert.equal(/segredo|Ana|40/.test(T.fichaEmTexto(e)), false);
});
