// Sprint 27 (0.26.0): instalar e ajuda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as AJ from '../app/js/ajuda.js';

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', AND = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36', MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', hoje = '2026-12-23';
test('instalar: a instrução certa para cada aparelho; nada se já instalado, no computador ou dispensado há menos de 7 dias', () => {
  const c = (x) => AJ.comoInstalar({ hoje, ...x }); assert.equal(c({ ua: IOS }), 'ios'); assert.equal(c({ ua: IOS.replace('Safari/604.1', 'Instagram 300') }), 'ios-outro'); assert.equal(c({ ua: IOS.replace('Version/18.0', 'CriOS/130.0') }), 'ios'); assert.equal(c({ ua: MAC, toques: 5 }), 'ios', 'iPad se apresenta como Mac'); assert.equal(c({ ua: MAC }), null);
  assert.equal(c({ ua: AND, temConvite: true }), 'android'); assert.equal(c({ ua: AND }), 'android-menu'); assert.equal(c({ ua: IOS, instalado: true }), null); assert.equal(c({ ua: IOS, dispensadoEm: '2026-12-20' }), null); assert.equal(c({ ua: IOS, dispensadoEm: '2026-12-16' }), 'ios'); assert.equal(c({ ua: IOS, dispensadoEm: 'lixo' }), 'ios'); assert.equal(c({}), null);
});
test('ajuda: busca sem acento em pergunta e resposta; nada de resposta vazia', () => {
  assert.equal(AJ.buscarAjuda('').length, AJ.AJUDA.length); assert.ok(AJ.buscarAjuda('serie REPETICOES').length >= 1); assert.equal(AJ.buscarAjuda('zzz').length, 0); for (const s of AJ.AJUDA) for (const [p, r] of s.itens) assert.ok(p.length > 5 && r.length > 10 && r.length < 200, p);
});
test('ajuda: todo botão citado entre aspas existe no app (evita ajuda que envelhece)', () => {
  const app = readdirSync(new URL('../app/js/', import.meta.url)).filter((f) => f !== 'ajuda.js').map((f) => readFileSync(new URL('../app/js/' + f, import.meta.url), 'utf8')).join('\n');
  for (const s of AJ.AJUDA) for (const [p, r] of s.itens) for (const m of (p + ' ' + r).matchAll(/"([^"]+)"/g)) assert.ok(app.includes(m[1]), 'não existe no app: ' + m[1]);
});
