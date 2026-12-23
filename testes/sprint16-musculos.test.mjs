import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as M from '../app/js/musculos.js';

const lerJson = (c) => JSON.parse(readFileSync(new URL(c, import.meta.url), 'utf8'));
const dados = lerJson('../app/dados/grupos.json');
const ex = (nome, anim, feitas, carga = null, reps = '10', extra = {}) => ({ exId: nome, nome, anim, seriesFeitas: feitas, seriesTotal: feitas, reps, carga, ...extra });
const reg = (id, data, exercicios, extra = {}) => ({ id, data, concluidoEm: data + 'T10:00:00.000Z', treinoId: 't', treinoNome: 'Dia', exercicios, ...extra });

test('grupos.json: todas as animações das fichas e das listas têm grupo, e os grupos são os 10 combinados', () => {
  assert.deepEqual(dados.grupos, ['Peito', 'Costas', 'Ombro', 'Bíceps', 'Tríceps', 'Quadríceps', 'Posterior', 'Glúteo', 'Panturrilha', 'Abdome']);
  for (const f of ['ficha-inicial', 'ficha-masculina']) for (const t of lerJson(`../app/dados/${f}.json`).treinos) for (const e of t.exercicios) {
    const g = M.gruposDoExercicio(e, dados);
    assert.ok(dados.exercicios[e.anim], `${e.nome} (${e.anim}) sem entrada em grupos.json`);
    assert.ok(dados.grupos.includes(g.principal), e.nome);
    for (const s of g.secundarios) assert.ok(dados.grupos.includes(s));
  }
  for (const v of Object.values(dados.exercicios)) { assert.ok(dados.grupos.includes(v.p)); for (const s of v.s || []) assert.ok(dados.grupos.includes(s)); }
  for (const [g] of dados.palavras) assert.ok(dados.grupos.includes(g));
});

test('exercício sem anim: adivinha pelo nome (sem acento, maiúsculas)', () => {
  const g = (nome) => M.gruposDoExercicio({ nome }, dados).principal;
  assert.equal(g('Supino reto'), 'Peito');
  assert.equal(g('ROSCA direta'), 'Bíceps');
  assert.equal(g('Agachamento livre'), 'Quadríceps');
  assert.equal(g('Leg press horizontal'), 'Quadríceps');
  assert.equal(g('Mesa flexora'), 'Posterior');
  assert.equal(g('Tríceps testa'), 'Tríceps');
  assert.equal(g('Rosca tríceps na polia'), 'Tríceps');
  assert.equal(g('Elevação pélvica'), 'Glúteo');
  assert.equal(g('Desenvolvimento militar'), 'Ombro');
  assert.equal(g('Crucifixo invertido'), 'Ombro');
  assert.equal(g('Remada curvada'), 'Costas');
  assert.equal(g('Gêmeos no leg'), 'Panturrilha');
  assert.equal(g('Abdominal infra'), 'Abdome');
  assert.equal(g('Corrida na esteira'), M.OUTROS);
  assert.equal(M.gruposDoExercicio({ nome: '' }, dados).principal, M.OUTROS);
  assert.equal(M.gruposDoExercicio({ nome: 'Qualquer', anim: 'nao-existe' }, dados).principal, M.OUTROS);
});

test('anim conhecido manda mais que o nome (nome editado pela pessoa)', () => {
  assert.equal(M.gruposDoExercicio({ nome: 'Meu exercício', anim: 'puxada-frontal' }, dados).principal, 'Costas');
});

test('secundário conta meia série; principal conta inteira', () => {
  const r = M.seriesPorGrupo([reg('a', '2026-12-21', [ex('Supino na máquina', 'supino-maquina', 3)])], dados);
  assert.equal(r.Peito.series, 3);
  assert.equal(r['Tríceps'].series, 1.5);
  assert.equal(r.Ombro.series, 1.5);
  assert.deepEqual(r.Peito.exercicios, [{ nome: 'Supino na máquina', series: 3 }]);
});

test('exercício por tempo (prancha) conta como série; supersérie conta cada exercício uma vez', () => {
  const r = M.seriesPorGrupo([reg('a', '2026-12-21', [
    ex('Prancha', 'prancha', 3, null, '30 s', { tipo: 'tempo', tempo: 45, tempos: [45, 40, 30] }),
    ex('Rosca', 'masc/rosca-martelo', 3), ex('Tríceps polia', 'triceps-polia', 3)])], dados);
  assert.equal(r.Abdome.series, 3);
  assert.equal(r['Bíceps'].series, 3);
  assert.equal(r['Tríceps'].series, 3);
});

test('aquecimento não conta, nem campos de aquecimento no registro, nem séries zeradas ou inválidas', () => {
  const e = ex('Supino na máquina', 'supino-maquina', 2, null, '10', { aquecimento: 3, seriesAquecimento: 3, aquec: [true, true, true] });
  const r = M.seriesPorGrupo([reg('a', '2026-12-21', [e, ex('Prancha', 'prancha', 0), ex('X', 'prancha', NaN), ex('Y', 'prancha', -2)])], dados);
  assert.equal(r.Peito.series, 2);
  assert.equal(r.Abdome, undefined);
});

test('semana: segunda a domingo, compara com a anterior, domingo e segunda ficam na semana certa', () => {
  assert.deepEqual(M.limitesDaSemana('2026-12-27'), { ini: '2026-12-21', fim: '2026-12-27' }); // domingo
  assert.deepEqual(M.limitesDaSemana('2026-12-21'), { ini: '2026-12-21', fim: '2026-12-27' }); // segunda
  const hist = [
    reg('d', '2026-12-27', [ex('Leg press 45°', 'leg-press-45', 4)]), // domingo desta semana
    reg('c', '2026-12-21', [ex('Cadeira extensora', 'cadeira-extensora', 3)]), // segunda
    reg('b', '2026-12-20', [ex('Cadeira extensora', 'cadeira-extensora', 5)]), // domingo passado
    reg('a', '2026-12-14', [ex('Supino na máquina', 'supino-maquina', 3)]), // segunda passada
    reg('z', '2026-12-13', [ex('Supino na máquina', 'supino-maquina', 9)]), // fora das duas
  ];
  const s = M.musculosDaSemana(hist, '2026-12-23', dados);
  assert.equal(s.vazia, false);
  const q = s.grupos.find((g) => g.grupo === 'Quadríceps');
  assert.equal(q.series, 7); assert.equal(q.anterior, 5);
  assert.deepEqual(q.exercicios.map((x) => x.nome), ['Leg press 45°', 'Cadeira extensora']);
  const p = s.grupos.find((g) => g.grupo === 'Peito');
  assert.equal(p.series, 0); assert.equal(p.anterior, 3);
  assert.equal(s.grupos.find((g) => g.grupo === 'Glúteo').series, 2); // secundário do leg press: 4 × 0,5
  assert.equal(s.maximo, 7);
  assert.deepEqual(s.grupos.map((g) => g.grupo).slice(0, 2), ['Peito', 'Ombro']); // ordem de grupos.json
});

test('semana vazia (ou só com a anterior) é "vazia"; histórico vazio não quebra', () => {
  assert.equal(M.musculosDaSemana([], '2026-12-23', dados).vazia, true);
  const s = M.musculosDaSemana([reg('a', '2026-12-15', [ex('Prancha', 'prancha', 3)])], '2026-12-23', dados);
  assert.equal(s.vazia, true); assert.equal(s.grupos[0].anterior, 3);
});

test('treino editado (séries mudaram) ou adicionado depois (data passada, fora de ordem) entra pela data', () => {
  const hist = [reg('novo', '2026-12-22', [ex('Prancha', 'prancha', 3)]), reg('adicionado-depois', '2026-12-15', [ex('Prancha', 'prancha', 2)], { concluidoEm: '2026-12-22T09:00:00.000Z' })];
  let s = M.musculosDaSemana(hist, '2026-12-22', dados);
  assert.equal(s.grupos[0].series, 3); assert.equal(s.grupos[0].anterior, 2);
  hist[0].exercicios[0].seriesFeitas = 4; // editado
  s = M.musculosDaSemana(hist, '2026-12-22', dados);
  assert.equal(s.grupos[0].series, 4);
});

test('exercício sem grupo vai para Outros, por último', () => {
  const s = M.musculosDaSemana([reg('a', '2026-12-22', [ex('Corrida', undefined, 1), ex('Prancha', 'prancha', 3)])], '2026-12-22', dados);
  assert.deepEqual(s.grupos.map((g) => g.grupo), ['Abdome', 'Outros']);
});

test('mês: treinos, séries, volume, recordes e diferença para o mês anterior', () => {
  const hist = [
    reg('n1', '2026-11-05', [ex('Supino na máquina', 'supino-maquina', 3, 40, '10')]),
    reg('n2', '2026-11-12', [ex('Supino na máquina', 'supino-maquina', 3, 40, '10')]),
    reg('d1', '2026-12-03', [ex('Supino na máquina', 'supino-maquina', 3, 45, '10-12'), ex('Prancha', 'prancha', 2)]), // recorde (45 > 40); volume 45×3×12
    reg('d2', '2026-12-31', [ex('Supino na máquina', 'supino-maquina', 4, 50, '10')]), // 31 de dezembro conta; recorde
  ];
  const r = M.resumoDoMes(hist, 2026, 11);
  assert.equal(r.nome, 'Dezembro 2026');
  assert.equal(r.treinos.valor, 2); assert.equal(r.treinos.anterior, 2); assert.equal(r.treinos.sentido, 'igual');
  assert.equal(r.series.valor, 9); assert.equal(r.series.dif, 3); assert.equal(r.series.sentido, 'subiu');
  assert.equal(r.volume.valor, 45 * 3 * 12 + 50 * 4 * 10); assert.equal(r.volume.anterior, 2 * 40 * 3 * 10);
  assert.equal(r.recordes.valor, 2); assert.equal(r.recordes.anterior, 0); // em novembro 40 = 40 não é recorde
  assert.equal(r.vazio, false); assert.equal(r.temAnterior, true);
});

test('mês: janeiro compara com dezembro do ano anterior; mês vazio; queda', () => {
  const hist = [reg('a', '2025-12-10', [ex('Prancha', 'prancha', 5)]), reg('b', '2026-01-10', [ex('Prancha', 'prancha', 2)])];
  const r = M.resumoDoMes(hist, 2026, 0);
  assert.equal(r.series.dif, -3); assert.equal(r.series.sentido, 'caiu');
  const v = M.resumoDoMes(hist, 2026, 5);
  assert.equal(v.vazio, true); assert.equal(v.treinos.valor, 0);
  assert.equal(M.resumoDoMes([], 2026, 11).temAnterior, false);
});

test('limites dos meses: do mais antigo com treino até hoje', () => {
  assert.deepEqual(M.limitesDeMeses([], '2026-12-22'), { min: { ano: 2026, mes: 11 }, max: { ano: 2026, mes: 11 } });
  const l = M.limitesDeMeses([reg('a', '2026-08-30', []), reg('b', '2026-12-01', [])], '2026-12-22');
  assert.deepEqual(l.min, { ano: 2026, mes: 7 }); assert.deepEqual(l.max, { ano: 2026, mes: 11 });
});

test('formatação pt-BR: toneladas com vírgula a partir de 1.000 kg, séries com vírgula, diferenças com sinal', () => {
  assert.equal(M.formatarVolumeMes(850), '850\u00a0kg');
  assert.equal(M.formatarVolumeMes(0), '0\u00a0kg');
  assert.equal(M.formatarVolumeMes(1000), '1,0\u00a0t');
  assert.equal(M.formatarVolumeMes(12440), '12,4\u00a0t');
  assert.equal(M.formatarVolumeMes(999.4), '999\u00a0kg');
  assert.equal(M.formatarSeriesGrupo(7.5), '7,5'); assert.equal(M.formatarSeriesGrupo(8), '8');
  assert.equal(M.textoDif(3), '+3'); assert.equal(M.textoDif(-1.5), '−1,5'); assert.equal(M.textoDif(0), 'igual');
  assert.equal(M.textoDif(-2500, 'volume'), '−2,5\u00a0t');
});

test('arquivos novos existem e estão no cache offline', () => {
  assert.ok(existsSync(new URL('../app/js/musculos.js', import.meta.url)));
  const sw = readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /js\/musculos\.js/); assert.match(sw, /dados\/grupos\.json/);
});

test('mesesParaEscolher: anos do mais novo ao mais antigo, contagem e limites', () => {
  const a = M.mesesParaEscolher([{ data: '2025-11-03' }, { data: '2025-11-20' }, { data: '2026-02-01' }], '2026-03-10');
  assert.deepEqual(a.map((x) => x.ano), [2026, 2025]); assert.equal(a[0].meses.length, 12);
  assert.deepEqual(a[1].meses[10], { mes: 10, treinos: 2, pode: true }); assert.equal(a[1].meses[9].pode, false, 'antes do primeiro treino');
  assert.deepEqual(a[0].meses[2], { mes: 2, treinos: 0, pode: true }); assert.equal(a[0].meses[3].pode, false, 'mês que ainda não chegou');
  assert.deepEqual(M.mesesParaEscolher([], '2026-03-10').map((x) => x.meses.filter((m) => m.pode).length), [1]);
});
