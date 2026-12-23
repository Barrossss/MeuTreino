import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as L from '../app/js/logica.js';

const lerJson = (c) => JSON.parse(readFileSync(new URL(c, import.meta.url), 'utf8'));
const novo = () => L.estadoDaFichaInicial(lerJson('../app/dados/ficha-inicial.json'));

test('moverPara: arrastar para cima, para baixo, extremos e posições inválidas', () => {
  assert.deepEqual(L.moverPara([1, 2, 3, 4], 0, 2), [2, 3, 1, 4]);
  assert.deepEqual(L.moverPara([1, 2, 3, 4], 3, 0), [4, 1, 2, 3]);
  assert.deepEqual(L.moverPara([1, 2, 3], 1, 1), [1, 2, 3]);
  const l = [1, 2, 3];
  assert.equal(L.moverPara(l, 0, 5), l);
  assert.equal(L.moverPara(l, -1, 1), l);
  assert.deepEqual(l, [1, 2, 3], 'não altera a lista original');
});

test('duplicarTreino: cópia logo depois, com ids novos e tudo igual', () => {
  const e = novo();
  const o = e.treinos[0];
  e.treinos[0].exercicios[0].nota = 'banco 4';
  const { estado, treino } = L.duplicarTreino(e, o.id);
  assert.equal(estado.treinos.length, 4);
  assert.equal(estado.treinos[1].id, treino.id);
  assert.equal(treino.nome, `${o.nome} (cópia)`);
  assert.notEqual(treino.id, o.id);
  assert.equal(treino.exercicios.length, o.exercicios.length);
  assert.equal(treino.exercicios[0].nota, 'banco 4');
  const idsOrig = new Set(o.exercicios.map((x) => x.id));
  assert.ok(treino.exercicios.every((x) => !idsOrig.has(x.id)));
  assert.deepEqual(treino.exercicios.map(({ id, ...r }) => r), o.exercicios.map(({ id, ...r }) => r));
  assert.deepEqual(estado.semana, e.semana, 'a semana não muda');
  treino.exercicios[0].nome = 'X';
  assert.notEqual(o.exercicios[0].nome, 'X', 'cópia independente');
  assert.equal(L.duplicarTreino(e, 'nao-existe').treino, null);
});

test('criarTreino: nome sem repetir e dia vazio no fim', () => {
  const e = novo();
  const { estado, treino } = L.criarTreino(e);
  assert.equal(estado.treinos.at(-1), treino);
  assert.deepEqual(treino.exercicios, []);
  assert.equal(treino.nome, 'Treino 4');
  const { treino: t2 } = L.criarTreino(L.criarTreino(e).estado);
  assert.equal(t2.nome, 'Treino 5');
});

test('excluirTreino: histórico intacto, semana limpa, sessão limpa e nunca o último dia', () => {
  let e = novo();
  e.historico = [{ id: 'h1', data: '2026-12-01', treinoId: 'dia-1', treinoNome: 'Dia 1', exercicios: [{ nome: 'A', carga: 10, seriesFeitas: 3, seriesTotal: 3 }] }];
  e.sessao = L.iniciarSessao(e.treinos[0]);
  const r = L.excluirTreino(e, 'dia-1');
  assert.equal(r.treinos.length, 2);
  assert.equal(r.historico, e.historico);
  assert.equal(r.sessao, null);
  assert.ok(!r.semana.includes('dia-1'));
  // histórico de um dia que sumiu continua exportando/importando
  assert.equal(L.importar(L.exportar(r)).historico.length, 1);
  let u = L.excluirTreino(L.excluirTreino(r, 'dia-2'), 'dia-3');
  assert.equal(u.treinos.length, 1);
  assert.equal(L.podeExcluirTreino(u), false);
  assert.equal(L.excluirTreino(u, u.treinos[0].id), u);
});

test('animações: as 27 ids batem com a pasta de animações e com o Como fazer?', () => {
  const ids = L.ANIMACOES.map((a) => a.id).sort();
  assert.equal(ids.length, 27);
  assert.ok(L.ANIMACOES.every((a) => a.nome));
  const arquivos = readdirSync(new URL('../app/animacoes/', import.meta.url)).filter((f) => f.endsWith('.webp') && !f.startsWith('cardio-')).map((f) => f.replace('.webp', '')).sort(); // as de cardio não são exercício (testes/sprint28.test.mjs)
  assert.deepEqual(ids, arquivos);
  const chaves = Object.keys(lerJson('../app/dados/como-fazer.json'));
  assert.deepEqual(ids, chaves.filter((k) => !k.startsWith('masc/')).sort()); // as chaves 'masc/' são da ficha masculina (testes/sprint15.test.mjs)
});

test('lerDescanso: vazio vira o padrão, faixa 1 a 1800, resto recusado', () => {
  assert.equal(L.lerDescanso(''), L.DESCANSO_PADRAO);
  assert.equal(L.lerDescanso('90'), 90);
  assert.equal(L.lerDescanso(' 120 '), 120);
  for (const ruim of ['0', '1801', 'abc', '-5']) assert.equal(L.lerDescanso(ruim), null);
});

test('migração: dados da 0.7.1 e da 0.9.0 abrem sem perda (esquema continua 1)', () => {
  assert.equal(L.VERSAO_ESQUEMA, 3); // 0.13.0: esquema 3 (meta semanal e peso), com migração do 1 e do 2
  const e = novo();
  e.nome = 'Teste';
  // formato antigo (0.7.1): sem config, sem nota
  const antigo = JSON.parse(L.exportar(e));
  delete antigo.config;
  antigo.treinos.forEach((t) => t.exercicios.forEach((x) => { delete x.nota; }));
  antigo.treinos[0].exercicios[0].descanso = 90;
  antigo.treinos[0].exercicios[0].anim = 'prancha';
  const a = L.importar(JSON.stringify(antigo));
  assert.equal(a.treinos[0].exercicios[0].descanso, 90);
  assert.equal(a.treinos[0].exercicios[0].anim, 'prancha');
  assert.equal(a.treinos.length, 3);
  assert.deepEqual(a.config, { som: true, telaAcesa: true, umaMao: false, metaSemanal: 3, ficha: 'feminina' });
  // formato 0.9.0 com nota, ida e volta sem perda
  e.treinos[1].exercicios[0].nota = 'nota';
  const b = L.importar(L.exportar(e));
  assert.equal(b.treinos[1].exercicios[0].nota, 'nota');
  assert.deepEqual(b.treinos, e.treinos);
  // dia criado/duplicado também exporta e importa
  const d = L.duplicarTreino(L.criarTreino(e).estado, 'dia-1').estado;
  assert.equal(L.importar(L.exportar(d)).treinos.length, 5);
});
