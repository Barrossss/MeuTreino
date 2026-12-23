import test from 'node:test';
import assert from 'node:assert/strict';
import { notaDaUltimaVez, proximoTreino } from '../app/js/treino.js';

const treinos = [{ id: 'a', nome: 'Dia 1' }, { id: 'b', nome: 'Dia 2' }], q = (e, h, p) => { const r = proximoTreino(e, h, p); return r && [r.treino.id, r.quando]; };
test('próximo treino: amanhã, no dia da semana, na semana que vem, sem semana cadastrada', () => {
  const e = { treinos, semana: [null, 'a', null, 'b', null, null, null] }; // segunda e quarta; 2026-12-21 é segunda
  assert.deepEqual(q(e, '2026-12-22'), ['b', 'amanhã']); assert.deepEqual(q(e, '2026-12-21'), ['b', 'na quarta']); assert.deepEqual(q(e, '2026-12-23'), ['a', 'na segunda']);
  assert.deepEqual(q({ treinos, semana: [null, 'a', null, null, null, null, null] }, '2026-12-21'), ['a', 'na segunda que vem']);
  assert.equal(q({ treinos, semana: Array(7).fill(null) }, '2026-12-21'), null); assert.equal(q({ treinos, semana: [null, 'sumiu', null, null, null, null, null] }, '2026-12-20'), null);
  assert.deepEqual(q(e, '2026-12-21', (d) => d === '2026-12-23'), ['a', 'na segunda que vem'], 'pula o dia de férias');
  assert.deepEqual(q({ treinos, semana: [null, null, null, null, null, 'a', null] }, '2026-12-31'), ['a', 'amanhã'], 'vira o ano');
});
test('nota da última vez: só a do treino mais recente daquele dia', () => {
  const h = [{ treinoId: 'a', data: '2026-12-01', nota: 'velha' }, { treinoId: 'a', data: '2026-12-10', nota: ' banco 4 ' }, { treinoId: 'b', data: '2026-12-12', nota: 'outro' }];
  assert.equal(notaDaUltimaVez(h, 'a'), 'banco 4'); assert.equal(notaDaUltimaVez([...h, { treinoId: 'a', data: '2026-12-15' }], 'a'), ''); assert.equal(notaDaUltimaVez([], 'a'), '');
});
