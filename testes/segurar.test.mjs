import test from 'node:test';
import assert from 'node:assert/strict';
import { repetirAoSegurar } from '../app/js/segurar.js';

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const novo = () => { const b = new EventTarget(); b.isConnected = true; let n = 0; repetirAoSegurar(b, () => { n += 1; }, { espera: 40, cada: 15 }); return { b, vai: (nome) => b.dispatchEvent(new Event(nome, { cancelable: true })), n: () => n }; };

test('um toque muda uma vez só', async () => {
  const x = novo(); x.vai('pointerdown'); x.vai('pointerup'); x.vai('click'); assert.equal(x.n(), 1);
  await espera(90); assert.equal(x.n(), 1); x.vai('click'); assert.equal(x.n(), 2); // teclado: só o clique
});
test('segurar repete, e o clique de soltar não soma mais um', async () => {
  const x = novo(); x.vai('pointerdown'); await espera(130); x.vai('pointerup'); const n = x.n(); x.vai('click');
  assert.ok(n >= 2, `repetiu ${n}`); assert.equal(x.n(), n); await espera(60); assert.equal(x.n(), n);
});
test('para se o dedo sai do botão ou se o botão some da tela', async () => {
  const x = novo(); x.vai('pointerdown'); await espera(90); x.vai('pointerleave'); const n = x.n(); await espera(60); assert.equal(x.n(), n);
  const y = novo(); y.vai('pointerdown'); await espera(90); y.b.isConnected = false; await espera(30); const m = y.n(); await espera(60); assert.equal(y.n(), m);
});

test('descanso de 15 em 15 segundos, sempre em número redondo e dentro do limite', async () => {
  const { passoDoDescanso: p } = await import('../app/js/logica.js');
  assert.deepEqual([p(60, 15), p(60, -15), p(50, 15), p(50, -15), p(15, -15), p(10, -15), p(600, 15), p(590, 15)], [75, 45, 60, 45, 15, 15, 600, 600]);
});
