// Sprint 14 (0.13.0): dados seguros (backup semanal), histórico editável, meta semanal e peso corporal. Esquema 3.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/js/logica.js';

const SEM = [null, 't', null, 't', null, null, null];
const treinoA = { id: 't', nome: 'Dia 1', descricao: 'x', exercicios: [
  { id: 'e1', nome: 'Supino', series: 3, reps: '8-10', carga: 40, descanso: 60, anim: 'supino-maquina' },
  { id: 'e2', nome: 'Prancha', series: 2, reps: '30 s', carga: null, descanso: 30, anim: 'prancha', tipo: 'tempo', tempo: 30 }] };
const reg = (id, data, extra = {}) => ({ id, data, treinoId: 't', treinoNome: 'Dia 1', iniciadoEm: data + 'T10:00:00.000Z', concluidoEm: data + 'T10:50:00.000Z',
  exercicios: [{ exId: 'e1', nome: 'Supino', carga: 40, seriesFeitas: 3, seriesTotal: 3, reps: '8-10' }, { exId: 'e2', nome: 'Prancha', carga: null, seriesFeitas: 2, seriesTotal: 2, reps: '30 s', tipo: 'tempo', tempo: 40, tempos: [30, 40] }], ...extra });

// ---------- esquema 3 e migração ----------
test('esquema 3: backups da 0.7.1, 0.11.1 e 0.12.x importam sem perder nada e ganham meta e peso', () => {
  assert.equal(L.VERSAO_ESQUEMA, 3);
  const base = { app: 'MeuTreino', nome: 'Ana', treinos: [treinoA].map(({ id, nome, descricao, exercicios }) => ({ id, nome, descricao, exercicios })), semana: SEM, historico: [reg('h1', '2026-12-01')], sessao: null };
  const v071 = JSON.stringify({ ...base, versao: 1, treinos: [{ id: 't', nome: 'D', exercicios: [{ id: 'e', nome: 'X', series: 3, reps: '10', carga: '42,5', descanso: 60 }] }] }); // sem config
  const v111 = JSON.stringify({ ...base, versao: 1, config: { som: false, telaAcesa: true } });
  const v12 = JSON.stringify({ ...base, versao: 2, config: { som: true, telaAcesa: false, umaMao: true } });
  for (const [txt, som, mao] of [[v071, true, false], [v111, false, false], [v12, true, true]]) {
    const e = L.importar(txt);
    assert.equal(e.versao, 3); assert.equal(e.config.som, som); assert.equal(e.config.umaMao, mao);
    assert.equal(e.config.metaSemanal, 3); assert.deepEqual(e.peso, []); assert.equal(e.historico.length, 1); assert.equal(e.nome, 'Ana');
    assert.deepEqual(L.importar(L.exportar(e)), e, 'ida e volta no esquema 3');
  }
  assert.equal(L.importar(v12).config.telaAcesa, false);
  assert.equal(L.importar(v071).treinos[0].exercicios[0].carga, 42.5);
  assert.throws(() => L.importar(JSON.stringify({ ...JSON.parse(v12), versao: 4 })), /mais nova/);
  assert.equal(L.migrar({ versao: 1, config: {} }).versao, 3);
  assert.equal(L.migrar({ versao: 2, config: { umaMao: true } }).config.umaMao, true);
  assert.equal(L.migrar({ versao: 3, config: {} }).versao, 3);
});

test('esquema 3: meta e peso vão e voltam no backup; meta inválida vira 3; peso inválido é descartado', () => {
  const e = L.estadoVazio(); e.nome = 'Ana'; e.config.metaSemanal = 5;
  e.peso = [{ id: 'p1', data: '2026-12-10', kg: 71.5 }, { id: 'p2', data: '2026-12-03', kg: 72 }];
  const volta = L.importar(L.exportar(e));
  assert.equal(volta.config.metaSemanal, 5);
  assert.deepEqual(volta.peso.map((p) => [p.data, p.kg]), [['2026-12-03', 72], ['2026-12-10', 71.5]], 'peso em ordem de data');
  const ruim = JSON.parse(L.exportar(e)); ruim.config.metaSemanal = 12; ruim.peso = [{ data: '2026-02-31', kg: 70 }, { data: '2026-12-01', kg: 5 }, { data: '2026-12-02', kg: 'abc' }, null, { data: '2026-12-04', kg: '70,5' }];
  const lido = L.importar(JSON.stringify(ruim));
  assert.equal(lido.config.metaSemanal, 3); assert.deepEqual(lido.peso.map((p) => [p.data, p.kg]), [['2026-12-04', 70.5]]);
  assert.equal(L.lerMeta(7), 7); assert.equal(L.lerMeta(0), 3); assert.equal(L.lerMeta('2'), 2); assert.equal(L.lerMeta(null), 3);
});

test('conferirDados: peso a menos depois de atualizar pede restauração', () => {
  const e = L.estadoVazio(); e.nome = 'Ana'; e.treinos = [{ id: 't', nome: 'D', descricao: '', exercicios: [{ id: 'e', nome: 'X', series: 1, reps: '1', carga: null, descanso: 60 }] }]; e.peso = [{ id: 'p', data: '2026-12-01', kg: 70 }];
  const c = L.lerCopia(L.textoDaCopia(L.montarCopia({ dados: e, versaoOrigem: '0.12.4' })));
  assert.equal(L.conferirDados(structuredClone(e), c).ok, true);
  assert.deepEqual(L.conferirDados({ ...structuredClone(e), peso: [] }, c).problemas, ['peso a menos']);
});

// ---------- backup ----------
test('nome do arquivo de backup leva a data', () => {
  assert.equal(L.nomeArquivoBackup('2026-12-17'), 'meutreino-backup-2026-12-17.json');
  assert.match(L.nomeArquivoBackup(), /^meutreino-backup-\d{4}-\d{2}-\d{2}\.json$/);
});

test('histórico novo desde o último backup (por instante, ou só pelo dia)', () => {
  const h = [reg('a', '2026-12-10', { concluidoEm: '2026-12-10T13:00:00.000Z' })];
  assert.equal(L.historicoNovoDesde([], { data: null, em: null }), false);
  assert.equal(L.historicoNovoDesde(h, {}), true, 'nunca salvou: tudo é novo');
  assert.equal(L.historicoNovoDesde(h, { data: '2026-12-10', em: '2026-12-10T14:00:00.000Z' }), false, 'treino antes do backup, no mesmo dia');
  assert.equal(L.historicoNovoDesde(h, { data: '2026-12-10', em: '2026-12-10T12:00:00.000Z' }), true, 'treino depois do backup, no mesmo dia');
  assert.equal(L.historicoNovoDesde(h, { data: '2026-12-10' }), false, 'só a data: o mesmo dia não conta');
  assert.equal(L.historicoNovoDesde(h, { data: '2026-12-09' }), true);
  const editado = [{ ...h[0], editadoEm: '2026-12-16T09:00:00.000Z' }];
  assert.equal(L.historicoNovoDesde(editado, { data: '2026-12-12', em: '2026-12-12T10:00:00.000Z' }), true, 'registro editado depois do backup é novo');
  assert.equal(L.historicoNovoDesde(editado, { data: '2026-12-17', em: '2026-12-17T10:00:00.000Z' }), false);
});

test('cartão de backup em Hoje: some por 3 dias ao dispensar e volta depois', () => {
  const base = { ultimoBackup: '2026-12-01', temHistorico: true, historicoNovo: true };
  assert.equal(L.cartaoBackupHoje({ ...base, hoje: '2026-12-17' }).mostrar, true);
  assert.equal(L.cartaoBackupHoje({ ...base, dispensadoEm: '2026-12-17', hoje: '2026-12-17' }).mostrar, false);
  assert.equal(L.cartaoBackupHoje({ ...base, dispensadoEm: '2026-12-17', hoje: '2026-12-19' }).mostrar, false);
  assert.equal(L.cartaoBackupHoje({ ...base, dispensadoEm: '2026-12-17', hoje: '2026-12-20' }).mostrar, true);
  assert.equal(L.cartaoBackupHoje({ ...base, dispensadoEm: 'lixo', hoje: '2026-12-17' }).mostrar, true);
  assert.equal(L.cartaoBackupHoje({ ...base, historicoNovo: false, hoje: '2026-12-17' }).mostrar, false);
  assert.equal(L.textoLembrete({ motivo: 'antigo', dias: 9 }), 'Faz 9 dias sem backup');
  assert.equal(L.textoLembrete({ motivo: 'nunca', dias: null }), 'Você ainda não salvou nenhum backup');
});

test('resumo do treino oferece "Salvar backup" só com backup velho (mais de 7 dias) ou nenhum; tela do nome oferece restaurar sem histórico', () => {
  assert.equal(L.oferecerBackupNoResumo({ ultimoBackup: null, hoje: '2026-12-17' }), true);
  assert.equal(L.oferecerBackupNoResumo({ ultimoBackup: '2026-12-10', hoje: '2026-12-17' }), false);
  assert.equal(L.oferecerBackupNoResumo({ ultimoBackup: '2026-12-09', hoje: '2026-12-17' }), true);
  assert.equal(L.oferecerRestaurarNaAbertura({ historico: [] }), true);
  assert.equal(L.oferecerRestaurarNaAbertura({ historico: [reg('a', '2026-12-10')] }), false);
});

// ---------- histórico editável ----------
const agora = new Date('2026-12-17T15:00:00.000Z');
test('editar registro: carga, séries e data; recalcula volume e recordes; não mexe no original', () => {
  const r = reg('h2', '2026-12-10');
  const antes = JSON.stringify(r);
  const novo = L.editarRegistro(r, { data: '2026-12-10', exercicios: [{ seriesFeitas: 2, carga: '45' }, {}] }, agora, '2026-12-17');
  assert.equal(JSON.stringify(r), antes);
  assert.equal(novo.exercicios[0].carga, 45); assert.equal(novo.exercicios[0].seriesFeitas, 2); assert.equal(novo.editadoEm, agora.toISOString());
  assert.equal(L.volumeTotal(novo), 45 * 2 * 10);
  assert.equal(novo.exercicios[1].tempo, 40, 'exercício por tempo intacto');
  // recorde passa a existir quando a carga sobe acima do histórico anterior
  const velho = reg('h1', '2026-12-03');
  assert.equal(L.recordesDoDia([velho, r], r).length, 0);
  assert.equal(L.recordesDoDia([velho, novo], novo).length, 1);
  assert.equal(L.evolucao([velho, novo], 'Supino').maior, 45);
});

test('editar registro: série a 0 tira o exercício; tempos acompanham; séries limitadas ao total; carga vazia vira nada', () => {
  const r = reg('h2', '2026-12-10');
  const a = L.editarRegistro(r, { data: r.data, exercicios: [{ seriesFeitas: 0 }, { seriesFeitas: 1 }] }, agora, '2026-12-17');
  assert.deepEqual(a.exercicios.map((e) => e.nome), ['Prancha']); assert.deepEqual(a.exercicios[0].tempos, [30]); assert.equal(a.exercicios[0].tempo, 30);
  const b = L.editarRegistro(r, { data: r.data, exercicios: [{ seriesFeitas: 99, carga: '' }] }, agora, '2026-12-17');
  assert.equal(b.exercicios[0].seriesFeitas, 3); assert.equal(b.exercicios[0].carga, null);
  assert.throws(() => L.editarRegistro(r, { data: r.data, exercicios: [{ seriesFeitas: 0 }, { seriesFeitas: 0 }] }, agora, '2026-12-17'), /ao menos uma série/);
});

test('editar registro: mudar a data move início e fim juntos, valida a data e a ordem do histórico se recalcula', () => {
  const r = reg('h2', '2026-12-10');
  const n = L.editarRegistro(r, { data: '2026-12-08', exercicios: [] }, agora, '2026-12-17');
  assert.equal(n.data, '2026-12-08'); assert.equal(n.iniciadoEm, '2026-12-08T10:00:00.000Z'); assert.equal(n.concluidoEm, '2026-12-08T10:50:00.000Z');
  assert.equal(L.duracaoSegundos(n), L.duracaoSegundos(r));
  assert.throws(() => L.editarRegistro(r, { data: '2026-12-18', exercicios: [] }, agora, '2026-12-17'), /futuro/);
  assert.throws(() => L.editarRegistro(r, { data: '2026-02-31', exercicios: [] }, agora, '2026-12-17'), /data válida/);
  assert.throws(() => L.editarRegistro(r, { data: '', exercicios: [] }, agora, '2026-12-17'), /data válida/);
  const h = [reg('h3', '2026-12-15'), r, reg('h1', '2026-12-03')];
  const depois = L.substituirRegistro(h, 'h2', L.editarRegistro(r, { data: '2026-12-16', exercicios: [] }, agora, '2026-12-17'));
  assert.deepEqual(depois.map((x) => x.id), ['h2', 'h3', 'h1']);
  assert.deepEqual(L.removerRegistro(h, 'h2').map((x) => x.id), ['h3', 'h1']);
  assert.deepEqual(L.historicoOrdenado([reg('a', '2026-12-01'), reg('b', '2026-12-09')]).map((x) => x.id), ['b', 'a']);
});

test('treino esquecido: entra no histórico como se fosse daquela data, sem mexer na ficha', () => {
  const marcas = [{ exId: 'e1', seriesFeitas: 3, carga: 42.5 }, { exId: 'e2', seriesFeitas: 2 }];
  const r = L.registroPassado(treinoA, { data: '2026-12-12', marcas }, agora, '2026-12-17');
  assert.equal(r.data, '2026-12-12'); assert.equal(r.treinoId, 't'); assert.equal(r.treinoNome, 'Dia 1'); assert.ok(r.id.startsWith('h-'));
  assert.equal(r.exercicios[0].carga, 42.5); assert.equal(r.exercicios[0].seriesTotal, 3); assert.equal(r.exercicios[0].reps, '8-10');
  assert.equal(r.exercicios[1].tipo, 'tempo'); assert.deepEqual(r.exercicios[1].tempos, [30, 30]); assert.equal(r.exercicios[1].carga, null);
  assert.equal(L.dataLocal(new Date(r.concluidoEm)), '2026-12-12', 'a conclusão cai no dia escolhido');
  assert.equal(L.duracaoSegundos(r), null); assert.equal(r.editadoEm, agora.toISOString());
  assert.equal(treinoA.exercicios[0].carga, 40, 'a ficha não muda');
  assert.equal(L.volumeTotal(r), 42.5 * 3 * 10);
  const so = L.registroPassado(treinoA, { data: '2026-12-12', marcas: [{ exId: 'e1', seriesFeitas: 1 }] }, agora, '2026-12-17');
  assert.deepEqual(so.exercicios.map((e) => e.nome), ['Supino']); assert.equal(so.exercicios[0].carga, null);
  assert.throws(() => L.registroPassado(treinoA, { data: '2026-12-12', marcas: [] }, agora, '2026-12-17'), /ao menos uma série/);
  assert.throws(() => L.registroPassado(treinoA, { data: '2027-01-01', marcas }, agora, '2026-12-17'), /futuro/);
  // aparece no calendário, na sequência e nos totais da semana como um treino normal
  const h = L.historicoOrdenado([r, reg('h1', '2026-12-03')]);
  assert.ok(L.diasTreinados(h).has('2026-12-12')); assert.equal(L.totaisDoPeriodo(h, '2026-12-07', '2026-12-13').treinos, 1);
});

// ---------- meta semanal ----------
test('meta semanal: conta dias com treino de segunda a domingo; 2 de 3; batida', () => {
  const hoje = '2026-12-17'; // quinta; semana de 14/12 a 20/12
  const h = [reg('a', '2026-12-14'), reg('b', '2026-12-16'), reg('c', '2026-12-13')]; // 13/12 é a semana passada
  const p = L.progressoMeta(h, hoje, 3);
  assert.deepEqual(p, { feitos: 2, meta: 3, fracao: 2 / 3, batida: false }); assert.equal(L.textoMeta(p), '2 de 3 nesta semana');
  const b = L.progressoMeta([...h, reg('d', '2026-12-17')], hoje, 3); assert.equal(b.batida, true); assert.equal(b.fracao, 1);
  assert.equal(L.progressoMeta([...h, reg('d2', '2026-12-16', { concluidoEm: '2026-12-16T18:00:00.000Z' })], hoje, 3).feitos, 2, 'dois treinos no mesmo dia contam um dia');
  assert.equal(L.progressoMeta([], hoje, 3).feitos, 0);
  assert.equal(L.progressoMeta(h, hoje, 1).batida, true); assert.equal(L.progressoMeta(h, hoje, 99).meta, 3, 'meta inválida volta ao padrão');
  assert.equal(L.progressoMeta([reg('x', '2026-12-20')], '2026-12-20', 3).feitos, 1, 'domingo ainda é a mesma semana');
  assert.equal(L.progressoMeta([reg('x', '2026-12-20')], '2026-12-21', 3).feitos, 0, 'segunda começa outra semana');
});

test('meta semanal: só o treino que completa a meta comemora', () => {
  const h = [reg('a', '2026-12-14'), reg('b', '2026-12-15'), reg('c', '2026-12-17')];
  assert.equal(L.bateuMetaNoRegistro(h, h[2], 3), true);
  assert.equal(L.bateuMetaNoRegistro(h, h[1], 3), false);
  assert.equal(L.bateuMetaNoRegistro([...h, reg('d', '2026-12-18')], reg('d', '2026-12-18'), 3), false, 'depois da meta não comemora de novo');
  assert.equal(L.bateuMetaNoRegistro([h[0], h[2], reg('x', '2026-12-17', { concluidoEm: '2026-12-17T20:00:00.000Z' })], reg('x', '2026-12-17', { concluidoEm: '2026-12-17T20:00:00.000Z' }), 3), false, 'segundo treino no mesmo dia não completa');
});

// ---------- peso ----------
test('peso: seletor de 30 a 200 kg de 0,5 em 0,5; valor fora do passo entra no lugar certo', () => {
  const o = L.opcoesPeso(); assert.equal(o.length, 341); assert.equal(o[0], 30); assert.equal(o[1], 30.5); assert.equal(o.at(-1), 200);
  const p = L.opcoesPeso(70.25); assert.equal(p.length, 342); assert.deepEqual(p.slice(80, 83), [70, 70.25, 70.5]);
  assert.equal(L.opcoesPeso(72).length, 341);
});

test('peso: registrar (um por data), validar, apagar e montar o gráfico', () => {
  let l = [];
  l = L.registrarPeso(l, { data: '2026-12-10', kg: 72.5 }, '2026-12-17');
  l = L.registrarPeso(l, { data: '2026-12-03', kg: '73' }, '2026-12-17');
  l = L.registrarPeso(l, { data: '2026-12-10', kg: 72 }, '2026-12-17'); // mesma data: substitui
  assert.deepEqual(l.map((p) => [p.data, p.kg]), [['2026-12-03', 73], ['2026-12-10', 72]]);
  assert.throws(() => L.registrarPeso(l, { data: '2026-12-18', kg: 70 }, '2026-12-17'), /futuro/);
  assert.throws(() => L.registrarPeso(l, { data: '2026-12-10', kg: 20 }, '2026-12-17'), /30 a 200/);
  assert.throws(() => L.registrarPeso(l, { data: '2026-12-10', kg: 'x' }, '2026-12-17'), /30 a 200/);
  const g = L.dadosGraficoPeso(l);
  assert.equal(g.pontos.length, 2); assert.deepEqual(g.pontos.map((p) => p.x), [0, 1]); assert.equal(g.atual, 72); assert.equal(g.variacao, -1);
  assert.ok(g.escala.min <= 72 && g.escala.max >= 73); assert.ok(g.rotulos.length >= 2); assert.ok(g.pontos.every((p) => p.recorde === false));
  assert.equal(L.dadosGraficoPeso([]).pontos.length, 0);
  assert.deepEqual(L.removerPeso(l, l[0].id).map((p) => p.data), ['2026-12-10']);
});
