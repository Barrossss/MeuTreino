// Sprint 23 (0.22.0): cópias automáticas e juntar backups (a parte que é só lógica; o IndexedDB é testado em telas.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/js/logica.js';
import * as CP from '../app/js/copias.js';

const reg = (id, data, extra = {}) => ({ id, data, treinoNome: 'Dia 1', concluidoEm: data + 'T10:00:00.000Z', exercicios: [{ nome: 'Leg', carga: 40, seriesFeitas: 3 }], ...extra });
const copia = (dia, hora = '10') => ({ id: `${dia}T${hora}:00:00.000Z`, dia });

test('cópias: fica a última de cada um dos 7 dias mais recentes e uma por mês nos 3 meses anteriores', () => {
  const l = [copia('2026-12-22', '08'), copia('2026-12-22', '20'), ...['21', '20', '19', '18', '17', '16', '15', '10'].map((d) => copia('2026-12-' + d)), copia('2026-11-30'), copia('2026-11-02'), copia('2026-10-15'), copia('2026-09-01'), copia('2026-08-01')];
  const f = [...CP.copiasQueFicam(l)].map((x) => x.slice(0, 13));
  assert.deepEqual(f, ['2026-12-22T20', ...['21', '20', '19', '18', '17', '16'].map((d) => `2026-12-${d}T10`), '2026-12-15T10', '2026-11-30T10', '2026-10-15T10']); assert.equal(CP.copiasQueFicam([]).size, 0);
});
test('só vale guardar com treino feito e se algo mudou (a hora da exportação e o treino em andamento não contam)', () => {
  const e = { ...L.estadoVazio(), nome: 'Ana' }; assert.equal(CP.valeGuardar(e, null), false); e.historico = [reg('a', '2026-12-01')];
  assert.equal(CP.valeGuardar(e, null), true); const t = L.exportar(e, new Date(0)); assert.equal(CP.valeGuardar(e, t), false); assert.equal(CP.valeGuardar({ ...e, sessao: { x: 1 } }, t), false); assert.equal(CP.valeGuardar({ ...e, nome: 'Bia' }, t), true); assert.equal(CP.valeGuardar(e, '{lixo'), true);
});
test('juntar históricos: não repete (pelo id ou por dia, nome e hora), traz o que falta e respeita a edição mais nova', () => {
  const a = [reg('1', '2026-12-10'), reg('2', '2026-12-03')], b = [reg('1', '2026-12-10', { nota: 'editado lá', editadoEm: '2026-12-11' }), reg('outro-id', '2026-12-03'), reg('3', '2026-11-20'), { ...reg('x', '2026-11-01'), id: undefined }];
  const j = CP.juntarHistorico(a, b); assert.deepEqual([j.novos, j.repetidos], [2, 2]); assert.deepEqual(j.historico.map((r) => r.data), ['2026-12-10', '2026-12-03', '2026-11-20', '2026-11-01']); assert.equal(j.historico[0].nota, 'editado lá'); assert.equal(j.historico[1].id, '2'); assert.ok(j.historico[3].id);
  const denovo = CP.juntarHistorico(j.historico, b); assert.equal(denovo.novos, 0, 'juntar duas vezes não duplica'); assert.deepEqual(denovo.historico, j.historico); assert.equal(a.length, 2, 'não altera o original');
  assert.equal(CP.juntarHistorico([reg('1', '2026-12-10', { nota: 'daqui', editadoEm: '2026-12-12' })], b).historico.find((r) => r.id === '1').nota, 'daqui');
});
test('juntar backup: peso por dia, metas dos dois lados, e ficha, nome e treino em andamento continuam os daqui', () => {
  const aqui = { ...L.estadoVazio(), nome: 'Ana', treinos: [{ id: 't', nome: 'Meu', exercicios: [] }], sessao: { treinoId: 't' }, historico: [reg('1', '2026-12-10')], peso: [{ id: 'p', data: '2026-12-01', kg: 60 }], metas: { Leg: 60 } };
  const la = { ...L.estadoVazio(), nome: 'Bia', treinos: [], historico: [reg('9', '2026-12-05')], peso: [{ id: 'q', data: '2026-12-01', kg: 70 }, { id: 'r', data: '2026-11-01', kg: 62 }], metas: { Leg: 80, Supino: 30 } };
  const j = CP.juntarBackup(aqui, la); assert.equal(j.estado.nome, 'Ana'); assert.equal(j.estado.treinos, aqui.treinos); assert.equal(j.estado.sessao, aqui.sessao); assert.deepEqual(j.estado.metas, { Leg: 60, Supino: 30 }); assert.deepEqual(j.estado.peso.map((p) => [p.data, p.kg]), [['2026-11-01', 62], ['2026-12-01', 60]]); assert.deepEqual([j.novos, j.repetidos, j.pesos], [1, 0, 1]);
  assert.equal('metas' in CP.juntarBackup({ ...aqui, metas: undefined }, { ...la, metas: undefined }).estado, false); assert.ok(L.importar(L.exportar(j.estado)).historico.length === 2, 'o resultado abre de novo');
});
test('resumo dos treinos em texto', () => {
  assert.equal(CP.resumoDosTreinos([]), 'nenhum treino'); assert.equal(CP.resumoDosTreinos([reg('1', '2026-12-10')]), '1 treino, em 10/12/2026'); assert.equal(CP.resumoDosTreinos([reg('1', '2026-12-10'), reg('2', '2026-06-02')]), '2 treinos, de 02/06/2026 a 10/12/2026');
});
test('sem IndexedDB, nada quebra', async () => { const w = console.warn; console.warn = () => {}; assert.deepEqual(await CP.listarCopias(), []); assert.equal(await CP.guardarAutomatica({ estado: { historico: [1] }, texto: '{}', dia: '2026-12-01', versao: 'x' }), false); assert.equal(await CP.apagarCopias(), false); console.warn = w; });
