// Sprint 17 (0.16.0): série por série no histórico, notas do treino e lista única de músculos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../app/js/logica.js';
import * as F from '../app/js/forca.js';
import * as X from '../app/js/exportar.js';
import * as B from '../app/js/biblioteca.js';
import * as MU from '../app/js/musculos.js';

const ex = (id, extra = {}) => L.normalizarExercicio({ id, nome: 'Ex ' + id, series: 3, reps: '10-12', carga: 40, descanso: 60, anim: '', ...extra });
const estadoCom = (exs) => ({ ...L.estadoVazio(), nome: 'Ana', treinos: [{ id: 't1', nome: 'Dia', descricao: '', exercicios: exs }], semana: [null, 't1', null, null, null, null, null] });
const fim = new Date('2026-12-21T10:30:00Z');
const marcar = (s, id, i, reps = 12) => L.alternarSerie(s, id, i, null, reps).sessao;
const antigo = (extra = {}) => ({ exId: 'a', nome: 'Ex a', carga: 42.5, seriesFeitas: 3, seriesTotal: 3, reps: '10-12', ...extra });
const linhas = (historico) => X.linhasHistorico({ historico });

// ---------- marcar e ajustar ----------
test('marcar guarda a carga daquele momento; trocar a carga depois não muda a série já feita; desmarcar limpa', () => {
  let s = L.iniciarSessao(estadoCom([ex('a')]).treinos[0]);
  s = marcar(L.definirCarga(s, 'a', 40), 'a', 0); s = marcar(L.definirCarga(s, 'a', '35,5'), 'a', 1, 8);
  assert.deepEqual(L.seriesDaSessao(s, ex('a')), [{ i: 0, carga: 40, reps: 12 }, { i: 1, carga: 35.5, reps: 8 }]);
  s = marcar(s, 'a', 0); assert.equal(s.porSerie.a[0], null); assert.equal(L.seriesDaSessao(s, ex('a')).length, 1);
});
test('série marcada sem carga recebe a carga escolhida logo depois; as que já tinham ficam', () => {
  let s = L.iniciarSessao(estadoCom([ex('a', { carga: null })]).treinos[0]);
  s = L.definirCarga(marcar(s, 'a', 0), 'a', 30); assert.equal(s.porSerie.a[0].carga, 30);
  s = L.definirCarga(s, 'a', 50); assert.equal(s.porSerie.a[0].carga, 30);
  s = L.definirCarga(s, 'a', ''); assert.equal(s.porSerie.a[0].carga, 30);
});
test('ajustarSerie corrige só série marcada e limpa valores estranhos', () => {
  let s = marcar(L.iniciarSessao(estadoCom([ex('a')]).treinos[0]), 'a', 0);
  s = L.ajustarSerie(s, 'a', 0, { carga: 42.5, reps: 9 }); assert.deepEqual(s.porSerie.a[0], { carga: 42.5, reps: 9 });
  assert.equal(L.ajustarSerie(s, 'a', 2, { carga: 1, reps: 1 }), s, 'não marcada');
  assert.deepEqual(L.ajustarSerie(s, 'a', 0, { carga: 'x', reps: -3 }).porSerie.a[0], { carga: null, reps: 0 });
});
test('exercício por tempo não ganha série por série', () => {
  const p = ex('p', { tipo: 'tempo', tempo: 30, carga: null });
  let e = estadoCom([p]); let s = L.alternarSerie(L.iniciarSessao(e.treinos[0]), 'p', 0, 33).sessao;
  assert.deepEqual(L.seriesDaSessao(s, p), []);
  const reg = L.concluirSessao({ ...e, sessao: s }, fim).historico[0].exercicios[0];
  assert.equal('porSerie' in reg, false); assert.deepEqual(reg.tempos, [33]); assert.deepEqual(L.seriesDoExercicio(reg), []);
});

// ---------- concluir ----------
test('concluir: porSerie com as feitas em ordem, carga = maior, ficha com a última escolhida, aquecimento contado', () => {
  const e = estadoCom([ex('a', { aquecimento: 2, nota: 'banco 3' })]);
  let s = L.alternarAquecimento(L.iniciarSessao(e.treinos[0]), 'a', 0).sessao;
  s = marcar(L.definirCarga(s, 'a', 40), 'a', 0); s = marcar(L.definirCarga(s, 'a', 45), 'a', 1, 10); s = marcar(L.definirCarga(s, 'a', 35), 'a', 2, 8);
  const f = L.concluirSessao({ ...e, sessao: s }, fim), reg = f.historico[0].exercicios[0];
  assert.deepEqual(reg.porSerie, [{ carga: 40, reps: 12 }, { carga: 45, reps: 10 }, { carga: 35, reps: 8 }]);
  assert.equal(reg.carga, 45); assert.equal(reg.seriesFeitas, 3); assert.equal(reg.aquecFeitas, 1); assert.equal(reg.nota, 'banco 3');
  assert.equal(f.treinos[0].exercicios[0].carga, 35, 'a ficha fica com a última carga escolhida, como antes');
  assert.equal(L.volumeTotal(f.historico[0]), 40 * 12 + 45 * 10 + 35 * 8);
  assert.equal(F.forcaDoExercicio(reg), 60, 'melhor série: 45 × 10');
  assert.equal(L.textoDoRegistro(reg), '3/3 séries · 40 × 12 · 45 × 10 · 35 × 8');
});
test('treino começado numa versão antiga (sessão sem porSerie) conclui com a carga escolhida e as reps da ficha', () => {
  const e = estadoCom([ex('a')]); const { porSerie: _x, ...s } = L.iniciarSessao(e.treinos[0]);
  s.feitas = { a: [true, true, false] }; s.cargas = { a: 50 };
  const reg = L.concluirSessao({ ...e, sessao: s }, fim).historico[0].exercicios[0];
  assert.deepEqual(reg.porSerie, [{ carga: 50, reps: 12 }, { carga: 50, reps: 12 }]); assert.equal(reg.carga, 50);
});
test('trocar exercício hoje: séries e carga são do novo, sem a nota do exercício da ficha', () => {
  const e = estadoCom([ex('a', { nota: 'banco 3' })]);
  let s = L.trocarExercicioHoje(L.iniciarSessao(e.treinos[0]), 'a', { nome: 'Voador', anim: '', tipo: 'reps', reps: '15', carga: 20 }).sessao;
  assert.deepEqual(s.porSerie.a, [null, null, null]);
  const reg = L.concluirSessao({ ...e, sessao: marcar(s, 'a', 0, 15) }, fim).historico[0].exercicios[0];
  assert.deepEqual(reg.porSerie, [{ carga: 20, reps: 15 }]); assert.equal('nota' in reg, false); assert.equal(reg.trocado, true);
});

// ---------- registro antigo não muda ----------
test('registro antigo: mesmos números de antes em volume, força, texto e planilha', () => {
  const h = [{ id: 'h', data: '2026-12-01', treinoNome: 'Dia 1', exercicios: [antigo()] }];
  assert.equal(L.volumeTotal(h[0]), 42.5 * 3 * 12); assert.equal(F.forcaDoExercicio(antigo()), 59.5);
  assert.equal(L.textoDoRegistro(antigo()), '3/3 séries · 42,5\u00a0kg');
  assert.equal(F.textoSeries(F.treinosDoExercicio(h, 'Ex a')[0]), '42,5 × 12, 42,5 × 12, 42,5 × 12');
  assert.deepEqual(linhas(h)[2], ['2026-12-01', 'Dia 1', 'Ex a', 3, '42,5', '12', '', '59,5', 'não', '', '']);
  assert.deepEqual(L.ultimaVez(h, 'Ex a'), { data: '2026-12-01', carga: 42.5, seriesFeitas: 3, seriesTotal: 3 });
  assert.equal(L.volumeTotal({ exercicios: [antigo({ carga: null })] }), 0);
});

// ---------- cálculos com séries reais ----------
test('força: usa a melhor série e ignora as de mais de 12 repetições', () => {
  const s = (porSerie) => antigo({ porSerie, seriesFeitas: porSerie.length });
  assert.equal(F.forcaDoExercicio(s([{ carga: 40, reps: 15 }, { carga: 50, reps: 6 }])), 60);
  assert.equal(F.forcaDoExercicio(s([{ carga: 40, reps: 15 }])), null); assert.equal(F.forcaDoExercicio(s([{ carga: null, reps: 10 }])), null);
});
test('sugestão de carga: só quando cumpriu tudo com a mesma carga e sem ficar abaixo do mínimo da ficha', () => {
  const u = (porSerie) => L.ultimaVez([{ id: 'h', data: '2026-12-01', exercicios: [antigo({ carga: 40, porSerie })] }], 'Ex a');
  const t = (...r) => r.map(([carga, reps]) => ({ carga, reps }));
  assert.equal(L.sugestaoCarga(u(t([40, 12], [40, 12], [40, 12]))), 42);
  assert.equal(L.sugestaoCarga(u(t([40, 12], [40, 11], [40, 10]))), 42, 'dentro da faixa 10-12');
  assert.equal(L.sugestaoCarga(u(t([40, 12], [40, 10], [40, 8]))), null, 'abaixo de 10');
  assert.equal(L.sugestaoCarga(u(t([40, 12], [40, 12], [35, 12]))), null, 'baixou a carga');
  assert.equal(u(t([40, 12], [40, 12], [35, 12])).series.length, 3); assert.equal('series' in u(t([40, 12], [40, 12])), false);
});
test('resumoSeries: iguais juntas, diferentes uma a uma, sem carga ou sem reps', () => {
  const s = (carga, reps) => ({ carga, reps });
  assert.equal(L.resumoSeries([]), ''); assert.equal(L.resumoSeries([s(40, 12)]), '1 série · 40\u00a0kg × 12');
  assert.equal(L.resumoSeries([s(42.5, 12), s(42.5, 12)]), '2 séries · 42,5\u00a0kg × 12');
  assert.equal(L.resumoSeries([s(40, 12), s(35, 8)]), '40 × 12 · 35 × 8');
  assert.equal(L.resumoSeries([s(null, 12)]), '1 série · 12 reps'); assert.equal(L.resumoSeries([s(40, 0)]), '1 série · 40\u00a0kg');
});
test('planilha: aquecimento antes, com "sim" e sem carga; cada série com o que foi feito', () => {
  const l = linhas([{ id: 'h', data: '2026-12-01', treinoNome: 'Dia 1', nota: 'Rendeu', exercicios: [antigo({ aquecFeitas: 1, nota: 'banco 3', seriesFeitas: 2, porSerie: [{ carga: 40, reps: 12 }, { carga: 35, reps: 14 }] })] }]);
  assert.deepEqual(l.map((x) => x.slice(3)), [
    [1, '', '', '', '', 'sim', 'banco 3', 'Rendeu'], [1, '40', '12', '', '56', 'não', 'banco 3', 'Rendeu'], [2, '35', '14', '', '', 'não', 'banco 3', 'Rendeu']]);
  assert.ok(l.every((x) => x.length === X.COLUNAS.length));
});

// ---------- edição e treino passado ----------
const regNovo = { id: 'h', data: '2026-12-01', concluidoEm: '2026-12-01T12:00:00.000Z', nota: 'Rendeu', exercicios: [antigo({ carga: 40, nota: 'banco 3', porSerie: [{ carga: 40, reps: 12 }, { carga: 40, reps: 10 }, { carga: 35, reps: 8 }] })] };
const editar = (reg, m) => L.editarRegistro(reg, { data: '2026-12-01', exercicios: [m] }, fim, '2026-12-22');
test('editar: sem mexer nada muda; carga geral vale para todas; menos séries corta do fim; mais séries repete a última; notas ficam', () => {
  const igual = editar(regNovo, { seriesFeitas: 3, carga: '40' }); assert.deepEqual(igual.exercicios[0], regNovo.exercicios[0]); assert.equal(igual.nota, 'Rendeu');
  assert.deepEqual(editar(regNovo, { seriesFeitas: 3, carga: '50' }).exercicios[0].porSerie.map((s) => [s.carga, s.reps]), [[50, 12], [50, 10], [50, 8]]);
  const menos = editar(regNovo, { seriesFeitas: 1, carga: '40' }).exercicios[0]; assert.deepEqual(menos.porSerie, [{ carga: 40, reps: 12 }]); assert.equal(menos.seriesFeitas, 1);
  assert.deepEqual(editar({ ...regNovo, exercicios: [menos].map((x) => ({ ...x, seriesTotal: 3 })) }, { seriesFeitas: 3 }).exercicios[0].porSerie.length, 3);
});
test('editar série por série: grava as informadas e a carga vira a maior; registro antigo só ganha porSerie se for informado', () => {
  const x = editar(regNovo, { seriesFeitas: 2, carga: '40', porSerie: [{ carga: 40, reps: 12 }, { carga: 47.5, reps: 6 }] }).exercicios[0];
  assert.equal(x.carga, 47.5); assert.equal(x.porSerie.length, 2);
  const velho = { ...regNovo, exercicios: [antigo()] };
  const a = editar(velho, { seriesFeitas: 2, carga: '45' }).exercicios[0]; assert.equal('porSerie' in a, false); assert.equal(a.carga, 45);
  assert.equal(editar(velho, { seriesFeitas: 3, carga: '42.5', porSerie: [{ carga: 42.5, reps: 12 }, { carga: 42.5, reps: 11 }, { carga: 42.5, reps: 9 }] }).exercicios[0].porSerie[2].reps, 9);
});
test('treino passado: com série por série opcional', () => {
  const t = estadoCom([ex('a'), ex('b')]).treinos[0];
  const r = L.registroPassado(t, { data: '2026-12-10', marcas: [{ exId: 'a', seriesFeitas: 2, carga: '40' }, { exId: 'b', seriesFeitas: 2, carga: '40', porSerie: [{ carga: 40, reps: 12 }, { carga: 45, reps: 8 }] }] }, fim, '2026-12-22');
  assert.equal('porSerie' in r.exercicios[0], false); assert.equal(r.exercicios[1].carga, 45); assert.equal(r.exercicios[1].porSerie.length, 2);
});

// ---------- notas ----------
test('nota do treino: limpa espaços, limita, apaga com vazio e não mexe nos outros treinos', () => {
  const h = [{ id: '1', data: '2026-12-01', exercicios: [] }, { id: '2', data: '2026-12-02', exercicios: [], nota: 'velha' }];
  const n = L.anotarTreino(h, '1', '  Dormi mal,\n mas  rendeu '); assert.equal(n[0].nota, 'Dormi mal, mas rendeu'); assert.equal(n[1], h[1]);
  assert.equal(L.anotarTreino(h, '1', 'x'.repeat(500))[0].nota.length, L.NOTA_TREINO_MAX); assert.equal('nota' in L.anotarTreino(h, '2', '   ')[1], false);
});
test('nota não vai na imagem de compartilhar', () => {
  assert.equal(JSON.stringify(L.dadosImagemTreino(regNovo, [regNovo], 'Ana')).match(/Rendeu|banco 3/), null);
});
test('últimos treinos: cada dia com a nota daquele dia', () => {
  const h = [regNovo, { id: 'v', data: '2026-11-01', exercicios: [antigo()] }];
  assert.deepEqual(F.detalheExercicio(h, 'Ex a', 'tudo', '2026-12-22').ultimos.map((t) => [t.texto, t.nota]), [['40 × 12, 40 × 10, 35 × 8', 'banco 3'], ['42,5 × 12, 42,5 × 12, 42,5 × 12', '']]);
});

// ---------- backup ----------
test('backup no meio do treino: ida e volta mantém porSerie, notas e aquecimento; esquema continua 3', () => {
  const e = { ...estadoCom([ex('a', { aquecimento: 1 })]), historico: [regNovo] };
  e.sessao = L.ajustarSerie(marcar(L.iniciarSessao(e.treinos[0]), 'a', 0), 'a', 0, { carga: 42.5, reps: 9 });
  const v = L.importar(L.exportar(e));
  assert.equal(v.versao, 3); assert.deepEqual(v.historico, e.historico); assert.deepEqual(v.sessao.porSerie, { a: [{ carga: 42.5, reps: 9 }, null, null] });
  assert.deepEqual(L.concluirSessao(v, fim).historico[0].exercicios[0].porSerie, [{ carga: 42.5, reps: 9 }]);
});
test('sessão com porSerie de série não marcada ou corrompida é limpa ao abrir', () => {
  const e = estadoCom([ex('a')]); e.sessao = { ...marcar(L.iniciarSessao(e.treinos[0]), 'a', 0), porSerie: { a: [{ carga: 'abc', reps: 'x' }, { carga: 9, reps: 9 }] } };
  assert.deepEqual(L.importar(L.exportar(e)).sessao.porSerie.a, [{ carga: null, reps: 0 }, null, null]);
});

// ---------- lista única de músculos ----------
test('grupos.json é a única fonte: o catálogo não traz grupo, todo item tem principal conhecido e o filtro usa os secundários', () => {
  const ler = (c) => JSON.parse(readFileSync(new URL(c, import.meta.url), 'utf8'));
  const bruto = ler('../app/dados/biblioteca.json').exercicios, dados = ler('../app/dados/grupos.json'), cat = B.comGrupos(bruto, dados);
  assert.ok(bruto.every((e) => !('grupo' in e)));
  for (const e of cat) { assert.ok(dados.grupos.includes(e.grupo[0]), e.id); assert.equal(e.grupo[0], MU.gruposDoExercicio(e, dados).principal); }
  for (const e of cat.filter((x) => x.animMasc)) assert.deepEqual(MU.gruposDoExercicio({ anim: e.animMasc }, dados), MU.gruposDoExercicio({ anim: e.anim }, dados), e.id);
  assert.ok(B.filtrarBiblioteca(cat, { grupo: 'Posterior' }).some((e) => e.id === 'elevacao-pelvica'));
  const sem = B.comGrupos(bruto, null); assert.equal(sem.length, bruto.length); assert.deepEqual(B.gruposUsados(sem, undefined), []); assert.equal(B.filtrarBiblioteca(sem, { busca: 'prancha' }).length, 1);
});
