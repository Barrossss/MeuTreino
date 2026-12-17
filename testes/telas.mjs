// Testes de tela: abre o app num navegador sem janela (Chrome/Edge já instalado, pelo protocolo CDP) e falha se
// aparecer erro no console ou se um botão principal não funcionar. Sem dependências. Uso: node testes/telas.mjs
// Variável opcional NAVEGADOR=caminho do chrome/msedge. Sem navegador: sai com código 0 dizendo que pulou (use --exigir para falhar).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { iniciarServidor, opcoes } from './servidor-estatico.mjs';

const candidatos = [process.env.NAVEGADOR, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const exe = candidatos.find((c) => fs.existsSync(c));
if (!exe) {
  console.log('PULEI: nenhum Chrome/Edge encontrado (defina NAVEGADOR=caminho).');
  process.exit(process.argv.includes('--exigir') ? 1 : 0);
}

const { srv, porta } = await iniciarServidor(0);
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'meutreino-tela-'));
const nav = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check',
  '--disable-gpu', '--window-size=430,932', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });

function encerrar(cod) { try { nav.kill(); } catch {} srv.close(); setTimeout(() => { try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {} process.exit(cod); }, 400); }
const ws = await new Promise((ok, falha) => {
  let buf = ''; const t = setTimeout(() => falha(new Error('o navegador não abriu a porta de depuração')), 20000);
  nav.stderr.on('data', (d) => { buf += d; const m = buf.match(/ws:\/\/[^\s]+/); if (m) { clearTimeout(t); ok(m[0]); } });
  nav.on('exit', () => falha(new Error('o navegador fechou: ' + buf.slice(-300))));
});

// ---- cliente CDP mínimo ----
const sock = new WebSocket(ws);
await new Promise((ok) => sock.addEventListener('open', ok));
let seq = 0; const pend = new Map(); const ouvintes = [];
sock.addEventListener('message', (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pend.has(d.id)) { const { ok, falha } = pend.get(d.id); pend.delete(d.id); d.error ? falha(new Error(d.error.message)) : ok(d.result); }
  else ouvintes.forEach((f) => f(d));
});
const cmd = (method, params = {}, sessionId) => new Promise((ok, falha) => { const id = ++seq; pend.set(id, { ok, falha }); sock.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true });
const P = (method, params) => cmd(method, params, sessionId);

const erros = [];
ouvintes.push((d) => {
  if (d.sessionId !== sessionId) return;
  if (d.method === 'Runtime.exceptionThrown') erros.push('exceção: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') erros.push('console.error: ' + d.params.args.map((a) => a.value ?? a.description).join(' '));
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') erros.push('log: ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
  if (d.method === 'Page.javascriptDialogOpening') { erros.push('diálogo nativo: ' + d.params.message); P('Page.handleJavaScriptDialog', { accept: false }); }
});
for (const m of ['Runtime.enable', 'Log.enable', 'Page.enable']) await P(m);
await P('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 2, mobile: true });

const js = async (expr) => {
  const r = await P('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ate = async (expr, rot, ms = 5000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await js(`!!(${expr})`)) return; await esperar(60); }
  throw new Error('não apareceu: ' + rot);
};
// toca no elemento (seletor CSS, com filtro opcional por texto) pelo clique real do mouse no centro dele
const POS = (sel, texto) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => !${JSON.stringify(texto)} || e.textContent.includes(${JSON.stringify(texto)})); if (!el) return null;
    el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`;
const tocar = async (sel, texto = '') => {
  let pos = null;
  for (let i = 0; i < 40; i++) { // espera o elemento parar de se mexer (animação de entrada)
    const a = await js(POS(sel, texto)); await esperar(60); const b = await js(POS(sel, texto));
    if (a && b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5) { pos = b; break; }
  }
  if (!pos) throw new Error(`não achei para tocar: ${sel} ${texto}`);
  for (const type of ['mousePressed', 'mouseReleased']) await P('Input.dispatchMouseEvent', { type, x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
  await esperar(120);
};
const digitar = async (sel, valor) => {
  await js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.focus(); e.value = ''; })()`);
  await P('Input.insertText', { text: valor });
  await js(`document.querySelector(${JSON.stringify(sel)}).dispatchEvent(new Event('input', { bubbles: true })); document.querySelector(${JSON.stringify(sel)}).dispatchEvent(new Event('change', { bubbles: true }))`);
};

// CAPTURAS=pasta: salva imagens das telas-chave (só para conferência; o teste não depende delas)
const pastaFotos = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
let tamanho = '430x932';
const foto = async (nome) => {
  if (!pastaFotos) return;
  fs.mkdirSync(pastaFotos, { recursive: true });
  await esperar(500);
  const { data } = await P('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(pastaFotos, `${nome}-${tamanho}.png`), Buffer.from(data, 'base64'));
};
const tamanhoTela = async (w, h2) => { tamanho = `${w}x${h2}`; await P('Emulation.setDeviceMetricsOverride', { width: w, height: h2, deviceScaleFactor: 2, mobile: true }); };
const resultados = [];
async function passo(nome, fn) {
  const antes = erros.length;
  try { await fn(); if (erros.length > antes) throw new Error(erros.slice(antes).join(' | ')); resultados.push([true, nome]); console.log('  ok   ' + nome); }
  catch (e) { resultados.push([false, nome, e.message]); console.log('  FALHOU ' + nome + '\n         ' + e.message); }
}
const base = `http://127.0.0.1:${porta}/`;
const pagina = (hash = '') => js(`location.hash = ${JSON.stringify(hash)}; 0`);
const tem = (sel, txt = '') => `[...document.querySelectorAll(${JSON.stringify(sel)})].some((e) => e.textContent.includes(${JSON.stringify(txt)}))`;

console.log(`Testes de tela (${path.basename(exe)}) em ${base}`);
await P('Page.navigate', { url: base });
await ate('document.querySelector("#nome")', 'tela do nome');

await passo('1ª abertura: pede o nome e bloqueia as abas', async () => {
  if (await js('getComputedStyle(document.querySelector("#abas")).display') !== 'none') throw new Error('abas visíveis sem nome');
  await digitar('#nome', 'Teste');
  await tocar('button', 'Continuar');
  await ate(tem('h1', 'Teste'), 'saudação com o nome');
});
await passo('Hoje: mostra os 3 dias', async () => { await ate('document.querySelectorAll("a.card.dia").length === 3', '3 cartões de dia'); });
await passo('Abrir um dia', async () => { await tocar('a.card.dia'); await ate(tem('button', 'Concluir treino'), 'tela do treino'); });
await passo('Abrir exercício (sem a palavra "null" solta na tela)', async () => { await tocar('a.card.linha'); await ate('document.querySelector("#carga")', 'campo de carga');
  if (await js('[...document.querySelectorAll("#tela *")].some((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() === "null")) || document.querySelector("#tela").innerText.split("\\n").includes("null")')) throw new Error('aparece "null" na tela');
});
await passo('"Como fazer?" abre e fecha', async () => {
  await tocar('button.como-fazer', 'Como fazer');
  await ate('document.querySelector("#folha.aberta .painel")', 'folha aberta');
  await tocar('#folha button', 'Entendi'); await ate('!document.querySelector("#folha.aberta")', 'folha fechada'); await esperar(450); // a folha só libera o toque ao fim da animação
  await tocar('button.como-fazer', 'Como fazer'); await ate('document.querySelector("#folha.aberta")', 'folha reabre');
  await tocar('#folha button.fechar'); await ate('!document.querySelector("#folha.aberta")', 'fechar pelo X'); await esperar(450); // a folha só libera o toque ao fim da animação
});
await passo('Carga por seletor nativo: 0 a 300 de 1 em 1, escolher salva, reabre selecionado, 42,5 antigo aparece', async () => {
  const guardada = () => js('Object.values(JSON.parse(localStorage.getItem("meutreino:v1")).sessao.cargas)[0]');
  if (await js('document.querySelector("select#carga")?.getAttribute("aria-label")') !== 'Carga em kg') throw new Error('select de carga sem rótulo "Carga em kg"');
  if (await js('document.querySelectorAll("#carga option").length') !== 302) throw new Error('opções: esperava vazio + 0..300 (302)');
  if (await js('document.querySelector("#carga").offsetHeight') !== await js('document.querySelector("#desc").offsetHeight')) throw new Error('carga e descanso com alturas diferentes');
  const escolher = (v) => js(`(() => { const c = document.querySelector('#carga'); c.value = '${v}'; c.dispatchEvent(new Event('change', { bubbles: true })); return 0; })()`);
  await escolher('40'); await ate("Object.values(JSON.parse(localStorage.getItem('meutreino:v1')).sessao.cargas).includes(40)", 'escolher 40 salva 40');
  await P('Page.reload'); await ate('document.querySelector("#carga")', 'exercício reaberto');
  if (await js('document.querySelector("#carga").value') !== '40') throw new Error('valor salvo não reabriu selecionado');
  // dado antigo quebrado (42,5): opção extra no lugar certo, já selecionada; o resto segue de 1 em 1
  await js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); const k = Object.keys(e.sessao.cargas)[0]; e.sessao.cargas[k] = 42.5; localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()`);
  await P('Page.reload'); await ate('document.querySelector("#carga")', 'exercício reaberto');
  if (await js('document.querySelector("#carga").value') !== '42.5') throw new Error('42,5 não abriu selecionado');
  if (await js('[...document.querySelectorAll("#carga option")].map((o) => o.value).slice(43, 46).join("|")') !== '42|42.5|43') throw new Error('42,5 fora do lugar na lista');
  if (await js('document.querySelector("#carga").selectedOptions[0].textContent') !== '42,5\u00a0kg') throw new Error('texto da opção');
  // sugestão: seleciona 47 e salva
  if (await js('!!document.querySelector(".sugestao")')) { await tocar('.sugestao'); await ate('document.querySelector("#carga").value === "47"', 'sugestão seleciona 47'); await ate("Object.values(JSON.parse(localStorage.getItem('meutreino:v1')).sessao.cargas).includes(47)", 'sugestão salva 47'); }
  await foto('exercicio-seletor');
});
await passo('Marcar série', async () => {
  await tocar('.serie'); await ate('document.querySelector(".serie.feita")', 'série marcada');
  await ate('document.querySelector("#descanso.aberto .pular")', 'descanso aberto');
  // 1 toque não pula: o botão vira "Confirmar?" e o aviso para leitor de tela aparece
  await tocar('#descanso .pular'); await esperar(200);
  if (!await js('document.querySelector("#descanso.aberto .pular.confirmar")?.textContent === "Confirmar?"')) throw new Error('1º toque não virou "Confirmar?"');
  if (!await js('document.querySelector("#descanso .so-leitor").textContent.includes("Toque de novo")')) throw new Error('sem aviso para leitor de tela');
  await foto('descanso-confirmar');
  // sem 2º toque em 3 s volta ao normal
  await ate('document.querySelector("#descanso .pular:not(.confirmar)")?.textContent === "Pular"', 'voltou ao normal em 3 s', 5000);
  if (!await js('document.querySelector("#descanso").classList.contains("aberto")')) throw new Error('descanso fechou sozinho');
  // 2 toques pulam
  await tocar('#descanso .pular'); await tocar('#descanso .pular');
  await ate('!document.querySelector("#descanso.aberto")', 'dois toques pulam o descanso');
});
await passo('Sair do treino com série marcada pede confirmação (e ficar mantém tudo)', async () => {
  await tocar('#abas a[data-aba="progresso"]'); await ate('document.querySelector("#folha.aberta")', 'folha de saída'); await foto('sair-do-treino');
  if (!(await js('location.hash')).includes('/ex/')) throw new Error('saiu sem confirmar');
  await tocar('#folha button', 'Cancelar'); await ate('!document.querySelector("#folha.aberta")', 'folha fechou'); await esperar(450); // a folha só libera o toque ao fim da animação
  await tocar('#abas a[data-aba="progresso"]'); await ate('document.querySelector("#folha.aberta")', 'folha de novo');
  await tocar('#folha button', 'Sair'); await ate(tem('h1', 'Progresso'), 'foi para Progresso');
});
await passo('Progresso: Histórico, Evolução, Calendário', async () => {
  await tocar('[role=tab]', 'Evolução'); await ate('document.querySelector("#progresso-corpo")', 'evolução');
  await tocar('[role=tab]', 'Calendário'); await esperar(300); await ate('document.querySelector(".cal")', 'calendário ' + (await js('document.querySelector("#progresso-corpo").innerText.slice(0,80) + "|" + document.querySelector(".seg").dataset.op')));
  await tocar('[role=tab]', 'Histórico'); await ate('document.querySelector(".vazio")', 'histórico vazio');
});
await passo('Concluir o treino, ver resumo, histórico, gráfico e recordes', async () => {
  // dados de treino: injeta histórico com carga subindo (a lógica de recorde é testada à parte)
  await js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); const t = e.treinos[0], x = t.exercicios[0];
    const reg = (id, data, c) => ({ id, data, treinoId: t.id, treinoNome: t.nome, iniciadoEm: data + 'T10:00:00.000Z', concluidoEm: data + 'T10:50:00.000Z', exercicios: [{ id: x.id, nome: x.nome, carga: c, seriesFeitas: 3, seriesTotal: 3 }] });
    e.historico = [reg('h3', '2026-12-10', 45), reg('h2', '2026-12-03', 42.5), reg('h1', '2026-11-26', 40)]; localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()`);
  await P('Page.reload'); await ate('document.querySelector("#abas")', 'recarregou');
  await tocar('#abas a[data-aba="progresso"]'); await ate('document.querySelector("#progresso-corpo")', 'progresso');
  await tocar('[role=tab]', 'Histórico'); await ate('document.querySelector("a.reg-link")', 'registros no histórico');
  await tocar('a.reg-link'); await ate(tem('h2', 'Recordes do dia'), 'resumo do treino');
  await tocar('a.btn', 'Voltar ao início').catch(() => {}); await pagina('#/progresso');
  await tocar('[role=tab]', 'Evolução'); await ate(tem('h2', 'Seus recordes'), 'bloco de recordes');
  await tocar('a.card.linha[href*="evolucao"]'); await ate('document.querySelector("svg.graf")', 'gráfico');
  await tocar('.g-alvo'); await ate('document.querySelector(".g-balao[visibility=visible]")', 'balão do ponto');
  if (!await js('document.body.innerText.includes(",5\u00a0kg")')) throw new Error('carga sem vírgula no gráfico/lista');
  await pagina('#/recordes'); await ate(tem('h1', 'Seus recordes'), 'tela de recordes');
  await pagina('#/calendario'); await ate('document.querySelector(".cal .cal-dia")', 'calendário com dias');
});
await passo('Fichas: editar dia, excluir exercício (folha), folha de animação', async () => {
  await tocar('#abas a[data-aba="fichas"]'); await ate(tem('h1', 'Fichas'), 'fichas');
  await tocar('a.cresce[href^="#/fichas/"]'); await ate(tem('h1', 'Editar treino'), 'editar dia');
  await tocar('.ex-item .perigo'); await ate('document.querySelector("#folha.aberta")', 'folha de excluir exercício');
  await tocar('#folha button', 'Cancelar'); await ate('!document.querySelector("#folha.aberta")', 'cancelou'); await esperar(450); // a folha só libera o toque ao fim da animação
  await tocar('.ex-item a.btn', 'Editar'); await ate(tem('h1', 'Editar exercício'), 'formulário do exercício');
  await tocar('button.escolhe-anim'); await ate('document.querySelector("#folha.aberta .grade-anim")', 'folha de animação');
  await tocar('#folha button', 'Cancelar'); await ate('!document.querySelector("#folha.aberta")', 'folha fechou'); await esperar(450); // a folha só libera o toque ao fim da animação
});
await passo('Mais: lembrete de backup (nunca exportou, com histórico), exportar, importar com confirmação', async () => {
  await tocar('#abas a[data-aba="mais"]'); await ate(tem('h1', 'Mais'), 'mais');
  if (await js('document.querySelector("#tela").innerText.split("\\n").includes("null")')) throw new Error('aparece "null" na tela Mais');
  await ate('document.querySelector("#lembrete-backup")', 'lembrete de backup'); await foto('lembrete-backup');
  await js(`localStorage.setItem('meutreino:ultimo-backup', '${new Date().toISOString().slice(0, 10)}')`); await P('Page.reload');
  await ate(tem('h1', 'Mais'), 'mais de novo');
  if (await js('!!document.querySelector("#lembrete-backup")')) throw new Error('lembrete não some com backup de hoje');
  await js(`localStorage.setItem('meutreino:ultimo-backup', '2020-01-01')`); await P('Page.reload'); await ate('document.querySelector("#lembrete-backup")', 'lembrete com backup antigo');
});
await passo('Importar backup pede confirmação (cancelar mantém; confirmar substitui)', async () => {
  await pagina('#/mais'); await ate(tem('h1', 'Mais'), 'mais');
  const arq = path.join(perfil, 'backup.json');
  const atual = JSON.parse(await js("localStorage.getItem('meutreino:v1')")); atual.historico = []; atual.nome = 'Importada';
  fs.writeFileSync(arq, JSON.stringify(atual));
  const { root } = await P('DOM.getDocument'); const { nodeId } = await P('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]' });
  await P('DOM.setFileInputFiles', { nodeId, files: [arq]});
  await ate('document.querySelector("#folha.aberta")', 'folha de confirmação');
  if (!await js('document.querySelector("#folha").innerText.includes("SUBSTITUIR")')) throw new Error('texto de aviso ausente');
  await tocar('#folha button', 'Cancelar'); await ate('!document.querySelector("#folha.aberta")', 'cancelou'); await esperar(450);
  if (await js("JSON.parse(localStorage.getItem('meutreino:v1')).nome") !== 'Teste') throw new Error('cancelar alterou os dados');
  await P('DOM.setFileInputFiles', { nodeId, files: [arq] }); await ate('document.querySelector("#folha.aberta")', 'folha de novo');
  await tocar('#folha button', 'Importar'); await ate("JSON.parse(localStorage.getItem('meutreino:v1')).nome === 'Importada'", 'dados substituídos');
});
await passo('Versão nova: faixa só com sw novo esperando; toque recarrega uma vez', async () => {
  await pagina('#/'); await P('Page.reload');
  await ate('navigator.serviceWorker.controller', 'sw controlando a página');
  if (await js('!!document.querySelector("#nova-versao")')) throw new Error('faixa apareceu sem versão nova');
  await js('window.__marca = 1; sessionStorage.setItem("cargas", "0"); 0');
  opcoes.sufixoSw = '\n// versão nova ' + Date.now();
  await js('navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 0)');
  await ate('document.querySelector("#nova-versao")', 'faixa de versão nova'); await foto('faixa-versao-nova');
  await esperar(1500);
  if (await js('window.__marca') !== 1) throw new Error('recarregou sozinho antes do toque');
  await tocar('#nova-versao');
  await ate('window.__marca === undefined', 'recarregou depois do toque', 10000);
  await ate('document.querySelector("#tela").children.length', 'app de volta');
  await ate('!document.querySelector("#aviso").hidden && document.querySelector("#aviso").textContent.includes("Atualizado para 0.11.1. Seus dados estão salvos.")', 'aviso discreto de atualização', 8000); await foto('aviso-atualizado');
  const guardada = await js('JSON.parse(localStorage.getItem("meutreino-copia-atualizacao"))');
  if (!guardada || guardada.conferida !== true || !JSON.parse(guardada.dados).treinos.length || !guardada.versaoOrigem) throw new Error('cópia de antes da atualização não ficou guardada e conferida');
  await esperar(2500);
  if (await js('!!document.querySelector("#nova-versao")')) throw new Error('faixa continuou depois de atualizar');
  await js('window.__marca2 = 1; 0'); await esperar(2500);
  if (await js('window.__marca2') !== 1) throw new Error('laço de recarga');
  opcoes.sufixoSw = '';
});
// ---- cópia de segurança ao atualizar ----
const COPIA = 'meutreino-copia-atualizacao';
// guarda uma cópia "esperando conferência" do que está salvo agora, como se a pessoa tivesse tocado na faixa de atualização
const prepararCopia = () => js(`(() => { const bruto = localStorage.getItem('meutreino:v1'); localStorage.setItem('${COPIA}', JSON.stringify({ formato: 1, versaoOrigem: '0.11.0', criadaEm: new Date().toISOString(), conferida: false, dados: bruto })); return JSON.parse(bruto).nome; })()`);
const avisoTem = (txt) => `!document.querySelector("#aviso").hidden && document.querySelector("#aviso").textContent.includes(${JSON.stringify(txt)})`;
await passo('Atualização com dados corrompidos: restaura a cópia sozinho e avisa', async () => {
  await pagina('#/'); const nome = await prepararCopia();
  await js(`localStorage.setItem('meutreino:v1', '{dados quebrados'); 0`); await P('Page.reload');
  await ate(avisoTem('Restauramos seus dados de antes da atualização'), 'aviso de restauração', 8000); await foto('aviso-restaurado');
  if (await js("JSON.parse(localStorage.getItem('meutreino:v1')).nome") !== nome) throw new Error('dados não voltaram');
  if (await js("localStorage.getItem('meutreino:dados-descartados')") !== '{dados quebrados') throw new Error('o conteúdo quebrado não foi guardado à parte');
  if (await js(`JSON.parse(localStorage.getItem('${COPIA}')).conferida`) !== true) throw new Error('cópia não ficou conferida');
});
await passo('Atualização com histórico sumido (dados válidos mas incompletos): restaura', async () => {
  await pagina('#/');
  await js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); const t = e.treinos[0]; e.historico = ['2026-12-10', '2026-12-03'].map((d, i) => ({ id: 'q' + i, data: d, treinoId: t.id, treinoNome: t.nome, exercicios: [] })); localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()`);
  await prepararCopia();
  const antes = await js("JSON.parse(localStorage.getItem('meutreino:v1')).historico.length");
  await js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); e.historico = []; localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()`); await P('Page.reload');
  await ate(avisoTem('Restauramos seus dados de antes da atualização'), 'aviso de restauração', 8000);
  if (await js("JSON.parse(localStorage.getItem('meutreino:v1')).historico.length") !== antes) throw new Error('histórico não voltou');
});
await passo('Abertura normal com dados ilegíveis: não apaga, tenta a cópia; sem cópia, guarda à parte e avisa', async () => {
  await js(`localStorage.setItem('meutreino:v1', '{lixo'); 0`); await P('Page.reload'); // há cópia (já conferida): é a "abertura" que falhou
  await ate(avisoTem('Seus dados não abriram. Restauramos a última cópia'), 'aviso de abertura restaurada', 8000);
  if (!await js("JSON.parse(localStorage.getItem('meutreino:v1')).treinos.length")) throw new Error('sem dados depois de restaurar');
  await js(`localStorage.removeItem('${COPIA}'); localStorage.setItem('meutreino:v1', '{lixo2'); 0`); await P('Page.reload');
  await ate(avisoTem('Não consegui ler seus dados antigos'), 'aviso sem cópia', 8000);
  if (await js("localStorage.getItem('meutreino:dados-descartados')") !== '{lixo2') throw new Error('dados ilegíveis não foram guardados à parte');
  if (!await js('document.querySelector("#tela").children.length')) throw new Error('tela vazia');
});
await passo('Mais: restaurar a cópia de antes da atualização (com confirmação na folha)', async () => {
  await pagina('#/'); await P('Page.reload'); await ate('document.querySelector("#abas")', 'app');
  if (await js('!!document.querySelector("#restaurar-copia")')) throw new Error('opção de restaurar apareceu sem cópia');
  await js("(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); e.nome = 'Mudada'; localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()"); await prepararCopia();
  await P('Page.reload'); await ate('document.querySelector("#abas")', 'app'); await esperar(300); // cópia pendente com dados ok: só confere
  await pagina('#/mais'); await ate(tem('h1', 'Mais'), 'mais'); await ate('document.querySelector("#restaurar-copia")', 'botão de restaurar'); await foto('mais-restaurar-copia');
  await js("(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); e.nome = 'Outra'; localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()");
  await tocar('#restaurar-copia'); await ate('document.querySelector("#folha.aberta")', 'folha de confirmação');
  await tocar('#folha button', 'Cancelar'); await ate('!document.querySelector("#folha.aberta")', 'cancelou'); await esperar(450);
  if (await js("JSON.parse(localStorage.getItem('meutreino:v1')).nome") !== 'Outra') throw new Error('cancelar alterou os dados');
  await tocar('#restaurar-copia'); await ate('document.querySelector("#folha.aberta")', 'folha de novo'); await tocar('#folha button', 'Restaurar');
  await ate("JSON.parse(localStorage.getItem('meutreino:v1')).nome === 'Mudada'", 'dados da cópia de volta');
});
await passo('Luz que acompanha o movimento: interruptor pede permissão, mexe só em Hoje e para ao sair', async () => {
  const luz = () => js('document.querySelector("#luz").style.transform');
  const inclinar = (beta, gamma) => js(`window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: ${beta}, gamma: ${gamma} })); 0`);
  // sem permissão pedida sozinha: desligada por padrão, parada
  await pagina('#/'); await P('Page.reload'); await ate('document.querySelector("#abas")', 'app');
  await inclinar(80, 40); await esperar(400);
  if (await luz() !== '') throw new Error('a luz se moveu com a preferência desligada');
  // Mais: negar volta o interruptor para desligado, com frase curta
  await pagina('#/mais'); await ate('document.querySelector("#chave-luz")', 'interruptor');
  await js('DeviceOrientationEvent.requestPermission = async () => "denied"; 0');
  await tocar('#chave-luz'); await ate('!document.querySelector("#aviso").hidden && document.querySelector("#aviso").textContent.includes("Sem permissão")', 'frase de permissão negada');
  if (await js('document.querySelector("#chave-luz").getAttribute("aria-checked")') !== 'false') throw new Error('interruptor ficou ligado depois de negar');
  if (await js('JSON.parse(localStorage.getItem("meutreino:v1")).config.luzMovimento') !== false) throw new Error('preferência salva como ligada');
  await js('DeviceOrientationEvent.requestPermission = async () => "granted"; 0');
  await tocar('#chave-luz'); await ate('document.querySelector("#chave-luz").getAttribute("aria-checked") === "true"', 'ligou depois de permitir');
  if (await js('JSON.parse(localStorage.getItem("meutreino:v1")).config.luzMovimento') !== true) throw new Error('preferência não foi salva');
  await js('document.querySelector("#aviso").hidden = true; document.querySelector("#tela").scrollTop = 99999; 0'); await foto('mais-luz');
  // fora de Hoje não escuta
  await inclinar(80, 40); await esperar(400);
  if (await luz() !== '') throw new Error('a luz se moveu fora de Hoje');
  // em Hoje: acompanha a inclinação, com limite
  await tocar('#abas a[data-aba="hoje"]'); await ate('document.querySelector("a.card.dia")', 'Hoje');
  await inclinar(45, 0); await esperar(500); await foto('luz-neutra');
  await inclinar(75, 45); await ate('/translate3d\\(3[0-9]/.test(document.querySelector("#luz").style.transform)', 'luz desloca ~36 px'); await esperar(300); await js('document.querySelector("#aviso").hidden = true; 0'); await foto('luz-a');
  await inclinar(20, -40); await ate('/translate3d\\(-3[0-9]/.test(document.querySelector("#luz").style.transform)', 'luz vai para o outro lado'); await esperar(300); await foto('luz-b');
  const px = await js('parseFloat(document.querySelector("#luz").style.transform.match(/translate3d\\((-?[\\d.]+)px/)[1])');
  if (Math.abs(px) > 36.1) throw new Error('deslocamento passou do limite: ' + px);
  if (await js('getComputedStyle(document.querySelector("#luz")).position') !== 'absolute') throw new Error('camada fora do lugar');
  // sair de Hoje: para e volta ao repouso; voltar a Hoje: escuta de novo
  await tocar('#abas a[data-aba="progresso"]'); await ate(tem('h1', 'Progresso'), 'progresso');
  if (await luz() !== '') throw new Error('a luz não voltou ao repouso ao sair de Hoje');
  await inclinar(80, 40); await esperar(400);
  if (await luz() !== '') throw new Error('continuou escutando o sensor fora de Hoje');
  await tocar('#abas a[data-aba="hoje"]'); await ate('document.querySelector("a.card.dia")', 'Hoje de novo');
  await inclinar(75, 45); await ate('document.querySelector("#luz").style.transform !== ""', 'voltou a escutar em Hoje');
  // desligar pelo interruptor
  await js('localStorage.setItem("x","y"); 0'); await tocar('#abas a[data-aba="mais"]'); await ate('document.querySelector("#chave-luz")', 'interruptor'); await tocar('#chave-luz');
  await ate('document.querySelector("#chave-luz").getAttribute("aria-checked") === "false"', 'desligou');
});
await passo('Fonte maior (iPhone com texto grande): exercício sem cortar e com todas as séries visíveis', async () => {
  const prepara = (n) => js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); const t = e.treinos[0]; t.exercicios[0].series = ${n};
    e.sessao = { treinoId: t.id, data: '2026-12-17', iniciadoEm: new Date().toISOString(), feitas: Object.fromEntries(t.exercicios.map((x) => [x.id, Array(x.series).fill(false)])), cargas: {} };
    e.sessao.feitas[t.exercicios[0].id][0] = true; localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()`);
  for (const [w, h2] of [[430, 932], [375, 667]]) {
    await tamanhoTela(w, h2);
    for (const n of [4, 5, 6]) {
      await prepara(n); await P('Page.reload'); await ate('document.querySelector("#abas")', 'app');
      for (const px of [17, 26]) {
        await js(`document.documentElement.style.fontSize = '${px}px'; 0`);
        await pagina('#/ex/' + await js('JSON.parse(localStorage.getItem("meutreino:v1")).treinos[0].exercicios[0].id')); await ate('document.querySelector("#carga")', 'exercício');
        await esperar(700);
        if (n === 4) {
          await js('document.querySelector("#tela").scrollTop = 0; 0');
          const livre = await js('(() => { const b = document.querySelector(".ex-descanso").getBoundingClientRect().top; return [...document.querySelectorAll("#tela .serie")].every((e) => e.getBoundingClientRect().bottom <= b + 1); })()');
          if (!livre) throw new Error(`séries atrás do "Iniciar descanso" sem rolar (${w}x${h2}, fonte ${px}px)`);
        }
        const sobra = await js(`(() => [...document.querySelectorAll('#tela button, #tela input, #tela h1, #tela .serie')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).map((e) => e.tagName + '.' + e.className + '[' + e.textContent.slice(0, 12) + ']').join(', '))()`);
        if (sobra) throw new Error(`vazando na largura (${w}x${h2}, ${n} séries, fonte ${px}px): ${sobra}`);
        // todas as séries existem e estão dentro da tela (rolando o #tela, se preciso, mas nunca cortadas de lado ou escondidas)
        const series = await js(`(() => { const q = [...document.querySelectorAll('#tela .serie')]; return { n: q.length, ok: q.every((e) => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); const bar = document.querySelector('#abas').getBoundingClientRect().top; return r.width >= 40 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= bar + 1; }) }; })()`);
        if (series.n !== n) throw new Error(`só ${series.n} de ${n} botões de série (${w}x${h2}, fonte ${px}px)`);
        if (!series.ok) throw new Error(`botão de série fora da tela (${w}x${h2}, ${n} séries, fonte ${px}px)`);
        if (n === 4 && px === 26) await foto('exercicio-fonte-grande');
        if (n === 4 && px === 17) await foto('exercicio');
        if (n === 6 && px === 26) await foto('exercicio-fonte-grande-6-series');
      }
    }
    await js("document.documentElement.style.fontSize = ''; 0");
  }
  await tamanhoTela(430, 932);
});
await passo('Nenhum confirm()/alert() nativo no app', async () => {
  const src = fs.readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//'));
  const achou = src.filter((l) => /\b(confirm|alert|prompt)\s*\(/.test(l.replace(/\/\/.*$/, '')));
  if (achou.length) throw new Error('ainda há: ' + achou.join(' / ').trim());
});

const falhas = resultados.filter((r) => !r[0]);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} telas ok` + (erros.length ? `, ${erros.length} erro(s) de console` : ', console limpo'));
encerrar(falhas.length ? 1 : 0);
