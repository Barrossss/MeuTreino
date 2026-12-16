import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../app/js/logica.js';

const ficha = JSON.parse(readFileSync(new URL('../app/dados/ficha-inicial.json', import.meta.url), 'utf8'));
const novo = () => L.estadoDaFichaInicial(ficha);

test('ficha inicial: 3 treinos, 6/8/7 exercícios, sem carga', () => {
  const e = novo();
  assert.deepEqual(e.treinos.map((t) => t.exercicios.length), [6, 8, 7]);
  assert.ok(e.treinos.every((t) => t.exercicios.every((x) => x.carga === null && x.anim)));
  assert.ok(e.treinos[0].exercicios.some((x) => x.anim === 'cadeira-extensora'));
});

test('dia da semana → treino (padrão Seg D1, Ter D2, Qua D3, Qui D1, Sex D2, fim de semana descanso)', () => {
  const e = novo();
  // 2026-12-14 é segunda
  const esperado = { 14: 'dia-1', 15: 'dia-2', 16: 'dia-3', 17: 'dia-1', 18: 'dia-2', 19: null, 20: null };
  for (const [dia, id] of Object.entries(esperado)) {
    const t = L.treinoDoDia(e, new Date(2026, 11, Number(dia), 12));
    assert.equal(t ? t.id : null, id, 'dia ' + dia);
  }
});

test('lerCarga e formatarCarga', () => {
  assert.equal(L.lerCarga('22,5'), 22.5);
  assert.equal(L.lerCarga('20 kg'), 20);
  assert.equal(L.lerCarga(''), null);
  assert.equal(L.lerCarga('abc'), null);
  assert.equal(L.formatarCarga(22.5), '22,5 kg');
  assert.equal(L.formatarCarga(null), '—');
});

test('sessão: marcar séries, carga e progresso', () => {
  const e = novo();
  let s = L.iniciarSessao(e.treinos[0], new Date(2026, 11, 14, 8));
  assert.equal(s.data, '2026-12-14');
  const ex = e.treinos[0].exercicios[0];
  assert.equal(s.feitas[ex.id].length, 4);
  let r = L.alternarSerie(s, ex.id, 0);
  assert.equal(r.marcada, true);
  r = L.alternarSerie(r.sessao, ex.id, 0);
  assert.equal(r.marcada, false);
  assert.equal(L.alternarSerie(s, ex.id, 9).sessao, s);
  s = L.definirCarga(L.alternarSerie(s, ex.id, 1).sessao, ex.id, '80,5');
  assert.equal(s.cargas[ex.id], 80.5);
  assert.deepEqual(L.progresso(s), { feitas: 1, total: 20 });
  assert.equal(L.sessaoTemMarcas(s), true);
});

test('concluir grava no histórico só o que foi feito e atualiza a carga da ficha', () => {
  let e = novo();
  const ex = e.treinos[0].exercicios[2]; // extensora
  let s = L.iniciarSessao(e.treinos[0], new Date(2026, 11, 14, 8));
  s = L.alternarSerie(s, ex.id, 0).sessao;
  s = L.alternarSerie(s, ex.id, 1).sessao;
  s = L.definirCarga(s, ex.id, 35);
  e = { ...e, sessao: s };
  const f = L.concluirSessao(e, new Date(2026, 11, 14, 9));
  assert.equal(f.sessao, null);
  assert.equal(f.historico.length, 1);
  const h = f.historico[0];
  assert.equal(h.treinoNome, 'Dia 1');
  assert.equal(h.exercicios.length, 1);
  assert.equal(h.exercicios[0].nome, 'Cadeira extensora');
  assert.equal(h.exercicios[0].seriesFeitas, 2);
  assert.equal(h.exercicios[0].seriesTotal, 3);
  assert.equal(h.exercicios[0].carga, 35);
  assert.equal(f.treinos[0].exercicios[2].carga, 35);
  assert.equal(f.treinos[0].exercicios[0].carga, null);
  assert.equal(e.historico.length, 0, 'não altera o estado original');
  assert.throws(() => L.concluirSessao(f), /andamento/);
});

test('evolução da carga', () => {
  let e = novo();
  const ex = e.treinos[0].exercicios[2];
  for (const [dia, carga] of [[14, 30], [17, 35], [21, 32.5]]) {
    let s = L.iniciarSessao(e.treinos[0], new Date(2026, 11, dia, 8));
    s = L.definirCarga(L.alternarSerie(s, ex.id, 0).sessao, ex.id, carga);
    e = L.concluirSessao({ ...e, sessao: s }, new Date(2026, 11, dia, 9));
  }
  const ev = L.evolucao(e.historico, 'Cadeira extensora');
  assert.deepEqual(ev.pontos.map((p) => p.carga), [30, 35, 32.5]);
  assert.equal(ev.maior, 35);
  assert.equal(ev.variacao, 2.5);
  assert.deepEqual(L.exerciciosNoHistorico(e.historico), [{ nome: 'Cadeira extensora', n: 3 }]);
  assert.equal(L.evolucao(e.historico, 'Inexistente').pontos.length, 0);
});

test('exportar e importar: ida e volta', () => {
  let e = novo();
  const ex = e.treinos[1].exercicios[0];
  let s = L.iniciarSessao(e.treinos[1], new Date(2026, 11, 15, 8));
  s = L.definirCarga(L.alternarSerie(s, ex.id, 0).sessao, ex.id, 40);
  e = L.concluirSessao({ ...e, sessao: s }, new Date(2026, 11, 15, 9));
  const texto = L.exportar(e);
  const volta = L.importar(texto);
  assert.deepEqual(volta.treinos, e.treinos);
  assert.deepEqual(volta.historico, e.historico);
  assert.deepEqual(volta.semana, e.semana);
});

test('importar rejeita arquivos inválidos', () => {
  const ok = JSON.parse(L.exportar(novo()));
  const falha = (obj, re) => assert.throws(() => L.importar(typeof obj === 'string' ? obj : JSON.stringify(obj)), re);
  falha('não é json', /ilegível/);
  falha({ x: 1 }, /não é um backup/);
  falha({ ...ok, versao: 99 }, /mais nova/);
  falha({ ...ok, semana: [null] }, /incompleto/);
  falha({ ...ok, semana: ['inexistente', null, null, null, null, null, null] }, /inexistente/);
  falha({ ...ok, treinos: [{ id: 'a' }] }, /treino inválido/);
  falha({ ...ok, historico: [{}] }, /histórico inválido/);
});

test('mover e excluir treino', () => {
  assert.deepEqual(L.mover([1, 2, 3], 0, 1), [2, 1, 3]);
  assert.deepEqual(L.mover([1, 2, 3], 0, -1), [1, 2, 3]);
  assert.deepEqual(L.mover([1, 2, 3], 2, -1), [1, 3, 2]);
  const e = L.excluirTreino(novo(), 'dia-1');
  assert.equal(e.treinos.length, 2);
  assert.deepEqual(e.semana.filter((d) => d === 'dia-1'), []);
});

test('saudação e limpeza do nome', () => {
  assert.equal(L.saudacao('Nome de teste'), 'Olá, Nome de teste,');
  assert.equal(L.saudacao('  Ana   Paula '), 'Olá, Ana Paula,');
  assert.equal(L.limparNome('x'.repeat(50)).length, 30);
});

test('nome obrigatório: vazio, só espaços ou inválido é recusado', () => {
  for (const ruim of ['', '   ', '\t \n', null, undefined]) assert.equal(L.nomeValido(ruim), null);
  assert.equal(L.nomeValido('  Ana  '), 'Ana');
});

test('dia recomendado segue a semana cadastrada (fim de semana sem recomendação)', () => {
  const e = novo();
  const esperado = { 14: 'dia-1', 15: 'dia-2', 16: 'dia-3', 17: 'dia-1', 18: 'dia-2', 19: null, 20: null };
  for (const [dia, id] of Object.entries(esperado)) assert.equal(L.recomendadoId(e, new Date(2026, 11, Number(dia))), id);
});

test('nome: vem vazio (não perguntado), vai e volta no backup, backup antigo sem nome continua válido', () => {
  const e = novo();
  assert.equal(e.nome, null);
  e.nome = 'Nome de teste';
  assert.equal(L.importar(L.exportar(e)).nome, 'Nome de teste');
  const antigo = JSON.parse(L.exportar(e)); delete antigo.nome;
  assert.equal(L.importar(JSON.stringify(antigo)).nome, null);
  e.nome = '   ';
  assert.equal(L.importar(L.exportar(e)).nome, null); // backup com nome vazio: pede de novo
});

test('config: som ligado por padrão, vai e volta no backup, backup antigo sem config continua válido', () => {
  const e = novo();
  assert.equal(e.config.som, true);
  e.config.som = false;
  assert.equal(L.importar(L.exportar(e)).config.som, false);
  const antigo = JSON.parse(L.exportar(e)); delete antigo.config;
  assert.equal(L.importar(JSON.stringify(antigo)).config.som, true);
});

test('como-fazer.json: os 21 exercícios da ficha têm as 5 seções preenchidas e sem texto repetido', () => {
  const guia = JSON.parse(readFileSync(new URL('../app/dados/como-fazer.json', import.meta.url), 'utf8'));
  const anims = ficha.treinos.flatMap((t) => t.exercicios.map((e) => e.anim));
  assert.equal(anims.length, 21);
  for (const a of anims) {
    const g = guia[a];
    assert.ok(g, 'sem texto para ' + a);
    for (const k of ['ajuste', 'posicao', 'execucao', 'cuidados']) {
      assert.ok(Array.isArray(g[k]) && g[k].length >= 1 && g[k].length <= 4, a + ': ' + k + ' deve ter de 1 a 4 itens');
      assert.ok(g[k].every((x) => typeof x === 'string' && x.trim().length > 5), a + ': item vazio em ' + k);
    }
    assert.ok(typeof g.respiracao === 'string' && g.respiracao.trim().length > 5, a + ': sem respiração');
  }
  const exec = anims.map((a) => guia[a].execucao.join('|'));
  assert.equal(new Set(exec).size, 21, 'execução repetida entre exercícios');
});

test('rotas do Progresso: antigas abrem na opção certa, #/progresso usa a lembrada', () => {
  assert.deepEqual(L.rotaProgresso('historico', 'evolucao'), { progresso: true, opcao: 'historico' });
  assert.deepEqual(L.rotaProgresso('evolucao'), { progresso: true, opcao: 'evolucao' });
  assert.equal(L.rotaProgresso('progresso', 'evolucao').opcao, 'evolucao');
  assert.equal(L.rotaProgresso('progresso').opcao, 'historico');
  assert.equal(L.rotaProgresso('fichas').progresso, false);
});

test('ajusteAlturaIOS: mede o que o CSS deixou de cobrir; só 20..80, só standalone, só retrato', () => {
  const base = { standalone: true, retrato: true, alturaTela: 812, alturaShell: 765 };
  assert.equal(L.ajusteAlturaIOS(base), 47); // shell 47px menor: compensa
  assert.equal(L.ajusteAlturaIOS({ ...base, alturaShell: 812 }), 0); // CSS já resolveu
  assert.equal(L.ajusteAlturaIOS({ ...base, alturaShell: 830 }), 0); // shell maior que a tela
  assert.equal(L.ajusteAlturaIOS({ ...base, alturaShell: 792 }), 20);
  assert.equal(L.ajusteAlturaIOS({ ...base, alturaShell: 732 }), 80);
  assert.equal(L.ajusteAlturaIOS({ ...base, alturaShell: 793 }), 0);
  assert.equal(L.ajusteAlturaIOS({ ...base, alturaShell: 731 }), 0);
  assert.equal(L.ajusteAlturaIOS({ ...base, standalone: false }), 0);
  assert.equal(L.ajusteAlturaIOS({ ...base, retrato: false }), 0);
});
