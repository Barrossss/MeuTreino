// Conforto (0.27.0): preferências fora dos dados do treino.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/js/conforto.js';

test('preferências: o padrão é o app de sempre; valor estranho volta ao padrão', () => {
  assert.equal(C.lerConforto(null).tema, 'escuro'); assert.equal(C.lerConforto('{lixo').tema, 'escuro'); assert.equal(C.lerConforto('{"tema":"claro"}').tema, 'claro'); assert.equal(C.lerConforto('{"tema":"roxo","outro":1}').tema, 'escuro'); assert.equal('outro' in C.lerConforto('{"outro":1}'), false);
});
test('tema efetivo: automático segue o celular', () => { assert.equal(C.temaEfetivo('auto', true), 'claro'); assert.equal(C.temaEfetivo('auto', false), 'escuro'); assert.equal(C.temaEfetivo('escuro', true), 'escuro'); assert.equal(C.temaEfetivo('claro', false), 'claro'); });
