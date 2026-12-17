import * as L from './logica.js';

const CHAVE = 'meutreino:v1';
const CHAVE_BACKUP = 'meutreino:ultimo-backup'; // AAAA-MM-DD do último backup exportado (fora do estado: o esquema não muda)
const VERSAO_APP = '0.11.1'; // mostrada em Mais > Sobre
const CHAVE_COPIA = 'meutreino-copia-atualizacao'; // última cópia de segurança feita antes de atualizar (só uma)
const CHAVE_VERSAO = 'meutreino:versao-app'; // versão do app que gravou os dados por último
const CHAVE_DESCARTADOS = 'meutreino:dados-descartados'; // o que estava salvo antes de uma restauração ou quando não abriu (nunca apagado sozinho)
const lerLS = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const gravarLS = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
let estado = null;
const $ = (s) => document.querySelector(s);
const tela = $('#tela');
// tela.append(null) escreveria a palavra "null" na tela: ignora o que é vazio
const anexarOriginal = tela.append.bind(tela);
tela.append = (...nos) => anexarOriginal(...nos.filter((n) => n !== null && n !== undefined && n !== false));

// ---------- ícones (SVG chapado, desenhado aqui) ----------
const ICONES = {
  lua: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  check: '<path d="M9.2 16.6 5 12.4l-1.9 1.9 6.1 6.1L21 8.6l-1.9-1.9z"/>',
  cima: '<path d="M12 6 4.5 17h15z"/>',
  baixo: '<path d="M12 18 4.5 7h15z"/>',
  halter: '<path d="M7 4h2.5v16H7zM14.5 4H17v16h-2.5zM2.5 8H5v8H2.5zM19 8h2.5v8H19zM9.5 10.8h5v2.4h-5z"/>',
  fechar: '<path d="M5.6 4.2 12 10.6l6.4-6.4 1.4 1.4-6.4 6.4 6.4 6.4-1.4 1.4-6.4-6.4-6.4 6.4-1.4-1.4 6.4-6.4-6.4-6.4z"/>',
  seta: '<path d="M8.6 3.6 7 5.2 13.8 12 7 18.8l1.6 1.6L17 12z"/>',
  voltar: '<path d="M15.4 3.6 17 5.2 10.2 12 17 18.8l-1.6 1.6L7 12z"/>',
  ajuda: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 15h2v2h-2zm1-11a3.5 3.5 0 0 1 1.2 6.8c-.5.2-.7.5-.7 1V14h-2v-.3c0-1.3.8-2 1.6-2.3.5-.2.9-.6.9-1.2A1.5 1.5 0 0 0 10.5 9.5H8.6A3.4 3.4 0 0 1 12 6z"/>',
  lapis: '<path d="M3 17.3V21h3.7L17.8 9.9l-3.7-3.7zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z"/>',
  relogio: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5v4.6l3.4 2-1 1.7L11 12.6V7z"/>',
  alca: '<path d="M8 5.5a1.7 1.7 0 1 1 0 .01zM16 5.5a1.7 1.7 0 1 1 0 .01zM8 12a1.7 1.7 0 1 1 0 .01zM16 12a1.7 1.7 0 1 1 0 .01zM8 18.5a1.7 1.7 0 1 1 0 .01zM16 18.5a1.7 1.7 0 1 1 0 .01z"/>',
  copia: '<path d="M8 3h11a2 2 0 0 1 2 2v11h-2.5V5.5H8zM4 7h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/>',
  lixo: '<path d="M9 3h6l1 1.5h4V7H4V4.5h4zM5.5 8.5h13l-1 12.5h-11z"/>',
  perna: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.5 12.5 12" stroke-width="6.5"/><path d="M12.5 12 10.5 19" stroke-width="4.8"/><path d="M9.5 21.5h7" stroke-width="3"/></g>',
  braco: '<g transform="rotate(-45 12 12)"><rect x="1.5" y="8" width="3.4" height="8" rx="1.3"/><rect x="5.6" y="5.5" width="3.8" height="13" rx="1.5"/><rect x="14.6" y="5.5" width="3.8" height="13" rx="1.5"/><rect x="19.1" y="8" width="3.4" height="8" rx="1.3"/><rect x="9" y="10.7" width="6" height="2.6" rx="1"/></g>'
};
function ico(nome, classe = '') {
  const el = document.createElement('span');
  el.className = 'ico ' + classe; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<svg viewBox="0 0 24 24">' + ICONES[nome] + '</svg>';
  return el;
}

// ---------- utilidades de DOM ----------
function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) el.append(f.nodeType ? f : document.createTextNode(String(f)));
  return el;
}
function avisar(msg, ms = 2600) {
  const a = $('#aviso'); a.textContent = msg; a.hidden = false;
  clearTimeout(avisar.t); avisar.t = setTimeout(() => (a.hidden = true), ms);
}
const dataBonita = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return `${L.DIAS_CURTOS[dt.getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`;
};

// ---------- armazenamento ----------
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify({ app: 'MeuTreino', ...estado })); }
  catch { avisar('Não consegui salvar (armazenamento cheio?).'); }
  atualizarTela();
}
let avisoInicial = null; // {texto, ms}: mostrado depois da primeira tela
const guardarCopia = (copia) => gravarLS(CHAVE_COPIA, L.textoDaCopia(copia));
const copiaGuardada = () => L.lerCopia(lerLS(CHAVE_COPIA));
async function estadoNovo() { return L.estadoDaFichaInicial(await (await fetch('dados/ficha-inicial.json')).json()); }
// Abre os dados com proteção: nunca sobrescreve o que está salvo sem antes guardar cópia; se a migração falhar, tenta a cópia.
async function carregar() {
  const bruto = lerLS(CHAVE);
  let copia = copiaGuardada();
  // Veio de outra versão e ninguém guardou cópia (ex.: de uma versão sem este recurso): guarda o que está salvo antes de mexer.
  if (L.precisaCopiarNaAbertura({ temDados: !!bruto, versaoGravada: lerLS(CHAVE_VERSAO), versaoApp: VERSAO_APP, copia })) {
    const nova = L.lerCopia(L.textoDaCopia(L.montarCopia({ dados: bruto, versaoOrigem: lerLS(CHAVE_VERSAO) || 'anterior' })));
    if (nova && guardarCopia(nova)) copia = nova;
  }
  const pendente = !!copia && !copia.conferida;
  if (!bruto && !pendente) { estado = await estadoNovo(); gravarLS(CHAVE_VERSAO, VERSAO_APP); salvar(); return; } // 1ª abertura
  let lido = null, erro = null;
  if (bruto) { try { lido = L.importar(bruto); } catch (e) { erro = e; console.warn('Dados salvos não abriram', e); } }
  const d = L.decidirPosCarga({ copia, estado: lido, erro });
  if (d.acao === 'restaurar') {
    if (bruto) gravarLS(CHAVE_DESCARTADOS, bruto); // o que estava lá fica guardado à parte
    estado = copia.estado; salvar();
    avisoInicial = { texto: d.motivo === 'atualizacao' ? 'Restauramos seus dados de antes da atualização.' : `Seus dados não abriram. Restauramos a última cópia (${L.dataCompleta(L.dataDaCopia(copia))}).`, ms: 7000 };
    console.warn('Dados restaurados da cópia:', d.problemas.join(', '));
  } else if (d.acao === 'preservar') {
    if (bruto) gravarLS(CHAVE_DESCARTADOS, bruto);
    estado = await estadoNovo(); salvar();
    avisoInicial = { texto: 'Não consegui ler seus dados antigos. Guardei o que estava salvo à parte e abri com a ficha inicial.', ms: 9000 };
  } else {
    estado = lido;
    if (d.acao === 'ok') avisoInicial = { texto: `Atualizado para ${VERSAO_APP}. Seus dados estão salvos.`, ms: 3500 };
  }
  if (pendente && d.acao !== 'preservar') guardarCopia({ ...copia, conferida: true }); // conferida: o aviso não se repete; a cópia fica para restaurar em Mais
  gravarLS(CHAVE_VERSAO, VERSAO_APP);
}

// ---------- tela acesa durante o treino (Screen Wake Lock) ----------
let wake = null, pedindoTela = false;
function querTelaAcesa() {
  return !!(estado && estado.config.telaAcesa && L.sessaoTemMarcas(estado.sessao) && document.visibilityState === 'visible');
}
async function atualizarTela() {
  if (pedindoTela) return;
  pedindoTela = true;
  try {
    if (querTelaAcesa() && !wake && navigator.wakeLock) {
      const w = await navigator.wakeLock.request('screen');
      wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; });
    }
    if (!querTelaAcesa() && wake) { const w = wake; wake = null; await w.release(); }
  } catch { /* sem a API, ou o sistema recusou: segue sem tela acesa, em silêncio */ } finally { pedindoTela = false; }
}
document.addEventListener('visibilitychange', atualizarTela);

// ---------- luz que acompanha o movimento (Hoje) ----------
// Só escuta o sensor com: preferência ligada, tela Hoje aberta, página visível e sem "reduzir movimento". Muda só transform/opacity da camada #luz.
// Nada do sensor é guardado; a preferência (ligado/desligado) fica em config.luzMovimento.
let luzOuvindo = false, luzAtual = { ...L.LUZ_BASE }, luzAlvo = { ...L.LUZ_BASE }, luzFrame = 0;
const semMovimentoReduzido = () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const temSensor = () => typeof DeviceOrientationEvent !== 'undefined';
const querLuz = () => !!estado?.config.luzMovimento && temSensor() && semMovimentoReduzido() && document.visibilityState === 'visible' && document.body.classList.contains('na-hoje');
function pintarLuz() {
  luzFrame = 0;
  luzAtual = L.suavizarLuz(luzAtual, luzAlvo);
  const el = document.getElementById('luz');
  el.style.transform = `translate3d(${luzAtual.x.toFixed(1)}px,${luzAtual.y.toFixed(1)}px,0) scale(${luzAtual.escala.toFixed(3)})`;
  el.style.opacity = luzAtual.opacidade.toFixed(3);
  if (luzOuvindo && !L.luzParada(luzAtual, luzAlvo)) luzFrame = requestAnimationFrame(pintarLuz); // para sozinho quando chega
}
function aoInclinar(ev) {
  luzAlvo = L.luzDeInclinacao({ beta: ev.beta, gamma: ev.gamma });
  if (!luzFrame) luzFrame = requestAnimationFrame(pintarLuz);
}
function atualizarLuz() {
  const quer = querLuz();
  if (quer && !luzOuvindo) { window.addEventListener('deviceorientation', aoInclinar); luzOuvindo = true; }
  else if (!quer && luzOuvindo) {
    window.removeEventListener('deviceorientation', aoInclinar); luzOuvindo = false;
    cancelAnimationFrame(luzFrame); luzFrame = 0;
    luzAtual = { ...L.LUZ_BASE }; luzAlvo = { ...L.LUZ_BASE };
    const el = document.getElementById('luz'); el.style.transform = ''; el.style.opacity = ''; // volta à luz parada
  }
}
document.addEventListener('visibilitychange', atualizarLuz);

// ---------- cronômetro de descanso ----------
let desc = null; // {fim, total, avisou}
let audioCtx = null;
function audio() {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch { /* sem áudio */ }
}
function bip() {
  if (!estado.config.som) return;
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination); o.frequency.value = 880; g.gain.value = 0.15;
    o.start(); o.stop(audioCtx.currentTime + 0.3);
  } catch { /* sem áudio */ }
}
const RAIO_ANEL = 46, CIRC_ANEL = 2 * Math.PI * RAIO_ANEL;
function iniciarDescanso(segundos) {
  if (!(segundos >= 1)) return;
  audio();
  desc = { fim: Date.now() + segundos * 1000, total: segundos, avisou: false };
  tickDescanso();
}
function fecharDescanso() { desc = null; redefinirPular(); tickDescanso(); }
// "Pular" pede confirmação: o 1º toque vira "Confirmar?" (contorno, sem preenchimento) e só o 2º toque pula; sem o 2º toque em 3 s, volta ao normal.
let pularTimer = null;
function redefinirPular() {
  clearTimeout(pularTimer); pularTimer = null;
  const b = document.querySelector('#descanso .pular'); if (b) { b.textContent = 'Pular'; b.classList.remove('confirmar'); }
  const sr = document.querySelector('#descanso .so-leitor'); if (sr) sr.textContent = '';
}
function pedirPular(ev) {
  if (pularTimer) { fecharDescanso(); return; }
  const b = ev.currentTarget; b.textContent = 'Confirmar?'; b.classList.add('confirmar');
  const sr = document.querySelector('#descanso .so-leitor'); if (sr) sr.textContent = 'Toque de novo para pular o descanso.';
  pularTimer = setTimeout(redefinirPular, 3000);
}
function ajustarDescanso(ms) { if (!desc) return; desc.fim += ms; desc.total = Math.max(desc.total, Math.ceil((desc.fim - Date.now()) / 1000)); tickDescanso(); }
const textoTempo = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s));
// O tempo vem sempre da hora de término (Date.now), nunca de contagem de ticks: não atrasa com a tela apagada.
function tickDescanso() {
  const el = $('#descanso');
  if (!desc) { el.classList.remove('aberto'); el.dataset.modo = ''; return; }
  const resta = Math.ceil((desc.fim - Date.now()) / 1000);
  if (resta <= 0) {
    if (!desc.avisou) { desc.avisou = true; if (estado.config.som) navigator.vibrate?.([300, 150, 300, 150, 300]); bip(); }
    if (el.dataset.modo !== 'fim') {
      el.dataset.modo = 'fim'; el.className = 'descanso fim aberto'; redefinirPular();
      el.replaceChildren(h('div', { class: 'tempo-fim' }, 'Hora da próxima série!'), h('button', { onclick: fecharDescanso }, 'OK'));
    }
    return;
  }
  const frac = Math.max(0, Math.min(1, (desc.fim - Date.now()) / (desc.total * 1000)));
  if (el.dataset.modo !== 'conta') {
    el.dataset.modo = 'conta'; el.className = 'descanso aberto';
    const anel = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    anel.setAttribute('viewBox', '0 0 100 100'); anel.setAttribute('aria-hidden', 'true');
    anel.innerHTML = `<circle class="anel-fundo" cx="50" cy="50" r="${RAIO_ANEL}"/><circle class="anel-resta" cx="50" cy="50" r="${RAIO_ANEL}" stroke-dasharray="${CIRC_ANEL}"/>`;
    el.replaceChildren(
      h('div', { class: 'relogio', role: 'timer', 'aria-label': 'Tempo de descanso' }, anel, h('div', { class: 'tempo' }, h('b'), h('small', {}, 'segundos'))),
      h('div', { class: 'desc-botoes' },
        h('div', { class: 'acoes' }, h('button', { class: 'mini', 'aria-label': 'Menos 15 segundos', onclick: () => ajustarDescanso(-15000) }, '−15\u00a0s'),
          h('button', { class: 'mini', 'aria-label': 'Mais 15 segundos', onclick: () => ajustarDescanso(15000) }, '+15\u00a0s')),
        h('button', { class: 'pular', onclick: pedirPular }, 'Pular'), h('span', { class: 'so-leitor', role: 'status' })));
  }
  el.querySelector('.tempo b').textContent = textoTempo(resta);
  el.querySelector('.anel-resta').style.strokeDashoffset = String(CIRC_ANEL * (1 - frac));
}
setInterval(() => { if (desc) tickDescanso(); }, 250);
document.addEventListener('visibilitychange', () => { if (desc) tickDescanso(); });

// ---------- navegação ----------
const rota = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
const ir = (caminho) => { location.hash = '#/' + caminho.map(encodeURIComponent).join('/'); };
const irSemHistorico = (caminho) => location.replace('#/' + caminho.map(encodeURIComponent).join('/'));
// Profundidade das telas do treino: início 0 > treino 1 > exercício 2. Define o lado de onde a tela entra.
const NIVEL = { '': 0, dia: 1, ex: 2 };
let nivelAnterior = 0;
let dirPedida = null; // anterior/próximo escolhe sozinho o lado
let opcaoProgresso = 'historico'; // lembrada durante a sessão
let abaAtual = 'hoje';
function marcarAba() {
  document.querySelectorAll('#abas [data-aba]').forEach((a) => { a.classList.toggle('ativa', a.dataset.aba === abaAtual); if (a.dataset.aba === abaAtual) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
function desenhar(animar = false) {
  const r = rota();
  if (r[0] === 'backup') { irSemHistorico(['mais']); return; } // a antiga tela de Backup virou a página Mais
  const prog = L.rotaProgresso(r[0], opcaoProgresso);
  if (prog.progresso) opcaoProgresso = prog.opcao; // lembra a última opção usada
  abaAtual = prog.progresso ? 'progresso' : ({ '': 'hoje', dia: 'hoje', ex: 'hoje', fichas: 'fichas', mais: 'mais', resumo: 'progresso', recordes: 'progresso', calendario: 'progresso' }[r[0]] || 'hoje');
  marcarAba();
  const semNome = !L.nomeValido(estado.nome); // sem nome o app fica bloqueado na tela do nome
  document.body.classList.toggle('sem-nome', semNome);
  const telas = { '': telaInicio, dia: telaDia, ex: telaExercicio, progresso: telaProgresso, historico: telaProgresso, evolucao: telaProgresso, fichas: telaFichas, mais: telaMais, resumo: telaResumo, recordes: telaRecordes, calendario: telaProgresso };
  const pedida = dirPedida; dirPedida = null;
  pararTempoTotal();
  tela.replaceChildren();
  if (semNome) telaNome(); else (telas[r[0]] || telaInicio)(r);
  tela.classList.toggle('ex-fit', !semNome && r[0] === 'ex');
  document.body.classList.toggle('na-hoje', !semNome && !r[0]); atualizarLuz();
  const nivel = r[0] in NIVEL ? NIVEL[r[0]] : -1;
  if (animar) {
    let dir = 'fade';
    if (nivel >= 0 && nivelAnterior >= 0) dir = nivel > nivelAnterior ? 'frente' : nivel < nivelAnterior ? 'volta' : 'fade';
    animarEntrada(pedida || dir);
  }
  nivelAnterior = nivel;
}
// Só transform e opacity: não pesa na rolagem nem atrasa o toque.
function animarEntrada(dir) {
  tela.classList.remove('entra-frente', 'entra-volta', 'entra-fade');
  [...tela.children].forEach((c, i) => { c.style.setProperty('--i', Math.min(i, 9)); c.classList.add('surge'); });
  void tela.offsetWidth; // reinicia a animação
  tela.classList.add('entra-' + dir);
}
window.addEventListener('hashchange', () => { if (folha.classList.contains('aberta')) fecharFolha(); desenhar(true); tela.scrollTop = 0; });
const redesenhar = () => { const y = tela.scrollTop; desenhar(); tela.scrollTop = y; };

// Sair do treino com séries marcadas (voltar ou trocar de aba): pergunta antes. As marcas ficam guardadas.
document.addEventListener('click', (ev) => {
  const a = ev.target.closest?.('a[href^="#/"]');
  if (!a || ev.defaultPrevented || !estado || folha.classList.contains('aberta')) return;
  const destino = a.getAttribute('href').replace(/^#\/?/, '').split('/')[0];
  if (!L.precisaConfirmarSaida(rota()[0], destino, estado.sessao)) return;
  ev.preventDefault();
  const p = L.progresso(estado.sessao), href = a.getAttribute('href');
  confirmarFolha('Sair do treino?', `Você marcou ${p.feitas} de ${p.total} séries e ainda não concluiu. As marcações ficam guardadas e você continua depois pela tela inicial.`, 'Sair').then((ok) => { if (ok) location.hash = href; });
}, true);

// ---------- Sessão (treino em andamento) ----------
function limparSessaoVelha() {
  const s = estado.sessao;
  if (s && ((s.data !== L.dataLocal() && !L.sessaoTemMarcas(s)) || !L.acharTreino(estado, s.treinoId))) { estado.sessao = null; salvar(); }
}
function pedirTrocaDeTreino(t) {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/' }, ico('voltar'), 'Início')));
  confirmarFolha('Trocar de treino?', `Você tem séries marcadas em outro treino. Começar o ${t.nome} apaga essas marcações.`, 'Começar', true).then((ok) => {
    if (!ok) { irSemHistorico(['']); return; }
    estado.sessao = L.iniciarSessao(t); salvar(); redesenhar();
  });
}
// Garante que existe uma sessão do treino t. Se há outra com séries marcadas, pergunta antes de trocar.
function abrirSessao(t) {
  limparSessaoVelha();
  const s = estado.sessao;
  if (!s || s.treinoId !== t.id) {
    if (L.sessaoTemMarcas(s)) return false; // há outro treino em andamento: telaDia pergunta na folha
    estado.sessao = L.iniciarSessao(t); salvar();
  }
  const sess = estado.sessao;
  for (const e of t.exercicios) { // exercício novo na ficha com treino em andamento
    if (!sess.feitas[e.id]) { sess.feitas[e.id] = Array(Math.max(1, parseInt(e.series, 10) || 1)).fill(false); sess.cargas[e.id] = e.carga ?? null; }
  }
  return true;
}

// ---------- Página inicial ----------
function telaNome() {
  const campo = h('input', { id: 'nome', maxlength: 30, autocomplete: 'off', placeholder: 'Seu nome', 'aria-label': 'Como você quer ser chamada?' });
  const ok = h('button', { class: 'grande', disabled: true, onclick: () => guardar() }, 'Continuar');
  const guardar = () => { const n = L.nomeValido(campo.value); if (!n) return; estado.nome = n; salvar(); location.hash = '#/'; desenhar(true); };
  tela.append(h('div', { class: 'boas-vindas' }, ico('halter', 'grande'),
    h('h1', {}, 'Bem-vindo ao MeuTreino'), h('p', { class: 'sub' }, 'Como você quer ser chamada?'), campo,
    h('p', { class: 'mudo' }, 'O nome fica só neste aparelho. Você troca quando quiser, na aba Mais.'),
    ok));
  campo.addEventListener('input', () => { ok.disabled = !L.nomeValido(campo.value); });
  campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') guardar(); });
}
// anel de progresso em SVG (o traço cresce com stroke-dashoffset)
function anelProgresso(feitas, total) {
  const f = total ? feitas / total : 0, c = 2 * Math.PI * 21;
  const d = h('div', { class: 'anel-prog', role: 'img', 'aria-label': `${feitas} de ${total} séries` });
  d.innerHTML = `<svg viewBox="0 0 50 50" aria-hidden="true"><circle class="anel-fundo" cx="25" cy="25" r="21"/><circle class="anel-resta" cx="25" cy="25" r="21" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}"/></svg>`;
  d.append(h('span', {}, h('b', {}, `${feitas}/${total}`), h('small', {}, 'séries')));
  return d;
}
function telaInicio() {
  limparSessaoVelha();
  tela.append(h('h1', {}, L.saudacao(estado.nome)), h('p', { class: 'sub' }, 'Selecione o seu dia de treino'));
  if (!estado.treinos.length) {
    tela.append(h('div', { class: 'vazio' }, 'Nenhum treino cadastrado.'), h('a', { class: 'btn grande', href: '#/fichas' }, 'Criar fichas'));
    return;
  }
  const s = estado.sessao;
  const andamento = s && L.sessaoTemMarcas(s) ? { id: s.treinoId, p: L.progresso(s) } : null;
  if (andamento) {
    const t = L.acharTreino(estado, andamento.id), p = andamento.p;
    tela.append(h('a', { class: 'card destaque continuar', href: '#/dia/' + encodeURIComponent(t.id) },
      h('div', { class: 'cresce' }, h('div', { class: 'etiqueta' }, 'Continuar treino'), h('div', { class: 'nome grande-nome' }, t.nome),
        h('div', { class: 'mudo' }, `${p.feitas} de ${p.total} séries feitas`), barra(p.feitas, p.total)), ico('seta')));
  }
  const rec = L.recomendadoId(estado);
  if (!rec) tela.append(h('div', { class: 'descanso-aviso' }, ico('lua'), h('span', {}, 'Hoje é dia de descanso. Se quiser, treine mesmo assim:')));
  for (const t of estado.treinos) {
    const eh = t.id === rec;
    const lado = andamento && andamento.id === t.id ? anelProgresso(andamento.p.feitas, andamento.p.total) : ico('seta');
    tela.append(h('a', { class: 'card linha dia' + (eh ? ' recomendado' : ''), href: '#/dia/' + encodeURIComponent(t.id) },
      h('span', { class: 'musculo' }, ico(L.iconeDoTreino(t))),
      h('div', { class: 'cresce' }, eh ? h('div', { class: 'etiqueta' }, 'Recomendado hoje') : null,
        h('div', { class: 'nome grande-nome' }, t.nome), h('div', { class: 'mudo' }, t.descricao),
        h('div', { class: 'mudo' }, `${t.exercicios.length} exercício${t.exercicios.length === 1 ? '' : 's'}`)), lado));
  }
}
// barra de progresso: a largura é um scaleX, então cresce suave (só transform)
const ultimaBarra = new Map();
function barra(feitas, total, chave = 'x') {
  const f = total ? feitas / total : 0;
  const i = h('i', { style: `transform:scaleX(${ultimaBarra.has(chave) ? ultimaBarra.get(chave) : f})` });
  if (ultimaBarra.has(chave) && ultimaBarra.get(chave) !== f) requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transform = `scaleX(${f})`; }));
  ultimaBarra.set(chave, f);
  return h('div', { class: 'barra' }, i);
}

// ---------- Treino escolhido ----------
function telaDia(r) {
  const t = L.acharTreino(estado, r[1]);
  if (!t) { irSemHistorico(['']); return; }
  if (!abrirSessao(t)) { pedirTrocaDeTreino(t); return; }
  const s = estado.sessao, p = L.progresso(s);
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/' }, ico('voltar'), 'Início')),
    h('div', { class: 'cab-dia' }, h('div', { class: 'tempo-total', role: 'timer', 'aria-label': 'Tempo de treino' }, ico('relogio'), h('b', { id: 'tempo-total' }, '00:00')), h('h1', {}, t.nome), h('p', { class: 'sub' }, t.descricao),
      h('div', { class: 'mudo' }, `${t.exercicios.length} exercício${t.exercicios.length === 1 ? '' : 's'}`),
      barra(p.feitas, p.total, 'dia-' + t.id), h('div', { class: 'mudo' }, `${p.feitas} de ${p.total} séries feitas`)));
  iniciarTempoTotal(s.iniciadoEm);
  for (const e of t.exercicios) {
    const marcas = s.feitas[e.id] || [];
    const feitas = marcas.filter(Boolean).length;
    const completo = feitas === marcas.length;
    tela.append(h('a', { class: 'card linha', href: '#/ex/' + encodeURIComponent(e.id) },
      h('div', { class: 'cresce' }, h('div', { class: 'nome' }, e.nome), h('div', { class: 'mudo' }, `${e.series} × ${e.reps} · ${L.formatarCarga(s.cargas[e.id])}`)),
      h('span', { class: 'chip' }, completo ? [ico('check'), 'feito'] : `${feitas}/${marcas.length}`)));
  }
  tela.append(h('button', { class: 'grande', style: 'margin-top:8px', disabled: p.feitas === 0, onclick: concluir }, 'Concluir treino'),
    h('button', { class: 'sec perigo grande', style: 'margin-top:10px', disabled: p.feitas === 0, onclick: async () => {
      if (await confirmarFolha('Limpar marcações?', 'Todas as séries marcadas neste treino serão desmarcadas.', 'Limpar', true)) { estado.sessao = L.iniciarSessao(t); ultimaBarra.delete('dia-' + t.id); salvar(); redesenhar(); } } }, 'Limpar marcações'));
}
// Cronômetro total: calculado por Date.now(), só roda com a tela do treino aberta.
let tempoTotal = null;
function pararTempoTotal() { clearInterval(tempoTotal); tempoTotal = null; }
function iniciarTempoTotal(inicio) {
  pararTempoTotal();
  const t0 = Date.parse(inicio);
  const pinta = () => { const el = document.getElementById('tempo-total'); if (!el) { pararTempoTotal(); return; } el.textContent = L.formatarRelogio(Math.max(0, Math.floor((Date.now() - t0) / 1000))); };
  pinta(); tempoTotal = setInterval(pinta, 1000);
}
async function concluir() {
  const p = L.progresso(estado.sessao);
  if (p.feitas < p.total && !(await confirmarFolha('Concluir assim mesmo?', `Você fez ${p.feitas} de ${p.total} séries.`, 'Concluir'))) return;
  estado = L.concluirSessao(estado);
  salvar(); fecharDescanso();
  ultimaBarra.clear();
  irSemHistorico(['resumo', estado.historico[0].id]);
}
// Anel laranja que se completa, com o check no meio (a comemoração). Sem emoji.
function anelFesta() {
  const f = h('div', { class: 'festa cabeca', 'aria-hidden': 'true' });
  f.innerHTML = '<svg viewBox="0 0 120 120"><circle class="anel-fundo" cx="60" cy="60" r="52"/><circle class="anel" cx="60" cy="60" r="52" pathLength="100"/><path class="visto" d="M38 62l16 16 30-34" pathLength="100"/></svg>';
  return f;
}
let resumoVoltar = null; // de onde o resumo foi aberto: '#/historico' ou '#/calendario'
function telaResumo(r) {
  const reg = estado.historico.find((x) => x.id === r[1]);
  if (!reg) { irSemHistorico(['historico']); return; }
  const veio = resumoVoltar; resumoVoltar = null;
  const sf = L.seriesDoRegistro(reg), dur = L.duracaoSegundos(reg), recs = L.recordesDoDia(estado.historico, reg);
  const dado = (rot, val) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot));
  tela.append(...[
    veio ? h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: veio }, ico('voltar'), veio === '#/calendario' ? 'Calendário' : 'Histórico')) : null,
    anelFesta(),
    recs.length ? h('div', { class: 'novo-recorde', role: 'status' }, 'Novo recorde!') : null,
    h('h1', { class: 'centro' }, veio ? reg.treinoNome : 'Treino concluído!'),
    h('p', { class: 'sub centro' }, veio ? dataBonita(reg.data) : `${reg.treinoNome} · ${dataBonita(reg.data)}`),
    h('div', { class: 'dados' }, dado('Duração', L.formatarDuracao(dur)), dado('Séries feitas', `${sf.feitas}/${sf.total}`),
      dado('Volume total', L.formatarVolume(L.volumeTotal(reg))), dado('Recordes', String(recs.length))),
    h('h2', {}, 'Recordes do dia'),
    ...(recs.length ? recs.map((x) => h('div', { class: 'card linha' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, x.nome),
        h('div', { class: 'mudo' }, `antes: ${L.formatarCarga(x.anterior)}`)), h('span', { class: 'chip' }, L.formatarCarga(x.carga))))
      : [h('div', { class: 'card mudo' }, 'Nenhum recorde de carga neste treino. Continue firme.')]),
    h('a', { class: 'btn grande', style: 'margin-top:8px;width:100%', href: '#/' }, 'Voltar ao início')].filter(Boolean));
}

// ---------- Detalhe do exercício ----------
function quadroAnimacao(anim) {
  const caixa = h('div', { class: 'anim' });
  const vazio = () => caixa.replaceChildren('Animação em breve');
  if (!anim) { vazio(); return caixa; }
  caixa.append(h('img', { src: `animacoes/${anim}.webp`, alt: 'Animação do exercício', onerror: vazio }));
  return caixa;
}
let recemMarcada = null;
function telaExercicio(r) {
  limparSessaoVelha();
  const s = estado.sessao;
  const t = s && L.acharTreino(estado, s.treinoId);
  const idx = t ? t.exercicios.findIndex((e) => e.id === r[1]) : -1;
  if (idx < 0) { irSemHistorico(['']); return; }
  const e = t.exercicios[idx];
  const marcas = s.feitas[e.id];
  const ultima = L.ultimaVez(estado.historico, e.nome), sug = L.sugestaoCarga(ultima, s.cargas[e.id]);
  // carga: <select> nativo (no iPhone abre a roleta do sistema); 0 a 300 kg de 1 em 1, mais o valor salvo se for quebrado (42,5)
  const cargaSalva = typeof s.cargas[e.id] === 'number' ? s.cargas[e.id] : null;
  const campoCarga = h('select', { id: 'carga', 'aria-label': 'Carga em kg', onchange: (ev) => { estado.sessao = L.definirCarga(estado.sessao, e.id, ev.target.value); salvar(); } },
    h('option', { value: '' }, '— kg'), L.opcoesCarga(cargaSalva).map((v) => h('option', { value: String(v) }, `${L.numeroParaCampo(v)}\u00a0kg`)));
  campoCarga.value = cargaSalva === null ? '' : String(Math.round(cargaSalva * 100) / 100);
  const vizinho = (d, icone, rotulo) => {
    const o = t.exercicios[idx + d];
    return o ? h('a', { class: 'btn sec mini', 'aria-label': rotulo, href: '#/ex/' + encodeURIComponent(o.id), onclick: () => { dirPedida = d > 0 ? 'frente' : 'volta'; } }, ico(icone))
      : h('button', { class: 'sec mini', 'aria-label': rotulo, disabled: true }, ico(icone));
  };
  tela.append(
    h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/dia/' + encodeURIComponent(t.id) }, ico('voltar'), 'Voltar'),
      h('span', { class: 'mudo cresce' }, `${idx + 1} de ${t.exercicios.length}`), vizinho(-1, 'voltar', 'Exercício anterior'), vizinho(1, 'seta', 'Próximo exercício')),
    h('h1', { class: 'ex-titulo' }, e.nome),
    e.nota ? h('div', { class: 'ex-nota mudo' }, e.nota) : null,
    h('div', { class: 'ex-sub-linha' }, h('p', { class: 'sub ex-sub' }, `${e.series} séries × ${e.reps}`),
      h('span', { class: 'ex-botoes' }, h('button', { class: 'sec como-fazer so-ico', 'aria-label': 'Anotação', onclick: () => abrirNota(e) }, ico('lapis')),
        tecnicas?.[e.anim] ? h('button', { class: 'sec como-fazer', onclick: () => abrirTecnica(e) }, ico('ajuda'), 'Como fazer?') : null)),
    ultima ? h('div', { class: 'ex-ultima' }, h('span', { class: 'mudo' }, `Última vez: ${L.dataCurta(ultima.data)} · ${L.formatarCarga(ultima.carga)} · ${ultima.seriesFeitas}/${ultima.seriesTotal}`),
      sug !== null ? h('button', { class: 'sec sugestao', onclick: (ev) => { campoCarga.value = String(sug); campoCarga.dispatchEvent(new Event('change')); ev.currentTarget.remove(); } }, `Que tal ${L.numeroParaCampo(sug)}\u00a0kg hoje? (+${L.numeroParaCampo(Math.round((sug - ultima.carga) * 100) / 100)}\u00a0kg)`) : null) : null,
    quadroAnimacao(e.anim),
    h('div', { class: 'ex-campos' },
      h('div', {}, h('label', { for: 'carga' }, 'Carga (kg)'), campoCarga),
      h('div', {}, h('label', { for: 'desc' }, 'Descanso (s)'),
        h('input', { id: 'desc', inputmode: 'numeric', value: e.descanso, onchange: (ev) => {
          const n = parseInt(ev.target.value, 10);
          if (!(n > 0 && n < 1800)) { ev.target.value = e.descanso; return; }
          e.descanso = n; salvar(); avisar('Descanso salvo para este exercício.'); } }))),
    h('div', { class: 'series', role: 'group', 'aria-label': 'Séries (toque ao terminar cada uma)' }, marcas.map((f, i) => h('button', { class: 'serie' + (f ? ' feita' : '') + (recemMarcada === e.id + ':' + i ? ' pop' : ''), 'aria-pressed': String(f), 'aria-label': `Série ${i + 1}`,
      onclick: () => {
        const ss = L.definirCarga(estado.sessao, e.id, campoCarga.value);
        const res = L.alternarSerie(ss, e.id, i);
        estado.sessao = res.sessao; salvar();
        recemMarcada = res.marcada ? e.id + ':' + i : null;
        if (res.marcada && i < marcas.length - 1) iniciarDescanso(e.descanso);
        redesenhar();
      } }, f ? ico('check') : i + 1))),
    h('button', { class: 'ex-descanso', onclick: () => iniciarDescanso(e.descanso) }, `Iniciar descanso (${e.descanso}\u00a0s)`));
}

function abrirNota(e) {
  const campo = h('textarea', { id: 'nota', maxlength: 140, rows: 3, placeholder: 'ex.: banco na posição 4', 'aria-label': 'Anotação do exercício' });
  campo.value = e.nota || '';
  const cont = h('div', { class: 'mudo', style: 'text-align:right' }, '');
  const conta = () => { cont.textContent = campo.value.length + '/140'; };
  campo.addEventListener('input', conta); conta();
  montarFolha('Anotação: ' + e.nome, [campo, cont], h('button', { class: 'grande', onclick: () => {
    const n = campo.value.replace(/\s+/g, ' ').trim().slice(0, 140);
    if (n) e.nota = n; else delete e.nota;
    fecharFolha(); salvar(); redesenhar(); } }, 'Salvar'));
}

// ---------- Histórico ----------
function telaHistorico(alvo = tela) {
  if (!estado.historico.length) { alvo.append(h('div', { class: 'vazio' }, 'Nada por aqui ainda. Conclua um treino para ele aparecer.')); return; }
  for (const reg of estado.historico) {
    alvo.append(h('div', { class: 'card' },
      h('div', { class: 'linha' }, h('a', { class: 'cresce reg-link', href: '#/resumo/' + encodeURIComponent(reg.id), 'aria-label': 'Ver resumo de ' + reg.treinoNome, onclick: () => { resumoVoltar = '#/historico'; } },
          h('div', { class: 'nome' }, reg.treinoNome), h('div', { class: 'mudo' }, dataBonita(reg.data))),
        h('button', { class: 'sec perigo mini', 'aria-label': 'Excluir registro', onclick: async () => {
          if (!(await confirmarFolha('Excluir este treino?', 'Ele sai do histórico. Não dá para desfazer.', 'Excluir', true))) return;
          estado.historico = estado.historico.filter((x) => x.id !== reg.id); salvar(); redesenhar(); } }, ico('lixo'))),
      reg.exercicios.map((e) => h('div', { class: 'mudo', style: 'margin-top:6px' }, h('b', { style: 'color:var(--txt)' }, e.nome), ` — ${e.seriesFeitas}/${e.seriesTotal} séries · ${L.formatarCarga(e.carga)}`))));
  }
}

// ---------- Evolução ----------
const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, a, txt) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(a || {})) el.setAttribute(k, v);
  if (txt !== undefined) el.textContent = txt;
  return el;
}
// Gráfico de linha em SVG próprio: viewBox fixo, largura 100% (escala junto com a tela). Tocar num ponto abre o balão.
function grafico(dados) {
  const W = 340, H = 236, ml = 40, mr = 16, mt = 18, mb = 34;
  const { escala, pontos, rotulos } = dados;
  const x = (f) => ml + f * (W - ml - mr);
  const y = (v) => mt + (H - mt - mb) * (1 - (v - escala.min) / (escala.max - escala.min));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'graf', role: 'img', 'aria-label': 'Gráfico da carga ao longo do tempo' });
  svg.append(sv('defs', {}), sv('text', { x: 4, y: 11, class: 'g-eixo' }, 'kg'));
  svg.firstChild.innerHTML = '<linearGradient id="g-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F79443" stop-opacity=".38"/><stop offset="1" stop-color="#F79443" stop-opacity="0"/></linearGradient>';
  for (const v of escala.ticks) {
    svg.append(sv('line', { x1: ml, x2: W - mr, y1: y(v), y2: y(v), class: 'g-grade' }), sv('text', { x: ml - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'g-eixo' }, L.numeroBR(v)));
  }
  for (const r of rotulos) {
    const anc = r.frac === 0 ? 'start' : r.frac === 1 ? 'end' : 'middle';
    svg.append(sv('text', { x: x(r.frac) + (r.frac === 0 ? -6 : r.frac === 1 ? 6 : 0), y: H - 10, 'text-anchor': anc, class: 'g-eixo' }, r.texto));
  }
  const xy = pontos.map((p) => [x(p.x), y(p.carga)]);
  if (pontos.length > 1) {
    const linha = xy.map((q) => q.join(',')).join(' ');
    svg.append(sv('polygon', { points: `${xy[0][0]},${y(escala.min)} ${linha} ${xy[xy.length - 1][0]},${y(escala.min)}`, fill: 'url(#g-grad)' }),
      sv('polyline', { points: linha, class: 'g-linha' }));
  }
  const balao = sv('g', { class: 'g-balao', visibility: 'hidden', 'pointer-events': 'none' });
  const fundo = sv('rect', { rx: 8, ry: 8, height: 38 }), t1 = sv('text', { class: 'g-b1' }), t2 = sv('text', { class: 'g-b2' });
  balao.append(fundo, t1, t2);
  const marcas = [];
  let aberto = -1;
  const fechar = () => { aberto = -1; balao.setAttribute('visibility', 'hidden'); marcas.forEach((c, i) => c.classList.remove('sel')); };
  pontos.forEach((p, i) => {
    const [cx, cy] = xy[i];
    if (p.recorde) svg.append(sv('circle', { cx, cy, r: 10, class: 'g-halo' }));
    const c = sv('circle', { cx, cy, r: p.recorde ? 6 : 4.5, class: 'g-ponto' + (p.recorde ? ' rec' : '') });
    marcas.push(c); svg.append(c);
  });
  pontos.forEach((p, i) => {
    const [cx, cy] = xy[i];
    const alvo = sv('circle', { cx, cy, r: 16, class: 'g-alvo', tabindex: 0, role: 'button', 'aria-label': `${L.dataCompleta(p.data)}: ${L.formatarCarga(p.carga)}` });
    const abrir = (ev) => {
      ev.stopPropagation();
      if (aberto === i) { fechar(); return; }
      fechar(); aberto = i; marcas[i].classList.add('sel');
      t1.textContent = L.dataCompleta(p.data) + (p.recorde ? ' · recorde' : ''); t2.textContent = L.formatarCarga(p.carga);
      const larg = Math.max(86, t1.getComputedTextLength?.() + 18 || 0, 86);
      const bx = Math.min(Math.max(cx - larg / 2, 2), W - larg - 2), by = cy - 50 < 2 ? cy + 14 : cy - 50;
      fundo.setAttribute('x', bx); fundo.setAttribute('y', by); fundo.setAttribute('width', larg);
      t1.setAttribute('x', bx + larg / 2); t1.setAttribute('y', by + 15); t2.setAttribute('x', bx + larg / 2); t2.setAttribute('y', by + 31);
      balao.setAttribute('visibility', 'visible');
    };
    alvo.addEventListener('click', abrir);
    alvo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') abrir(ev); });
    svg.append(alvo);
  });
  svg.append(balao);
  svg.addEventListener('click', fechar);
  return svg;
}
function telaEvolucaoExercicio(nome) {
  const d = L.dadosGrafico(estado.historico, nome);
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/evolucao' }, ico('voltar'), 'Evolução')), h('h1', { class: 'h1-menor' }, nome));
  if (!d.pontos.length) { tela.append(h('div', { class: 'vazio' }, 'Sem cargas registradas para este exercício.')); return; }
  tela.append(h('div', { class: 'graf-caixa' }, grafico(d)));
  if (d.pontos.length === 1) tela.append(h('p', { class: 'mudo centro graf-aviso' }, 'Treine mais vezes para ver a evolução'));
  else tela.append(h('p', { class: 'mudo centro graf-aviso' }, 'Toque num ponto para ver a data e a carga.'));
  const dado = (rot, val, sub) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot), sub ? h('div', { class: 'mudo pequeno' }, sub) : null);
  tela.append(h('div', { class: 'dados tres' }, dado('Carga atual', L.formatarCarga(d.atual)),
    dado('Recorde', L.formatarCarga(d.recorde.carga), L.dataCurta(d.recorde.data)),
    dado('Desde o início', d.pontos.length > 1 ? L.formatarVariacao(d.variacao) : '—')));
  tela.append(h('h2', {}, 'Registros'));
  [...d.pontos].reverse().forEach((p) => tela.append(h('div', { class: 'card linha' }, h('div', { class: 'cresce' }, dataBonita(p.data)), h('b', {}, L.formatarCarga(p.carga)))));
}
function telaEvolucao(r, alvo = tela, comRecordes = false) {
  if (r[1]) return telaEvolucaoExercicio(r[1]);
  if (comRecordes) blocoRecordes(alvo);
  const lista = L.exerciciosNoHistorico(estado.historico);
  if (!lista.length) { alvo.append(h('div', { class: 'vazio' }, 'Conclua treinos anotando a carga para ver o gráfico aqui.')); return; }
  for (const it of lista) {
    const ev = L.evolucao(estado.historico, it.nome);
    alvo.append(h('a', { class: 'card linha', href: '#/evolucao/' + encodeURIComponent(it.nome) },
      h('div', { class: 'cresce' }, h('div', { class: 'nome' }, it.nome), h('div', { class: 'mudo' }, `${it.n} registro${it.n > 1 ? 's' : ''}`)), h('b', {}, L.formatarCarga(ev.ultimo)), ico('seta')));
  }
}

// ---------- Recordes ----------
function linhaRecorde(x) {
  return h('a', { class: 'card linha', href: '#/evolucao/' + encodeURIComponent(x.nome) },
    h('div', { class: 'cresce' }, h('div', { class: 'nome' }, x.nome), h('div', { class: 'mudo' }, `${L.dataCurta(x.data)} · antes: ${L.formatarCarga(x.anterior)}`)), h('span', { class: 'chip' }, L.formatarCarga(x.carga)));
}
function blocoRecordes(alvo) {
  const todos = L.recordesRecentes(estado.historico), top = todos.slice(0, 5);
  if (!top.length) return;
  alvo.append(h('div', { class: 'rec-cab' }, h('h2', {}, 'Seus recordes'),
    todos.length > 5 ? h('a', { class: 'ver-todos', href: '#/recordes' }, 'ver todos') : null), ...top.map(linhaRecorde), h('h2', {}, 'Exercícios'));
}
function telaRecordes() {
  const todos = L.recordesRecentes(estado.historico);
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/evolucao' }, ico('voltar'), 'Evolução')), h('h1', {}, 'Seus recordes'));
  if (!todos.length) { tela.append(h('div', { class: 'vazio' }, 'Ainda sem recordes. Aumente a carga de um exercício para o primeiro aparecer.')); return; }
  tela.append(...todos.map(linhaRecorde));
}

// ---------- Calendário ----------
let mesCal = null; // { ano, mes } do mês mostrado; começa no mês de hoje
function telaCalendario(alvo) {
  const hoje = L.dataLocal();
  if (!mesCal) { const [a, m] = hoje.split('-').map(Number); mesCal = { ano: a, mes: m - 1 }; }
  const num = L.numerosDoPeriodo(estado.historico, hoje), seq = L.sequenciaSemanas(estado.historico, hoje);
  const cartao = (titulo, n, periodo) => h('div', { class: 'card num' }, h('div', { class: 'num-t' }, titulo),
    h('div', { class: 'num-l' }, h('b', {}, String(n.treinos)), h('span', {}, n.treinos === 1 ? 'treino' : 'treinos')),
    h('div', { class: 'num-l' }, h('b', {}, String(n.series)), h('span', {}, 'séries')),
    h('div', { class: 'num-l' }, h('b', {}, L.formatarVolume(n.volume)), h('span', {}, 'volume')),
    h('div', { class: 'num-c ' + (n.difTreinos > 0 ? 'mais' : 'igual') }, L.textoComparacao(n.difTreinos, periodo)));
  alvo.append(h('div', { class: 'numeros' }, cartao('Esta semana', num.semana, 'semana'), cartao('Este mês', num.mes, 'mes')),
    h('div', { class: 'sequencia' }, 'Sequência: ', h('b', {}, seq === 1 ? '1 semana seguida' : `${seq} semanas seguidas`)));
  const { ano, mes } = mesCal, grade = L.gradeMes(ano, mes, L.diasTreinados(estado.historico), hoje);
  const mudar = (d) => { mesCal = L.somarMes(ano, mes, d); redesenhar(); };
  const pode = L.podeAvancarMes(ano, mes, hoje);
  const cal = h('div', { class: 'cal' },
    h('div', { class: 'cal-cab' },
      h('button', { class: 'sec mini so-ico', 'aria-label': 'Mês anterior', onclick: () => mudar(-1) }, ico('voltar')),
      h('div', { class: 'cal-mes', 'aria-live': 'polite' }, `${L.MESES[mes]} ${ano}`),
      h('button', { class: 'sec mini so-ico', 'aria-label': 'Próximo mês', disabled: !pode, onclick: () => mudar(1) }, ico('seta'))),
    h('div', { class: 'cal-grade' }, L.DIAS_CURTOS.map((d) => h('div', { class: 'cal-sem' }, d)),
      grade.map((c) => {
        if (!c) return h('div', { class: 'cal-dia vazio-dia' });
        const reg = c.treinado ? L.treinoDoDiaNoHistorico(estado.historico, c.iso) : null;
        const cls = 'cal-dia' + (c.treinado ? ' treinou' : '') + (c.hoje ? ' hoje' : '');
        return reg ? h('a', { class: cls, href: '#/resumo/' + encodeURIComponent(reg.id), 'aria-label': `${c.dia}: treino ${reg.treinoNome}`, onclick: () => { resumoVoltar = '#/calendario'; } }, h('span', {}, c.dia))
          : h('div', { class: cls, 'aria-label': c.hoje ? `${c.dia} (hoje)` : null }, h('span', {}, c.dia));
      })));
  alvo.append(cal);
}

// ---------- Progresso (Histórico, Evolução e Calendário) ----------
function telaProgresso(r) {
  if (r[0] === 'evolucao' && r[1]) return telaEvolucao(r); // detalhe de um exercício, com seu botão Voltar
  const corpo = h('div', { id: 'progresso-corpo' });
  const botoes = {};
  const seg = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Histórico, Evolução ou Calendário' });
  const mostrar = (op, animar) => {
    opcaoProgresso = op;
    seg.dataset.op = op;
    for (const k in botoes) botoes[k].setAttribute('aria-selected', String(k === op));
    corpo.replaceChildren();
    if (op === 'historico') telaHistorico(corpo); else if (op === 'calendario') telaCalendario(corpo); else telaEvolucao([], corpo, true);
    if (animar) { corpo.classList.remove('troca'); void corpo.offsetWidth; corpo.classList.add('troca'); }
    history.replaceState(null, '', '#/' + op); // a rota acompanha a opção, sem empilhar histórico
  };
  for (const [op, rot] of [['historico', 'Histórico'], ['evolucao', 'Evolução'], ['calendario', 'Calendário']]) {
    botoes[op] = h('button', { type: 'button', role: 'tab', onclick: () => { if (op !== opcaoProgresso) mostrar(op, true); } }, rot);
    seg.append(botoes[op]);
  }
  tela.append(h('h1', {}, 'Progresso'), seg, corpo);
  mostrar(L.rotaProgresso(r[0], opcaoProgresso).opcao, false);
}

// ---------- Fichas ----------
function telaFichas(r) {
  if (r[1] && r[2] === 'ex') return telaFormExercicio(r);
  if (r[1]) return telaTreino(r);
  tela.append(h('h1', {}, 'Fichas'), h('p', { class: 'sub' }, 'Seus treinos e a semana'),
    h('h2', {}, 'Treino de cada dia'));
  L.DIAS.forEach((nome, d) => tela.append(h('div', { class: 'card linha' }, h('div', { class: 'dia-semana' }, nome),
    h('select', { 'aria-label': nome, onchange: (e) => { estado.semana[d] = e.target.value || null; salvar(); avisar('Semana salva.'); } },
      h('option', { value: '' }, 'Descanso'),
      estado.treinos.map((t) => h('option', { value: t.id, selected: estado.semana[d] === t.id }, t.nome))))));
  tela.append(h('h2', {}, 'Treinos'));
  estado.treinos.forEach((t, i) => tela.append(h('div', { class: 'card linha' },
    h('a', { class: 'cresce', href: '#/fichas/' + encodeURIComponent(t.id), style: 'color:inherit;text-decoration:none' }, h('div', { class: 'nome' }, t.nome), h('div', { class: 'mudo' }, `${t.descricao} · ${t.exercicios.length} exercícios`)),
    h('button', { class: 'sec mini', 'aria-label': 'Subir', disabled: i === 0, onclick: () => { estado.treinos = L.mover(estado.treinos, i, -1); salvar(); redesenhar(); } }, ico('cima')),
    h('button', { class: 'sec mini', 'aria-label': 'Descer', disabled: i === estado.treinos.length - 1, onclick: () => { estado.treinos = L.mover(estado.treinos, i, 1); salvar(); redesenhar(); } }, ico('baixo')))));
  tela.append(h('button', { class: 'grande', onclick: () => {
    const r2 = L.criarTreino(estado); estado = r2.estado; salvar(); ir(['fichas', r2.treino.id]); } }, '+ Novo treino'));
}
function telaTreino(r) {
  const t = L.acharTreino(estado, r[1]);
  if (!t) { ir(['fichas']); return; }
  const campo = (rot, k) => [h('label', {}, rot), h('input', { value: t[k], onchange: (e) => { t[k] = e.target.value.trim(); salvar(); } })];
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas' }, ico('voltar'), 'Fichas')), h('h1', { class: 'h1-menor' }, 'Editar treino'),
    ...campo('Nome do treino', 'nome'), ...campo('Descrição', 'descricao'), h('h2', {}, 'Exercícios'));
  if (!t.exercicios.length) tela.append(h('div', { class: 'vazio' }, 'Nenhum exercício ainda.'));
  const lista = h('div', { class: 'lista-ex' });
  const cartoes = t.exercicios.map((e, i) => {
    const alca = h('button', { class: 'alca', type: 'button', 'aria-label': `Arrastar ${e.nome} para mudar a ordem`, title: 'Segure e arraste' }, ico('alca'));
    const cartao = h('div', { class: 'card ex-item' },
      h('div', { class: 'linha' },
        h('div', { class: 'cresce' }, h('div', { class: 'nome' }, e.nome), h('div', { class: 'mudo' }, `${e.series} × ${e.reps} · ${L.formatarCarga(e.carga)} · descanso ${e.descanso}\u00a0s`)), alca),
      h('div', { class: 'acoes' },
        h('button', { class: 'sec mini', 'aria-label': 'Subir', disabled: i === 0, onclick: () => { t.exercicios = L.mover(t.exercicios, i, -1); semSessao(t); redesenhar(); } }, ico('cima')),
        h('button', { class: 'sec mini', 'aria-label': 'Descer', disabled: i === t.exercicios.length - 1, onclick: () => { t.exercicios = L.mover(t.exercicios, i, 1); semSessao(t); redesenhar(); } }, ico('baixo')),
        h('a', { class: 'btn sec mini', href: `#/fichas/${encodeURIComponent(t.id)}/ex/${encodeURIComponent(e.id)}` }, 'Editar'),
        h('button', { class: 'perigo mini', 'aria-label': `Excluir ${e.nome}`, onclick: async () => {
          if (!(await confirmarFolha('Excluir este exercício?', `"${e.nome}" sai da ficha deste dia. Os treinos que você já fez continuam no histórico.`, 'Excluir', true))) return;
          t.exercicios = t.exercicios.filter((x) => x !== e); semSessao(t); redesenhar(); } }, ico('lixo'))));
    return { cartao, alca };
  });
  lista.append(...cartoes.map((c) => c.cartao));
  tela.append(lista);
  cartoes.forEach((c, i) => arrastavel(c.alca, c.cartao, cartoes.map((x) => x.cartao), i, (para) => { t.exercicios = L.moverPara(t.exercicios, i, para); semSessao(t); redesenhar(); }));
  tela.append(h('a', { class: 'btn grande', href: `#/fichas/${encodeURIComponent(t.id)}/ex/novo` }, '+ Novo exercício'),
    h('button', { class: 'sec grande', style: 'margin-top:12px', onclick: () => {
      const r2 = L.duplicarTreino(estado, t.id); estado = r2.estado; salvar(); avisar('Dia duplicado.'); ir(['fichas', r2.treino.id]); } }, ico('copia'), 'Duplicar dia'),
    h('button', { class: 'perigo grande', style: 'margin-top:12px', onclick: () => pedirExclusaoDia(t) }, 'Excluir dia'));
}
// Confirmação na folha do app (nada de confirm() nativo). O histórico é mantido e o último dia não sai.
function pedirExclusaoDia(t) {
  if (!L.podeExcluirTreino(estado)) {
    montarFolha('Não dá para excluir', [h('p', {}, 'Este é o único dia de treino. Crie outro dia antes de excluir este.')], h('button', { class: 'grande', onclick: fecharFolha }, 'Entendi'));
    return;
  }
  const n = t.exercicios.length;
  montarFolha('Excluir este dia?', [h('p', {}, `"${t.nome}" e ${n === 1 ? 'o seu exercício' : `os seus ${n} exercícios`} serão apagados da ficha. Não dá para desfazer.`),
    h('p', { class: 'mudo' }, 'Os treinos que você já fez continuam no histórico.')],
  h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: fecharFolha }, 'Cancelar'),
    h('button', { class: 'perigo', onclick: () => { fecharFolha(); estado = L.excluirTreino(estado, t.id); salvar(); avisar('Dia excluído.'); ir(['fichas']); } }, 'Excluir')));
}
// Arrastar pela alça com Pointer Events (funciona com o dedo no iOS; HTML5 drag-and-drop não funciona lá).
// A alça tem touch-action:none, então a tela não rola durante o arrasto. Ao soltar, chama aoSoltar(novaPosicao).
function arrastavel(alca, cartao, todos, de, aoSoltar) {
  let ativo = false, y0 = 0, rects = [], alvo = de;
  const desloc = () => rects[de].height + 10;
  const aplicar = (dy) => {
    const centro = rects[de].top + rects[de].height / 2 + dy;
    alvo = de;
    rects.forEach((q, k) => { if (centro >= q.top && centro <= q.bottom) alvo = k; });
    if (centro < rects[0].top) alvo = 0;
    if (centro > rects[rects.length - 1].bottom) alvo = rects.length - 1;
    cartao.style.transform = `translateY(${dy}px)`;
    todos.forEach((c, k) => {
      if (k === de) return;
      const d = k > de && k <= alvo ? -desloc() : k < de && k >= alvo ? desloc() : 0;
      c.style.transform = d ? `translateY(${d}px)` : '';
    });
  };
  const limpar = () => { todos.forEach((c) => { c.style.transform = ''; c.classList.remove('arrastando', 'desloca'); }); };
  alca.addEventListener('pointerdown', (ev) => {
    if (todos.length < 2) return;
    ev.preventDefault();
    ativo = true; y0 = ev.clientY; alvo = de;
    rects = todos.map((c) => c.getBoundingClientRect());
    alca.setPointerCapture(ev.pointerId);
    todos.forEach((c) => c.classList.add('desloca'));
    cartao.classList.add('arrastando');
  });
  alca.addEventListener('pointermove', (ev) => { if (ativo) aplicar(ev.clientY - y0); });
  const fim = (cancelado) => {
    if (!ativo) return;
    ativo = false; limpar();
    if (!cancelado && alvo !== de) aoSoltar(alvo);
  };
  alca.addEventListener('pointerup', () => fim(false));
  alca.addEventListener('pointercancel', () => fim(true));
  alca.addEventListener('contextmenu', (ev) => ev.preventDefault());
}
// Mudou a ficha: a sessão sem marcas é refeita; com marcas, é mantida (e protegida contra ids que sumiram).
function semSessao(t) {
  if (estado.sessao?.treinoId === t.id && !L.sessaoTemMarcas(estado.sessao)) estado.sessao = null;
  salvar();
}
function miniaturaAnim(id) {
  const caixa = h('span', { class: 'mini-anim' });
  if (id) caixa.append(h('img', { src: `animacoes/${id}.webp`, alt: '', loading: 'lazy', onerror: (ev) => ev.target.remove() }));
  else caixa.append(ico('halter'));
  return caixa;
}
const nomeAnim = (id) => (id ? L.ANIMACOES.find((a) => a.id === id)?.nome || id : 'Sem animação');
function telaFormExercicio(r) {
  const t = L.acharTreino(estado, r[1]);
  if (!t) { ir(['fichas']); return; }
  const novo = r[3] === 'novo';
  const e = novo ? { id: L.novoId('ex'), nome: '', series: 3, reps: '10-12', carga: null, descanso: L.DESCANSO_PADRAO, anim: '' } : t.exercicios.find((x) => x.id === r[3]);
  if (!e) { ir(['fichas', t.id]); return; }
  const f = {};
  let anim = e.anim || '';
  const campo = (rot, k, extra = {}) => [h('label', {}, rot), (f[k] = h('input', { value: k === 'carga' ? L.numeroParaCampo(e[k]) : (e[k] ?? ''), ...extra }))];
  const erro = h('div', { class: 'erro', role: 'alert' });
  const botaoAnim = h('button', { type: 'button', class: 'sec escolhe-anim', onclick: () => escolherAnimacao(anim, (id) => { anim = id; pintaAnim(); }) });
  const pintaAnim = () => botaoAnim.replaceChildren(miniaturaAnim(anim), h('span', { class: 'cresce' }, h('b', {}, nomeAnim(anim)), h('small', {}, tecnicas?.[anim] ? 'Mostra a animação e o "Como fazer?"' : 'Toque para escolher')), ico('seta'));
  pintaAnim();
  const descPresets = h('div', { class: 'presets', role: 'group', 'aria-label': 'Descansos comuns' },
    [60, 90, 120].map((n) => h('button', { type: 'button', class: 'sec mini', onclick: () => { f.descanso.value = n; } }, `${n}\u00a0s`)));
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas/' + encodeURIComponent(t.id) }, ico('voltar'), 'Cancelar')), h('h1', { class: 'h1-menor' }, novo ? 'Novo exercício' : 'Editar exercício'),
    ...campo('Nome', 'nome'),
    h('div', { class: 'grade' }, h('div', {}, campo('Séries', 'series', { inputmode: 'numeric' })), h('div', {}, campo('Repetições', 'reps', { placeholder: '10-12 ou 30 segundos' }))),
    ...campo('Carga (kg)', 'carga', { inputmode: 'decimal', placeholder: 'ex.: 42,5' }),
    ...campo('Descanso padrão (segundos)', 'descanso', { inputmode: 'numeric', placeholder: `vazio = ${L.DESCANSO_PADRAO}` }), descPresets,
    h('div', { class: 'mudo' }, 'O cronômetro da tela do exercício usa este valor.'),
    h('label', {}, 'Animação'), botaoAnim, erro,
    h('button', { class: 'grande', style: 'margin-top:14px', onclick: () => {
      const nome = f.nome.value.trim(), series = parseInt(f.series.value, 10), dsc = L.lerDescanso(f.descanso.value);
      if (!nome) { erro.textContent = 'Informe o nome.'; return; }
      if (!(series >= 1 && series <= 20)) { erro.textContent = 'Séries: um número de 1 a 20.'; return; }
      if (dsc === null) { erro.textContent = 'Descanso: de 1 a 1800 segundos.'; return; }
      Object.assign(e, { nome, series, reps: f.reps.value.trim() || '—', carga: L.lerCarga(f.carga.value), descanso: dsc, anim });
      if (novo) t.exercicios.push(e);
      semSessao(t);
      ir(['fichas', t.id]); } }, 'Salvar'));
}
function escolherAnimacao(atual, aoEscolher) {
  const opcao = (id, nome) => h('button', { type: 'button', class: 'op-anim' + (id === atual ? ' sel' : ''), 'aria-pressed': String(id === atual), onclick: () => { fecharFolha(); aoEscolher(id); } },
    miniaturaAnim(id), h('span', {}, nome));
  montarFolha('Escolher animação', [h('div', { class: 'grade-anim' }, opcao('', 'Sem animação'), L.ANIMACOES.map((a) => opcao(a.id, a.nome)))], h('button', { class: 'sec grande', onclick: fecharFolha }, 'Cancelar'));
}

// ---------- Backup (usado pela página Mais) ----------
async function exportarArquivo() {
  const texto = L.exportar(estado);
  const nome = `meutreino-backup-${L.dataLocal()}.json`;
  const arq = new File([texto], nome, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [arq] })) { await navigator.share({ files: [arq], title: 'Backup MeuTreino' }); registrarBackup(); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const url = URL.createObjectURL(arq);
  const a = h('a', { href: url, download: nome }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  registrarBackup(); avisar('Backup baixado.');
}
function registrarBackup() {
  try { localStorage.setItem(CHAVE_BACKUP, L.dataLocal()); } catch { /* sem armazenamento: o lembrete continua aparecendo */ }
  if (abaAtual === 'mais') redesenhar();
}
const ultimoBackup = () => { try { return localStorage.getItem(CHAVE_BACKUP); } catch { return null; } };
async function importarArquivo(ev, msg) {
  const arq = ev.target.files[0]; ev.target.value = '';
  if (!arq) return;
  try {
    const novo = L.importar(await arq.text());
    const resumo = `${novo.treinos.length} treinos e ${novo.historico.length} registros de histórico`;
    if (!(await confirmarFolha('Importar este backup?', `Vai SUBSTITUIR tudo que está no app agora por: ${resumo}. Não dá para desfazer. Se quiser, exporte um backup do estado atual antes.`, 'Importar', true))) { msg.textContent = 'Importação cancelada.'; return; }
    estado = novo; salvar(); ultimaBarra.clear(); msg.className = 'ok'; msg.textContent = 'Backup importado com sucesso.'; avisar('Backup importado.');
    redesenhar(); // backup sem nome: o app pede o nome de novo
  } catch (e) { msg.className = 'erro'; msg.textContent = e.message; }
}

// ---------- Página Mais ----------
const folha = $('#folha');
let respostaFolha = null; // resolve a Promise de confirmarFolha; fechar de outro jeito = "não"
function fecharFolha() {
  if (respostaFolha) { const r = respostaFolha; respostaFolha = null; r(false); }
  folha.classList.remove('aberta'); folha.setAttribute('aria-hidden', 'true'); tela.style.overflowY = ''; // volta a rolar
}
// Monta a folha que sobe de baixo (usada por Como fazer?).
function montarFolha(titulo, corpo, rodape = null) {
  const cab = h('div', { class: 'folha-cab' }, h('div', { class: 'puxador' }),
    h('div', { class: 'folha-tit' }, h('h2', {}, titulo), h('button', { class: 'sec mini so-ico fechar', type: 'button', 'aria-label': 'Fechar', onpointerdown: (e) => e.stopPropagation(), onclick: fecharFolha }, ico('fechar'))));
  const painel = h('div', { class: 'painel', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo }, cab,
    h('div', { class: 'folha-corpo' }, corpo), rodape ? h('div', { class: 'folha-rodape' }, rodape) : null);
  folha.replaceChildren(h('div', { class: 'fundo', onclick: fecharFolha }), painel);
  // arrastar para baixo fecha
  let y0 = null, dy = 0;
  cab.addEventListener('pointerdown', (e) => { y0 = e.clientY; dy = 0; painel.style.transition = 'none'; cab.setPointerCapture(e.pointerId); });
  cab.addEventListener('pointermove', (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); painel.style.transform = `translateY(${dy}px)`; });
  const soltar = () => { if (y0 === null) return; painel.style.transition = ''; painel.style.transform = ''; y0 = null; if (dy > 90) fecharFolha(); };
  cab.addEventListener('pointerup', soltar); cab.addEventListener('pointercancel', soltar);
  folha.classList.add('aberta'); folha.setAttribute('aria-hidden', 'false');
  tela.style.overflowY = 'hidden'; // trava a rolagem do fundo
}
// Pergunta na folha do app (no lugar do confirm() nativo). Devolve Promise<boolean>.
function confirmarFolha(titulo, texto, rotuloOk, perigo = false) {
  return new Promise((resolve) => {
    const sim = () => { respostaFolha = null; fecharFolha(); resolve(true); };
    montarFolha(titulo, [h('p', {}, texto)], h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: fecharFolha }, 'Cancelar'),
      h('button', { class: perigo ? 'perigo' : '', onclick: sim }, rotuloOk)));
    respostaFolha = resolve; // montarFolha não mexe nisso; fechar por fora (fundo, Esc, Cancelar) resolve false
  });
}
function telaMais() {
  const msg = h('div', { class: 'mudo', style: 'margin-top:10px' });
  const campo = h('input', { id: 'nome-mais', maxlength: 30, autocomplete: 'off', placeholder: 'Seu nome', value: estado.nome || '', 'aria-label': 'Como você quer ser chamada?' });
  const salvarNome = h('button', { class: 'sec mini', style: 'min-width:96px', disabled: true, onclick: () => {
    const n = L.nomeValido(campo.value);
    if (!n) { avisar('O nome não pode ficar vazio.'); return; }
    estado.nome = n; salvar(); campo.value = n; salvarNome.disabled = true; avisar('Nome salvo.');
  } }, 'Salvar');
  campo.addEventListener('input', () => { const n = L.nomeValido(campo.value); salvarNome.disabled = !n || n === estado.nome; });
  const chave = h('button', { class: 'chave', role: 'switch', 'aria-checked': String(estado.config.som), 'aria-label': 'Som e vibração ao fim do descanso', onclick: () => {
    estado.config.som = !estado.config.som; salvar(); chave.setAttribute('aria-checked', estado.config.som);
  } }, h('i'));
  const chaveTela = h('button', { class: 'chave', role: 'switch', 'aria-checked': String(estado.config.telaAcesa), 'aria-label': 'Manter a tela acesa durante o treino', onclick: () => {
    estado.config.telaAcesa = !estado.config.telaAcesa; salvar(); chaveTela.setAttribute('aria-checked', estado.config.telaAcesa);
  } }, h('i'));
  const chaveLuz = h('button', { class: 'chave', id: 'chave-luz', role: 'switch', 'aria-checked': String(estado.config.luzMovimento), 'aria-label': 'Luz que acompanha o movimento', onclick: async () => {
    const aplicar = (v) => { estado.config.luzMovimento = v; salvar(); chaveLuz.setAttribute('aria-checked', String(v)); atualizarLuz(); };
    if (estado.config.luzMovimento) { aplicar(false); return; }
    if (!temSensor()) { avisar('Este aparelho não tem sensor de movimento.'); return; }
    if (typeof DeviceOrientationEvent.requestPermission === 'function') { // iOS 13+: a permissão só pode ser pedida dentro de um toque
      let r = 'denied'; try { r = await DeviceOrientationEvent.requestPermission(); } catch { /* recusado */ }
      if (r !== 'granted') { avisar('Sem permissão para o sensor de movimento. Libere em Ajustes > Safari > Movimento e orientação.', 6000); return; }
    }
    aplicar(true);
  } }, h('i'));
  const arq = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none', onchange: (ev) => importarArquivo(ev, msg) });
  // apagar tudo: duas etapas, com texto claro de que não tem volta
  const zona = h('div', { class: 'apagar' });
  const etapa0 = () => zona.replaceChildren(h('button', { class: 'perigo grande', onclick: etapa1 }, 'Apagar todos os dados'));
  const etapa1 = () => zona.replaceChildren(h('div', { class: 'aviso-perigo' }, 'Isso apaga o seu nome, as fichas, o histórico e as cargas deste telefone. Não dá para desfazer.'),
    h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: etapa0 }, 'Cancelar'), h('button', { class: 'perigo', onclick: etapa2 }, 'Continuar')));
  const etapa2 = () => zona.replaceChildren(h('div', { class: 'aviso-perigo' }, 'Última confirmação: tudo será apagado agora e o app volta para a tela do nome. Faça um backup antes se quiser guardar uma cópia.'),
    h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: etapa0 }, 'Voltar'), h('button', { class: 'perigo', onclick: apagarTudo }, 'Apagar tudo agora')));
  etapa0();
  const copia = copiaGuardada();
  const restaurarCopia = copia ? h('button', { class: 'sec', id: 'restaurar-copia', onclick: async () => {
    const e = copia.estado, quando = L.dataCompleta(L.dataDaCopia(copia));
    if (!(await confirmarFolha('Restaurar a cópia?', `Vai SUBSTITUIR tudo que está no app agora pelos dados de ${quando} (versão ${copia.versaoOrigem}): ${e.treinos.length} treinos e ${e.historico.length} registros de histórico. O que você fez depois dessa data some. Se quiser, exporte um backup do estado atual antes.`, 'Restaurar', true))) return;
    gravarLS(CHAVE_DESCARTADOS, L.exportar(estado));
    estado = copia.estado; salvar(); ultimaBarra.clear(); avisar('Cópia restaurada.'); redesenhar();
  } }, `Restaurar cópia de antes da atualização (${L.dataCompleta(L.dataDaCopia(copia)).slice(0, 5)})`) : null;
  const lemb = L.lembreteBackup({ ultimoBackup: ultimoBackup(), temHistorico: estado.historico.length > 0 });
  const avisoBackup = lemb.mostrar ? h('div', { class: 'lembrete', id: 'lembrete-backup', role: 'status' },
    h('div', { class: 'cresce' }, h('b', {}, 'Faça um backup'), h('div', { class: 'mudo' }, lemb.motivo === 'nunca' ? 'Você ainda não exportou nenhum backup dos seus treinos.' : `O último backup foi há ${lemb.dias} dias.`)),
    h('button', { class: 'sec mini', onclick: exportarArquivo }, 'Exportar')) : null;
  tela.append(h('h1', {}, 'Mais'), h('p', { class: 'sub' }, 'Nome, backup e ajustes'), avisoBackup,
    h('h2', { class: 'mais-sec' }, 'Trocar nome'), h('div', { class: 'card' }, h('div', { class: 'linha' }, campo, salvarNome)),
    h('h2', { class: 'mais-sec' }, 'Backup'), h('div', { class: 'card' }, h('div', { class: 'mudo' }, 'Exporta ou importa um arquivo com fichas, histórico e nome. Importar substitui tudo.'),
      h('div', { class: 'acoes' }, h('button', { onclick: exportarArquivo }, 'Exportar'), h('button', { class: 'sec', onclick: () => arq.click() }, 'Importar')), restaurarCopia, arq, msg),
    h('h2', { class: 'mais-sec' }, 'Som e vibração'), h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Avisar o fim do descanso com bipe e vibração'), chave),
    h('h2', { class: 'mais-sec' }, 'Tela'), h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Manter a tela acesa durante o treino'), chaveTela),
    h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Luz que acompanha o movimento', h('div', { class: 'pequeno' }, 'O brilho da tela Hoje se mexe de leve com a inclinação do telefone.')), chaveLuz),
    h('h2', { class: 'mais-sec' }, 'Sobre o app'), h('div', { class: 'card' },
      h('div', { class: 'mudo' }, `MeuTreino, versão ${VERSAO_APP}`), h('div', { class: 'mudo' }, 'Animações: personagem 3D Quaternius (CC0)'), h('div', { class: 'mudo' }, 'Seus dados ficam só neste telefone.')),
    h('h2', { class: 'mais-sec' }, 'Zona de risco'), h('div', { class: 'card' }, zona));
}
// Mede em px o que o iOS reserva (env(safe-area-inset-*)) lendo o padding calculado de um elemento de teste.
const sonda = document.createElement('div');
sonda.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom) 0';
// Rede de segurança do iOS standalone: se o WebView ficou mais curto que a tela, a nav não reserva o safe-bottom de novo.
function aplicarPadNav() {
  if (!sonda.isConnected) document.body.append(sonda);
  const cs = getComputedStyle(sonda);
  const safeTop = parseFloat(cs.paddingTop) || 0, safeBottom = parseFloat(cs.paddingBottom) || 0;
  const retrato = innerHeight >= innerWidth;
  const padNav = retrato ? L.paddingInferiorNav({ standalone: navigator.standalone === true, alturaTela: Math.max(screen.height, screen.width), innerH: innerHeight, safeTop, safeBottom }) : safeBottom;
  document.documentElement.style.setProperty('--pad-nav', padNav + 'px');
}
for (const ev of ['load', 'resize', 'orientationchange', 'pageshow']) window.addEventListener(ev, aplicarPadNav);
aplicarPadNav();
// ---------- Como fazer? (técnica do exercício) ----------
let tecnicas = null; // dados/como-fazer.json, chave = id da animação
const SECOES = [['ajuste', 'Ajuste do aparelho'], ['posicao', 'Posição inicial'], ['execucao', 'Execução'], ['cuidados', 'Cuidados']];
function abrirTecnica(e) {
  const t = tecnicas[e.anim];
  const corpo = [];
  for (const [chave, rotulo] of SECOES) corpo.push(h('h3', {}, rotulo), h('ul', { class: 'lista-tec' }, t[chave].map((x) => h('li', {}, x))));
  corpo.push(h('h3', {}, 'Respiração'), h('p', { class: 'resp' }, t.respiracao),
    h('p', { class: 'mudo nota-tec' }, 'Orientação geral. Em caso de dor, pare e fale com o professor da academia.'));
  montarFolha('Como fazer: ' + e.nome, corpo, h('button', { class: 'grande', onclick: fecharFolha }, 'Entendi'));
}
async function apagarTudo() {
  for (const k of [CHAVE, CHAVE_COPIA, CHAVE_DESCARTADOS]) localStorage.removeItem(k); // apagar tudo apaga também a cópia
  try { desc = null; tickDescanso(); } catch { /* sem cronômetro */ }
  const r = await fetch('dados/ficha-inicial.json');
  estado = L.estadoDaFichaInicial(await r.json());
  ultimaBarra.clear(); salvar(); irSemHistorico(['']); desenhar(true);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && folha.classList.contains('aberta')) fecharFolha(); });

// ---------- início ----------
// ---------- aviso de versão nova ----------
// O sw novo fica "esperando" (não se ativa sozinho). Só quando a pessoa toca na faixa mandamos SKIP_WAITING
// e recarregamos UMA vez, nunca no meio de um treino por conta própria.
let pediuAtualizar = false, jaRecarregou = false;
function vigiarVersaoNova(reg) {
  const checar = () => {
    if (L.mostrarAvisoVersao({ temControlador: !!navigator.serviceWorker.controller, temEsperando: !!reg.waiting })) mostrarFaixaVersao(reg);
  };
  checar();
  reg.addEventListener('updatefound', () => {
    const novo = reg.installing;
    novo?.addEventListener('statechange', () => { if (novo.state === 'installed') checar(); });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!L.deveRecarregar({ pediu: pediuAtualizar, jaRecarregou })) return;
    jaRecarregou = true; location.reload();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
}
function mostrarFaixaVersao(reg) {
  if ($('#nova-versao')) return;
  const faixa = h('button', { id: 'nova-versao', class: 'faixa-versao', type: 'button', onclick: () => {
    // 1) guarda a cópia completa dos dados; sem ela, não atualiza (e avisa)
    if (!guardarCopia(L.montarCopia({ dados: L.exportar(estado), versaoOrigem: VERSAO_APP }))) { avisar('Não consegui guardar a cópia dos seus dados (armazenamento cheio?). Exporte um backup em Mais antes de atualizar.', 7000); return; }
    pediuAtualizar = true; faixa.disabled = true; faixa.textContent = 'Atualizando…';
    reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
  } }, h('span', { class: 'faixa-t' }, 'Nova versão disponível — toque para atualizar'), h('small', { class: 'faixa-l' }, 'Antes de atualizar, o app guarda uma cópia dos seus dados.'));
  document.body.prepend(faixa); document.body.classList.add('com-faixa'); // entra no fluxo, acima da tela, sem cobrir o título
}

async function iniciar() {
  await carregar();
  try { tecnicas = await (await fetch('dados/como-fazer.json')).json(); } catch { tecnicas = null; } // sem o arquivo, o botão não aparece
  if (!location.hash) location.hash = '#/';
  desenhar(true);
  if (avisoInicial) { avisar(avisoInicial.texto, avisoInicial.ms); avisoInicial = null; }
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      vigiarVersaoNova(reg);
      // aquece o cache das animações (o service worker guarda o que existir)
      if (navigator.onLine) for (const t of estado.treinos) for (const e of t.exercicios) if (e.anim) fetch(`animacoes/${e.anim}.webp`).catch(() => {});
    } catch (e) { console.warn('Service worker indisponível', e); }
  }
}
iniciar();
