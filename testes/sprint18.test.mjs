// Sprint 18 (0.17.0): comparação com o treino anterior, tempo previsto, aquecimento, montar barra e novidades.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../app/js/logica.js';
import * as T from '../app/js/treino.js';
import * as N from '../app/js/novidades.js';

const ex = (nome, extra = {}) => ({ exId: nome, nome, carga: 40, seriesFeitas: 3, seriesTotal: 3, reps: '10-12', ...extra });
const reg = (id, data, exercicios, extra = {}) => ({ id, data, treinoId: 't1', treinoNome: 'Dia 1', iniciadoEm: data + 'T10:00:00.000Z', concluidoEm: data + 'T10:50:00.000Z', exercicios, ...extra });

test('comparação: usa o último do mesmo dia da ficha, não o de outro dia nem o futuro', () => {
  const agora = reg('d', '2026-12-20', [ex('A', { carga: 45 })]);
  const h = [agora, reg('c', '2026-12-18', [ex('A')], { treinoId: 't2' }), reg('b', '2026-12-15', [ex('A', { carga: 42 })]), reg('a', '2026-12-01', [ex('A')]), reg('z', '2026-12-25', [ex('A', { carga: 90 })])];
  const c = T.compararComAnterior(h, agora);
  assert.equal(c.data, '2026-12-15'); assert.deepEqual(c.subiram, [{ nome: 'A', tipo: 'carga', de: 42, para: 45 }]); assert.equal(c.volume.dif, 3 * 36);
  assert.equal(T.compararComAnterior([agora], agora), null, 'primeiro treino daquele dia');
});
test('comparação: tempo, mais repetições com a mesma carga, exercício novo e queda não entram em "subiram"', () => {
  const s = (...r) => r.map((reps) => ({ carga: 40, reps }));
  const a = reg('a', '2026-12-01', [ex('P', { tipo: 'tempo', tempo: 30, carga: null }), ex('R', { porSerie: s(12, 10, 8) }), ex('Q', { carga: 50 }), ex('V')]);
  const b = reg('b', '2026-12-08', [ex('P', { tipo: 'tempo', tempo: 40, carga: null }), ex('R', { porSerie: s(12, 12, 10) }), ex('Q', { carga: 45 }), ex('V', { porSerie: s(12, 12, 12) }), ex('Novo')]);
  const c = T.compararComAnterior([a, b], b);
  assert.deepEqual(c.subiram, [{ nome: 'P', tipo: 'tempo', de: 30, para: 40 }, { nome: 'R', tipo: 'reps', de: 30, para: 34 }]);
  assert.equal(c.series.dif, 3);
});

const ficha = (extra = {}) => ({ id: 't1', exercicios: [L.normalizarExercicio({ id: 'a', nome: 'A', series: 3, reps: '10-12', descanso: 60, ...extra }), L.normalizarExercicio({ id: 'b', nome: 'B', series: 3, reps: '10-12', descanso: 60 })] });
test('tempo previsto: estimativa pela ficha; supersérie poupa o descanso do 1º; aquecimento soma', () => {
  const base = T.estimarSegundos(ficha()); assert.equal(base, 2 * (3 * (48 + 60) + 60));
  assert.equal(base - T.estimarSegundos(ficha({ superserie: true })), 180); assert.equal(T.estimarSegundos(ficha({ aquecimento: 2 })) - base, 150);
  assert.equal(T.minutosPrevistos(ficha(), []), 15); assert.equal(T.minutosPrevistos({ id: 'x', exercicios: [] }, []), null);
});
test('tempo previsto: com 2 treinos ou mais usa a mediana dos últimos 5 daquele dia e ignora duração absurda', () => {
  const dur = (id, min, dia) => reg(id, `2026-12-${dia}`, [ex('A')], { concluidoEm: new Date(Date.parse(`2026-12-${dia}T10:00:00.000Z`) + min * 60000).toISOString() });
  assert.equal(T.minutosPrevistos(ficha(), [dur('a', 52, '01')]), 15, 'um só não basta');
  assert.equal(T.minutosPrevistos(ficha(), [dur('a', 52, '01'), dur('b', 48, '03'), dur('c', 400, '05'), dur('d', 2, '06')]), 50);
  assert.equal(T.textoPrevisto(50), 'cerca de 50\u00a0min'); assert.equal(T.textoPrevisto(60), 'cerca de 1\u00a0h'); assert.equal(T.textoPrevisto(65), 'cerca de 1\u00a0h\u00a005'); assert.equal(T.textoPrevisto(null), '');
});

test('aquecimento: cargas crescentes, inteiras e abaixo da carga do treino; sem carga não inventa', () => {
  for (const c of [10, 15, 42.5, 100]) for (const n of [1, 2, 3]) { const l = T.cargasAquecimento(c, n); assert.equal(l.length, n); assert.ok(l.every((x, i) => Number.isInteger(x) && x < c && (!i || x > l[i - 1])), `${c} ${l}`); }
  assert.deepEqual(T.cargasAquecimento(null, 2), []); assert.deepEqual(T.cargasAquecimento(6, 1), []); assert.deepEqual(T.cargasAquecimento(40, 0), []);
  assert.equal(T.textoAquecimento(40, 2), 'Aquecimento: 16 · 28\u00a0kg'); assert.equal(T.textoAquecimento(null, 2), 'Aquecimento');
});

test('montar barra: fecha a conta com o menor número de anilhas, conforme as que a academia tem', () => {
  assert.deepEqual(T.montarBarra(60, 20).lado, [20]); assert.deepEqual(T.montarBarra(62.5, 20).lado, [20, 1.25]); assert.deepEqual(T.montarBarra(100, 20, [25, 15, 10, 5]).lado, [25, 15]);
  assert.equal(T.montarBarra(32, 20, [5, 3, 1]).lado.length, 2, '5 + 1 ou 3 + 3'); assert.deepEqual(T.montarBarra(38, 20, [5, 3, 1]).lado, [5, 3, 1]); assert.deepEqual(T.montarBarra(32, 20, [5, 3]).lado, [3, 3], 'pegar sempre a maior primeiro não fecharia');
  const q = T.montarBarra(61, 20, [10, 5]); assert.deepEqual([q.lado, q.total, q.falta], [[10, 10], 60, 1]);
  assert.deepEqual(T.montarBarra(20, 20), { lado: [], total: 20, falta: 0, menor: false }); assert.equal(T.montarBarra(15, 20).menor, true); assert.equal(T.montarBarra(300, 0).falta, 0);
  assert.equal(T.textoLado([20, 1.25]), '20 + 1,25\u00a0kg de cada lado'); assert.equal(T.textoLado([]), 'só a barra');
});
test('montar barra: a soma das anilhas sempre bate com o total informado', () => {
  for (let t = 20; t <= 200; t += 0.5) { const m = T.montarBarra(t, 20); assert.ok(Math.abs(20 + 2 * m.lado.reduce((a, b) => a + b, 0) - m.total) < 1e-9); assert.ok(m.falta >= 0 && m.falta < 2.5 && Math.abs(m.total + m.falta - t) < 1e-9, String(t)); }
});
test('preferência da barra: valor estranho volta ao padrão', () => {
  assert.deepEqual(T.lerPrefBarra(null), { barra: 20, anilhas: T.ANILHAS_PADRAO }); assert.deepEqual(T.lerPrefBarra('{"barra":99,"anilhas":[7]}'), { barra: 20, anilhas: T.ANILHAS_PADRAO });
  assert.deepEqual(T.lerPrefBarra('{"barra":0,"anilhas":[1,20]}'), { barra: 0, anilhas: [20, 1] });
});
test('usaBarra: pelo catálogo quando há animação; pelo nome quando não há; polia com barra W não conta', () => {
  const cat = JSON.parse(readFileSync(new URL('../app/dados/biblioteca.json', import.meta.url), 'utf8')).exercicios;
  assert.equal(T.usaBarra({ nome: 'X', anim: 'agachamento-smith' }, cat), true); assert.equal(T.usaBarra({ nome: 'Rosca na polia com barra W', anim: 'masc/rosca-polia-barra-w' }, cat), false);
  assert.equal(T.usaBarra({ nome: 'Supino reto com barra', anim: '' }, cat), true); assert.equal(T.usaBarra({ nome: 'Barra fixa', anim: '' }, cat), false); assert.equal(T.usaBarra({ nome: 'Embarrado', anim: '' }, cat), false);
  assert.equal(T.usaBarra({ nome: 'Barra', tipo: 'tempo' }, cat), false);
});

test('novidades: a mais nova é a versão do app, em ordem, e só mostra o que veio depois da versão da pessoa', () => {
  const app = readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8').match(/VERSAO_APP = '([\d.]+)'/)[1];
  assert.ok(N.compararVersoes(N.NOVIDADES[0].versao, app) <= 0, 'novidade de versão que ainda não existe');
  assert.equal(N.NOVIDADES[0].versao.split('.').slice(0, 2).join('.'), app.split('.').slice(0, 2).join('.'), 'faltou escrever as novidades desta versão');
  for (let i = 1; i < N.NOVIDADES.length; i++) assert.ok(N.compararVersoes(N.NOVIDADES[i - 1].versao, N.NOVIDADES[i].versao) > 0);
  assert.deepEqual(N.novidadesDesde('0.15.1').map((n) => n.versao).slice(-1), ['0.16.0']); assert.equal(N.novidadesDesde(app).length, 0); assert.equal(N.novidadesDesde(undefined).length, 1);
  assert.ok(N.compararVersoes('0.9.0', '0.10.0') < 0);
});
