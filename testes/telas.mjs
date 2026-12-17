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
await passo('Abrir exercício (sem a palavra "null" solta na tela)', async () => { await tocar('a.ex-link'); await ate('document.querySelector("#carga")', 'campo de carga');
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
  await ate('document.querySelector("#descanso.aberto .pular")', 'descanso aberto'); await esperar(500);
  // normal: escuro com contorno fino (secundário), não mais laranja cheio
  const corPular = () => js('(() => { const s = getComputedStyle(document.querySelector("#descanso .pular")); return { fundo: s.backgroundColor, sombra: s.boxShadow, texto: s.color }; })()');
  const normal = await corPular();
  if (normal.fundo !== 'rgba(0, 0, 0, 0)' || !normal.sombra.includes('inset')) throw new Error('Pular normal deveria ser escuro com contorno: ' + JSON.stringify(normal));
  await foto('s12-descanso-normal');
  // 1 toque não pula: o botão vira "Confirmar?" e o aviso para leitor de tela aparece
  await tocar('#descanso .pular'); await esperar(200);
  if (!await js('document.querySelector("#descanso.aberto .pular.confirmar")?.textContent === "Confirmar?"')) throw new Error('1º toque não virou "Confirmar?"');
  if (!await js('document.querySelector("#descanso .so-leitor").textContent.includes("Toque de novo")')) throw new Error('sem aviso para leitor de tela');
  await esperar(350);
  const conf = await corPular();
  if (conf.fundo !== 'rgb(247, 148, 67)' || conf.sombra !== 'none') throw new Error('Confirmar? deveria ser laranja cheio: ' + JSON.stringify(conf));
  await foto('s12-descanso-confirmar');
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
  await ate('!document.querySelector("#aviso").hidden && document.querySelector("#aviso").textContent.includes("Atualizado para 0.12.0. Seus dados estão salvos.")', 'aviso discreto de atualização', 8000); await foto('aviso-atualizado');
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
  await inclinar(75, 45); await ate('parseFloat(document.querySelector("#luz").style.transform.match(/translate3d\\((-?[\\d.]+)px/)[1]) > 85', 'luz desloca ~90 px'); await esperar(300); await js('document.querySelector("#aviso").hidden = true; 0');
  if (await js('parseFloat(document.querySelector("#luz2").style.transform.match(/translate3d\\((-?[\\d.]+)px/)[1])') >= 0) throw new Error('o 2º brilho deveria andar em sentido contrário');
  await foto('s12-luz-inclinacao-a');
  await inclinar(20, -40); await ate('parseFloat(document.querySelector("#luz").style.transform.match(/translate3d\\((-?[\\d.]+)px/)[1]) < -75', 'luz vai para o outro lado'); await esperar(300); await foto('s12-luz-inclinacao-b');
  const px = await js('parseFloat(document.querySelector("#luz").style.transform.match(/translate3d\\((-?[\\d.]+)px/)[1])');
  if (Math.abs(px) > 90.1) throw new Error('deslocamento passou do limite: ' + px);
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
await passo('Luz sem eventos: depois de ~1 s o 1º toque em Hoje pede a permissão de novo e a luz passa a mover; diagnóstico do sensor e aviso de "Reduzir movimento" em Mais', async () => {
  const inclinar = (beta, gamma) => js(`window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: ${beta}, gamma: ${gamma} })); 0`);
  const luz = () => js('document.querySelector("#luz").style.transform');
  await js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); e.config.luzMovimento = true; e.sessao = null; localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()`);
  const id = (await P('Page.addScriptToEvaluateOnNewDocument', { source: "window.__pedidos = 0; DeviceOrientationEvent.requestPermission = async () => { window.__pedidos++; return 'granted'; }" })).identifier;
  await pagina('#/'); await P('Page.reload'); await ate('document.querySelector("a.card.dia")', 'Hoje'); await esperar(1400);
  if (await luz() !== '') throw new Error('a luz mexeu sem nenhum evento');
  if (await js('window.__pedidos') !== 0) throw new Error('pediu a permissão antes do toque');
  await tocar('h1'); await ate('window.__pedidos === 1', 'toque pediu a permissão de novo');
  await inclinar(75, 45); await ate('document.querySelector("#luz").style.transform !== ""', 'luz passou a mover depois do toque');
  await tocar('h1'); await esperar(300);
  if (await js('window.__pedidos') !== 1) throw new Error('pediu mais de uma vez');
  await pagina('#/mais'); await ate('document.querySelector("#diagnostico-sensor")', 'diagnóstico do sensor');
  await ate('/permissão granted · eventos [1-9]/.test(document.querySelector("#diagnostico-sensor").textContent)', 'diagnóstico mostra permissão e eventos');
  if (!/beta 75 · gamma 45 · reduzir movimento não/.test(await js('document.querySelector("#diagnostico-sensor").textContent'))) throw new Error('beta/gamma no diagnóstico');
  if (await js('!!document.querySelector("#aviso-reduzir")')) throw new Error('aviso de reduzir movimento sem o ajuste ligado');
  // "Reduzir movimento" ligado: aviso em Mais e a luz fica parada em Hoje
  await P('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await P('Page.reload'); await ate('document.querySelector("#abas")', 'app'); await pagina('#/mais'); await ate('document.querySelector("#aviso-reduzir")', 'aviso de reduzir movimento');
  if (!(await js('document.querySelector("#aviso-reduzir").textContent')).includes('Reduzir movimento')) throw new Error('texto do aviso');
  await pagina('#/'); await ate('document.querySelector("a.card.dia")', 'Hoje'); await inclinar(75, 45); await esperar(500);
  if (await luz() !== '') throw new Error('a luz mexeu com reduzir movimento ligado');
  await P('Emulation.setEmulatedMedia', { features: [] }); await P('Page.removeScriptToEvaluateOnNewDocument', { identifier: id });
  await js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); e.config.luzMovimento = false; localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()`); await P('Page.reload'); await ate('document.querySelector("#abas")', 'app');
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
// ===================== Sprint 12 (0.12.0) =====================
const LS = 'meutreino:v1';
const alterar = (corpo) => js(`(() => { const e = JSON.parse(localStorage.getItem('${LS}')); (${corpo})(e); localStorage.setItem('${LS}', JSON.stringify(e)); return 0; })()`);
const recarregar = async () => { await P('Page.reload'); await ate('document.querySelector("#abas")', 'app'); };
const estadoLS = () => js(`JSON.parse(localStorage.getItem('${LS}'))`);
const folhaFechada = async () => { await ate('!document.querySelector("#folha.aberta")', 'folha fechou'); await esperar(450); };
const ID1 = 'dia-1';
const exId = (i, dia = 0) => js(`JSON.parse(localStorage.getItem('${LS}')).treinos[${dia}].exercicios[${i}].id`);
const avisoTexto = () => js('document.querySelector("#aviso").hidden ? "" : document.querySelector("#aviso").textContent');
const limparAviso = () => js('document.querySelector("#aviso").hidden = true; 0');
const base0 = (e) => { e.sessao = null; e.config.som = true; e.config.umaMao = false; e.treinos.forEach((t) => t.exercicios.forEach((x) => { x.superserie = false; x.aquecimento = 0; x.tipo = 'reps'; x.tempo = null; })); };

await passo('Edição da ficha: tipo (repetições/tempo), aquecimento e supersérie ("fazer junto com o próximo")', async () => {
  await alterar(`(e) => { (${base0})(e); }`); await recarregar();
  const a = await exId(0), b = await exId(1), c = await exId(2);
  await pagina(`#/fichas/${ID1}/ex/${a}`); await ate(tem('h1', 'Editar exercício'), 'formulário');
  if (!await js('document.querySelector("[data-tipo=reps]").getAttribute("aria-pressed") === "true" && !document.querySelector("#carga-ficha").closest("div").hidden')) throw new Error('começa em repetições com carga visível');
  await tocar('[data-tipo=tempo]');
  if (!await js('document.querySelector("#carga-ficha").closest("div").hidden && !!document.querySelector("input[aria-label=\\"Tempo por série em segundos\\"]").offsetParent')) throw new Error('tipo tempo: carga some e aparece o tempo');
  await tocar('[data-tipo=reps]');
  await js(`(() => { const s = document.querySelector('#aquecimento'); s.value = '2'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  if (await js('document.querySelector("#chave-super").disabled')) throw new Error('supersérie deveria estar liberada (há exercício depois)');
  await tocar('#chave-super');
  await foto('s12-edicao-ficha');
  await tocar('button.grande', 'Salvar'); await ate(tem('h1', 'Editar treino'), 'voltou à lista');
  let e = await estadoLS(); const [x, y] = e.treinos[0].exercicios;
  if (x.aquecimento !== 2 || x.superserie !== true || x.tipo !== 'reps' || y.superserie) throw new Error('não salvou aquecimento/supersérie: ' + JSON.stringify([x, y]));
  if (!await js('document.body.innerText.includes("Supersérie A") && document.body.innerText.includes("2 de aquecimento")')) throw new Error('a lista não mostra a supersérie e o aquecimento');
  // o segundo do par não pode abrir outra supersérie; o último também não
  await pagina(`#/fichas/${ID1}/ex/${b}`); await ate(tem('h1', 'Editar exercício'), 'form do 2º');
  if (!await js('document.querySelector("#chave-super").disabled')) throw new Error('o 2º do par deveria ficar bloqueado');
  // por tempo: prancha de 3 s (curto, para o teste do cronômetro)
  await pagina(`#/fichas/${ID1}/ex/${c}`); await ate(tem('h1', 'Editar exercício'), 'form do 3º');
  await tocar('[data-tipo=tempo]');
  await digitar('input[aria-label="Tempo por série em segundos"]', '3'); await digitar('input[inputmode=numeric]', '2');
  await tocar('button.grande', 'Salvar'); await ate(tem('h1', 'Editar treino'), 'salvou o tempo');
  e = await estadoLS(); const z = e.treinos[0].exercicios[2];
  if (z.tipo !== 'tempo' || z.tempo !== 3 || z.carga !== null || z.series !== 2) throw new Error('tempo não salvo: ' + JSON.stringify(z));
  await pagina(`#/fichas/${ID1}/ex/${c}`); await ate(tem('h1', 'Editar exercício'), 'reabre');
  if (await js('document.querySelector("[data-tipo=tempo]").getAttribute("aria-pressed")') !== 'true') throw new Error('não reabriu em tempo');
});

await passo('Supersérie no treino do dia: agrupada A1/A2; A1 → A2 sem descanso; depois de A2 um descanso só (o do 2º) e volta ao A1', async () => {
  await alterar(`(e) => { (${base0})(e); const x = e.treinos[0].exercicios; x[0].descanso = 30; x[1].descanso = 90; x[0].series = 2; x[1].series = 2; x[0].superserie = true; x[0].aquecimento = 2; }`); await recarregar();
  await pagina('#/dia/' + ID1); await ate('document.querySelector(".superserie")', 'supersérie agrupada');
  const g = await js('({ txt: document.querySelector(".superserie").innerText, n: document.querySelectorAll(".superserie .card").length })');
  if (g.n !== 2 || !/supersérie a/i.test(g.txt) || !g.txt.includes('A1') || !g.txt.includes('A2')) throw new Error('agrupamento A1/A2 ausente: ' + g.txt);
  await foto('s12-superserie-treino');
  await tocar('.superserie a.ex-link'); await ate('document.querySelector("#carga")', 'exercício A1');
  if (!(await js('document.querySelector(".ex-sub").textContent')).includes('Supersérie A1')) throw new Error('A1 sem rótulo');
  const idA1 = (await js('location.hash')), nA = await js('document.querySelectorAll(".aq").length');
  if (nA !== 2) throw new Error('2 séries de aquecimento esperadas, achei ' + nA);
  // aquecimento: marca, não abre descanso, não conta no progresso e não leva para o par
  await foto('s12-exercicio-aquecimento');
  await tocar('.aq'); await ate('document.querySelector(".aq.feita")', 'aquecimento marcado');
  if (await js('!!document.querySelector("#descanso.aberto")')) throw new Error('aquecimento abriu descanso');
  let e = await estadoLS(); if (e.sessao.feitas[await exId(0)].some(Boolean)) throw new Error('aquecimento virou série de trabalho');
  if (!(await js('location.hash')).includes('/ex/' + (await exId(0)))) throw new Error('aquecimento saiu da tela');
  // série 1 de A1 → vai para A2 sem descanso
  await tocar('.serie'); await ate(`location.hash.includes('/ex/${await exId(1)}')`, 'foi para A2');
  if (await js('!!document.querySelector("#descanso.aberto")')) throw new Error('descanso entre A1 e A2');
  if (!(await js('document.querySelector(".ex-sub").textContent')).includes('Supersérie A2')) throw new Error('A2 sem rótulo');
  // série 1 de A2 → descanso do 2º (90 s = 1:30) e volta para A1
  await tocar('.serie'); await ate('document.querySelector("#descanso.aberto .tempo b")', 'descanso depois de A2');
  const tdesc = await js('document.querySelector("#descanso .tempo b").textContent');
  if (!/^1:(30|29)$/.test(tdesc)) throw new Error('descanso deveria ser o do 2º exercício (1:30), veio ' + tdesc);
  await ate(`location.hash.includes('/ex/${await exId(0)}')`, 'voltou para A1');
  await tocar('#descanso .pular'); await tocar('#descanso .pular'); await ate('!document.querySelector("#descanso.aberto")', 'descanso pulado');
  e = await estadoLS(); const p = await js(`(() => { const s = JSON.parse(localStorage.getItem('${LS}')).sessao; return Object.values(s.feitas).flat().filter(Boolean).length; })()`);
  if (p !== 2) throw new Error('2 séries de trabalho esperadas, achei ' + p);
});

await passo('Exercício por tempo: cronômetro regressivo, iniciar/pausar, aviso no fim (vibra só com som ligado), série guarda o tempo, histórico em segundos', async () => {
  await alterar(`(e) => { (${base0})(e); const t = e.treinos[0].exercicios[2]; Object.assign(t, { tipo: 'tempo', tempo: 3, series: 2, carga: null, reps: '3 s' }); }`); await recarregar();
  await js('window.__vib = 0; navigator.vibrate = () => { window.__vib++; return true; }; 0');
  const c = await exId(2); await pagina('#/dia/' + ID1); await ate('document.querySelector(".ex-dia")', 'dia');
  await pagina('#/ex/' + c); await ate('document.querySelector("#cron-tempo")', 'cronômetro');
  if (await js('!!document.querySelector("#carga")')) throw new Error('exercício por tempo não deve ter carga');
  if (await js('document.querySelector("#cron-tempo").textContent') !== '00:03') throw new Error('mostra o tempo alvo (00:03)');
  await foto('s12-exercicio-tempo');
  await tocar('#cron-botao'); await esperar(1300);
  const meio = await js('document.querySelector("#cron-tempo").textContent');
  if (!['00:02', '00:01'].includes(meio)) throw new Error('contagem regressiva esperada, veio ' + meio);
  await tocar('#cron-botao'); const pausado = await js('document.querySelector("#cron-tempo").textContent'); await esperar(1200);
  if (await js('document.querySelector("#cron-tempo").textContent') !== pausado) throw new Error('pausa não parou o cronômetro');
  if (!(await js('document.querySelector("#cron-botao").textContent')).includes('Continuar')) throw new Error('botão deveria dizer Continuar');
  await tocar('#cron-botao'); await ate('document.querySelector(".cron.fim")', 'fim do tempo', 6000);
  if (await js('document.querySelector("#cron-tempo").textContent') !== '00:00') throw new Error('deveria zerar');
  if (await js('window.__vib') !== 1) throw new Error('vibração no fim deveria ocorrer 1 vez com som ligado: ' + await js('window.__vib'));
  await tocar('.serie'); await ate('document.querySelector(".serie.feita")', 'série marcada');
  let e = await estadoLS(); const t0 = e.sessao.tempos[c][0];
  if (t0 !== 3) throw new Error('tempo feito deveria ser 3 s, veio ' + t0);
  if (await js('document.querySelector("#cron-tempo").textContent') !== '00:03') throw new Error('cronômetro não voltou ao alvo depois de marcar');
  // som desligado: não vibra
  await alterar('(e) => { e.config.som = false; }'); await recarregar(); await js('window.__vib = 0; navigator.vibrate = () => { window.__vib++; return true; }; 0');
  await pagina('#/ex/' + c); await ate('document.querySelector("#cron-tempo")', 'cronômetro de novo'); await tocar('#cron-botao'); await ate('document.querySelector(".cron.fim")', 'fim sem som', 6000);
  if (await js('window.__vib') !== 0) throw new Error('vibrou com o som desligado');
  // concluir e ver em segundos no histórico e na evolução
  await tocar('.serie:not(.feita)'); await ate('document.querySelectorAll(".serie.feita").length === 2', '2 séries');
  await pagina('#/dia/' + ID1); await tocar('button.grande', 'Concluir treino'); await ate('document.querySelector("#folha.aberta")', 'confirma concluir');
  await tocar('#folha button', 'Concluir'); await ate(tem('h2', 'Recordes do dia'), 'resumo');
  e = await estadoLS(); const reg = e.historico[0].exercicios.find((x) => x.tipo === 'tempo');
  if (!reg || reg.tempo !== 3 || reg.tempos.length !== 2) throw new Error('histórico sem o tempo: ' + JSON.stringify(reg));
  await alterar(`(e) => { const r = e.historico[0]; const mk = (id, d, s) => ({ ...r, id, data: d, concluidoEm: d + 'T10:00:00.000Z', exercicios: [{ ...r.exercicios[0], nome: 'Prancha', tipo: 'tempo', tempo: s, carga: null, tempos: [s] }] }); e.historico = [mk('p3', '2026-12-10', 45), mk('p2', '2026-12-03', 40), mk('p1', '2026-11-26', 30)]; e.config.som = true; }`);
  await recarregar(); await pagina('#/evolucao/Prancha'); await ate('document.querySelector("svg.graf")', 'gráfico em segundos');
  const txt = await js('document.querySelector("#tela").innerText');
  if (!txt.includes('45 s') || !txt.includes('+15 s') || /kg/.test(txt)) throw new Error('evolução deveria mostrar segundos, sem kg: ' + txt.slice(0, 200));
  await pagina('#/historico'); await ate('document.querySelector("a.reg-link")', 'histórico');
  if (!(await js('document.querySelector("#tela").innerText')).includes('45 s')) throw new Error('histórico sem segundos');
});

await passo('Trocar hoje: folha com exercícios da ficha e as 21 animações; vale só hoje; histórico registra o exercício feito', async () => {
  await alterar(`(e) => { (${base0})(e); e.historico = []; }`); await recarregar();
  await pagina('#/dia/' + ID1); await ate('document.querySelector(".troca-hoje")', 'botão trocar hoje');
  const trocar = await js('document.querySelector(".troca-hoje").getBoundingClientRect().height');
  if (trocar < 36) throw new Error('área de toque do "Trocar hoje" pequena: ' + trocar);
  await tocar('.troca-hoje'); await ate('document.querySelector("#folha.aberta .grade-anim")', 'folha trocar hoje');
  const n = await js('document.querySelectorAll("#folha .op-anim").length');
  if (n < 20) throw new Error('poucas opções na folha: ' + n); // 5 da ficha + animações que não repetem a ficha
  const nomes = await js('[...document.querySelectorAll("#folha .op-anim span:last-child")].map((x) => x.textContent)');
  if (nomes.includes('Leg press 45°')) throw new Error('o próprio exercício não deve aparecer');
  if (!nomes.includes('Mesa flexora')) throw new Error('falta animação conhecida');
  await foto('s12-trocar-hoje');
  await tocar('#folha .op-anim', 'Cadeira extensora'); await folhaFechada();
  await ate(tem('.trocado', 'Trocado hoje'), 'aviso de trocado hoje');
  let e = await estadoLS();
  if (e.treinos[0].exercicios[0].nome !== 'Leg press 45°') throw new Error('a ficha mudou');
  if (!e.sessao.trocas[e.treinos[0].exercicios[0].id]) throw new Error('troca não ficou na sessão');
  await tocar('.ex-dia a.ex-link'); await ate('document.querySelector("#carga")', 'exercício trocado');
  if (await js('document.querySelector("h1").textContent') !== 'Cadeira extensora') throw new Error('título deveria ser o exercício trocado');
  await tocar('.serie'); await ate('document.querySelector(".serie.feita")', 'série marcada'); await tocar('#descanso .pular').catch(() => {}); await tocar('#descanso .pular').catch(() => {});
  await pagina('#/dia/' + ID1); await ate('document.querySelector(".ex-dia")', 'dia');
  if (!await js('document.querySelector(".troca-hoje").disabled')) throw new Error('com série marcada não deveria trocar');
  await tocar('button.grande', 'Concluir treino'); await ate('document.querySelector("#folha.aberta")', 'confirma');
  await tocar('#folha button', 'Concluir'); await ate(tem('h2', 'Recordes do dia'), 'resumo');
  e = await estadoLS();
  if (e.historico[0].exercicios[0].nome !== 'Cadeira extensora' || !e.historico[0].exercicios[0].trocado) throw new Error('histórico deveria registrar a cadeira extensora');
  if (e.treinos[0].exercicios[0].nome !== 'Leg press 45°') throw new Error('a ficha mudou ao concluir');
  if (e.sessao !== null && e.sessao !== undefined) throw new Error('sessão não encerrou');
  // novo treino no mesmo dia: o exercício volta ao da ficha
  await pagina('#/dia/' + ID1); await ate('document.querySelector(".ex-dia")', 'dia de novo');
  if (!(await js('document.querySelector(".ex-dia .nome").textContent')).includes('Leg press')) throw new Error('a troca não deveria valer no treino seguinte');
});

await passo('Modo uma mão: preferência em Mais; botões principais na metade de baixo; topo só com informação', async () => {
  await alterar(`(e) => { (${base0})(e); e.historico = []; }`); await recarregar();
  await pagina('#/mais'); await ate('document.querySelector("#chave-mao")', 'interruptor');
  await tocar('#chave-mao'); await ate('document.querySelector("#chave-mao").getAttribute("aria-checked") === "true"', 'ligou');
  if (!(await estadoLS()).config.umaMao) throw new Error('preferência não salva');
  const b = await exId(1); await pagina('#/dia/' + ID1); await ate('document.querySelector(".ex-dia")', 'dia'); await pagina('#/ex/' + b); await ate('document.querySelector(".ex-dock")', 'dock do modo uma mão');
  await esperar(600);
  const m = await js(`(() => { const r = (q) => { const e = document.querySelector(q); return e ? e.getBoundingClientRect() : null; }; const meio = innerHeight / 2;
    const dock = document.querySelector('.ex-dock').getBoundingClientRect();
    return { dockTopo: dock.top, meio, series: [...document.querySelectorAll('.serie')].map((e) => e.getBoundingClientRect()).map((q) => [q.top, q.width, q.height]),
      botoes: [...document.querySelectorAll('.dock-botoes > *')].map((e) => { const q = e.getBoundingClientRect(); return [q.top, q.width, q.height, e.getAttribute('aria-label') || e.textContent.slice(0, 16)]; }),
      topoBotoes: [...document.querySelectorAll('.topo button, .topo a')].map((e) => e.getAttribute('aria-label') || e.textContent), classe: document.querySelector('#tela').className }; })()`);
  if (!m.classe.includes('uma-mao')) throw new Error('sem a classe uma-mao');
  if (m.series.some(([top]) => top < m.meio) || m.botoes.some(([top]) => top < m.meio)) throw new Error('botões fora da metade de baixo: ' + JSON.stringify(m));
  if (m.series.some(([, w, h2]) => w < 44 || h2 < 44) || m.botoes.some(([, w, h2]) => w < 44 || h2 < 44)) throw new Error('alvo de toque menor que 44 px: ' + JSON.stringify(m));
  if (m.topoBotoes.some((t) => /anterior|Próximo/i.test(t))) throw new Error('anterior/próximo ainda no topo: ' + m.topoBotoes);
  if (!m.botoes.some((x) => /anterior/i.test(x[3])) || !m.botoes.some((x) => /Próximo/i.test(x[3])) || !m.botoes.some((x) => /descanso/i.test(x[3]))) throw new Error('dock sem anterior/próximo/descanso: ' + JSON.stringify(m.botoes));
  await foto('s12-exercicio-uma-mao');
  await tocar('.ex-dock .serie'); await ate('document.querySelector(".serie.feita")', 'série marcada pelo dock');
  await tocar('#descanso .pular'); await tocar('#descanso .pular'); await ate('!document.querySelector("#descanso.aberto")', 'descanso');
  await tocar('.dock-botoes a[aria-label="Próximo exercício"]'); await ate(`location.hash.includes('/ex/${await exId(2)}')`, 'próximo pelo dock');
  await alterar(`(e) => { e.sessao = null; }`); await recarregar(); // sem séries marcadas, para sair do treino sem pergunta
  await pagina('#/mais'); await ate('document.querySelector("#chave-mao")', 'Mais'); await tocar('#chave-mao'); await ate('document.querySelector("#chave-mao").getAttribute("aria-checked") === "false"', 'desligou');
  await pagina('#/dia/' + ID1); await ate('document.querySelector(".ex-dia")', 'dia'); await pagina('#/ex/' + b); await ate('document.querySelector("#carga")', 'exercício normal');
  if (await js('!!document.querySelector(".ex-dock")') || !await js('!!document.querySelector(".topo a[aria-label=\\"Próximo exercício\\"]")')) throw new Error('modo normal deveria voltar');
});

let linkFicha = '';
await passo('Compartilhar ficha: link com a ficha dentro do endereço, QR em SVG, copiar e compartilhar', async () => {
  await alterar(`(e) => { (${base0})(e); e.historico = [{ id: 'hx', data: '2026-12-01', treinoId: 'dia-1', treinoNome: 'Dia 1', exercicios: [] }]; e.nome = 'Ana Segredo'; e.treinos[0].exercicios[0].superserie = true; e.treinos[0].exercicios[0].aquecimento = 1; }`); await recarregar();
  await js('navigator.share = async (d) => { window.__compart = d; }; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__copiado = t; } }, configurable: true }); 0');
  await pagina('#/fichas'); await ate('document.querySelector("#compartilhar-ficha")', 'botão compartilhar ficha');
  await tocar('#compartilhar-ficha'); await ate('document.querySelector("#qr-ficha svg")', 'QR em SVG');
  linkFicha = await js('document.querySelector("#link-ficha").value');
  if (!linkFicha.startsWith(base + '#/importar-ficha/z.')) throw new Error('link fora do formato: ' + linkFicha.slice(0, 80));
  if (/Segredo|Ana|2026-12/.test(decodeURIComponent(linkFicha))) throw new Error('dado pessoal no link');
  if (linkFicha.length > 2000) throw new Error('link grande demais: ' + linkFicha.length);
  const qr = await js(`(() => { const s = document.querySelector('#qr-ficha svg'); const vb = s.getAttribute('viewBox').split(' ').map(Number); return { vb, escuros: s.querySelector('path').getAttribute('d').length, w: s.getBoundingClientRect().width, fundo: s.querySelector('rect').getAttribute('fill') }; })()`);
  if (qr.vb[2] < 29 || qr.escuros < 500 || qr.w < 250 || qr.fundo !== '#fff') throw new Error('QR estranho: ' + JSON.stringify(qr));
  await foto('s12-compartilhar-ficha');
  await tocar('#copiar-link'); await ate('window.__copiado', 'copiou');
  if (await js('window.__copiado') !== linkFicha) throw new Error('copiou outra coisa');
  await tocar('#compartilhar-link'); await ate('window.__compart', 'abriu o compartilhar');
  if (await js('window.__compart.url') !== linkFicha) throw new Error('compartilhou outro link');
  if (await js('!document.querySelector("#tela").children.length')) throw new Error('tela vazia');
});

await passo('Abrir link no aluno: prévia "Substituir a minha ficha?"; cancelar mantém; adicionar acrescenta; substituir guarda a cópia e troca (ida e volta com o link do próprio app)', async () => {
  const ficha0 = (await estadoLS()).treinos.map((t) => t.nome + ':' + t.exercicios.length).join('|');
  await alterar(`(e) => { e.treinos[0].nome = 'Meu dia antigo'; e.treinos.pop(); e.semana = e.semana.map((x) => (x === 'dia-3' ? null : x)); }`); await recarregar();
  const antes = await estadoLS();
  await pagina(linkFicha.slice(linkFicha.indexOf('#'))); await ate(tem('h2', 'Substituir a minha ficha?'), 'prévia');
  const prev = await js('document.querySelector("#importar-corpo").innerText');
  if (!prev.includes('Dia 1') || !prev.includes('Leg press 45°') || !prev.includes('Dia 3') || !prev.includes('A1')) throw new Error('prévia sem dias/exercícios/supersérie: ' + prev.slice(0, 200));
  if (!['Substituir', 'Adicionar como novos dias', 'Cancelar'].every((t) => prev.includes(t))) throw new Error('faltam as 3 opções');
  await foto('s12-importar-previa');
  // cancelar: nada muda
  await tocar('#cancelar-ficha'); await ate(tem('h1', 'Fichas'), 'voltou às fichas');
  if (JSON.stringify((await estadoLS()).treinos) !== JSON.stringify(antes.treinos)) throw new Error('cancelar alterou a ficha');
  // adicionar como novos dias
  await pagina(linkFicha.slice(linkFicha.indexOf('#'))); await ate('document.querySelector("#adicionar-ficha")', 'prévia 2'); await tocar('#adicionar-ficha'); await ate(tem('h1', 'Fichas'), 'fichas');
  let e = await estadoLS();
  if (e.treinos.length !== antes.treinos.length + 3 || e.treinos[0].nome !== 'Meu dia antigo') throw new Error('adicionar deveria acrescentar 3 dias e manter os antigos: ' + e.treinos.map((t) => t.nome));
  // substituir: cópia de segurança antes, ficha igual à do link, histórico e nome mantidos
  await alterar(`(e) => { e.treinos = e.treinos.slice(0, ${antes.treinos.length}); }`); await recarregar();
  await pagina(linkFicha.slice(linkFicha.indexOf('#'))); await ate('document.querySelector("#substituir-ficha")', 'prévia 3'); await tocar('#substituir-ficha'); await ate(tem('h1', 'Fichas'), 'fichas depois de substituir');
  e = await estadoLS();
  if (e.treinos.map((t) => t.nome + ':' + t.exercicios.length).join('|') !== ficha0) throw new Error('ficha não ficou igual à do link: ' + e.treinos.map((t) => t.nome));
  if (!e.treinos[0].exercicios[0].superserie || e.treinos[0].exercicios[0].aquecimento !== 1) throw new Error('supersérie/aquecimento não vieram no link');
  if (e.nome !== 'Ana Segredo' || e.historico.length !== 1) throw new Error('nome ou histórico mudaram');
  if (e.semana[1] !== e.treinos[0].id || e.semana[3] !== e.treinos[2].id) throw new Error('semana não veio');
  const copia = await js('JSON.parse(localStorage.getItem("meutreino-copia-atualizacao"))');
  if (!copia || copia.motivo !== 'ficha' || copia.conferida !== true || !copia.dados.includes('Meu dia antigo')) throw new Error('cópia de segurança não guardada: ' + JSON.stringify(copia).slice(0, 120));
  await recarregar(); // a cópia conferida não restaura nada sozinha
  if ((await estadoLS()).treinos[0].nome !== 'Dia 1') throw new Error('reabrir não deveria restaurar');
  await pagina('#/mais'); await ate('document.querySelector("#restaurar-copia")', 'botão restaurar');
  if (!(await js('document.querySelector("#restaurar-copia").textContent')).includes('ficha de antes de importar')) throw new Error('botão de restaurar sem o rótulo certo');
  await tocar('#restaurar-copia'); await ate('document.querySelector("#folha.aberta")', 'confirma restaurar'); await tocar('#folha button', 'Restaurar');
  await ate("JSON.parse(localStorage.getItem('meutreino:v1')).treinos[0].nome === 'Meu dia antigo'", 'ficha antiga de volta');
});

await passo('Link de ficha inválido ou corrompido: aviso amigável, nunca tela quebrada; quem ainda não tem nome informa o nome e segue para a prévia', async () => {
  await alterar(`(e) => { (${base0})(e); }`); await recarregar();
  const token = linkFicha.split('/importar-ficha/')[1];
  for (const ruim of ['z.AAAA', token.slice(0, 60), token.slice(0, 30) + 'XXXX' + token.slice(34), '%E0%A4%A', 'lixo', '', 'j.eyJhcHAiOiJPdXRybyJ9', 'z.' + 'A'.repeat(5000)]) {
    await pagina('#/importar-ficha/' + ruim); await ate('document.querySelector(".aviso-link")', 'aviso para ' + ruim.slice(0, 20));
    const t = await js('document.querySelector("#tela").innerText');
    if (!t.includes('Não consegui abrir esta ficha') || /undefined|null|\[object|Error/.test(t)) throw new Error('aviso estranho: ' + t.slice(0, 150));
    if (!await js('!!document.querySelector("#abas").offsetParent')) throw new Error('barra de baixo sumiu');
  }
  await foto('s12-link-invalido');
  // versão mais nova do formato
  const futuro = await js(`(() => { const o = { app: 'MeuTreino-ficha', v: 9, t: [], w: [] }; return 'j.' + btoa(JSON.stringify(o)).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, ''); })()`);
  await pagina('#/importar-ficha/' + futuro); await ate(tem('.aviso-link', 'mais nova'), 'aviso de versão nova');
  // sem nome ainda: pede o nome e continua no link
  await alterar('(e) => { e.nome = null; }'); await pagina(linkFicha.slice(linkFicha.indexOf('#'))); await recarregar();
  await ate('document.querySelector("#nome")', 'pede o nome');
  await digitar('#nome', 'Aluna'); await tocar('button', 'Continuar'); await ate(tem('h2', 'Substituir a minha ficha?'), 'prévia depois do nome');
  await tocar('#cancelar-ficha'); await ate(tem('h1', 'Fichas'), 'fichas');
});

await passo('Resumo do treino: Compartilhar gera a imagem PNG (baixa se não houver compartilhar nativo; usa o arquivo quando há)', async () => {
  await alterar(`(e) => { (${base0})(e); e.nome = 'Ana'; e.treinos[0].nome = 'Dia 1'; const t = e.treinos[0], x = t.exercicios[0];
    const reg = (id, data, c) => ({ id, data, treinoId: t.id, treinoNome: t.nome, iniciadoEm: data + 'T10:00:00.000Z', concluidoEm: data + 'T10:52:00.000Z', exercicios: [{ id: x.id, nome: x.nome, carga: c, seriesFeitas: 4, seriesTotal: 4, reps: '10-12' }, { id: 'y', nome: 'Agachamento no smith', carga: 60, seriesFeitas: 3, seriesTotal: 3, reps: '10-12' }] });
    e.historico = [reg('r2', '2026-12-17', 120), reg('r1', '2026-12-10', 100)]; }`); await recarregar();
  await js(`window.__blobs = []; const orig = URL.createObjectURL.bind(URL); URL.createObjectURL = (b) => { window.__blobs.push(b); return orig(b); };
    HTMLAnchorElement.prototype.click = function () { window.__baixou = { download: this.download, tipo: window.__blobs.at(-1)?.type, tamanho: window.__blobs.at(-1)?.size }; };
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); 0`);
  await pagina('#/resumo/r2'); await ate('document.querySelector("#compartilhar-treino")', 'botão compartilhar do resumo');
  await foto('s12-resumo-treino');
  await tocar('#compartilhar-treino'); await ate('window.__baixou', 'baixou a imagem');
  const bx = await js('window.__baixou');
  if (bx.tipo !== 'image/png' || bx.tamanho < 8000 || !/^meutreino-2026-12-17\.png$/.test(bx.download)) throw new Error('imagem estranha: ' + JSON.stringify(bx));
  const dim = await js(`createImageBitmap(window.__blobs.at(-1)).then((b) => [b.width, b.height])`);
  if (dim[0] !== 1080 || dim[1] !== 1350) throw new Error('tamanho da imagem: ' + dim);
  if (pastaFotos) { const url = await js(`new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(window.__blobs.at(-1)); })`);
    fs.writeFileSync(path.join(pastaFotos, 's12-imagem-resumo-1080x1350.png'), Buffer.from(url.split(',')[1], 'base64')); }
  // com compartilhar nativo de arquivos: usa o arquivo e não baixa
  await js(`window.__baixou = null; Object.defineProperty(navigator, 'canShare', { value: (d) => !!d.files?.length, configurable: true }); navigator.share = async (d) => { window.__arq = { nome: d.files[0].name, tipo: d.files[0].type, tamanho: d.files[0].size }; }; 0`);
  await tocar('#compartilhar-treino'); await ate('window.__arq', 'compartilhou o arquivo');
  const arq = await js('window.__arq');
  if (arq.tipo !== 'image/png' || arq.tamanho < 8000) throw new Error('arquivo compartilhado: ' + JSON.stringify(arq));
  if (await js('window.__baixou')) throw new Error('baixou mesmo com compartilhar nativo');
});

await passo('Botão voltar do sistema (popstate) pede a mesma confirmação ao sair de treino com séries marcadas', async () => {
  await alterar(`(e) => { (${base0})(e); }`); await recarregar();
  await pagina('#/'); await ate('document.querySelector("a.card.dia")', 'Hoje');
  await tocar('a.card.dia'); await ate('document.querySelector(".ex-dia")', 'dia'); await tocar('.ex-dia a.ex-link'); await ate('document.querySelector("#carga")', 'exercício');
  await tocar('.serie'); await ate('document.querySelector(".serie.feita")', 'marcada'); await tocar('#descanso .pular'); await tocar('#descanso .pular');
  await js('history.back(); 0'); await ate('location.hash.includes("/dia/")', 'voltou para o treino do dia');
  if (await js('!!document.querySelector("#folha.aberta")')) throw new Error('perguntou ao voltar do exercício para o dia');
  await js('history.back(); 0'); await ate('document.querySelector("#folha.aberta")', 'pergunta ao sair do treino');
  if (!(await js('document.querySelector("#folha").innerText')).includes('Sair do treino?')) throw new Error('texto da pergunta');
  if (!(await js('location.hash')).includes('/dia/') || !await js('!!document.querySelector(".ex-dia")')) throw new Error('a tela mudou antes de confirmar');
  await foto('s12-voltar-sistema');
  await tocar('#folha button', 'Cancelar'); await folhaFechada();
  if (!(await js('location.hash')).includes('/dia/')) throw new Error('cancelar deveria ficar no treino');
  await js('history.back(); 0'); await ate('document.querySelector("#folha.aberta")', 'pergunta de novo no 2º voltar');
  await tocar('#folha button', 'Sair'); await ate('document.querySelector("a.card.dia")', 'saiu para o início');
  if (await js('!!document.querySelector("#folha.aberta")')) throw new Error('perguntou de novo depois de confirmar');
  if (!(await estadoLS()).sessao || !(await js(`Object.values(JSON.parse(localStorage.getItem('${LS}')).sessao.feitas).flat().some(Boolean)`))) throw new Error('as marcações deveriam ficar guardadas');
  // sem séries marcadas, voltar não pergunta
  await alterar(`(e) => { (${base0})(e); }`); await recarregar(); await pagina('#/'); await tocar('a.card.dia'); await ate('document.querySelector(".ex-dia")', 'dia sem marcas');
  await js('history.back(); 0'); await ate('document.querySelector("a.card.dia")', 'voltou sem perguntar');
  if (await js('!!document.querySelector("#folha.aberta")')) throw new Error('perguntou sem séries marcadas');
});

await passo('Contador do exercício ("1/6") não é cortado com fonte grande, em 430×932 e 375×667', async () => {
  await alterar(`(e) => { (${base0})(e); }`); await recarregar();
  const id = await exId(0);
  for (const [w, h2] of [[430, 932], [375, 667]]) {
    await tamanhoTela(w, h2);
    for (const px of [17, 26, 32]) {
      await js(`document.documentElement.style.fontSize = '${px}px'; 0`); await pagina('#/dia/' + ID1); await ate('document.querySelector(".ex-dia")', 'dia'); await pagina('#/ex/' + id); await ate('document.querySelector(".contador")', 'contador'); await esperar(500);
      const c = await js(`(() => { const e = document.querySelector('.contador'), r = e.getBoundingClientRect(); return { txt: e.textContent, cortado: e.scrollWidth > e.clientWidth + 1, dir: r.right, esq: r.left, larg: innerWidth, ov: getComputedStyle(e).overflow }; })()`);
      if (c.txt !== '1/6' || c.cortado || c.dir > c.larg + 1 || c.esq < -1 || c.ov === 'hidden') throw new Error(`contador cortado (${w}x${h2}, fonte ${px}px): ` + JSON.stringify(c));
      const vaza = await js(`[...document.querySelectorAll('.topo > *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length`);
      if (vaza) throw new Error(`topo vaza da tela (${w}x${h2}, fonte ${px}px)`);
      if (w === 375 && px === 26) await foto('s12-exercicio-fonte-grande');
    }
    await js("document.documentElement.style.fontSize = ''; 0");
  }
  await tamanhoTela(430, 932);
});

await passo('Telas novas em 375×667 com fonte grande: tela do dia com supersérie, cronômetro, uma mão e prévia sem vazar na largura', async () => {
  await alterar(`(e) => { (${base0})(e); const x = e.treinos[0].exercicios; x[0].superserie = true; x[0].aquecimento = 3; x[2].tipo = 'tempo'; x[2].tempo = 45; x[2].carga = null; e.config.umaMao = true; }`); await recarregar();
  await tamanhoTela(375, 667); await js("document.documentElement.style.fontSize = '24px'; 0");
  const vazando = () => js(`[...document.querySelectorAll('#tela button, #tela input, #tela h1, #tela .serie, #tela .aq, #tela .cron, #tela .ex-dia, #tela .superserie, #tela .qr-moldura')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.tagName + '.' + e.className).join(', ')`);
  for (const hash of ['#/dia/' + ID1, '#/ex/' + await exId(0), '#/ex/' + await exId(2), '#/fichas', '#/compartilhar-ficha', linkFicha.slice(linkFicha.indexOf('#')), `#/fichas/${ID1}/ex/${await exId(0)}`]) {
    await pagina(hash); await esperar(900);
    const v = await vazando(); if (v) throw new Error('vazando em ' + hash.slice(0, 30) + ': ' + v);
  }
  await pagina('#/ex/' + await exId(0)); await ate('document.querySelector(".ex-dock")', 'dock'); await esperar(500);
  const dock = await js(`(() => { const d = document.querySelector('.ex-dock').getBoundingClientRect(), a = document.querySelector('#abas').getBoundingClientRect(); return { baixo: d.bottom, abas: a.top, series: [...document.querySelectorAll('.serie')].every((e) => { const r = e.getBoundingClientRect(); return r.bottom <= a.top + 1 && r.top >= 0; }) }; })()`);
  if (!dock.series || dock.baixo > dock.abas + 1) throw new Error('séries do modo uma mão fora da tela em 375×667: ' + JSON.stringify(dock));
  await js("document.documentElement.style.fontSize = ''; 0"); await tamanhoTela(430, 932);
});

await passo('Tela cheia (barra de status translúcida): topo físico, nav colada embaixo e conteúdo fora da barra, em vários perfis de aparelho', async () => {
  const meta = fs.readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
  if (!meta.includes('apple-mobile-web-app-status-bar-style" content="black-translucent"') || !meta.includes('viewport-fit=cover')) throw new Error('meta da barra de status/viewport-fit');
  let scriptStandalone = null;
  const perfil = async (rot, { w, h2, telaH, top, bottom, standalone }) => {
    if (scriptStandalone) await P('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptStandalone });
    scriptStandalone = (await P('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(navigator, 'standalone', { value: ${standalone}, configurable: true })` })).identifier; // o Chrome não emula o modo app do iOS
    await P('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: 0, right: 0 } });
    await P('Emulation.setDeviceMetricsOverride', { width: w, height: h2, screenWidth: w, screenHeight: telaH, deviceScaleFactor: 2, mobile: true });
    tamanho = w + 'x' + h2;
    await alterar('(e) => { e.sessao = null; }'); await pagina('#/'); await P('Page.reload'); await ate('document.querySelector("a.card.dia")', 'Hoje (' + rot + ')'); await esperar(600);
    const m = await js(`(() => { const n = document.querySelector('#abas').getBoundingClientRect(), t = document.querySelector('#tela'), h = document.querySelector('h1').getBoundingClientRect(), l = document.querySelector('#luz').getBoundingClientRect();
      return { innerH: innerHeight, screenH: screen.height, navBase: n.bottom, navPad: parseFloat(getComputedStyle(document.querySelector('#abas')).paddingBottom) - 6, altura: document.documentElement.style.getPropertyValue('--altura-app'),
        corpo: document.body.getBoundingClientRect().height, h1Topo: h.top, luzTopo: l.top, mainTopo: t.getBoundingClientRect().top }; })()`);
    return m;
  };
  const err = (rot, m, msg) => { throw new Error(rot + ': ' + msg + ' ' + JSON.stringify(m)); };
  let m = await perfil('iPhone 15 normal', { w: 393, h2: 852, telaH: 852, top: 59, bottom: 34, standalone: true });
  if (m.altura !== '' || Math.abs(m.navBase - 852) > 1 || m.navPad < 33.5 || m.h1Topo < 59 || m.luzTopo > 0 || m.mainTopo !== 0) err('normal', m, 'layout');
  await foto('s12-hoje-safe-area');
  m = await perfil('iPhone 15 encurtado', { w: 393, h2: 793, telaH: 852, top: 59, bottom: 34, standalone: true });
  if (m.altura !== '852px' || Math.abs(m.corpo - 852) > 1 || Math.abs(m.navBase - 852) > 1 || m.navPad < 33.5 || m.h1Topo < 59 || m.luzTopo > 0) err('encurtado', m, 'layout');
  m = await perfil('iPhone SE', { w: 375, h2: 667, telaH: 667, top: 20, bottom: 0, standalone: true });
  if (m.altura !== '' || Math.abs(m.navBase - 667) > 1 || m.navPad > 0.5 || m.h1Topo < 20) err('SE', m, 'layout');
  m = await perfil('Android S22', { w: 360, h2: 780, telaH: 780, top: 0, bottom: 0, standalone: true });
  if (m.altura !== '' || Math.abs(m.navBase - 780) > 1) err('S22', m, 'layout');
  // iOS ainda com a barra `black` antiga (guardada na instalação): WebView começa abaixo da barra (safe-area de cima 0), sem espaço duplicado
  m = await perfil('barra separada (black antiga)', { w: 393, h2: 806, telaH: 852, top: 0, bottom: 34, standalone: true });
  if (m.altura !== '' || Math.abs(m.navBase - 806) > 1 || m.navPad < 33.5 || m.h1Topo > 40 || m.mainTopo !== 0) err('separada', m, 'layout');
  if (!(await js('document.querySelector("#abas").getBoundingClientRect().height')) || await js('document.querySelector("#luz").getBoundingClientRect().top') > 0) err('separada', m, 'luz/nav');
  await foto('s12-hoje-barra-separada');
  m = await perfil('navegador comum', { w: 393, h2: 660, telaH: 852, top: 0, bottom: 0, standalone: false });
  if (m.altura !== '' || Math.abs(m.navBase - 660) > 1) err('navegador', m, 'layout');
  // diagnóstico temporário em Mais > Sobre
  await pagina('#/mais'); await ate('document.querySelector("#diagnostico-tela")', 'diagnóstico');
  const d = await js('document.querySelector("#diagnostico-tela").textContent');
  if (!/innerHeight .* screen .* topo seguro .* base segura .* barra: (por baixo|separada|navegador|indefinida) · padding da nav/.test(d)) throw new Error('diagnóstico incompleto: ' + d);
  await P('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptStandalone }); await P('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
  await tamanhoTela(430, 932); await pagina('#/'); await P('Page.reload'); await ate('document.querySelector("#abas")', 'app de volta');
});

await passo('Nenhum confirm()/alert() nativo no app', async () => {
  const src = fs.readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//'));
  const achou = src.filter((l) => /\b(confirm|alert|prompt)\s*\(/.test(l.replace(/\/\/.*$/, '')));
  if (achou.length) throw new Error('ainda há: ' + achou.join(' / ').trim());
});

const falhas = resultados.filter((r) => !r[0]);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} telas ok` + (erros.length ? `, ${erros.length} erro(s) de console` : ', console limpo'));
encerrar(falhas.length ? 1 : 0);
