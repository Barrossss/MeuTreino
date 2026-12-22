import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/js/conquistas.js';
import * as L from '../app/js/logica.js';

let n = 0;
// registro simples: um exercício com carga, 3 séries de 10
const reg = (data, carga = 10, treinoId = 'a', nome = 'Supino') => ({ id: 'h' + ++n, data, concluidoEm: data + 'T10:00:00.000Z', treinoId, treinoNome: treinoId,
  exercicios: [{ exId: 'e', nome, seriesFeitas: 3, seriesTotal: 3, reps: '10', carga }] });
// 2026-03-02 é segunda
const SEG = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08'];
const semana = (k, dias = 3, id = 'a') => Array.from({ length: dias }, (_, i) => reg(L.isoDeDiaNum(L.diaNum(SEG[i]) + 7 * k), 10, id));
const por = (lista, id) => lista.find((c) => c.id === id);
const ctx = { meta: 3, diasFicha: 3, idsFicha: new Set(['a', 'b', 'c']) };

test('sequência: semana atual entra ao bater a meta; incompleta não zera', () => {
  const h = [...semana(0), ...semana(1)]; // semanas de 02/03 e 09/03
  assert.equal(C.sequenciaMeta(h, '2026-03-12', 3), 2); // quinta da 2ª semana, meta batida
  const h2 = [...semana(0), ...semana(1, 2)]; // 2ª semana com só 2 dias
  assert.equal(C.sequenciaMeta(h2, '2026-03-12', 3), 1); // ainda não bateu: segue 1, não zera
  assert.equal(C.sequenciaMeta(h2, '2026-03-15', 3), 1); // domingo ainda dá tempo
});
test('sequência: vira a semana sem bater a meta e zera', () => {
  const h = semana(0);
  assert.equal(C.sequenciaMeta(h, '2026-03-08', 3), 1);
  assert.equal(C.sequenciaMeta(h, '2026-03-12', 3), 1); // semana de 09/03 ainda aberta
  assert.equal(C.sequenciaMeta(h, '2026-03-16', 3), 0); // 16/03: a semana de 09/03 fechou sem meta
  assert.equal(C.sequenciaMeta([], '2026-03-16', 3), 0);
});
test('sequência: dois treinos no mesmo dia contam 1 dia; buraco quebra a sequência', () => {
  const h = [reg(SEG[0]), reg(SEG[0]), reg(SEG[1]), ...semana(2), ...semana(3)];
  assert.equal(C.semanasQueBateram(h, 3).length, 2);
  assert.equal(C.sequenciaMeta(h, '2026-03-26', 3), 2);
});
test('sequência: ignora treinos depois de hoje (histórico adicionado no futuro de uma consulta)', () => {
  assert.equal(C.sequenciaMeta([...semana(0), ...semana(1)], '2026-03-08', 3), 1);
});
test('textoSequenciaMeta', () => {
  assert.equal(C.textoSequenciaMeta(0), '');
  assert.equal(C.textoSequenciaMeta(1), '1 semana batendo a meta');
  assert.equal(C.textoSequenciaMeta(3), '3 semanas seguidas batendo a meta');
});

test('conquistas de treinos feitos: marcas e data', () => {
  const h = Array.from({ length: 12 }, (_, i) => reg(L.isoDeDiaNum(L.diaNum('2026-01-01') + i)));
  const l = C.conquistas(h, ctx);
  assert.equal(por(l, 'treinos-1').data, '2026-01-01');
  assert.equal(por(l, 'treinos-10').data, '2026-01-10');
  assert.equal(por(l, 'treinos-25').conquistada, false);
  assert.equal(por(l, 'treinos-25').faltam, 'faltam 13 treinos');
  assert.equal(por(l, 'treinos-50').fracao, 12 / 50);
});
test('conquistas de sequência: 2 semanas e o que falta', () => {
  const l = C.conquistas([...semana(0), ...semana(1)], ctx);
  assert.equal(por(l, 'semanas-2').conquistada, true);
  assert.equal(por(l, 'semanas-2').data, '2026-03-11'); // dia em que a 2ª semana bateu a meta
  assert.equal(por(l, 'semanas-4').faltam, 'faltam 2 semanas seguidas');
});
test('conquistas de sequência continuam depois de a sequência quebrar (melhor sequência)', () => {
  const l = C.conquistas([...semana(0), ...semana(1), ...semana(5)], ctx);
  assert.equal(por(l, 'semanas-2').conquistada, true);
  assert.equal(C.sequenciaMeta([...semana(0), ...semana(1), ...semana(5)], '2026-04-08', 3), 1);
});
test('conquistas de volume em toneladas', () => {
  // 100 kg x 3 séries x 10 reps = 3000 kg por treino
  const h = [reg('2026-02-01', 100), reg('2026-02-02', 100), reg('2026-02-03', 100), reg('2026-02-04', 100)];
  const l = C.conquistas(h, ctx);
  assert.equal(por(l, 'volume-1').data, '2026-02-01');
  assert.equal(por(l, 'volume-10').data, '2026-02-04');
  assert.equal(por(l, 'volume-50').faltam, 'faltam 38.000\u00a0kg');
  assert.equal(por(l, 'volume-1').faltam, '');
});
test('conquistas de recordes: primeira vez não conta; maior carga conta', () => {
  assert.equal(por(C.conquistas([reg('2026-02-01', 10)], ctx), 'recordes-1').conquistada, false);
  const l = C.conquistas([reg('2026-02-01', 10), reg('2026-02-03', 12)], ctx);
  assert.equal(por(l, 'recordes-1').data, '2026-02-03');
  assert.equal(por(l, 'recordes-10').faltam, 'faltam 9 recordes');
});
test('constância: 3 dias na semana e ficha completa', () => {
  const h = [reg(SEG[0], 10, 'a'), reg(SEG[2], 10, 'b')];
  let l = C.conquistas(h, ctx);
  assert.equal(por(l, 'constancia-3dias').conquistada, false);
  assert.equal(por(l, 'constancia-ficha').conquistada, false);
  h.push(reg(SEG[4], 10, 'c'));
  l = C.conquistas(h, ctx);
  assert.equal(por(l, 'constancia-3dias').data, SEG[4]);
  assert.equal(por(l, 'constancia-ficha').data, SEG[4]);
  // dias repetidos do mesmo treino não completam a ficha
  l = C.conquistas([reg(SEG[0], 10, 'a'), reg(SEG[1], 10, 'a'), reg(SEG[2], 10, 'a')], ctx);
  assert.equal(por(l, 'constancia-3dias').conquistada, true);
  assert.equal(por(l, 'constancia-ficha').conquistada, false);
  // semanas diferentes não somam
  l = C.conquistas([reg('2026-03-02', 10, 'a'), reg('2026-03-09', 10, 'b'), reg('2026-03-16', 10, 'c')], ctx);
  assert.equal(por(l, 'constancia-3dias').conquistada, false);
  // sem ficha: nunca ganha e não dá erro
  assert.equal(por(C.conquistas(h, { meta: 3, diasFicha: 0 }), 'constancia-ficha').conquistada, false);
});
test('força: dobrou a carga inicial de algum exercício (por nome), tempo e sem carga ignorados', () => {
  const h = [reg('2026-02-01', 20), reg('2026-02-08', 30), reg('2026-02-15', 40)];
  const l = C.conquistas(h, ctx), c = por(l, 'forca-dobro');
  assert.equal(c.conquistada, true); assert.equal(c.data, '2026-02-15'); assert.equal(c.extra, 'Supino');
  assert.equal(por(C.conquistas([reg('2026-02-01', 20), reg('2026-02-08', 39)], ctx), 'forca-dobro').conquistada, false);
  const t = { ...reg('2026-02-01', null), exercicios: [{ nome: 'Prancha', tipo: 'tempo', tempo: 30, seriesFeitas: 1, seriesTotal: 1 }] };
  const t2 = { ...reg('2026-02-08', null), exercicios: [{ nome: 'Prancha', tipo: 'tempo', tempo: 90, seriesFeitas: 1, seriesTotal: 1 }] };
  assert.equal(por(C.conquistas([t, t2], ctx), 'forca-dobro').conquistada, false);
});

test('histórico editado ou apagado: a conquista deixa de valer sem erro', () => {
  const h = Array.from({ length: 10 }, (_, i) => reg(L.isoDeDiaNum(L.diaNum('2026-01-01') + i)));
  assert.equal(por(C.conquistas(h, ctx), 'treinos-10').conquistada, true);
  assert.equal(por(C.conquistas(h.slice(1), ctx), 'treinos-10').conquistada, false);
  assert.doesNotThrow(() => C.conquistas([], ctx));
  assert.doesNotThrow(() => C.conquistas(undefined, undefined));
  assert.doesNotThrow(() => C.conquistas([{ id: 'x', data: 'lixo', exercicios: null }, { id: 'y', data: '2026-01-01' }], ctx));
  assert.equal(C.conquistas([], ctx).filter((c) => c.conquistada).length, 0);
  // muda a meta: a sequência acompanha
  const dois = [...semana(0, 2), ...semana(1, 2)];
  assert.equal(por(C.conquistas(dois, { ...ctx, meta: 3 }), 'semanas-2').conquistada, false);
  assert.equal(por(C.conquistas(dois, { ...ctx, meta: 2 }), 'semanas-2').conquistada, true);
});
test('treino adicionado no passado: data da conquista vai para o passado e nada novo vira "novo" fora de hora', () => {
  const antes = [reg('2026-02-10'), reg('2026-02-11')];
  const passado = reg('2026-01-05');
  const depois = [...antes, passado];
  assert.equal(por(C.conquistas(depois, ctx), 'treinos-1').data, '2026-01-05');
  assert.equal(por(C.conquistas(antes, ctx), 'treinos-1').data, '2026-02-10');
  assert.deepEqual(C.conquistasNovas(antes, depois, ctx).map((c) => c.id), []);
});
test('conquistasNovas: só o que o treino acabou de ganhar', () => {
  const antes = Array.from({ length: 9 }, (_, i) => reg(L.isoDeDiaNum(L.diaNum('2026-01-01') + i)));
  const novo = reg('2026-01-10');
  assert.deepEqual(C.conquistasNovas(antes, [...antes, novo], ctx).map((c) => c.id), ['treinos-10']);
  assert.deepEqual(C.conquistasNovas([], [reg('2026-01-01')], ctx).map((c) => c.id), ['treinos-1']);
  assert.deepEqual(C.conquistasNovas(antes, antes, ctx), []);
});
test('lista: todas têm ícone existente, texto e a ordem fixa; contexto do estado', () => {
  const l = C.conquistas([], ctx);
  assert.equal(l.length, 6 + 6 + 5 + 3 + 2 + 1);
  assert.equal(new Set(l.map((c) => c.id)).size, l.length);
  for (const c of l) { assert.ok(C.ICONES_CONQUISTA[c.icone], c.id); assert.ok(c.titulo && c.descricao && c.faltam, c.id); }
  const e = L.estadoDaFichaInicial({ treinos: [{ id: 'x', nome: 'X', descricao: '', exercicios: [] }, { id: 'y', nome: 'Y', descricao: '', exercicios: [] }], semana: [null, 'x', 'y', null, null, null, null] });
  const cx = C.contextoConquistas({ ...e, config: { metaSemanal: 4 } });
  assert.equal(cx.meta, 4); assert.equal(cx.diasFicha, 2); assert.ok(cx.idsFicha.has('y'));
  assert.deepEqual(C.placarConquistas(l), { ganhas: 0, total: l.length });
});
