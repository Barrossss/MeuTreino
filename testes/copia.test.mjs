import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../app/js/logica.js';

const ficha = JSON.parse(readFileSync(new URL('../app/dados/ficha-inicial.json', import.meta.url), 'utf8'));
const estadoCom = (n = 3) => {
  const e = L.estadoDaFichaInicial(ficha); e.nome = 'Teste';
  e.historico = Array.from({ length: n }, (_, i) => ({ id: 'h' + i, data: '2026-12-0' + (i + 1), treinoId: e.treinos[0].id, treinoNome: 'X', exercicios: [] }));
  return e;
};
const guardada = (e, extra = {}) => L.lerCopia(L.textoDaCopia({ ...L.montarCopia({ dados: e, versaoOrigem: '0.11.0', agora: new Date('2026-12-17T12:00:00Z') }), ...extra }));

test('montarCopia: mesmo conteúdo do backup, versão de origem e data; lerCopia devolve o estado validado', () => {
  const e = estadoCom();
  const c = L.montarCopia({ dados: e, versaoOrigem: '0.11.0', agora: new Date('2026-12-17T12:00:00Z') });
  assert.equal(c.versaoOrigem, '0.11.0'); assert.equal(c.criadaEm, '2026-12-17T12:00:00.000Z'); assert.equal(c.conferida, false);
  assert.equal(c.dados, L.exportar(e, new Date('2026-12-17T12:00:00Z')));
  const lida = guardada(e);
  assert.equal(lida.estado.historico.length, 3); assert.equal(lida.estado.nome, 'Teste');
  assert.equal(L.dataDaCopia(lida).length, 10);
});

test('lerCopia: texto inválido, formato errado ou backup corrompido dentro viram null', () => {
  assert.equal(L.lerCopia(null), null); assert.equal(L.lerCopia(''), null); assert.equal(L.lerCopia('{ruim'), null);
  assert.equal(L.lerCopia(JSON.stringify({ formato: 9, dados: '{}', criadaEm: 'x' })), null);
  assert.equal(L.lerCopia(JSON.stringify({ formato: 1, dados: '{"app":"outro"}', criadaEm: 'x' })), null);
});

test('conferirDados: dados iguais passam; histórico menor, fichas ou nome perdidos falham', () => {
  const e = estadoCom(), c = guardada(e);
  assert.equal(L.conferirDados(structuredClone(e), c).ok, true);
  const mais = structuredClone(e); mais.historico.push({ id: 'n', data: '2026-12-10', exercicios: [] });
  assert.equal(L.conferirDados(mais, c).ok, true); // cresceu: tudo bem
  const menos = structuredClone(e); menos.historico.pop();
  assert.deepEqual(L.conferirDados(menos, c).problemas, ['histórico a menos']);
  const semFicha = structuredClone(e); semFicha.treinos = [];
  assert.ok(L.conferirDados(semFicha, c).problemas.includes('fichas a menos'));
  const semNome = structuredClone(e); semNome.nome = null;
  assert.ok(L.conferirDados(semNome, c).problemas.includes('nome perdido'));
  assert.equal(L.conferirDados(null, c).ok, false);
  assert.equal(L.conferirDados({ versao: 1, treinos: 'x', historico: [], semana: [] }, c).ok, false);
  assert.equal(L.conferirDados({ ...structuredClone(e), versao: 99 }, c).ok, false);
});

test('decidirPosCarga: cópia pendente + dados ok = ok; dados ruins = restaurar; erro = restaurar; sem cópia e erro = preservar', () => {
  const e = estadoCom(), c = guardada(e);
  assert.equal(L.decidirPosCarga({ copia: c, estado: structuredClone(e), erro: null }).acao, 'ok');
  const ruim = structuredClone(e); ruim.historico = [];
  const r = L.decidirPosCarga({ copia: c, estado: ruim, erro: null });
  assert.equal(r.acao, 'restaurar'); assert.equal(r.motivo, 'atualizacao');
  assert.equal(L.decidirPosCarga({ copia: c, estado: null, erro: new Error('x') }).acao, 'restaurar');
  const sem = L.decidirPosCarga({ copia: null, estado: null, erro: new Error('x') });
  assert.equal(sem.acao, 'preservar');
});

test('decidirPosCarga: cópia já conferida não confere de novo; abertura com erro ainda tenta a cópia', () => {
  const e = estadoCom(), conf = guardada(e, { conferida: true });
  assert.equal(L.decidirPosCarga({ copia: conf, estado: e, erro: null }).acao, 'nada');
  assert.equal(L.decidirPosCarga({ copia: null, estado: e, erro: null }).acao, 'nada');
  const r = L.decidirPosCarga({ copia: conf, estado: null, erro: new Error('x') });
  assert.equal(r.acao, 'restaurar'); assert.equal(r.motivo, 'abertura');
});

test('precisaCopiarNaAbertura: só com dados, versão diferente e sem cópia pendente', () => {
  const e = estadoCom(), pend = guardada(e), conf = guardada(e, { conferida: true });
  assert.equal(L.precisaCopiarNaAbertura({ temDados: false, versaoGravada: null, versaoApp: '0.11.1', copia: null }), false); // 1ª instalação
  assert.equal(L.precisaCopiarNaAbertura({ temDados: true, versaoGravada: null, versaoApp: '0.11.1', copia: null }), true); // veio de versão sem este recurso
  assert.equal(L.precisaCopiarNaAbertura({ temDados: true, versaoGravada: '0.11.0', versaoApp: '0.11.1', copia: conf }), true);
  assert.equal(L.precisaCopiarNaAbertura({ temDados: true, versaoGravada: '0.11.0', versaoApp: '0.11.1', copia: pend }), false);
  assert.equal(L.precisaCopiarNaAbertura({ temDados: true, versaoGravada: '0.11.1', versaoApp: '0.11.1', copia: conf }), false);
});

test('dados da 0.7.1 e backup antigo (sem config, sem nota) continuam abrindo como cópia', () => {
  const velho = JSON.stringify({ app: 'MeuTreino', versao: 1, nome: 'Ana', treinos: estadoCom().treinos, semana: [null, null, null, null, null, null, null], historico: [], sessao: null });
  const c = L.lerCopia(L.textoDaCopia(L.montarCopia({ dados: velho, versaoOrigem: '0.7.1' })));
  assert.equal(c.estado.nome, 'Ana'); assert.equal(c.estado.config.som, true);
});

test('roleta de carga: 0 a 300 de 1 em 1; valor quebrado entra na posição certa sem mudar o passo', () => {
  const v = L.valoresRoleta(null);
  assert.equal(v.length, 301); assert.equal(v[0], 0); assert.equal(v[300], 300);
  const q = L.valoresRoleta(42.5);
  assert.equal(q.length, 302); assert.deepEqual(q.slice(42, 45), [42, 42.5, 43]);
  assert.equal(L.valoresRoleta(40).length, 301);
  assert.equal(L.valoresRoleta(-3).length, 301); assert.equal(L.valoresRoleta('x').length, 301);
});

test('roleta de carga: índice e passo (setas): de 42,5 sobe para 43 e desce para 42; presos em 0 e 300', () => {
  const q = L.valoresRoleta(42.5);
  assert.equal(q[L.indiceRoleta(q, 42.5)], 42.5);
  assert.equal(L.passoRoleta(q, 42.5, 1), 43); assert.equal(L.passoRoleta(q, 42.5, -1), 42);
  const v = L.valoresRoleta(null);
  assert.equal(L.passoRoleta(v, 0, -1), 0); assert.equal(L.passoRoleta(v, 300, 1), 300); assert.equal(L.passoRoleta(v, 50, 10), 60);
  assert.equal(L.indiceRoleta(v, 47), 47); assert.equal(L.indiceRoleta(v, null), 0);
});
