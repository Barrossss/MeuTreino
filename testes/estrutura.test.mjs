// Regressão da 0.6.3: a função que abre a folha do "Como fazer?" sumiu e o botão quebrou.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8');
test('as funções da folha (Como fazer?) estão definidas', () => {
  for (const nome of ['montarFolha', 'fecharFolha', 'abrirTecnica']) {
    assert.match(app, new RegExp(`function ${nome}\\(`), `${nome} não está definida em app.js`);
  }
});
