import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import * as L from '../app/js/logica.js';

const lerJson = (c) => JSON.parse(readFileSync(new URL(c, import.meta.url), 'utf8'));
const masc = () => lerJson('../app/dados/ficha-masculina.json');
const fem = () => lerJson('../app/dados/ficha-inicial.json');
const guia = lerJson('../app/dados/como-fazer.json');

test('ficha masculina: 3 dias, 20 exercícios, 3 séries de 10-12, animações e textos existem', () => {
  const f = masc();
  assert.deepEqual(f.treinos.map((t) => t.exercicios.length), [6, 8, 6]);
  assert.deepEqual(f.treinos.map((t) => t.descricao), ['Costas, posterior de ombro e bíceps', 'Perna e ombro', 'Peito e tríceps']);
  const todos = f.treinos.flatMap((t) => t.exercicios);
  const ids = new Set();
  for (const e of todos) {
    assert.equal(e.series, 3); assert.equal(e.reps, '10-12');
    assert.ok(e.anim.startsWith('masc/'), e.anim);
    assert.ok(existsSync(new URL(`../app/animacoes/${e.anim}.webp`, import.meta.url)), 'sem animação ' + e.anim);
    assert.ok(guia[e.anim], 'sem Como fazer? para ' + e.anim);
    assert.ok(!ids.has(e.id), 'id repetido ' + e.id); ids.add(e.id);
  }
  const s = L.estadoDaFichaInicial(f);
  assert.deepEqual(s.semana, [null, 'masc-dia-1', 'masc-dia-2', 'masc-dia-3', 'masc-dia-1', 'masc-dia-2', null]);
  for (const t of s.treinos) assert.ok(t.id !== 'dia-1' && t.id !== 'dia-2' && t.id !== 'dia-3');
});

test('ficha masculina: elevação lateral + frontal em supersérie (A1/A2) e rosca martelo alternada', () => {
  const s = L.estadoDaFichaInicial(masc());
  const d2 = s.treinos[1].exercicios;
  assert.deepEqual(L.paresSuperserie(d2), [[4, 5]]);
  const rot = L.rotulosSuperserie(d2);
  assert.equal(rot.get(d2[4].id), 'A1'); assert.equal(rot.get(d2[5].id), 'A2');
  assert.equal(d2[4].anim, 'masc/elevacao-lateral'); assert.equal(d2[5].anim, 'masc/elevacao-frontal');
  assert.match(s.treinos[0].exercicios[5].nota, /Alternada/);
});

test('como-fazer.json: os 20 masc/ têm as 5 seções e batem com as animações da pasta (menos a remada articulada, tirada da ficha)', () => {
  const chaves = Object.keys(guia).filter((k) => k.startsWith('masc/')).sort();
  assert.equal(chaves.length, 20);
  assert.deepEqual(chaves, L.ANIMACOES_MASC.map((a) => a.id).sort());
  const arquivos = readdirSync(new URL('../app/animacoes/masc/', import.meta.url)).filter((f) => f.endsWith('.webp') && !f.startsWith('cardio-')).map((f) => 'masc/' + f.replace('.webp', '')).filter((k) => k !== 'masc/remada-articulada').sort(); // o arquivo fica na pasta até a sessão principal decidir apagar
  assert.deepEqual(chaves, arquivos);
  for (const k of chaves) {
    const g = guia[k];
    for (const c of ['ajuste', 'posicao', 'execucao', 'cuidados']) assert.ok(Array.isArray(g[c]) && g[c].length >= 1 && g[c].length <= 4 && g[c].every((x) => x.trim().length > 5), k + ' ' + c);
    assert.ok(g.respiracao.length > 5, k);
  }
  // fora os 5 que reaproveitam o texto feminino, a execução não se repete
  const novos = chaves.filter((k) => !['leg-press-45', 'panturrilha-em-pe', 'mesa-flexora', 'elevacao-lateral', 'elevacao-frontal'].includes(k.slice(5)));
  assert.equal(new Set(novos.map((k) => guia[k].execucao.join('|'))).size, novos.length);
});

test('config.ficha: dados antigos (sem o campo) viram feminina; masculina e "ainda não escolheu" se mantêm', () => {
  const e = L.estadoDaFichaInicial(fem());
  const antigo = JSON.parse(L.exportar(e)); delete antigo.config.ficha;
  assert.equal(L.importar(JSON.stringify(antigo)).config.ficha, 'feminina');
  antigo.versao = 2; delete antigo.config.metaSemanal; delete antigo.peso;
  const m = L.importar(JSON.stringify(antigo));
  assert.equal(m.config.ficha, 'feminina'); assert.equal(m.versao, 3);
  const x = JSON.parse(L.exportar(e)); x.config.ficha = 'masculina';
  assert.equal(L.importar(JSON.stringify(x)).config.ficha, 'masculina');
  x.config.ficha = null; assert.equal(L.importar(JSON.stringify(x)).config.ficha, null);
  x.config.ficha = 'qualquer'; assert.equal(L.importar(JSON.stringify(x)).config.ficha, 'feminina');
  assert.equal(L.precisaEscolherFicha({ config: { ficha: null } }), true);
  assert.equal(L.precisaEscolherFicha(e), false);
  assert.equal(L.precisaEscolherFicha(L.importar(JSON.stringify(antigo))), false, 'quem já usa o app não vê a escolha');
});

test('trocarFicha: troca treinos e semana; histórico, peso, nome e configurações ficam; sessão sai', () => {
  const e = L.estadoDaFichaInicial(fem());
  e.nome = 'Ana'; e.config.som = false; e.config.metaSemanal = 5; e.peso = [{ id: 'p1', data: '2026-12-01', kg: 60 }];
  e.historico = [{ id: 'h1', data: '2026-12-10', treinoId: 'dia-1', nome: 'Dia 1', exercicios: [] }];
  e.sessao = L.iniciarSessao(e.treinos[0]);
  const m = L.trocarFicha(e, masc(), 'masculina');
  assert.equal(m.config.ficha, 'masculina');
  assert.equal(m.treinos.length, 3); assert.equal(m.treinos[0].id, 'masc-dia-1');
  assert.equal(m.sessao, null);
  assert.deepEqual(m.historico, e.historico); assert.deepEqual(m.peso, e.peso);
  assert.equal(m.nome, 'Ana'); assert.equal(m.config.som, false); assert.equal(m.config.metaSemanal, 5);
  assert.equal(e.config.ficha, 'feminina', 'não altera o estado original');
  const volta = L.trocarFicha(m, fem(), 'feminina');
  assert.equal(volta.config.ficha, 'feminina'); assert.equal(volta.treinos[0].id, 'dia-1');
  // o resultado continua passando pelo importador (backup e cópia de segurança)
  assert.equal(L.importar(L.exportar(m)).config.ficha, 'masculina');
  assert.equal(L.outraFicha('masculina'), 'feminina'); assert.equal(L.outraFicha('feminina'), 'masculina');
});

test('troca de ficha: a cópia de segurança guarda a ficha antiga e restaura', () => {
  const e = L.estadoDaFichaInicial(fem()); e.nome = 'Ana';
  const copia = L.lerCopia(L.textoDaCopia({ ...L.montarCopia({ dados: L.exportar(e), versaoOrigem: '0.14.0', motivo: 'ficha' }), conferida: true }));
  const m = L.trocarFicha(e, masc(), 'masculina');
  assert.equal(copia.estado.config.ficha, 'feminina'); assert.equal(copia.estado.treinos[0].id, 'dia-1');
  assert.equal(L.conferirDados(m, copia).ok, true);
});

test('opcoesDeTroca e fichas: a ficha masculina oferece as animações masc/', () => {
  const s = L.estadoDaFichaInicial(masc());
  const t = s.treinos[0], ex = t.exercicios[0].id;
  assert.ok(L.opcoesDeTroca(t, ex, 'masculina').animacoes.every((a) => a.id.startsWith('masc/')));
  assert.ok(L.opcoesDeTroca(t, ex).animacoes.every((a) => !a.id.startsWith('masc/')));
  assert.ok(L.FICHAS.feminina.resumo && L.FICHAS.masculina.resumo);
  for (const f of Object.values(L.FICHAS)) assert.ok(existsSync(new URL('../app/' + f.arquivo, import.meta.url)));
});

test('ícones dos dias masculinos: Dia 1 e 3 de membros superiores (braco), Dia 2 perna; texto da puxada correto', () => {
  const s = L.estadoDaFichaInicial(masc());
  assert.deepEqual(s.treinos.map(L.iconeDoTreino), ['braco', 'perna', 'braco']);
  assert.ok(guia['masc/puxada-frontal-aberta'].execucao.some((x) => x.includes('parte de cima do peito')));
  assert.ok(!JSON.stringify(guia['masc/puxada-frontal-aberta']).includes('queixo'));
});
