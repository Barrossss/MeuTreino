// Regressão da 0.6.3: a função que abre a folha do "Como fazer?" sumiu e o botão quebrou.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const pasta = new URL('../app/js/', import.meta.url), app = readdirSync(pasta).map((f) => readFileSync(new URL(f, pasta), 'utf8')).join('\n');
test('as funções da folha (Como fazer?) estão definidas', () => {
  for (const nome of ['montarFolha', 'fecharFolha', 'abrirTecnica']) {
    assert.match(app, new RegExp(`function ${nome}\\(`), `${nome} não está definida em app/js`);
  }
});

test('auditoria: o service worker só apaga caches do próprio app', () => {
  const sw = readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), ativa = sw.slice(sw.indexOf("addEventListener('activate'"), sw.indexOf("addEventListener('fetch'"));
  assert.match(ativa, /filter\(\(k\) => k\.startsWith\('meutreino-v'\) && k !== VERSAO\)/); assert.match(sw, /const VERSAO = 'meutreino-v\d+'/);
});

test('auditoria: a página tem regra de segurança (CSP) e nenhum código embutido', () => {
  const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self';/);
  assert.doesNotMatch(html, /<script>|<script(?![^>]*\bsrc=)[^>]*>/, 'script sem src'); assert.doesNotMatch(html, /\son[a-z]+="/, 'atributo onclick/onerror');
});
