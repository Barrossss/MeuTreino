import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../app/js/forca.js';
import * as X from '../app/js/exportar.js';

const reg = (id, data, exs, extra = {}) => ({ id, data, concluidoEm: data + 'T10:00:00.000Z', treinoId: 't1', treinoNome: 'Dia 1', exercicios: exs, ...extra });
const ex = (o) => ({ exId: 'e1', nome: 'Supino', seriesFeitas: 3, seriesTotal: 3, reps: '12', carga: 40, ...o });

test('Epley e arredondamento de 0,5 em 0,5', () => {
  assert.equal(F.epley(40, 12), 56);          // 40 × 1,4
  assert.equal(F.epley(50, 10), 66.5);        // 66,67 -> 66,5
  assert.equal(F.epley(42.5, 8), 54);         // 53,83 -> 54
  assert.equal(F.arredondarMeio(57.74), 57.5);
  assert.equal(F.arredondarMeio(57.76), 58);
  assert.equal(F.textoForca(58), 'Força estimada: 58\u00a0kg');
  assert.equal(F.formatarKg(57.5), '57,5\u00a0kg');
});
test('mais de 12 repetições, sem carga ou por tempo não estimam', () => {
  assert.equal(F.epley(20, 13), null);
  assert.equal(F.epley(20, 15), null);
  assert.equal(F.epley(0, 10), null);
  assert.equal(F.epley(null, 10), null);
  assert.equal(F.forcaDoExercicio(ex({ reps: '15' })), null);
  assert.equal(F.forcaDoExercicio(ex({ reps: '10-12' })), 56);
  assert.equal(F.forcaDoExercicio({ nome: 'Prancha', tipo: 'tempo', tempo: 30, seriesFeitas: 3, carga: null }), null);
  assert.equal(F.forcaDoExercicio({ nome: 'Prancha', tipo: 'tempo', tempo: 30, seriesFeitas: 3, carga: 10, reps: '10' }), null);
  assert.deepEqual(F.treinosDoExercicio([reg('a', '2026-01-01', [{ nome: 'Prancha', tipo: 'tempo', tempo: 30, seriesFeitas: 1 }])], 'Prancha'), []);
});
test('evolução: um ponto por dia (melhor), períodos, marcas e últimos treinos', () => {
  const h = [
    reg('a', '2026-10-01', [ex({ carga: 30 })]), reg('b', '2026-12-01', [ex({ carga: 40 })]),
    reg('c', '2026-12-01', [ex({ carga: 45, reps: '8', seriesFeitas: 2 })], { concluidoEm: '2026-12-01T18:00:00.000Z' }),
    reg('d', '2026-12-20', [ex({ carga: 42.5, reps: '10' })]),
  ];
  const t = F.treinosDoExercicio(h, 'Supino');
  assert.equal(t.length, 4);
  assert.deepEqual(F.pontosForca(t).map((p) => p.data), ['2026-10-01', '2026-12-01', '2026-12-20']);
  assert.equal(F.pontosForca(t)[1].forca, 57); // 45 × 1,2667 = 57,0 vs 56
  assert.equal(F.filtrarPeriodo(t, '1m', '2026-12-22').length, 3);
  assert.equal(F.filtrarPeriodo(t, '3m', '2026-12-22').length, 4);
  assert.equal(F.filtrarPeriodo(t, 'tudo', '2026-12-22').length, 4);
  const m = F.melhoresMarcas(t);
  assert.deepEqual(m.carga, { valor: 45, data: '2026-12-01' });
  assert.equal(m.forca.valor, 57);
  assert.equal(m.volume.data, '2026-12-01'); // 40×3×12 = 1440 é o maior
  const u = F.ultimosTreinos(t, 2);
  assert.equal(u.length, 2); assert.equal(u[0].data, '2026-12-20'); assert.equal(u[0].nota, '', 'treino sem nota gravada não repete a da ficha (0.16.0)');
  assert.equal(F.textoSeries({ carga: 40, series: 3, reps: 12 }), '40 × 12, 40 × 12, 40 × 12');
  assert.equal(F.textoSeries({ carga: 42.5, series: 5, reps: 10 }, 4), '42,5 × 10, 42,5 × 10, 42,5 × 10, 42,5 × 10…');
  const d = F.detalheExercicio(h, 'Supino', 'tudo', '2026-12-22');
  assert.ok(d.pontos[0].x === 0 && d.pontos.at(-1).x === 1 && d.escala.ticks.length >= 3 && d.escala.min <= 42);
});
test('CSV: cabeçalho, acento, vírgula decimal, ; na nota, aspas, BOM, sem nome e peso', () => {
  const estado = {
    nome: 'Maria Secreta', peso: [{ data: '2026-12-01', kg: 63.2 }],
    treinos: [{ id: 't1', exercicios: [{ id: 'e1', nota: 'Pegada; aberta "larga"\nbanco 3' }, { id: 'e2' }] }],
    historico: [reg('a', '2026-12-20', [ex({ carga: 42.5, reps: '10-12', seriesFeitas: 2, nota: 'Pegada; aberta "larga"\nbanco 3' }), { exId: 'e2', nome: 'Prancha', tipo: 'tempo', tempo: 45, tempos: [30, 45], seriesFeitas: 2, carga: null }], { treinoNome: 'Dia 1 — Pernas', nota: 'Dormi bem; rendeu' })],
  };
  const csv = X.montarCsv(estado);
  assert.equal(csv.charCodeAt(0), 0xFEFF);
  const linhas = csv.slice(1).split('\r\n');
  assert.equal(linhas[0], 'data;dia/treino;exercício;série;carga (kg);repetições;tempo (s);força estimada;aquecimento;nota;nota do treino');
  assert.equal(linhas[1], '2026-12-20;Dia 1 — Pernas;Supino;1;42,5;12;;59,5;não;"Pegada; aberta ""larga""\nbanco 3";"Dormi bem; rendeu"'); // 42,5×1,4 = 59,5
  assert.ok(linhas[3].startsWith('2026-12-20;Dia 1 — Pernas;Prancha;1;;;30;;não;'));
  assert.ok(linhas[4].includes(';Prancha;2;;;45;;'));
  assert.ok(!csv.includes('Maria') && !csv.includes('63'));
  assert.equal(X.nomeArquivoCsv('2026-12-22'), 'meutreino-historico-2026-12-22.csv');
  assert.equal(X.campoCsv('=1+1'), "'=1+1"); assert.equal(X.campoCsv('a;b'), '"a;b"'); assert.equal(X.campoCsv(null), '');
  assert.equal(X.montarCsv({ treinos: [], historico: [] }).split('\r\n').length, 2); // só o cabeçalho
});

test('auditoria: texto começando com "-" não vira fórmula na planilha; número negativo continua número', async () => {
  const X = await import('../app/js/exportar.js');
  assert.equal(X.campoCsv('-2+3'), "'-2+3"); assert.equal(X.campoCsv('-cmd|x'), "'-cmd|x"); assert.equal(X.campoCsv('-2,5'), '-2,5'); assert.equal(X.campoCsv('-10'), '-10'); assert.equal(X.campoCsv('10-12'), '10-12'); assert.equal(X.campoCsv('-'), "'-");
});
