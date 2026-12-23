// Conforto (0.27.0): preferências fora dos dados do treino.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/js/conforto.js';

test('preferências: o padrão é o app de sempre; valor estranho volta ao padrão', () => {
  assert.equal(C.lerConforto(null).tema, 'escuro'); assert.equal(C.lerConforto('{lixo').tema, 'escuro'); assert.equal(C.lerConforto('{"tema":"claro"}').tema, 'claro'); assert.equal(C.lerConforto('{"tema":"roxo","outro":1}').tema, 'escuro'); assert.equal('outro' in C.lerConforto('{"outro":1}'), false);
});
test('tema efetivo: automático segue o celular', () => { assert.equal(C.temaEfetivo('auto', true), 'claro'); assert.equal(C.temaEfetivo('auto', false), 'escuro'); assert.equal(C.temaEfetivo('escuro', true), 'escuro'); assert.equal(C.temaEfetivo('claro', false), 'claro'); });
test('cores de destaque: legíveis como texto no fundo e nos cartões, e com o texto do botão em cima, nos dois temas', () => {
  for (const [v, , escura, clara] of C.CORES) { for (const f of ['#000000', '#151515', '#1A1A1A']) assert.ok(C.contraste(escura, f) >= 4.5, v + ' no escuro ' + f); assert.ok(C.contraste(escura, '#000000') >= 4.5); for (const f of ['#F6F4F1', '#FFFFFF']) assert.ok(C.contraste(clara, f) >= 4.5, v + ' no claro ' + C.contraste(clara, f)); }
  assert.equal(C.corDoTema('azul', 'claro'), '#1B5AAE'); assert.equal(C.corDoTema('nada', 'escuro'), '#F79443'); assert.equal(C.tripla('#F79443'), '247 148 67'); assert.equal(C.lerConforto('{"cor":"rosa"}').cor, 'rosa');
});
test('tamanho do texto', () => { assert.equal(C.fatorDaLetra('normal'), 1); assert.ok(C.fatorDaLetra('maior') > C.fatorDaLetra('grande')); assert.equal(C.fatorDaLetra('x'), 1); assert.equal(C.lerConforto('{"letra":"maior"}').letra, 'maior'); });
test('sons do descanso: cada um tem notas válidas e o padrão é o bipe de sempre', () => { for (const [s] of C.SONS) for (const [f, ini, dur] of C.notasDoSom(s)) assert.ok(f > 200 && f < 2000 && ini >= 0 && dur > 0 && dur <= 1); assert.deepEqual(C.notasDoSom('x'), [[880, 0, 0.3, 'sine']]); assert.equal(C.ganhoDoVolume('normal'), 0.15); assert.equal(C.lerConforto('{}').contagem, 'nao'); });
import * as T from '../app/js/treino.js';
test('hora prevista para acabar: de 5 em 5 minutos; some se já passou ou se não há previsão', () => { const i = new Date(2026, 11, 23, 18, 2); assert.equal(T.textoTermino(i.toISOString(), 50, i), 'Termina por volta das 18:50'); assert.equal(T.textoTermino(i.toISOString(), 50, new Date(2026, 11, 23, 19, 30)), ''); assert.equal(T.textoTermino(i.toISOString(), null, i), ''); assert.equal(T.textoTermino(undefined, 50, i), ''); });

test('tema por horário: claro das 6h às 18h, escuro à noite, e não depende do celular', () => {
  for (const h of [6, 12, 17]) assert.equal(C.temaEfetivo('horario', false, h), 'claro');
  for (const h of [0, 5, 18, 23]) assert.equal(C.temaEfetivo('horario', true, h), 'escuro');
  assert.equal(C.temaEfetivo('escuro', true, 12), 'escuro'); assert.equal(C.lerConforto('{"tema":"horario"}').tema, 'horario');
});

test('menos movimento: guardado à parte, desligado por padrão', () => {
  assert.equal(C.lerConforto(null).movimento, 'normal'); assert.equal(C.lerConforto('{"movimento":"menos"}').movimento, 'menos'); assert.equal(C.lerConforto('{"movimento":"x"}').movimento, 'normal');
});

test('começo da prancha: na hora por padrão; 5 ou 10 segundos se a pessoa escolher', () => {
  assert.equal(C.lerConforto(null).preparo, '0'); assert.equal(C.lerConforto('{"preparo":"5"}').preparo, '5'); assert.equal(C.lerConforto('{"preparo":5}').preparo, '0'); assert.equal(C.lerConforto('{"preparo":"99"}').preparo, '0');
});

test('sair do treino: pergunta por padrão; "direto" só se a pessoa escolher', () => {
  assert.equal(C.lerConforto(null).saida, 'perguntar'); assert.equal(C.lerConforto('{"saida":"direto"}').saida, 'direto'); assert.equal(C.lerConforto('{"saida":true}').saida, 'perguntar');
});
