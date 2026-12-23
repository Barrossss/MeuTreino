// Sprint 26 (0.25.0): treinos no calendário e exercícios sem carga.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/js/logica.js';
import * as AG from '../app/js/agenda.js';

const ex = (nome) => L.normalizarExercicio({ id: nome, nome, series: 3, reps: '10-12', descanso: 60 });
const base = { nome: 'Ana Secreta', treinos: [{ id: 'a', nome: 'Dia 1', descricao: 'Perna, glúteo; e mais', exercicios: [ex('Leg press 45°')] }, { id: 'b', nome: 'Dia 2', descricao: '', exercicios: [ex('Supino')] }], semana: [null, 'a', null, 'b', 'a', null, null], historico: [] };
const quarta = new Date(2026, 11, 23, 12, 0); // quarta, 23/12/2026, meio-dia
const desdobrar = (t) => t.replace(/\r\n /g, '').split('\r\n');

test('ics: um evento semanal por dia de treino, na próxima vez que ele acontece, no horário local e com aviso', () => {
  const l = desdobrar(AG.gerarIcs(base, { hora: '19:30', aviso: 30 }, quarta)); assert.equal(l[0], 'BEGIN:VCALENDAR'); assert.equal(l.at(-2), 'END:VCALENDAR'); assert.equal(l.filter((x) => x === 'BEGIN:VEVENT').length, 3); assert.equal(l.filter((x) => x === 'END:VEVENT').length, 3);
  assert.deepEqual(l.filter((x) => x.startsWith('DTSTART')), ['DTSTART:20261228T193000', 'DTSTART:20261223T193000', 'DTSTART:20261224T193000'], 'segunda que vem, hoje às 19:30, quinta'); assert.deepEqual(l.filter((x) => x.startsWith('RRULE')), ['MO', 'WE', 'TH'].map((d) => 'RRULE:FREQ=WEEKLY;BYDAY=' + d)); assert.equal(l.filter((x) => x === 'TRIGGER:-PT30M').length, 3);
  assert.ok(desdobrar(AG.gerarIcs(base, { hora: '08:00', aviso: 0 }, quarta)).includes('DTSTART:20261230T080000'), 'horário de hoje já passou: semana que vem'); assert.ok(AG.gerarIcs(base, { hora: '08:00', aviso: 0 }, quarta).includes('TRIGGER:PT0M'));
});
test('ics: identificador fixo por dia, texto com escape, linhas de até 75 bytes, sem nome da pessoa nem carga', () => {
  const t = AG.gerarIcs(base, {}, quarta); assert.equal(new Set(t.match(/UID:\S+/g)).size, 3); assert.deepEqual(t.match(/UID:\S+/g), AG.gerarIcs(base, { hora: '06:00' }, new Date(2027, 1, 1)).match(/UID:\S+/g)); assert.ok(desdobrar(t).includes('SUMMARY:Treino: Dia 1 (Perna\\, glúteo\\; e mais)'));
  for (const x of t.split('\r\n')) assert.ok(new TextEncoder().encode(x).length <= 75, x); assert.equal(/Secreta|kg/.test(t), false); assert.equal(AG.gerarIcs({ ...base, semana: Array(7).fill(null) }), null); assert.equal(AG.escaparIcs('a\nb'), 'a\\nb');
  const longa = 'DESCRIPTION:' + 'ção '.repeat(60); assert.equal(AG.dobrarLinha(longa).replace(/\r\n /g, ''), longa); assert.equal(AG.diasComTreino(base.semana, base.treinos), 'Segunda, Quarta, Quinta'); assert.ok(AG.HORARIOS.includes('22:30') && AG.HORARIOS.length === 36);
});

const reg = (id, data, extra) => ({ id, data, treinoNome: 'D', exercicios: [{ nome: 'Abdominal', reps: '15-20', carga: null, seriesFeitas: 2, seriesTotal: 2, ...extra }] }), s = (...r) => ({ porSerie: r.map((reps) => ({ carga: null, reps })) });
test('sem carga: soma as repetições reais; registro antigo, com carga ou por tempo não entra', () => {
  assert.equal(L.repsSemCarga({ ...s(20, 15) }), 35); assert.equal(L.repsSemCarga({ seriesFeitas: 3, reps: '15', carga: null }), null, 'antigo: não sabemos as repetições'); assert.equal(L.repsSemCarga({ porSerie: [{ carga: 5, reps: 10 }] }), null); assert.equal(L.repsSemCarga({ tipo: 'tempo', tempo: 30, porSerie: [] }), null); assert.equal(L.repsSemCarga({ ...s(0, 0) }), null);
  assert.equal(L.textoDoRegistro({ seriesFeitas: 2, seriesTotal: 2, ...s(20, 15) }), '2/2 séries · 20 + 15 reps'); assert.equal(L.textoDoRegistro({ seriesFeitas: 2, seriesTotal: 2, carga: null, reps: '15' }), '2/2 séries · —');
});
test('sem carga: lista e gráfico em repetições; quem já usou carga continua só na evolução de carga', () => {
  const h = [reg('b', '2026-12-08', s(20, 18)), reg('a', '2026-12-01', s(15, 15)), { id: 'c', data: '2026-12-09', exercicios: [{ nome: 'Rosca', carga: 10, seriesFeitas: 1, porSerie: [{ carga: 10, reps: 10 }] }, { nome: 'Rosca', carga: null, seriesFeitas: 1, ...s(12) }] }];
  assert.deepEqual(L.exerciciosSemCarga(h), [{ nome: 'Abdominal', n: 2, ultimo: 38 }]); const d = L.dadosGraficoReps(h, 'Abdominal'); assert.deepEqual(d.pontos.map((p) => p.carga), [30, 38]); assert.equal(d.tipo, 'soma-reps'); assert.equal(L.formatarValor(38, 'soma-reps'), '38 reps'); assert.equal(L.formatarVariacao(8, 'soma-reps'), '+8 reps');
});
