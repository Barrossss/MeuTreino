// Sprint 28 (0.28.0): academia cheia, férias e volta. Máquina ocupada, volta sem exagero, pausa, cardio e pequenos confortos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../app/js/logica.js';
import * as MU from '../app/js/musculos.js';
import * as ME from '../app/js/metas.js';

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
