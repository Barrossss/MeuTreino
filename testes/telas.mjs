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
// erro fora de um passo (ex.: o app não abriu): mostra e fecha o navegador, para não sobrar processo aberto
for (const ev of ['uncaughtException', 'unhandledRejection']) process.on(ev, (e) => { console.log('  FALHOU antes dos passos: ' + (e?.message || e)); encerrar(1); });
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
const semCopias = () => js("new Promise((ok) => { const r = indexedDB.deleteDatabase('meutreino-copias'); r.onsuccess = r.onerror = r.onblocked = () => ok(0); })"); // instalação nova de verdade não tem cópia automática
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ate = async (expr, rot, ms = 10000) => { // folga para várias partes ao mesmo tempo; só pesa quando falha
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await js(`!!(${expr})`)) return; await esperar(60); }
  throw new Error('não apareceu: ' + rot);
};
// espera acabar a animação de entrada: as linhas de baixo só começam a se mexer depois (até 0,9 s), e o alvo sairia de baixo do toque entre apertar e soltar
// (só a de entrada: o anel do descanso, por exemplo, se mexe o tempo todo)
const PARADA = '!document.getAnimations().some((a) => a.playState !== "finished" && /^(surge|entra-)/.test(a.animationName || ""))';
const parado = () => ate(PARADA, 'fim da animação de entrada');
// toca no elemento (seletor CSS, com filtro opcional por texto) pelo clique real do mouse no centro dele
const POS = (sel, texto) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => !${JSON.stringify(texto)} || e.textContent.includes(${JSON.stringify(texto)})); if (!el) return null;
    el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`;
const tocar = async (sel, texto = '') => {
  await ate(PARADA, 'tela parada', 3000).catch(() => {}); // animação longa não impede o toque
  let pos = null;
  for (let i = 0; i < 40; i++) { // espera o elemento parar de se mexer (animação de entrada)
    const a = await js(POS(sel, texto)); await esperar(60); const b = await js(POS(sel, texto));
    if (a && b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5) { pos = b; break; }
  }
  if (!pos) throw new Error(`não achei para tocar: ${sel} ${texto}`);
  // confirma que o clique chegou no alvo; com o computador carregado, a tela pode mudar entre medir e tocar. Se não chegou, mede e toca de novo (até 3 vezes).
  for (let vez = 0; vez < 3; vez++) {
    await js(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => !${JSON.stringify(texto)} || e.textContent.includes(${JSON.stringify(texto)})); window.__chegou = el && !el.disabled ? 0 : 1; if (el) document.addEventListener('click', (e) => { if (el.contains(e.target) || e.target.contains(el)) window.__chegou = 1; }, { capture: true, once: true }); return 0; })()`);
    for (const type of ['mousePressed', 'mouseReleased']) await P('Input.dispatchMouseEvent', { type, x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
    await esperar(120);
    let chegou = 1; try { chegou = await js('window.__chegou ?? 1'); } catch { /* a página recarregou com o toque: chegou */ }
    if (chegou) return;
    pos = (await js(POS(sel, texto))) || pos;
  }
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
  await conferirEspaco('foto ' + nome);
  const { data } = await P('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(pastaFotos, `${nome}-${tamanho}.png`), Buffer.from(data, 'base64'));
};
const tamanhoTela = async (w, h2) => { tamanho = `${w}x${h2}`; await P('Emulation.setDeviceMetricsOverride', { width: w, height: h2, deviceScaleFactor: 2, mobile: true }); };

// Espaçamento (botões e cartões): dois visíveis com caixa (fundo, contorno ou borda) lado a lado ou um embaixo do outro precisam de pelo menos 8 px entre si.
const ESPACO_MIN = 8, colados = new Map();
const JS_COLADOS = `(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && !e.closest('[hidden],[inert],#abas,[role=tablist]') ? r : null; }; // inert = atrás da contagem em tela cheia
  const folha = [...document.querySelectorAll('.folha')].find((f) => getComputedStyle(f).visibility === 'visible'), raiz = folha || document;
  const els = [...raiz.querySelectorAll('button,a.btn,.card,.meta-batida,.lembrete')].map((e) => [e, vis(e)]).filter(([, r]) => r), achou = [];
  const caixa = (e) => { const c = getComputedStyle(e); return (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent') || c.boxShadow !== 'none' || parseFloat(c.borderTopWidth) > 0; };
  const nome = (e) => (e.id ? '#' + e.id + ' ' : '') + '"' + (e.getAttribute('aria-label') || e.textContent).trim().replace(/\\s+/g, ' ').slice(0, 40) + '"';
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const [a, ra] = els[i], [b, rb] = els[j]; if (a.contains(b) || b.contains(a) || !(caixa(a) && caixa(b))) continue;
    const dx = Math.max(rb.left - ra.right, ra.left - rb.right), dy = Math.max(rb.top - ra.bottom, ra.top - rb.bottom);
    if (!(dx < 0 && dy < 0) && ((dx < ${ESPACO_MIN - 0.3} && dy < 0) || (dy < ${ESPACO_MIN - 0.3} && dx < 0))) achou.push(nome(a) + ' e ' + nome(b) + ' (' + Math.round(Math.max(dx, dy)) + ' px)');
  }
  return achou;
})()`;
// Leitor de tela: todo botão, link e campo visível precisa de nome (texto, rótulo ligado ao campo ou aria-label) e toda imagem de alt.
const semNome = new Map();
const JS_SEM_NOME = `(() => { const vis = (e) => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; };
  const l = [...document.querySelectorAll('button,a[href],input:not([type=file]),select,textarea,summary,[role=button],[role=switch]')].filter((e) => vis(e) && !(e.getAttribute('aria-label') || [...(e.labels || [])].map((x) => x.innerText).join('') || e.textContent.trim() || '').trim());
  return [...l, ...[...document.images].filter((i) => !i.hasAttribute('alt'))].map((e) => e.outerHTML.slice(0, 100)); })()`;
const conferirNomes = async (onde) => { let l = []; try { l = await js(JS_SEM_NOME); } catch { return; } for (const t of l || []) if (!semNome.has(t)) semNome.set(t, onde + ' ' + String(await js('location.hash')).slice(0, 40)); };
// O painel de descanso sobe deslizando: mede com ele parado, senão a distância é a do meio do caminho.
const PAINEL_PARADO = '!(document.querySelector("#descanso")?.getAnimations() || []).some((a) => a.transitionProperty === "transform" && a.playState !== "finished")';
const conferirEspaco = async (onde) => { await conferirNomes(onde); try { await ate(PAINEL_PARADO, 'painel de descanso parado', 2000); } catch { /* mede assim mesmo */ } let l = []; try { l = await js(JS_COLADOS); } catch { return; } for (const t of l || []) if (!colados.has(t)) colados.set(t, onde + ' ' + String(await js('location.hash')).slice(0, 40)); };
const resultados = [];
// PARTE=1 a 12: roda só uma parte dos passos (cada parte recria os dados de que precisa). testes/telas-paralelo.mjs roda todas ao mesmo tempo.
let bloco = 1;
async function passo(nome, fn) {
  if (process.env.PARTE && process.env.PARTE !== String(bloco) && !nome.startsWith('1ª abertura: pede') && !nome.startsWith('Nenhum ')) return;
  if (process.env.SO && !nome.startsWith('1ª abertura') && !process.env.SO.split('|').some((t) => nome.includes(t))) return; // SO=texto1|texto2: roda só os passos que têm algum desses textos (mais o 1º, que cria o nome)
  const antes = erros.length;
  try { await fn(); await conferirEspaco(nome.slice(0, 50)); if (erros.length > antes) throw new Error(erros.slice(antes).join(' | ')); resultados.push([true, nome]); console.log('  ok   ' + nome); }
  catch (e) { resultados.push([false, nome, e.message]); console.log('  FALHOU ' + nome + '\n         ' + e.message);
    if (process.env.DEPURAR) console.log('         tela: ' + (await js('document.querySelector("#tela").innerText.replace(/\\s+/g, " ").slice(0, 400) + " | folha: " + document.querySelector("#folha").innerText.replace(/\\s+/g, " ").slice(0, 200) + " | " + location.hash').catch(() => '?'))); }
}
const base = `http://127.0.0.1:${porta}/`;
const pagina = (hash = '') => js(`location.hash = ${JSON.stringify(hash)}; 0`);
const tem = (sel, txt = '') => `[...document.querySelectorAll(${JSON.stringify(sel)})].some((e) => e.textContent.includes(${JSON.stringify(txt)}))`;

console.log(`Testes de tela (${path.basename(exe)}) em ${base}`);
await P('Page.navigate', { url: base });
await ate('document.querySelector("#nome")', 'tela do nome', 30000); // com várias partes ao mesmo tempo, a 1ª abertura demora mais

await passo('1ª abertura: pede o nome e bloqueia as abas', async () => {
  if (await js('getComputedStyle(document.querySelector("#abas")).display') !== 'none') throw new Error('abas visíveis sem nome');
  await digitar('#nome', 'Teste');
  await tocar('button', 'Continuar');
  // 0.14.0: depois do nome, na 1ª abertura, escolhe a ficha (as abas continuam escondidas)
  await ate(tem('h1', 'Qual ficha'), 'tela da escolha da ficha'); await foto('s15-escolha-ficha');
  if (await js('getComputedStyle(document.querySelector("#abas")).display') !== 'none') throw new Error('abas visíveis antes de escolher a ficha');
  if (!await js(tem('#ficha-feminina', 'Ficha feminina') + ' && ' + tem('#ficha-masculina', 'Ficha masculina'))) throw new Error('faltam as duas opções');
  if (await js('document.querySelectorAll("#ficha-feminina .mini-anim img, #ficha-masculina .mini-anim img").length') !== 2) throw new Error('faltam as miniaturas');
  for (const [w, h2] of [[375, 667], [390, 844], [430, 932]]) { // 0.14.1: a miniatura nunca passa da borda do card
    await tamanhoTela(w, h2); await esperar(300);
    const fora = await js('[...document.querySelectorAll(".ficha-op")].some((c) => { const r = c.getBoundingClientRect(), m = c.querySelector(".mini-anim").getBoundingClientRect(), i = c.querySelector(".mini-anim img").getBoundingClientRect(); return m.top < r.top || m.bottom > r.bottom || i.top < r.top - 0.5 || i.bottom > r.bottom + 0.5 || i.left < r.left || i.right > r.right; })');
    if (fora) throw new Error('miniatura passa da borda do card em ' + w + 'x' + h2);
    await foto('s15b-escolha-ficha');
  }
  await tamanhoTela(430, 932);
  if (await js('JSON.parse(localStorage.getItem("meutreino:v1")).config.ficha') !== null) throw new Error('ficha deveria estar sem escolha (null)');
  await tocar('#ficha-feminina');
  await ate(tem('h1', 'Teste'), 'saudação com o nome');
  if (await js('JSON.parse(localStorage.getItem("meutreino:v1")).config.ficha') !== 'feminina') throw new Error('não gravou a ficha feminina');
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
  await pagina('#/ex/x'); await pagina('#/dia/dia-1'); await ate('document.querySelector("a.ex-link")', 'dia'); await pagina('#/ex/' + await js('JSON.parse(localStorage.getItem("meutreino:v1")).treinos[0].exercicios[0].id')); await ate('document.querySelector("#carga")', 'exercício');
  if (await js('document.querySelector("#nova-versao").offsetHeight') !== 0) throw new Error('a faixa não deveria apertar a tela do exercício'); await pagina('#/'); await esperar(300); if (await js('!!document.querySelector("#folha.aberta")')) { await tocar('#folha button', 'Sair'); await ate('!document.querySelector("#folha.aberta")', 'saiu do treino'); }
  await ate('document.querySelector("#nova-versao").offsetHeight > 0', 'faixa de volta fora do exercício');
  await esperar(1500);
  if (await js('window.__marca') !== 1) throw new Error('recarregou sozinho antes do toque');
  await tocar('#nova-versao');
  await ate('window.__marca === undefined', 'recarregou depois do toque', 10000);
  await ate('document.querySelector("#tela").children.length', 'app de volta');
  await ate('!document.querySelector("#aviso").hidden && document.querySelector("#aviso").textContent.includes("Atualizado para 0.34.0. Seus dados estão salvos.")', 'aviso discreto de atualização', 8000); await foto('aviso-atualizado');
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
  await js(`localStorage.removeItem('${COPIA}'); localStorage.setItem('meutreino:v1', '{lixo2'); 0`); await semCopias(); await P('Page.reload');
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
await passo('Fonte maior (iPhone com texto grande): exercício sem cortar e com todas as séries visíveis', async () => {
  const prepara = (n) => js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); const t = e.treinos[0]; t.exercicios[0].series = ${n};
    // o caso mais apertado: com anotação e com "Última vez" + sugestão
    const x0 = t.exercicios[0]; x0.nota = 'banco 3'; x0.carga = 40; e.historico = [...e.historico.filter((r) => r.id !== 'apertado'), { id: 'apertado', data: '2026-12-16', concluidoEm: '2099-01-01T10:00:00.000Z', treinoId: t.id, treinoNome: t.nome, exercicios: [{ exId: x0.id, nome: x0.nome, carga: 40, seriesFeitas: 4, seriesTotal: 4, reps: '10-12' }] }];
    e.sessao = { treinoId: t.id, data: '2026-12-17', iniciadoEm: new Date().toISOString(), feitas: Object.fromEntries(t.exercicios.map((x) => [x.id, Array(x.series).fill(false)])), cargas: {} };
    e.sessao.feitas[t.exercicios[0].id][0] = true; localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()`);
  for (const [w, h2] of [[430, 932], [375, 667]]) {
    await tamanhoTela(w, h2);
    for (const n of [4, 5, 6]) {
      await prepara(n); await P('Page.reload'); await ate('document.querySelector("#abas")', 'app');
      for (const px of [17, 26]) {
        await js(`document.documentElement.style.fontSize = '${px}px'; 0`);
        await pagina('#/ex/' + await js('JSON.parse(localStorage.getItem("meutreino:v1")).treinos[0].exercicios[0].id')); await ate('document.querySelector("#carga")', 'exercício');
        await parado();
        if (n === 4) {
          await js('document.querySelector("#tela").scrollTop = 0; 0');
          const livre = await js('(() => { const b = document.querySelector(".ex-descanso").getBoundingClientRect().top; return [...document.querySelectorAll("#tela .serie")].every((e) => e.getBoundingClientRect().bottom <= b + 1); })()');
          if (!await js('!!document.querySelector(".ex-nota") && !!document.querySelector(".ex-ultima")')) throw new Error('o caso apertado deveria ter anotação e última vez');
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
  await js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); delete e.treinos[0].exercicios[0].nota; e.historico = e.historico.filter((r) => r.id !== 'apertado'); localStorage.setItem('meutreino:v1', JSON.stringify(e)); })()`);
  await tamanhoTela(430, 932);
});
// ===================== Sprint 12 (0.12.0) =====================
const LS = 'meutreino:v1';
const alterar = (corpo) => js(`(() => { const e = JSON.parse(localStorage.getItem('${LS}')); (${corpo})(e); localStorage.setItem('${LS}', JSON.stringify(e)); return 0; })()`);
const recarregar = async () => { await js('delete document.documentElement.dataset.app; 0'); await P('Page.reload'); await ate('document.documentElement?.dataset.app === "ok"', 'app aberto', 20000); }; // o #abas já vem no HTML: não prova que o app abriu
const estadoLS = () => js(`JSON.parse(localStorage.getItem('${LS}'))`);
const folhaFechada = async () => { await ate('!document.querySelector("#folha.aberta")', 'folha fechou'); await esperar(450); };
const ID1 = 'dia-1';
const exId = (i, dia = 0) => js(`JSON.parse(localStorage.getItem('${LS}')).treinos[${dia}].exercicios[${i}].id`);
const avisoTexto = () => js('document.querySelector("#aviso").hidden ? "" : document.querySelector("#aviso").textContent');
const limparAviso = () => js('document.querySelector("#aviso").hidden = true; 0');
const base0 = (e) => { e.sessao = null; delete e.pausas; delete e.cardio; if (e.config.ficha === null) e.config.ficha = 'feminina'; /* depois de "Apagar tudo" o app voltaria a perguntar a ficha */ e.config.som = true; e.config.umaMao = false; e.treinos.forEach((t) => t.exercicios.forEach((x) => { x.superserie = false; x.aquecimento = 0; x.tipo = 'reps'; x.tempo = null; })); };

bloco = 4;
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
  await tocar('#descanso .pular'); await tocar('#descanso .pular'); // o descanso continua depois de reabrir (0.29.0): pula antes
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
bloco = 6;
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
  await ate('!document.querySelector("#importar-corpo").innerText.includes("Lendo o link")', 'link lido');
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
    await pagina(hash); await esperar(400); await parado(); // no meio da animação de entrada tudo está fora do lugar
    const v = await vazando(); if (v) throw new Error('vazando em ' + hash.slice(0, 30) + ': ' + v);
  }
  await pagina('#/ex/' + await exId(0)); await ate('document.querySelector(".ex-dock")', 'dock'); await esperar(500);
  const dock = await js(`(() => { const d = document.querySelector('.ex-dock').getBoundingClientRect(), a = document.querySelector('#abas').getBoundingClientRect(); return { baixo: d.bottom, abas: a.top, series: [...document.querySelectorAll('.serie')].every((e) => { const r = e.getBoundingClientRect(); return r.bottom <= a.top + 1 && r.top >= 0; }) }; })()`);
  if (!dock.series || dock.baixo > dock.abas + 1) throw new Error('séries do modo uma mão fora da tela em 375×667: ' + JSON.stringify(dock));
  await js("document.documentElement.style.fontSize = ''; 0"); await tamanhoTela(430, 932);
});

await passo('Barra de status black (0.12.2, igual à 0.11.1): nav colada embaixo e conteúdo fora da barra, em vários perfis de aparelho', async () => {
  const meta = fs.readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
  if (!meta.includes('apple-mobile-web-app-status-bar-style" content="black"')) throw new Error('meta da barra de status deve ser black (0.12.2)');
  let scriptStandalone = null;
  const perfil = async (rot, { w, h2, telaH, top, bottom, standalone }) => {
    if (scriptStandalone) await P('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptStandalone });
    scriptStandalone = (await P('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(navigator, 'standalone', { value: ${standalone}, configurable: true })` })).identifier; // o Chrome não emula o modo app do iOS
    await P('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: 0, right: 0 } });
    await P('Emulation.setDeviceMetricsOverride', { width: w, height: h2, screenWidth: w, screenHeight: telaH, deviceScaleFactor: 2, mobile: true });
    tamanho = w + 'x' + h2;
    await alterar('(e) => { e.sessao = null; }'); await pagina('#/'); await P('Page.reload'); await ate('document.querySelector("a.card.dia")', 'Hoje (' + rot + ')'); await esperar(600);
    const m = await js(`(() => { const n = document.querySelector('#abas').getBoundingClientRect(), t = document.querySelector('#tela'), h = document.querySelector('h1').getBoundingClientRect();
      return { innerH: innerHeight, screenH: screen.height, navBase: n.bottom, navPad: parseFloat(getComputedStyle(document.querySelector('#abas')).paddingBottom) - 6,
        corpo: document.body.getBoundingClientRect().height, h1Topo: h.top, mainTopo: t.getBoundingClientRect().top }; })()`);
    return m;
  };
  const err = (rot, m, msg) => { throw new Error(rot + ': ' + msg + ' ' + JSON.stringify(m)); };
  let m = await perfil('iPhone 15 normal', { w: 393, h2: 852, telaH: 852, top: 59, bottom: 34, standalone: true });
  if (Math.abs(m.navBase - 852) > 1 || m.navPad < 33.5 || m.h1Topo < 59 || m.mainTopo !== 0) err('normal', m, 'layout');
  await foto('s12-hoje-safe-area');
  m = await perfil('iPhone 15 encurtado', { w: 393, h2: 793, telaH: 852, top: 59, bottom: 34, standalone: true });
  if (Math.abs(m.navBase - 793) > 1 || m.navPad < 33.5 || m.h1Topo < 59) err('encurtado', m, 'layout (0.12.2: WebView deslocado, nav reserva a base segura)');
  m = await perfil('iPhone SE', { w: 375, h2: 667, telaH: 667, top: 20, bottom: 0, standalone: true });
  if (Math.abs(m.navBase - 667) > 1 || m.navPad > 0.5 || m.h1Topo < 20) err('SE', m, 'layout');
  m = await perfil('Android S22', { w: 360, h2: 780, telaH: 780, top: 0, bottom: 0, standalone: true });
  if (Math.abs(m.navBase - 780) > 1) err('S22', m, 'layout');
  // iOS ainda com a barra `black` antiga (guardada na instalação): WebView começa abaixo da barra (safe-area de cima 0), sem espaço duplicado
  m = await perfil('barra separada (black antiga)', { w: 393, h2: 806, telaH: 852, top: 0, bottom: 34, standalone: true });
  if (Math.abs(m.navBase - 806) > 1 || m.navPad < 33.5 || m.h1Topo > 40 || m.mainTopo !== 0) err('separada', m, 'layout');
  if (!(await js('document.querySelector("#abas").getBoundingClientRect().height'))) err('separada', m, 'nav');
  await foto('s12-hoje-barra-separada');
  m = await perfil('navegador comum', { w: 393, h2: 660, telaH: 852, top: 0, bottom: 0, standalone: false });
  if (Math.abs(m.navBase - 660) > 1) err('navegador', m, 'layout');
  // o diagnóstico temporário "Tela: …" saiu de Mais > Sobre (0.13.0)
  await pagina('#/mais'); await ate(tem('h1', 'Mais'), 'mais');
  if (await js('!!document.querySelector("#diagnostico-tela") || document.querySelector("#tela").innerText.includes("Tela: ")')) throw new Error('a linha de diagnóstico "Tela: …" ainda aparece em Mais > Sobre');
  await P('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptStandalone }); await P('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
  await tamanhoTela(430, 932); await pagina('#/'); await P('Page.reload'); await ate('document.querySelector("#abas")', 'app de volta');
});

await passo('Hoje sem brilho no topo (0.12.4): a 1ª linha de pixels do main é #000, contínua com a barra de status', async () => {
  await tamanhoTela(393, 852); await alterar('(e) => { e.sessao = null; }'); await pagina('#/'); await P('Page.reload');
  await ate('document.querySelector("a.card.dia")', 'Hoje'); await esperar(600);
  if (await js('document.querySelector("#tela").classList.contains("com-brilho")')) throw new Error('Hoje ainda tem o brilho do topo (#tela.com-brilho)');
  await js('scrollTo(0, 0); 0');
  await foto('s12-hoje-topo-preto');
  const { data } = await P('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 393, height: 1, scale: 1 } });
  const png = Buffer.from(data, 'base64'); const zlib = await import('node:zlib');
  let pos = 8, w = 0, bpp = 4; const idat = [];
  while (pos < png.length) {
    const n = png.readUInt32BE(pos), tipo = png.toString('latin1', pos + 4, pos + 8);
    if (tipo === 'IHDR') { w = png.readUInt32BE(pos + 8); bpp = png[pos + 17] === 6 ? 4 : 3; if (png[pos + 16] !== 8 || ![2, 6].includes(png[pos + 17])) throw new Error('PNG inesperado'); }
    if (tipo === 'IDAT') idat.push(png.subarray(pos + 8, pos + 8 + n));
    pos += 12 + n;
  }
  const lin = zlib.inflateSync(Buffer.concat(idat)); const filtro = lin[0]; const px = Buffer.from(lin.subarray(1, 1 + w * bpp));
  if (filtro === 1 || filtro === 3 || filtro === 4) for (let i = bpp; i < px.length; i++) px[i] = (px[i] + (filtro === 3 ? px[i - bpp] >> 1 : px[i - bpp])) & 255; // 1 linha só: o pixel de cima vale 0
  let max = 0; for (let i = 0; i < px.length; i++) if (i % bpp < 3) max = Math.max(max, px[i]);
  if (max > 2) throw new Error('1ª linha do main não é preta (maior canal ' + max + '/255): degrau com a barra de status');
  await tamanhoTela(430, 932);
});

// ===================== Sprint 14 (0.13.0): dados seguros, histórico editável, meta e peso =====================
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diasAtras = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
const HOJE = iso(new Date());
const segundaDaSemana = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
const diaDaSemana = (n) => { const d = segundaDaSemana(); d.setDate(d.getDate() + n); return iso(d); }; // 0 = segunda
const registro = (id, data, carga = 40, hora = '10') => `{ id: '${id}', data: '${data}', treinoId: 'dia-1', treinoNome: 'Dia 1', iniciadoEm: '${data}T${hora}:00:00.000Z', concluidoEm: '${data}T${hora}:50:00.000Z',
  exercicios: [{ exId: e.treinos[0].exercicios[0].id, nome: 'Leg press 45°', carga: ${carga}, seriesFeitas: 3, seriesTotal: 3, reps: '10-12' }, { exId: e.treinos[0].exercicios[1].id, nome: 'Cadeira extensora', carga: 30, seriesFeitas: 3, seriesTotal: 3, reps: '10-12' }] }`;
const seed = (historico, extra = '') => alterar(`(e) => { (${base0})(e); e.nome = 'Ana'; e.config.metaSemanal = 3; e.peso = []; e.historico = [${historico.join(',')}]; ${extra} }`);
const limparChaves = () => js(`['meutreino:ultimo-backup', 'meutreino:ultimo-backup-em', 'meutreino:cartao-backup-dispensado'].forEach((k) => localStorage.removeItem(k)); 0`);
const definirSelect = (sel, v) => js(`(() => { const c = document.querySelector(${JSON.stringify(sel)}); c.value = ${JSON.stringify(String(v))}; c.dispatchEvent(new Event('change', { bubbles: true })); return c.value; })()`);
const definirData = (sel, v) => js(`(() => { const c = document.querySelector(${JSON.stringify(sel)}); c.value = ${JSON.stringify(v)}; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); return c.value; })()`);
const arqBackup = (nome, objeto) => { const caminho = path.join(perfil, nome); fs.writeFileSync(caminho, JSON.stringify(objeto)); return caminho; };
const anexarArquivo = async (caminho) => { const { root } = await P('DOM.getDocument'); const { nodeId } = await P('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]' }); await P('DOM.setFileInputFiles', { nodeId, files: [caminho] }); };
const mockCompartilhar = (modo) => js(`(() => { window.__compart14 = null; window.__baixou14 = null;
  ${modo === 'sem' ? "Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });" : "Object.defineProperty(navigator, 'canShare', { value: (d) => !!d.files?.length, configurable: true });"}
  navigator.share = async (d) => { if ('${modo}' === 'cancela') { const e = new Error('cancelado'); e.name = 'AbortError'; throw e; } if ('${modo}' === 'erro') throw new Error('falhou'); window.__compart14 = d.files[0]; };
  if (!window.__origCriar) { window.__origCriar = URL.createObjectURL.bind(URL); window.__blobs14 = []; URL.createObjectURL = (b) => { window.__blobs14.push(b); return window.__origCriar(b); }; }
  HTMLAnchorElement.prototype.click = function () { window.__baixou14 = { nome: this.download, tipo: window.__blobs14.at(-1)?.type }; };
  return 0; })()`);
const chaveBackup = () => js(`localStorage.getItem('meutreino:ultimo-backup')`);

bloco = 2;
await passo('Mais: "Salvar backup" abre a folha do iPhone com o arquivo datado; cancelar não conta; sem suporte baixa; erro da folha também baixa', async () => {
  await seed([registro('b1', diasAtras(2))]); await limparChaves(); await recarregar();
  await pagina('#/mais'); await ate(tem('h1', 'Mais'), 'mais'); await ate('document.querySelector("#salvar-backup")', 'botão Salvar backup');
  if (await js('document.querySelector("#salvar-backup").textContent') !== 'Salvar backup') throw new Error('o botão deveria se chamar "Salvar backup"');
  if (!(await js('document.querySelector("#tela").innerText')).includes('Salvar em Arquivos')) throw new Error('falta a dica do iCloud/Arquivos');
  await foto('s14-mais-salvar-backup');
  await mockCompartilhar('cancela'); await tocar('#salvar-backup'); await esperar(400);
  if (await chaveBackup()) throw new Error('cancelar a folha não pode contar como backup');
  await mockCompartilhar('arquivo'); await tocar('#salvar-backup'); await ate('window.__compart14', 'compartilhou o arquivo');
  const arq = await js('({ nome: window.__compart14.name, tipo: window.__compart14.type })');
  if (arq.nome !== `meutreino-backup-${HOJE}.json` || arq.tipo !== 'application/json') throw new Error('arquivo estranho: ' + JSON.stringify(arq));
  const conteudo = JSON.parse(await js('window.__compart14.text()'));
  if (conteudo.app !== 'MeuTreino' || conteudo.versao !== 3 || conteudo.historico.length !== 1 || !Array.isArray(conteudo.peso) || conteudo.config.metaSemanal !== 3) throw new Error('conteúdo do backup: ' + JSON.stringify(conteudo).slice(0, 200));
  if (await chaveBackup() !== HOJE) throw new Error('data do backup não gravada');
  if (!await js('!!localStorage.getItem("meutreino:ultimo-backup-em")')) throw new Error('instante do backup não gravado');
  await ate('document.querySelector("#ultimo-backup").textContent.includes("Último backup")', 'mostra o último backup');
  await limparChaves(); await mockCompartilhar('sem'); await tocar('#salvar-backup'); await ate('window.__baixou14', 'baixou');
  if (await js('window.__baixou14.nome') !== `meutreino-backup-${HOJE}.json` || await chaveBackup() !== HOJE) throw new Error('download sem nome datado ou sem registrar');
  await limparChaves(); await mockCompartilhar('erro'); await tocar('#salvar-backup'); await ate('window.__baixou14', 'erro da folha cai no download');
  if (await chaveBackup() !== HOJE) throw new Error('download depois do erro não registrou');
});

await passo('Lembrete semanal: só com mais de 7 dias E histórico novo; cartão em Hoje, "Salvar agora" e dispensar por 3 dias', async () => {
  await seed([registro('c1', diasAtras(3))]); await limparChaves();
  await js(`localStorage.setItem('meutreino:ultimo-backup', '${diasAtras(8)}')`); await recarregar();
  await pagina('#/'); await ate('document.querySelector("#cartao-backup")', 'cartão de backup em Hoje');
  const t = await js('document.querySelector("#cartao-backup").innerText');
  if (!t.includes('Faz 8 dias sem backup') || !t.includes('Salvar agora')) throw new Error('texto do cartão: ' + t);
  const pos = await js('(() => { const c = document.querySelector("#cartao-backup"), l = document.querySelectorAll("a.card.dia"); return { fixo: getComputedStyle(c).position, depois: c.getBoundingClientRect().top > l[l.length - 1].getBoundingClientRect().bottom - 1, alvo: [...c.querySelectorAll("button")].map((b) => Math.round(b.getBoundingClientRect().height)) }; })()');
  if (pos.fixo === 'fixed' || !pos.depois || pos.alvo.some((h2) => h2 < 36)) throw new Error('cartão fora do fim do fluxo ou com botão pequeno: ' + JSON.stringify(pos));
  await js('document.querySelector("#cartao-backup").scrollIntoView({ block: "center" }); 0'); await foto('s14-hoje-cartao-backup');
  await pagina('#/mais'); await ate('document.querySelector("#lembrete-backup")', 'aviso em Mais');
  if (!(await js('document.querySelector("#lembrete-backup").innerText')).includes('Faz 8 dias sem backup')) throw new Error('aviso em Mais sem os dias');
  // dispensar: some por 3 dias (hoje, +1, +2) e volta no 3º dia
  await pagina('#/'); await ate('document.querySelector("#cartao-dispensar")', 'botão dispensar'); await tocar('#cartao-dispensar');
  await ate('!document.querySelector("#cartao-backup")', 'cartão sumiu'); if (await js("localStorage.getItem('meutreino:cartao-backup-dispensado')") !== HOJE) throw new Error('dispensa não gravada');
  await recarregar(); await pagina('#/'); await ate('document.querySelector("a.card.dia")', 'Hoje'); if (await js('!!document.querySelector("#cartao-backup")')) throw new Error('cartão voltou antes dos 3 dias');
  await js(`localStorage.setItem('meutreino:cartao-backup-dispensado', '${diasAtras(2)}')`); await recarregar(); await pagina('#/'); await ate('document.querySelector("a.card.dia")', 'Hoje');
  if (await js('!!document.querySelector("#cartao-backup")')) throw new Error('2 dias depois ainda deveria estar escondido');
  await js(`localStorage.setItem('meutreino:cartao-backup-dispensado', '${diasAtras(3)}')`); await recarregar(); await pagina('#/'); await ate('document.querySelector("#cartao-backup")', 'voltou no 3º dia');
  // Salvar agora faz o backup e o cartão some
  await mockCompartilhar('arquivo'); await tocar('#cartao-salvar'); await ate('window.__compart14', 'salvou pelo cartão'); await ate('!document.querySelector("#cartao-backup")', 'cartão some depois do backup');
  // regras: backup recente, ou antigo sem histórico novo, não incomoda
  await js(`localStorage.setItem('meutreino:ultimo-backup', '${diasAtras(5)}'); localStorage.removeItem('meutreino:cartao-backup-dispensado'); 0`); await recarregar(); await pagina('#/mais'); await ate(tem('h1', 'Mais'), 'mais');
  if (await js('!!document.querySelector("#lembrete-backup")')) throw new Error('aviso com backup de 5 dias');
  await js(`localStorage.setItem('meutreino:ultimo-backup', '${diasAtras(20)}'); localStorage.setItem('meutreino:ultimo-backup-em', new Date(Date.now() - 20 * 864e5).toISOString()); 0`);
  await alterar(`(e) => { e.historico = [{ ...e.historico[0], data: '${diasAtras(40)}', concluidoEm: '${diasAtras(40)}T10:00:00.000Z' }]; }`); await recarregar(); await pagina('#/mais'); await ate(tem('h1', 'Mais'), 'mais');
  if (await js('!!document.querySelector("#lembrete-backup")')) throw new Error('aviso de backup antigo sem histórico novo');
  await alterar(`(e) => { e.historico = [{ ...e.historico[0], editadoEm: new Date().toISOString() }]; }`); await recarregar(); await pagina('#/mais'); await ate('document.querySelector("#lembrete-backup")', 'registro editado depois do backup conta como novo');
});

await passo('Resumo: "Salvar backup" como ação secundária só se o último backup passou de 7 dias; consultando o histórico não aparece', async () => {
  await seed([registro('r1', HOJE)]); await limparChaves(); await recarregar();
  await pagina('#/resumo/r1'); await ate('document.querySelector("#compartilhar-treino")', 'resumo');
  const principal = await js('[...document.querySelectorAll("#tela button, #tela a.btn")].filter((b) => getComputedStyle(b).backgroundColor === "rgb(247, 148, 67)").map((b) => b.textContent)');
  if (principal.length !== 1 || principal[0] !== 'Voltar ao início') throw new Error('um botão principal laranja por tela: ' + principal);
  await ate('document.querySelector("#resumo-backup")', 'Salvar backup no resumo');
  await mockCompartilhar('arquivo'); await tocar('#resumo-backup'); await ate('window.__compart14', 'salvou'); await ate('!document.querySelector("#resumo-backup")', 'botão some depois de salvar');
  await recarregar(); await pagina('#/resumo/r1'); await ate('document.querySelector("#compartilhar-treino")', 'resumo de novo');
  if (await js('!!document.querySelector("#resumo-backup")')) throw new Error('backup de hoje: não deveria oferecer');
  await js(`localStorage.setItem('meutreino:ultimo-backup', '${diasAtras(8)}')`); await recarregar(); await pagina('#/resumo/r1'); await ate('document.querySelector("#resumo-backup")', 'backup de 8 dias: oferece');
});

await passo('Tela do nome (instalação nova): "Já usava o app? Restaurar um backup" importa o arquivo e abre com os dados', async () => {
  await alterar(`(e) => { (${base0})(e); e.nome = null; e.historico = []; }`); await recarregar().catch(() => {}); await ate('document.querySelector("#nome")', 'tela do nome');
  if (!(await js('document.querySelector("#restaurar-backup")?.textContent')).includes('Já usava o app? Restaurar um backup')) throw new Error('link de restaurar ausente na tela do nome');
  await foto('s14-nome-restaurar-backup');
  const base1 = await estadoLS(); base1.app = 'MeuTreino'; base1.nome = 'Restaurada'; base1.config.metaSemanal = 4; base1.peso = [{ id: 'p1', data: diasAtras(3), kg: 70.5 }];
  base1.historico = [{ id: 'z1', data: diasAtras(4), treinoId: base1.treinos[0].id, treinoNome: 'Dia 1', concluidoEm: diasAtras(4) + 'T10:00:00.000Z', exercicios: [{ nome: 'Leg press 45°', carga: 80, seriesFeitas: 3, seriesTotal: 3, reps: '10' }] }];
  const caminho = arqBackup('restaurar.json', base1);
  await anexarArquivo(caminho); await ate('document.querySelector("#folha.aberta")', 'confirmação');
  if (!(await js('document.querySelector("#folha").innerText')).includes('Vai carregar o backup')) throw new Error('texto da confirmação na abertura vazia');
  await tocar('#folha button', 'Cancelar'); await folhaFechada(); if (await js('!document.querySelector("#nome")')) throw new Error('cancelar deveria ficar na tela do nome');
  await anexarArquivo(caminho); await ate('document.querySelector("#folha.aberta")', 'confirmação de novo'); await tocar('#folha button', 'Restaurar');
  await ate(tem('h1', 'Restaurada'), 'abriu em Hoje com o nome do backup'); await folhaFechada();
  const e = await estadoLS(); if (e.historico.length !== 1 || e.peso.length !== 1 || e.config.metaSemanal !== 4 || e.versao !== 3) throw new Error('dados do backup não vieram: ' + JSON.stringify(e).slice(0, 200));
  // arquivo inválido: mensagem clara, nada muda
  await alterar(`(e) => { e.nome = null; e.historico = []; e.peso = []; }`); await recarregar(); await ate('document.querySelector("#nome")', 'nome de novo');
  await anexarArquivo(arqBackup('ruim.json', { app: 'Outro' })); await ate('document.querySelector("#msg-restaurar").textContent.includes("não é um backup")', 'mensagem de arquivo inválido');
  // com histórico, o link não aparece (não é instalação nova)
  await alterar(`(e) => { e.nome = null; e.historico = [${registro('q1', diasAtras(1))}]; }`); await recarregar(); await ate('document.querySelector("#nome")', 'nome com histórico');
  if (await js('!!document.querySelector("#restaurar-backup")')) throw new Error('link de restaurar não deveria aparecer com histórico');
});

await passo('Importar de Mais guarda antes uma cópia do que estava no app (e dá para restaurar)', async () => {
  await seed([registro('i1', diasAtras(2)), registro('i2', diasAtras(5))]); await js(`localStorage.removeItem('${COPIA}'); 0`); await recarregar();
  await pagina('#/mais'); await ate(tem('h1', 'Mais'), 'mais');
  const novo = await estadoLS(); novo.app = 'MeuTreino'; novo.nome = 'Outra pessoa'; novo.historico = [];
  await anexarArquivo(arqBackup('trocar.json', novo)); await ate('document.querySelector("#folha.aberta")', 'confirmação'); await tocar('#folha button', 'Importar');
  await ate(`JSON.parse(localStorage.getItem('${LS}')).nome === 'Outra pessoa'`, 'importou'); await folhaFechada();
  const c = await js(`JSON.parse(localStorage.getItem('${COPIA}'))`);
  if (!c || c.motivo !== 'importar' || c.conferida !== true || JSON.parse(c.dados).historico.length !== 2) throw new Error('cópia de antes de importar não guardada: ' + JSON.stringify(c).slice(0, 150));
  await pagina('#/mais'); await ate('document.querySelector("#restaurar-copia")', 'botão restaurar');
  if (!(await js('document.querySelector("#restaurar-copia").textContent')).includes('antes de importar o backup')) throw new Error('rótulo do restaurar');
  await tocar('#restaurar-copia'); await ate('document.querySelector("#folha.aberta")', 'confirma'); await tocar('#folha button', 'Restaurar'); await ate(`JSON.parse(localStorage.getItem('${LS}')).historico.length === 2`, 'dados de volta'); await folhaFechada();
});

await passo('Histórico editável: detalhe com Editar, mudar data/carga/séries, recalcula volume e gráfico; apagar com confirmação na folha', async () => {
  await seed([registro('h3', diasAtras(1), 45), registro('h2', diasAtras(8), 42.5), registro('h1', diasAtras(15), 40)]); await recarregar();
  await pagina('#/historico'); await ate('document.querySelector("a.reg-link")', 'histórico'); await ate('document.querySelector("#adicionar-passado")', 'botão adicionar passado');
  if (await js('document.querySelectorAll("a.reg-link").length') !== 3) throw new Error('3 registros esperados');
  await tocar('a.reg-link'); await ate('document.querySelector("#editar-treino")', 'detalhe com Editar');
  if (!await js('!!document.querySelector("#apagar-treino") && !document.body.innerText.includes("Voltar ao início")')) throw new Error('detalhe do histórico: Editar e Apagar, sem "Voltar ao início"');
  const principal = await js('[...document.querySelectorAll("#tela button, #tela a.btn")].filter((b) => getComputedStyle(b).backgroundColor === "rgb(247, 148, 67)").map((b) => b.textContent)');
  if (principal.length !== 1) throw new Error('um botão principal laranja por tela: ' + principal);
  await foto('s14-historico-detalhe');
  await tocar('#editar-treino'); await ate('document.querySelector("#salvar-edicao")', 'tela de edição');
  await foto('s14-historico-editar');
  await definirData('#data-treino', diasAtras(2)); await definirSelect('#carga-0', 50); await definirSelect('#series-1', 2);
  await tocar('#salvar-edicao'); await ate('document.querySelector("#editar-treino")', 'voltou ao detalhe');
  const dep = (await estadoLS()).historico.find((r) => r.id === 'h3');
  if (dep.data !== diasAtras(2) || dep.exercicios[0].carga !== 50 || dep.exercicios[1].seriesFeitas !== 2 || !dep.editadoEm) throw new Error('edição não salva: ' + JSON.stringify(dep));
  if (dep.concluidoEm.slice(0, 10) !== diasAtras(2)) throw new Error('conclusão não acompanhou a data: ' + dep.concluidoEm);
  const vol = 50 * 3 * 12 + 30 * 2 * 12, volTxt = String(vol).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (!(await js('document.querySelector(".dados").innerText')).includes(volTxt)) throw new Error('volume não recalculou (esperava ' + vol + '): ' + await js('document.querySelector(".dados").innerText'));
  if (!await js('document.body.innerText.includes("Novo recorde")')) throw new Error('recorde (50 kg > 42,5) não recalculou');
  await pagina('#/evolucao/' + encodeURIComponent('Leg press 45°')); await ate('document.querySelector("svg.graf")', 'gráfico');
  if (!(await js('document.querySelector("#tela").innerText')).includes('50 kg')) throw new Error('gráfico não reflete a carga editada');
  // datas inválidas e treino sem séries
  await pagina('#/editar/h3'); await ate('document.querySelector("#salvar-edicao")', 'editar de novo');
  await definirData('#data-treino', ''); await tocar('#salvar-edicao'); await ate('document.querySelector("#erro-edicao").textContent.includes("data válida")', 'erro de data vazia');
  await definirData('#data-treino', diasAtras(-2)); await tocar('#salvar-edicao'); await ate('document.querySelector("#erro-edicao").textContent.length > 0', 'erro de data no futuro');
  await definirData('#data-treino', diasAtras(2)); await definirSelect('#series-0', 0); await definirSelect('#series-1', 0); await tocar('#salvar-edicao'); await ate('document.querySelector("#erro-edicao").textContent.includes("ao menos uma série")', 'erro sem séries');
  // apagar: cancelar mantém, confirmar remove
  await pagina('#/historico'); await ate('document.querySelector("a.reg-link")', 'histórico'); await tocar('a.reg-link'); await ate('document.querySelector("#apagar-treino")', 'detalhe pelo histórico'); await tocar('#apagar-treino'); await ate('document.querySelector("#folha.aberta")', 'folha de apagar');
  await tocar('#folha button', 'Cancelar'); await folhaFechada(); if ((await estadoLS()).historico.length !== 3) throw new Error('cancelar apagou');
  await tocar('#apagar-treino'); await ate('document.querySelector("#folha.aberta")', 'folha de novo'); await tocar('#folha button', 'Apagar');
  await ate(`JSON.parse(localStorage.getItem('${LS}')).historico.length === 2`, 'apagou'); await ate('document.querySelector("a.reg-link")', 'voltou ao histórico'); await folhaFechada();
});

await passo('Adicionar treino passado: escolhe o dia e a data, marca séries e cargas, entra no histórico na data certa, sem mexer na ficha', async () => {
  await seed([registro('p1', diasAtras(1), 45)]); await recarregar();
  await pagina('#/historico'); await ate('document.querySelector("#adicionar-passado")', 'botão'); await tocar('#adicionar-passado'); await ate('document.querySelector("#salvar-passado")', 'tela de treino passado');
  const n0 = await js('document.querySelectorAll("#lista-passado .ex-edicao").length'); const e0 = await estadoLS();
  if (n0 !== e0.treinos[0].exercicios.length) throw new Error('uma linha por exercício do dia esperada: ' + n0);
  await definirSelect('#dia-passado', e0.treinos[1].id); await ate(`document.querySelectorAll("#lista-passado .ex-edicao").length === ${e0.treinos[1].exercicios.length}`, 'trocou a lista ao trocar o dia');
  await definirSelect('#dia-passado', e0.treinos[0].id); await ate(`document.querySelectorAll("#lista-passado .ex-edicao").length === ${e0.treinos[0].exercicios.length}`, 'voltou ao dia 1');
  await definirData('#data-passado', diasAtras(6)); await definirSelect('#carga-0', 60); await definirSelect('#series-1', 2);
  await js('document.querySelector("#salvar-passado").scrollIntoView({ block: "end" }); 0'); await foto('s14-adicionar-treino-passado');
  await definirData('#data-passado', diasAtras(-1)); await tocar('#salvar-passado'); await ate('document.querySelector("#erro-passado").textContent.includes("futuro")', 'não aceita data no futuro');
  await definirData('#data-passado', diasAtras(6)); await tocar('#salvar-passado'); await ate('document.querySelector("#compartilhar-treino")', 'abriu o resumo do treino registrado');
  const e1 = await estadoLS(); const novo = e1.historico.find((r) => r.data === diasAtras(6));
  if (e1.historico.length !== 2 || !novo || novo.exercicios[0].carga !== 60 || novo.exercicios[1].seriesFeitas !== 2 || novo.exercicios[0].seriesTotal !== e0.treinos[0].exercicios[0].series) throw new Error('registro passado errado: ' + JSON.stringify(e1.historico));
  if (e1.historico[0].id !== 'p1') throw new Error('o histórico deveria continuar do mais novo para o mais antigo');
  if (JSON.stringify(e1.treinos) !== JSON.stringify(e0.treinos)) throw new Error('a ficha não deveria mudar');
  await pagina('#/calendario'); await ate('document.querySelector(".cal")', 'calendário');
  await pagina('#/historico'); await ate('document.querySelector("a.reg-link")', 'histórico'); if (await js('document.querySelectorAll("a.reg-link").length') !== 2) throw new Error('2 registros no histórico');
});

await passo('Meta semanal: padrão 3, anel "2 de 3 nesta semana" dentro do fluxo de Hoje, editável em Mais; comemoração discreta ao bater a meta', async () => {
  await seed([registro('m1', diaDaSemana(0)), registro('m2', diaDaSemana(1))]); await recarregar();
  await pagina('#/'); await ate('document.querySelector("#meta-semana")', 'anel da meta em Hoje');
  const t = await js('document.querySelector("#meta-semana").innerText'); if (!t.includes('2 de 3 nesta semana')) throw new Error('texto da meta: ' + t);
  const g = await js(`(() => { const c = document.querySelector('#meta-semana'), h1 = document.querySelector('h1'); let p = c, fixo = false; while (p && p !== document.body) { if (getComputedStyle(p).position === 'fixed') fixo = true; p = p.parentElement; }
    return { fixo, abaixoDoTitulo: c.getBoundingClientRect().top >= h1.getBoundingClientRect().bottom, altura: c.getBoundingClientRect().height, anel: c.querySelector('.anel-meta').getBoundingClientRect().width, brilho: document.querySelector('#tela').classList.contains('com-brilho') }; })()`);
  if (g.fixo || !g.abaixoDoTitulo || g.brilho || g.anel > 48 || g.altura > 76) throw new Error('anel fora do fluxo, grande demais ou com brilho: ' + JSON.stringify(g));
  await foto('s14-hoje-anel-meta');
  const dash = await js('(() => { const c = document.querySelector("#meta-semana .anel-resta"); return [parseFloat(c.getAttribute("stroke-dasharray")), parseFloat(c.getAttribute("stroke-dashoffset"))]; })()');
  if (Math.abs(dash[1] / dash[0] - 1 / 3) > 0.01) throw new Error('anel não está em 2/3: ' + dash);
  await pagina('#/mais'); await ate('document.querySelector("#meta-semanal")', 'meta em Mais');
  if (await js('document.querySelector("#meta-semanal").value') !== '3' || await js('document.querySelectorAll("#meta-semanal option").length') !== 7) throw new Error('meta padrão 3 com opções de 1 a 7');
  await definirSelect('#meta-semanal', 2); if ((await estadoLS()).config.metaSemanal !== 2) throw new Error('meta não salva');
  await pagina('#/'); await ate('document.querySelector("#meta-semana.batida")', 'meta batida em Hoje'); if (!(await js('document.querySelector("#meta-semana").innerText')).includes('2 de 2 nesta semana')) throw new Error('texto com meta 2');
  // comemoração: o 3º dia da semana completa a meta de 3; só aparece no resumo de quem acabou de treinar
  await alterar(`(e) => { e.config.metaSemanal = 3; e.historico = [${registro('m3', diaDaSemana(2), 40, '11')}, ...e.historico]; }`); await recarregar();
  await pagina('#/resumo/m3'); await ate('document.querySelector("#meta-batida")', 'comemoração da meta');
  const c = await js('document.querySelector("#meta-batida").innerText'); if (!c.includes('Meta da semana batida') || !c.includes('3 de 3 treinos')) throw new Error('texto da comemoração: ' + c);
  if (/\p{Extended_Pictographic}/u.test(await js('document.querySelector("#tela").innerText'))) throw new Error('emoji na tela');
  await esperar(900); await foto('s14-meta-comemoracao');
  await pagina('#/resumo/m2'); await ate('document.querySelector("#compartilhar-treino")', 'resumo do 2º'); if (await js('!!document.querySelector("#meta-batida")')) throw new Error('comemorou no treino que não completou a meta');
  await pagina('#/historico'); await ate('document.querySelector("a.reg-link")', 'histórico'); await tocar('a.reg-link'); await ate('document.querySelector("#editar-treino")', 'detalhe pelo histórico');
  if (await js('!!document.querySelector("#meta-batida")')) throw new Error('consultar o histórico não deveria comemorar de novo');
});

await passo('Peso corporal: seletor de 30 a 200 kg (0,5), registros por data, gráfico de linha, apagar com confirmação, vai no backup', async () => {
  await seed([registro('w1', diasAtras(1))]); await recarregar();
  await pagina('#/evolucao'); await ate('document.querySelector("#link-peso")', 'cartão de peso na Evolução'); await tocar('#link-peso'); await ate(tem('h1', 'Peso corporal'), 'tela do peso');
  if (await js('!!document.querySelector("svg.graf")')) throw new Error('sem registros não há gráfico');
  const o = await js('[...document.querySelectorAll("#kg-peso option")].map((x) => x.value)'); if (o.length !== 341 || o[0] !== '30' || o[1] !== '30.5' || o.at(-1) !== '200') throw new Error('opções do peso: ' + o.length + ' ' + o.slice(0, 3));
  if (await js('document.querySelector("#kg-peso").selectedOptions[0].textContent') !== '70 kg') throw new Error('padrão 70 kg');
  for (const [d, kg] of [[14, 73], [7, 72.5], [0, 71.5]]) { await definirData('#data-peso', diasAtras(d)); await definirSelect('#kg-peso', kg); await tocar('#registrar-peso'); await ate(`JSON.parse(localStorage.getItem('${LS}')).peso.some((p) => p.data === '${diasAtras(d)}' && p.kg === ${kg})`, 'registrou ' + kg); await ate('document.querySelector("#registrar-peso")', 'tela redesenhada'); }
  await ate('document.querySelector("svg.graf")', 'gráfico do peso'); await tocar('.g-alvo'); await ate('document.querySelector(".g-balao[visibility=visible]")', 'balão do ponto');
  if (!await js('document.querySelector(".g-b2").textContent.includes("kg")')) throw new Error('balão sem kg'); if (await js('document.querySelectorAll(".g-ponto").length') !== 3) throw new Error('3 pontos esperados');
  if (await js('document.querySelector("svg.graf").getAttribute("aria-label")') !== 'Gráfico do peso ao longo do tempo') throw new Error('rótulo do gráfico');
  // substituir o peso de uma data
  await definirData('#data-peso', diasAtras(0)); await definirSelect('#kg-peso', 71); await tocar('#registrar-peso'); await ate(`JSON.parse(localStorage.getItem('${LS}')).peso.length === 3 && JSON.parse(localStorage.getItem('${LS}')).peso.at(-1).kg === 71`, 'mesma data substitui');
  await limparAviso(); await js('document.querySelector("#tela").scrollTop = 0; 0'); await foto('s14-peso-grafico');
  await definirData('#data-peso', diasAtras(-3)); await tocar('#registrar-peso'); await ate('document.querySelector(".erro").textContent.includes("futuro")', 'peso no futuro recusado');
  await tocar('button[aria-label^="Apagar o peso"]'); await ate('document.querySelector("#folha.aberta")', 'folha de apagar peso'); await tocar('#folha button', 'Cancelar'); await folhaFechada(); if ((await estadoLS()).peso.length !== 3) throw new Error('cancelar apagou');
  await tocar('button[aria-label^="Apagar o peso"]'); await ate('document.querySelector("#folha.aberta")', 'folha de novo'); await tocar('#folha button', 'Apagar'); await ate(`JSON.parse(localStorage.getItem('${LS}')).peso.length === 2`, 'apagou'); await folhaFechada();
  // vai no backup
  await pagina('#/mais'); await ate('document.querySelector("#salvar-backup")', 'mais'); await mockCompartilhar('arquivo'); await tocar('#salvar-backup'); await ate('window.__compart14', 'backup');
  if (JSON.parse(await js('window.__compart14.text()')).peso.length !== 2) throw new Error('peso fora do backup');
});

await passo('Atualização 0.12.x → 0.13.0 sem reinstalar: dados do esquema 2 abrem, ficam no esquema 3, e a cópia do esquema 2 restaura', async () => {
  await seed([registro('u1', diasAtras(2))]);
  await alterar(`(e) => { e.versao = 2; delete e.peso; delete e.config.metaSemanal; }`); await js(`localStorage.removeItem('${COPIA}'); localStorage.removeItem('meutreino:versao-app'); 0`); await P('Page.reload'); await ate(avisoTem('Atualizado para 0.34.0'), 'aviso de atualização', 8000);
  let e = await estadoLS(); if (e.versao !== 3 || e.config.metaSemanal !== 3 || !Array.isArray(e.peso) || e.nome !== 'Ana' || e.historico.length !== 1) throw new Error('dados do esquema 2 não migraram: ' + JSON.stringify(e).slice(0, 160));
  const c = await js(`JSON.parse(localStorage.getItem('${COPIA}'))`); if (!c || JSON.parse(c.dados).versao !== 2) throw new Error('a cópia de antes da atualização deveria guardar o esquema 2 original');
  // dados quebrados na atualização: restaura a cópia (esquema 2) já migrada
  await js(`localStorage.setItem('${COPIA}', JSON.stringify({ ...JSON.parse(localStorage.getItem('${COPIA}')), conferida: false })); localStorage.setItem('${LS}', '{quebrado'); 0`); await P('Page.reload');
  await ate(avisoTem('Restauramos seus dados de antes da atualização'), 'restaurou da cópia do esquema 2', 8000);
  e = await estadoLS(); if (e.versao !== 3 || e.historico.length !== 1 || e.nome !== 'Ana') throw new Error('restauração do esquema 2 falhou: ' + JSON.stringify(e).slice(0, 160));
  // backup de arquivo da 0.11.1 (esquema 1, sem config nem peso) também importa
  await pagina('#/mais'); await ate(tem('h1', 'Mais'), 'mais');
  const antigo = await estadoLS(); antigo.app = 'MeuTreino'; antigo.versao = 1; delete antigo.peso; delete antigo.config; antigo.nome = 'Antigo';
  await anexarArquivo(arqBackup('v1.json', antigo)); await ate('document.querySelector("#folha.aberta")', 'confirma'); await tocar('#folha button', 'Importar');
  await ate(`JSON.parse(localStorage.getItem('${LS}')).nome === 'Antigo'`, 'importou o esquema 1'); e = await estadoLS(); if (e.versao !== 3 || e.config.metaSemanal !== 3 || e.config.som !== true) throw new Error('migração do backup esquema 1');
});

await passo('Telas novas com fonte grande em 430×932 e 375×667: sem vazar na largura e com toque de 44 px', async () => {
  await seed([registro('v1', diasAtras(1), 45), registro('v2', diasAtras(9), 40)], `e.peso = [{ id: 'p1', data: '${diasAtras(3)}', kg: 72.5 }, { id: 'p2', data: '${diasAtras(10)}', kg: 73 }];`);
  await limparChaves(); await js(`localStorage.setItem('meutreino:ultimo-backup', '${diasAtras(9)}'); 0`); await recarregar();
  for (const [w, h2] of [[430, 932], [375, 667]]) {
    await tamanhoTela(w, h2);
    for (const px of [17, 26]) {
      await js(`document.documentElement.style.fontSize = '${px}px'; 0`);
      for (const hash of ['#/', '#/mais', '#/historico', '#/resumo/v1', '#/editar/v1', '#/treino-passado', '#/peso']) {
        await pagina(hash); await esperar(700);
        const v = await js(`[...document.querySelectorAll('#tela button, #tela input, #tela select, #tela h1, #tela .card, #tela a.btn, #tela svg.graf')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.tagName + '.' + e.className + '[' + e.textContent.slice(0, 14) + ']').join(', ')`);
        if (v) throw new Error(`vazando em ${hash} (${w}x${h2}, fonte ${px}px): ${v}`);
        const pequeno = await js(`[...document.querySelectorAll('#tela button:not(:disabled):not(.chave), #tela select, #tela a.btn')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && Math.round(r.height) < 36; }).map((e) => e.textContent.slice(0, 14) + ':' + Math.round(e.getBoundingClientRect().height)).join(', ')`);
        if (pequeno) throw new Error(`área de toque pequena em ${hash} (${w}x${h2}, fonte ${px}px): ${pequeno}`);
        if (px === 26 && w === 375 && ['#/', '#/mais', '#/editar/v1', '#/peso'].includes(hash)) await foto('s14-fonte-grande-' + hash.replace(/[^a-z]/g, ''));
      }
    }
    await js("document.documentElement.style.fontSize = ''; 0");
  }
  await tamanhoTela(430, 932);
});

// ---- 0.14.0: ficha masculina ----
bloco = 3;
await passo('1ª abertura escolhendo a ficha masculina: grava só "masculina" (sem sexo), Hoje mostra os 3 dias; quem já usa o app não vê a escolha', async () => {
  await js(`localStorage.clear(); 0`); await semCopias(); await P('Page.reload'); await ate('document.querySelector("#nome")', 'tela do nome');
  await digitar('#nome', 'Caio'); await tocar('button', 'Continuar'); await ate('document.querySelector("#ficha-masculina")', 'escolha da ficha');
  await tocar('#ficha-masculina'); await ate(tem('h1', 'Caio'), 'Hoje');
  const e = await js('JSON.parse(localStorage.getItem("meutreino:v1"))');
  if (e.config.ficha !== 'masculina' || e.treinos[0].id !== 'masc-dia-1' || e.treinos.length !== 3) throw new Error('ficha masculina não gravada: ' + JSON.stringify(e.config));
  if (/sexo|genero|gênero/i.test(JSON.stringify(e))) throw new Error('guardou dado de sexo/gênero');
  await ate('document.querySelectorAll("a.card.dia").length === 3', '3 cartões de dia'); await foto('s15-hoje-masculina');
  if (!await js(tem('a.card.dia', 'Costas'))) throw new Error('descrição do dia 1 ausente');
  // quem já usa o app (dados sem o campo ficha): abre direto em Hoje e mantém a ficha
  await alterar('(e) => { delete e.config.ficha; }'); await P('Page.reload'); await ate(tem('h1', 'Caio'), 'abre direto');
  if (await js('!!document.querySelector("#ficha-feminina")')) throw new Error('mostrou a escolha para quem já usa o app');
});
await passo('Ficha masculina: supersérie das elevações, exercício com animação e "Como fazer?" de exercício novo', async () => {
  await alterar(`(e) => { e.treinos = e.treinos; }`);
  await pagina('#/fichas'); await ate('document.querySelector("#trocar-ficha")', 'botão de troca');
  await tocar('#trocar-ficha'); await ate('document.querySelector("#folha.aberta")', 'folha de confirmação'); await tocar('#folha button', 'Trocar ficha');
  await ate("JSON.parse(localStorage.getItem('meutreino:v1')).config.ficha === 'masculina'", 'ficha masculina gravada'); await folhaFechada();
  await pagina('#/dia/masc-dia-2'); await ate('document.querySelector(".superserie")', 'supersérie agrupada');
  const g = await js('document.querySelector(".superserie").innerText');
  if (!g.includes('A1') || !g.includes('A2') || !/Elevação lateral/.test(g) || !/Elevação frontal/.test(g)) throw new Error('supersérie das elevações ausente: ' + g);
  await foto('s15-superserie-elevacoes');
  await pagina('#/dia/masc-dia-1'); await ate('document.querySelector("a.ex-link")', 'lista de exercícios'); await tocar('a.ex-link');
  await ate('document.querySelector(".anim img")', 'animação');
  await ate('document.querySelector(".anim img").complete && document.querySelector(".anim img").naturalWidth > 0', 'animação masculina carregou', 8000);
  if (!await js('document.querySelector(".anim img").src.includes("/animacoes/masc/")')) throw new Error('não usa animacoes/masc/');
  await foto('s15-exercicio-masculino');
  await tocar('button.como-fazer', 'Como fazer'); await ate('document.querySelector("#folha.aberta .painel")', 'Como fazer abre');
  if (!await js(tem('#folha h3', 'Execução'))) throw new Error('Como fazer sem execução'); await foto('s15-como-fazer-masculino');
  await tocar('#folha button', 'Entendi'); await folhaFechada();
});
await passo('Trocar de ficha: confirmação clara, cópia automática, histórico/peso/configurações ficam e dá para voltar e restaurar', async () => {
  await alterar(`(e) => { e.historico = [{ id: 'h15', data: '2026-12-10', treinoId: 'masc-dia-1', treinoNome: 'Dia 1', iniciadoEm: '2026-12-10T10:00:00.000Z', concluidoEm: '2026-12-10T10:50:00.000Z', exercicios: [{ id: 'x', nome: 'Remada serrote', carga: 20, seriesFeitas: 3, seriesTotal: 3, reps: '10-12' }] }]; e.peso = [{ id: 'p15', data: '2026-12-10', kg: 80 }]; e.config.som = false; e.sessao = null; }`); await recarregar();
  await pagina('#/fichas'); await ate(tem('#trocar-ficha', 'ficha feminina'), 'botão oferece a feminina');
  await tocar('#trocar-ficha'); await ate('document.querySelector("#folha.aberta")', 'confirmação');
  const t = await js('document.querySelector("#folha").innerText');
  if (!/substituíd/.test(t) || !/histórico/.test(t) || !/cópia/.test(t)) throw new Error('texto da confirmação incompleto: ' + t);
  await foto('s15-confirmar-troca');
  await tocar('#folha button', 'Cancelar'); await folhaFechada();
  if (await js('JSON.parse(localStorage.getItem("meutreino:v1")).config.ficha') !== 'masculina') throw new Error('cancelar trocou a ficha');
  await tocar('#trocar-ficha'); await ate('document.querySelector("#folha.aberta")', 'confirmação de novo'); await tocar('#folha button', 'Trocar ficha'); await folhaFechada();
  const e = await js('JSON.parse(localStorage.getItem("meutreino:v1"))');
  if (e.config.ficha !== 'feminina' || e.treinos[0].id !== 'dia-1' || e.historico.length !== 1 || e.peso.length !== 1 || e.config.som !== false || e.nome !== 'Caio') throw new Error('troca perdeu dados: ' + JSON.stringify([e.config, e.treinos[0].id, e.historico.length, e.peso.length]));
  const c = await js('JSON.parse(localStorage.getItem("meutreino-copia-atualizacao"))');
  if (!c || c.motivo !== 'troca-ficha' || JSON.parse(c.dados).config.ficha !== 'masculina') throw new Error('cópia de segurança não guardou a ficha anterior');
  await pagina('#/mais'); await ate(tem('button', 'Restaurar a ficha de antes de trocar'), 'restaurar a ficha anterior');
  await tocar('button', 'Restaurar a ficha de antes de trocar'); await ate('document.querySelector("#folha.aberta")', 'confirma restaurar'); await tocar('#folha button', 'Restaurar'); await folhaFechada();
  if (await js('JSON.parse(localStorage.getItem("meutreino:v1")).config.ficha') !== 'masculina') throw new Error('restaurar não voltou a ficha masculina');
});
await passo('Sprint 16: força estimada, detalhe do exercício (gráfico, marcas, últimos treinos) e exportar planilha', async () => {
  await seed([registro('f1', diasAtras(80), 30), registro('f2', diasAtras(40), 35), registro('f3', diasAtras(14), 40), registro('f4', diasAtras(3), 42.5)]); await limparChaves(); await recarregar();
  await pagina('#/evolucao/' + encodeURIComponent('Leg press 45°')); await ate('document.querySelector("#graf-forca")', 'gráfico da força estimada');
  // 42,5 × (1 + 12/30) = 59,5
  if (!(await js('document.querySelector("#forca-atual").innerText')).includes('Força estimada: 59,5')) throw new Error('força estimada errada: ' + await js('document.querySelector("#forca-atual").innerText'));
  const rot = await js('Math.min(...[...document.querySelectorAll("#graf-forca text.gf-eixo")].map((t) => parseFloat(getComputedStyle(t).fontSize) * t.ownerSVGElement.getBoundingClientRect().width / 340))');
  if (rot < 13) throw new Error('rótulos do gráfico menores que 13 px: ' + rot);
  if (await js('document.querySelector("#explica-forca").hidden') !== true) throw new Error('a explicação deveria começar fechada');
  await tocar('#info-forca'); await ate('!document.querySelector("#explica-forca").hidden', 'explicação aberta');
  if (!(await js('document.querySelector("#explica-forca").innerText')).includes('Não é para testar')) throw new Error('texto da explicação');
  if (await js('document.querySelectorAll("#graf-forca .g-ponto").length') !== 4) throw new Error('deveria ter 4 pontos em "Tudo"');
  await foto('s16-forca-detalhe');
  await tocar('.gf-periodo button', '1 mês'); await ate('document.querySelectorAll("#graf-forca .g-ponto").length === 2', 'só 2 pontos em 1 mês');
  await tocar('.gf-periodo button', '3 meses'); await ate('document.querySelectorAll("#graf-forca .g-ponto").length === 4', '4 pontos em 3 meses');
  const txt = await js('document.querySelector("#tela").innerText');
  if (!txt.includes('Melhores marcas') || !txt.includes('Últimos treinos') || !txt.includes('42,5 × 12, 42,5 × 12, 42,5 × 12')) throw new Error('faltam marcas ou últimos treinos: ' + txt.slice(0, 600));
  await tocar('#graf-forca .g-alvo'); if (!(await js('document.querySelector("#graf-forca .gf-dica").textContent')).includes('kg')) throw new Error('dica do ponto');
  // Mais: exportar planilha
  await pagina('#/mais'); await ate('document.querySelector("#exportar-planilha")', 'botão exportar'); await foto('s16-mais-exportar');
  await mockCompartilhar('arquivo'); await tocar('#exportar-planilha'); await ate('window.__compart14', 'planilha compartilhada');
  const nomeCsv = await js('window.__compart14.name'), csv = await js('window.__compart14.arrayBuffer().then((b) => Array.from(new Uint8Array(b.slice(0, 3))).join(","))');
  if (!/^meutreino-historico-\d{4}-\d{2}-\d{2}\.csv$/.test(nomeCsv) || csv !== '239,187,191') throw new Error('nome ou BOM do CSV: ' + nomeCsv + ' ' + csv);
  const corpo = await js('window.__compart14.text()');
  if (!corpo.includes('Leg press 45°;1;42,5;12;;59,5;não') || corpo.includes('Ana')) throw new Error('conteúdo do CSV: ' + corpo.slice(0, 300));
  if (await chaveBackup()) throw new Error('exportar planilha não pode contar como backup');
  await mockCompartilhar('sem'); await tocar('#exportar-planilha'); await ate('window.__baixou14', 'download sem folha');
  if (!/\.csv$/.test(await js('window.__baixou14.nome'))) throw new Error('download sem .csv');
});
await passo('Sequência de semanas e conquistas (Sprint 16): linha em Hoje, resumo com sequência e "Nova conquista", lista, detalhe bloqueado e conquistado', async () => {
  const antes = [-28, -21, -20, -14, -13, -7, -6].map((n, i) => registro('q' + i, diaDaSemana(n)));
  const meta2 = 'e.config.metaSemanal = 2;';
  await seed(antes, meta2); await recarregar();
  await pagina('#/'); await ate('document.querySelector("#seq-meta")', 'sequência em Hoje');
  const t = await js('document.querySelector("#seq-meta").innerText'); if (!t.includes('3 semanas seguidas batendo a meta')) throw new Error('texto da sequência: ' + t);
  await foto('s16-hoje-sequencia');
  await seed([registro('z0', diaDaSemana(-7))], meta2); await recarregar(); await pagina('#/'); await ate('document.querySelector("#meta-semana")', 'meta');
  if (await js('!!document.querySelector("#seq-meta")')) throw new Error('sequência zero não deve mostrar nada');
  // resumo: o 2º dia da semana bate a meta (sequência 4); o 3º treino é o 10º e o 3º dia da semana (duas conquistas novas)
  await seed([...antes, registro('m1', diaDaSemana(0)), registro('m2', diaDaSemana(1))], meta2); await recarregar();
  await pagina('#/resumo/m2'); await ate('document.querySelector("#meta-batida")', 'meta batida');
  const r = await js('document.querySelector("#seq-resumo")?.innerText || ""'); if (!r.includes('4 semanas seguidas batendo a meta')) throw new Error('sequência no resumo: ' + r);
  if (!(await js('document.querySelector(".nova-conquista")?.innerText || ""')).includes('4 semanas seguidas') || await js('document.querySelectorAll(".nova-conquista").length') !== 1) throw new Error('o 9º treino ganha só a de 4 semanas seguidas');
  await alterar(`(e) => { e.historico = [${registro('m3', diaDaSemana(2))}, ...e.historico]; }`); await recarregar();
  await pagina('#/resumo/m3'); await ate('document.querySelector(".nova-conquista")', 'cartão Nova conquista');
  const nc = await js('[...document.querySelectorAll(".nova-conquista")].map((e) => e.innerText).join(" | ")'); if (!/nova conquista/i.test(nc) || !nc.includes('10 treinos') || !nc.includes('3 dias na mesma semana')) throw new Error('cartão: ' + nc);
  await esperar(1800); await foto('s16-resumo-nova-conquista');
  
  await pagina('#/historico'); await ate('document.querySelector("a.reg-link")', 'histórico'); await tocar('a.reg-link'); await ate('document.querySelector("#editar-treino")', 'detalhe pelo histórico');
  if (await js('!!document.querySelector(".nova-conquista")')) throw new Error('consultar o histórico não deve avisar conquista de novo');
  // lista e detalhes
  await pagina('#/progresso'); await ate('document.querySelector("#abrir-conquistas")', 'entrada em Progresso');
  await tocar('#abrir-conquistas'); await ate('document.querySelector(".cq-grade")', 'lista de conquistas');
  const placar = await js('document.querySelector("#cq-placar").innerText'); if (!/^\d+ de 23 conquistadas$/.test(placar)) throw new Error('placar: ' + placar);
  if (await js('document.querySelectorAll(".cq-item.ganha").length') < 3 || await js('document.querySelectorAll(".cq-item:not(.ganha)").length') < 10) throw new Error('ganhas e bloqueadas esperadas');
  const pequeno = await js('[...document.querySelectorAll(".cq-item, #abrir-conquistas")].filter((e) => e.getBoundingClientRect().height < 44 && e.getBoundingClientRect().height > 0).length'); if (pequeno) throw new Error('alvo de toque menor que 44 px');
  if (await js('document.documentElement.scrollWidth > innerWidth')) throw new Error('lista vaza na largura');
  if (/\p{Extended_Pictographic}/u.test(await js('document.querySelector("#tela").innerText'))) throw new Error('emoji na tela');
  await foto('s16-conquistas-lista');
  await tocar('.cq-item:not(.ganha)'); await ate('document.querySelector("#cq-detalhe")', 'detalhe bloqueado');
  const b = await js('document.querySelector("#cq-detalhe").innerText'); if (!/Faltam|Treine|Faça|Dobre/.test(b)) throw new Error('detalhe bloqueado sem o que falta: ' + b);
  await foto('s16-conquista-bloqueada');
  await pagina('#/conquistas/treinos-1'); await ate('document.querySelector("#cq-detalhe.ganha")', 'detalhe conquistado');
  if (!(await js('document.querySelector("#cq-detalhe").innerText')).includes('Conquistada em')) throw new Error('sem a data');
  await foto('s16-conquista-detalhe');
  await pagina('#/conquistas/nao-existe'); await ate('document.querySelector(".cq-grade")', 'id inválido volta para a lista');
  // apagar treinos: a conquista deixa de valer sem erro
  await alterar('(e) => { e.historico = []; }'); await recarregar(); await pagina('#/conquistas'); await ate('document.querySelector(".cq-grade")', 'lista sem histórico');
  if (await js('document.querySelectorAll(".cq-item.ganha").length') !== 0) throw new Error('sem histórico não há conquista');
});
// ===================== Sprint 16: músculos da semana e resumo do mês =====================
const mIsoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mDiasAtras = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return mIsoLocal(d); };
const mMesesAtras = (n, dia = 10) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - n); d.setDate(dia); return mIsoLocal(d); };
const mExReg = (nome, anim, feitas, carga, reps = '10-12') => ({ exId: nome, nome, anim, seriesFeitas: feitas, seriesTotal: feitas, reps, carga });
const mRegMusc = (id, data, exs) => ({ id, data, concluidoEm: data + 'T10:00:00.000Z', treinoId: 'dia-1', treinoNome: 'Dia 1', exercicios: exs });
const mHistoricoMusc = () => {
  const seg = (new Date().getDay() + 6) % 7; // dias desde a segunda
  return [
    mRegMusc('m1', mDiasAtras(0), [mExReg('Supino na máquina', 'supino-maquina', 3, 45), mExReg('Tríceps na polia com barra W', 'triceps-polia', 3, 20), mExReg('Prancha', 'prancha', 2, null, '30 s')]),
    mRegMusc('m2', mDiasAtras(seg + 2), [mExReg('Leg press 45°', 'leg-press-45', 4, 120), mExReg('Cadeira extensora', 'cadeira-extensora', 3, 40)]),
    mRegMusc('m3', mDiasAtras(seg + 5), [mExReg('Supino na máquina', 'supino-maquina', 3, 40), mExReg('Puxada frontal aberta na máquina', 'puxada-frontal', 3, 35)]),
    mRegMusc('m4', mMesesAtras(1), [mExReg('Supino na máquina', 'supino-maquina', 3, 40)]),
    mRegMusc('m5', mMesesAtras(1, 20), [mExReg('Leg press 45°', 'leg-press-45', 4, 100), mExReg('Remada curvada com barra', undefined, 3, 30)]),
  ];
};
await passo('Músculos da semana: barras por grupo com traço da semana passada, toque mostra os exercícios', async () => {
  await alterar(`(e) => { e.historico = ${JSON.stringify(mHistoricoMusc())}; e.sessao = null; }`); await recarregar();
  await pagina('#/historico'); await ate('document.querySelector("#musculos .musc-linha")', 'barras dos músculos'); await foto('s16-musculos-progresso');
  const grupos = await js('[...document.querySelectorAll("#musculos .musc-linha")].map((b) => b.dataset.grupo)');
  for (const g of ['Peito', 'Quadríceps', 'Abdome']) if (!grupos.includes(g)) throw new Error('falta o grupo ' + g + ' em ' + grupos);
  if (await js('document.querySelectorAll("#musculos .musc-ant").length') < 3) throw new Error('faltam os traços da semana passada');
  const peito = await js('document.querySelector("#musculos [data-grupo=Peito] .musc-val").textContent');
  if (peito !== '3') throw new Error('Peito deveria ter 3 séries esta semana, tem ' + peito);
  const peq = await js('[...document.querySelectorAll("#musculos .musc-nome, #musculos .musc-val, #resumo-mes .mudo, #resumo-mes .rm-dif")].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 13).length');
  if (peq) throw new Error(peq + ' rótulos com menos de 13 px');
  const alt = await js('Math.min(...[...document.querySelectorAll("#musculos .musc-linha, #resumo-mes .cal-cab button")].map((b) => b.getBoundingClientRect().height))');
  if (alt < 43.5) throw new Error('alvo de toque menor que 44 px: ' + alt);
  await tocar('#musculos [data-grupo=Peito]'); await ate('document.querySelector("#musculos .musc-det")', 'detalhe do grupo');
  const det = await js('document.querySelector("#musculos .musc-det").innerText');
  if (!det.includes('Supino na máquina') || !/3 séries/.test(det)) throw new Error('detalhe incompleto: ' + det);
  if (await js('document.querySelector("#musculos [data-grupo=Peito]").getAttribute("aria-expanded")') !== 'true') throw new Error('aria-expanded');
  await foto('s16-musculos-detalhe');
  await tocar('#musculos [data-grupo=Peito]'); await ate('!document.querySelector("#musculos .musc-det")', 'detalhe fecha');
});
await passo('Resumo do mês: números, setas SVG, navegar entre meses, mês sem treino', async () => {
  await pagina('#/historico'); await ate('document.querySelector("#resumo-mes .rm-grade")', 'resumo do mês'); await foto('s16-musculos-resumo-mes');
  const t = await js('document.querySelector("#resumo-mes").innerText.replace(/\\s+/g, " ")');
  if (!/treinos?/.test(t) || !/séries/.test(t) || !/volume/.test(t) || !/recordes?/.test(t) || /undefined|NaN|null/.test(t)) throw new Error('resumo incompleto: ' + t);
  if (await js('document.querySelectorAll("#resumo-mes .rm-dif svg").length') < 1) throw new Error('faltam as setas em SVG');
  if (!await js('document.querySelector("#mes-prox").disabled')) throw new Error('não deveria avançar além do mês atual');
  const nome0 = await js('document.querySelector("#resumo-mes .cal-mes").textContent');
  await tocar('#mes-ant'); await ate(`document.querySelector("#resumo-mes .cal-mes").textContent !== ${JSON.stringify(nome0)}`, 'mês anterior');
  if (await js('document.querySelector("#mes-prox").disabled')) throw new Error('avançar deveria estar liberado');
  if (!/2/.test(await js('document.querySelector("#resumo-mes .rm-dado .valor").textContent'))) throw new Error('mês anterior deveria ter 2 treinos');
  await tocar('#mes-prox'); await ate(`document.querySelector("#resumo-mes .cal-mes").textContent === ${JSON.stringify(nome0)}`, 'volta ao mês atual');
  // mês sem treino no meio (há treino 3 meses atrás)
  await alterar(`(e) => { e.historico.push(${JSON.stringify(mRegMusc('m6', mMesesAtras(3), [mExReg('Supino na máquina', 'supino-maquina', 3, 40)]))}); }`); await recarregar();
  await pagina('#/historico'); await ate('document.querySelector("#mes-ant")', 'resumo'); await tocar('#mes-ant'); await tocar('#mes-ant'); await esperar(200);
  if (!await js('document.querySelector("#resumo-mes .vazio-mes")')) throw new Error('mês vazio sem texto amigável'); await foto('s16-musculos-mes-vazio');
});
await passo('Progresso sem nenhum treino: semana e mês vazios com texto amigável', async () => {
  await alterar('(e) => { e.historico = []; }'); await recarregar();
  await pagina('#/historico'); await ate('document.querySelector("#musculos .vazio-musc")', 'semana vazia');
  if (!await js('document.querySelector("#resumo-mes .vazio-mes") && document.querySelector("#mes-ant").disabled && document.querySelector("#mes-prox").disabled')) throw new Error('mês vazio / setas');
  await foto('s16-musculos-vazio');
});
await passo('Biblioteca: lista, busca sem acento, filtro por grupo, prévia, adicionar e aviso de repetido', async () => {
  await pagina('#/fichas/masc-dia-1'); await ate(tem('a', '+ Da biblioteca'), 'botão da biblioteca ao lado de Novo exercício');
  if (!await js(tem('a', '+ Novo exercício'))) throw new Error('sumiu o + Novo exercício');
  await tocar('#da-biblioteca'); await ate('document.querySelectorAll("#lista-bib .item-bib").length > 20', 'lista da biblioteca');
  if (await js('document.querySelectorAll("#lista-bib .item-bib img[loading=lazy]").length') < 20) throw new Error('miniaturas sem loading=lazy');
  if (!await js('document.querySelector("#lista-bib").innerText.includes("Voador") && !document.querySelector("#lista-bib").innerText.includes("Remada articulada")')) throw new Error('lista fora do esperado');
  await js('document.querySelector("#aviso").hidden = true'); await foto('s16-biblioteca-lista');
  await digitar('#busca-bib', 'TRICEPS'); await ate('document.querySelectorAll("#lista-bib .item-bib").length >= 2 && document.querySelectorAll("#lista-bib .item-bib").length < 6', 'busca sem acento/maiúscula');
  if (!await js(tem('#lista-bib b', 'Tríceps francês'))) throw new Error('busca não achou Tríceps');
  await digitar('#busca-bib', ''); await tocar('.pilula', 'Peito'); await ate('document.querySelectorAll("#lista-bib .item-bib").length >= 4 && document.querySelectorAll("#lista-bib .item-bib").length < 10', 'filtro Peito');
  if (!await js('[...document.querySelectorAll(".pilula")].find((b) => b.textContent === "Peito").getAttribute("aria-pressed") === "true"')) throw new Error('pílula não marcou');
  await foto('s16-biblioteca-filtrada');
  await tocar('#lista-bib .item-bib', 'Voador'); await ate('document.querySelector("#folha.aberta #adicionar-bib")', 'prévia');
  const prev = await js('document.querySelector("#folha").textContent');
  if (!prev.includes('Execução') || !prev.includes('Adicionar ao Dia 1') || !await js('!!document.querySelector("#folha .anim img")')) throw new Error('prévia incompleta: ' + prev.slice(0, 200));
  await foto('s16-biblioteca-previa');
  const antes = await js('JSON.parse(localStorage.getItem("meutreino:v1")).treinos[0].exercicios.length');
  await tocar('#adicionar-bib'); await folhaFechada(); await ate('location.hash === "#/fichas/masc-dia-1" && document.querySelector("#aviso") && !document.querySelector("#aviso").hidden', 'volta à ficha com aviso');
  const e = await js('JSON.parse(localStorage.getItem("meutreino:v1")).treinos[0].exercicios.at(-1)');
  if ((await js('JSON.parse(localStorage.getItem("meutreino:v1")).treinos[0].exercicios.length')) !== antes + 1 || e.nome !== 'Voador' || e.series !== 3 || e.reps !== '10-12' || e.anim !== 'masc/voador') throw new Error('exercício mal adicionado: ' + JSON.stringify(e));
  if (await js('JSON.parse(localStorage.getItem("meutreino:v1")).versao ?? JSON.parse(localStorage.getItem("meutreino:v1")).esquema ?? 3') !== 3) throw new Error('esquema mudou');
  await js('document.querySelector("#tela").scrollTo(0, 1e6)'); await foto('s16-biblioteca-ficha-depois');
  await tocar('#da-biblioteca'); await ate('document.querySelector("#busca-bib")', 'biblioteca de novo'); await tocar('#lista-bib .item-bib', 'Voador'); await ate('document.querySelector("#adicionar-bib")', 'prévia 2');
  await tocar('#adicionar-bib'); await ate(tem('#folha h2', 'Já está neste dia'), 'aviso de repetido');
  await tocar('#folha button', 'Cancelar'); await folhaFechada();
  if (await js('JSON.parse(localStorage.getItem("meutreino:v1")).treinos[0].exercicios.length') !== antes + 1) throw new Error('adicionou repetido sem confirmar');
});
bloco = 5;
// ===================== Sprint 17 (0.16.0): série por série, nota do treino, exercício tocável =====================
await passo('Série por série: marca com um toque, círculos não saem do lugar, ajustar carga e repetições, histórico e última vez com as séries reais', async () => {
  await seed([]); await recarregar();
  const e0 = await estadoLS(), dia = e0.treinos[0].id, ex = e0.treinos[0].exercicios[0];
  await pagina('#/dia/' + dia); await ate(tem('button', 'Concluir treino'), 'dia'); await parado(); await tocar('a.ex-link'); await ate('document.querySelector("#ajustar-series")', 'exercício'); await parado();
  if (!await js('document.querySelector("#ajustar-series").disabled && document.querySelector("#ajustar-series").innerText.includes("Toque na série")')) throw new Error('sem série feita, a linha só orienta');
  const semDescanso = async () => { for (let i = 0; i < 6 && await js('!!document.querySelector("#descanso.aberto")'); i++) await tocar('#descanso .pular'); await ate('!document.querySelector("#descanso.aberto")', 'descanso pulado'); await esperar(300); }; // o painel cobre os círculos
  const topo = () => js('document.querySelector("#tela .serie:last-child").getBoundingClientRect().top'); // a última: a marcada tem a animação de "pop"
  await definirSelect('#carga', 40); const y0 = await topo();
  await tocar('#tela .serie:nth-child(1)'); await ate(tem('#ajustar-series', '1 série · 40'), 'primeira série na linha');
  if (Math.abs(await topo() - y0) > 1) throw new Error('os círculos saíram do lugar ao marcar: ' + y0 + ' → ' + await topo());
  await semDescanso(); await tocar('#tela .serie:nth-child(2)'); await ate(tem('#ajustar-series', '2 séries · 40'), 'duas iguais juntas');
  await semDescanso(); await definirSelect('#carga', 35); await tocar('#tela .serie:nth-child(3)'); await ate(tem('#ajustar-series', '40 × 12 · 40 × 12 · 35 × 12'), 'terceira com outra carga');
  if (!await js('(() => { const l = document.querySelector("#ajustar-series").getBoundingClientRect(), d = document.querySelector("#descanso.aberto"); return !!d && l.bottom <= d.getBoundingClientRect().top; })()')) throw new Error('o painel de descanso cobre a linha de ajustar séries');
  await foto('s17-exercicio-descanso');
  await tocar('#ajustar-series'); await ate('document.querySelectorAll("#folha.aberta .linha-serie").length === 3', 'folha com as 3 séries'); await esperar(400); await foto('s17-ajustar');
  await definirSelect('#folha .linha-serie:nth-of-type(2) select[aria-label^="Repetições"]', 9); await tocar('#salvar-series'); await folhaFechada();
  await ate(tem('#ajustar-series', '40 × '), 'linha atualizada');
  const s = (await estadoLS()).sessao.porSerie[ex.id].filter(Boolean); if (s.length !== 3 || s.filter((x) => x.reps === 9).length !== 1) throw new Error('ajuste não salvou: ' + JSON.stringify(s));
  await recarregar(); await ate(tem('#ajustar-series', ' × 9'), 'ajuste continua depois de reabrir o app no meio do treino');
  await pagina('#/dia/' + dia); await tocar('button', 'Concluir treino'); await ate('document.querySelector("#folha.aberta")', 'confirma'); await tocar('#folha button', 'Concluir'); await ate('document.querySelector("#compartilhar-treino")', 'resumo');
  const reg = (await estadoLS()).historico[0].exercicios[0]; if (reg.porSerie.length !== 3 || reg.carga !== 40) throw new Error('registro sem as séries: ' + JSON.stringify(reg));
  await pagina('#/dia/' + dia); await ate(tem('button', 'Concluir treino'), 'dia de novo'); await parado(); await tocar('a.ex-link'); await ate(tem('.ex-ultima', ' × 9'), 'última vez mostra as séries reais');
  if (await js('!!document.querySelector(".sugestao")')) throw new Error('não deveria sugerir mais carga: baixou a carga e fez menos repetições');
});
await passo('Série por série na edição: recolhido, muda uma série, a carga geral acompanha; cabe em 375×667', async () => {
  await seed([registro('v1', diasAtras(1), 40)]); await recarregar(); await tamanhoTela(375, 667);
  await pagina('#/editar/v1'); await ate('document.querySelector("#por-serie-0")', 'edição');
  if (await js('document.querySelector("#por-serie-0").open')) throw new Error('deveria começar recolhido');
  await parado(); await tocar('#por-serie-0 summary'); await ate('document.querySelector("#por-serie-0").open && document.querySelectorAll("#por-serie-0 .linha-serie").length === 3', 'aberto com 3 séries'); await esperar(200); await foto('s17-editar');
  const vaza = await js('[...document.querySelectorAll("#por-serie-0 select")].some((s) => s.getBoundingClientRect().right > innerWidth || s.getBoundingClientRect().height < 44)'); if (vaza) throw new Error('série por série vazando ou com toque menor que 44 px');
  await definirSelect('#por-serie-0 .linha-serie:nth-child(3) select[aria-label^="Carga"]', 50); await definirSelect('#por-serie-0 .linha-serie:nth-child(3) select[aria-label^="Repetições"]', 6);
  if (await js('document.querySelector("#carga-0").value') !== '50') throw new Error('a carga geral deveria mostrar a maior');
  await tocar('#salvar-edicao'); await ate('document.querySelector("#editar-treino")', 'salvou');
  const x = (await estadoLS()).historico[0].exercicios; if (JSON.stringify(x[0].porSerie) !== '[{"carga":40,"reps":12},{"carga":40,"reps":12},{"carga":50,"reps":6}]' || x[0].carga !== 50) throw new Error('edição errada: ' + JSON.stringify(x[0]));
  if ('porSerie' in x[1]) throw new Error('exercício antigo não mexido ganhou porSerie');
  await tamanhoTela(430, 932);
});
await passo('Nota do treino: anotar no resumo, aparece no Histórico, editar e apagar; exercício do Histórico abre a evolução e volta no mesmo ponto', async () => {
  await seed(Array.from({ length: 9 }, (_, i) => registro('n' + i, diasAtras(i + 1), 40 + i))); await recarregar();
  await pagina('#/historico'); await ate('document.querySelector("a.reg-ex")', 'exercícios tocáveis'); await tocar('a.reg-link'); await ate('document.querySelector("#anotar-treino")', 'botão de anotar'); await foto('s17-resumo-sem-nota');
  await tocar('#anotar-treino'); await ate('document.querySelector("#folha.aberta #nota-dia")', 'folha da nota'); await digitar('#nota-dia', 'Dormi pouco, mas rendeu. Leg press mais leve porque o joelho reclamou no aquecimento; semana que vem volto para a carga normal.'); await esperar(300); await foto('s17-nota-folha');
  await tocar('#salvar-nota'); await folhaFechada(); await ate('document.querySelector("#nota-treino")', 'nota no resumo'); if (!await js('!!document.querySelector("#editar-treino")')) throw new Error('depois de anotar, perdeu o "Editar treino"'); await foto('s17-resumo-com-nota');
  if (!await js('document.querySelector("#tela .topo").innerText.includes("Histórico")')) throw new Error('perdeu o voltar para o Histórico');
  await tocar('#tela .topo a'); await ate(tem('.reg-nota', 'Dormi pouco'), 'nota no Histórico');
  await js('document.querySelector(".reg-nota").closest(".card").scrollIntoView({ block: "start" }); 0'); await foto('s17-historico');
  // exercício do 6º treino: abre a evolução com voltar para o Histórico, e a lista volta no mesmo ponto
  await js('document.querySelectorAll("#tela .card .reg-exs")[5].scrollIntoView({ block: "center" }); 0'); await esperar(150); const y = await js('document.querySelector("#tela").scrollTop'); if (!(y > 300)) throw new Error('a lista deveria estar rolada: ' + y);
  await js('document.querySelectorAll("#tela .card .reg-exs")[5].querySelector("a").click(); 0'); await ate('document.querySelector("#graf-forca")', 'evolução do exercício'); await foto('s17-detalhe');
  const torto = await js('(() => { const b = document.querySelector("#info-forca").getBoundingClientRect(), i = document.querySelector("#info-forca svg").getBoundingClientRect(); return Math.max(Math.abs(b.x + b.width / 2 - i.x - i.width / 2), Math.abs(b.y + b.height / 2 - i.y - i.height / 2), Math.abs(b.width - b.height)); })()'); if (torto > 1) throw new Error('botão "i" torto: ' + torto + ' px');
  if (!await js('document.querySelector("#tela .topo").innerText.includes("Histórico")')) throw new Error('voltar deveria dizer Histórico');
  await tocar('.gf-periodo button', '3 meses'); if (!await js('document.querySelector("#tela .topo").innerText.includes("Histórico")')) throw new Error('trocar o período perdeu a origem');
  await tocar('#tela .topo a'); await ate('document.querySelector("a.reg-ex")', 'voltou ao Histórico'); const y2 = await js('document.querySelector("#tela").scrollTop'); if (Math.abs(y2 - y) > 2) throw new Error(`a lista não voltou no mesmo ponto: ${y} → ${y2}`);
  await pagina('#/evolucao'); await ate(tem('a.card', 'Leg press'), 'Evolução'); await tocar('a.card', 'Leg press'); await ate('document.querySelector("#graf-forca")', 'detalhe pela Evolução');
  if (!await js('document.querySelector("#tela .topo").innerText.includes("Evolução")')) throw new Error('vindo da Evolução, o voltar deveria dizer Evolução');
  // salvar vazio apaga
  await pagina('#/resumo/n0'); await ate('document.querySelector("#nota-treino")', 'resumo'); await tocar('#nota-treino'); await ate('document.querySelector("#nota-dia")', 'folha'); await digitar('#nota-dia', ''); await tocar('#salvar-nota'); await folhaFechada();
  await ate('document.querySelector("#anotar-treino")', 'nota apagada'); if ('nota' in (await estadoLS()).historico.find((r) => r.id === 'n0')) throw new Error('nota vazia ficou gravada');
});

bloco = 7;
// ===================== Sprint 18 (0.17.0): comparação, tempo previsto, aquecimento, desfazer, novidades =====================
await passo('Resumo compara com o último treino do mesmo dia; Hoje e o dia mostram o tempo previsto pelos treinos feitos', async () => {
  await seed([registro('c2', diasAtras(1), 45), registro('c1', diasAtras(8), 40), registro('c0', diasAtras(15), 40)]); await recarregar();
  await pagina('#/'); await ate(tem('a.card.dia', 'cerca de 50'), 'tempo previsto em Hoje'); await foto('s18-hoje');
  await pagina('#/dia/dia-1'); await ate(tem('.cab-dia', 'cerca de 50'), 'tempo previsto no dia');
  await pagina('#/resumo/c2'); await ate('document.querySelector("#comparacao")', 'comparação'); const t = await js('document.querySelector("#comparacao").innerText');
  if (!t.includes('+180') || !/40 → 45/.test(t) || !t.includes('Leg press')) throw new Error('comparação errada: ' + t);
  await js('document.querySelector("#comparacao").scrollIntoView({ block: "center" }); 0'); await parado(); await foto('s18-comparacao');
  await pagina('#/resumo/c0'); await ate('document.querySelector("#compartilhar-treino")', 'primeiro treino'); if (await js('!!document.querySelector("#comparacao")')) throw new Error('o primeiro treino não tem com o que comparar');
});
await passo('Aquecimento com cargas sugeridas acompanha a carga, e cabe em 375 px e com letra grande', async () => {
  await seed([], 'const x = e.treinos[0].exercicios[1]; x.aquecimento = 2; x.carga = 60;'); await recarregar(); const id = await exId(1), rot = () => js('document.querySelector("#rot-aquec").innerText');
  await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await pagina('#/ex/' + id); await ate('document.querySelector("#rot-aquec")', 'exercício no Smith');
  if (await rot() !== 'Aquecimento: 24 · 42\u00a0kg') throw new Error('aquecimento: ' + await rot()); if (await js('/montar barra|anilha/i.test(document.body.innerText)')) throw new Error('"Montar barra" saiu na 0.27.0'); await parado(); await foto('s18-aquecimento');
  await definirSelect('#carga', 85); if ((await estadoLS()).sessao.cargas[id] !== 85) throw new Error('não usou a carga'); if (await rot() !== 'Aquecimento: 34 · 60\u00a0kg') throw new Error('o aquecimento não acompanhou a carga: ' + await rot());
  await tamanhoTela(375, 667); await pagina('#/dia/dia-1'); await pagina('#/ex/' + id); await ate('document.querySelector("#carga")', '375'); await parado(); const v = await js('[...document.querySelectorAll("#tela button, #tela select")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length'); if (v) throw new Error('vazando em 375 px'); await foto('s18-aquecimento');
  await js("document.documentElement.style.fontSize = '26px'; 0"); await esperar(150); const g = await js('(() => { const b = document.querySelector("#carga").getBoundingClientRect(), m = document.querySelector("[aria-label=\\"1 kg a mais\\"]").getBoundingClientRect(), d = document.querySelector("#desc").getBoundingClientRect(); return { ordem: b.right <= m.left && m.right <= d.left, vaza: d.right <= innerWidth }; })()'); await foto('s18-aquecimento-letra-grande'); await js("document.documentElement.style.fontSize = ''; 0"); if (!g.ordem || !g.vaza) throw new Error('carga desalinhada com letra grande: ' + JSON.stringify(g)); await tamanhoTela(430, 932);
});
await passo('Desfazer: treino, exercício e dia apagados voltam pelo aviso, no mesmo lugar', async () => {
  await seed([registro('u2', diasAtras(1), 45), registro('u1', diasAtras(8), 40)]); await recarregar(); const e0 = await estadoLS();
  await pagina('#/historico'); await ate('document.querySelector("a.reg-link")', 'histórico'); await tocar('button[aria-label="Excluir registro"]'); await ate('document.querySelector("#folha.aberta")', 'confirma'); await tocar('#folha button', 'Excluir'); await folhaFechada();
  await ate(`JSON.parse(localStorage.getItem('${LS}')).historico.length === 1`, 'apagou'); await foto('s18-desfazer'); await tocar('#aviso button', 'Desfazer'); await ate(`JSON.parse(localStorage.getItem('${LS}')).historico.length === 2`, 'voltou');
  if (JSON.stringify((await estadoLS()).historico) !== JSON.stringify(e0.historico)) throw new Error('o histórico não voltou igual');
  await pagina('#/fichas/dia-1'); await ate('document.querySelector(".ex-item")', 'ficha'); await tocar('.ex-item:nth-child(2) button.perigo'); await ate('document.querySelector("#folha.aberta")', 'confirma'); await tocar('#folha button', 'Excluir'); await folhaFechada(); await tocar('#aviso button', 'Desfazer');
  await ate(`JSON.parse(localStorage.getItem('${LS}')).treinos[0].exercicios.length === ${e0.treinos[0].exercicios.length}`, 'exercício voltou'); if (JSON.stringify((await estadoLS()).treinos[0].exercicios.map((x) => x.id)) !== JSON.stringify(e0.treinos[0].exercicios.map((x) => x.id))) throw new Error('ordem mudou');
  await tocar('#tela button', 'Excluir dia'); await ate(tem('#folha h2', 'Excluir este dia?'), 'confirma dia'); await tocar('#folha button.perigo', 'Excluir'); await folhaFechada(); await tocar('#aviso button', 'Desfazer');
  await ate(`JSON.parse(localStorage.getItem('${LS}')).treinos.length === ${e0.treinos.length}`, 'dia voltou'); const e1 = await estadoLS(); if (JSON.stringify([e1.semana, e1.treinos.map((t) => t.id)]) !== JSON.stringify([e0.semana, e0.treinos.map((t) => t.id)])) throw new Error('semana ou ordem dos dias mudou');
});
await passo('Novidades: depois de atualizar, o aviso oferece "Ver novidades" desde a versão anterior; em Mais ficam todas', async () => {
  await js("localStorage.setItem('meutreino:versao-app', '0.15.1'); localStorage.removeItem('meutreino-copia-atualizacao'); 0"); await recarregar(); await ate(avisoTem('Atualizado para 0.34.0'), 'aviso de atualização');
  await tocar('#aviso button', 'Ver novidades'); await ate(tem('#folha.aberta h3', 'Versão 0.34.0'), 'novidades'); if (await js('document.querySelectorAll("#folha .folha-corpo h3").length') !== 5 || await js(tem('#folha h3', 'Versão 0.15.0'))) throw new Error('só as 5 versões mais novas, todas depois da 0.15.1'); await esperar(400); await foto('s18-novidades');
  await tocar('#folha button', 'Entendi'); await folhaFechada(); await pagina('#/mais'); await ate('document.querySelector("#ver-novidades")', 'Mais'); await tocar('#ver-novidades'); await ate(tem('#folha.aberta h3', 'Versão 0.15.0'), 'todas em Mais'); await tocar('#folha button', 'Entendi'); await folhaFechada();
});

// ===================== Sprint 19 (0.18.0) =====================
await passo('Sem internet: abre inteiro mesmo com outra versão publicada pela metade; arquivo faltando mostra ajuda, nunca tela em branco', async () => {
  const quieto = async (f) => { const n = erros.length; try { return await f(); } finally { await esperar(300); erros.length = n; } }; // falha de rede aparece no console: aqui é de propósito
  const reabrir = async () => { await P('Page.reload'); await ate('document.documentElement?.dataset.app === "ok"', 'app aberto', 12000); };
  await seed([registro('o1', diasAtras(1), 45)]); await pagina('#/'); await reabrir(); await ate('navigator.serviceWorker.controller', 'controlado pelo service worker', 12000);
  await quieto(async () => {
    // publicaram uma versão com um módulo novo; a pessoa abre com internet, sem tocar na faixa, e depois fica sem sinal
    opcoes.trocar = { '/js/app.js': "import './modulo-que-so-existe-na-nova.js';" }; await reabrir(); await esperar(1200);
    opcoes.fora = true; await reabrir();
    await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'treino sem internet'); await tocar('a.ex-link'); await ate('document.querySelector("#ajustar-series")', 'exercício sem internet');
    await pagina('#/historico'); await ate('document.querySelector("a.reg-link")', 'histórico sem internet'); await pagina('#/fichas/dia-1/biblioteca'); await ate('document.querySelectorAll("#lista-bib .item-bib").length > 20', 'biblioteca sem internet');
    await ate('[...document.querySelectorAll("#lista-bib .item-bib")].slice(0, 6).every((e) => { const i = e.querySelector("img"); return i && i.complete && i.naturalWidth > 0; })', 'miniaturas sem internet'); await foto('s19-biblioteca-sem-internet');
    // pior caso: falta um arquivo do app e não há internet
    opcoes.trocar = {}; await pagina('#/'); await js('caches.keys().then((ks) => Promise.all(ks.map((k) => caches.open(k).then((c) => c.delete("js/forca.js")))))');
    await P('Page.reload'); await ate('document.querySelector("#socorro-tentar")', 'ajuda em vez de tela em branco', 12000); if (!await js('document.querySelector("#socorro").innerText.includes("guardados neste aparelho")')) throw new Error('a ajuda não tranquiliza sobre os dados'); await foto('s19-socorro');
    opcoes.fora = false; await tocar('#socorro-tentar'); await ate('document.documentElement?.dataset.app === "ok" && document.querySelector("#tela").children.length', 'voltou com internet', 12000);
  }).finally(() => { opcoes.fora = false; opcoes.trocar = {}; });
  if ((await estadoLS()).historico.length !== 1) throw new Error('os dados mudaram');
});

await passo('Histórico longo: abre 20, "Mostrar mais", busca por exercício/mês/nota; ao voltar de um treino, continua na busca e no mesmo ponto', async () => {
  await seed(Array.from({ length: 45 }, (_, i) => registro('l' + i, diasAtras(i + 1), 40)), "e.historico[30].nota = 'joelho reclamou'; e.historico[41].exercicios.push({ exId: 'x', nome: 'Remada curvada', carga: 30, seriesFeitas: 3, seriesTotal: 3, reps: '10' });"); await recarregar();
  await pagina('#/historico'); await ate('document.querySelectorAll("#lista-historico .card").length === 20', 'primeiros 20'); await tocar('#mais-historico'); await ate('document.querySelectorAll("#lista-historico .card").length === 40', 'mais 20'); if (!await js(tem('#mais-historico', '(5)'))) throw new Error('faltam 5');
  await digitar('#busca-historico', 'JOELHO'); await ate('document.querySelectorAll("#lista-historico .card").length === 1', 'busca pela nota'); await js('document.querySelector("#busca-historico").scrollIntoView({ block: "start" }); 0'); await foto('s19-historico-busca');
  await digitar('#busca-historico', 'zzz'); await ate(tem('#lista-historico', 'Nenhum treino encontrado'), 'nada'); await digitar('#busca-historico', 'curvada'); await ate('document.querySelectorAll("#lista-historico .card").length === 1', 'busca pelo exercício');
  await tocar('#lista-historico a.reg-link'); await ate('document.querySelector("#editar-treino")', 'resumo'); await tocar('#tela .topo a'); await ate('document.querySelector("#busca-historico")?.value === "curvada" && document.querySelectorAll("#lista-historico .card").length === 1', 'voltou na busca');
  await pagina('#/'); await pagina('#/historico'); await ate('document.querySelector("#busca-historico")?.value === "" && document.querySelectorAll("#lista-historico .card").length === 20', 'saiu do Histórico: começa do zero');
  await seed([registro('m1', diasAtras(1), 45)]); await recarregar(); await pagina('#/historico'); await ate('document.querySelector("a.reg-link")', 'poucos treinos'); if (await js('!!document.querySelector("#busca-historico")')) throw new Error('com poucos treinos a busca só atrapalha');
});

// ===================== Sprint 20 (0.19.0) =====================
await passo('Meta de carga: definir, barra e quanto falta, aviso de carga parada, meta batida no resumo, tirar', async () => {
  const nomeEx = 'Leg press 45°', rota = '#/evolucao/' + encodeURIComponent(nomeEx);
  await seed([1, 4, 8, 11, 15, 18].map((d, i) => registro('g' + i, diasAtras(d), 40))); await recarregar();
  await pagina(rota); await ate('document.querySelector("#definir-meta")', 'botão de definir'); if (!await js(tem('#carga-parada', 'há 5 treinos'))) throw new Error('carga parada: ' + await js('document.querySelector("#carga-parada")?.innerText'));
  await js('document.querySelector("#definir-meta").scrollIntoView({ block: "center" }); 0'); await foto('s20-carga-parada');
  await tocar('#definir-meta'); await ate('document.querySelector("#folha.aberta #sel-meta")?.value === "44"', 'sugere uns 10% a mais'); await definirSelect('#sel-meta', 50); await tocar('#salvar-meta'); await folhaFechada();
  await ate(tem('#meta-carga', 'faltam 10'), 'faltam 10 kg'); await js('document.querySelector("#meta-carga").scrollIntoView({ block: "center" }); 0'); await esperar(300); await foto('s20-meta'); await recarregar(); await ate(tem('#meta-carga', '50'), 'a meta continua depois de reabrir');
  await pagina('#/evolucao'); await ate(tem('a.card', 'meta 50'), 'meta na lista');
  await alterar(`(e) => { e.historico = [${registro('g9', HOJE, 52)}, ...e.historico]; }`); await recarregar(); await pagina('#/resumo/g9'); await ate(tem('.meta-carga-batida', nomeEx), 'meta batida no resumo'); await js('document.querySelector(".meta-carga-batida").scrollIntoView({ block: "center" }); 0'); await parado(); await foto('s20-meta-batida');
  await pagina(rota); await ate(tem('#meta-carga', 'Meta batida em'), 'batida no exercício'); if (await js('!!document.querySelector("#carga-parada")')) throw new Error('subiu hoje: não está parada');
  await tocar('#meta-carga'); await ate('document.querySelector("#tirar-meta")', 'tirar'); await tocar('#tirar-meta'); await folhaFechada(); await ate('document.querySelector("#definir-meta")', 'sem meta'); if ('metas' in (await estadoLS())) throw new Error('sobrou meta guardada');
});
await passo('Resumo do mês: sinal certo na queda, compara até o mesmo dia e compartilha a imagem do mês', async () => {
  const d = new Date(), dia1 = iso(new Date(d.getFullYear(), d.getMonth(), 1)), ant = (n) => iso(new Date(d.getFullYear(), d.getMonth() - 1, n));
  await seed([registro('r1', dia1, 45), registro('r2', ant(1), 40, '08'), registro('r3', ant(1), 40, '10')]); await recarregar(); await mockCompartilhar('ok');
  await pagina('#/historico'); await ate('document.querySelector("#compartilhar-mes")', 'compartilhar o mês'); const t = await js('document.querySelector("#resumo-mes").innerText');
  if (!/1\s+treino\s+−1/.test(t) || !/6\s+séries\s+−6/.test(t) || !/recorde\s+\+1/.test(t) || !t.includes('até o mesmo dia')) throw new Error('queda com sinal errado: ' + t.replace(/\s+/g, ' '));
  await tocar('#compartilhar-mes'); await ate('document.querySelector("#previa-mes")?.naturalWidth === 1080', 'prévia da imagem'); await esperar(500); await foto('s20-meu-mes');
  await tocar('#enviar-mes'); await ate('window.__compart14 || window.__baixou14', 'compartilhou'); await tocar('#folha .fechar'); await folhaFechada();
});

bloco = 8;
// ===================== Sprint 21 (0.20.0) =====================
await passo('Exercício só hoje: entra pela biblioteca, treina, histórico guarda, ficha não muda; tirar e desfazer; continua depois de reabrir', async () => {
  await seed([registro('e1', diasAtras(3), 40)]); await recarregar(); const e0 = await estadoLS();
  await pagina('#/'); await ate(tem('.ultimo-dia', 'Último há 3 dias'), 'há quantos dias, em Hoje'); await foto('s21-hoje');
  await pagina('#/dia/dia-1'); await ate('document.querySelector("#so-hoje")', 'botão'); await js('document.querySelector("#so-hoje").scrollIntoView({ block: "center" }); 0'); await tocar('#so-hoje'); await ate('document.querySelectorAll("#lista-bib .item-bib").length > 20', 'biblioteca');
  if (!await js(tem('.sub', 'só para o treino de hoje'))) throw new Error('não explica que vale só hoje'); await digitar('#busca-bib', 'voador'); await tocar('#lista-bib .item-bib', 'Voador'); await ate(tem('#adicionar-bib', 'Fazer hoje'), 'prévia'); await tocar('#adicionar-bib'); await folhaFechada();
  await ate(tem('.ex-dia .trocado', 'Só hoje'), 'entrou no dia'); await js('[...document.querySelectorAll(".ex-dia")].at(-1).scrollIntoView({ block: "center" }); 0'); await foto('s21-so-hoje');
  await tocar('button[aria-label="Tirar de hoje: Voador"]'); await ate('!document.querySelector(".ex-dia .trocado")', 'saiu'); await tocar('#aviso button', 'Desfazer'); await ate(tem('.ex-dia .trocado', 'Só hoje'), 'voltou'); await recarregar(); await ate(tem('.ex-dia .trocado', 'Só hoje'), 'continua depois de reabrir');
  await tocar('a.ex-link', 'Voador'); await ate('document.querySelector("#ajustar-series")', 'exercício extra'); await definirSelect('#carga', 25); await digitar('#desc', '45'); await tocar('.serie'); await ate(tem('#ajustar-series', '1 série · 25'), 'marcou');
  await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); if (!await js('document.querySelector(\'button[aria-label="Tirar de hoje: Voador"]\').disabled')) throw new Error('com série marcada não dá para tirar');
  await tocar('button', 'Concluir treino'); await ate('document.querySelector("#folha.aberta")', 'confirma'); await tocar('#folha button', 'Concluir'); await ate('document.querySelector("#compartilhar-treino")', 'resumo');
  const e1 = await estadoLS(), reg = e1.historico[0].exercicios; if (reg.length !== 1 || reg[0].nome !== 'Voador' || reg[0].carga !== 25 || !reg[0].extra) throw new Error('histórico sem o extra: ' + JSON.stringify(reg)); if (JSON.stringify(e1.treinos) !== JSON.stringify(e0.treinos)) throw new Error('a ficha mudou');
  await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'novo treino'); if (await js('!!document.querySelector(".ex-dia .trocado")')) throw new Error('o extra só valia para aquele treino');
});
await passo('Copiar exercício para outro dia (com desfazer) e copiar a ficha em texto', async () => {
  await seed([]); await recarregar(); const e0 = await estadoLS(), id = e0.treinos[0].exercicios[0].id;
  await pagina(`#/fichas/dia-1/ex/${id}`); await ate('document.querySelector("#copiar-dia")', 'botão'); await js('document.querySelector("#copiar-dia").scrollIntoView({ block: "center" }); 0'); await foto('s21-copiar'); await tocar('#copiar-dia'); await ate('document.querySelectorAll("#folha.aberta .copia-dia").length === 2', 'os outros dias'); await tocar('#folha .copia-dia', e0.treinos[1].nome); await folhaFechada();
  const e1 = await estadoLS(), novo = e1.treinos[1].exercicios.at(-1); if (e1.treinos[1].exercicios.length !== e0.treinos[1].exercicios.length + 1 || novo.nome !== e0.treinos[0].exercicios[0].nome || novo.id === id) throw new Error('não copiou'); await tocar('#aviso button', 'Desfazer'); await ate(`JSON.parse(localStorage.getItem('${LS}')).treinos[1].exercicios.length === ${e0.treinos[1].exercicios.length}`, 'desfez');
  await pagina('#/compartilhar-ficha'); await ate('document.querySelector("#ficha-texto")', 'copiar em texto'); if (await js('document.querySelector(".compartilhar").innerText.includes("null")')) throw new Error('"null" solto na tela');
  await js("window.__txt = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__txt = t; return Promise.resolve(); } } }); 0"); await tocar('#ficha-texto'); await ate('window.__txt.includes("1. Leg press 45°: 4 × 10-12")', 'texto da ficha');
  if (await js('/\\bkg\\b|Ana/.test(window.__txt)')) throw new Error('o texto não deveria levar carga nem nome');
});

// ===================== Sprint 22 (0.21.0): treino guiado =====================
await passo('Treino guiado: aquecimento, séries com carga e repetições, descanso com o que vem a seguir, supersérie alternada, desfazer, fazer depois e concluir', async () => {
  // treino curto: A (1 aquecimento + 2 séries), B e C em supersérie (1 série cada), D por tempo (1 série)
  await seed([registro('v0', diasAtras(2), 38)], "const x = e.treinos[0].exercicios; e.treinos[0].exercicios = x.slice(0, 4); x[0].series = 2; x[0].aquecimento = 1; x[0].carga = 40; x[0].descanso = 90; x[1].series = 1; x[1].superserie = true; x[1].carga = 20; x[2].series = 1; x[2].carga = 30; x[3].series = 1; x[3].tipo = 'tempo'; x[3].tempo = 30; x[3].carga = null;"); await recarregar();
  const nomes = (await estadoLS()).treinos[0].exercicios.map((x) => x.nome), id = await exId(0);
  const agora = (n, a) => ate(`document.querySelector("#g-nome")?.textContent.includes(${JSON.stringify(n)}) && document.querySelector("#g-alvo").textContent.includes(${JSON.stringify(a)})`, n + ' ' + a);
  await pagina('#/dia/dia-1'); await ate('document.querySelector("#ir-guiado")', 'botão no dia'); await foto('s22-dia'); await tocar('#ir-guiado');
  await agora(nomes[0], 'Aquecimento 1 de 1 · 20'); await parado(); await foto('s22-aquecimento'); if (await js('getComputedStyle(document.querySelector("#descanso")).display') !== 'none') throw new Error('painel de descanso por baixo');
  await tocar('#g-feito'); await ate('document.querySelector("#g-tempo")', 'descanso na tela'); if (!await js(tem('#g-seguir', 'Série 1 de 2 · 40'))) throw new Error('a seguir: ' + await js('document.querySelector("#g-seguir").innerText')); await parado(); await foto('s22-descanso');
  await tocar('#g-pular'); await agora(nomes[0], 'Série 1 de 2 · 10-12'); await parado(); await foto('s22-serie');
  const cabe = await js('(() => { const b = document.querySelector(".g-extras").getBoundingClientRect().bottom, a = document.querySelector("#abas").getBoundingClientRect().top; return b <= a + 1; })()'); if (!cabe) throw new Error('não cabe sem rolar em 430×932');
  await tocar('button[aria-label="Uma repetição a menos"]'); await tocar('button[aria-label="Uma repetição a menos"]'); await tocar('#g-feito'); await ate('document.querySelector("#g-tempo")', 'descanso'); let s = (await estadoLS()).sessao; if (JSON.stringify(s.porSerie[id][0]) !== '{"carga":40,"reps":10}') throw new Error('série errada: ' + JSON.stringify(s.porSerie[id]));
  await tocar('#g-desfazer'); await agora(nomes[0], 'Série 1 de 2'); if ((await estadoLS()).sessao.feitas[id][0]) throw new Error('não desfez');
  await tocar('#g-feito'); await tocar('#g-pular'); await agora(nomes[0], 'Série 2 de 2'); await definirSelect('#carga', 45); await tocar('#g-feito'); await ate(tem('#g-seguir', nomes[1]), 'próximo exercício'); await tocar('#g-pular');
  await agora(nomes[1], 'Série 1 de 1'); if (!await js('document.querySelector("#g-nome").textContent.startsWith("A1")')) throw new Error('supersérie sem rótulo'); await tocar('#g-feito'); await agora(nomes[2], 'Série 1 de 1'); // A1 → A2 sem descanso
  await tocar('#g-depois'); await agora(nomes[3], '30 s'); await ate('document.querySelector("#cron-botao")', 'cronômetro'); await tocar('#g-feito'); await ate(tem('#g-fim', 'ficou para depois'), 'pendente'); await parado(); await foto('s22-depois');
  await tocar('.g-voltar'); await agora(nomes[2], 'Série 1 de 1'); await tocar('#g-feito'); await ate(tem('#g-fim', 'Treino completo'), 'fim'); await parado(); await foto('s22-fim');
  await tocar('#g-concluir'); await ate('document.querySelector("#compartilhar-treino")', 'resumo'); const reg = (await estadoLS()).historico[0].exercicios; if (reg.length !== 4 || reg[0].aquecFeitas !== 1 || reg[0].porSerie.length !== 2 || reg[0].carga !== 45 || reg[3].tipo !== 'tempo') throw new Error('histórico: ' + JSON.stringify(reg));
});
await passo('Treino guiado: descanso acaba sozinho e mostra a próxima série; sair e voltar continua; cabe em 375×667', async () => {
  await seed([], "const x = e.treinos[0].exercicios; e.treinos[0].exercicios = x.slice(0, 2); x[0].series = 2; x[0].descanso = 2; x[0].carga = 40;"); await recarregar();
  await pagina('#/dia/dia-1'); await tocar('#ir-guiado'); await ate('document.querySelector("#g-feito")', 'guiado'); await tocar('#g-feito'); await ate('document.querySelector("#g-alvo")?.textContent.includes("Série 2 de 2")', 'próxima série sozinha');
  await tocar('#tela .topo a'); await ate(tem('#ir-guiado', 'Continuar no modo guiado'), 'lista'); await tocar('#ir-guiado'); await ate('document.querySelector("#g-alvo")?.textContent.includes("Série 2 de 2")', 'continua de onde parou');
  // descanso que acaba com uma folha aberta: ao fechar, segue; e "Desfazer" não atravessa para outro treino
  await alterar('(e) => { e.treinos[0].exercicios[0].descanso = 3; e.sessao = null; }'); await recarregar(); await ate('document.querySelector("#g-feito")', 'guiado de novo'); await tocar('#g-feito'); await ate('document.querySelector("#g-tempo")', 'descanso'); await js('document.querySelector("#g-seguir").click(); 0');
  await js(`(() => { const f = document.querySelector('#folha'); f.classList.add('aberta'); return 0; })()`); await esperar(3600); if (!await js('!!document.querySelector("#g-tempo")')) throw new Error('trocou a tela por baixo da folha'); await js(`document.querySelector('#folha').classList.remove('aberta'); 0`); await ate('document.querySelector("#g-alvo")?.textContent.includes("Série 2 de 2")', 'seguiu ao fechar a folha');
  await alterar('(e) => { e.sessao = null; }'); await js("location.hash = '#/'; 0"); await recarregar(); await pagina('#/guiado/dia-1'); await ate('document.querySelector("#g-feito")', 'outro treino'); if (await js('!!document.querySelector("#g-desfazer")')) throw new Error('"Desfazer" de outro treino');
  await tocar('#g-feito'); await tocar('#g-pular');
  await tamanhoTela(375, 667); await esperar(200); await parado(); await foto('s22-serie'); const m = await js('(() => { const T = document.querySelector("#tela"); return { rola: T.scrollHeight - T.clientHeight, vaza: [...T.querySelectorAll("button,select")].some((e) => e.getBoundingClientRect().right > innerWidth + 1), feito: document.querySelector("#g-feito").getBoundingClientRect().bottom <= document.querySelector("#abas").getBoundingClientRect().top }; })()');
  if (m.vaza || !m.feito || m.rola > 2) throw new Error('não cabe em 375×667: ' + JSON.stringify(m)); await tamanhoTela(430, 932);
});

// ===================== Sprint 23 (0.22.0): dados à prova de perda =====================
await passo('Cópias automáticas: guarda sozinho, aparece em Mais, dados principais sumidos ou ilegíveis voltam sozinhos, restaurar com desfazer', async () => {
  await semCopias(); await seed([registro('k2', diasAtras(1), 45), registro('k1', diasAtras(8), 40)]); await recarregar(); await pagina('#/mais'); await ate(tem('#estado-copias', 'Cópias automáticas: 1.'), 'guardou na abertura');
  await js('document.querySelector("#ver-copias").scrollIntoView({ block: "center" }); 0'); await parado(); await foto('s23-mais');
  // some tudo do armazenamento principal: o app volta com os treinos
  await js("['meutreino:v1', 'meutreino-copia-atualizacao'].forEach((k) => localStorage.removeItem(k)); 0"); await P('Page.reload'); await ate(avisoTem('Recuperamos seus treinos da cópia automática'), 'recuperou sozinho', 12000); await foto('s23-recuperou');
  if ((await estadoLS()).historico.length !== 2) throw new Error('não voltaram os 2 treinos');
  const erros0 = erros.length; await js("localStorage.removeItem('meutreino-copia-atualizacao'); localStorage.setItem('meutreino:v1', '{lixo3'); 0"); await P('Page.reload'); await ate(avisoTem('Recuperamos a cópia automática'), 'ilegível também volta', 12000); erros.length = erros0; if ((await estadoLS()).historico.length !== 2) throw new Error('ilegível: não voltou');
  // restaurar uma cópia antiga e desfazer
  await alterar(`(e) => { e.historico = [${registro('k3', HOJE, 50)}, ...e.historico]; }`); await recarregar(); await pagina('#/mais'); await ate('document.querySelector("#ver-copias")', 'mais'); await tocar('#ver-copias'); await ate('document.querySelectorAll("#folha.aberta .copia-auto").length === 1', 'uma por dia: a mais nova do dia');
  if (!await js(tem('.copia-auto', '3 treinos'))) throw new Error('a cópia do dia deveria ser a mais nova'); await esperar(300); await foto('s23-copias');
  await tocar('#folha .copia-auto button'); await ate(tem('#folha h2', 'Restaurar esta cópia?'), 'confirma'); await tocar('#folha button', 'Restaurar'); await folhaFechada(); await ate(avisoTem('Cópia restaurada'), 'restaurou'); await tocar('#aviso button', 'Desfazer'); await ate(avisoTem('voltou'), 'desfez');
});
await passo('Importar com treinos dos dois lados: juntar sem repetir (com desfazer), substituir tudo ou cancelar', async () => {
  await seed([registro('j1', diasAtras(1), 45), registro('j2', diasAtras(8), 40)]); await recarregar(); const e0 = await estadoLS();
  const outro = JSON.parse(JSON.stringify(e0)); outro.nome = 'Outro aparelho'; outro.historico = [{ ...e0.historico[1] }, { ...e0.historico[1], id: 'j9', data: diasAtras(20), concluidoEm: diasAtras(20) + 'T10:00:00.000Z' }]; outro.peso = [{ id: 'pz', data: diasAtras(20), kg: 61 }];
  const arq = arqBackup('juntar.json', outro); await pagina('#/mais'); await ate('document.querySelector("#salvar-backup")', 'mais');
  await anexarArquivo(arq); await ate('document.querySelector("#folha.aberta #juntar-backup")', 'pergunta'); await esperar(400); await foto('s23-juntar'); if (!await js(tem('#folha', 'entra 1 treino que falta'))) throw new Error(await js('document.querySelector("#folha").innerText'));
  await tocar('#folha button', 'Cancelar'); await folhaFechada(); if ((await estadoLS()).historico.length !== 2) throw new Error('cancelar mudou');
  await anexarArquivo(arq); await ate('document.querySelector("#folha.aberta #juntar-backup")', 'de novo'); await tocar('#juntar-backup'); await ate(`JSON.parse(localStorage.getItem('${LS}')).historico.length === 3`, 'juntou'); let e1 = await estadoLS(); if (e1.nome !== 'Ana' || e1.peso.length !== 1 || e1.historico.at(-1).id !== 'j9') throw new Error('junção errada'); await folhaFechada();
  await tocar('#aviso button', 'Desfazer'); await ate(`JSON.parse(localStorage.getItem('${LS}')).historico.length === 2`, 'desfez');
  await anexarArquivo(arq); await ate('document.querySelector("#folha.aberta #importar-substituir")', 'mais uma'); await tocar('#importar-substituir'); await ate(`JSON.parse(localStorage.getItem('${LS}')).nome === 'Outro aparelho'`, 'substituiu');
});
await passo('Apagar todos os dados leva também as cópias automáticas', async () => {
  await seed([registro('z1', diasAtras(1), 45)]); await recarregar(); await pagina('#/mais'); await ate(tem('#estado-copias', 'A última é de'), 'há cópias');
  await tocar('button', 'Apagar todos os dados'); await tocar('button', 'Continuar'); await tocar('button', 'Apagar tudo agora'); await ate('document.querySelector("#nome")', 'tela do nome'); await P('Page.reload'); await ate('document.querySelector("#nome")', 'continua vazio: nada foi recuperado');
  await digitar('#nome', 'Teste'); await js("window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })); 0"); await esperar(200); if (await js('document.querySelector("#nome").value') !== 'Teste') throw new Error('o convite de instalar apagou o nome digitado');
  await tocar('button', 'Continuar'); await ate('document.querySelector(".ficha-op")', 'escolha da ficha'); await tocar('.ficha-op'); await ate('document.querySelectorAll("a.card.dia").length === 3', 'app pronto');
});

bloco = 9;
// ===================== Sprint 24 (0.23.0): análises =====================
await passo('Análises: semanas (trocar medida, tocar numa barra), equilíbrio, mapa do ano, hábitos e imagem do ano; cabe em 375 px', async () => {
  await seed([]); await recarregar(); await pagina('#/historico'); await ate(tem('h1', 'Progresso'), 'progresso'); if (await js('!!document.querySelector("#abrir-analises")')) throw new Error('sem treino não há o que analisar');
  await seed(Array.from({ length: 40 }, (_, i) => registro('y' + i, diasAtras(i * 3 + 1), 40 + (39 - i))));
  await alterar('(e) => { for (const r of e.historico) { r.exercicios[0].anim = "leg-press-45"; r.exercicios[1].anim = "cadeira-extensora"; } }'); await recarregar(); await pagina('#/historico'); await ate('document.querySelector("#abrir-analises")', 'entrada'); await tocar('#abrir-analises'); await ate('document.querySelectorAll("#an-semanas .b-item").length === 12', '12 semanas');
  await parado(); await foto('s24-analises'); await tocar('#an-semanas .gf-periodo button', 'Volume'); await tocar('#an-semanas .b-item:nth-of-type(5)'); const t = await js('document.querySelector("#an-semana-sel").innerText'); if (!/\d\d\/\d\d a \d\d\/\d\d: \d treinos?, \d+ séries, [\d.,]+/.test(t)) throw new Error('semana tocada: ' + t);
  await ate(tem('#an-equilibrio', 'Quadríceps'), 'equilíbrio'); await js('document.querySelector("#an-ano").scrollIntoView({ block: "start" }); 0'); await foto('s24-ano'); const n = await js('document.querySelectorAll(".mapa-ano rect:not(.n0):not(.n-futuro)").length'), dias = await js('parseInt(document.querySelector("#an-dias").innerText)'); if (n !== dias) throw new Error('mapa: ' + n + ' marcados, ' + dias + ' dias');
  await tocar('#compartilhar-ano'); await ate('document.querySelector("#previa-mes")?.naturalWidth === 1080', 'imagem do ano'); await esperar(500); await foto('s24-meu-ano'); await tocar('#folha .fechar'); await folhaFechada();
  await tamanhoTela(375, 667); await esperar(200); const v = await js('[...document.querySelectorAll("#tela *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length'); await tamanhoTela(430, 932); if (v) throw new Error('vazando em 375 px: ' + v);
});

// ===================== Sprint 25 (0.24.0): montador de ficha =====================
await passo('Montar uma ficha: escolhas mudam a prévia, trocar e tirar exercício, usar (com cópia e desfazer) e adicionar como novos dias', async () => {
  await seed([registro('w1', diasAtras(2), 47)]); await recarregar(); const e0 = await estadoLS(); await pagina('#/fichas'); await ate('document.querySelector("#montar-ficha")', 'entrada'); await tocar('#montar-ficha'); await ate('document.querySelectorAll(".mo-dia").length === 3', '3 dias'); await parado(); await foto('s25-montar');
  await tocar('#mo-escolhas .pilula', '4 dias'); await ate('document.querySelectorAll(".mo-dia").length === 4', '4 dias'); const n4 = await js('document.querySelectorAll(".mo-ex").length'); await tocar('#mo-escolhas .pilula', 'Curto'); await ate(`document.querySelectorAll(".mo-ex").length < ${n4}`, 'curto tem menos'); await tocar('#mo-escolhas .pilula', 'Normal'); await tocar('#mo-escolhas .pilula', 'Glúteo'); await ate(`document.querySelectorAll(".mo-ex").length > ${n4}`, 'foco tem mais');
  const nome = () => js('document.querySelector(".mo-ex b").innerText'), a = await nome(); await tocar('.mo-ex button[aria-label^="Trocar"]'); if (await nome() === a) throw new Error('não trocou'); const n = await js('document.querySelectorAll(".mo-ex").length'); await tocar('.mo-ex button[aria-label^="Tirar"]'); await ate(`document.querySelectorAll(".mo-ex").length === ${n - 1}`, 'tirou'); await js('document.querySelector(".mo-dia").scrollIntoView({ block: "start" }); 0'); await foto('s25-previa');
  await tocar('#mo-usar'); await ate('document.querySelector("#folha.aberta")', 'confirma'); await tocar('#folha button', 'Usar esta ficha'); await folhaFechada(); await ate(`JSON.parse(localStorage.getItem('${LS}')).treinos.length === 4`, 'ficha nova'); const e1 = await estadoLS(); if (e1.historico.length !== 1 || e1.semana.filter(Boolean).length !== 4) throw new Error('histórico ou semana');
  await tocar('#aviso button', 'Desfazer'); await ate(`JSON.parse(localStorage.getItem('${LS}')).treinos.length === 3`, 'desfez'); if (JSON.stringify((await estadoLS()).treinos) !== JSON.stringify(e0.treinos)) throw new Error('a ficha não voltou igual');
  await pagina('#/montar-ficha'); await ate('document.querySelector("#mo-adicionar")', 'montador'); await tocar('#mo-escolhas .pilula', '2 dias'); await ate('document.querySelectorAll(".mo-dia").length === 2', '2 dias'); await tocar('#mo-adicionar'); await ate(`JSON.parse(localStorage.getItem('${LS}')).treinos.length === 5`, 'adicionou'); if (JSON.stringify((await estadoLS()).semana) !== JSON.stringify(e0.semana)) throw new Error('adicionar não muda a semana');
  await alterar(`(e) => { e.treinos = e.treinos.slice(0, 3); }`); await recarregar();
});

// ===================== Sprint 26 (0.25.0): calendário e exercícios sem carga =====================
await passo('Pôr no calendário: escolhe horário e aviso, entrega o .ics; exercício sem carga evolui em repetições', async () => {
  await seed([registro('s1', diasAtras(1), 45), registro('s2', diasAtras(8), 40)]); await alterar('(e) => { e.historico.forEach((r, i) => r.exercicios.push({ exId: "ab", nome: "Abdominal no solo", anim: "abdominal-solo", seriesFeitas: 3, seriesTotal: 3, reps: "15-20", carga: null, porSerie: [{ carga: null, reps: 20 - i }, { carga: null, reps: 18 }, { carga: null, reps: 15 }] })); }'); await recarregar(); await mockCompartilhar('ok');
  await pagina('#/fichas'); await ate('document.querySelector("#por-calendario")', 'botão'); await tocar('#por-calendario'); await ate('document.querySelector("#folha.aberta #ag-hora")', 'folha'); await definirSelect('#ag-hora', '19:30'); await definirSelect('#ag-aviso', 60); await esperar(300); await foto('s26-calendario');
  await js("window.__ics = null; const f0 = window.File; window.File = class extends f0 { constructor(p, n, o) { super(p, n, o); if (n.endsWith('.ics')) window.__ics = p[0]; } }; 0"); await tocar('#ag-gerar'); await ate('window.__ics', 'arquivo'); const ics = await js('window.__ics'); if (!/DTSTART:\d{8}T193000/.test(ics) || !ics.includes('TRIGGER:-PT60M') || (ics.match(/BEGIN:VEVENT/g) || []).length !== (await estadoLS()).semana.filter(Boolean).length) throw new Error(ics.slice(0, 400)); await tocar('#folha .fechar'); await folhaFechada();
  await pagina('#/historico'); await ate(tem('a.reg-ex', '20 + 18 + 15 reps'), 'repetições no Histórico'); await pagina('#/evolucao'); await ate(tem('a.card', 'sem carga'), 'na lista'); await tocar('a.card', 'Abdominal no solo'); await ate('document.querySelector("svg.graf")', 'gráfico'); const t = await js('document.querySelector("#tela").innerText'); if (!t.includes('53 reps') || !t.includes('+1 reps')) throw new Error('evolução em repetições: ' + t.replace(/\s+/g, ' ')); await parado(); await foto('s26-sem-carga');
});

// ===================== Sprint 27 (0.26.0): instalar, ajuda e resumo completo =====================
await passo('Ajuda com busca; resumo mostra o que foi feito; cartão de instalar só no navegador do celular, e dispensa', async () => {
  await seed([registro('t1', diasAtras(1), 45)]); await alterar('(e) => { e.historico[0].exercicios[0].porSerie = [{ carga: 45, reps: 12 }, { carga: 45, reps: 10 }, { carga: 40, reps: 9 }]; e.historico[0].exercicios[0].nota = "banco 3"; }'); await recarregar();
  await pagina('#/resumo/t1'); await ate(tem('#feito-no-treino', '45 × 12 · 45 × 10 · 40 × 9'), 'séries no resumo'); if (!await js(tem('#feito-no-treino', 'banco 3'))) throw new Error('sem a anotação do dia'); await js('document.querySelector("#feito-no-treino").scrollIntoView({ block: "center" }); 0'); await parado(); await foto('s27-resumo');
  await pagina('#/mais'); await ate('document.querySelector("#abrir-ajuda")', 'ajuda em Mais'); await tocar('#abrir-ajuda'); await ate('document.querySelectorAll(".ajuda-item").length > 15', 'perguntas'); await parado(); await foto('s27-ajuda'); await digitar('#busca-ajuda', 'CALENDARIO'); await ate('document.querySelectorAll(".ajuda-item").length === 1 && document.querySelector(".ajuda-item").open', 'busca abre a resposta'); await digitar('#busca-ajuda', 'xyzw'); await ate(tem('#lista-ajuda', 'Nada encontrado'), 'nada');
  await pagina('#/'); if (await js('!!document.querySelector("#cartao-instalar")')) throw new Error('no computador não oferece instalar');
  await P('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }); await recarregar(); await ate('document.querySelector("#cartao-instalar")', 'cartão no Safari'); await parado(); await foto('s27-instalar-cartao');
  await tocar('#instalar-como'); await ate(tem('#folha.aberta li', 'Adicionar à Tela de Início'), 'passos'); await esperar(300); await foto('s27-instalar'); await tocar('#folha button', 'Entendi'); await folhaFechada(); await tocar('#cartao-instalar button[aria-label^="Dispensar"]'); await ate('!document.querySelector("#cartao-instalar")', 'dispensou'); await recarregar(); if (await js('!!document.querySelector("#cartao-instalar")')) throw new Error('voltou antes de 7 dias');
  await P('Emulation.setUserAgentOverride', { userAgent: '' }); await js("localStorage.removeItem('meutreino:instalar-dispensado'); 0"); await recarregar();
});

bloco = 10;
// ===================== 0.27.0: conforto (não mexe nos treinos) =====================
// texto legível: contraste mínimo de 4,5 (3 para letra grande) em todos os textos visíveis da tela
const JS_CONTRASTE = `(() => { const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }, cor = (s) => { const m = s.match(/[\\d.]+/g).map(Number); return m.length > 3 ? m : [...m, 1]; }, mist = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3]));
  const fundo = (e) => { const p = []; for (let x = e; x; x = x.parentElement) { if (getComputedStyle(x).backgroundImage.includes('gradient')) return null; const c = cor(getComputedStyle(x).backgroundColor); if (c[3] > 0) p.push(c); if (c[3] === 1) break; } let b = cor(getComputedStyle(document.body).backgroundColor).slice(0, 3); for (const c of p.reverse()) b = mist(c, b); return b; }, ruins = [];
  const w = document.createTreeWalker(document.querySelector('#tela'), NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement, c = getComputedStyle(e), r = e.getBoundingClientRect(); if (!w.currentNode.textContent.trim() || !r.width || c.visibility === 'hidden' || e.closest('option,:disabled,svg,.seg,.tipo-seg,[aria-hidden=true]')) continue; const b = fundo(e); if (!b) continue;
    const f = mist(cor(c.color), b), k = (Math.max(lum(f), lum(b)) + 0.05) / (Math.min(lum(f), lum(b)) + 0.05), px = parseFloat(c.fontSize); if (k < (px >= 24 || (px >= 18.6 && +c.fontWeight >= 700) ? 3 : 4.5)) ruins.push(k.toFixed(1) + ' ' + (e.id || e.className) + ' "' + e.textContent.trim().slice(0, 24) + '"'); } return [...new Set(ruins)]; })()`;
const conforto = (o) => js(`localStorage.setItem('meutreino:conforto', ${JSON.stringify(JSON.stringify(o))}); 0`);
const TELAS_CONFORTO = ['#/', '#/dia/dia-1', '#/historico', '#/evolucao', '#/analises', '#/conquistas', '#/fichas', '#/fichas/dia-1/biblioteca', '#/montar-ficha', '#/mais', '#/ajuda', '#/aparencia', '#/resumo/x1'];
await passo('Tema claro: troca na hora, continua ao reabrir, segue o celular no automático, texto legível em todas as telas; os treinos não mudam', async () => {
  await seed([registro('x1', diasAtras(1), 45), registro('x2', diasAtras(8), 40)]); await recarregar(); const semSessao = async () => { const { sessao: _s, ...r } = await estadoLS(); return JSON.stringify(r); }, antes = await semSessao(); const tema = () => js('document.documentElement.dataset.tema'); if (await tema() !== 'escuro') throw new Error('o padrão é o escuro de sempre');
  await pagina('#/mais'); await ate('document.querySelector("#abrir-aparencia")', 'entrada'); await tocar('#abrir-aparencia'); await ate('document.querySelector("[data-opcao=\'tema:claro\']")', 'opções'); await tocar("[data-opcao='tema:claro']"); if (await tema() !== 'claro') throw new Error('não trocou'); await recarregar(); if (await tema() !== 'claro') throw new Error('não lembrou');
  for (const r of TELAS_CONFORTO) { await pagina(r); await esperar(200); await parado(); const x = await js(JS_CONTRASTE); if (x.length) throw new Error('texto difícil de ler no claro em ' + r + ': ' + x.join('; ')); if (['#/', '#/analises'].includes(r)) await foto('c-claro-' + (r.slice(2) || 'hoje')); }
  await conforto({ tema: 'auto' }); await P('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }); await recarregar(); if (await tema() !== 'claro') throw new Error('automático não seguiu o celular claro'); await P('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }); await ate('document.documentElement.dataset.tema === "escuro"', 'seguiu a troca para escuro na hora');
  await P('Emulation.setEmulatedMedia', { features: [] }); if (await semSessao() !== antes) throw new Error('a preferência mexeu nos treinos'); await js("localStorage.removeItem('meutreino:conforto'); 0"); await recarregar();
  for (const r of TELAS_CONFORTO) { await pagina(r); await esperar(200); await parado(); const x = await js(JS_CONTRASTE); if (x.length) throw new Error('texto difícil de ler no escuro em ' + r + ': ' + x.join('; ')); }
});

await passo('Cor de destaque: muda botões e barras na hora, lembra ao reabrir, legível nos dois temas, e volta ao laranja', async () => {
  await pagina('#/aparencia'); await ate("document.querySelector('[data-opcao=\"cor:azul\"]')", 'cores'); await tocar('[data-opcao="cor:azul"]'); await ate('getComputedStyle(document.querySelector("#abas .ativa")).color === "rgb(111, 177, 255)"', 'mudou a cor'); await parado(); await foto('c-cores'); await recarregar(); await ate('getComputedStyle(document.querySelector("#abas .ativa")).color === "rgb(111, 177, 255)"', 'lembrou a cor');
  for (const o of [{ cor: 'azul' }, { cor: 'dourado', tema: 'claro' }, { cor: 'rosa', tema: 'claro' }, { cor: 'roxo' }]) { await conforto(o); await recarregar(); for (const r of ['#/', '#/analises', '#/aparencia']) { await pagina(r); await esperar(150); await parado(); const x = await js(JS_CONTRASTE); if (x.length) throw new Error(JSON.stringify(o) + ' em ' + r + ': ' + x.join('; ')); } }
  await pagina('#/aparencia'); await tocar('[data-opcao="cor:laranja"]'); await tocar('[data-opcao="tema:escuro"]'); await ate('getComputedStyle(document.querySelector("#abas .ativa")).color === "rgb(247, 148, 67)"', 'voltou ao laranja');
});

await passo('Tamanho do texto: aumenta, lembra, e nada vaza na largura nem em 375 px', async () => {
  const px = () => js('parseFloat(getComputedStyle(document.documentElement).fontSize)'); const p0 = await px(); await pagina('#/aparencia'); await ate("document.querySelector('[data-opcao=\"letra:maior\"]')", 'tamanhos'); await tocar('[data-opcao="letra:maior"]'); const p1 = await px(); if (Math.abs(p1 / p0 - 1.25) > 0.02) throw new Error(p0 + ' → ' + p1); await parado(); await foto('c-letra'); await recarregar(); if (Math.abs(await px() - p1) > 0.2) throw new Error('não lembrou');
  await tamanhoTela(375, 667); for (const r of [...TELAS_CONFORTO, '#/ex/' + await exId(1), '#/guiado/dia-1']) { await pagina(r); await esperar(200); await parado(); const v = await js('[...document.querySelectorAll("#tela button, #tela a.btn, #tela select, #tela h1, #tela .card")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && !e.closest(".pilulas") && (b.right > innerWidth + 1 || b.left < -1); }).map((e) => (e.id || e.className) + " " + e.textContent.slice(0, 20)).slice(0, 4).join("; ")'); if (v) throw new Error('vaza em ' + r + ': ' + v); }
  await tamanhoTela(430, 932); await js("localStorage.removeItem('meutreino:conforto'); 0"); await recarregar(); if (await px() !== p0) throw new Error('não voltou ao normal');
});

await passo('Som do descanso: contagem em 3, 2, 1 quando ligada, e o som escolhido no fim', async () => {
  await conforto({ contagem: 'sim', som: 'duplo' }); await seed([], 'e.treinos[0].exercicios[0].descanso = 4;'); await recarregar(); await js("window.__freq = []; const cria = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { const o = cria.call(this); const st = o.start.bind(o); o.start = (t) => { window.__freq.push(o.frequency.value); st(t); }; return o; }; 0");
  await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await tocar('a.ex-link'); await ate('document.querySelector("#ajustar-series")', 'exercício'); await tocar('.serie'); await ate('window.__freq.length >= 5', 'contagem e fim', 9000); const f = await js('window.__freq.map(Math.round).join()'); if (f !== '660,660,660,880,880') throw new Error('sons: ' + f); await js("localStorage.removeItem('meutreino:conforto'); 0"); await recarregar();
});

await passo('Carga com − e +: 1 kg por toque, começa da última vez, não passa de zero, e cabe em 375 px', async () => {
  await seed([registro('q1', diasAtras(3), 42.5)]); await recarregar(); await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await tocar('a.ex-link'); await ate('document.querySelector(".carga-passos")', 'exercício'); const v = () => js('document.querySelector("#carga").value');
  await tocar('[aria-label="1 kg a mais"]'); if (await v() !== '42.5') throw new Error('sem carga, começa da última vez: ' + await v()); await tocar('[aria-label="1 kg a mais"]'); await tocar('[aria-label="1 kg a mais"]'); await tocar('[aria-label="1 kg a menos"]'); if (await v() !== '43.5' || Object.values((await estadoLS()).sessao.cargas)[0] !== 43.5) throw new Error('carga: ' + await v());
  await definirSelect('#carga', 0); await tocar('[aria-label="1 kg a menos"]'); if (await v() !== '0') throw new Error('abaixo de zero'); await parado(); await foto('c-carga'); await tamanhoTela(375, 667); await esperar(200); const c = await js('(() => { const s = document.querySelector("#carga"); return s.scrollWidth <= s.clientWidth + 2 && document.querySelector("[aria-label=\\"1 kg a mais\\"]").getBoundingClientRect().right <= document.querySelector("#desc").getBoundingClientRect().left - 7; })()'); await tamanhoTela(430, 932); if (!c) throw new Error('não cabe em 375 px');
});

await passo('Deslizar na animação troca de exercício; arrastar pouco ou na vertical não troca', async () => {
  await seed([]); await recarregar(); await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await tocar('a.ex-link'); await ate('document.querySelector(".deslizavel")', 'exercício'); const h0 = await js('location.hash'), nomes = (await estadoLS()).treinos[0].exercicios.map((x) => x.nome);
  const arrasta = async (dx, dy) => { await parado(); const c = await js('(() => { const r = document.querySelector(".deslizavel").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()'); await P('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'left', clickCount: 1 }); await P('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x + dx, y: c.y + dy, button: 'left' }); await P('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x + dx, y: c.y + dy, button: 'left', clickCount: 1 }); await esperar(300); };
  await arrasta(-30, 0); await arrasta(-70, 160); if (await js('location.hash') !== h0) throw new Error('trocou sem querer'); await arrasta(120, 0); if (await js('location.hash') !== h0) throw new Error('não há anterior ao primeiro'); await arrasta(-140, 10); await ate(tem('h1', nomes[1]), 'próximo'); await arrasta(140, -10); await ate(tem('h1', nomes[0]), 'anterior');
});

await passo('Cabeçalho com "voltar" fica à vista ao rolar', async () => {
  await seed(Array.from({ length: 6 }, (_, i) => registro('f' + i, diasAtras(i + 1), 40))); await recarregar(); await pagina('#/analises'); await ate('document.querySelector("#an-habitos")', 'análises'); await parado(); await js('document.querySelector("#tela").scrollTop = 900; 0'); await esperar(200);
  const r = await js('(() => { const b = document.querySelector("#tela .topo a").getBoundingClientRect(), e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { topo: b.top, livre: !!e?.closest(".topo") }; })()'); if (r.topo < -1 || r.topo > 80 || !r.livre) throw new Error(JSON.stringify(r)); await foto('c-cabecalho'); await tocar('#tela .topo a'); await ate(tem('h1', 'Progresso'), 'voltou');
});

await passo('Tocar na aba atual volta ao topo sem trocar de tela', async () => {
  await pagina('#/fichas'); await ate('document.querySelector("#montar-ficha")', 'fichas'); await parado(); await js('document.querySelector("#tela").scrollTop = 700; 0'); await tocar('#abas [data-aba=fichas]'); await ate('document.querySelector("#tela").scrollTop < 5', 'topo'); if (await js('location.hash') !== '#/fichas') throw new Error('trocou de tela');
  await pagina('#/evolucao'); await ate(tem('h1', 'Progresso'), 'evolução'); await js('document.querySelector("#tela").scrollTop = 400; 0'); const y = await js('document.querySelector("#tela").scrollTop'); await tocar('#abas [data-aba=progresso]'); await ate('document.querySelector("#tela").scrollTop < 5', 'topo'); if (y > 0 && await js('location.hash') !== '#/evolucao') throw new Error('saiu da Evolução');
});

await passo('Tocar na animação amplia; fechar volta ao exercício', async () => {
  await seed([]); await recarregar(); await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await tocar('a.ex-link'); await ate('document.querySelector(".deslizavel")', 'exercício'); const h0 = await js('location.hash'); await tocar('.deslizavel'); await ate('document.querySelector("#folha.aberta .anim-grande img")', 'ampliada'); await esperar(400); await foto('c-ampliada');
  const larg = () => js('(() => { const q = document.querySelector(".anim-grande .anim"), i = q.querySelector("img"); return { img: i.getBoundingClientRect().width / q.clientWidth, rola: q.scrollWidth > q.clientWidth + 50, meio: q.scrollLeft > 20 }; })()'); await tocar('#anim-perto'); const z = await larg(); if (z.img < 1.7 || !z.rola || !z.meio) throw new Error('não chegou perto: ' + JSON.stringify(z)); await foto('c-perto'); await tocar('.anim-grande .anim'); const n = await larg(); if (n.img > 1 || n.rola) throw new Error('não voltou: ' + JSON.stringify(n)); await tocar('#folha button', 'Fechar'); await folhaFechada(); if (await js('location.hash') !== h0) throw new Error('trocou de tela');
});

await passo('Hora prevista para acabar aparece com o treino em andamento', async () => {
  await seed([]); await recarregar(); await pagina('#/dia/dia-1'); await ate('document.querySelector("#dia-feitas")', 'dia'); if (await js(tem('#dia-feitas', 'Termina'))) throw new Error('antes de começar não mostra'); await tocar('a.ex-link'); await ate('document.querySelector(".serie")', 'exercício'); await tocar('.serie'); await pagina('#/dia/dia-1'); await ate('/Termina por volta das \\d\\d:\\d\\d/.test(document.querySelector("#dia-feitas")?.innerText || "")', 'hora prevista'); await parado(); await foto('c-termino');
});

await passo('Vibração curta ao marcar, e nenhuma com som e vibração desligados', async () => {
  await seed([]); await recarregar(); await js("window.__vib = []; navigator.vibrate = (x) => { window.__vib.push(x); return true; }; 0"); await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await tocar('a.ex-link'); await ate('document.querySelector(".serie")', 'exercício'); await tocar('.serie'); if (await js('JSON.stringify(window.__vib)') !== '[25]') throw new Error(await js('JSON.stringify(window.__vib)'));
  await seed([], 'e.config.som = false;'); await recarregar(); await js("window.__vib = []; navigator.vibrate = (x) => { window.__vib.push(x); return true; }; 0"); await ate('document.querySelector("#tela").children.length', 'app'); await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await tocar('a.ex-link'); await ate('document.querySelector(".serie")', 'exercício'); await tocar('.serie'); if (await js('window.__vib.length')) throw new Error('vibrou desligado');
});

bloco = 11;
// ===================== Sprint 28 (0.28.0): academia cheia, férias e volta =====================
// o mesmo teste de contraste, numa parte qualquer da página (a folha fica fora do #tela)
const contrasteDe = (sel) => js(JS_CONTRASTE.replace("document.querySelector('#tela')", `document.querySelector('${sel}')`));
/** Abre a tela (preparar) nos dois temas, cobra o contraste e tira a foto; volta ao tema escuro de sempre. */
const nosDoisTemas = async (nome, preparar, sel = '#tela') => {
  for (const tema of ['claro', 'escuro']) {
    await conforto({ tema }); await recarregar(); await preparar(); await esperar(250); await parado();
    const ruins = await contrasteDe(sel); if (ruins.length) throw new Error(`texto difícil de ler em ${nome} (${tema}): ${ruins.join('; ')}`);
    await foto(`s28-${nome}-${tema}`);
  }
  await js("localStorage.removeItem('meutreino:conforto'); 0");
};
/** Nada vaza na largura da tela (ou da folha). */
const semVazar = async (sel, onde) => { const v = await js(`[...document.querySelectorAll('${sel} button, ${sel} a.btn, ${sel} select, ${sel} input, ${sel} h1, ${sel} h2, ${sel} h3, ${sel} .card')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && !e.closest('.pilulas') && (b.right > innerWidth + 1 || b.left < -1); }).map((e) => (e.id || e.className) + ' ' + e.textContent.slice(0, 20)).slice(0, 4).join('; ')`); if (v) throw new Error(`vaza em ${onde}: ${v}`); };
/** Um treino inventado com os exercícios dados: [[nome, carga], ...]. */
const treinoDe = (id, data, itens) => `{ id: '${id}', data: '${data}', treinoId: 'dia-1', treinoNome: 'Dia 1', concluidoEm: '${data}T10:50:00.000Z', iniciadoEm: '${data}T10:00:00.000Z', exercicios: [${itens.map(([nome, carga]) => `{ exId: 'x-${id}', nome: '${nome}', carga: ${carga}, seriesFeitas: 3, seriesTotal: 3, reps: '10-12' }`).join(',')}] }`;
const titulosDaFolha = () => js('[...document.querySelectorAll("#folha .folha-corpo h3")].map((x) => x.textContent).join("|")');
await passo('S28 máquina ocupada: "Trocar hoje" mostra o mesmo músculo primeiro, com a última carga, e a troca já entra com ela (dia e guiado)', async () => {
  await seed([treinoDe('m1', diasAtras(2), [['Cadeira extensora', 35], ['Stiff com barra', 24]])]); await recarregar();
  const abrir = async () => { await pagina('#/dia/dia-1'); await ate('document.querySelector(".troca-hoje")', 'botão trocar'); await tocar('.troca-hoje'); await ate('document.querySelector("#folha.aberta .grade-anim")', 'folha trocar hoje'); await esperar(300); };
  await nosDoisTemas('trocar-hoje', abrir, '#folha'); await recarregar(); await abrir();
  if (await titulosDaFolha() !== 'Mesmo músculo|Da ficha de hoje|Outros exercícios') throw new Error('grupos: ' + await titulosDaFolha());
  const mesmo = await js('[...document.querySelector("#folha .grade-anim").querySelectorAll(".op-anim > span:not(.mini-anim)")].map((x) => x.textContent).join("|")');
  if (!mesmo.startsWith('Agachamento no smith|Cadeira extensora|Passada/afundo com halteres')) throw new Error('mesmo músculo: ' + mesmo);
  const nomes = await js('[...document.querySelectorAll("#folha .op-anim > span:not(.mini-anim)")].map((x) => x.textContent)');
  if (new Set(nomes).size !== nomes.length) throw new Error('exercício repetido entre os grupos: ' + nomes.join());
  if (!await js(tem('#folha .op-anim', 'Última: 35')) || !await js(tem('#folha .op-anim', 'Última: 24')) || await js('document.querySelectorAll("#folha .op-carga").length') !== 2) throw new Error('última carga só em quem já foi feito');
  await tamanhoTela(375, 667); await esperar(200); await semVazar('#folha', 'folha em 375'); await foto('s28-trocar-hoje'); await tamanhoTela(430, 932); await esperar(200);
  await tocar('#folha .op-anim', 'Cadeira extensora'); await folhaFechada();
  let e = await estadoLS(); const id = e.treinos[0].exercicios[0].id;
  if (e.sessao.cargas[id] !== 35) throw new Error('entrou sem a última carga: ' + e.sessao.cargas[id]);
  await ate(tem('.ex-dia', '35\u00a0kg'), 'carga no cartão do dia');
  // no guiado: trocar por um de outro dia, sem carga na ficha, mas com histórico
  await pagina('#/guiado/dia-1'); await ate('document.querySelector("#g-trocar")', 'trocar no guiado'); await tocar('#g-trocar'); await ate('document.querySelector("#folha.aberta .grade-anim")', 'folha no guiado'); await esperar(300);
  await tocar('#folha .op-anim', 'Stiff com barra'); await folhaFechada(); await ate(tem('#g-nome', 'Stiff com barra'), 'trocado no guiado');
  if (await js('document.querySelector("#carga").value') !== '24') throw new Error('guiado sem a última carga: ' + await js('document.querySelector("#carga").value'));
  // sem histórico, continua vazia
  await tocar('#g-trocar'); await ate('document.querySelector("#folha.aberta .grade-anim")', 'folha de novo'); await esperar(300); await tocar('#folha .op-anim', 'Mesa flexora'); await folhaFechada();
  if (await js('document.querySelector("#carga").value') !== '') throw new Error('sem histórico deveria vir vazia');
});

/** A tela do exercício tem de caber sem rolar. */
const semRolar = async (onde) => { const sobra = await js('(() => { const t = document.querySelector("#tela"); return t.scrollHeight - t.clientHeight; })()'); if (sobra > 1) throw new Error(`a tela do exercício rola ${sobra} px em ${onde}`); };
const abrirExercicio = async (i = 0) => { await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await pagina('#/ex/' + await exId(i)); await ate('document.querySelector("#carga")', 'exercício'); await parado(); };
await passo('S28 volta sem exagero: 14 dias parado sugere uns 10% a menos (nunca aumento), sem mudar a carga sozinho; com 13 dias, como antes', async () => {
  await seed([treinoDe('v1', diasAtras(13), [['Leg press 45°', 40]])]); await recarregar(); await abrirExercicio();
  if (!await js(tem('.sugestao', 'Que tal 42\u00a0kg hoje? (+2\u00a0kg)'))) throw new Error('13 dias deveria ser como antes: ' + await js('document.querySelector(".sugestao")?.textContent'));
  await seed([treinoDe('v1', diasAtras(20), [['Leg press 45°', 40]])]); await recarregar();
  await nosDoisTemas('volta-leve', () => abrirExercicio()); await recarregar(); await abrirExercicio();
  if (await js('document.querySelector(".sugestao")?.textContent') !== 'Voltando agora? Que tal 36\u00a0kg') throw new Error('texto: ' + await js('document.querySelector(".sugestao")?.textContent'));
  if (await js('document.querySelector("#carga").value') !== '' || (await estadoLS()).sessao.cargas[await exId(0)] !== null) throw new Error('a carga mudou sem o toque');
  await semRolar('430x932'); await tamanhoTela(375, 667); await esperar(250); await semRolar('375x667'); await semVazar('#tela', 'exercício em 375'); await foto('s28-volta-leve'); await tamanhoTela(430, 932); await esperar(200);
  await tocar('.sugestao'); await ate('document.querySelector("#carga").value === "36"', 'sugestão aplicada'); if ((await estadoLS()).sessao.cargas[await exId(0)] !== 36 || await js('!!document.querySelector(".sugestao")')) throw new Error('não salvou a sugestão');
  // o aviso de carga parada some depois de 14 dias, para não pedir mais esforço de quem está voltando
  await seed([1, 4, 8, 11, 15, 18].map((d, i) => treinoDe('p' + i, diasAtras(d + 14), [['Leg press 45°', 40]]))); await recarregar();
  await pagina('#/evolucao/' + encodeURIComponent('Leg press 45°')); await ate('document.querySelector("#definir-meta")', 'evolução'); if (await js('!!document.querySelector("#carga-parada")')) throw new Error('aviso de carga parada depois de 15 dias sem fazer');
});

const dm = (d) => d.slice(8) + '/' + d.slice(5, 7);
const semanaDeTreinos = (atras) => [0, 2, 4].map((d) => treinoDe(`w${atras}-${d}`, diaDaSemana(d - 7 * atras), [['Leg press 45°', 40]]));
await passo('S28 férias: marcar em Mais; Hoje mostra "Em pausa até", a sequência fica, o calendário marca os dias com legenda', async () => {
  await seed([...semanaDeTreinos(1), ...semanaDeTreinos(2)]); await recarregar();
  const antes = (await estadoLS()).pausas; if (antes) throw new Error('não deveria haver pausa');
  await pagina('#/'); await ate(tem('#meta-semana', 'nesta semana'), 'cartão normal'); if (!await js(tem('#seq-meta', '2 semanas'))) throw new Error('sequência de partida: ' + await js('document.querySelector("#meta-semana").innerText'));
  const abrirFolha = async () => { await pagina('#/mais'); await ate('document.querySelector("#marcar-pausa")', 'seção Férias'); await js('document.querySelector("#ferias").scrollIntoView({ block: "center" }); 0'); await tocar('#marcar-pausa'); await ate('document.querySelector("#folha.aberta #pausa-ini")', 'folha de férias'); };
  await nosDoisTemas('ferias-folha', abrirFolha, '#folha'); await recarregar(); await abrirFolha();
  if (await js('document.querySelector("#pausa-ini").value') !== HOJE || await js('document.querySelector("#pausa-fim").value') !== '') throw new Error('padrão: começa hoje, sem data de volta');
  // data errada: avisa e não fecha
  await definirData('#pausa-ini', diasAtras(3)); await definirData('#pausa-fim', diasAtras(9)); await tocar('#salvar-pausa'); await ate(tem('#folha .erro', 'antes do começo'), 'erro da data'); if ((await estadoLS()).pausas) throw new Error('gravou data errada');
  await definirData('#pausa-fim', diasAtras(-10)); await tocar('#salvar-pausa'); await folhaFechada();
  let e = await estadoLS(); if (JSON.stringify(e.pausas) !== JSON.stringify([{ ini: diasAtras(3), fim: diasAtras(-10) }])) throw new Error('gravou: ' + JSON.stringify(e.pausas));
  await ate(tem('#ferias', 'Em pausa até ' + dm(diasAtras(-10))), 'Mais mostra a pausa');
  await nosDoisTemas('ferias-mais', async () => { await pagina('#/mais'); await ate('document.querySelector("#voltar-agora")', 'voltar agora'); await js('document.querySelector("#ferias").scrollIntoView({ block: "center" }); 0'); });
  await nosDoisTemas('ferias-hoje', async () => { await pagina('#/'); await ate('document.querySelector("#meta-semana.pausada")', 'cartão em pausa'); });
  await recarregar(); await pagina('#/'); await ate('document.querySelector("#meta-semana.pausada")', 'cartão');
  if (!await js(tem('#meta-semana', 'Em pausa até ' + dm(diasAtras(-10))))) throw new Error('texto: ' + await js('document.querySelector("#meta-semana").innerText'));
  if (await js(tem('#meta-semana', 'nesta semana'))) throw new Error('nas férias não há cobrança');
  if (!await js(tem('#seq-meta', '2 semanas'))) throw new Error('a sequência deveria ficar guardada');
  await nosDoisTemas('ferias-calendario', async () => { await pagina('#/calendario'); await ate('document.querySelector(".cal .cal-leg")', 'legenda'); await js('document.querySelector(".cal").scrollIntoView({ block: "end" }); 0'); });
  await recarregar(); await pagina('#/calendario'); await ate('document.querySelector(".cal-dia.pausa")', 'dias em pausa');
  const anel = await js('(() => { const c = getComputedStyle(document.querySelector(".cal-dia.pausa:not(.treinou)")); return c.outlineStyle + " " + c.outlineWidth; })()'); if (!anel.startsWith('dashed')) throw new Error('o dia em pausa precisa de traço, não só cor: ' + anel);
  if (!await js('[...document.querySelectorAll(".cal-dia.pausa")].every((x) => /em pausa/.test(x.getAttribute("aria-label")))')) throw new Error('leitor de tela não sabe da pausa');
  if (!await js(tem('.sequencia', '2 semanas'))) throw new Error('sequência do calendário: ' + await js('document.querySelector(".sequencia").innerText'));
  await tamanhoTela(375, 667); await esperar(200); await semVazar('#tela', 'calendário em 375'); await pagina('#/mais'); await ate('document.querySelector("#ferias")', 'mais'); await semVazar('#tela', 'Mais em 375'); await pagina('#/'); await ate('document.querySelector("#meta-semana")', 'hoje'); await semVazar('#tela', 'Hoje em 375'); await tamanhoTela(430, 932);
});

await passo('S28 férias: treinar na pausa registra normal; "Voltar agora", editar e apagar (com Desfazer); juntar backup une; apagar tudo leva', async () => {
  await seed([...semanaDeTreinos(1)], `e.pausas = [{ ini: '${diasAtras(3)}', fim: null }];`); await recarregar();
  await abrirExercicio(); await tocar('.serie'); await ate('document.querySelector(".serie.feita")', 'série'); await tocar('#descanso .pular'); await tocar('#descanso .pular'); await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await tocar('button', 'Concluir treino'); await ate('document.querySelector("#folha.aberta")', 'confirma'); await tocar('#folha button', 'Concluir'); await ate(tem('h2', 'Recordes do dia'), 'resumo');
  let e = await estadoLS(); if (e.historico.length !== 4 || e.historico[0].data !== HOJE || e.pausas.length !== 1) throw new Error('treino na pausa: ' + e.historico.length);
  await recarregar(); // o painel de descanso fechado continua na página, invisível, e atrapalharia a medida de espaçamento
  await pagina('#/mais'); await ate(tem('#ferias', 'Em pausa'), 'pausa aberta'); await js('document.querySelector("#ferias").scrollIntoView({ block: "center" }); 0'); await tocar('#voltar-agora'); await ate(tem('#ferias', 'Sem pausa agora'), 'voltou');
  e = await estadoLS(); if (JSON.stringify(e.pausas) !== JSON.stringify([{ ini: diasAtras(3), fim: diasAtras(1) }])) throw new Error('"Voltar agora" termina ontem: ' + JSON.stringify(e.pausas));
  await tocar('#aviso button', 'Desfazer'); await ate(tem('#ferias', 'Em pausa'), 'desfez'); e = await estadoLS(); if (e.pausas[0].fim !== null) throw new Error('desfazer não voltou');
  await tocar('#editar-pausa'); await ate('document.querySelector("#folha.aberta #apagar-pausa")', 'editar'); await definirData('#pausa-fim', diasAtras(-5)); await tocar('#pausa-sem-data'); if (await js('document.querySelector("#pausa-fim").value') !== '') throw new Error('"Sem data de volta" não limpou'); await definirData('#pausa-fim', diasAtras(-5)); await tocar('#salvar-pausa'); await folhaFechada(); await ate(tem('#ferias', dm(diasAtras(-5))), 'data nova');
  await tocar('#editar-pausa'); await ate('document.querySelector("#folha.aberta #apagar-pausa")', 'editar de novo'); await js('document.querySelector("#apagar-pausa").scrollIntoView({ block: "center" }); 0'); await tocar('#apagar-pausa'); await folhaFechada(); if ('pausas' in (await estadoLS())) throw new Error('não apagou'); await tocar('#aviso button', 'Desfazer'); await ate(tem('#ferias', 'Em pausa até ' + dm(diasAtras(-5))), 'voltou');
  // uma pausa antiga aparece na lista e edita; juntar um backup com outra pausa une as duas
  e = await estadoLS();
  const outro = { app: 'MeuTreino', ...e, pausas: [{ ini: '2026-01-05', fim: '2026-01-19' }] };
  await pagina('#/mais'); await ate('document.querySelector("#ferias")', 'mais'); await anexarArquivo(arqBackup('ferias.json', outro)); await ate('document.querySelector("#folha.aberta #juntar-backup")', 'juntar ou substituir');
  if (!await js(tem('#folha', 'As férias marcadas no backup também entram'))) throw new Error('não avisou das férias'); await tocar('#juntar-backup'); await folhaFechada(); await ate(tem('#ferias', '05/01/2026 a 19/01/2026'), 'uniu');
  e = await estadoLS(); if (e.pausas.length !== 2 || e.historico.length !== 4) throw new Error('juntou: ' + JSON.stringify(e.pausas) + e.historico.length);
  await js('document.querySelector("#ferias").scrollIntoView({ block: "center" }); 0'); await parado(); await foto('s28-ferias-lista');
  await js('document.querySelector(".apagar button").scrollIntoView({ block: "center" }); 0'); await tocar('.apagar button', 'Apagar todos os dados'); await tocar('.apagar button', 'Continuar'); await tocar('.apagar button', 'Apagar tudo agora'); await ate('document.querySelector("#nome")', 'volta à tela do nome');
  if ('pausas' in (await estadoLS())) throw new Error('apagar tudo deixou férias'); await semCopias();
});

const cardioLS = async () => (await estadoLS()).cardio || [];
const listaDoHistorico = () => js('[...document.querySelectorAll("#lista-historico > .card")].map((x) => x.classList.contains("cardio-item") ? "cardio " + x.querySelector(".nome").textContent : "treino " + x.querySelector(".mudo").textContent).join("|")');
const folhaDeCardio = async (sel, texto = '') => { await tocar(sel, texto); await ate('document.querySelector("#folha.aberta #cardio-min")', 'folha de cardio'); await esperar(300); };
const salvarCardio = async () => { await js('document.querySelector("#salvar-cardio").scrollIntoView({ block: "center" }); 0'); await tocar('#salvar-cardio'); };
const rotuloCheio = (sel) => js(`[...document.querySelectorAll('${sel} button, ${sel} a.btn')].filter((e) => e.getBoundingClientRect().width && getComputedStyle(e).backgroundColor === getComputedStyle(document.documentElement).getPropertyValue('--laranja').trim().replace(/^#(..)(..)(..)$/, (m, r, g, b) => 'rgb(' + [r, g, b].map((x) => parseInt(x, 16)).join(', ') + ')')).map((e) => e.textContent.trim()).join('|')`);
await passo('S28 cardio: registrar no resumo do treino e no Histórico (também com data passada); editar e apagar com "Desfazer"; não conta como treino', async () => {
  await seed([treinoDe('c1', diasAtras(1), [['Leg press 45°', 40]])]); await recarregar();
  await abrirExercicio(); await tocar('.serie'); await ate('document.querySelector(".serie.feita")', 'série'); await tocar('#descanso .pular'); await tocar('#descanso .pular'); await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await tocar('button', 'Concluir treino'); await ate('document.querySelector("#folha.aberta")', 'confirma'); await tocar('#folha button', 'Concluir'); await ate(tem('h2', 'Recordes do dia'), 'resumo');
  const rota = await js('location.hash');
  await recarregar(); await pagina('#/'); await ate('document.querySelector("#meta-semana")', 'hoje'); const meta = await js('document.querySelector("#meta-semana").innerText');
  const abrirResumo = async () => { await pagina('#/'); await pagina(rota); await ate('document.querySelector("#registrar-cardio")', '"+ Cardio" no resumo'); };
  await nosDoisTemas('cardio-folha', async () => { await abrirResumo(); await folhaDeCardio('#registrar-cardio'); }, '#folha');
  await recarregar(); await abrirResumo(); await folhaDeCardio('#registrar-cardio');
  const padrao = await js('["#cardio-tipo", "#cardio-data", "#cardio-min", "#cardio-km"].map((s) => document.querySelector(s).value).join("|")');
  if (padrao !== `esteira|${HOJE}||`) throw new Error('padrão: ' + padrao);
  if (await rotuloCheio('#folha') !== 'Salvar') throw new Error('um só botão cheio na folha: ' + await rotuloCheio('#folha'));
  await salvarCardio(); await ate(tem('#folha .erro', 'Minutos: de 1 a 600'), 'erro dos minutos');
  await digitar('#cardio-min', '25'); await digitar('#cardio-km', '201'); await salvarCardio(); await ate(tem('#folha .erro', 'Distância: de 0 a 200'), 'erro da distância');
  await definirData('#cardio-data', diasAtras(-2)); await digitar('#cardio-km', '3,5'); await salvarCardio(); await ate(tem('#folha .erro', 'não pode ser no futuro'), 'erro da data');
  if ((await cardioLS()).length) throw new Error('gravou com erro');
  await definirData('#cardio-data', HOJE); await salvarCardio(); await folhaFechada(); await ate(tem('#cardio-resumo .cardio-item', '25\u00a0min · 3,5\u00a0km'), 'cartão no resumo');
  let e = await estadoLS(); const c = e.cardio[0];
  if (e.cardio.length !== 1 || c.data !== HOJE || c.tipo !== 'esteira' || c.min !== 25 || c.km !== 3.5 || e.historico.length !== 2) throw new Error('gravou: ' + JSON.stringify(e.cardio) + ' / ' + e.historico.length);
  const cheios = await rotuloCheio('#tela'); if (cheios !== 'Voltar ao início') throw new Error('um só botão cheio no resumo: ' + cheios);
  await nosDoisTemas('cardio-resumo', async () => { await abrirResumo(); await js('document.querySelector("#cardio-resumo").scrollIntoView({ block: "center" }); 0'); });
  await recarregar(); await tamanhoTela(375, 667); await abrirResumo(); await semVazar('#tela', 'resumo em 375'); await folhaDeCardio('#registrar-cardio'); await semVazar('#folha', 'folha em 375'); await foto('s28-cardio-folha'); await tocar('#folha .folha-cab button'); await folhaFechada(); await tamanhoTela(430, 932); await esperar(200);
  // editar (tira a distância) e apagar com Desfazer, ainda no resumo
  await folhaDeCardio('#cardio-resumo .cardio-abrir'); if (!await js(tem('#folha h2', 'Editar cardio')) || await js('document.querySelector("#cardio-min").value + "|" + document.querySelector("#cardio-km").value') !== '25|3,5') throw new Error('edição sem os valores');
  await digitar('#cardio-min', '30'); await definirData('#cardio-km', ''); await salvarCardio(); await folhaFechada(); e = await estadoLS();
  if (e.cardio.length !== 1 || e.cardio[0].id !== c.id || e.cardio[0].min !== 30 || 'km' in e.cardio[0]) throw new Error('editou: ' + JSON.stringify(e.cardio));
  await tocar('#cardio-resumo .cardio-item .perigo'); await ate(tem('#folha', 'Apagar este cardio?'), 'confirma'); await tocar('#folha button', 'Apagar'); await folhaFechada(); if ('cardio' in (await estadoLS())) throw new Error('não apagou');
  if (await js('!!document.querySelector("#cardio-resumo .cardio-item")')) throw new Error('o cartão continuou');
  await tocar('#aviso button', 'Desfazer'); await ate('document.querySelector("#cardio-resumo .cardio-item")', 'voltou'); if ((await cardioLS()).length !== 1) throw new Error('desfazer');
  // não conta na meta da semana
  await pagina('#/'); await ate('document.querySelector("#meta-semana")', 'hoje'); if (await js('document.querySelector("#meta-semana").innerText') !== meta) throw new Error('o cardio mexeu na meta: ' + await js('document.querySelector("#meta-semana").innerText'));
  // no Histórico, com data passada: cai no lugar certo, depois do treino do mesmo dia
  await pagina('#/historico'); await ate('document.querySelector("#adicionar-cardio")', 'histórico'); await folhaDeCardio('#adicionar-cardio');
  await definirSelect('#cardio-tipo', 'caminhada'); await digitar('#cardio-min', '40'); await definirData('#cardio-data', diasAtras(10)); await salvarCardio(); await folhaFechada(); await ate(tem('#lista-historico .cardio-item', 'Caminhada'), 'na lista');
  const hoje2 = await js(`(() => { const [a, m, d] = '${HOJE}'.split('-'); return d + '/' + m; })()`);
  const lista = (await listaDoHistorico()).split('|');
  if (lista.map((x) => x.split(' ')[0]).join() !== 'treino,cardio,treino,cardio' || !lista[1].includes('Esteira') || !lista[3].includes('Caminhada')) throw new Error(`ordem (hoje ${hoje2}): ` + lista.join(' | '));
  await nosDoisTemas('cardio-historico', async () => { await pagina('#/historico'); await ate('document.querySelector("#lista-historico .cardio-item")', 'lista'); await js('document.querySelector("#adicionar-cardio").scrollIntoView({ block: "start" }); 0'); });
  await recarregar(); await tamanhoTela(375, 667); await pagina('#/historico'); await ate('document.querySelector("#lista-historico .cardio-item")', 'lista'); await js('document.querySelector("#adicionar-cardio").scrollIntoView({ block: "start" }); 0'); await semVazar('#tela', 'Histórico em 375'); await foto('s28-cardio-historico'); await tamanhoTela(430, 932); await esperar(200);
  await folhaDeCardio('#lista-historico .cardio-abrir', 'Caminhada'); await definirData('#cardio-data', diasAtras(2)); await salvarCardio(); await folhaFechada(); if ((await cardioLS()).at(-1).data !== diasAtras(2)) throw new Error('data não mudou');
  await tocar('#lista-historico .cardio-item .perigo'); await ate(tem('#folha', 'Apagar este cardio?'), 'confirma'); await tocar('#folha button', 'Apagar'); await folhaFechada(); if ((await cardioLS()).length !== 1) throw new Error('não apagou no Histórico'); await tocar('#aviso button', 'Desfazer'); await ate(tem('#lista-historico .cardio-item', 'Esteira'), 'voltou'); if ((await cardioLS()).length !== 2) throw new Error('desfazer no Histórico');
  // calendário: só os dias com treino ficam marcados
  await pagina('#/calendario'); await ate('document.querySelector(".cal-dia")', 'calendário');
  const marcados = await js('document.querySelectorAll(".cal-dia.treinou").length'), esperado = [HOJE, diasAtras(1)].filter((d) => d.slice(0, 7) === HOJE.slice(0, 7)).length;
  if (marcados !== esperado) throw new Error(`calendário marcou ${marcados}, deveria ${esperado}`);
});

await passo('S28 cardio: Análises mostra os minutos por semana (também só com cardio); a busca acha; juntar backup não repete; apagar tudo leva', async () => {
  const itens = Array.from({ length: 11 }, (_, i) => `{ id: 'k${i}', data: '${diasAtras(i * 5)}', tipo: '${i % 2 ? 'bicicleta' : 'esteira'}', min: ${20 + i}, km: 2.5 }`);
  await seed([], `e.cardio = [${itens.join(',')}];`); await recarregar();
  await pagina('#/historico'); await ate('document.querySelector("#busca-historico")', 'busca com 10 itens ou mais');
  if (await js(tem('#tela', 'Nada por aqui ainda'))) throw new Error('só com cardio não é vazio');
  if (await js('document.querySelectorAll("#lista-historico .cardio-item").length') !== 11) throw new Error('lista');
  await digitar('#busca-historico', 'bicicleta'); await ate('document.querySelectorAll("#lista-historico .cardio-item").length === 5', 'busca bicicleta');
  await digitar('#busca-historico', 'cardio'); await ate('document.querySelectorAll("#lista-historico .cardio-item").length === 11', 'busca cardio');
  await digitar('#busca-historico', 'xyz'); await ate(tem('#lista-historico', 'Nada encontrado'), 'nada');
  if (!await js(tem('#abrir-analises', 'Cardio por semana'))) throw new Error('entrada das Análises');
  await pagina('#/analises'); await ate('document.querySelector("#an-cardio .barras-graf")', 'gráfico'); if (await js('!!document.querySelector("#an-semanas")')) throw new Error('sem treino, sem os gráficos de treino');
  const texto = () => js('document.querySelector("#an-cardio-sel").textContent');
  if (!/: 1 vez, 20 min, 2,5 km$|: 2 vezes, 41 min, 5 km$/.test(await texto())) throw new Error('semana atual: ' + await texto());
  await tocar('#an-cardio .b-item:nth-of-type(1)'); await ate('document.querySelector("#an-cardio-sel").textContent.includes("sem cardio")', 'semana antiga sem cardio');
  await seed([...semanaDeTreinos(1)], `e.cardio = [${itens.join(',')}];`); await recarregar();
  await nosDoisTemas('cardio-analises', async () => { await pagina('#/analises'); await ate('document.querySelector("#an-cardio .barras-graf")', 'gráfico'); await js('document.querySelector("#an-cardio").scrollIntoView({ block: "center" }); 0'); });
  await recarregar(); await pagina('#/analises'); await ate('document.querySelector("#an-cardio")', 'bloco');
  if (await js('[...document.querySelectorAll("#tela section")].map((s) => s.id).join()') !== 'an-semanas,an-cardio,an-equilibrio,an-ano,an-habitos') throw new Error('ordem: ' + await js('[...document.querySelectorAll("#tela section")].map((s) => s.id).join()'));
  if (!await js(tem('#an-dias', '3 dias treinados')) && new Date().getMonth() > 0) throw new Error('dias treinados: ' + await js('document.querySelector("#an-dias").textContent'));
  await tamanhoTela(375, 667); await esperar(200); await semVazar('#tela', 'Análises em 375'); await foto('s28-cardio-analises'); await tamanhoTela(430, 932); await esperar(200);
  // juntar um backup: o repetido (mesmo id) não entra duas vezes
  const e = await estadoLS(), outro = { app: 'MeuTreino', ...e, cardio: [e.cardio[0], { id: 'novo', data: diasAtras(60), tipo: 'escada', min: 15 }] };
  await pagina('#/mais'); await ate('document.querySelector("#ferias")', 'mais'); await anexarArquivo(arqBackup('cardio.json', outro)); await ate('document.querySelector("#folha.aberta #juntar-backup")', 'juntar ou substituir');
  if (!await js(tem('#folha', 'Também entra 1 registro de cardio')) || !await js(tem('#folha', 'e 11 de cardio'))) throw new Error(await js('document.querySelector("#folha").innerText'));
  await esperar(300); await foto('s28-cardio-juntar'); await tocar('#juntar-backup'); await folhaFechada();
  const juntou = await cardioLS(); if (juntou.length !== 12 || juntou.filter((c) => c.id === 'k0').length !== 1) throw new Error('juntou ' + juntou.length);
  await js('document.querySelector(".apagar button").scrollIntoView({ block: "center" }); 0'); await tocar('.apagar button', 'Apagar todos os dados'); await tocar('.apagar button', 'Continuar'); await tocar('.apagar button', 'Apagar tudo agora'); await ate('document.querySelector("#nome")', 'volta à tela do nome');
  if ('cardio' in (await estadoLS())) throw new Error('apagar tudo deixou cardio'); await semCopias();
});

await passo('S28 Biblioteca: volta na mesma busca, filtro e rolagem depois de escolher um exercício (só na memória)', async () => {
  await seed([]); await recarregar(); await tamanhoTela(375, 667);
  const estadoBib = () => js('[document.querySelector("#busca-bib").value, document.querySelector(".pilula.sel").textContent, Math.round(document.querySelector("#tela").scrollTop)].join("|")');
  const escolher = async (grupo, busca) => { await tocar('.pilulas .pilula', grupo); await digitar('#busca-bib', busca); await js('document.querySelector("#tela").scrollTop = 99999; 0'); await esperar(150); await tocar('#lista-bib .item-bib:last-child'); await ate('document.querySelector("#folha.aberta #adicionar-bib")', 'prévia'); await esperar(300); return estadoBib(); };
  const adicionar = async (volta) => { await tocar('#adicionar-bib'); await esperar(300); if (await js(tem('#folha', 'Já está neste dia'))) await tocar('#folha button', 'Adicionar mesmo'); await ate(`location.hash === ${JSON.stringify(volta)}`, 'voltou ao dia'); await folhaFechada(); await parado(); };
  await pagina('#/fichas/dia-1'); await ate('document.querySelector("#da-biblioteca")', 'dia na ficha'); await tocar('#da-biblioteca'); await ate('document.querySelector("#lista-bib .item-bib")', 'biblioteca');
  const antes = await escolher('Quadríceps', 'a'); if (Number(antes.split('|')[2]) < 100) throw new Error('a lista precisa rolar para o teste valer: ' + antes);
  await adicionar('#/fichas/dia-1'); await tocar('#da-biblioteca'); await ate('document.querySelector("#lista-bib .item-bib")', 'voltou à biblioteca'); await parado(); await esperar(150);
  if (await estadoBib() !== antes) throw new Error(`não voltou no ponto: ${await estadoBib()} (era ${antes})`);
  await foto('s28-biblioteca-volta');
  // a lupa apagada e outro filtro também ficam, pelo link de voltar
  await limparAviso(); await tocar('.pilulas .pilula', 'Costas'); await tocar('.topo a.btn'); /* o aviso de cima cobriria o link */ await ate('location.hash === "#/fichas/dia-1"', 'voltar'); await tocar('#da-biblioteca'); await ate('document.querySelector("#lista-bib .item-bib")', 'de novo'); await parado();
  if (!(await estadoBib()).startsWith('a|Costas|')) throw new Error('filtro: ' + await estadoBib());
  // outro dia começa limpo
  await pagina('#/fichas/dia-2/biblioteca'); await ate('document.querySelector("#lista-bib .item-bib")', 'dia 2'); await parado(); if (await estadoBib() !== '|Todos|0') throw new Error('outro dia: ' + await estadoBib());
  // no treino de hoje ("Exercício extra"), também volta no ponto
  await pagina('#/dia/dia-1'); await ate(tem('button', 'Concluir treino'), 'dia'); await pagina('#/dia/dia-1/extra'); await ate('document.querySelector("#lista-bib .item-bib")', 'extra'); await parado();
  const extra = await escolher('Glúteo', ''); await adicionar('#/dia/dia-1'); await pagina('#/dia/dia-1/extra'); await ate('document.querySelector("#lista-bib .item-bib")', 'extra de novo'); await parado(); await esperar(150);
  if (await estadoBib() !== extra) throw new Error(`extra: ${await estadoBib()} (era ${extra})`);
  if (await js('Object.keys(localStorage).some((k) => /bib/i.test(k)) || /busca|rolagem/.test(localStorage.getItem("meutreino:v1"))')) throw new Error('nada disto deve ser gravado');
  await recarregar(); await pagina('#/fichas/dia-1/biblioteca'); await ate('document.querySelector("#lista-bib .item-bib")', 'depois de reabrir'); await parado(); if (await estadoBib() !== '|Todos|0') throw new Error('reaberto: ' + await estadoBib());
  await tamanhoTela(430, 932); await pagina('#/'); await ate('document.querySelector("a.card.dia, #meta-semana")', 'hoje');
});

await passo('S28 repetir a última carga: tocar em "Última vez" põe aquela carga; já igual, não muda nada; a tela não cresce', async () => {
  await seed([treinoDe('u1', diasAtras(2), [['Leg press 45°', 40]])]); await recarregar(); await abrirExercicio();
  const carga = async () => [await js('document.querySelector("#carga").value'), (await estadoLS()).sessao.cargas[await exId(0)]].join('|');
  if (await carga() !== '|') throw new Error('carga de partida: ' + await carga());
  await tocar('button.ultima-vez'); if (await carga() !== '40|40') throw new Error('não repetiu: ' + await carga());
  const marca = () => js('localStorage.getItem("meutreino:v1")'); const salvo = await marca(); await tocar('button.ultima-vez'); if (await carga() !== '40|40' || await marca() !== salvo) throw new Error('já era a mesma e mudou algo');
  await definirSelect('#carga', 45); await tocar('button.ultima-vez'); if (await carga() !== '40|40') throw new Error('depois de 45: ' + await carga());
  if (!await js('/Tocar repete a carga de 40/.test(document.querySelector("button.ultima-vez").getAttribute("aria-label"))')) throw new Error('leitor de tela');
  // área de toque de 44 px sem roubar o "Como fazer?" e sem crescer a tela
  const toque = await js(`(() => { const b = document.querySelector('button.ultima-vez'), r = b.getBoundingClientRect(), x = r.x + Math.min(60, r.width / 2), dentro = (y) => document.elementFromPoint(x, y)?.closest('button') === b; const c = document.querySelector('.como-fazer:not(.so-ico)'), rc = c.getBoundingClientRect(); return [Math.round(r.height), dentro(r.top - 7), dentro(r.bottom + 17), document.elementFromPoint(rc.x + rc.width / 2, rc.y + rc.height / 2).closest('button') === c, document.querySelector('.ex-ultima').getBoundingClientRect().height <= 34].join(); })()`);
  if (!/^\d+,true,true,true,true$/.test(toque)) throw new Error('toque: ' + toque);
  await nosDoisTemas('ultima-vez', () => abrirExercicio()); await recarregar();
  await tamanhoTela(375, 667); await abrirExercicio(); await semRolar('375x667'); await semVazar('#tela', 'exercício em 375'); await foto('s28-ultima-vez'); await tamanhoTela(430, 932); await esperar(200);
  // sem carga registrada (peso do corpo), a linha é só texto
  await seed([treinoDe('u2', diasAtras(2), [['Leg press 45°', null]])]); await recarregar(); await abrirExercicio();
  if (!await js(tem('.ex-ultima', 'Última vez')) || await js('!!document.querySelector("button.ultima-vez")')) throw new Error('sem carga não há o que repetir');
});

await passo('S28 saudação: Hoje diz "Bom dia", "Boa tarde" ou "Boa noite" + nome, e cabe mesmo com nome longo', async () => {
  await seed([]); await recarregar(); await pagina('#/'); await ate('document.querySelector("#tela h1")', 'hoje');
  const h = new Date().getHours(), esperada = (hora) => (hora >= 5 && hora < 12 ? 'Bom dia' : hora >= 12 && hora < 18 ? 'Boa tarde' : 'Boa noite');
  const titulo = () => js('document.querySelector("#tela h1").textContent');
  if (await titulo() !== `${esperada(h)}, Ana,` && await titulo() !== `${esperada(new Date().getHours())}, Ana,`) throw new Error('saudação: ' + await titulo());
  // com o relógio do navegador mudado, a saudação acompanha
  for (const [hora, texto] of [[8, 'Bom dia'], [14, 'Boa tarde'], [21, 'Boa noite']]) {
    await js(`(() => { window.__Data ??= Date; const Real = window.__Data; window.Date = class extends Real { constructor(...a) { super(...a); } getHours() { return ${hora}; } }; return 0; })()`);
    await pagina('#/mais'); await ate('document.querySelector("#ferias")', 'mais'); await pagina('#/'); await ate(tem('#tela h1', texto), texto);
    await foto(`s28-saudacao-${hora}h`);
  }
  await js('window.Date = window.__Data; 0');
  await alterar(`(e) => { e.nome = 'Maximiliana Alburquerquezinha'; }`); await recarregar(); await tamanhoTela(375, 667); await pagina('#/'); await ate(tem('#tela h1', 'Alburquerquezinha'), 'nome longo'); await semVazar('#tela', 'Hoje em 375 com nome longo'); await foto('s28-saudacao-nome-longo'); await tamanhoTela(430, 932); await esperar(200);
});

await passo('S28 ajuda e novidades: perguntas de férias, cardio e aparelho ocupado; "O que há de novo" começa na versão atual', async () => {
  await seed([]); await recarregar(); await pagina('#/ajuda'); await ate('document.querySelector("#busca-ajuda")', 'ajuda');
  for (const [busca, pergunta] of [['ferias', 'Vou viajar. Perco a sequência?'], ['esteira', 'Como registro esteira ou bicicleta?'], ['ocupado', 'O aparelho está ocupado. E agora?']]) {
    await digitar('#busca-ajuda', busca); await ate(tem('#lista-ajuda summary', pergunta), busca);
  }
  await digitar('#busca-ajuda', 'musculo'); await ate(tem('#lista-ajuda', 'mesmo músculo'), 'resposta do aparelho'); await semVazar('#tela', 'ajuda'); await foto('s28-ajuda');
  await pagina('#/mais'); await ate('document.querySelector("#ver-novidades")', 'mais'); await js('document.querySelector("#ver-novidades").scrollIntoView({ block: "center" }); 0'); await tocar('#ver-novidades'); await ate(tem('#folha.aberta h3', 'Versão 0.34.0'), 'novidades'); await esperar(400); await foto('s28-novidades');
  if (!await js('document.querySelector("#folha h3").textContent === "Versão 0.34.0"') || !await js(tem('#folha', 'Férias, em Mais'))) throw new Error('novidades da versão primeiro');
  await tocar('#folha button', 'Entendi'); await folhaFechada();
});

await passo('S28 cardio: a animação do tipo escolhido e a miniatura na lista quando o arquivo existe; sem arquivo, sem buraco e sem erro', async () => {
  const doApp = (a) => fs.readFileSync(new URL('../app/' + a, import.meta.url));
  const fechar = async () => { await tocar('#folha .folha-cab button'); await folhaFechada(); };
  const quadro = () => js('(() => { const q = document.querySelector("#folha .cardio-anim"), i = q?.querySelector("img"); return !q || q.hidden || !i ? "" : i.getAttribute("src"); })()');
  const carregou = (sel) => ate(`document.querySelector(${JSON.stringify(sel)})?.naturalWidth > 0`, 'imagem ' + sel);
  const itens = `e.cardio = [{ id: 'n1', data: '${HOJE}', tipo: 'esteira', min: 20 }, { id: 'n2', data: '${diasAtras(1)}', tipo: 'outro', min: 15 }];`;
  // sem arquivo nenhum (lista vazia): ícone na lista, folha sem quadro, console limpo
  opcoes.trocar = { '/dados/cardio.json': '{"animacoes":[]}' };
  await P('Network.enable'); await P('Network.setBypassServiceWorker', { bypass: true });
  try {
    await seed([], itens); await recarregar(); await pagina('#/historico'); await ate('document.querySelector("#lista-historico .cardio-item .cardio-ico")', 'ícone');
    if (await js('document.querySelectorAll("#lista-historico .cardio-item img").length')) throw new Error('pediu imagem sem arquivo');
    await folhaDeCardio('#adicionar-cardio'); if (await quadro() || await js('document.querySelector("#folha .cardio-anim").getBoundingClientRect().height')) throw new Error('quadro vazio aparecendo'); await fechar();
    // com arquivos: no lugar dos de cardio vão imagens de outros exercícios, só para o teste
    opcoes.trocar = { '/dados/cardio.json': JSON.stringify({ animacoes: ['cardio-bicicleta', 'cardio-esteira', 'masc/cardio-esteira'] }),
      '/animacoes/cardio-esteira.webp': doApp('animacoes/prancha.webp'), '/animacoes/cardio-bicicleta.webp': doApp('animacoes/stiff-barra.webp'), '/animacoes/masc/cardio-esteira.webp': doApp('animacoes/masc/voador.webp'),
      '/animacoes/mini/cardio-esteira.webp': doApp('animacoes/mini/prancha.webp'), '/animacoes/mini/cardio-bicicleta.webp': doApp('animacoes/mini/stiff-barra.webp'), '/animacoes/mini/masc/cardio-esteira.webp': doApp('animacoes/mini/masc/voador.webp') };
    await recarregar(); await pagina('#/historico'); await ate('document.querySelector("#lista-historico .cardio-item .mini-anim img")', 'miniatura');
    await carregou('#lista-historico .cardio-item .mini-anim img');
    if (await js('[...document.querySelectorAll("#lista-historico .cardio-item")].map((c) => c.querySelector(".mini-anim img")?.getAttribute("src") || "ícone").join()') !== 'animacoes/mini/cardio-esteira.webp,ícone') throw new Error('miniaturas da lista');
    await folhaDeCardio('#adicionar-cardio'); await carregou('#folha .cardio-anim img');
    if (await quadro() !== 'animacoes/cardio-esteira.webp' || await js('document.querySelector("#folha .cardio-anim img").alt') !== 'Animação: Esteira') throw new Error('registrar: ' + await quadro());
    for (const [tipo, src] of [['bicicleta', 'animacoes/cardio-bicicleta.webp'], ['outro', ''], ['eliptico', ''], ['esteira', 'animacoes/cardio-esteira.webp']]) {
      await definirSelect('#cardio-tipo', tipo); if (await quadro() !== src) throw new Error(`${tipo}: "${await quadro()}"`);
    }
    await fechar(); await tamanhoTela(375, 667); await folhaDeCardio('#lista-historico .cardio-abrir', 'Esteira'); await carregou('#folha .cardio-anim img'); await semVazar('#folha', 'folha com animação em 375');
    const cabe = await js('(() => { const s = document.querySelector("#salvar-cardio").getBoundingClientRect(), d = document.querySelector("#cardio-data").getBoundingClientRect(); return s.bottom <= innerHeight && d.bottom <= s.top; })()');
    if (!cabe) throw new Error('em 375x667 a data ou o Salvar ficam fora da tela');
    await foto('s28-cardio-animacao-com-imagem-de-exemplo'); await fechar(); await tamanhoTela(430, 932); await esperar(200);
    await folhaDeCardio('#lista-historico .cardio-abrir', 'Outro'); if (await quadro()) throw new Error('"Outro" não tem animação'); await fechar();
    // ficha masculina: a de masc/ quando há; senão a padrão
    await alterar(`(e) => { e.config.ficha = 'masculina'; }`); await recarregar(); await pagina('#/historico'); await ate('document.querySelector("#lista-historico .cardio-item .mini-anim img")', 'miniatura masculina');
    if (await js('document.querySelector("#lista-historico .cardio-item .mini-anim img").getAttribute("src")') !== 'animacoes/mini/masc/cardio-esteira.webp') throw new Error('miniatura masculina');
    await folhaDeCardio('#adicionar-cardio'); if (await quadro() !== 'animacoes/masc/cardio-esteira.webp') throw new Error('masculina: ' + await quadro());
    await definirSelect('#cardio-tipo', 'bicicleta'); if (await quadro() !== 'animacoes/cardio-bicicleta.webp') throw new Error('sem a masculina, a padrão: ' + await quadro()); await fechar();
    await alterar(`(e) => { e.config.ficha = 'feminina'; }`);
  } finally { opcoes.trocar = {}; await P('Network.setBypassServiceWorker', { bypass: false }); await P('Network.disable'); await recarregar(); }
});

await passo('Nenhum confirm()/alert() nativo no app', async () => {
  const src = fs.readdirSync(new URL('../app/js/', import.meta.url)).map((f) => fs.readFileSync(new URL('../app/js/' + f, import.meta.url), 'utf8')).join('\n').split('\n').filter((l) => !l.trim().startsWith('//'));
  const achou = src.filter((l) => /(^|[^.\w])(confirm|alert|prompt)\s*\(|window\.(confirm|alert|prompt)\b/.test(l.replace(/\/\/.*$/, '')));
  if (achou.length) throw new Error('ainda há: ' + achou.join(' / ').trim());
});

bloco = 12;
// ===================== Conforto (0.29.0) =====================
await passo('Abertura: um arquivo que não responde não prende o app; quando ele chega, a tela se completa', async () => {
  await seed([registro('e1', diasAtras(3), 40)]);
  const { identifier } = await P('Page.addScriptToEvaluateOnNewDocument', { source: "(() => { const de = window.fetch.bind(window); window.__pedidos = 0; window.fetch = (u, o) => { if (!/dados\\/(grupos|como-fazer|biblioteca)\\.json$/.test(String(u?.url || u))) return de(u, o); window.__pedidos += 1; return new Promise((ok) => { (window.__presos ||= []).push(() => ok(de(u, o))); }); }; })()" });
  try {
    await P('Page.navigate', { url: base + '?preso=' + Date.now() + '#/fichas/dia-1/biblioteca' }); const t0 = Date.now();
    await ate('window.__pedidos === 3', 'os três pedidos juntos', 3000); // um depois do outro, só haveria um
    await ate('document.documentElement.dataset.app === "ok"', 'app aberto sem os arquivos', 9000);
    if (Date.now() - t0 > 9000) throw new Error('demorou ' + (Date.now() - t0) + ' ms');
    if (await js('!!document.querySelector("#socorro")')) throw new Error('mostrou "O app não abriu"');
    if (await js('document.querySelectorAll(".item-bib").length')) throw new Error('a Biblioteca já tinha a lista: o teste não segurou o arquivo');
    await js('window.__presos.forEach((f) => f()); 0'); await ate('document.querySelectorAll(".item-bib").length > 20', 'a Biblioteca se completa sozinha');
  } finally { await P('Page.removeScriptToEvaluateOnNewDocument', { identifier }); }
  await P('Page.navigate', { url: base }); await ate('document.documentElement.dataset.app === "ok"', 'app normal');
});

const comecarDia1 = async (extra = '') => { await seed([registro('e1', diasAtras(3), 40)], extra); await recarregar(); await pagina('#/dia/dia-1'); await ate('document.querySelector(".ex-link")', 'dia 1'); };
await passo('Exercício: tocar em "1/6" abre a lista de hoje e leva direto a qualquer exercício', async () => {
  await comecarDia1(); await tocar('.ex-link'); await ate('document.querySelector("#ver-lista")', 'contador');
  if (await js('document.querySelector("#ver-lista").offsetHeight') < 44) throw new Error('contador pequeno para o dedo');
  await tocar('.series:not(.aquec) .serie'); await tocar('#descanso .pular'); await tocar('#descanso .pular'); await ate('!document.querySelector("#descanso.aberto")', 'sem descanso'); await foto('c29-exercicio');
  await tocar('#ver-lista'); await ate('document.querySelectorAll("#folha.aberta .ir-ex").length > 3', 'lista'); await esperar(500); await foto('c29-lista');
  const t = await js('[...document.querySelectorAll(".ir-ex")].map((x) => x.innerText.replace(/\\s+/g, " ").trim()).join("|")'), n = await js('document.querySelectorAll(".ir-ex").length');
  if (!/Você está aqui 1\/\d/.test(t.split('|')[0]) || (t.match(/Você está aqui/g) || []).length !== 1) throw new Error('lista: ' + t);
  await semVazar('#folha', 'lista de hoje');
  const nome = await js('document.querySelectorAll(".ir-ex .nome")[3].textContent'); await tocar('.ir-ex', nome); await folhaFechada();
  await ate(`document.querySelector(".ex-titulo")?.textContent === ${JSON.stringify(nome)} && document.querySelector("#ver-lista").textContent === "4/${n}"`, 'foi ao quarto');
  await tocar('#ver-lista'); await ate('document.querySelector(".ir-ex.aqui")', 'lista de novo'); await tocar('.ir-ex.aqui'); await folhaFechada();
  if (await js('document.querySelector("#ver-lista").textContent') !== '4/' + n) throw new Error('tocar no atual deveria só fechar');
});
await passo('Carga: segurar + continua somando; um toque soma 1', async () => {
  await comecarDia1(); await tocar('.ex-link'); await ate('document.querySelector(".carga-passos")', 'carga');
  const kg = () => js('Number(document.querySelector("#carga").value)'); await tocar('.carga-passos button', '+'); const c0 = await kg(); if (c0 !== 40) throw new Error('sem carga escolhida, o + começa na da última vez: ' + c0); await tocar('.carga-passos button', '+'); if (await kg() !== c0 + 1) throw new Error('um toque: ' + c0 + ' → ' + await kg());
  const segurar = async (texto, ms) => { await parado(); const p = await js(POS('.carga-passos button', texto)); for (const type of ['mousePressed', 'mouseReleased']) { await P('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 }); if (type === 'mousePressed') await esperar(ms); } await esperar(120); };
  await segurar('+', 1100); const c1 = await kg(); if (c1 < c0 + 4) throw new Error('segurar somou só ' + (c1 - c0 - 1)); await esperar(400); if (await kg() !== c1) throw new Error('continuou depois de soltar');
  await segurar('−', 1100); const c2 = await kg(); if (c2 > c1 - 3) throw new Error('segurar − tirou só ' + (c1 - c2));
  if ((await estadoLS()).sessao.cargas[await js('decodeURIComponent(location.hash.split("/")[2])')] !== c2) throw new Error('a carga não ficou guardada');
});
await passo('Descanso em tela cheia: abre, mostra o que vem a seguir, trava o que está atrás, vale para o próximo e diminui', async () => {
  for (const tema of ['claro', 'escuro']) {
    await conforto({ tema }); await comecarDia1(); await tocar('.ex-link'); await ate('document.querySelector(".series")', 'exercício');
    await tocar('.series:not(.aquec) .serie'); await ate('document.querySelector("#descanso.aberto .desc-ampliar")', 'descanso'); await esperar(400); await foto('c29-descanso-pequeno-' + tema);
    await tocar('.desc-ampliar'); await ate('document.querySelector("#descanso.grande")', 'tela cheia'); await esperar(300);
    const m = await js('(() => { const r = document.querySelector("#descanso").getBoundingClientRect(); return { cobre: r.top <= 0 && r.left <= 0 && r.right >= innerWidth && r.bottom >= innerHeight, alto: document.querySelector("#descanso .tempo b").getBoundingClientRect().height, inerte: document.querySelector("#tela").inert && document.querySelector("#abas").inert, seguir: document.querySelector(".desc-seguir b").textContent }; })()');
    if (!m.cobre || !m.inerte || m.alto < 70 || !/· Série 2 de \d/.test(m.seguir)) throw new Error('tela cheia: ' + JSON.stringify(m));
    const ruins = await contrasteDe('#descanso'); if (ruins.length) throw new Error('texto difícil de ler (' + tema + '): ' + ruins.join('; '));
    for (const [w, h2] of [[375, 667], [430, 932]]) { await tamanhoTela(w, h2); await esperar(250); await semVazar('#descanso', 'descanso ' + w); if (await js('document.querySelector("#descanso .pular").getBoundingClientRect().bottom > innerHeight')) throw new Error('Pular fora da tela em ' + w); await foto('c29-descanso-grande-' + tema); }
    await tocar('#descanso .pular'); await tocar('#descanso .pular'); await ate('!document.querySelector("#descanso.aberto")', 'pulou'); if (await js('document.querySelector("#tela").inert')) throw new Error('a tela ficou travada depois do descanso');
  }
  await tocar('.series:not(.aquec) .serie:not(.feita)'); await ate('document.querySelector("#descanso.aberto.grande")', 'o próximo já vem grande');
  for (let i = 0; i < 12 && !await js('document.querySelector("#descanso.fim")'); i++) await tocar('#descanso .mini', '−15'); await ate('document.querySelector("#descanso.fim.grande")', 'fim em tela cheia'); await esperar(300); await foto('c29-descanso-fim'); await tocar('#descanso button', 'OK');
  await tocar('.series:not(.aquec) .serie:not(.feita)'); await ate('document.querySelector("#descanso.grande")', 'grande'); await tocar('.desc-diminuir'); await ate('!document.querySelector("#descanso.grande") && document.querySelector("#descanso.aberto")', 'voltou ao pequeno');
  if (await js('document.querySelector("#tela").inert || document.querySelector("#abas").inert')) throw new Error('a tela ficou travada ao diminuir');
  await tocar('#descanso .pular'); await tocar('#descanso .pular'); await js("localStorage.removeItem('meutreino:conforto'); 0");
});

await passo('Voltar no mesmo ponto: do exercício para o dia e de uma tela para a aba Mais; entrar de novo começa no alto', async () => {
  await comecarDia1(); await tamanhoTela(375, 667); await esperar(200);
  const y = () => js('Math.round(document.querySelector("#tela").scrollTop)'), rolar = (n) => js('document.querySelector("#tela").scrollTop = ' + n + '; Math.round(document.querySelector("#tela").scrollTop)');
  await parado(); await js('document.querySelector("#tela").scrollTop = 9999; 0'); const max = await y(); if (max < 200) throw new Error('a lista do dia não rola: ' + max);
  const onde = await rolar(Math.min(260, max)); await js('[...document.querySelectorAll(".ex-link")].at(-1).click(); 0'); await ate('document.querySelector(".ex-titulo")', 'exercício'); if (await y() !== 0) throw new Error('o exercício não começou no alto');
  await tocar('a[aria-label="Exercício anterior"]'); await esperar(300); await tocar('.topo a', 'Voltar'); await ate('document.querySelector(".ex-link")', 'dia'); if (Math.abs(await y() - onde) > 2) throw new Error('o dia voltou em ' + await y() + ', estava em ' + onde);
  await pagina('#/'); await ate('!document.querySelector(".ex-link")', 'início'); await pagina('#/dia/dia-1'); await ate('document.querySelector(".ex-link")', 'dia de novo'); if (await y() !== 0) throw new Error('entrar de novo devia começar no alto');
  await pagina('#/mais'); await ate(tem('h1', 'Mais'), 'Mais'); await parado(); const m = await rolar(300); if (m < 100) throw new Error('Mais não rola');
  await pagina('#/ajuda'); await ate(tem('h1', 'Ajuda'), 'Ajuda'); if (await y() !== 0) throw new Error('Ajuda não começou no alto'); await tocar('.topo a', 'Mais'); await ate(tem('h1', 'Mais') + ' && !' + tem('h1', 'Ajuda'), 'voltou a Mais'); await esperar(150); if (Math.abs(await y() - m) > 2) throw new Error('Mais voltou em ' + await y() + ', estava em ' + m);
  await tamanhoTela(430, 932);
});

await passo('Escolher o mês direto: no resumo do histórico e no calendário, com quantos treinos cada mês teve', async () => {
  const d = new Date(), mes = (n) => iso(new Date(d.getFullYear(), d.getMonth() - n, 1)), rot = (n) => js(`new Date(${d.getFullYear()}, ${d.getMonth()} - ${n}, 1).toLocaleDateString('pt-BR', { month: 'long' })`);
  await seed([registro('a1', mes(0)), registro('a2', mes(9), 30, '08'), registro('a3', mes(9), 30, '10'), registro('a4', mes(14), 30)]); await recarregar();
  await pagina('#/historico'); await tocar('#resumo-mes .cal-escolher'); await ate('document.querySelectorAll("#folha.aberta .mes-op").length >= 24', 'meses'); await esperar(450); await foto('c29-meses');
  await semVazar('#folha', 'escolher o mês'); const alvo = `document.querySelector('.mes-op[aria-label="${(await rot(9)).replace(/^./, (c) => c.toUpperCase())} de ${mes(9).slice(0, 4)}: 2 treinos"]')`;
  if (!await js(`!!${alvo}`)) throw new Error('faltou o mês com 2 treinos'); if (!await js('[...document.querySelectorAll(".mes-op")].some((x) => x.disabled)')) throw new Error('meses fora do limite deviam estar desligados');
  await js(`${alvo}.click(); 0`); await folhaFechada(); const t = await js('document.querySelector("#resumo-mes").innerText'); if (!t.toLowerCase().includes(await rot(9)) || !/2\s+treinos/.test(t)) throw new Error('resumo não foi ao mês: ' + t.slice(0, 120)); await foto('c29-resumo-mes');
  await pagina('#/calendario'); await tocar('.cal .cal-escolher'); await ate(alvo, 'meses no calendário'); await js(`${alvo}.click(); 0`); await folhaFechada();
  if (!(await js('document.querySelector(".cal .cal-mes").textContent')).toLowerCase().startsWith(await rot(9)) || await js('document.querySelectorAll(".cal-dia.treinou").length') !== 1) throw new Error('calendário não foi ao mês');
  await seed([registro('a1', mes(0))]); await recarregar(); await pagina('#/calendario'); await ate('document.querySelector(".cal .cal-mes")', 'calendário'); if (await js('!!document.querySelector(".cal-escolher")')) throw new Error('com um mês só, não há o que escolher');
});

await passo('Aparência: tema por horário (claro de dia, escuro à noite) troca sozinho com o app aberto', async () => {
  await seed([]); const { identifier } = await P('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__hora = 12; Date.prototype.getHours = function () { return window.__hora; };' });
  try {
    await recarregar(); await pagina('#/aparencia'); await tocar('[data-opcao="tema:horario"]'); const tema = () => js('document.documentElement.dataset.tema'); if (await tema() !== 'claro') throw new Error('ao meio-dia devia ser claro'); await esperar(300); await foto('c29-tema-horario');
    await js('window.__hora = 20; document.dispatchEvent(new Event("visibilitychange")); 0'); if (await tema() !== 'escuro') throw new Error('às 20h devia ser escuro');
    await js('window.__hora = 6; document.dispatchEvent(new Event("visibilitychange")); 0'); if (await tema() !== 'claro') throw new Error('às 6h devia ser claro');
  } finally { await P('Page.removeScriptToEvaluateOnNewDocument', { identifier }); await js("localStorage.removeItem('meutreino:conforto'); 0"); await recarregar(); }
});

await passo('Aparência: "Menos movimento" tira os deslizes, vale depois de reabrir e volta ao normal', async () => {
  await comecarDia1(); await pagina('#/aparencia'); await tocar('[data-opcao="movimento:menos"]'); if (parseFloat(await js('getComputedStyle(document.querySelector("#tela"), "::before").transitionDuration')) > 0.001) throw new Error('os efeitos ::before ficaram de fora'); await foto('c29-movimento'); await recarregar(); await pagina('#/dia/dia-1'); await ate('document.querySelector(".ex-link")', 'dia'); await esperar(60);
  const andando = () => js('document.getAnimations().filter((a) => a.playState !== "finished" && !a.effect?.target?.closest?.("#descanso")).length'); if (await andando()) throw new Error('ainda há animação na tela');
  if (await js('Number(getComputedStyle(document.querySelector(".ex-link")).opacity)') !== 1) throw new Error('a tela não terminou de aparecer');
  await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie'); await ate('document.querySelector("#descanso.aberto")', 'descanso'); await esperar(60); if (await js('new DOMMatrix(getComputedStyle(document.querySelector("#descanso")).transform).m42') !== 0) throw new Error('o painel de descanso ainda desliza');
  await tocar('#ver-lista'); await ate('document.querySelector("#folha.aberta .ir-ex")', 'folha abre'); await tocar('#folha .fechar'); await esperar(60); if (await js('getComputedStyle(document.querySelector("#folha")).visibility') !== 'hidden') throw new Error('a folha não fechou na hora');
  await tocar('#descanso .pular'); await tocar('#descanso .pular'); await pagina('#/aparencia'); await tocar('#folha button', 'Sair'); await tocar('[data-opcao="movimento:normal"]'); if (await js('document.documentElement.dataset.movimento')) throw new Error('não voltou ao normal'); await js("localStorage.removeItem('meutreino:conforto'); 0");
});

await passo('Descanso continua de onde estava se o celular fechar o app; pulado ou velho não volta', async () => {
  await comecarDia1(); await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie'); await ate('document.querySelector("#descanso.aberto")', 'descanso'); await tocar('#descanso .mini', '+15');
  const n = () => js('Number(document.querySelector("#descanso .tempo b").textContent.replace(/^(\\d+):(\\d+)$/, (_, m, s) => m * 60 + Number(s)))'); const antes = await n(), t0 = Date.now();
  await js('delete document.documentElement.dataset.app; 0'); await P('Page.navigate', { url: base + '?de-novo=' + Date.now() }); await ate('document.documentElement?.dataset.app === "ok"', 'app reaberto', 20000); await ate('document.querySelector("#descanso.aberto")', 'a contagem voltou');
  const agora = await n(), passou = (Date.now() - t0) / 1000; if (Math.abs(antes - passou - agora) > 2) throw new Error(`antes ${antes}, passaram ${passou.toFixed(1)} s, agora ${agora}`);
  if (await js('/descanso/.test(localStorage.getItem("meutreino:v1").split("exercicios")[0])')) throw new Error('o descanso não pode ir para os dados do treino');
  await tocar('#descanso .pular'); await tocar('#descanso .pular'); await ate('!document.querySelector("#descanso.aberto")', 'pulou'); await recarregar(); await esperar(300); if (await js('!!document.querySelector("#descanso.aberto")')) throw new Error('voltou depois de pulado');
  await js('localStorage.setItem("meutreino:descanso", JSON.stringify({ fim: Date.now() - 20000, total: 60 })); 0'); await recarregar(); await ate('document.querySelector("#descanso.fim.aberto")', 'acabou há pouco: avisa'); await tocar('#descanso button', 'OK');
  await js('localStorage.setItem("meutreino:descanso", JSON.stringify({ fim: Date.now() - 900000, total: 60 })); 0'); await recarregar(); await esperar(300); if (await js('!!document.querySelector("#descanso.aberto")')) throw new Error('descanso velho voltou');
  await js('localStorage.removeItem("meutreino:descanso"); 0'); await P('Page.navigate', { url: base }); await ate('document.documentElement?.dataset.app === "ok"', 'app');
});

await passo('Hoje: com treino em andamento, um toque leva direto à próxima série', async () => {
  await comecarDia1(); await pagina('#/'); await ate('document.querySelector(".card.dia")', 'hoje'); if (await js('!!document.querySelector("#proxima-serie")')) throw new Error('sem série marcada não há atalho');
  await pagina('#/dia/dia-1'); await ate('document.querySelector(".ex-link")', 'dia'); await js('document.querySelectorAll(".ex-link")[2].click(); 0'); await ate('document.querySelector(".ex-titulo")', 'terceiro'); const nome = await js('document.querySelector(".ex-titulo").textContent');
  await tocar('.series:not(.aquec) .serie'); await tocar('#descanso .pular'); await tocar('#descanso .pular'); await tocar('#abas a[data-aba=hoje]'); await tocar('#folha button', 'Sair'); await folhaFechada(); await ate(tem('#proxima-serie', nome + ' · Série 2 de '), 'atalho do que ficou pela metade'); await foto('c29-hoje-direto');
  await semVazar('#tela', 'Hoje com atalho'); await tocar('#proxima-serie'); await ate(`document.querySelector(".ex-titulo")?.textContent === ${JSON.stringify(nome)}`, 'abriu o exercício'); await tocar('.topo a', 'Voltar'); await ate('document.querySelector(".ex-link")', 'Voltar leva ao dia');
});

await passo('Prancha: cronômetro em tela cheia, conta até o fim e marca a série dali (exercício e guiado)', async () => {
  const prancha = "const x = e.treinos[0].exercicios[0]; Object.assign(x, { nome: 'Prancha', anim: 'prancha', tipo: 'tempo', tempo: 3, carga: null, series: 2, aquecimento: 0 }); e.config.som = false; e.sessao = null;";
  await comecarDia1(prancha); await tocar('.ex-link', 'Prancha'); await ate('document.querySelector(".cron-ampliar")', 'cronômetro'); await foto('c29-cron-pequeno'); await tocar('.cron-ampliar'); await ate('document.querySelector(".cron.grande")', 'tela cheia'); await esperar(300);
  const m = () => js('(() => { const r = document.querySelector(".cron").getBoundingClientRect(), topo = document.elementFromPoint(innerWidth / 2, innerHeight - 20); return { cobre: r.top <= 0 && r.left <= 0 && r.right >= innerWidth && r.bottom >= innerHeight && !!topo.closest(".cron"), alto: document.querySelector("#cron-tempo").getBoundingClientRect().height, feito: getComputedStyle(document.querySelector(".cron-feito")).display }; })()');
  let v = await m(); if (!v.cobre || v.alto < 90 || v.feito !== 'none') throw new Error('tela cheia: ' + JSON.stringify(v)); await foto('c29-cron-grande');
  for (const [w, h2] of [[375, 667], [430, 932]]) { await tamanhoTela(w, h2); await esperar(200); await semVazar('.cron', 'cronômetro ' + w); if (await js('document.querySelector("#cron-tempo").getBoundingClientRect().right > innerWidth')) throw new Error('número vaza em ' + w); }
  await tocar('#cron-botao', 'Iniciar'); await ate('document.querySelector(".cron.fim.grande")', 'terminou', 8000); v = await m(); if (v.feito === 'none') throw new Error('faltou "Série feita"'); await foto('c29-cron-fim');
  await tocar('.cron-feito'); await ate('document.querySelectorAll(".series:not(.aquec) .serie.feita").length === 1 && !document.querySelector(".cron.grande")', 'marcou e voltou'); if ((await estadoLS()).sessao.tempos && !JSON.stringify((await estadoLS()).sessao.tempos).includes('3')) throw new Error('tempo não foi guardado');
  await tocar('#descanso .pular'); await tocar('#descanso .pular'); await tocar('.cron-ampliar'); await ate('document.querySelector(".cron.grande")', 'abre de novo'); await tocar('.cron-ampliar', 'Diminuir'); await ate('!document.querySelector(".cron.grande")', 'diminuiu');
  await pagina('#/guiado/dia-1'); await ate('document.querySelector("#g-feito")', 'guiado'); await tocar('.cron-ampliar'); await tocar('#cron-botao', 'Iniciar'); await ate('document.querySelector(".cron.fim.grande")', 'terminou no guiado', 8000); await tocar('.cron-feito'); await ate('document.querySelector("#g-descanso")', 'foi para o descanso'); await tocar('#g-pular');
});

await passo('Exercício terminado: o botão principal leva ao próximo que falta e, no fim, à tela do dia; o descanso fica ao lado', async () => {
  await comecarDia1("e.treinos[0].exercicios.length = 2; e.treinos[0].exercicios.forEach((x) => { x.series = 1; x.aquecimento = 0; });"); await tocar('.ex-link'); await ate('document.querySelector(".ex-descanso")', 'exercício'); if (await js('!!document.querySelector("#proximo-ex")')) throw new Error('antes de terminar não aparece');
  const nomes = (await estadoLS()).treinos[0].exercicios.map((x) => x.nome); await tocar('.series:not(.aquec) .serie'); await ate(tem('#proximo-ex', 'Próximo: ' + nomes[1]), 'próximo'); await foto('c30-proximo');
  await tamanhoTela(375, 667); await esperar(200); await semVazar('#tela', 'exercício terminado'); if (await js('(() => { const b = document.querySelector(".ex-acabou").getBoundingClientRect().top; return [...document.querySelectorAll("#tela .serie")].some((e) => e.getBoundingClientRect().bottom > b + 0.5 && document.querySelector("#tela").scrollHeight <= document.querySelector("#tela").clientHeight + 1); })()')) throw new Error('o rodapé cobre as séries'); await foto('c30-proximo'); await tamanhoTela(430, 932);
  await tocar('.ex-acabou button', 'Descanso'); await ate('document.querySelector("#descanso.aberto")', 'descanso manual'); await tocar('#descanso .pular'); await tocar('#descanso .pular'); await ate('!document.querySelector("#descanso.aberto")', 'fechou');
  await tocar('#proximo-ex'); await ate(`document.querySelector(".ex-titulo")?.textContent === ${JSON.stringify(nomes[1])}`, 'segundo exercício'); await tocar('.series:not(.aquec) .serie'); await ate(tem('#proximo-ex', 'Concluir treino'), 'tudo feito'); await semVazar('#tela', 'concluir no exercício'); if (await js('(() => { const b = document.querySelector("#proximo-ex"), c = getComputedStyle(b); return c.backgroundColor === getComputedStyle(document.body).backgroundColor || b.getBoundingClientRect().width < 150; })()')) throw new Error('o botão de concluir não aparece como principal'); await foto('c34-concluir-ex'); await tocar('#proximo-ex'); await ate(tem('h1', 'Treino concluído!'), 'concluiu dali mesmo');
});

await passo('Descanso do exercício: − e + mudam 15 s sem teclado, guardam na ficha e atualizam o botão', async () => {
  await comecarDia1(); await tocar('.ex-link'); await ate('document.querySelector("#desc")', 'exercício'); const n = () => js('Number(document.querySelector("#desc").value)'), n0 = await n(); await foto('c30-descanso-passos');
  await tocar('[aria-label="15 segundos a mais de descanso"]'); if (await n() !== n0 + 15 || (await estadoLS()).treinos[0].exercicios[0].descanso !== n0 + 15 || !await js(tem('.ex-descanso', (n0 + 15) + ' s'))) throw new Error('+15 não valeu: ' + await n());
  await tocar('[aria-label="15 segundos a menos de descanso"]'); await tocar('[aria-label="15 segundos a menos de descanso"]'); if (await n() !== n0 - 15) throw new Error('−15 não valeu: ' + await n()); await digitar('#desc', '50'); if ((await estadoLS()).treinos[0].exercicios[0].descanso !== 50) throw new Error('digitar parou de valer');
  await tamanhoTela(375, 667); await esperar(150); await semVazar('#tela', 'descanso com passos'); if (await js('(() => { const e = document.querySelector("#desc"); return e.scrollWidth > e.clientWidth; })()')) throw new Error('número cortado'); await foto('c30-descanso-passos'); await tamanhoTela(430, 932);
});

await passo('Prancha: tempo para se posicionar antes de contar; dá para cancelar; sem a opção, começa na hora', async () => {
  const prancha = "const x = e.treinos[0].exercicios[0]; Object.assign(x, { nome: 'Prancha', anim: 'prancha', tipo: 'tempo', tempo: 4, carga: null, series: 2, aquecimento: 0 }); e.config.som = false; e.sessao = null;", b = () => js('document.querySelector("#cron-tempo").textContent');
  await comecarDia1(prancha); await pagina('#/aparencia'); await tocar('[data-opcao="preparo:5"]'); await ate('document.querySelector("[data-opcao=\\"preparo:5\\"]").classList.contains("sel")', 'escolheu 5 s'); await foto('c30-preparo-opcao');
  await pagina('#/dia/dia-1'); await tocar('.ex-link', 'Prancha'); await tocar('#cron-botao', 'Iniciar'); await ate('document.querySelector(".cron.preparando")', 'preparando'); if (!/^[1-5]$/.test(await b()) || !await js(tem('#cron-msg', 'Prepare-se'))) throw new Error('preparação: ' + await b()); await foto('c30-preparo');
  await tocar('#cron-botao', 'Cancelar'); await esperar(300); if (await b() !== '00:04' || await js('!!document.querySelector(".cron.preparando")')) throw new Error('cancelar não voltou ao começo: ' + await b());
  await tocar('#cron-botao', 'Iniciar'); const t0 = Date.now(); await ate('document.querySelector("#cron-botao").textContent.includes("Pausar")', 'começou a contar', 8000); const seg = (Date.now() - t0) / 1000; if (seg < 3.5 || seg > 6.5) throw new Error('começou depois de ' + seg + ' s'); if (!/^00:0[34]$/.test(await b())) throw new Error('a preparação gastou o tempo da prancha: ' + await b());
  await ate('document.querySelector(".cron.fim")', 'terminou', 7000); await tocar('.series:not(.aquec) .serie'); await ate('document.querySelector(".serie.feita")', 'marcou'); await js("localStorage.removeItem('meutreino:conforto'); 0");
  await tocar('#descanso .pular'); await tocar('#descanso .pular'); await recarregar(); await tocar('#cron-botao', 'Iniciar'); await esperar(150); if (await js('!!document.querySelector(".cron.preparando")')) throw new Error('sem a opção devia começar na hora'); await tocar('#cron-botao', 'Pausar');
});

const pouco = "e.treinos[0].exercicios.length = 2; e.treinos[0].exercicios.forEach((x) => { x.series = 1; x.aquecimento = 0; x.descanso = 5; });";
await passo('Tela do dia: com tudo feito, "Concluir treino" fica no alto (um só); antes disso, no fim da lista', async () => {
  await comecarDia1(pouco); const quantos = () => js('[...document.querySelectorAll("#tela button")].filter((b) => b.textContent.includes("Concluir treino")).length'); if (await js('!!document.querySelector("#concluir-topo")') || await quantos() !== 1) throw new Error('antes de fazer tudo, o botão é o do fim');
  await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie'); await tocar('#proximo-ex'); await esperar(300); await tocar('.series:not(.aquec) .serie'); await ate(tem('#proximo-ex', 'Concluir treino'), 'tudo feito'); await pagina('#/dia/dia-1'); await ate('document.querySelector("#concluir-topo")', 'no alto'); await parado();
  if (await quantos() !== 1) throw new Error('dois botões de concluir'); await tamanhoTela(375, 667); await esperar(200); if (await js('document.querySelector("#concluir-topo").getBoundingClientRect().bottom > document.querySelector("#abas").getBoundingClientRect().top || document.querySelector("#tela").scrollTop > 0')) throw new Error('precisa rolar para concluir'); await foto('c31-concluir'); await tamanhoTela(430, 932); await foto('c31-concluir');
  await tocar('#concluir-topo'); await ate(tem('h1', 'Treino concluído!'), 'resumo');
});

await passo('A nota da última vez aparece na tela do dia; o resumo diz qual é o próximo treino, mas não quando se consulta o Histórico', async () => {
  await seed([registro('e1', diasAtras(3), 40).replace("{ id: 'e1'", "{ nota: 'Banco na posição 4 e pegada mais aberta', id: 'e1'")], pouco + ' const g = new Date().getDay(); e.semana = Array(7).fill(null); e.semana[(g + 2) % 7] = e.treinos[1].id;'); await recarregar(); await pagina('#/dia/dia-1'); await ate(tem('#nota-dia', 'Banco na posição 4'), 'nota'); await foto('c31-nota'); await semVazar('#tela', 'dia com nota');
  await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie'); await tocar('.topo a', 'Voltar'); await tocar('button.grande', 'Concluir treino'); await tocar('#folha button', 'Concluir'); await ate('document.querySelector("#proximo-treino")', 'próximo treino');
  const dia = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'][(new Date().getDay() + 2) % 7], nome = (await estadoLS()).treinos[1].nome; if (!await js(tem('#proximo-treino', nome + ', ' + dia))) throw new Error('próximo: ' + await js('document.querySelector("#proximo-treino").innerText')); await js('document.querySelector("#proximo-treino").scrollIntoView({ block: "center" }); 0'); await foto('c31-proximo-treino');
  await pagina('#/historico'); await tocar('a.reg-link'); await ate('document.querySelector("#editar-treino")', 'resumo pelo Histórico'); if (await js('!!document.querySelector("#proximo-treino")')) throw new Error('no Histórico não aparece');
});

await passo('Sair no meio do treino: pergunta por padrão; com "Sair direto" não pergunta e as marcas continuam', async () => {
  await comecarDia1('e.treinos[0].exercicios.forEach((x) => { x.series = 3; });'); await pagina('#/aparencia'); await tocar('[data-opcao="saida:direto"]'); await foto('c31-sair'); await pagina('#/dia/dia-1'); await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie'); await tocar('#descanso .pular'); await tocar('#descanso .pular');
  await tocar('#abas a[data-aba=progresso]'); await ate('location.hash.includes("progresso") || location.hash.includes("historico")', 'saiu sem perguntar'); if (await js('document.querySelector("#folha").classList.contains("aberta")')) throw new Error('perguntou mesmo assim'); if (!Object.values((await estadoLS()).sessao.feitas).flat().some(Boolean)) throw new Error('perdeu a série marcada');
  await tocar('#abas a[data-aba=hoje]'); await ate(tem('.continuar', 'Continuar treino'), 'dá para continuar'); await js("localStorage.removeItem('meutreino:conforto'); 0"); await recarregar(); await pagina('#/dia/dia-1'); await ate('document.querySelector(".ex-link")', 'dia'); await tocar('#abas a[data-aba=mais]'); await ate(tem('#folha.aberta', 'Sair do treino?'), 'por padrão pergunta'); await tocar('#folha .fechar'); await folhaFechada();
});

await passo('Ajuda: perguntas sobre descanso, prancha e sair do treino', async () => {
  await seed([]); await recarregar(); await pagina('#/ajuda'); await ate('document.querySelector("#busca-ajuda")', 'ajuda');
  for (const [b, p] of [['descanso', 'Como mudo o descanso'], ['prancha', 'tempo para me posicionar'], ['pergunta', 'pergunta toda vez']]) { await digitar('#busca-ajuda', b); await ate(tem('#lista-ajuda summary', p), b); }
});

await passo('Fim do descanso: diz há quanto tempo acabou e "+30 s" dá mais tempo sem começar de novo', async () => {
  await comecarDia1('e.treinos[0].exercicios.forEach((x) => { x.series = 3; x.aquecimento = 0; x.descanso = 1; }); e.config.som = false;'); await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie');
  await ate('document.querySelector("#descanso.fim")', 'acabou', 5000); await ate(tem('#descanso .desc-passou', 'Terminou há'), 'há quanto tempo', 9000); await foto('c32-fim-descanso');
  await tamanhoTela(375, 667); await esperar(150); await semVazar('#descanso', 'fim do descanso'); if (await js('getComputedStyle(document.querySelector("#descanso .desc-passou")).display') !== 'none') throw new Error('em tela estreita a linha extra cobre as séries'); await foto('c32-fim-descanso'); await tamanhoTela(430, 932);
  await tocar('[aria-label="Mais 30 segundos de descanso"]'); await ate('document.querySelector("#descanso.aberto:not(.fim) .tempo b")', 'contando de novo'); const s = await js('Number(document.querySelector("#descanso .tempo b").textContent)'); if (!(s >= 28 && s <= 30)) throw new Error('+30 s deu ' + s);
  if (JSON.parse(await js("localStorage.getItem('meutreino:descanso')") || 'null') === null) throw new Error('o descanso novo não ficou guardado'); await tocar('#descanso .pular'); await tocar('#descanso .pular'); await ate('!document.querySelector("#descanso.aberto")', 'fechou');
});

await passo('Descanso contando: segurar +15 s continua somando; um toque soma só 15', async () => {
  await comecarDia1('e.treinos[0].exercicios.forEach((x) => { x.series = 3; x.aquecimento = 0; x.descanso = 60; }); e.config.som = false;'); await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie'); await ate('document.querySelector("#descanso.aberto .tempo b")', 'descanso');
  const fim = () => js("JSON.parse(localStorage.getItem('meutreino:descanso')).fim"), f0 = await fim(); await tocar('[aria-label="Mais 15 segundos"]'); const f1 = await fim(); if (Math.round((f1 - f0) / 1000) !== 15) throw new Error('um toque somou ' + (f1 - f0));
  await js('(() => { const b = document.querySelector("[aria-label=\\"Mais 15 segundos\\"]"); b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 })); return 0; })()'); await esperar(900); await js('(() => { const b = document.querySelector("[aria-label=\\"Mais 15 segundos\\"]"); b.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })); b.click(); return 0; })()');
  const s = Math.round((await fim() - f1) / 1000); if (s < 45 || s % 15) throw new Error('segurar somou ' + s + ' s'); await tocar('#descanso .pular'); await tocar('#descanso .pular');
});

await passo('Aviso de fim do descanso esquecido some sozinho depois de 5 minutos', async () => {
  await comecarDia1('e.treinos[0].exercicios.forEach((x) => { x.series = 3; x.aquecimento = 0; x.descanso = 1; }); e.config.som = false;'); await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie'); await ate('document.querySelector("#descanso.fim")', 'acabou', 5000);
  await esperar(1500); if (!await js('!!document.querySelector("#descanso.aberto")')) throw new Error('sumiu cedo'); await js('(() => { const r = Date.now.bind(Date); Date.now = () => r() + 301000; return 0; })()'); await ate('!document.querySelector("#descanso.aberto")', 'sumiu sozinho', 4000); await recarregar();
});

await passo('Treino de outro dia que ficou aberto: a tela inicial avisa e conclui no dia em que foi feito', async () => {
  await comecarDia1(); await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie'); await tocar('#descanso .pular'); await tocar('#descanso .pular'); const ontem = await js('(() => { const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })()');
  await js(`(() => { const e = JSON.parse(localStorage.getItem('meutreino:v1')); e.sessao.data = '${ontem}'; localStorage.setItem('meutreino:v1', JSON.stringify(e)); return 0; })()`); await recarregar(); await tocar('#abas a[data-aba=hoje]'); await esperar(300); if (await js('document.querySelector("#folha").classList.contains("aberta")')) await tocar('#folha button', 'Sair');
  await ate(tem('.continuar', 'Treino de ontem não concluído'), 'aviso'); if (await js('!!document.querySelector("#proxima-serie")')) throw new Error('atalho da próxima série num treino de ontem'); await semVazar('#tela', 'treino de ontem'); await foto('c34-treino-ontem');
  await tocar('#concluir-velho'); await ate(tem('#folha.aberta', 'Concluir assim mesmo?'), 'confirma'); await tocar('#folha button', 'Concluir'); await ate(tem('h1', 'Treino concluído!'), 'resumo');
  const r = (await estadoLS()).historico[0]; if (r.data !== ontem) throw new Error('registrou em ' + r.data); if ((await estadoLS()).sessao) throw new Error('a sessão ficou aberta');
  await pagina('#/'); await ate('document.querySelector(".card")', 'início'); if (await js('!!document.querySelector(".continuar, #concluir-velho")')) throw new Error('o aviso continuou');
});

await passo('Treino de hoje em andamento continua como antes (sem o aviso de outro dia)', async () => {
  await comecarDia1(); await tocar('.ex-link'); await tocar('.series:not(.aquec) .serie'); await tocar('#descanso .pular'); await tocar('#descanso .pular'); await tocar('#abas a[data-aba=hoje]'); await esperar(300); if (await js('document.querySelector("#folha").classList.contains("aberta")')) await tocar('#folha button', 'Sair'); await ate(tem('.continuar', 'Continuar treino'), 'continuar'); if (await js('!!document.querySelector("#concluir-velho")')) throw new Error('aviso de outro dia no treino de hoje');
});

await passo('Nenhum botão ou cartão colado em outro (mínimo de 8 px entre eles, em todas as telas visitadas)', async () => {
  if (colados.size) throw new Error(colados.size + ' par(es):\n         ' + [...colados].map(([t, onde]) => t + ' — ' + onde).join('\n         '));
});
await passo('Nenhum botão, link, campo ou imagem sem nome para o leitor de tela, em todas as telas visitadas', async () => {
  if (semNome.size) throw new Error(semNome.size + ' sem nome:\n         ' + [...semNome].map(([t, onde]) => t + ' — ' + onde).join('\n         '));
});

const falhas = resultados.filter((r) => !r[0]);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} telas ok` + (erros.length ? `, ${erros.length} erro(s) de console` : ', console limpo'));
encerrar(falhas.length ? 1 : 0);
