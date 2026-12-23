// Sprint 28 (0.28.0): academia cheia, férias e volta. Máquina ocupada, volta sem exagero, pausa, cardio e pequenos confortos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as L from '../app/js/logica.js';
import * as MU from '../app/js/musculos.js';
import * as ME from '../app/js/metas.js';
import * as PA from '../app/js/pausas.js';
import * as CA from '../app/js/cardio.js';
import * as C from '../app/js/conquistas.js';
import * as CP from '../app/js/copias.js';

const ler = (arq) => JSON.parse(readFileSync(new URL('../app/dados/' + arq, import.meta.url), 'utf8'));
const GRUPOS = ler('grupos.json');
const feminina = () => L.estadoDaFichaInicial(ler('ficha-inicial.json'));
const masculina = () => L.estadoDaFichaInicial(ler('ficha-masculina.json'));
const musculoDe = (e) => { const g = MU.gruposDoExercicio(e, GRUPOS).principal; return g === MU.OUTROS ? null : g; };
const ex = (id, extra = {}) => ({ id, nome: 'Ex ' + id, series: 3, reps: '10-12', carga: null, descanso: 60, anim: '', ...extra });
const reg = (id, data, exercicios, extra = {}) => ({ id, data, concluidoEm: data + 'T10:00:00.000Z', treinoId: 't', treinoNome: 'T', exercicios, ...extra });
const feito = (nome, carga, extra = {}) => ({ nome, carga, seriesFeitas: 3, seriesTotal: 3, ...extra });

// ---------- 1. máquina ocupada ----------
const nomes = (l) => l.map((x) => x.nome);
test('trocar hoje: o mesmo músculo vem primeiro, sem repetir exercício entre os grupos', () => {
  const t = feminina().treinos[0], alvo = t.exercicios[0]; // Leg press 45° (quadríceps)
  const op = L.opcoesDeTroca(t, alvo.id, 'feminina', musculoDe);
  assert.ok(op.mesmoMusculo.length >= 3, nomes(op.mesmoMusculo).join());
  assert.ok(op.mesmoMusculo.every((x) => musculoDe(x.catalogo ? { anim: x.id, nome: x.nome } : x) === 'Quadríceps'));
  assert.ok(nomes(op.mesmoMusculo).includes('Cadeira extensora') && nomes(op.mesmoMusculo).includes('Agachamento no smith'));
  const todos = [...nomes(op.mesmoMusculo), ...nomes(op.daFicha), ...nomes(op.animacoes)];
  assert.equal(new Set(todos).size, todos.length, 'nada repetido entre os grupos');
  assert.ok(!todos.includes(alvo.nome), 'o próprio exercício não aparece');
  // nada se perde: o conjunto é o mesmo de antes, só reagrupado
  const antes = L.opcoesDeTroca(t, alvo.id, 'feminina');
  assert.deepEqual([...todos].sort(), [...nomes(antes.daFicha), ...nomes(antes.animacoes)].sort());
});
test('trocar hoje: os da ficha do mesmo músculo vêm antes dos do catálogo', () => {
  const t = { id: 't', exercicios: [ex('a', { nome: 'Leg press 45°', anim: 'leg-press-45' }), ex('b', { nome: 'Cadeira extensora', anim: 'cadeira-extensora' })] };
  const op = L.opcoesDeTroca(t, 'a', 'feminina', musculoDe);
  assert.deepEqual(nomes(op.mesmoMusculo), ['Cadeira extensora', 'Passada/afundo com halteres', 'Agachamento no smith']); // ficha primeiro, depois a ordem do catálogo
  assert.deepEqual(op.mesmoMusculo.map((x) => !!x.catalogo), [false, true, true]);
  assert.deepEqual(op.daFicha, []);
});
test('trocar hoje: exercício criado pela pessoa, sem músculo conhecido, mantém a ordem de sempre', () => {
  const t = { id: 't', exercicios: [ex('a', { nome: 'Invenção minha' }), ex('b', { nome: 'Outra coisa' })] };
  const op = L.opcoesDeTroca(t, 'a', 'feminina', musculoDe);
  assert.deepEqual(op.mesmoMusculo, []);
  assert.deepEqual(nomes(op.daFicha), ['Outra coisa']);
  assert.equal(op.animacoes.length, L.ANIMACOES.length);
  assert.deepEqual(L.opcoesDeTroca(t, 'a', 'feminina', () => null).animacoes, op.animacoes, 'sem dados de músculo, idem');
});
test('trocar hoje: nome conhecido sem animação também acha o músculo; a ficha masculina oferece as animações dela', () => {
  const t = { id: 't', exercicios: [ex('a', { nome: 'Rosca direta' })] };
  const op = L.opcoesDeTroca(t, 'a', 'masculina', musculoDe);
  assert.ok(op.mesmoMusculo.length && op.mesmoMusculo.every((x) => x.id.startsWith('masc/')));
  assert.ok(nomes(op.mesmoMusculo).includes('Rosca martelo'));
  const tm = masculina().treinos[0], om = L.opcoesDeTroca(tm, tm.exercicios[0].id, 'masculina', musculoDe);
  assert.ok(om.mesmoMusculo.length && om.animacoes.every((a) => a.id.startsWith('masc/')));
});
test('trocar hoje: a troca entra com a última carga daquele exercício; sem histórico, a da ficha ou nada', () => {
  const h = [reg('1', '2026-12-01', [feito('Cadeira extensora', 30)]), reg('2', '2026-12-10', [feito('Cadeira extensora', 35)]), reg('3', '2026-12-11', [feito('Abdominal no solo', null)])];
  assert.equal(L.cargaDaTroca(h, 'Cadeira extensora'), 35);
  assert.equal(L.cargaDaTroca(h, 'Cadeira extensora', 20), 35, 'o que foi feito vale mais que a ficha');
  assert.equal(L.cargaDaTroca(h, 'Agachamento no smith'), null);
  assert.equal(L.cargaDaTroca(h, 'Agachamento no smith', 20), 20);
  assert.equal(L.cargaDaTroca(h, 'Abdominal no solo'), null);
  const base = feminina(), t = base.treinos[0], s = L.iniciarSessao(t);
  const r = L.trocarExercicioHoje(s, t.exercicios[0].id, { nome: 'Cadeira extensora', anim: 'cadeira-extensora', carga: L.cargaDaTroca(h, 'Cadeira extensora') });
  assert.equal(r.sessao.cargas[t.exercicios[0].id], 35);
});

// ---------- 2. volta sem exagero ----------
const ultima = (data, carga, extra = {}) => ({ data, carga, seriesFeitas: 3, seriesTotal: 3, ...extra });
const HOJE = '2026-12-23', ha = (n) => L.isoDeDiaNum(L.diaNum(HOJE) - n);
test('volta: com 14 dias ou mais sem o exercício, nunca sugere aumento; sugere uns 10% a menos em kg inteiro', () => {
  assert.equal(L.DIAS_VOLTA, 14);
  assert.equal(L.sugestaoCarga(ultima(ha(13), 40), 40, HOJE), 42, 'com 13 dias, como sempre');
  assert.equal(L.sugestaoCarga(ultima(ha(14), 40), 40, HOJE), 36);
  assert.equal(L.sugestaoCarga(ultima(ha(90), 45), 45, HOJE), 41);
  assert.equal(L.sugestaoCarga(ultima(ha(20), 42.5), null, HOJE), 38);
  assert.equal(L.sugestaoCarga(ultima(ha(20), 5), 5, HOJE), 4, 'pelo menos 1 kg a menos');
  assert.equal(L.sugestaoCarga(ultima(ha(20), 2), 2, HOJE), 1);
  assert.equal(L.sugestaoCarga(ultima(ha(20), 1), 1, HOJE), null, 'nunca abaixo de 1 kg: não há o que sugerir');
  assert.equal(L.sugestaoCarga(ultima(ha(20), 40, { seriesFeitas: 1, abaixo: true }), 40, HOJE), 36, 'vale mesmo se a última vez ficou incompleta');
});
test('volta: só sugestão; some se a carga já está mais leve, se não há carga e sem a data de hoje nada muda', () => {
  assert.equal(L.sugestaoCarga(ultima(ha(20), 40), 36, HOJE), null);
  assert.equal(L.sugestaoCarga(ultima(ha(20), 40), 30, HOJE), null);
  assert.equal(L.sugestaoCarga(ultima(ha(20), 40), 37, HOJE), 36);
  assert.equal(L.sugestaoCarga(ultima(ha(20), null), 40, HOJE), null);
  assert.equal(L.sugestaoCarga(null, 40, HOJE), null);
  assert.equal(L.sugestaoCarga(ultima(ha(20), 40), 40), 42, 'sem a data de hoje, a regra antiga');
  assert.equal(L.sugestaoCarga(ultima(ha(-3), 40), 40, HOJE), 42, 'data no futuro (relógio mexido) não conta como volta');
});
test('volta: conta a última vez DAQUELE exercício, não o último treino', () => {
  const h = [reg('1', ha(30), [feito('Leg', 40)]), reg('2', ha(1), [feito('Extensora', 30)])];
  assert.equal(L.sugestaoCarga(L.ultimaVez(h, 'Leg'), 40, HOJE), 36);
  assert.equal(L.sugestaoCarga(L.ultimaVez(h, 'Extensora'), 30, HOJE), 32);
});
test('volta: o aviso de carga parada não pede mais esforço de quem está voltando', () => {
  const h = (dias) => dias.map((d, i) => reg('p' + i, ha(d), [feito('Leg', 40)]));
  assert.equal(ME.treinosParado(h([41, 38, 35, 33, 13]), 'Leg', HOJE), 4);
  assert.equal(ME.treinosParado(h([42, 39, 36, 34, 14]), 'Leg', HOJE), 0);
});

// ---------- 3. férias (pausa) ----------
const semana = (n, dias = [0, 2, 4], extra = {}) => dias.map((d) => { const data = L.isoDeDiaNum(L.diaNum('2026-11-02') + 7 * n + d); return reg('s' + n + '-' + d, data, [feito('Leg', 40)], { ...extra }); });
const P = (ini, fim = null) => ({ ini, fim });

test('normalizarPausas: ignora item estranho, ordena e junta o que se sobrepõe', () => {
  assert.deepEqual(PA.normalizarPausas(null), []);
  assert.deepEqual(PA.normalizarPausas('x'), []);
  assert.deepEqual(PA.normalizarPausas([null, 3, {}, { ini: '2026-12-01' }, P('2026-02-30', '2026-03-05'), P('ontem'), P('2026-12-10', '2026-12-01'), P('1990-01-01', '1990-02-01'), { ini: '2026-12-01', fim: 'x' }]), []);
  assert.deepEqual(PA.normalizarPausas([P('2026-12-20', '2026-12-25'), P('2026-12-01', '2026-12-05'), { ini: '2026-12-04', fim: '2026-12-10', lixo: 1 }]), [P('2026-12-01', '2026-12-10'), P('2026-12-20', '2026-12-25')]);
  assert.deepEqual(PA.normalizarPausas([P('2026-12-01', '2026-12-05'), P('2026-12-05', '2026-12-06')]), [P('2026-12-01', '2026-12-06')]);
  assert.deepEqual(PA.normalizarPausas([P('2026-12-01', '2026-12-05'), P('2026-12-06', '2026-12-07')]).length, 2, 'vizinhos não se sobrepõem');
  assert.deepEqual(PA.normalizarPausas([P('2026-12-01'), P('2026-12-05', '2026-12-06')]), [P('2026-12-01')], 'aberta absorve');
  assert.deepEqual(PA.normalizarPausas([P('2026-12-01', '2026-12-09'), P('2026-12-03', '2026-12-04')]), [P('2026-12-01', '2026-12-09')], 'dentro');
});
test('pausas: marcar, editar, apagar e "Voltar agora"', () => {
  let l = PA.salvarPausa([], { ini: '2026-12-20', fim: '' });
  assert.deepEqual(l, [P('2026-12-20')]);
  assert.equal(PA.pausaEm(l, '2026-12-19'), null); assert.deepEqual(PA.pausaEm(l, '2027-03-01'), P('2026-12-20'));
  assert.equal(PA.textoEmPausa(l[0]), 'Em pausa'); assert.equal(PA.textoEmPausa(P('2026-12-20', '2027-01-10')), 'Em pausa até 10/01');
  l = PA.salvarPausa(l, { ini: '2026-12-18', fim: '2026-12-30' }, '2026-12-20');
  assert.deepEqual(l, [P('2026-12-18', '2026-12-30')]);
  assert.deepEqual(PA.encerrarPausa(l, '2026-12-23'), [P('2026-12-18', '2026-12-22')], 'o dia de hoje já não é pausa');
  assert.deepEqual(PA.encerrarPausa(l, '2026-12-18'), [], 'começou hoje: some');
  assert.deepEqual(PA.encerrarPausa(l, '2027-01-05'), l, 'sem pausa hoje: nada muda');
  assert.deepEqual(PA.removerPausa(l, '2026-12-18'), []);
  assert.throws(() => PA.salvarPausa([], { ini: '', fim: '' }), /começa/);
  assert.throws(() => PA.salvarPausa([], { ini: '2026-12-20', fim: '2026-12-19' }), /antes do começo/);
  assert.equal(PA.textoPeriodo(P('2026-12-01', '2026-12-10')), '01/12/2026 a 10/12/2026'); assert.equal(PA.textoPeriodo(P('2026-12-01')), 'desde 01/12/2026'); assert.equal(PA.textoPeriodo(P('2026-12-01', '2026-12-01')), '01/12/2026');
});

test('sequência: semana de férias sem meta não quebra nem soma; com meta, soma', () => {
  const h = [...semana(0), ...semana(1), ...semana(4)]; // semanas 2 e 3 vazias
  const hoje = '2026-12-04'; // sexta da semana 4
  assert.equal(C.sequenciaMeta(h, hoje, 3), 1, 'sem pausa, o buraco quebra');
  assert.equal(C.sequenciaMeta(h, hoje, 3, [P('2026-11-16', '2026-11-29')]), 3, 'as duas semanas vazias ficam neutras');
  assert.equal(C.sequenciaMeta(h, hoje, 3, [P('2026-11-18', '2026-11-18'), P('2026-11-25', '2026-11-25')]), 3, 'basta um dia de pausa na semana');
  assert.equal(C.sequenciaMeta(h, hoje, 3, [P('2026-11-16', '2026-11-22')]), 1, 'semana 3 sem pausa: quebra');
  const meio = [...h, ...semana(2, [0])]; // treinou um dia na semana 2 das férias
  assert.equal(C.sequenciaMeta(meio, hoje, 3, [P('2026-11-16', '2026-11-29')]), 3, 'abaixo da meta: neutra');
  const bateu = [...h, ...semana(2)];
  assert.equal(C.sequenciaMeta(bateu, hoje, 3, [P('2026-11-16', '2026-11-29')]), 4, 'bateu a meta nas férias: soma');
  assert.equal(C.sequenciaMeta([...semana(0), ...semana(1)], '2027-02-01', 3, [P('2026-11-16')]), 2, 'férias sem volta marcada guardam a sequência');
  assert.equal(C.sequenciaMeta([], hoje, 3, [P('2026-11-16')]), 0);
});
test('sequência de semanas com treino (calendário): mesma regra, semana neutra quando não treinou', () => {
  const h = [...semana(0, [0]), ...semana(1, [0]), ...semana(4, [0])], hoje = '2026-12-04';
  assert.equal(L.sequenciaSemanas(h, hoje), 1);
  assert.equal(L.sequenciaSemanas(h, hoje, [P('2026-11-16', '2026-11-29')]), 3);
  assert.equal(L.sequenciaSemanas([...h, ...semana(2, [1])], hoje, [P('2026-11-16', '2026-11-29')]), 4, 'treinou nas férias: soma');
  assert.equal(L.sequenciaSemanas([], hoje, [P('2026-11-16')]), 0);
});
test('conquistas de semanas: férias no meio não quebram; sem meta nas férias não soma', () => {
  const h = [...semana(0), ...semana(2), ...semana(3)], ctx = { meta: 3 }, q = (pausas, id) => C.conquistas(h, { ...ctx, pausas }).find((c) => c.id === id);
  assert.equal(q([], 'semanas-4').atual, 2);
  assert.equal(q([P('2026-11-09', '2026-11-15')], 'semanas-4').atual, 3);
  assert.equal(q([P('2026-11-09', '2026-11-15')], 'semanas-2').data, '2026-11-20', 'a 2ª semana da sequência é a da semana 2');
  assert.equal(C.contextoConquistas({ treinos: [], config: {}, pausas: [P('2026-11-09')] }).pausas.length, 1);
});

const comPausas = () => { const e = feminina(); e.nome = 'Teste'; e.historico = semana(0); e.pausas = [P('2026-12-01', '2026-12-10'), P('2027-01-05')]; return e; };
test('dados: as férias sobrevivem a exportar/importar, migrar, cópia de segurança e troca de ficha', () => {
  const e = comPausas();
  assert.deepEqual(L.importar(L.exportar(e)).pausas, e.pausas);
  const antigo = JSON.parse(L.exportar(e)); antigo.versao = 2; delete antigo.peso;
  assert.deepEqual(L.importar(JSON.stringify(antigo)).pausas, e.pausas, 'migração do esquema 2 mantém');
  assert.deepEqual(L.migrar(antigo).pausas, e.pausas);
  const copia = L.lerCopia(L.textoDaCopia(L.montarCopia({ dados: e, versaoOrigem: '0.28.0' })));
  assert.deepEqual(copia.estado.pausas, e.pausas);
  assert.equal(L.conferirDados(copia.estado, copia).ok, true);
  assert.deepEqual(L.conferirDados({ ...copia.estado, pausas: [e.pausas[0]] }, copia).problemas, ['pausas a menos']);
  const { pausas: _p, ...sem } = copia.estado;
  assert.ok(!L.conferirDados(sem, copia).ok);
  assert.deepEqual(L.trocarFicha(e, ler('ficha-masculina.json'), 'masculina').pausas, e.pausas);
  assert.deepEqual(L.aplicarFicha(e, { treinos: e.treinos, semana: e.semana }, 'substituir').pausas, e.pausas);
});
test('dados: backup antigo sem o campo abre como hoje; lixo no campo é ignorado; o esquema continua 3', () => {
  const e = feminina(); e.nome = 'Teste';
  const lido = L.importar(L.exportar(e));
  assert.equal('pausas' in lido, false); assert.equal(lido.versao, 3);
  assert.equal('pausas' in L.importar(L.exportar({ ...e, pausas: 'abc' })), false);
  assert.equal('pausas' in L.importar(L.exportar({ ...e, pausas: [{ ini: 1 }] })), false);
});
test('dados: juntar backups une as férias; a encerrada vale mais que a mesma pausa aberta', () => {
  const aqui = { ...comPausas(), pausas: [P('2026-12-01', '2026-12-09')] };
  const outro = { ...comPausas(), pausas: [P('2026-12-01'), P('2026-07-01', '2026-07-15')] };
  const j = CP.juntarBackup(aqui, outro);
  assert.deepEqual(j.estado.pausas, [P('2026-07-01', '2026-07-15'), P('2026-12-01', '2026-12-09')]);
  assert.equal(j.ferias, true);
  assert.equal(CP.juntarBackup(aqui, aqui).ferias, false);
  assert.deepEqual(CP.juntarBackup(aqui, { historico: [], peso: [] }).estado.pausas, aqui.pausas, 'backup antigo não apaga');
  assert.equal('pausas' in CP.juntarBackup({ historico: [], peso: [] }, { historico: [], peso: [] }).estado, false);
  assert.deepEqual(PA.unirPausas([P('2026-12-01')], [P('2026-12-01', '2026-12-09')]), [P('2026-12-01', '2026-12-09')], 'encerrada do outro lado também vale');
});
test('dados: a cópia automática guarda quando há férias, mesmo sem treino', () => {
  const e = { ...feminina(), nome: 'Teste' };
  assert.equal(CP.valeGuardar(e, null), false);
  assert.equal(CP.valeGuardar({ ...e, pausas: [P('2026-12-01')] }, null), true);
  assert.equal(CP.valeGuardar({ ...e, pausas: [P('2026-12-01')] }, L.exportar(e)), true, 'mudou: guarda');
});

// ---------- 4. cardio ----------
const CD = (id, data, extra = {}) => ({ id, data, tipo: 'esteira', min: 30, ...extra });
test('cardio: minutos de 1 a 600 e distância de 0 a 200 km, com vírgula', () => {
  assert.deepEqual(['1', '30', ' 600 ', 45].map(CA.lerMinutos), [1, 30, 600, 45]);
  assert.deepEqual(['0', '601', '', '1,5', 'abc', '-3', null, undefined].map(CA.lerMinutos), Array(8).fill(null));
  assert.deepEqual(['3,5', '3.5', '0', '200', '5,25', '4 km', 7].map(CA.lerKm), [3.5, 3.5, 0, 200, 5.25, 4, 7]);
  assert.deepEqual(['', '  ', undefined, null].map(CA.lerKm), Array(4).fill(undefined));
  assert.deepEqual(['200,5', '201', '-1', 'abc', '3,555', '1.000'].map(CA.lerKm), Array(6).fill(null));
});
test('cardio: registrar, editar e apagar; os erros aparecem em português', () => {
  const hoje = '2026-12-23';
  let l = CA.salvarCardio(undefined, { data: hoje, tipo: 'bicicleta', min: '25', km: '' }, hoje);
  assert.equal(l.length, 1); assert.deepEqual({ ...l[0], id: 'x' }, { id: 'x', data: hoje, tipo: 'bicicleta', min: 25 }, 'sem distância, sem o campo km');
  l = CA.salvarCardio(l, { data: '2026-12-01', tipo: 'caminhada', min: 40, km: '3,2' }, hoje);
  assert.deepEqual(l.map((c) => c.data), [hoje, '2026-12-01'], 'mais recente primeiro');
  const editado = CA.salvarCardio(l, { data: '2026-12-02', tipo: 'escada', min: '12', km: '1' }, hoje, l[1].id);
  assert.equal(editado.length, 2); assert.deepEqual(editado[1], { id: l[1].id, data: '2026-12-02', tipo: 'escada', min: 12, km: 1 });
  assert.deepEqual(CA.removerCardio(editado, editado[0].id), [editado[1]]);
  const tenta = (x) => () => CA.salvarCardio([], { data: hoje, tipo: 'esteira', min: '30', km: '', ...x }, hoje);
  assert.throws(tenta({ data: '' }), /data válida/); assert.throws(tenta({ data: '2026-12-24' }), /futuro/); assert.throws(tenta({ tipo: 'natacao' }), /tipo/);
  assert.throws(tenta({ min: '' }), /Minutos: de 1 a 600/); assert.throws(tenta({ min: '601' }), /Minutos/); assert.throws(tenta({ km: '201' }), /Distância: de 0 a 200 km/);
  assert.deepEqual(CA.TIPOS_CARDIO.map((t) => t[1]), ['Esteira', 'Bicicleta', 'Elíptico', 'Escada', 'Caminhada', 'Outro']);
  assert.equal(CA.textoCardio({ min: 30, km: 3.5 }), '30\u00a0min · 3,5\u00a0km'); assert.equal(CA.textoCardio({ min: 30 }), '30\u00a0min');
});
test('cardio: item estranho é ignorado, tipo desconhecido vira "outro" e id repetido entra uma vez', () => {
  assert.deepEqual(CA.normalizarCardio('x'), []);
  assert.deepEqual(CA.normalizarCardio([null, 3, {}, { data: '2026-12-01' }, CD('a', '2026-02-30'), CD('b', '2026-12-01', { min: 0 }), CD('c', 'ontem')]), []);
  assert.deepEqual(CA.normalizarCardio([CD('a', '2026-12-01', { tipo: 'natacao', km: 'muito', lixo: 1 }), CD('a', '2026-12-05')]), [{ id: 'a', data: '2026-12-01', tipo: 'outro', min: 30 }]);
  assert.ok(CA.normalizarCardio([{ data: '2026-12-01', tipo: 'escada', min: 10 }])[0].id, 'sem id, ganha um');
});
test('cardio: minutos por semana, de segunda a domingo, até a atual', () => {
  const l = [CD('a', '2026-12-21', { min: 20, km: 2.1 }), CD('b', '2026-12-23', { min: 25, km: 1.2 }), CD('c', '2026-12-20', { min: 40 }), CD('d', '2026-09-01', { min: 99 })];
  const s = CA.cardioPorSemana(l, '2026-12-23', 3);
  assert.deepEqual(s.map((x) => [x.ini, x.fim, x.min, x.vezes, x.km, x.atual]), [['2026-12-07', '2026-12-13', 0, 0, 0, false], ['2026-12-14', '2026-12-20', 40, 1, 0, false], ['2026-12-21', '2026-12-27', 45, 2, 3.3, true]]);
  assert.equal(CA.cardioPorSemana([], '2026-12-23').length, 12);
});

const comCardio = () => { const e = feminina(); e.nome = 'Teste'; e.historico = semana(0); e.cardio = [CD('c1', '2026-12-01', { km: 3.5 }), CD('c2', '2026-11-03', { tipo: 'bicicleta', min: 45 })]; return e; };
test('dados: o cardio sobrevive a exportar/importar, migrar, cópia de segurança e troca de ficha', () => {
  const e = comCardio();
  assert.deepEqual(L.importar(L.exportar(e)).cardio, e.cardio);
  const antigo = JSON.parse(L.exportar(e)); antigo.versao = 2; delete antigo.peso;
  assert.deepEqual(L.importar(JSON.stringify(antigo)).cardio, e.cardio);
  assert.deepEqual(L.migrar(antigo).cardio, e.cardio);
  const copia = L.lerCopia(L.textoDaCopia(L.montarCopia({ dados: e, versaoOrigem: '0.28.0' })));
  assert.deepEqual(copia.estado.cardio, e.cardio);
  assert.equal(L.conferirDados(copia.estado, copia).ok, true);
  assert.deepEqual(L.conferirDados({ ...copia.estado, cardio: [e.cardio[0]] }, copia).problemas, ['cardio a menos']);
  const { cardio: _c, ...sem } = copia.estado;
  assert.ok(!L.conferirDados(sem, copia).ok);
  assert.deepEqual(L.trocarFicha(e, ler('ficha-masculina.json'), 'masculina').cardio, e.cardio);
  assert.deepEqual(L.aplicarFicha(e, { treinos: e.treinos, semana: e.semana }, 'substituir').cardio, e.cardio);
});
test('dados: backup antigo sem cardio abre como hoje; lixo no campo é ignorado; o esquema continua 3', () => {
  const e = feminina(); e.nome = 'Teste';
  const lido = L.importar(L.exportar(e));
  assert.equal('cardio' in lido, false); assert.equal(lido.versao, 3);
  assert.equal('cardio' in L.importar(L.exportar({ ...e, cardio: 'abc' })), false);
  assert.equal('cardio' in L.importar(L.exportar({ ...e, cardio: [{ data: 1 }] })), false);
});
test('dados: juntar backups não repete cardio (pelo id) e a cópia automática guarda quando só há cardio', () => {
  const aqui = comCardio(), outro = { ...comCardio(), cardio: [CD('c1', '2026-12-09', { min: 99 }), CD('c3', '2026-12-05')] };
  const j = CP.juntarBackup(aqui, outro);
  assert.deepEqual(j.estado.cardio.map((c) => [c.id, c.min]), [['c3', 30], ['c1', 30], ['c2', 45]], 'do repetido fica o daqui');
  assert.equal(j.cardios, 1);
  assert.equal(CP.juntarBackup(aqui, aqui).cardios, 0);
  assert.deepEqual(CP.juntarBackup(aqui, { historico: [], peso: [] }).estado.cardio, aqui.cardio, 'backup antigo não apaga');
  assert.equal('cardio' in CP.juntarBackup({ historico: [], peso: [] }, { historico: [], peso: [] }).estado, false);
  const vazio = { ...feminina(), nome: 'Teste' };
  assert.equal(CP.valeGuardar({ ...vazio, cardio: [CD('c1', '2026-12-01')] }, null), true);
});
test('cardio fica fora de tudo que é de treino: histórico, volume, sequência, meta e conquistas não mudam', () => {
  const h = historicoInventado(31, 260), muito = Array.from({ length: 200 }, (_, i) => CD('x' + i, L.isoDeDiaNum(L.diaNum('2026-12-23') - i), { min: 600, km: 200 }));
  const com = L.importar(L.exportar({ ...feminina(), nome: 'Teste', historico: h, cardio: muito })), sem = L.importar(L.exportar({ ...feminina(), nome: 'Teste', historico: h }));
  assert.equal(com.cardio.length, 200);
  assert.deepEqual(com.historico, sem.historico, 'nenhum cardio entra no histórico');
  for (const arq of ['conquistas.js', 'metas.js', 'musculos.js']) assert.ok(!/cardio/i.test(readFileSync(new URL('../app/js/' + arq, import.meta.url), 'utf8')), arq + ' não olha o cardio');
});

// ---------- cardio: animações (os arquivos vêm de outra sessão; o app só pede o que dados/cardio.json lista) ----------
const TIPOS_COM_ANIMACAO = ['esteira', 'bicicleta', 'eliptico', 'escada', 'caminhada'];
test('animação do cardio: pela lista; a masculina quando há e a ficha é a masculina; "outro" nunca tem', () => {
  const tem = ['cardio-esteira', 'masc/cardio-esteira', 'cardio-bicicleta', 'cardio-outro'];
  assert.equal(CA.animDoCardio('esteira', 'feminina', tem), 'cardio-esteira');
  assert.equal(CA.animDoCardio('esteira', 'masculina', tem), 'masc/cardio-esteira');
  assert.equal(CA.animDoCardio('bicicleta', 'masculina', tem), 'cardio-bicicleta', 'sem a masculina, a padrão');
  assert.equal(CA.animDoCardio('eliptico', 'feminina', tem), '', 'arquivo que ainda não existe');
  assert.equal(CA.animDoCardio('outro', 'feminina', tem), '');
  assert.equal(CA.animDoCardio(undefined, 'feminina', tem), '');
  assert.equal(CA.animDoCardio('esteira', 'feminina'), '');
  assert.deepEqual(TIPOS_COM_ANIMACAO, CA.TIPOS_CARDIO.map((t) => t[0]).filter((t) => t !== 'outro'));
});
test('animação do cardio: dados/cardio.json bate com os arquivos (rode node ferramentas/gerar-miniaturas.mjs ao receber um)', () => {
  const app = new URL('../app/', import.meta.url), { animacoes } = JSON.parse(readFileSync(new URL('dados/cardio.json', app), 'utf8'));
  const arquivos = ['', 'masc/'].flatMap((p) => readdirSync(new URL('animacoes/' + p, app)).filter((f) => /^cardio-.*\.webp$/.test(f)).map((f) => p + f.replace('.webp', ''))).sort();
  assert.deepEqual(animacoes, arquivos, 'rode node ferramentas/gerar-miniaturas.mjs');
  for (const a of animacoes) {
    assert.ok(TIPOS_COM_ANIMACAO.includes(a.replace(/^masc\//, '').replace(/^cardio-/, '')), 'id fora do combinado: ' + a);
    assert.ok(existsSync(new URL(`animacoes/mini/${a}.webp`, app)), 'falta a miniatura de ' + a);
  }
});
test('animação do cardio: fora da Biblioteca e das trocas; o service worker guarda a lista e as miniaturas', () => {
  const app = new URL('../app/', import.meta.url), texto = (a) => readFileSync(new URL(a, app), 'utf8');
  assert.ok(![...L.ANIMACOES, ...L.ANIMACOES_MASC].some((a) => a.id.includes('cardio')));
  assert.ok(!texto('dados/biblioteca.json').includes('cardio-') && !texto('dados/como-fazer.json').includes('cardio-'));
  assert.ok(/'dados\/cardio\.json'/.test(texto('sw.js')) && /novo\.match\('dados\/cardio\.json'\)/.test(texto('sw.js')));
});

// ---------- sem pausa e sem cardio, os números são os da 0.27.0 ----------
// Gabarito calculado com os módulos da 0.27.0 (commit 7a80571) sobre históricos inventados pelo mesmo gerador abaixo.
function historicoInventado(semente, n) {
  let s = semente;
  const sorte = () => (s = (s * 48271) % 2147483647) / 2147483647, entre = (a, b) => a + Math.floor(sorte() * (b - a + 1));
  const lista = ['Leg', 'Supino', 'Remada', 'Rosca', 'Prancha'];
  return Array.from({ length: n }, (_, i) => {
    const data = new Date(Date.UTC(2026, 11, 23) - entre(0, 500) * 86400000).toISOString().slice(0, 10);
    return { id: 'g' + i, data, concluidoEm: `${data}T${String(10 + (i % 10)).padStart(2, '0')}:00:00.000Z`, treinoId: 't' + entre(1, 3), treinoNome: 'T',
      exercicios: Array.from({ length: entre(1, 3) }, () => { const nome = lista[entre(0, 4)], feitas = entre(1, 4); return nome === 'Prancha' ? { nome, tipo: 'tempo', tempo: entre(20, 90), seriesFeitas: feitas, seriesTotal: 4, reps: '' } : { nome, carga: entre(5, 120), seriesFeitas: feitas, seriesTotal: 4, reps: '10-12' }; }) };
  });
}
const GABARITO = [
  [7,120,2,{"volume":332916,"seqMeta":"1,2,1","seqSem":"5,3,2","meta":"1,1,1","conquistas":"treinos-1=2025-08-11 treinos-10=2025-09-09 treinos-25=2025-11-06 treinos-50=2026-03-13 treinos-100=2026-09-29 treinos-200=120 semanas-2=2025-09-06 semanas-4=3 semanas-8=3 semanas-12=3 semanas-26=3 semanas-52=3 volume-1=2025-08-11 volume-10=2025-08-15 volume-50=2025-10-06 volume-100=2025-12-09 volume-500=332916 recordes-1=2025-08-30 recordes-10=2025-11-07 recordes-50=17 constancia-3dias=2025-08-15 constancia-ficha=2026-04-24 forca-dobro=2025-08-15"}],
  [31,260,3,{"volume":752256,"seqMeta":"4,0,1","seqSem":"26,14,7","meta":"1,2,2","conquistas":"treinos-1=2025-08-10 treinos-10=2025-08-28 treinos-25=2025-09-20 treinos-50=2025-10-28 treinos-100=2026-02-20 treinos-200=2026-08-22 semanas-2=2025-08-22 semanas-4=2025-09-06 semanas-8=6 semanas-12=6 semanas-26=6 semanas-52=6 volume-1=2025-08-10 volume-10=2025-08-15 volume-50=2025-09-02 volume-100=2025-09-29 volume-500=2026-06-30 recordes-1=2025-08-11 recordes-10=2025-11-11 recordes-50=16 constancia-3dias=2025-08-16 constancia-ficha=2025-08-22 forca-dobro=2025-08-11"}],
  [99,420,1,{"volume":1323636,"seqMeta":"22,10,31","seqSem":"22,10,31","meta":"3,2,5","conquistas":"treinos-1=2025-08-10 treinos-10=2025-08-20 treinos-25=2025-09-08 treinos-50=2025-10-09 treinos-100=2025-12-10 treinos-200=2026-05-01 semanas-2=2025-08-11 semanas-4=2025-08-25 semanas-8=2025-09-22 semanas-12=2025-10-20 semanas-26=2026-01-27 semanas-52=50 volume-1=2025-08-10 volume-10=2025-08-13 volume-50=2025-09-02 volume-100=2025-09-17 volume-500=2026-03-02 recordes-1=2025-08-11 recordes-10=2025-10-01 recordes-50=25 constancia-3dias=2025-08-13 constancia-ficha=2025-09-07 forca-dobro=2025-10-12"}],
  [1234,60,4,{"volume":174528,"seqMeta":"0,0,0","seqSem":"2,4,6","meta":"0,0,0","conquistas":"treinos-1=2025-08-21 treinos-10=2025-11-27 treinos-25=2026-03-28 treinos-50=2026-11-02 treinos-100=60 treinos-200=60 semanas-2=0 semanas-4=0 semanas-8=0 semanas-12=0 semanas-26=0 semanas-52=0 volume-1=2025-08-21 volume-10=2025-09-18 volume-50=2026-01-19 volume-100=2026-05-10 volume-500=174528 recordes-1=2025-09-12 recordes-10=2026-06-12 recordes-50=10 constancia-3dias=2026-11-07 constancia-ficha=2025-12-10 forca-dobro=2025-09-12"}],
];
test('sem pausa e sem cardio: sequências, meta, conquistas e volume dão exatamente os números de antes', () => {
  const HOJES = ['2026-12-23', '2026-09-30', '2026-03-02'];
  for (const [semente, n, meta, antes] of GABARITO) {
    const h = historicoInventado(semente, n);
    for (const pausas of [undefined, []]) {
      const agora = {
        volume: Math.round(h.reduce((v, r) => v + L.volumeTotal(r), 0)),
        seqMeta: HOJES.map((d) => C.sequenciaMeta(h, d, meta, pausas)).join(),
        seqSem: HOJES.map((d) => L.sequenciaSemanas(h, d, pausas)).join(),
        meta: HOJES.map((d) => L.progressoMeta(h, d, meta).feitos).join(),
        conquistas: C.conquistas(h, { meta, diasFicha: 3, idsFicha: new Set(['t1', 't2', 't3']), pausas }).map((c) => `${c.id}=${c.data || Math.round(c.atual * 100) / 100}`).join(' '),
      };
      assert.deepEqual(agora, antes, 'semente ' + semente);
    }
  }
});
