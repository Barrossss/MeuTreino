import test from 'node:test';
import assert from 'node:assert/strict';
import { descansoGuardado, lerArquivos } from '../app/js/abertura.js';

const resposta = (v) => ({ ok: true, json: async () => v });
const espera = (ms, v) => new Promise((ok) => setTimeout(() => ok(v), ms));

test('lê todos ao mesmo tempo e devolve pelo nome', async () => {
  let juntos = 0, max = 0;
  const buscar = async (u) => { juntos += 1; max = Math.max(max, juntos); await espera(20); juntos -= 1; return resposta({ u }); };
  assert.deepEqual(await lerArquivos({ a: 'a.json', b: 'b.json', c: 'c.json' }, { buscar, prazo: 1000 }), { a: { u: 'a.json' }, b: { u: 'b.json' }, c: { u: 'c.json' } });
  assert.equal(max, 3);
});

test('um pedido que nunca responde não prende os outros', async () => {
  const buscar = (u) => (u === 'preso' ? new Promise(() => {}) : Promise.resolve(resposta(1)));
  const t0 = Date.now(), r = await lerArquivos({ a: 'ok', b: 'preso' }, { buscar, prazo: 60 });
  assert.deepEqual(r, { a: 1, b: null });
  assert.ok(Date.now() - t0 < 1000);
});

test('arquivo que chega depois do prazo ainda é aproveitado, uma vez', async () => {
  const chegou = [];
  const r = await lerArquivos({ a: 'x' }, { buscar: () => espera(80, resposta('tarde')), prazo: 20, aoChegar: (n, v) => chegou.push([n, v]) });
  assert.deepEqual(r, { a: null }); assert.deepEqual(chegou, []);
  await espera(120); assert.deepEqual(chegou, [['a', 'tarde']]);
});

test('erro, 404 e JSON quebrado viram null e não chamam aoChegar', async () => {
  const chegou = [], ops = { prazo: 200, aoChegar: (...a) => chegou.push(a) };
  const buscar = async (u) => { if (u === 'rede') throw new Error('sem rede'); return u === '404' ? { ok: false, status: 404, json: async () => ({}) } : { ok: true, json: async () => { throw new SyntaxError('quebrado'); } }; };
  assert.deepEqual(await lerArquivos({ a: 'rede', b: '404', c: 'json' }, { ...ops, buscar }), { a: null, b: null, c: null });
  await espera(20); assert.deepEqual(chegou, []);
});

test('descanso guardado: continua, mostra o fim recente sem som atrasado e ignora o velho ou estranho', () => {
  const d = (fim, total = 60) => JSON.stringify({ fim, total });
  assert.deepEqual(descansoGuardado(d(100000), 70000), { fim: 100000, total: 60, avisou: false });
  assert.deepEqual(descansoGuardado(d(100000), 160000), { fim: 100000, total: 60, avisou: true });
  for (const x of [null, '', '{', '[]', d(100000, 0), d('x'), JSON.stringify({ fim: 1 })]) assert.equal(descansoGuardado(x, 100500), null, String(x));
  assert.equal(descansoGuardado(d(100000), 230000), null, 'acabou há mais de 2 minutos'); assert.equal(descansoGuardado(d(9000000), 0), null, 'relógio do celular mudou');
});

test('aviso de fim do descanso some sozinho depois de 5 minutos', async () => {
  const { descansoEsquecido } = await import('../app/js/abertura.js');
  assert.equal(descansoEsquecido(1000, 1000 + 299999), false); assert.equal(descansoEsquecido(1000, 1000 + 300000), true); assert.equal(descansoEsquecido(5000, 1000), false);
});
