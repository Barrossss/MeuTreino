// Roda os testes de tela em três partes ao mesmo tempo (cada uma com o seu navegador e o seu servidor). Uso: node testes/telas-paralelo.mjs
// Mostra só o que falhou e o total; sai com 1 se alguma parte falhar. Aceita as mesmas variáveis de telas.mjs (CAPTURAS, NAVEGADOR).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const alvo = fileURLToPath(new URL('./telas.mjs', import.meta.url)), t0 = Date.now();
const rodar = (parte) => new Promise((ok) => {
  const p = spawn(process.execPath, [alvo, ...process.argv.slice(2)], { env: { ...process.env, PARTE: parte }, stdio: ['ignore', 'pipe', 'inherit'] });
  let saida = ''; p.stdout.on('data', (d) => { saida += d; }); p.on('close', (cod) => ok({ parte, cod, saida }));
});
const partes = await Promise.all(['1', '2', '3'].map(rodar));
for (const { parte, saida } of partes) console.log(`parte ${parte}:\n` + saida.split('\n').filter((l) => l.trim() && !l.startsWith('  ok ') && !l.startsWith('Testes de tela')).join('\n'));
console.log(`${partes.every((p) => p.cod === 0) ? 'TUDO OK' : 'FALHOU'} em ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(partes.every((p) => p.cod === 0) ? 0 : 1);
