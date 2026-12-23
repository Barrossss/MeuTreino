import test from 'node:test';
import assert from 'node:assert/strict';
import { criarTrilha } from '../app/js/trilha.js';

test('voltar um passo devolve a rolagem de antes; ir para a frente começa no alto', () => {
  const m = criarTrilha();
  assert.equal(m('#/', '#/dia/d1', 120), 0); assert.equal(m('#/dia/d1', '#/ex/a', 640), 0);
  assert.equal(m('#/ex/a', '#/dia/d1', 0), 640); assert.equal(m('#/dia/d1', '#/', 700), 120);
  assert.equal(m('#/', '#/dia/d1', 50), 0, 'entrar de novo no dia começa no alto');
});
test('passar pelos exercícios e pelo guiado não conta como passo: voltar cai no dia no mesmo ponto', () => {
  const m = criarTrilha(); m('#/', '#/dia/d1', 0); m('#/dia/d1', '#/ex/a', 300);
  assert.equal(m('#/ex/a', '#/ex/b', 0), 0); assert.equal(m('#/ex/b', '#/ex/a', 0), 0); assert.equal(m('#/ex/a', '#/guiado/d1', 0), 0);
  assert.equal(m('#/guiado/d1', '#/dia/d1', 0), 300);
});
test('depois de concluir (dia, resumo, início), o início aparece do alto', () => {
  const m = criarTrilha(); m('#/', '#/dia/d1', 200); m('#/dia/d1', '#/resumo/x', 900);
  assert.equal(m('#/resumo/x', '#/', 0), 0);
});
test('mudança que o app não acompanhou não quebra; a memória tem limite', () => {
  const m = criarTrilha(3); m('#/a', '#/b', 10); assert.equal(m('#/c', '#/d', 5), 0); assert.equal(m('#/d', '#/c', 7), 5);
  for (let i = 0; i < 50; i++) m('#/t' + i, '#/t' + (i + 1), i); assert.equal(m('#/t50', '#/t49', 0), 49);
});
