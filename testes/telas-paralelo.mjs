// Roda os testes de tela em doze partes, quatro por vez (JUNTAS=n muda) (cada uma com o seu navegador e o seu servidor). Uso: node testes/telas-paralelo.mjs
// Mostra só o que falhou e o total; sai com 1 se alguma parte falhar. Aceita as mesmas variáveis de telas.mjs (CAPTURAS, NAVEGADOR).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const alvo = fileURLToPath(new URL('./telas.mjs', import.meta.url)), t0 = Date.now();
const rodar = async (parte, i) => { await new Promise((ok) => setTimeout(ok, i * 1500)); return new Promise((ok) => { // largada escalonada: abrir os navegadores juntos trava a 1ª tela
  const p = spawn(process.execPath, [alvo, ...process.argv.slice(2)], { env: { ...process.env, PARTE: parte }, stdio: ['ignore', 'pipe', 'inherit'] });
  let saida = ''; p.stdout.on('data', (d) => { saida += d; }); p.on('close', (cod) => ok({ parte, cod, saida, seg: Math.round((Date.now() - t0) / 1000) }));
}); };
// fila: quatro navegadores por vez; com mais, o computador atrasa e os testes de tempo falham sem motivo
const fila = [], juntas = Number(process.env.JUNTAS) || 4;
const emFila = async (lista) => { const pend = lista.map((p, i) => [p, i]), saida = []; await Promise.all(Array.from({ length: juntas }, async (_, k) => { while (pend.length) { const [p, i] = pend.shift(); saida[i] = await rodar(p, fila.length < juntas ? k : 0); fila.push(p); } })); return saida; };
const partes = await emFila(['1', '2', '6', '3', '4', '5', '7', '8', '9', '10', '11', '12']);
for (const { parte, saida, seg } of partes) console.log(`parte ${parte} (${seg} s):\n` + saida.split('\n').filter((l) => l.trim() && !l.startsWith('  ok ') && !l.startsWith('Testes de tela')).join('\n'));
console.log(`${partes.every((p) => p.cod === 0) ? 'TUDO OK' : 'FALHOU'} em ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(partes.every((p) => p.cod === 0) ? 0 : 1);
