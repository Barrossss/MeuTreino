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
  assert.equal(L.formatarCarga(22.5), '22,5\u00a0kg');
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
  const e = L.excluirTreino({ ...novo(), historico: [{ id: 'h1', data: '2026-12-01', treinoId: 'dia-1', treinoNome: 'Dia 1', exercicios: [] }] }, 'dia-1');
  assert.equal(e.historico.length, 1);
  assert.equal(e.treinos.length, 2);
  assert.deepEqual(e.semana.filter((d) => d === 'dia-1'), []);
});

test('saudação e limpeza do nome', () => {
  const as = (h, m = 0) => new Date(2026, 11, 23, h, m);
  assert.equal(L.saudacao('Nome de teste', as(9)), 'Bom dia, Nome de teste,');
  assert.equal(L.saudacao('  Ana   Paula ', as(15)), 'Boa tarde, Ana Paula,');
  assert.deepEqual([[4, 59], [5, 0], [11, 59], [12, 0], [17, 59], [18, 0], [23, 59], [0, 0]].map(([h, m]) => L.saudacao('Ana', as(h, m)).split(',')[0]),
    ['Boa noite', 'Bom dia', 'Bom dia', 'Boa tarde', 'Boa tarde', 'Boa noite', 'Boa noite', 'Boa noite']);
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

test('paddingInferiorNav: devolve sempre o safeBottom (WebView deslocado, não cortado embaixo)', () => {
  const p = (standalone, alturaTela, innerH, safeTop, safeBottom) => L.paddingInferiorNav({ standalone, alturaTela, innerH, safeTop, safeBottom });
  assert.equal(p(true, 852, 793, 59, 34), 34); // iPhone 15 com barra translúcida presa
  assert.equal(p(true, 852, 793, 0, 34), 34); // iPhone 15 sem bug (barra black)
  assert.equal(p(true, 932, 873, 59, 34), 34); // Pro Max
  assert.equal(p(true, 667, 647, 20, 0), 0); // SE (sem safe-area embaixo)
  assert.equal(p(false, 852, 793, 59, 34), 34); // Safari normal
  assert.equal(p(false, 915, 800, 0, 0), 0); // Android sem standalone
  assert.equal(p(false, 915, 800, 24, 12), 12); // fora do standalone usa safeBottom
});

// ---------- Sprint 7 ----------
const reg = (id, concluidoEm, exercicios, extra = {}) => ({ id, data: concluidoEm.slice(0, 10), concluidoEm, treinoId: 'dia-1', treinoNome: 'Dia 1', exercicios, ...extra });
const ex = (nome, carga, seriesFeitas, seriesTotal, reps = '10-12') => ({ exId: nome, nome, carga, seriesFeitas, seriesTotal, reps });

test('repsDeCima: faixa usa o número de cima; número único; texto sem número = 0', () => {
  assert.equal(L.repsDeCima('10-12'), 12);
  assert.equal(L.repsDeCima('12–15'), 15);
  assert.equal(L.repsDeCima('15'), 15);
  assert.equal(L.repsDeCima('10 por perna'), 10);
  assert.equal(L.repsDeCima('—'), 0);
});

test('volumeTotal: soma carga × séries feitas × reps de cima; sem carga conta 0', () => {
  const r = reg('a', '2026-12-14T10:00:00Z', [ex('Leg press', 100, 3, 4), ex('Extensora', 40, 2, 3, '12-15'), ex('Prancha', null, 3, 3, '30'), ex('Zero', 0, 3, 3)]);
  assert.equal(L.volumeTotal(r), 100 * 3 * 12 + 40 * 2 * 15);
  assert.equal(L.volumeTotal(reg('b', '2026-12-14T10:00:00Z', [])), 0);
  assert.equal(L.volumeTotal(reg('c', '2026-12-14T10:00:00Z', [ex('X', 22.5, 1, 1, '10')])), 225);
});

test('seriesDoRegistro e formatação do resumo', () => {
  assert.deepEqual(L.seriesDoRegistro(reg('a', '2026-12-14T10:00:00Z', [ex('A', 1, 3, 4), ex('B', 1, 2, 3)])), { feitas: 5, total: 7 });
  assert.equal(L.formatarVolume(12340), '12.340\u00a0kg');
  assert.equal(L.formatarVolume(950), '950\u00a0kg');
});

test('duração: de iniciadoEm a concluidoEm; registro antigo fica sem duração', () => {
  const r = reg('a', '2026-12-14T11:05:30Z', [], { iniciadoEm: '2026-12-14T10:00:00Z' });
  assert.equal(L.duracaoSegundos(r), 65 * 60 + 30);
  assert.equal(L.formatarDuracao(65 * 60 + 30), '1\u00a0h 05\u00a0min');
  assert.equal(L.formatarDuracao(42 * 60), '42\u00a0min');
  assert.equal(L.formatarDuracao(20), '< 1\u00a0min');
  assert.equal(L.duracaoSegundos(reg('b', '2026-12-14T11:05:30Z', [])), null);
  assert.equal(L.formatarDuracao(null), '—');
});

test('concluirSessao grava iniciadoEm e concluidoEm no registro', () => {
  const e = novo();
  e.sessao = L.iniciarSessao(e.treinos[0], new Date('2026-12-14T10:00:00Z'));
  const id = e.treinos[0].exercicios[0].id;
  e.sessao = L.alternarSerie(e.sessao, id, 0).sessao;
  const fim = L.concluirSessao(e, new Date('2026-12-14T10:50:00Z'));
  assert.equal(L.duracaoSegundos(fim.historico[0]), 50 * 60);
});

test('recordesDoDia: carga maior que a maior anterior; igual, menor ou sem histórico não contam', () => {
  const antigo = reg('a', '2026-12-01T10:00:00Z', [ex('Leg press', 100, 3, 3), ex('Extensora', 40, 3, 3)]);
  const antigo2 = reg('b', '2026-12-08T10:00:00Z', [ex('Leg press', 90, 3, 3)]);
  const hoje = reg('c', '2026-12-14T10:00:00Z', [ex('Leg press', 110, 3, 3), ex('Extensora', 40, 3, 3), ex('Novo', 50, 3, 3), ex('Sem carga', null, 3, 3)]);
  const rec = L.recordesDoDia([hoje, antigo2, antigo], hoje);
  assert.deepEqual(rec, [{ nome: 'Leg press', carga: 110, anterior: 100 }]);
  assert.deepEqual(L.recordesDoDia([hoje], hoje), []);
  // um registro mais novo no histórico não é "anterior"
  const futuro = reg('d', '2026-12-20T10:00:00Z', [ex('Leg press', 200, 3, 3)]);
  assert.equal(L.recordesDoDia([futuro, hoje, antigo], hoje).length, 1);
});

test('iconeDoTreino: perna, braço, campo icone da ficha e fallback de halter', () => {
  const e = novo();
  assert.deepEqual(e.treinos.map((t) => L.iconeDoTreino(t)), ['perna', 'braco', 'perna']);
  assert.equal(L.iconeDoTreino({ nome: 'Dia 4', descricao: '', icone: 'braco' }), 'braco');
  assert.equal(L.iconeDoTreino({ nome: 'Treino 4', descricao: '' }), 'halter');
  assert.equal(L.iconeDoTreino({ nome: 'X', descricao: 'Perna', icone: 'bobagem' }), 'perna');
});

test('migração do config: chave telaAcesa nova entra ligada, respeita desligada, esquema continua 1', () => {
  const e = novo();
  assert.equal(e.config.telaAcesa, true);
  const antigo = JSON.parse(L.exportar(e)); antigo.config = { som: false };
  const lido = L.importar(JSON.stringify(antigo));
  assert.equal(lido.config.telaAcesa, true);
  assert.equal(lido.config.som, false);
  e.config.telaAcesa = false;
  assert.equal(L.importar(L.exportar(e)).config.telaAcesa, false);
  assert.equal(L.VERSAO_ESQUEMA, 3); // 0.13.0: esquema 3 (meta semanal e peso), com migração do 1 e do 2
});

test('registro antigo (sem iniciadoEm) continua importando e fica sem duração', () => {
  const e = novo();
  e.historico = [reg('a', '2026-12-14T11:00:00Z', [ex('A', 10, 1, 1)])];
  const lido = L.importar(L.exportar(e));
  assert.equal(L.duracaoSegundos(lido.historico[0]), null);
});

test('última vez: pega o registro mais recente pelo nome', () => {
  const h = [{ id: 'a', data: '2026-01-01', concluidoEm: '2026-01-01T10:00:00Z', exercicios: [{ nome: 'Supino', carga: 30, seriesFeitas: 3, seriesTotal: 3 }] },
    { id: 'b', data: '2026-01-08', concluidoEm: '2026-01-08T10:00:00Z', exercicios: [{ nome: 'Supino', carga: 40, seriesFeitas: 2, seriesTotal: 3 }] }];
  assert.deepEqual(L.ultimaVez(h, 'Supino'), { data: '2026-01-08', carga: 40, seriesFeitas: 2, seriesTotal: 3 });
  assert.equal(L.ultimaVez(h, 'Remada'), null);
  assert.equal(L.dataCurta('2026-01-08'), '08/01');
});
test('sugestaoCarga: +1 kg até 20 kg e +2 kg acima, sempre inteiro; só com todas as séries e carga; some se a atual já alcançou', () => {
  const u = (carga, f, t) => ({ data: '2026-12-01', carga, seriesFeitas: f, seriesTotal: t });
  assert.equal(L.sugestaoCarga(u(45, 3, 3)), 47);
  assert.equal(L.sugestaoCarga(u(40, 3, 3)), 42);
  assert.equal(L.sugestaoCarga(u(20, 3, 3)), 21); // até 20 kg: +1
  assert.equal(L.sugestaoCarga(u(12, 3, 3)), 13);
  assert.equal(L.sugestaoCarga(u(21, 3, 3)), 23); // acima de 20: +2
  assert.equal(L.sugestaoCarga(u(42.5, 3, 3)), 44);
  assert.equal(L.sugestaoCarga(u(12.5, 3, 3)), 13);
  assert.equal(L.sugestaoCarga(u(40, 2, 3)), null);
  assert.equal(L.sugestaoCarga(u(null, 3, 3)), null);
  assert.equal(L.sugestaoCarga(u(40, 3, 3), 42.5), null);
  assert.equal(L.sugestaoCarga(u(40, 3, 3), 42), null);
  assert.equal(L.sugestaoCarga(u(40, 3, 3), 41), 42);
  assert.equal(L.sugestaoCarga(null), null);
});
test('backup antigo sem nota importa; nota é mantida e limitada a 140', () => {
  const e = novo(); const bk = JSON.parse(L.exportar(e));
  assert.equal(L.importar(JSON.stringify(bk)).treinos[0].exercicios[0].nota, undefined);
  bk.treinos[0].exercicios[0].nota = 'x'.repeat(200);
  assert.equal(L.importar(JSON.stringify(bk)).treinos[0].exercicios[0].nota.length, 140);
});

test('formatarRelogio: mm:ss e h:mm:ss', () => {
  assert.equal(L.formatarRelogio(5), '00:05');
  assert.equal(L.formatarRelogio(754), '12:34');
  assert.equal(L.formatarRelogio(3725), '1:02:05');
});

// ---------- Sprint 9: gráfico ----------
test('escalaGrafico: 3 a 4 marcas redondas cobrindo os valores', () => {
  for (const v of [[20, 22.5, 30], [10, 80], [5], [0], [32.5, 35, 37.5, 40], [100, 100], [12, 13], [1000, 1800]]) {
    const e = L.escalaGrafico(v);
    assert.ok(e.ticks.length >= 3 && e.ticks.length <= 4, JSON.stringify([v, e]));
    assert.ok(e.min <= Math.min(...v) && e.max >= Math.max(...v), JSON.stringify([v, e]));
  }
  assert.deepEqual(L.escalaGrafico([20, 30]).ticks, [20, 25, 30]);
  assert.deepEqual(L.escalaGrafico([20, 40]).ticks, [20, 30, 40]);
  assert.equal(L.escalaGrafico([5]).min >= 0, true);
  assert.deepEqual(L.escalaGrafico([30]).ticks, [28, 30, 32]); // um registro só: marcas bem espaçadas
});
test('rotulosEixoX: no máximo 4 datas curtas, com virada de mês e de ano', () => {
  const datas = ['2025-12-20', '2026-01-03', '2026-01-17', '2026-02-02', '2026-02-20'];
  const r = L.rotulosEixoX(datas);
  assert.equal(r.length, 4);
  assert.equal(r[0].texto, '20/12');
  assert.equal(r[3].texto, '20/02');
  assert.deepEqual(L.rotulosEixoX(['2026-03-05']).map((x) => x.texto), ['05/03']);
  assert.equal(L.rotulosEixoX(['2026-03-05', '2026-03-06']).length, 2);
  assert.deepEqual(L.posicoesX(['2026-01-01', '2026-01-11', '2026-01-21']), [0, 0.5, 1]);
});
test('formatarVariacao e dadosGrafico', () => {
  assert.equal(L.formatarVariacao(2.5), '+2,5\u00a0kg');
  assert.equal(L.formatarVariacao(-1), '−1\u00a0kg');
  assert.equal(L.formatarVariacao(0), '0\u00a0kg');
  const reg = (data, carga, i) => ({ id: 'h' + i, data, concluidoEm: data + 'T10:00:00Z', exercicios: [{ nome: 'Supino', carga }] });
  const d = L.dadosGrafico([reg('2026-02-01', 40, 3), reg('2026-01-01', 30, 1), reg('2026-01-15', 40, 2)], 'Supino');
  assert.equal(d.pontos.length, 3);
  assert.equal(d.atual, 40);
  assert.deepEqual(d.recorde, { carga: 40, data: '2026-01-15' });
  assert.equal(d.variacao, 10);
  assert.equal(d.pontos.filter((p) => p.recorde).length, 1);
  assert.equal(L.dadosGrafico([reg('2026-01-01', 30, 1)], 'Supino').pontos[0].recorde, false);
});

// ---------- Sprint 9: calendário, sequência, números ----------
const R = (data, extra = {}) => ({ id: 'r' + data + (extra.k || ''), data, concluidoEm: data + 'T12:00:00Z', treinoNome: 'T', exercicios: [{ nome: 'A', carga: 10, seriesFeitas: 3, seriesTotal: 3, reps: '10' }], ...extra });
test('somarMes vira o ano; podeAvancarMes não passa do mês atual', () => {
  assert.deepEqual(L.somarMes(2026, 0, -1), { ano: 2025, mes: 11 });
  assert.deepEqual(L.somarMes(2025, 11, 1), { ano: 2026, mes: 0 });
  assert.deepEqual(L.somarMes(2026, 5, -17), { ano: 2025, mes: 0 });
  assert.equal(L.podeAvancarMes(2026, 11, '2026-12-16'), false);
  assert.equal(L.podeAvancarMes(2026, 10, '2026-12-16'), true);
  assert.equal(L.podeAvancarMes(2025, 11, '2026-01-02'), true);
});
test('gradeMes: começa no dia da semana certo, marca treinados e hoje, múltiplo de 7', () => {
  // Fev/2026 começa no domingo e tem 28 dias: 4 semanas exatas.
  const f = L.gradeMes(2026, 1, ['2026-02-10'], '2026-02-12');
  assert.equal(f.length, 28);
  assert.equal(f[0].dia, 1);
  assert.equal(f.find((c) => c.dia === 10).treinado, true);
  assert.equal(f.find((c) => c.dia === 12).hoje, true);
  assert.equal(f.filter((c) => c?.treinado).length, 1);
  // Jan/2026 começa numa quinta: 4 vazios antes; 31 dias; 35 células.
  const j = L.gradeMes(2026, 0, [], '2026-01-01');
  assert.equal(j.filter((c) => c === null).length, 4 + 0);
  assert.equal(j.length, 35);
  assert.equal(j[4].dia, 1);
  // Dez/2025 (virada de ano): termina numa quarta.
  const d = L.gradeMes(2025, 11, [], '2026-01-01');
  assert.equal(d.filter(Boolean).length, 31);
  assert.equal(d.length % 7, 0);
  assert.equal(d.findIndex((c) => c?.dia === 1), 1); // 1/12/2025 foi segunda
});
test('sequenciaSemanas: segunda a domingo, semana atual só conta com treino', () => {
  // hoje = quarta 2026-01-07; semana atual começa em seg 05/01
  const hoje = '2026-01-07';
  assert.equal(L.sequenciaSemanas([], hoje), 0);
  assert.equal(L.sequenciaSemanas([R('2026-01-06')], hoje), 1);
  // semana atual sem treino: conta a partir da passada
  assert.equal(L.sequenciaSemanas([R('2025-12-30'), R('2025-12-24')], hoje), 2); // virada de ano
  // domingo e segunda são semanas diferentes
  assert.equal(L.sequenciaSemanas([R('2026-01-04'), R('2026-01-05')], hoje), 2);
  // buraco quebra
  assert.equal(L.sequenciaSemanas([R('2026-01-06'), R('2025-12-24')], hoje), 1);
  // vários treinos na mesma semana contam 1
  assert.equal(L.sequenciaSemanas([R('2026-01-05'), R('2026-01-06', { k: 'b' }), R('2026-01-07', { k: 'c' })], hoje), 1);
  // semana passada sem treino e atual sem treino: zero
  assert.equal(L.sequenciaSemanas([R('2025-12-20')], hoje), 0);
});
test('numerosDoPeriodo: semana (seg-dom) e mês, comparados com o período anterior', () => {
  const hist = [R('2026-02-02'), R('2026-02-04', { k: 'b' }), R('2026-02-05', { k: 'c' }), R('2026-01-28'), R('2026-01-29', { k: 'b' }), R('2026-01-05')];
  const n = L.numerosDoPeriodo(hist, '2026-02-05'); // quinta
  assert.equal(n.semana.treinos, 3);
  assert.equal(n.semana.series, 9);
  assert.equal(n.semana.volume, 3 * 10 * 3 * 10);
  assert.equal(n.semana.anterior.treinos, 2); // seg 26/01 até qui 29/01 (mesmo ponto da semana)
  assert.equal(n.semana.difTreinos, 1);
  assert.equal(n.mes.treinos, 3);
  assert.equal(n.mes.anterior.treinos, 1); // 1 a 5 de janeiro (mesmo ponto do mês)
  assert.equal(n.mes.difTreinos, 2);
  // virada de ano: semana de 1/1/2026 (quinta) começa em 29/12/2025
  const v = L.numerosDoPeriodo([R('2025-12-30'), R('2026-01-01')], '2026-01-02');
  assert.equal(v.semana.treinos, 2);
  assert.equal(v.mes.treinos, 1);
  assert.equal(v.mes.anterior.treinos, 0); // 1 e 2 de dezembro
  assert.equal(v.semana.anterior.treinos, 0);
});
test('numerosDoPeriodo: dia 31 contra mês de 30 dias, fevereiro e segunda-feira', () => {
  // dia 31/05 (domingo): abril tem 30 dias, compara 1 a 30 de abril
  const h1 = [R('2026-04-30'), R('2026-04-15', { k: 'b' }), R('2026-05-31'), R('2026-05-10', { k: 'b' }), R('2026-03-31', { k: 'c' })];
  const a = L.numerosDoPeriodo(h1, '2026-05-31');
  assert.equal(a.mes.treinos, 2);
  assert.equal(a.mes.anterior.treinos, 2); // 30/04 entra, 31/03 não
  // dia 30/03: fevereiro tem 28 dias, compara 1 a 28 de fevereiro
  const h2 = [R('2026-02-28'), R('2026-02-10', { k: 'b' }), R('2026-03-30'), R('2026-03-01', { k: 'b' })];
  const b = L.numerosDoPeriodo(h2, '2026-03-30');
  assert.equal(b.mes.anterior.treinos, 2);
  assert.equal(b.mes.treinos, 2);
  // 29/03/2027 vs fev/2027 (28 dias) e bissexto: 31/03/2028 vs fev/2028 (29 dias)
  assert.equal(L.numerosDoPeriodo([R('2028-02-29')], '2028-03-31').mes.anterior.treinos, 1);
  assert.equal(L.numerosDoPeriodo([R('2027-02-28')], '2027-03-31').mes.anterior.treinos, 1);
  // segunda-feira: só a segunda de agora contra só a segunda passada
  const h3 = [R('2026-02-02'), R('2026-01-26'), R('2026-01-27', { k: 'b' }), R('2026-02-03', { k: 'c' })];
  const c = L.numerosDoPeriodo(h3, '2026-02-02');
  assert.equal(c.semana.treinos, 1);
  assert.equal(c.semana.anterior.treinos, 1); // terça 27/01 fica de fora
  assert.equal(c.semana.difTreinos, 0);
});
test('textoComparacao e treinoDoDiaNoHistorico', () => {
  assert.equal(L.textoComparacao(2, 'semana'), '+2 treinos vs sem. passada (até hoje)');
  assert.equal(L.textoComparacao(-1, 'mes'), '−1 treino vs mês passado (até hoje)');
  assert.equal(L.textoComparacao(0, 'semana'), 'igual à sem. passada (até hoje)');
  assert.equal(L.textoComparacao(0, 'mes'), 'igual ao mês passado (até hoje)');
  const h = [{ id: 'a', data: '2026-02-01', concluidoEm: '2026-02-01T08:00:00Z' }, { id: 'b', data: '2026-02-01', concluidoEm: '2026-02-01T18:00:00Z' }];
  assert.equal(L.treinoDoDiaNoHistorico(h, '2026-02-01').id, 'b');
  assert.equal(L.treinoDoDiaNoHistorico(h, '2026-02-02'), null);
  assert.equal(L.rotaProgresso('calendario').opcao, 'calendario');
  assert.equal(L.rotaProgresso('progresso', 'calendario').opcao, 'calendario');
});

test('recordesRecentes: mesmo critério do resumo, um por exercício, mais recente primeiro, com limite', () => {
  const reg = (id, data, ex) => ({ id, data, concluidoEm: data + 'T10:00:00Z', exercicios: Object.entries(ex).map(([nome, carga]) => ({ nome, carga })) });
  const h = [reg('1', '2026-01-01', { A: 10, B: 20, C: 5 }), reg('2', '2026-01-10', { A: 12.5, B: 20 }), reg('3', '2026-01-20', { A: 15 }), reg('5', '2026-01-22', { C: 6 }), reg('4', '2026-01-25', { A: 14 })];
  const r = L.recordesRecentes(h);
  assert.deepEqual(r.map((x) => [x.nome, x.carga, x.data]), [['C', 6, '2026-01-22'], ['A', 15, '2026-01-20']]); // B igual, não é recorde; A: só o mais recente
  assert.equal(L.recordesRecentes(h, 1).length, 1);
  assert.deepEqual(L.recordesRecentes([reg('1', '2026-01-01', { A: 10 })]), []); // primeira vez não conta
});

test('auditoria: backup com número de séries absurdo fica dentro de 1 a 20', async () => {
  const { normalizarExercicio } = await import('../app/js/logica.js');
  const s = (v) => normalizarExercicio({ id: 'x', nome: 'X', series: v }).series;
  assert.deepEqual([s(4), s('5'), s(1e9), s(-3), s(0), s('abc'), s(undefined), s(20), s(21), s(2.7)], [4, 5, 20, 1, 3, 3, 3, 20, 20, 2]);
});
