// Sprint 24 (0.23.0): análises.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as AN from '../app/js/analises.js';

const dados = JSON.parse(readFileSync(new URL('../app/dados/grupos.json', import.meta.url), 'utf8'));
const reg = (id, data, exs = [['Leg press 45°', 'leg-press-45', 40, 3]], extra = {}) => ({ id, data, treinoNome: 'Dia 1', concluidoEm: data + 'T12:00:00.000Z', exercicios: exs.map(([nome, anim, carga, n]) => ({ nome, anim, carga, seriesFeitas: n, seriesTotal: n, reps: '10' })), ...extra });
const HOJE = '2026-12-23'; // quarta

test('últimas semanas: 12, de segunda a domingo, com a atual no fim', () => {
  const l = AN.ultimasSemanas([reg('a', '2026-12-21'), reg('b', '2026-12-20'), reg('c', '2026-12-14'), reg('d', '2026-01-01')], HOJE);
  assert.equal(l.length, 12); assert.deepEqual([l[11].ini, l[11].fim, l[11].atual, l[11].treinos], ['2026-12-21', '2026-12-27', true, 1]); assert.deepEqual([l[10].treinos, l[10].series, l[10].volume], [2, 6, 2400]); assert.equal(l[0].ini, '2026-10-05'); assert.equal(l.slice(0, 10).every((s) => s.treinos === 0), true);
});
test('equilíbrio: média das 4 semanas completas, sem a atual, contra as 4 anteriores; diz o menos treinado', () => {
  const h = [reg('hoje', '2026-12-22', [['Supino', 'supino-maquina', 40, 99]]), ...['2026-12-15', '2026-12-08', '2026-12-01', '2026-11-24'].map((d, i) => reg('n' + i, d, [['Leg', 'leg-press-45', 40, 4], ['Rosca', '', 10, 2]])), reg('v', '2026-11-10', [['Leg', 'leg-press-45', 40, 8]])];
  const e = AN.equilibrio(h, HOJE, dados), q = e.grupos.find((g) => g.grupo === 'Quadríceps'); assert.deepEqual([q.media, q.antes], [4, 2]); assert.equal(e.grupos.some((g) => g.grupo === 'Peito'), false, 'a semana atual não conta'); assert.equal(e.menos, 'Bíceps'); assert.equal(e.vazio, false);
  assert.equal(AN.equilibrio([], HOJE, dados).vazio, true);
});
test('mapa do ano: cada dia do ano uma vez, níveis pelo volume e dias futuros marcados', () => {
  const h = ['01', '02', '03', '04', '05', '06', '07', '08'].map((d, i) => reg('m' + i, '2026-03-' + d, [['Leg', 'leg-press-45', 10 * (i + 1), 3]])); h.push(reg('x', '2026-12-31'), reg('y', '2025-03-01'), reg('z', '2026-05-01', [['Prancha', 'prancha', null, 3]]));
  const m = AN.mapaDoAno(h, 2026, HOJE), cel = m.metades.flatMap((x) => x.colunas.flat()).filter(Boolean); assert.equal(cel.length, 365); assert.equal(new Set(cel.map((c) => c.iso)).size, 365); assert.equal(m.dias, 10); assert.equal(cel.filter((c) => c.nivel > 0).length, 10);
  const n = (iso) => cel.find((c) => c.iso === iso).nivel; assert.equal(n('2026-03-01'), 1); assert.equal(n('2026-03-08'), 4); assert.equal(n('2026-05-01'), 1, 'treino sem carga aparece'); assert.equal(n('2026-04-01'), 0); assert.equal(cel.find((c) => c.iso === '2026-12-24').futuro, true); assert.ok(m.metades.every((x) => x.colunas.length <= 27 && x.colunas.every((c) => c.length === 7) && x.meses.length === 6));
  assert.equal(AN.mapaDoAno([], 2028, HOJE).metades.flatMap((x) => x.colunas.flat()).filter(Boolean).length, 366, 'bissexto');
  assert.deepEqual(AN.anosComTreino(h, HOJE), [2025, 2026]); assert.deepEqual(AN.anosComTreino([], HOJE), [2026]);
});
test('hábitos: dia preferido, duração comum e horário; treino passado sem horário só conta no dia', () => {
  const hora = (id, data, h, min) => reg(id, data, undefined, { iniciadoEm: new Date(`${data}T${h}:00:00`).toISOString(), concluidoEm: new Date(Date.parse(`${data}T${h}:00:00`) + min * 60000).toISOString() });
  const x = AN.habitos([hora('a', '2026-12-21', '19', 50), hora('b', '2026-12-14', '20', 60), hora('c', '2026-12-16', '07', 55), reg('d', '2026-12-07')]); assert.deepEqual(x.porDia, [0, 3, 0, 1, 0, 0, 0]); assert.equal(x.preferido, 'Segunda'); assert.equal(x.duracao, 3300); assert.equal(x.turno, 'Noite');
  assert.equal(AN.habitos([reg('a', '2026-12-21'), reg('b', '2026-12-22')]).preferido, null, 'empate');
  assert.deepEqual(AN.habitos([]), { porDia: [0, 0, 0, 0, 0, 0, 0], preferido: null, duracao: null, turno: null });
});
test('imagem do ano: números só daquele ano, sem nota', () => {
  const d = AN.dadosImagemAno([reg('a', '2025-12-01'), { ...reg('b', '2026-02-01', [['Leg press 45°', 'leg-press-45', 60, 3]]), nota: 'segredo' }], 2026, 'Ana'); assert.deepEqual(d.numeros.map((n) => n.valor), ['1', '3', '1,8\u00a0t', '1']); assert.equal(d.recordes[0].texto, '40 → 60\u00a0kg'); assert.equal(JSON.stringify(d).includes('segredo'), false);
});
test('topo redondo do eixo', () => { for (const [a, b] of [[0, 1], [1, 1], [7, 8], [54, 60], [12400, 15000], [100, 100], [0.4, 0.4]]) assert.ok(Math.abs(AN.topoRedondo(a) - b) < 1e-9, a + ' → ' + AN.topoRedondo(a)); });
