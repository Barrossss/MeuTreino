// Roda testes/nomes.mjs junto com os outros testes (ele precisa de uma opção do Node, por isso vai num processo à parte).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
test('nenhum nome indefinido nem importação quebrada em app/js', () => {
  const r = spawnSync(process.execPath, ['--expose-internals', '--no-warnings', fileURLToPath(new URL('./nomes.mjs', import.meta.url))], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
