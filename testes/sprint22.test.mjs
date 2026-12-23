// Sprint 22 (0.21.0): treino guiado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/js/logica.js';
import * as G from '../app/js/guiado.js';

const ex = (id, extra = {}) => L.normalizarExercicio({ id, nome: 'Ex ' + id, series: 2, reps: '10-12', carga: 40, descanso: 60, anim: '', ...extra });
const comecar = (l) => L.iniciarSessao({ id: 't', exercicios: l });
/** Faz o treino inteiro seguindo o guia; devolve a sequência ("a1", "~a1" = aquecimento) e os descansos. */
function fazerTudo(l, pulados = new Set()) {
  let s = comecar(l); const ordem = [], descansos = [];
  for (let k = 0; k < 100; k++) {
    const p = G.proximoPasso(l, s, pulados); if (!p.ex) return { s, ordem, descansos, fim: p };
    s = p.tipo === 'aquecimento' ? L.alternarAquecimento(s, p.ex.id, p.i).sessao : L.alternarSerie(s, p.ex.id, p.i, null, 12).sessao;
    ordem.push((p.tipo === 'aquecimento' ? '~' : '') + p.ex.id + p.n); descansos.push(G.descansoDoPasso(l, s, p, pulados));
  }
  throw new Error('não terminou');
}

test('ordem da ficha, aquecimento antes, e o descanso certo em cada passagem', () => {
  const r = fazerTudo([ex('a', { aquecimento: 2, descanso: 90 }), ex('b')]);
  assert.deepEqual(r.ordem, ['~a1', '~a2', 'a1', 'a2', 'b1', 'b2']); assert.deepEqual(r.descansos, [45, 45, 90, 90, 60, 0]); assert.equal(r.fim.tipo, 'fim'); assert.deepEqual(L.progresso(r.s), { feitas: 4, total: 4 });
});
test('supersérie alterna A1 e A2, sem descanso entre eles, mesmo com número de séries diferente', () => {
  const r = fazerTudo([ex('a', { superserie: true, series: 3 }), ex('b', { descanso: 50 }), ex('c', { series: 1 })]);
  assert.deepEqual(r.ordem, ['a1', 'b1', 'a2', 'b2', 'a3', 'c1']); assert.deepEqual(r.descansos, [0, 50, 0, 50, 60, 0]);
});
test('fazer depois: pula o exercício, avisa no fim o que falta e volta a ele', () => {
  const l = [ex('a'), ex('b')], pulados = new Set(['a']), r = fazerTudo(l, pulados);
  assert.deepEqual(r.ordem, ['b1', 'b2']); assert.equal(r.fim.tipo, 'pulados'); assert.deepEqual(r.fim.lista.map((e) => e.id), ['a']); assert.equal(r.descansos.at(-1), 0);
  pulados.delete('a'); assert.equal(G.proximoPasso(l, r.s, pulados).ex.id, 'a');
});
test('mistura com a tela comum: séries já marcadas são respeitadas e o aquecimento esquecido não volta', () => {
  const l = [ex('a', { aquecimento: 1, series: 3 })]; const s = L.alternarSerie(comecar(l), 'a', 1, null, 12).sessao, p = G.proximoPasso(l, s);
  assert.deepEqual([p.tipo, p.i, p.n, p.total], ['serie', 0, 2, 3]);
});
test('textos: título, alvo, a seguir e repetições sugeridas', () => {
  const a = ex('a', { aquecimento: 2 }), p = ex('p', { tipo: 'tempo', tempo: 30 }); let s = comecar([a, p]);
  const w = G.proximoPasso([a, p], s); assert.equal(G.tituloDoPasso(w), 'Aquecimento 1 de 2'); assert.equal(G.alvoDoPasso(w, 40), '16\u00a0kg, leve'); assert.equal(G.alvoDoPasso(w, null), 'Carga leve');
  const serie = { tipo: 'serie', ex: a, i: 0, n: 1, total: 2 }; assert.equal(G.alvoDoPasso(serie), '10-12 repetições'); assert.equal(G.alvoDoPasso({ ...serie, ex: p }), '30 s'); assert.equal(G.alvoDoPasso({ ...serie, ex: ex('q', { reps: '10 por perna' }) }), '10 por perna');
  assert.equal(G.textoASeguir(serie, 42.5), 'Ex a · Série 1 de 2 · 42,5\u00a0kg'); assert.equal(G.textoASeguir({ tipo: 'fim' }), 'Fim do treino');
  assert.equal(G.repsSugeridas(s, a), 12); s = L.alternarSerie(s, 'a', 0, null, 9).sessao; assert.equal(G.repsSugeridas(s, a), 9);
  assert.deepEqual(G.resumoGuiado([a, p], s, L.seriesDaSessao), [{ nome: 'Ex a', completo: false, texto: '1 série · 40\u00a0kg × 9' }, { nome: 'Ex p', completo: false, texto: 'não feito' }]);
});
test('treino vazio termina na hora', () => { assert.equal(G.proximoPasso([], comecar([])).tipo, 'fim'); });

test('proximaSerie: segue no exercício aberto; acabou, vai ao seguinte que falta e dá a volta', () => {
  const ex = [{ id: 'a', nome: 'A' }, { id: 'b', nome: 'B' }, { id: 'c', nome: 'C' }];
  const s = { feitas: { a: [true, false], b: [true, true], c: [false, false, false] } };
  assert.deepEqual(G.proximaSerie(ex, s, 'a'), { tipo: 'serie', ex: ex[0], i: 1, n: 2, total: 2 });
  assert.equal(G.proximaSerie(ex, s, 'b').ex.id, 'c');
  assert.equal(G.proximaSerie(ex, { feitas: { ...s.feitas, c: [true] } }, 'c').ex.id, 'a');
  assert.equal(G.proximaSerie(ex, s, null).ex.id, 'a');
  assert.deepEqual(G.proximaSerie(ex, { feitas: { a: [true], b: [true], c: [true] } }, 'a'), { tipo: 'fim' });
});
