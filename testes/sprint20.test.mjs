// Sprint 20 (0.19.0): meta de carga, carga parada e retrospectiva do mês.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/js/logica.js';
import * as ME from '../app/js/metas.js';
import * as MU from '../app/js/musculos.js';

const reg = (id, data, exs) => ({ id, data, concluidoEm: data + 'T10:00:00.000Z', treinoId: 't', treinoNome: 'Dia 1', exercicios: exs.map(([nome, carga, extra = {}]) => ({ nome, carga, seriesFeitas: 3, seriesTotal: 3, reps: '10-12', ...extra })) });
const series = (carga, ...reps) => ({ porSerie: reps.map((r) => ({ carga, reps: r })) });

test('meta: define, troca, tira, e guarda por nome sem mexer nas outras', () => {
  const a = ME.definirMeta(undefined, 'Leg', 60); assert.deepEqual(a, { Leg: 60 }); const b = ME.definirMeta(a, 'Supino', 30); assert.deepEqual(ME.definirMeta(b, 'Leg', 70), { Supino: 30, Leg: 70 }); assert.deepEqual(ME.definirMeta(b, 'Leg', null), { Supino: 30 }); assert.deepEqual(a, { Leg: 60 }, 'não altera a original');
});
test('meta: situação com quanto falta e a data do primeiro treino que chegou lá', () => {
  const h = [reg('a', '2026-12-01', [['Leg', 40]]), reg('b', '2026-12-08', [['Leg', 62.5]]), reg('c', '2026-12-15', [['Leg', 65]])];
  assert.equal(ME.situacaoDaMeta(h, 'Leg', {}), null); assert.deepEqual(ME.situacaoDaMeta(h, 'Leg', { Leg: 100 }), { meta: 100, maior: 65, fracao: 0.65, falta: 35, batida: false, data: null });
  const s = ME.situacaoDaMeta(h, 'Leg', { Leg: 60 }); assert.equal(s.batida, true); assert.equal(s.data, '2026-12-08'); assert.equal(s.falta, 0); assert.equal(s.fracao, 1); assert.equal(ME.situacaoDaMeta([], 'Leg', { Leg: 60 }).fracao, 0);
});
test('metas batidas no treino: só na primeira vez', () => {
  const a = reg('a', '2026-12-01', [['Leg', 60]]), b = reg('b', '2026-12-08', [['Leg', 65], ['Supino', 30]]), m = { Leg: 60, Supino: 30, Rosca: 10 };
  assert.deepEqual(ME.metasBatidas([b, a], a, m), [{ nome: 'Leg', meta: 60 }]); assert.deepEqual(ME.metasBatidas([b, a], b, m), [{ nome: 'Supino', meta: 30 }]); assert.deepEqual(ME.metasBatidas([a], a, undefined), []);
});
test('backup: metas vão e voltam, valor estranho sai, sem metas o campo nem existe; esquema 3', () => {
  const e = { ...L.estadoVazio(), nome: 'Ana', treinos: [{ id: 't', nome: 'D', descricao: '', exercicios: [] }], metas: { Leg: 60, Ruim: -1, '': 5, Texto: 'x' } };
  const v = L.importar(L.exportar(e)); assert.deepEqual(v.metas, { Leg: 60 }); assert.equal(v.versao, 3); assert.equal('metas' in L.importar(L.exportar({ ...e, metas: undefined })), false); assert.equal('metas' in L.importar(L.exportar({ ...e, metas: [1] })), false);
  assert.deepEqual(L.trocarFicha(v, { treinos: [], semana: Array(7).fill(null) }, 'masculina').metas, { Leg: 60 }, 'trocar de ficha não apaga as metas');
});

test('carga parada: conta treinos desde a última melhora, vê repetições, e só fala de exercício em uso', () => {
  const h = (...l) => l.map(([dia, carga, extra]) => reg('h' + dia, `2026-12-${String(dia).padStart(2, '0')}`, [['Leg', carga, extra]]));
  assert.equal(ME.treinosParado(h([1, 40], [3, 40], [5, 40], [7, 40], [9, 40]), 'Leg', '2026-12-10'), 4); assert.equal(ME.treinosParado(h([1, 40], [3, 40], [5, 40], [7, 40]), 'Leg', '2026-12-10'), 0, 'poucos treinos');
  assert.equal(ME.treinosParado(h([1, 40], [3, 40], [5, 40], [7, 40], [9, 42]), 'Leg', '2026-12-10'), 0, 'subiu a carga');
  assert.equal(ME.treinosParado(h([1, 40, series(40, 10, 10, 10)], [3, 40, series(40, 10, 10, 10)], [5, 40, series(40, 10, 10, 10)], [7, 40, series(40, 10, 10, 10)], [9, 40, series(40, 11, 10, 10)]), 'Leg', '2026-12-10'), 0, 'fez uma repetição a mais');
  assert.equal(ME.treinosParado(h([1, 40], [3, 40], [5, 40], [7, 40], [9, 40]), 'Leg', '2027-03-10'), 0, 'faz tempo que não faz');
});

test('resumo do mês: no mês atual compara até o mesmo dia; mês passado compara inteiro', () => {
  const h = [reg('a', '2026-12-03', [['Leg', 40]]), reg('b', '2026-11-02', [['Leg', 40]]), reg('c', '2026-11-20', [['Leg', 40]]), reg('d', '2026-11-28', [['Leg', 40]])];
  const r = MU.resumoDoMes(h, 2026, 11, '2026-12-05'); assert.equal(r.parcial, true); assert.equal(r.treinos.anterior, 1); assert.equal(r.treinos.dif, 0);
  assert.equal(MU.resumoDoMes(h, 2026, 11).treinos.anterior, 3); assert.equal(MU.resumoDoMes(h, 2026, 10, '2026-12-05').parcial, false);
  assert.equal(MU.resumoDoMes(h, 2026, 11, '2026-12-31').treinos.anterior, 3, 'dia 31 contra mês de 30 dias');
});
test('retrospectiva: quem mais subiu em %, e a imagem só leva nome e números', () => {
  const h = [reg('a', '2026-11-01', [['Leg', 100], ['Rosca', 10], ['Prancha', null, { tipo: 'tempo', tempo: 30 }]]), reg('b', '2026-12-02', [['Leg', 105], ['Rosca', 12], ['Prancha', null, { tipo: 'tempo', tempo: 40 }]]), { ...reg('c', '2026-12-09', [['Leg', 110], ['Rosca', 12]]), nota: 'segredo' }];
  assert.deepEqual(ME.quemMaisSubiu(h, 2026, 11), [{ nome: 'Prancha', tipo: 'tempo', de: 30, para: 40 }, { nome: 'Rosca', tipo: undefined, de: 10, para: 12 }, { nome: 'Leg', tipo: undefined, de: 100, para: 110 }]);
  const d = ME.dadosImagemMes(h, 2026, 11, 'Ana'); assert.equal(d.dia, 'Dezembro 2026'); assert.equal(d.numeros[0].valor, '2'); assert.equal(d.recordes[1].texto, '10 → 12\u00a0kg'); assert.equal(JSON.stringify(d).includes('segredo'), false);
  assert.deepEqual(ME.dadosImagemMes([], 2026, 11).recordes, []);
});
