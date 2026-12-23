import * as L from './logica.js';
import * as CQ from './conquistas.js';
import * as MU from './musculos.js';
import * as B from './biblioteca.js';
import { gerarQR, qrParaSvg } from './qr.js';
import * as FO from './forca.js';
import * as EX from './exportar.js';
import * as T from './treino.js';
import { NOVIDADES, novidadesDesde } from './novidades.js';
import * as ME from './metas.js';
import * as G from './guiado.js';
import * as CP from './copias.js';
import * as AN from './analises.js';
import * as MO from './montador.js';
import * as AG from './agenda.js';
import * as AJ from './ajuda.js';

const CHAVE = 'meutreino:v1';
const CHAVE_BACKUP = 'meutreino:ultimo-backup'; // AAAA-MM-DD do último backup exportado (fora do estado: o esquema não muda)
const VERSAO_APP = '0.26.0'; // mostrada em Mais > Sobre
const CHAVE_BACKUP_EM = 'meutreino:ultimo-backup-em'; // instante (ISO) do último backup: separa o que é novo depois dele
const CHAVE_CARTAO = 'meutreino:cartao-backup-dispensado'; // AAAA-MM-DD em que o cartão de Hoje foi dispensado (some por 3 dias)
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
  barras: '<path d="M4 20V11h3.6v9zM10.2 20V4h3.6v16zM16.4 20v-6H20v6z"/>',
  lua: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  check: '<path d="M9.2 16.6 5 12.4l-1.9 1.9 6.1 6.1L21 8.6l-1.9-1.9z"/>',
  sobe: '<path d="M12 4 5 11l1.9 1.9 3.8-3.8V20h2.6V9.1l3.8 3.8L19 11z"/>',
  cima: '<path d="M12 6 4.5 17h15z"/>',
  baixo: '<path d="M12 18 4.5 7h15z"/>',
  halter: '<path d="M7 4h2.5v16H7zM14.5 4H17v16h-2.5zM2.5 8H5v8H2.5zM19 8h2.5v8H19zM9.5 10.8h5v2.4h-5z"/>',
  fechar: '<path d="M5.6 4.2 12 10.6l6.4-6.4 1.4 1.4-6.4 6.4 6.4 6.4-1.4 1.4-6.4-6.4-6.4 6.4-1.4-1.4 6.4-6.4-6.4-6.4z"/>',
  info: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z"/>',
  seta: '<path d="M8.6 3.6 7 5.2 13.8 12 7 18.8l1.6 1.6L17 12z"/>',
  voltar: '<path d="M15.4 3.6 17 5.2 10.2 12 17 18.8l-1.6 1.6L7 12z"/>',
  ajuda: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 15h2v2h-2zm1-11a3.5 3.5 0 0 1 1.2 6.8c-.5.2-.7.5-.7 1V14h-2v-.3c0-1.3.8-2 1.6-2.3.5-.2.9-.6.9-1.2A1.5 1.5 0 0 0 10.5 9.5H8.6A3.4 3.4 0 0 1 12 6z"/>',
  lapis: '<path d="M3 17.3V21h3.7L17.8 9.9l-3.7-3.7zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z"/>',
  relogio: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5v4.6l3.4 2-1 1.7L11 12.6V7z"/>',
  alca: '<path d="M8 5.5a1.7 1.7 0 1 1 0 .01zM16 5.5a1.7 1.7 0 1 1 0 .01zM8 12a1.7 1.7 0 1 1 0 .01zM16 12a1.7 1.7 0 1 1 0 .01zM8 18.5a1.7 1.7 0 1 1 0 .01zM16 18.5a1.7 1.7 0 1 1 0 .01z"/>',
  copia: '<path d="M8 3h11a2 2 0 0 1 2 2v11h-2.5V5.5H8zM4 7h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/>',
  lixo: '<path d="M9 3h6l1 1.5h4V7H4V4.5h4zM5.5 8.5h13l-1 12.5h-11z"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  pausa: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
  troca: '<path d="M3 8l5-5v3.5h13v3H8V13zM21 16l-5 5v-3.5H3v-3h13V11z"/>',
  compartilhar: '<path d="M12 2l5 5-1.4 1.4L13 5.8V15h-2V5.8L8.4 8.4 7 7zM5 11h3v2H6v7h12v-7h-2v-2h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/>',
  perna: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.5 12.5 12" stroke-width="6.5"/><path d="M12.5 12 10.5 19" stroke-width="4.8"/><path d="M9.5 21.5h7" stroke-width="3"/></g>',
  braco: '<g transform="rotate(-45 12 12)"><rect x="1.5" y="8" width="3.4" height="8" rx="1.3"/><rect x="5.6" y="5.5" width="3.8" height="13" rx="1.5"/><rect x="14.6" y="5.5" width="3.8" height="13" rx="1.5"/><rect x="19.1" y="8" width="3.4" height="8" rx="1.3"/><rect x="9" y="10.7" width="6" height="2.6" rx="1"/></g>'
};
Object.assign(ICONES, CQ.ICONES_CONQUISTA);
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
// acao = { rotulo, fn }: botão no próprio aviso ("Desfazer", "Ver novidades"); o aviso fica mais tempo e some ao tocar.
function avisar(msg, ms = 2600, acao = null) {
  const a = $('#aviso'); a.hidden = false; a.classList.toggle('com-acao', !!acao);
  a.replaceChildren(h('span', {}, msg), ...(acao ? [h('button', { type: 'button', onclick: () => { a.hidden = true; acao.fn(); } }, acao.rotulo)] : []));
  clearTimeout(avisar.t); avisar.t = setTimeout(() => (a.hidden = true), ms);
}
/** Aviso de algo apagado, com 7 segundos para voltar atrás. */
const avisarDesfazer = (msg, desfazer) => avisar(msg, 7000, { rotulo: 'Desfazer', fn: () => { desfazer(); salvar(); redesenhar(); avisar('Pronto, voltou.'); } });
const desfazerTreino = (reg) => () => { if (!estado.historico.some((r) => r.id === reg.id)) estado.historico = L.historicoOrdenado([reg, ...estado.historico]); };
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
// Cópia automática (IndexedDB): uma por dia, sem a pessoa pedir. Roda por trás e não atrapalha se o navegador não deixar.
const guardarAgora = (motivo) => CP.guardarAutomatica({ estado, texto: L.exportar(estado), dia: L.dataLocal(), versao: VERSAO_APP, motivo }).then((ok) => { if (ok) pintarEstadoCopias(); return ok; });
// linha em Mais > Seus dados; se a tela não está aberta, não faz nada
async function pintarEstadoCopias() {
  if (!document.getElementById('estado-copias')) return;
  const l = await CP.listarCopias(), el = document.getElementById('estado-copias');
  if (el) el.textContent = l.length ? `Cópias automáticas: ${l.length}. A última é de ${L.dataCompleta(l[0].dia)}, com ${l[0].treinos} ${l[0].treinos === 1 ? 'treino' : 'treinos'}.` : 'Cópias automáticas: nenhuma ainda.';
}
/** A cópia automática mais nova que abre e tem treinos: { copia, estado } ou null. */
async function ultimaCopiaBoa() {
  for (const copia of await CP.listarCopias()) { try { const e = L.importar(copia.texto); if (e.historico.length) return { copia, estado: e }; } catch { /* ilegível: tenta a anterior */ } }
  return null;
}
async function estadoNovo(escolher = true) { // 1ª abertura e "apagar tudo": ficha ainda não escolhida (config.ficha = null); a escolha vem depois do nome
  const e = L.estadoDaFichaInicial(await (await fetch(L.FICHAS.feminina.arquivo)).json());
  if (escolher) e.config.ficha = null;
  return e;
}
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
  if (!bruto && !pendente) { // 1ª abertura; ou os dados principais sumiram e a cópia automática salva a situação
    const boa = await ultimaCopiaBoa();
    estado = boa ? boa.estado : await estadoNovo(); gravarLS(CHAVE_VERSAO, VERSAO_APP); salvar();
    if (boa) avisoInicial = { texto: `Recuperamos seus treinos da cópia automática de ${L.dataCompleta(boa.copia.dia)}.`, ms: 8000 };
    return;
  }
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
    const boa = await ultimaCopiaBoa();
    estado = boa ? boa.estado : await estadoNovo(false); salvar(); // sem cópia nenhuma: segue com a ficha feminina, sem pedir a escolha
    avisoInicial = boa ? { texto: `Seus dados não abriram. Recuperamos a cópia automática de ${L.dataCompleta(boa.copia.dia)}.`, ms: 9000 } : { texto: 'Não consegui ler seus dados antigos. Guardei o que estava salvo à parte e abri com a ficha inicial.', ms: 9000 };
  } else {
    estado = lido;
    try { if (JSON.parse(bruto).versao !== lido.versao) salvar(); } catch { /* a migração já está em memória; grava na próxima alteração */ } // dados de esquema antigo ficam gravados no esquema atual
    if (d.acao === 'ok') {
      const novas = novidadesDesde(copia?.versaoOrigem).slice(0, 5);
      avisoInicial = { texto: `Atualizado para ${VERSAO_APP}. Seus dados estão salvos.`, ms: novas.length ? 8000 : 3500, ...(novas.length ? { acao: { rotulo: 'Ver novidades', fn: () => abrirNovidades(novas) } } : {}) };
    }
  }
  if (pendente && d.acao !== 'preservar') guardarCopia({ ...copia, conferida: true }); // conferida: o aviso não se repete; a cópia fica para restaurar em Mais
  gravarLS(CHAVE_VERSAO, VERSAO_APP);
}

// ---------- tela acesa durante o treino (Screen Wake Lock) ----------
let wake = null, pedindoTela = false;
function querTelaAcesa() {
  return !!(estado && estado.config.telaAcesa && (L.sessaoTemMarcas(estado.sessao) || rota()[0] === 'guiado') && document.visibilityState === 'visible');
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
  if (desc && document.body.classList.contains('guiado')) { tickGuiado(); return; }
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
const decodificar = (x) => { try { return decodeURIComponent(x); } catch { return x; } }; // link com % quebrado não derruba a tela
const rota = () => location.hash.replace(/^#\/?/, '').split('/').map(decodificar);
const ir = (caminho) => { location.hash = '#/' + caminho.map(encodeURIComponent).join('/'); };
const irSemHistorico = (caminho) => location.replace('#/' + caminho.map(encodeURIComponent).join('/'));
// Profundidade das telas do treino: início 0 > treino 1 > exercício 2. Define o lado de onde a tela entra.
const NIVEL = { '': 0, dia: 1, ex: 2, guiado: 2 };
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
  if (prog.progresso && !detalheDoHistorico) opcaoProgresso = prog.opcao; // lembra a última opção usada (o exercício aberto pelo Histórico não conta: voltar cai no Histórico)
  abaAtual = prog.progresso ? 'progresso' : ({ '': 'hoje', dia: 'hoje', ex: 'hoje', guiado: 'hoje', fichas: 'fichas', 'montar-ficha': 'fichas', ajuda: 'mais', 'compartilhar-ficha': 'fichas', 'importar-ficha': 'fichas', mais: 'mais', resumo: 'progresso', recordes: 'progresso', calendario: 'progresso', editar: 'progresso', 'treino-passado': 'progresso', peso: 'progresso', conquistas: 'progresso', analises: 'progresso' }[r[0]] || 'hoje');
  marcarAba();
  const semNome = !L.nomeValido(estado.nome); // sem nome o app fica bloqueado na tela do nome
  const semFicha = !semNome && L.precisaEscolherFicha(estado); // depois do nome, na 1ª abertura, a pessoa escolhe a ficha
  document.body.classList.toggle('sem-nome', semNome || semFicha);
  const telas = { '': telaInicio, dia: telaDia, ex: telaExercicio, guiado: telaGuiado, progresso: telaProgresso, historico: telaProgresso, evolucao: telaProgresso, fichas: telaFichas, 'compartilhar-ficha': telaCompartilharFicha, 'importar-ficha': telaImportarFicha, mais: telaMais, resumo: telaResumo, recordes: telaRecordes, calendario: telaProgresso, editar: telaEditar, 'treino-passado': telaTreinoPassado, peso: telaPeso, conquistas: telaConquistas, analises: telaAnalises, 'montar-ficha': telaMontarFicha, ajuda: telaAjuda };
  const pedida = dirPedida; dirPedida = null;
  pararTempoTotal();
  rotaVista = r[0]; hashVisto = location.hash;
  tela.replaceChildren();
  const bloqueado = semNome || semFicha;
  if (semNome) telaNome(); else if (semFicha) telaEscolherFicha(); else (telas[r[0]] || telaInicio)(r);
  const guiado = !bloqueado && r[0] === 'guiado' && !!document.querySelector('.guia');
  document.body.classList.toggle('guiado', guiado); // no treino guiado o descanso ocupa a tela, não o painel de baixo
  tela.classList.toggle('ex-fit', guiado || (!bloqueado && r[0] === 'ex'));
  document.body.classList.toggle('no-exercicio', !bloqueado && (r[0] === 'ex' || r[0] === 'guiado')); // no meio da série a faixa de versão nova não aparece (só aperta a tela); volta nas outras
  tela.classList.toggle('uma-mao', !bloqueado && r[0] === 'ex' && !!estado.config.umaMao);
  tela.classList.remove('com-brilho'); // 0.12.4: sem brilho no topo de Hoje (a usuária prefere o fundo preto contínuo com a barra da hora)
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
// Rota que está na tela (para o gesto/botão voltar do sistema pedir a mesma confirmação dos links).
let rotaVista = '', hashVisto = '#/', saidaLiberada = false;
const liberarSaida = (destino) => { saidaLiberada = true; setTimeout(() => { saidaLiberada = false; }, 600); location.hash = destino; };
window.addEventListener('hashchange', () => {
  if (saidaLiberada) saidaLiberada = false;
  else if (estado && !folha.classList.contains('aberta') && L.precisaConfirmarSaida(rotaVista, rota()[0], estado.sessao)) {
    // voltar do sistema: o endereço já mudou, mas a tela fica; põe a tela atual de volta no histórico (o próximo voltar pergunta de novo) e pergunta
    const destino = location.hash, p = L.progresso(estado.sessao);
    history.pushState(null, '', hashVisto);
    confirmarFolha('Sair do treino?', `Você marcou ${p.feitas} de ${p.total} séries e ainda não concluiu. As marcações ficam guardadas e você continua depois pela tela inicial.`, 'Sair').then((ok) => { if (ok) liberarSaida(destino); });
    return;
  }
  if (folha.classList.contains('aberta')) fecharFolha();
  const nova = rota();
  if (nova[0] !== 'evolucao' || !nova[1]) detalheDoHistorico = false;
  desenhar(true); tela.scrollTop = nova[0] === 'historico' && rolagemHistorico !== null ? rolagemHistorico : 0;
  if (!['evolucao', 'resumo', 'editar'].includes(nova[0])) { rolagemHistorico = null; if (nova[0] !== 'historico') { quantosHistorico = PAGINA_HISTORICO; buscaHistorico = ''; } }
});
// Histórico → exercício ou resumo → voltar: a lista volta no mesmo ponto; o detalhe do exercício sabe de onde foi aberto.
let rolagemHistorico = null, detalheDoHistorico = false;
const guardarRolagem = () => { rolagemHistorico = tela.scrollTop; };
const redesenhar = () => { const y = tela.scrollTop; desenhar(); tela.scrollTop = y; };

// Sair do treino com séries marcadas (voltar ou trocar de aba): pergunta antes. As marcas ficam guardadas.
document.addEventListener('click', (ev) => {
  const a = ev.target.closest?.('a[href^="#/"]');
  if (!a || ev.defaultPrevented || !estado || folha.classList.contains('aberta')) return;
  const destino = a.getAttribute('href').replace(/^#\/?/, '').split('/')[0];
  if (!L.precisaConfirmarSaida(rota()[0], destino, estado.sessao)) return;
  ev.preventDefault();
  const p = L.progresso(estado.sessao), href = a.getAttribute('href');
  confirmarFolha('Sair do treino?', `Você marcou ${p.feitas} de ${p.total} séries e ainda não concluiu. As marcações ficam guardadas e você continua depois pela tela inicial.`, 'Sair').then((ok) => { if (ok) liberarSaida(href); });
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
  const sincronizada = L.sincronizarSessao(estado.sessao, t); // exercício novo ou aquecimento mudado na ficha com treino em andamento
  if (sincronizada !== estado.sessao) { estado.sessao = sincronizada; salvar(); }
  return true;
}

// ---------- Página inicial ----------
function telaNome() {
  const campo = h('input', { id: 'nome', maxlength: 30, autocomplete: 'off', placeholder: 'Seu nome', 'aria-label': 'Como você quer ser chamada?' });
  const ok = h('button', { class: 'grande', disabled: true, onclick: () => guardar() }, 'Continuar');
  const volta = location.hash.startsWith('#/importar-ficha/') ? location.hash : '#/'; // quem abriu um link de ficha continua nele depois do nome
  const guardar = () => { const n = L.nomeValido(campo.value); if (!n) return; estado.nome = n; salvar(); if (location.hash === volta) desenhar(true); else location.hash = volta; };
  // instalação nova (sem histórico): quem já usava o app restaura o backup daqui, pelo mesmo importar de Mais
  const msg = h('div', { class: 'mudo', id: 'msg-restaurar', role: 'status', style: 'margin-top:10px' });
  const arq = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none', 'aria-label': 'Arquivo de backup', onchange: (ev) => importarArquivo(ev, msg) });
  const restaurar = L.oferecerRestaurarNaAbertura(estado) ? [h('button', { class: 'sec', id: 'restaurar-backup', style: 'margin-top:14px', onclick: () => arq.click() }, 'Já usava o app? Restaurar um backup'), arq, msg] : [];
  tela.append(h('div', { class: 'boas-vindas' }, ico('halter', 'grande'),
    h('h1', {}, 'Bem-vindo ao MeuTreino'), h('p', { class: 'sub' }, 'Como você quer ser chamada?'), campo,
    h('p', { class: 'mudo' }, 'O nome fica só neste aparelho. Você troca quando quiser, na aba Mais.'),
    ok, ...restaurar));
  campo.addEventListener('input', () => { ok.disabled = !L.nomeValido(campo.value); });
  campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') guardar(); });
}
// 1ª abertura, depois do nome: qual ficha usar. Guarda só a ficha escolhida, nunca o sexo da pessoa.
async function escolherFicha(qual) {
  try {
    const ficha = await (await fetch(L.FICHAS[qual].arquivo)).json();
    estado = L.trocarFicha(estado, ficha, qual); salvar(); ultimaBarra.clear(); desenhar(true);
  } catch { avisar('Não consegui abrir a ficha. Confira a internet e tente de novo.', 5000); }
}
function telaEscolherFicha() {
  const cartao = (f) => h('button', { type: 'button', class: 'sec ficha-op', id: 'ficha-' + f.id, onclick: () => escolherFicha(f.id) },
    miniaturaAnim(f.miniatura), h('span', { class: 'cresce' }, h('b', {}, f.nome), h('small', {}, f.resumo)), ico('seta'));
  tela.append(h('div', { class: 'boas-vindas' }, ico('halter', 'grande'),
    h('h1', {}, 'Qual ficha você vai usar?'), h('p', { class: 'sub' }, 'Os 3 dias de treino já vêm prontos.'),
    h('div', { class: 'fichas-op' }, cartao(L.FICHAS.feminina), cartao(L.FICHAS.masculina)),
    h('p', { class: 'mudo' }, 'Você pode trocar de ficha depois, em Fichas. O app guarda só qual ficha está em uso.')));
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
  tela.append(cartaoInstalar());
  if (estado.treinos.length) tela.append(cartaoMeta());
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
        h('div', { class: 'mudo' }, resumoDoDia(t)), (() => { const u = T.textoUltimoDia(estado.historico, t.id, L.dataLocal()); return u ? h('div', { class: 'mudo pequeno ultimo-dia' }, u[0].toUpperCase() + u.slice(1)) : null; })()), lado));
  }
  const lemb = lembreteAtual(true);
  if (lemb.mostrar) tela.append(h('div', { class: 'lembrete cartao-backup', id: 'cartao-backup', role: 'status' },
    h('div', { class: 'cresce' }, h('b', {}, L.textoLembrete(lemb)), h('div', { class: 'mudo' }, 'Seus treinos ficam só neste aparelho.')),
    h('button', { class: 'sec mini', id: 'cartao-salvar', onclick: () => salvarBackup() }, 'Salvar agora'),
    h('button', { class: 'sec mini so-ico', id: 'cartao-dispensar', 'aria-label': 'Dispensar por 3 dias', onclick: () => { gravarLS(CHAVE_CARTAO, L.dataLocal()); avisar('Lembrete escondido por 3 dias.'); redesenhar(); } }, ico('fechar'))));
}
// ---------- Instalar e ajuda (Sprint 27) ----------
const CHAVE_INSTALAR = 'meutreino:instalar-dispensado';
let conviteInstalar = null; // Android: o navegador oferece instalar e a gente guarda o convite para o botão
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); conviteInstalar = e; if (estado && rota()[0] === '') redesenhar(); });
window.addEventListener('appinstalled', () => { conviteInstalar = null; if (estado) redesenhar(); });
const jeitoDeInstalar = (semDispensa = false) => AJ.comoInstalar({ ua: navigator.userAgent, toques: navigator.maxTouchPoints || 0, instalado: navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, temConvite: !!conviteInstalar, dispensadoEm: semDispensa ? null : lerLS(CHAVE_INSTALAR), hoje: L.dataLocal() });
/** Cartão em Hoje para quem usa pelo navegador do celular. Instalado ou no computador: nada. */
function cartaoInstalar() {
  if (!jeitoDeInstalar()) return null;
  return h('div', { class: 'lembrete cartao-backup', id: 'cartao-instalar', role: 'status' }, h('div', { class: 'cresce' }, h('b', {}, 'Instale o app'), h('div', { class: 'mudo' }, 'Para não perder seus treinos.')),
    h('button', { class: 'sec mini', id: 'instalar-como', onclick: abrirInstalar }, 'Ver como'),
    h('button', { class: 'sec mini so-ico', 'aria-label': 'Dispensar por 7 dias', onclick: () => { gravarLS(CHAVE_INSTALAR, L.dataLocal()); redesenhar(); } }, ico('fechar')));
}
async function abrirInstalar() {
  const jeito = jeitoDeInstalar(true);
  if (jeito === 'android' && conviteInstalar) { const c = conviteInstalar; conviteInstalar = null; await c.prompt(); redesenhar(); return; }
  montarFolha('Instalar o app', [h('p', {}, AJ.MOTIVO_INSTALAR), h('ol', { class: 'passos' }, (AJ.PASSOS_INSTALAR[jeito] || AJ.PASSOS_INSTALAR.ios).map((p) => h('li', {}, p))),
    estado.historico.length ? h('p', { class: 'mudo' }, 'Você já tem treinos aqui no navegador. Salve um backup em Mais antes e, no app instalado, toque em "Já usava o app? Restaurar um backup".') : null].filter(Boolean), h('button', { class: 'grande', onclick: fecharFolha }, 'Entendi'));
}
function telaAjuda() {
  const lista = h('div', { id: 'lista-ajuda' });
  const pintar = (q) => { const s = AJ.buscarAjuda(q); lista.replaceChildren(...(s.length ? s.flatMap((x) => [h('h2', {}, x.titulo), h('div', { class: 'card' }, x.itens.map(([p, r]) => h('details', { class: 'por-serie ajuda-item', ...(q.trim() ? { open: true } : {}) }, h('summary', {}, h('span', { class: 'cresce' }, p), ico('seta')), h('p', { class: 'mudo' }, r))))]) : [h('div', { class: 'vazio' }, 'Nada encontrado. Tente outra palavra.')])); };
  pintar('');
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/mais' }, ico('voltar'), 'Mais')), h('h1', {}, 'Ajuda'),
    h('input', { id: 'busca-ajuda', type: 'search', autocomplete: 'off', placeholder: 'Buscar', 'aria-label': 'Buscar na ajuda', oninput: (e) => pintar(e.target.value) }), lista,
    jeitoDeInstalar(true) ? h('button', { class: 'sec grande', style: 'margin-top:14px', onclick: abrirInstalar }, 'Como instalar o app') : null);
}
// meta da semana: anel pequeno dentro do fluxo da página (nada fixo no topo)
function cartaoMeta() {
  const p = L.progressoMeta(estado.historico, L.dataLocal(), estado.config.metaSemanal), c = 2 * Math.PI * 17;
  const seqMeta = CQ.sequenciaMeta(estado.historico, L.dataLocal(), estado.config.metaSemanal);
  const anel = h('span', { class: 'anel-meta', 'aria-hidden': 'true' });
  anel.innerHTML = `<svg viewBox="0 0 40 40"><circle class="anel-fundo" cx="20" cy="20" r="17"/><circle class="anel-resta" cx="20" cy="20" r="17" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p.fracao)}"/></svg>`;
  if (p.batida) anel.append(ico('check'));
  return h('div', { class: 'card meta' + (p.batida ? ' batida' : ''), id: 'meta-semana', role: 'img', 'aria-label': L.textoMeta(p) }, anel,
    h('div', { class: 'cresce' }, h('div', { class: 'nome' }, L.textoMeta(p)), h('div', { class: 'mudo' }, p.batida ? 'Meta da semana batida' : 'Meta da semana'),
      seqMeta ? h('div', { class: 'seq-meta', id: 'seq-meta' }, ico('chama'), CQ.textoSequenciaMeta(seqMeta)) : null));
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

/** "6 exercícios · cerca de 50 min" (o tempo vem dos últimos treinos daquele dia ou, sem eles, de uma estimativa da ficha). */
const resumoDoDia = (t) => [`${t.exercicios.length} exercício${t.exercicios.length === 1 ? '' : 's'}`, T.textoPrevisto(T.minutosPrevistos(t, estado.historico))].filter(Boolean).join(' · ');

// ---------- Treino escolhido ----------
function telaDia(r) {
  if (r[2] === 'extra') { telaBiblioteca(r, true); return; }
  const t0 = L.acharTreino(estado, r[1]);
  if (!t0) { irSemHistorico(['']); return; }
  if (!abrirSessao(t0)) { pedirTrocaDeTreino(t0); return; }
  const s = estado.sessao, p = L.progresso(s), t = L.treinoEfetivo(t0, s);
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/' }, ico('voltar'), 'Início')),
    h('div', { class: 'cab-dia' }, h('div', { class: 'tempo-total', role: 'timer', 'aria-label': 'Tempo de treino' }, ico('relogio'), h('b', { id: 'tempo-total' }, '00:00')), h('h1', {}, t.nome), h('p', { class: 'sub' }, t.descricao),
      h('div', { class: 'mudo' }, resumoDoDia(t0)),
      barra(p.feitas, p.total, 'dia-' + t.id), h('div', { class: 'mudo' }, `${p.feitas} de ${p.total} séries feitas`)));
  iniciarTempoTotal(s.iniciadoEm);
  if (t.exercicios.length && p.feitas < p.total) tela.append(h('a', { class: 'btn sec grande', id: 'ir-guiado', style: 'margin:2px 0 12px', href: '#/guiado/' + encodeURIComponent(t0.id) }, ico('play'), p.feitas ? 'Continuar no modo guiado' : 'Treino guiado'));
  for (const g of L.agruparTreino(t.exercicios)) {
    const cartoes = g.itens.map(({ ex: e, rotulo }) => cartaoDoDia(t0, e, rotulo, s));
    if (g.superserie) tela.append(h('div', { class: 'superserie', role: 'group', 'aria-label': `Supersérie ${g.superserie}` }, h('div', { class: 'etiqueta' }, `Supersérie ${g.superserie}`), ...cartoes));
    else tela.append(...cartoes);
  }
  tela.append(h('a', { class: 'btn sec grande', id: 'so-hoje', style: 'margin-top:8px', href: `#/dia/${encodeURIComponent(t0.id)}/extra` }, '+ Exercício só hoje'),
    h('button', { class: 'grande', style: 'margin-top:10px', disabled: p.feitas === 0, onclick: concluir }, 'Concluir treino'),
    h('button', { class: 'sec perigo grande', style: 'margin-top:10px', disabled: p.feitas === 0, onclick: async () => {
      if (!(await confirmarFolha('Limpar marcações?', 'Todas as séries marcadas neste treino serão desmarcadas.', 'Limpar', true))) return;
      const antes = estado.sessao;
      estado.sessao = (antes.extras || []).reduce(L.adicionarExtra, L.iniciarSessao(t0)); ultimaBarra.delete('dia-' + t0.id); salvar(); redesenhar();
      avisarDesfazer('Marcações limpas.', () => { if (!estado.sessao || (estado.sessao.treinoId === antes.treinoId && !L.sessaoTemMarcas(estado.sessao))) estado.sessao = antes; }); } }, 'Limpar marcações'));
}
function cartaoDoDia(t0, e, rotulo, s) {
  const marcas = s.feitas[e.id] || [];
  const feitas = marcas.filter(Boolean).length;
  const completo = feitas === marcas.length;
  const detalhe = [L.descricaoSeries(e), L.ehTempo(e) ? null : L.formatarCarga(s.cargas[e.id]), e.aquecimento ? `${e.aquecimento} de aquecimento` : null].filter(Boolean).join(' · ');
  const acoes = [];
  if (e.trocado && !feitas) acoes.push(h('button', { class: 'sec mini', onclick: () => { estado.sessao = L.desfazerTrocaHoje(estado.sessao, e.id, t0.exercicios.find((x) => x.id === e.id)); salvar(); redesenhar(); } }, 'Voltar ao da ficha'));
  const botaoTroca = h('button', { class: 'sec troca-hoje', type: 'button', 'aria-label': `Trocar hoje: ${e.nome}`, disabled: feitas > 0, title: feitas > 0 ? 'Só dá para trocar antes de marcar séries' : 'Trocar hoje', onclick: () => abrirTroca(t0, e) }, ico('troca'));
  const botaoTirar = e.extra ? h('button', { class: 'sec troca-hoje', type: 'button', 'aria-label': `Tirar de hoje: ${e.nome}`, disabled: feitas > 0, title: feitas > 0 ? 'Só dá para tirar antes de marcar séries' : 'Tirar de hoje', onclick: () => {
    const antes = estado.sessao; estado.sessao = L.tirarExtra(estado.sessao, e.id); salvar(); redesenhar();
    avisarDesfazer(`${e.nome} saiu de hoje.`, () => { if (estado.sessao?.treinoId === antes.treinoId) estado.sessao = L.adicionarExtra(estado.sessao, e); }); } }, ico('fechar')) : null;
  return h('div', { class: 'card ex-dia' + (rotulo ? ' em-super' : '') },
    h('a', { class: 'linha ex-link', href: '#/ex/' + encodeURIComponent(e.id) },
      h('div', { class: 'cresce' }, h('div', { class: 'nome' }, rotulo ? h('span', { class: 'rot-super' }, rotulo) : null, e.nome), h('div', { class: 'mudo' }, detalhe),
        e.trocado ? h('div', { class: 'mudo trocado' }, `Trocado hoje (na ficha: ${e.nomeDaFicha})`) : e.extra ? h('div', { class: 'mudo trocado' }, 'Só hoje') : null),
      h('span', { class: 'chip' }, completo ? [ico('check'), 'feito'] : `${feitas}/${marcas.length}`)),
    botaoTirar || botaoTroca, acoes.length ? h('div', { class: 'ex-dia-acoes' }, acoes) : null);
}
// Folha "Trocar hoje": os outros exercícios da ficha do dia e as animações conhecidas. Vale só para este treino.
function abrirTroca(t0, ex) {
  const op = L.opcoesDeTroca(t0, ex.id, estado.config.ficha);
  const escolher = (novo) => {
    fecharFolha();
    const r = L.trocarExercicioHoje(estado.sessao, ex.id, novo);
    if (!r.trocou) { avisar('Só dá para trocar antes de marcar séries.'); return; }
    estado.sessao = r.sessao; salvar(); avisar('Trocado só por hoje. A ficha não mudou.'); redesenhar();
  };
  const opcao = (id, nome, novo) => h('button', { type: 'button', class: 'op-anim', onclick: () => escolher(novo) }, miniaturaAnim(id), h('span', {}, nome));
  const animacoes = op.animacoes.filter((a) => !op.daFicha.some((x) => x.anim === a.id));
  montarFolha('Trocar hoje', [h('p', { class: 'mudo' }, `No lugar de "${ex.nomeDaFicha || ex.nome}", só neste treino. A ficha continua igual e o histórico guarda o que você fez.`),
    op.daFicha.length ? h('h3', {}, 'Da ficha de hoje') : null,
    op.daFicha.length ? h('div', { class: 'grade-anim' }, op.daFicha.map((o) => opcao(o.anim, o.nome, { nome: o.nome, anim: o.anim, tipo: o.tipo, tempo: o.tempo, reps: o.reps, carga: o.carga }))) : null,
    h('h3', {}, 'Outros exercícios'),
    h('div', { class: 'grade-anim' }, animacoes.map((a) => opcao(a.id, a.nome, { nome: a.nome, anim: a.id, tipo: a.id === 'prancha' ? 'tempo' : 'reps', tempo: L.TEMPO_PADRAO, carga: null })))],
  h('button', { class: 'sec grande', onclick: fecharFolha }, 'Cancelar'));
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
  salvar(); fecharDescanso(); guardarAgora('treino'); CP.protegerArmazenamento();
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
let origemEdicao = null; // o mesmo, guardado para a edição voltar ao resumo com o botão certo
async function apagarRegistro(reg) {
  if (!(await confirmarFolha('Apagar este treino?', `"${reg.treinoNome}" de ${L.dataCompleta(reg.data)} sai do histórico, dos recordes, dos gráficos e do calendário.`, 'Apagar', true))) return;
  estado.historico = L.removerRegistro(estado.historico, reg.id); salvar(); avisarDesfazer('Treino apagado.', desfazerTreino(reg)); irSemHistorico(['historico']);
}
function telaResumo(r) {
  const reg = estado.historico.find((x) => x.id === r[1]);
  if (!reg) { irSemHistorico(['historico']); return; }
  const veio = resumoVoltar; resumoVoltar = null;
  const sf = L.seriesDoRegistro(reg), dur = L.duracaoSegundos(reg), recs = L.recordesDoDia(estado.historico, reg);
  const meta = L.progressoMeta(estado.historico, reg.data, estado.config.metaSemanal), bateu = !veio && L.bateuMetaNoRegistro(estado.historico, reg, estado.config.metaSemanal);
  origemEdicao = veio;
  const seqNova = bateu ? CQ.sequenciaMeta(estado.historico, reg.data, estado.config.metaSemanal) : 0;
  const novas = veio ? [] : CQ.conquistasNovas(estado.historico.filter((x) => x.id !== reg.id), estado.historico, CQ.contextoConquistas(estado));
  const dado = (rot, val) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot));
  tela.append(...[
    veio ? h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: veio }, ico('voltar'), veio === '#/calendario' ? 'Calendário' : 'Histórico')) : null,
    anelFesta(),
    recs.length ? h('div', { class: 'novo-recorde', role: 'status' }, 'Novo recorde!') : null,
    h('h1', { class: 'centro' }, veio ? reg.treinoNome : 'Treino concluído!'),
    h('p', { class: 'sub centro' }, veio ? dataBonita(reg.data) : `${reg.treinoNome} · ${dataBonita(reg.data)}`),
    h('div', { class: 'dados' }, dado('Duração', L.formatarDuracao(dur)), dado('Séries feitas', `${sf.feitas}/${sf.total}`),
      dado('Volume total', L.formatarVolume(L.volumeTotal(reg))), dado('Recordes', String(recs.length))),
    bateu ? h('div', { class: 'meta-batida', id: 'meta-batida', role: 'status' }, ico('check'), h('div', {}, h('b', {}, 'Meta da semana batida'), h('div', { class: 'mudo' }, `${meta.feitos} de ${meta.meta} treinos nesta semana`), seqNova ? h('div', { class: 'seq-meta', id: 'seq-resumo' }, ico('chama'), CQ.textoSequenciaMeta(seqNova)) : null)) : null,
    ...ME.metasBatidas(estado.historico, reg, estado.metas).map((m) => h('div', { class: 'meta-batida meta-carga-batida', role: 'status' }, ico('trofeu'), h('div', {}, h('b', {}, 'Meta de carga batida'), h('div', { class: 'mudo' }, `${m.nome}: ${L.formatarCarga(m.meta)}`)))),
    ...novas.map(cartaoNovaConquista),
    reg.nota ? h('button', { class: 'card nota-treino', id: 'nota-treino', type: 'button', 'aria-label': 'Editar a nota do treino: ' + reg.nota, onclick: () => abrirNotaTreino(reg) },
      h('span', { class: 'cresce' }, h('small', {}, 'Nota do treino'), h('span', {}, reg.nota)), ico('lapis')) : null,
    cartaoComparacao(reg),
    h('h2', {}, 'Recordes do dia'),
    ...(recs.length ? recs.map((x) => h('div', { class: 'card linha' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, x.nome),
        h('div', { class: 'mudo' }, `antes: ${L.formatarValor(x.anterior, x.tipo)}`)), h('span', { class: 'chip' }, L.formatarValor(x.carga, x.tipo))))
      : [h('div', { class: 'card mudo' }, 'Nenhum recorde de carga neste treino. Continue firme.')]),
    h('h2', {}, 'O que você fez'),
    h('div', { class: 'card', id: 'feito-no-treino' }, h('div', { class: 'reg-exs' }, reg.exercicios.map((e) => linhaDoHistorico(e, false)))),
    // consultando o histórico: Editar é a ação principal; recém-concluído: Voltar ao início é a principal e o backup é secundário
    veio ? h('a', { class: 'btn grande', id: 'editar-treino', style: 'margin-top:10px;width:100%', href: '#/editar/' + encodeURIComponent(reg.id) }, ico('lapis'), 'Editar treino') : null,
    reg.nota ? null : h('button', { class: 'sec grande', id: 'anotar-treino', style: 'margin-top:10px', onclick: () => abrirNotaTreino(reg) }, ico('lapis'), 'Anotar como foi o treino'),
    h('button', { class: 'sec grande', id: 'compartilhar-treino', style: 'margin-top:10px', onclick: () => compartilharTreino(reg) }, ico('compartilhar'), 'Compartilhar'),
    !veio && L.oferecerBackupNoResumo({ ultimoBackup: lerLS(CHAVE_BACKUP) }) ? h('button', { class: 'sec grande', id: 'resumo-backup', style: 'margin-top:10px', onclick: async (ev) => {
      const b = ev.currentTarget; if (await salvarBackup()) b.replaceWith(h('div', { class: 'mudo centro', role: 'status', style: 'margin-top:10px' }, 'Backup salvo.')); } }, 'Salvar backup') : null,
    veio ? h('button', { class: 'perigo grande', id: 'apagar-treino', style: 'margin-top:10px', onclick: () => apagarRegistro(reg) }, ico('lixo'), 'Apagar treino')
      : h('a', { class: 'btn grande', style: 'margin-top:10px;width:100%', href: '#/' }, 'Voltar ao início')].filter(Boolean));
  prepararImagem(reg);
}
// Como foi em relação ao último treino do mesmo dia da ficha. No primeiro, não aparece.
function cartaoComparacao(reg) {
  const c = T.compararComAnterior(estado.historico, reg);
  if (!c) return null;
  const kg = (n) => L.formatarVolume(Math.abs(n)), v = c.volume.dif, s = c.series.dif;
  const linha = (rotulo, texto, melhor) => h('div', { class: 'linha comp-linha' }, h('span', { class: 'cresce' }, rotulo), h('b', { class: melhor ? 'comp-subiu' : 'mudo' }, melhor ? ico('sobe') : null, texto));
  const de = (x) => (x.tipo === 'reps' ? `${x.de} → ${x.para} reps` : x.tipo === 'tempo' ? `${x.de} → ${L.formatarValor(x.para, 'tempo')}` : `${L.numeroParaCampo(x.de)} → ${L.formatarCarga(x.para)}`);
  const top = c.subiram.slice(0, 5), resto = c.subiram.length - top.length;
  return h('div', { class: 'card comparacao', id: 'comparacao' }, h('div', { class: 'nome' }, `Comparado com ${reg.treinoNome} de ${L.dataCurta(c.data)}`),
    linha('Volume', v === 0 ? 'igual' : `${v > 0 ? '+' : '−'}${kg(v)}`, v > 0),
    s ? linha('Séries', `${s > 0 ? '+' : '−'}${Math.abs(s)}`, s > 0) : null,
    ...top.map((x) => linha(x.nome, de(x), true)), resto > 0 ? h('div', { class: 'mudo pequeno' }, `e mais ${resto} que ${resto === 1 ? 'subiu' : 'subiram'}`) : null);
}
// Nota livre do treino do dia: fica no histórico e no backup, só neste aparelho. Não vai na imagem de compartilhar. Salvar vazio apaga.
function abrirNotaTreino(reg) {
  const campo = h('textarea', { id: 'nota-dia', maxlength: L.NOTA_TREINO_MAX, rows: 4, placeholder: 'ex.: dormi pouco, mas rendeu', 'aria-label': 'Nota do treino' });
  campo.value = reg.nota || '';
  const cont = h('div', { class: 'mudo', style: 'text-align:right' }), conta = () => { cont.textContent = `${campo.value.length}/${L.NOTA_TREINO_MAX}`; };
  campo.addEventListener('input', conta); conta();
  montarFolha('Como foi o treino?', [campo, cont], h('button', { class: 'grande', id: 'salvar-nota', onclick: () => {
    estado.historico = L.anotarTreino(estado.historico, reg.id, campo.value); salvar(); fecharFolha();
    resumoVoltar = origemEdicao; redesenhar(); } }, 'Salvar')); // redesenhar não pode perder de onde o resumo foi aberto
}
// Imagem do treino para compartilhar (PNG desenhado em canvas, com a paleta do app). Leva só o dia, os números e o nome escolhido no app.
let imagemTreino = null; // { id, promessa, blob }
function desenharImagemTreino(d) {
  const W = 1080, H = 1350, F = '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif';
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const luz = g.createRadialGradient(240, 0, 0, 240, 0, 900); luz.addColorStop(0, 'rgba(247,148,67,0.34)'); luz.addColorStop(1, 'rgba(247,148,67,0)');
  g.fillStyle = luz; g.fillRect(0, 0, W, H);
  const cabe = (txt, peso, tam, larg) => { g.font = peso + ' ' + tam + 'px ' + F; while (g.measureText(txt).width > larg && tam > 28) { tam -= 2; g.font = peso + ' ' + tam + 'px ' + F; } return tam; };
  const corta = (txt, larg) => { if (g.measureText(txt).width <= larg) return txt; while (txt.length > 1 && g.measureText(txt + '…').width > larg) txt = txt.slice(0, -1); return txt.trimEnd() + '…'; };
  const caixa = (x, y, w, h2, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h2, r); else g.rect(x, y, w, h2); };
  // anel com o visto
  g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#F79443';
  g.beginPath(); g.arc(150, 170, 70, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(120, 172); g.lineTo(143, 196); g.lineTo(184, 144); g.stroke();
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillStyle = '#F79443'; const cabecalho = d.titulo || 'TREINO CONCLUÍDO'; cabe(cabecalho, 700, 40, 760); g.fillText(cabecalho, 260, d.nome || d.data ? 160 : 184);
  g.fillStyle = '#B3B3B3'; g.font = '500 38px ' + F; g.fillText([d.nome, d.data].filter(Boolean).join('  ·  '), 260, 214);
  g.fillStyle = '#fff'; const t = cabe(d.dia, 800, 104, 920); g.fillText(d.dia, 80, 400);
  // números
  const lx = 80, ly = 470, lw = 450, lh = 210, gap = 40;
  d.numeros.forEach((n, i) => {
    const x = lx + (i % 2) * (lw + gap), y = ly + Math.floor(i / 2) * (lh + gap);
    g.fillStyle = '#151515'; caixa(x, y, lw, lh, 36); g.fill(); g.lineWidth = 2; g.strokeStyle = '#2e2e2e'; caixa(x, y, lw, lh, 36); g.stroke();
    g.fillStyle = '#F79443'; cabe(n.valor, 700, 84, lw - 60); g.textAlign = 'center'; g.fillText(n.valor, x + lw / 2, y + 108);
    g.fillStyle = '#B3B3B3'; g.font = '500 36px ' + F; g.fillText(n.rotulo, x + lw / 2, y + 166);
  });
  // recordes
  g.textAlign = 'left'; g.fillStyle = '#F79443'; g.font = '700 38px ' + F; g.fillText(d.tituloLista || 'RECORDES DO DIA', 80, 1010);
  if (!d.recordes.length) { g.fillStyle = '#B3B3B3'; g.font = '500 44px ' + F; g.fillText(d.semLista || 'Sem recordes hoje. Continue firme.', 80, 1090); }
  d.recordes.forEach((r, i) => {
    const y = 1090 + i * 80;
    g.textAlign = 'right'; g.fillStyle = '#F79443'; g.font = '700 46px ' + F; const lv = g.measureText(r.texto).width; g.fillText(r.texto, W - 80, y);
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '600 46px ' + F; g.fillText(corta(r.nome, W - 160 - lv - 30), 80, y);
  });
  if (d.maisRecordes) { g.textAlign = 'left'; g.fillStyle = '#B3B3B3'; g.font = '500 38px ' + F; g.fillText('+ ' + d.maisRecordes + (d.maisRecordes === 1 ? ' recorde' : ' recordes'), 80, 1090 + d.recordes.length * 80); }
  g.textAlign = 'right'; g.fillStyle = '#B3B3B3'; g.font = '600 34px ' + F; g.fillText('MeuTreino', W - 80, H - 60);
  return c;
}
function gerarImagemTreino(reg) {
  const canvas = desenharImagemTreino(L.dadosImagemTreino(reg, estado.historico, estado.nome));
  return new Promise((ok) => canvas.toBlob(ok, 'image/png'));
}
// Gera a imagem assim que o resumo abre: o compartilhar do iPhone só aceita ser chamado logo depois do toque.
function prepararImagem(reg) {
  const atual = { id: reg.id, blob: null, promessa: null };
  atual.promessa = gerarImagemTreino(reg).then((b) => { atual.blob = b; return b; }).catch(() => null);
  imagemTreino = atual;
}
async function compartilharTreino(reg) {
  if (!imagemTreino || imagemTreino.id !== reg.id) prepararImagem(reg);
  const pronta = imagemTreino;
  const blob = pronta.blob || await pronta.promessa;
  if (!blob) { avisar('Não consegui gerar a imagem.'); return; }
  await compartilharImagem(blob, `meutreino-${reg.data}.png`, 'Meu treino');
}
const compartilharImagem = (blob, nome, titulo) => entregarArquivo(new File([blob], nome, { type: 'image/png' }), titulo, 'Imagem baixada.');
/** Entrega um arquivo pela folha de compartilhar do celular ou, sem ela, baixando. */
async function entregarArquivo(arq, titulo, baixado) {
  try {
    if (navigator.canShare?.({ files: [arq] })) { await navigator.share({ files: [arq], title: titulo }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const url = URL.createObjectURL(arq);
  const a = h('a', { href: url, download: arq.name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  avisar(baixado);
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
// Cronômetro do exercício por tempo: conta regressiva do tempo alvo. O tempo vem de Date.now (não atrasa com a tela apagada).
let cron = null; // { exId, alvo, base (s já contados), inicio (ms) ou null se parado, avisou }
const cronDecorrido = (c) => c.base + (c.inicio ? (Date.now() - c.inicio) / 1000 : 0);
function cronDoExercicio(e) {
  if (!cron || cron.exId !== e.id || cron.alvo !== e.tempo) cron = { exId: e.id, alvo: e.tempo, base: 0, inicio: null, avisou: false };
  return cron;
}
function cronAlternar() {
  if (!cron) return;
  if (cron.inicio) { cron.base = cronDecorrido(cron); cron.inicio = null; }
  else { if (cron.base >= cron.alvo) cron.base = 0; cron.avisou = false; cron.inicio = Date.now(); audio(); }
  pintarCron();
}
function pintarCron() {
  const el = document.getElementById('cron-tempo');
  if (!cron) return;
  const dec = cronDecorrido(cron), resta = Math.max(0, Math.ceil(cron.alvo - dec));
  if (dec >= cron.alvo && cron.inicio) { // chegou ao fim: para, avisa uma vez (bipe e vibração só com a preferência de som ligada)
    cron.base = cron.alvo; cron.inicio = null;
    if (!cron.avisou) { cron.avisou = true; if (estado.config.som) navigator.vibrate?.([300, 150, 300]); bip(); }
  }
  if (!el) return;
  el.textContent = L.formatarRelogio(resta);
  const fim = !cron.inicio && cron.base >= cron.alvo;
  el.closest('.cron')?.classList.toggle('fim', fim);
  const botao = document.getElementById('cron-botao');
  if (botao) { botao.replaceChildren(ico(cron.inicio ? 'pausa' : 'play'), cron.inicio ? 'Pausar' : fim ? 'Reiniciar' : cron.base > 0 ? 'Continuar' : 'Iniciar'); }
  const msg = document.getElementById('cron-msg');
  if (msg) msg.textContent = fim ? 'Tempo! Toque na série para marcar.' : `Alvo: ${cron.alvo} s`;
}
setInterval(() => { if (cron && cron.inicio) pintarCron(); }, 200);

function painelCronometro(e) {
  const c = cronDoExercicio(e);
  return h('div', { class: 'cron', role: 'group', 'aria-label': 'Cronômetro do exercício' },
    h('b', { id: 'cron-tempo', role: 'timer', 'aria-label': 'Tempo restante' }, L.formatarRelogio(Math.max(0, Math.ceil(c.alvo - cronDecorrido(c))))),
    h('div', { class: 'cron-lado' }, h('span', { id: 'cron-msg', class: 'mudo' }, `Alvo: ${c.alvo} s`),
      h('button', { id: 'cron-botao', class: 'cron-botao', type: 'button', onclick: cronAlternar }, ico('play'), 'Iniciar')));
}

// ---------- Treino guiado (Sprint 22): #/guiado/<dia> ----------
// Uma coisa por vez: a série de agora (carga, repetições, "Feito"), depois o descanso com o que vem a seguir, e assim até o fim.
// As marcas são as mesmas da tela do exercício: dá para sair e voltar, ou misturar os dois jeitos.
let guia = { treino: null, pulados: new Set(), ultimo: null, passo: '', reps: null }; // treino = o início desta sessão: outro treino do mesmo dia começa do zero
function telaGuiado(r) {
  const t0 = L.acharTreino(estado, r[1]);
  if (!t0) { irSemHistorico(['']); return; }
  if (!abrirSessao(t0)) { irSemHistorico(['dia', t0.id]); return; } // há outro treino em andamento: a tela do dia pergunta
  const s = estado.sessao;
  if (guia.treino !== s.iniciadoEm) guia = { treino: s.iniciadoEm, pulados: new Set(), ultimo: null, passo: '', reps: null };
  const t = L.treinoEfetivo(t0, s), p = L.progresso(s), passo = G.proximoPasso(t.exercicios, s, guia.pulados);
  const cab = h('div', { class: 'topo guia' }, h('a', { class: 'btn sec mini', href: '#/dia/' + encodeURIComponent(t0.id) }, ico('voltar'), 'Lista'), h('span', { class: 'mudo cresce contador' }, `${p.feitas} de ${p.total} séries`),
    guia.ultimo ? h('button', { class: 'sec mini', id: 'g-desfazer', onclick: desfazerGuiado }, 'Desfazer') : null);
  const andamento = barra(p.feitas, p.total, 'dia-' + t0.id);
  if (passo.tipo === 'fim' || passo.tipo === 'pulados') { desc = null; tela.append(cab, andamento, ...telaFimGuiado(t, s, passo)); return; }
  if (desc) { tela.append(cab, andamento, ...telaDescansoGuiado(passo, s)); tickGuiado(); return; }
  const e = passo.ex, tempo = L.ehTempo(e), aquec = passo.tipo === 'aquecimento', chave = `${e.id}:${passo.tipo}:${passo.i}`;
  if (guia.passo !== chave) { guia.passo = chave; guia.reps = G.repsSugeridas(s, e); }
  const sel = tempo ? null : seletorCarga(s.cargas[e.id]);
  const alvo = h('p', { class: 'sub ex-sub', id: 'g-alvo' });
  const pintaAlvo = () => { alvo.textContent = `${G.tituloDoPasso(passo)} · ${G.alvoDoPasso(passo, sel ? L.lerCarga(sel.value) : null)}`; };
  if (sel) { sel.id = 'carga'; sel.setAttribute('aria-label', 'Carga em kg'); sel.addEventListener('change', () => { estado.sessao = L.definirCarga(estado.sessao, e.id, sel.value); salvar(); pintaAlvo(); }); }
  pintaAlvo();
  const valor = h('b', { id: 'g-reps', 'aria-live': 'polite' }, String(guia.reps || '—'));
  const muda = (d) => { guia.reps = Math.max(1, Math.min(L.REPS_MAX, (guia.reps || 0) + d)); valor.textContent = String(guia.reps); };
  const ultima = L.ultimaVez(estado.historico, e.nome), rot = L.rotulosSuperserie(t.exercicios).get(e.id), podeTrocar = !e.extra && !(s.feitas[e.id] || []).some(Boolean);
  const feito = () => {
    guia.ultimo = { sessao: estado.sessao };
    if (aquec) estado.sessao = L.alternarAquecimento(estado.sessao, e.id, passo.i).sessao;
    else {
      const base = tempo ? estado.sessao : L.definirCarga(estado.sessao, e.id, sel.value);
      estado.sessao = L.alternarSerie(base, e.id, passo.i, tempo ? L.tempoDaSerie(cronDecorrido(cronDoExercicio(e)), e.tempo) : null, tempo ? null : guia.reps || 0).sessao;
      if (tempo) cron = null;
    }
    salvar(); audio();
    const seg = G.descansoDoPasso(t.exercicios, estado.sessao, passo, guia.pulados);
    desc = seg > 0 ? { fim: Date.now() + seg * 1000, total: seg, avisou: false } : null;
    desenhar(true); tela.scrollTop = 0;
  };
  tela.append(cab, andamento, h('h1', { class: 'ex-titulo', id: 'g-nome' }, rot ? `${rot} · ${e.nome}` : e.nome), alvo,
    e.nota && !e.trocado ? h('div', { class: 'ex-nota mudo' }, e.nota) : null,
    ultima ? h('div', { class: 'ex-ultima' }, h('span', { class: 'mudo' }, `Última vez: ${ultima.tipo === 'tempo' ? L.formatarValor(ultima.tempo, 'tempo') : ultima.series ? L.resumoSeries(ultima.series) : L.formatarCarga(ultima.carga)}`)) : null,
    quadroAnimacao(e.anim),
    tempo && !aquec ? painelCronometro(e) : null,
    tempo || aquec ? (sel ? h('div', { class: 'ex-campos so-descanso' }, h('div', {}, h('label', { for: 'carga' }, 'Carga do treino (kg)'), sel)) : null)
      : h('div', { class: 'ex-campos' }, h('div', {}, h('label', { for: 'carga' }, 'Carga (kg)'), sel),
        h('div', {}, h('label', {}, 'Repetições'), h('div', { class: 'g-passos' }, h('button', { class: 'sec', type: 'button', 'aria-label': 'Uma repetição a menos', onclick: () => muda(-1) }, '−'), valor, h('button', { class: 'sec', type: 'button', 'aria-label': 'Uma repetição a mais', onclick: () => muda(1) }, '+')))),
    h('button', { class: 'grande', id: 'g-feito', onclick: feito }, ico('check'), aquec ? 'Aquecimento feito' : 'Série feita'),
    h('div', { class: 'g-extras' }, h('button', { class: 'sec', id: 'g-depois', onclick: () => { guia.pulados.add(e.id); desenhar(true); } }, 'Fazer depois'),
      podeTrocar ? h('button', { class: 'sec', id: 'g-trocar', onclick: () => abrirTroca(t0, e) }, 'Trocar') : null,
      tecnicas?.[e.anim] ? h('button', { class: 'sec', onclick: () => abrirTecnica(e) }, 'Como fazer?') : null));
}
function desfazerGuiado() {
  if (!guia.ultimo || guia.ultimo.sessao.iniciadoEm !== estado.sessao?.iniciadoEm) return;
  estado.sessao = guia.ultimo.sessao; guia.ultimo = null; guia.passo = ''; desc = null; cron = null; salvar(); desenhar(true); avisar('Última série desfeita.');
}
function telaDescansoGuiado(passo, s) {
  const anel = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); anel.setAttribute('viewBox', '0 0 100 100'); anel.setAttribute('aria-hidden', 'true');
  anel.innerHTML = `<circle class="anel-fundo" cx="50" cy="50" r="${RAIO_ANEL}"/><circle class="anel-resta" cx="50" cy="50" r="${RAIO_ANEL}" stroke-dasharray="${CIRC_ANEL}"/>`;
  return [h('h1', { class: 'centro', id: 'g-descanso' }, 'Descanso'), h('div', { class: 'g-relogio', role: 'timer', 'aria-label': 'Tempo de descanso' }, anel, h('b', { id: 'g-tempo' })),
    h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: () => ajustarDescanso(-15000) }, '−15\u00a0s'), h('button', { class: 'sec', onclick: () => ajustarDescanso(15000) }, '+15\u00a0s')),
    h('div', { class: 'card linha g-seguir', id: 'g-seguir' }, miniaturaAnim(passo.ex.anim), h('div', { class: 'cresce' }, h('div', { class: 'mudo pequeno' }, 'A seguir'), h('div', { class: 'nome' }, G.textoASeguir(passo, s.cargas[passo.ex.id])))),
    h('button', { class: 'grande', id: 'g-pular', onclick: () => { desc = null; desenhar(true); } }, 'Pular descanso')];
}
// Relógio do descanso na tela guiada: a mesma conta do painel (hora de término). No fim, avisa e já mostra a próxima série.
function tickGuiado() {
  if (!desc) return;
  const resta = Math.ceil((desc.fim - Date.now()) / 1000);
  if (resta <= 0) {
    if (!desc.avisou) { desc.avisou = true; if (estado.config.som) navigator.vibrate?.([300, 150, 300]); bip(); }
    if (folha.classList.contains('aberta')) return; // com uma folha aberta, espera ela fechar para passar à próxima série
    desc = null; desenhar(true); return;
  }
  const n = document.getElementById('g-tempo'), a = document.querySelector('.g-relogio .anel-resta');
  if (!n || !a) return;
  n.textContent = textoTempo(resta); a.style.strokeDashoffset = String(CIRC_ANEL * (1 - Math.max(0, Math.min(1, (desc.fim - Date.now()) / (desc.total * 1000)))));
}
function telaFimGuiado(t, s, passo) {
  const falta = passo.tipo === 'pulados';
  return [h('h1', { id: 'g-fim' }, falta ? 'Falta o que ficou para depois' : 'Treino completo!'),
    ...(falta ? passo.lista.map((e) => h('button', { class: 'card linha g-voltar', type: 'button', onclick: () => { guia.pulados.delete(e.id); desenhar(true); } }, miniaturaAnim(e.anim), h('span', { class: 'cresce nome' }, e.nome), h('span', { class: 'chip' }, 'Fazer agora')))
      : [h('div', { class: 'card' }, G.resumoGuiado(t.exercicios, s, L.seriesDaSessao).map((x) => h('div', { class: 'reg-ex' }, h('span', { class: 'cresce' }, h('b', {}, x.nome), h('small', {}, x.texto)), x.completo ? ico('check') : null)))]),
    h('button', { class: falta ? 'sec grande' : 'grande', id: 'g-concluir', disabled: !L.sessaoTemMarcas(s), onclick: concluir }, 'Concluir treino')];
}

function telaExercicio(r) {
  limparSessaoVelha();
  const s = estado.sessao;
  const t0 = s && L.acharTreino(estado, s.treinoId);
  const t = t0 && L.treinoEfetivo(t0, s);
  const idx = t ? t.exercicios.findIndex((e) => e.id === r[1]) : -1;
  if (idx < 0) { irSemHistorico(['']); return; }
  const e = t.exercicios[idx], eFicha = t0.exercicios[idx] || s.extras.find((x) => x.id === r[1]); // e = o exercício de hoje (com a troca); eFicha = o da ficha, ou o extra de hoje (descanso e anotação vivem nele)
  const marcas = s.feitas[e.id], aquec = s.aquec?.[e.id] || [];
  const tempo = L.ehTempo(e), umaMao = !!estado.config.umaMao;
  const rotulo = L.rotulosSuperserie(t.exercicios).get(e.id) || null;
  const ultima = L.ultimaVez(estado.historico, e.nome), sug = tempo ? null : L.sugestaoCarga(ultima, s.cargas[e.id]);
  // carga: <select> nativo (no iPhone abre a roleta do sistema); 0 a 300 kg de 1 em 1, mais o valor salvo se for quebrado (42,5)
  const cargaSalva = typeof s.cargas[e.id] === 'number' ? s.cargas[e.id] : null;
  const campoCarga = h('select', { id: 'carga', 'aria-label': 'Carga em kg', onchange: (ev) => { estado.sessao = L.definirCarga(estado.sessao, e.id, ev.target.value); salvar(); pintarFeitas(); pintarAquec(); } },
    h('option', { value: '' }, '— kg'), L.opcoesCarga(cargaSalva).map((v) => h('option', { value: String(v) }, `${L.numeroParaCampo(v)} kg`)));
  campoCarga.value = cargaSalva === null ? '' : String(Math.round(cargaSalva * 100) / 100);
  const vizinho = (d, icone, rotuloBtn) => {
    const o = t.exercicios[idx + d];
    return o ? h('a', { class: 'btn sec mini', 'aria-label': rotuloBtn, href: '#/ex/' + encodeURIComponent(o.id), onclick: () => { dirPedida = d > 0 ? 'frente' : 'volta'; } }, ico(icone))
      : h('button', { class: 'sec mini', 'aria-label': rotuloBtn, disabled: true }, ico(icone));
  };
  const contador = h('span', { class: 'mudo cresce contador', 'aria-label': `Exercício ${idx + 1} de ${t.exercicios.length}` }, `${idx + 1}/${t.exercicios.length}`);
  const marcarSerie = (i) => {
    const c = tempo ? cronDoExercicio(e) : null;
    const ss = tempo ? estado.sessao : L.definirCarga(estado.sessao, e.id, campoCarga.value);
    const res = L.alternarSerie(ss, e.id, i, tempo ? L.tempoDaSerie(cronDecorrido(c), e.tempo) : null, tempo ? null : L.repsDeCima(e.reps));
    estado.sessao = res.sessao; salvar();
    recemMarcada = res.marcada ? e.id + ':' + i : null;
    if (tempo) cron = null;
    if (res.marcada) {
      const passo = L.passoDepoisDeMarcar(t.exercicios, estado.sessao, e.id);
      if (passo.descanso > 0) iniciarDescanso(passo.descanso);
      if (passo.ir) { dirPedida = 'frente'; ir(['ex', passo.ir]); return; } // supersérie: segue para o outro exercício do par
    }
    redesenhar();
  };
  const botoesSerie = marcas.map((f, i) => h('button', { class: 'serie' + (f ? ' feita' : '') + (recemMarcada === e.id + ':' + i ? ' pop' : ''), 'aria-pressed': String(f), 'aria-label': `Série ${i + 1}`,
    onclick: () => marcarSerie(i) }, f ? ico('check') : i + 1));
  const botoesAquec = aquec.map((f, i) => h('button', { class: 'aq' + (f ? ' feita' : ''), 'aria-pressed': String(f), 'aria-label': `Aquecimento ${i + 1}`, title: 'Série de aquecimento (não conta no treino)',
    onclick: () => { estado.sessao = L.alternarAquecimento(estado.sessao, e.id, i).sessao; salvar(); redesenhar(); } }, f ? ico('check') : 'A'));
  // o que foi feito em cada série; tocar corrige. A linha tem altura fixa desde o início, para os círculos não saírem do lugar ao marcar a primeira.
  const linhaFeitas = tempo ? null : h('button', { class: 'feitas', id: 'ajustar-series', type: 'button', onclick: () => abrirAjusteSeries(e) });
  const pintarFeitas = () => {
    if (!linhaFeitas) return;
    const feitas = L.seriesDaSessao(estado.sessao, e), texto = L.resumoSeries(feitas);
    linhaFeitas.disabled = !feitas.length;
    if (feitas.length) linhaFeitas.setAttribute('aria-label', `Ajustar séries feitas: ${texto}`); else linhaFeitas.removeAttribute('aria-label');
    linhaFeitas.replaceChildren(h('span', {}, texto || 'Toque na série ao terminar'), ...(feitas.length ? [ico('lapis')] : []));
  };
  const rotAquec = h('span', { class: 'rot-aquec mudo', id: 'rot-aquec' });
  const pintarAquec = () => { rotAquec.textContent = tempo ? 'Aquecimento' : T.textoAquecimento(L.lerCarga(campoCarga.value), aquec.length); };
  pintarFeitas(); pintarAquec();
  const grupoSeries = h('div', { class: 'series-grupo' },
    aquec.length ? h('div', { class: 'series aquec', role: 'group', 'aria-label': 'Séries de aquecimento (não contam no treino)' }, rotAquec, botoesAquec) : null,
    linhaFeitas, // acima dos círculos: o painel de descanso cobre os círculos, e é no descanso que se corrige a série
    h('div', { class: 'series', role: 'group', 'aria-label': 'Séries (toque ao terminar cada uma)' }, botoesSerie));
  const iniciarBtn = h('button', { class: (tempo ? 'sec ' : '') + 'ex-descanso' + (umaMao ? '-dock' : ''), onclick: () => iniciarDescanso(eFicha.descanso) }, `Iniciar descanso (${eFicha.descanso} s)`);
  const painelCron = tempo ? painelCronometro(e) : null;
  const sub = [rotulo ? `Supersérie ${rotulo}` : null, `${e.series} séries × ${tempo ? e.tempo + ' s' : e.reps}`].filter(Boolean).join(' · ');
  const dock = umaMao ? h('div', { class: 'ex-dock' }, grupoSeries, h('div', { class: 'dock-botoes' }, vizinho(-1, 'voltar', 'Exercício anterior'), iniciarBtn, vizinho(1, 'seta', 'Próximo exercício'))) : null;
  tela.append(
    h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/dia/' + encodeURIComponent(t.id) }, ico('voltar'), 'Voltar'), contador,
      umaMao ? null : [vizinho(-1, 'voltar', 'Exercício anterior'), vizinho(1, 'seta', 'Próximo exercício')]),
    h('h1', { class: 'ex-titulo' }, e.nome),
    e.nota && !e.trocado ? h('div', { class: 'ex-nota mudo' }, e.nota) : null,
    h('div', { class: 'ex-sub-linha' }, h('p', { class: 'sub ex-sub' }, sub),
      h('span', { class: 'ex-botoes' }, e.trocado || e.extra ? null : h('button', { class: 'sec como-fazer so-ico', 'aria-label': 'Anotação', onclick: () => abrirNota(eFicha) }, ico('lapis')),
        tecnicas?.[e.anim] ? h('button', { class: 'sec como-fazer', onclick: () => abrirTecnica(e) }, ico('ajuda'), 'Como fazer?') : null)),
    ultima ? h('div', { class: 'ex-ultima' }, h('span', { class: 'mudo' }, `Última vez: ${L.dataCurta(ultima.data)} · ${ultima.tipo === 'tempo' ? L.formatarValor(ultima.tempo, 'tempo') : ultima.series ? L.resumoSeries(ultima.series) : L.formatarCarga(ultima.carga)} · ${ultima.seriesFeitas}/${ultima.seriesTotal}`),
      sug !== null ? h('button', { class: 'sec sugestao', onclick: (ev) => { campoCarga.value = String(sug); campoCarga.dispatchEvent(new Event('change')); ev.currentTarget.remove(); } }, `Que tal ${L.numeroParaCampo(sug)} kg hoje? (+${L.numeroParaCampo(Math.round((sug - ultima.carga) * 100) / 100)} kg)`) : null) : null,
    quadroAnimacao(e.anim),
    painelCron,
    h('div', { class: 'ex-campos' + (tempo ? ' so-descanso' : '') },
      tempo ? null : h('div', {}, h('div', { class: 'rotulo-carga' }, h('label', { for: 'carga' }, 'Carga (kg)'),
        T.usaBarra(e, biblioteca) ? h('button', { class: 'link-barra', id: 'montar-barra', type: 'button', onclick: () => abrirBarra(L.lerCarga(campoCarga.value), (v) => { usarCarga(campoCarga, v); }) }, 'Montar barra') : null), campoCarga),
      h('div', {}, h('label', { for: 'desc' }, 'Descanso (s)'),
        h('input', { id: 'desc', inputmode: 'numeric', value: eFicha.descanso, onchange: (ev) => {
          const n = parseInt(ev.target.value, 10);
          if (!(n > 0 && n < 1800)) { ev.target.value = eFicha.descanso; return; }
          eFicha.descanso = n; salvar(); avisar('Descanso salvo para este exercício.'); } }))),
    ...(umaMao ? [dock] : [grupoSeries, iniciarBtn]));
}

// Põe um valor no seletor de carga (cria a opção se ela não existir, ex.: 42,5) e avisa a tela.
function usarCarga(sel, v) {
  if (![...sel.options].some((o) => o.value === String(v))) sel.append(h('option', { value: String(v) }, `${L.numeroParaCampo(v)} kg`));
  sel.value = String(v); sel.dispatchEvent(new Event('change'));
}
// Folha "Montar barra": anilhas de cada lado para a carga total. A barra e as anilhas da academia ficam lembradas no aparelho.
const CHAVE_BARRA = 'meutreino:barra';
function desenhoBarra(lado) {
  const W = 320, H = 116, alt = (p) => (p >= 20 ? 100 : p >= 15 ? 86 : p >= 10 ? 72 : p >= 5 ? 56 : 42), larg = Math.min(30, 200 / Math.max(1, lado.length));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'desenho-barra', role: 'img', 'aria-label': 'Um lado da barra: ' + T.textoLado(lado) });
  svg.append(sv('rect', { x: 0, y: H / 2 - 4, width: W - 20, height: 8, rx: 4, class: 'b-barra' }), sv('rect', { x: 52, y: H / 2 - 11, width: 8, height: 22, rx: 2, class: 'b-barra' }));
  lado.forEach((p, i) => { const x = 64 + i * (larg + 3), a = alt(p);
    svg.append(sv('rect', { x, y: (H - a) / 2, width: larg, height: a, rx: 5, class: 'b-anilha' }), sv('text', { x: x + larg / 2, y: H / 2 + 4, 'text-anchor': 'middle', class: 'b-num', 'font-size': larg < 24 ? 10 : 12 }, L.numeroParaCampo(p))); });
  return svg;
}
function abrirBarra(atual, aoUsar) {
  const pref = T.lerPrefBarra(lerLS(CHAVE_BARRA)); let total = atual;
  const sel = seletorCarga(atual); sel.id = 'barra-total'; sel.setAttribute('aria-label', 'Carga total com a barra');
  const selBarra = h('select', { class: 'sel-fino', id: 'barra-peso', 'aria-label': 'Peso da barra' }, T.BARRAS.map((b) => h('option', { value: String(b) }, b ? `${b}\u00a0kg` : 'Não contar')));
  selBarra.value = String(pref.barra);
  const result = h('div', { id: 'barra-resultado', role: 'status' }), pilulas = h('div', { class: 'pilulas quebra', role: 'group', 'aria-label': 'Anilhas que a academia tem' });
  const usar = h('button', { class: 'grande', id: 'barra-usar', onclick: () => { fecharFolha(); if (total !== atual) aoUsar(total); } });
  const pintar = () => {
    gravarLS(CHAVE_BARRA, JSON.stringify(pref));
    const m = total === null ? null : T.montarBarra(total, pref.barra, pref.anilhas);
    result.replaceChildren(...(!m ? [h('p', { class: 'mudo' }, 'Escolha a carga total.')] : m.menor ? [h('p', { class: 'mudo' }, `A barra sozinha já pesa ${pref.barra} kg.`)]
      : [desenhoBarra(m.lado), h('p', { class: 'barra-lado' }, T.textoLado(m.lado)), m.falta ? h('p', { class: 'mudo' }, `Com estas anilhas dá ${L.formatarCarga(m.total)}: ${m.falta === 1 ? 'falta' : 'faltam'} ${L.formatarCarga(m.falta)}.`) : null].filter(Boolean)));
    usar.textContent = total !== null && total !== atual ? `Usar ${L.formatarCarga(total)}` : 'Pronto';
  };
  const pintaPilulas = () => pilulas.replaceChildren(...T.ANILHAS.map((a) => h('button', { type: 'button', class: 'pilula' + (pref.anilhas.includes(a) ? ' sel' : ''), 'aria-pressed': String(pref.anilhas.includes(a)), onclick: () => {
    const nova = pref.anilhas.includes(a) ? pref.anilhas.filter((x) => x !== a) : T.ANILHAS.filter((x) => x === a || pref.anilhas.includes(x));
    if (!nova.length) return; // pelo menos uma
    pref.anilhas = nova; pintaPilulas(); pintar(); } }, L.numeroParaCampo(a))));
  sel.addEventListener('change', () => { total = L.lerCarga(sel.value); pintar(); });
  selBarra.addEventListener('change', () => { pref.barra = Number(selBarra.value); pintar(); });
  pintaPilulas(); pintar();
  montarFolha('Montar barra', [h('div', { class: 'grade' }, h('div', {}, h('label', { for: 'barra-total' }, 'Total com a barra'), sel), h('div', {}, h('label', { for: 'barra-peso' }, 'Peso da barra'), selBarra)),
    result, h('label', {}, 'Anilhas que a academia tem (kg)'), pilulas], usar);
}
// Folha "Ajustar séries": carga e repetições de cada série já marcada neste treino.
function abrirAjusteSeries(e) {
  const itens = L.seriesDaSessao(estado.sessao, e);
  if (!itens.length) return;
  montarFolha('Ajustar séries', [h('p', { class: 'mudo' }, 'A carga e as repetições que você fez em cada série.'),
    ...itens.map((x) => linhaSerie(`Série ${x.i + 1}`, x, (v) => Object.assign(x, v)))],
  h('button', { class: 'grande', id: 'salvar-series', onclick: () => {
    for (const x of itens) estado.sessao = L.ajustarSerie(estado.sessao, e.id, x.i, x);
    salvar(); fecharFolha(); redesenhar(); avisar('Séries ajustadas.'); } }, 'Salvar'));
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

// ---------- Músculos da semana e Resumo do mês (Sprint 16) ----------
let grupoAberto = null; // grupo cujo detalhe está aberto
let mesResumo = null; // { ano, mes } do resumo mostrado; começa no mês de hoje
function blocoMusculos(alvo) {
  const caixa = h('div', { class: 'musc', id: 'musculos' });
  const desenhar = () => {
    const s = MU.musculosDaSemana(estado.historico, L.dataLocal(), gruposMusc || { grupos: [], exercicios: {}, palavras: [] });
    caixa.replaceChildren(h('div', { class: 'rec-cab' }, h('h2', {}, 'Músculos da semana'), h('span', { class: 'mudo pequeno-ok' }, `${L.dataCurta(s.ini)} a ${L.dataCurta(s.fim)}`)));
    if (s.vazia) { caixa.append(h('div', { class: 'card vazio-musc' }, 'Nenhuma série nesta semana ainda. Conclua um treino e os músculos trabalhados aparecem aqui.')); return; }
    const lista = h('div', { class: 'card musc-lista' });
    for (const g of s.grupos) {
      const aberto = grupoAberto === g.grupo, pct = (v) => (s.maximo ? Math.min(100, (v / s.maximo) * 100) : 0);
      const barra = h('span', { class: 'musc-trilho' }, h('i', { class: 'musc-fatia', style: `width:${pct(g.series)}%` }),
        g.anterior > 0 ? h('i', { class: 'musc-ant', style: `left:calc(${pct(g.anterior)}% - 1px)` }) : null);
      lista.append(h('button', { type: 'button', class: 'musc-linha sec', 'data-grupo': g.grupo, 'aria-expanded': String(aberto),
        'aria-label': `${g.grupo}: ${MU.formatarSeriesGrupo(g.series)} séries esta semana, ${MU.formatarSeriesGrupo(g.anterior)} na semana passada. Toque para ver os exercícios.`,
        onclick: () => { grupoAberto = aberto ? null : g.grupo; desenhar(); } },
      h('span', { class: 'musc-nome' }, g.grupo), barra, h('b', { class: 'musc-val' }, MU.formatarSeriesGrupo(g.series))));
      if (aberto) lista.append(h('div', { class: 'musc-det', role: 'region', 'aria-label': 'Exercícios de ' + g.grupo },
        g.exercicios.length ? g.exercicios.map((x) => h('div', { class: 'linha' }, h('span', { class: 'cresce' }, x.nome), h('b', {}, `${MU.formatarSeriesGrupo(x.series)} ${x.series === 1 ? 'série' : 'séries'}`)))
          : h('div', { class: 'mudo' }, 'Nenhuma série esta semana.'),
        h('div', { class: 'mudo musc-nota' }, `Semana passada: ${MU.formatarSeriesGrupo(g.anterior)} séries. Série de apoio conta meia.`)));
    }
    caixa.append(lista, h('div', { class: 'musc-leg mudo' }, h('i', { class: 'musc-ant musc-ant-leg' }), 'Traço branco: semana passada. Toque num músculo para ver os exercícios.'));
  };
  desenhar();
  alvo.append(caixa);
}
function setaDif(sentido) {
  return sentido === 'igual' ? h('span', { class: 'dif-igual', 'aria-hidden': 'true' }, '=') : ico(sentido === 'subiu' ? 'cima' : 'baixo', 'dif-seta');
}
function blocoResumoMes(alvo) {
  const hoje = L.dataLocal(), lim = MU.limitesDeMeses(estado.historico, hoje);
  if (!mesResumo) mesResumo = { ...lim.max };
  const idx = (m) => m.ano * 12 + m.mes;
  if (idx(mesResumo) < idx(lim.min) || idx(mesResumo) > idx(lim.max)) mesResumo = { ...lim.max };
  const caixa = h('div', { class: 'resumo-mes', id: 'resumo-mes' });
  const desenhar = () => {
    const r = MU.resumoDoMes(estado.historico, mesResumo.ano, mesResumo.mes, hoje);
    const mudar = (d) => { mesResumo = L.somarMes(mesResumo.ano, mesResumo.mes, d); desenhar(); };
    const dado = (rot, m, texto, tipo) => h('div', { class: 'rm-dado' },
      h('div', { class: 'valor' }, texto),
      h('div', { class: 'mudo' }, rot),
      r.temAnterior ? h('div', { class: 'rm-dif ' + m.sentido, 'aria-label': m.sentido === 'igual' ? 'igual ao mês anterior' : `${m.sentido === 'subiu' ? 'a mais' : 'a menos'} que no mês anterior: ${MU.textoDif(Math.abs(m.dif), tipo).slice(1)}` },
        setaDif(m.sentido), h('span', {}, MU.textoDif(m.dif, tipo))) : null);
    caixa.replaceChildren(h('h2', {}, 'Resumo do mês'),
      h('div', { class: 'card' },
        h('div', { class: 'cal-cab' },
          h('button', { class: 'sec mini so-ico', id: 'mes-ant', 'aria-label': 'Mês anterior', disabled: idx(mesResumo) <= idx(lim.min), onclick: () => mudar(-1) }, ico('voltar')),
          h('div', { class: 'cal-mes', 'aria-live': 'polite' }, r.nome),
          h('button', { class: 'sec mini so-ico', id: 'mes-prox', 'aria-label': 'Próximo mês', disabled: idx(mesResumo) >= idx(lim.max), onclick: () => mudar(1) }, ico('seta'))),
        r.vazio ? h('div', { class: 'vazio-mes mudo' }, 'Nenhum treino neste mês.')
          : h('div', { class: 'rm-grade' },
            dado(r.treinos.valor === 1 ? 'treino' : 'treinos', r.treinos, String(r.treinos.valor)),
            dado('séries', r.series, MU.formatarSeriesGrupo(r.series.valor)),
            dado('volume', r.volume, MU.formatarVolumeMes(r.volume.valor), 'volume'),
            dado(r.recordes.valor === 1 ? 'recorde' : 'recordes', r.recordes, String(r.recordes.valor))),
        !r.vazio && r.temAnterior ? h('div', { class: 'mudo musc-nota' }, r.parcial ? 'Comparado com o mês anterior até o mesmo dia.' : 'Comparado com o mês anterior.') : null,
        r.vazio ? null : h('button', { class: 'sec', id: 'compartilhar-mes', style: 'width:100%;margin-top:12px', onclick: () => abrirImagemDoMes(r) }, ico('compartilhar'), 'Compartilhar o mês')));
  };
  desenhar();
  alvo.append(caixa);
}

// Retrospectiva: mostra a imagem pronta antes de compartilhar (o iPhone só aceita compartilhar logo depois do toque, então ela já precisa existir).
const abrirImagemDoMes = (r) => abrirImagem(ME.dadosImagemMes(estado.historico, r.ano, r.mes, estado.nome), 'Meu mês', `meutreino-${r.ano}-${String(r.mes + 1).padStart(2, '0')}.png`);
async function abrirImagem(d, titulo, arquivo) {
  const canvas = desenharImagemTreino(d);
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
  if (!blob) { avisar('Não consegui gerar a imagem.'); return; }
  const url = URL.createObjectURL(blob);
  montarFolha(titulo, [h('img', { src: url, class: 'previa-imagem', id: 'previa-mes', alt: `Imagem de ${d.dia}: ${d.numeros.map((n) => `${n.valor} ${n.rotulo.toLowerCase()}`).join(', ')}` })],
    h('button', { class: 'grande', id: 'enviar-mes', onclick: () => compartilharImagem(blob, arquivo, titulo + ' no treino') }, ico('compartilhar'), 'Compartilhar'));
}

// ---------- Análises (Sprint 24): #/analises ----------
// Um matiz só (laranja); número e texto sempre na cor do texto; tocar numa barra mostra os valores escritos.
let medidaSemanas = 'series', anoMapa = null;
function telaAnalises() {
  const hoje = L.dataLocal(), hist = estado.historico;
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/historico' }, ico('voltar'), 'Progresso')), h('h1', {}, 'Análises'));
  if (!hist.length) { tela.append(h('div', { class: 'vazio' }, 'Conclua um treino e as análises aparecem aqui.')); return; }
  tela.append(blocoSemanas(hist, hoje), blocoEquilibrio(hist, hoje), blocoAno(hist, hoje), blocoHabitos(hist));
}
/** Barras verticais em SVG. itens: [{ rotulo, valor, texto, destaque }]; aoTocar(i). O rótulo do eixo aparece só onde vem preenchido. */
function graficoBarras(itens, { nome, formato, sel = null, aoTocar = null, H = 170 }) {
  const W = 340, mx = 12, mt = 20, mb = 24, topo = AN.topoRedondo(Math.max(...itens.map((x) => x.valor))), passo = (W - 2 * mx) / itens.length, larg = Math.min(28, passo - 4), base = H - mb;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'graf barras-graf', role: 'group', 'aria-label': nome });
  svg.append(sv('line', { x1: 0, x2: W, y1: base, y2: base, class: 'g-grade' }));
  const maior = itens.reduce((m, x, i) => (x.valor > itens[m].valor ? i : m), 0);
  itens.forEach((x, i) => {
    const cx = mx + passo * (i + 0.5), alt = (base - mt) * (x.valor / topo), y = base - alt, r = Math.min(4, alt), e = cx - larg / 2;
    const g = sv('g', { class: 'b-item' + (x.destaque ? ' atual' : '') + (sel === i ? ' sel' : ''), ...(aoTocar ? { role: 'button', tabindex: 0 } : { role: 'img' }), 'aria-label': x.texto });
    if (alt > 0) g.append(sv('path', { d: `M${e} ${base}V${y + r}Q${e} ${y} ${e + r} ${y}H${e + larg - r}Q${e + larg} ${y} ${e + larg} ${y + r}V${base}z`, class: 'b-barra-v' }));
    if (x.valor > 0 && (i === maior || i === sel)) g.append(sv('text', { x: Math.min(W - 14, Math.max(14, cx)), y: y - 6, 'text-anchor': 'middle', class: 'b-valor' }, formato(x.valor)));
    if (x.rotulo) g.append(sv('text', { x: cx, y: H - 7, 'text-anchor': 'middle', class: 'gf-eixo' }, x.rotulo));
    if (aoTocar) { g.append(sv('rect', { x: mx + passo * i, y: 0, width: passo, height: H, fill: 'transparent' })); const t = () => aoTocar(i); g.addEventListener('click', t); g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); t(); } }); }
    svg.append(g);
  });
  return svg;
}
const semanaEscrita = (s) => `${L.dataCurta(s.ini)} a ${L.dataCurta(s.fim)}: ${s.treinos ? `${s.treinos} ${s.treinos === 1 ? 'treino' : 'treinos'}, ${s.series} séries, ${MU.formatarVolumeMes(s.volume)}` : 'sem treino'}`;
function blocoSemanas(hist, hoje) {
  const l = AN.ultimasSemanas(hist, hoje), caixa = h('section', { id: 'an-semanas' }); let sel = l.length - 1;
  const medidas = [['series', 'Séries', (v) => String(v)], ['volume', 'Volume', (v) => MU.formatarVolumeMes(v)], ['treinos', 'Treinos', (v) => String(v)]];
  const pintar = () => {
    const [, nome, fmt] = medidas.find((m) => m[0] === medidaSemanas);
    caixa.replaceChildren(h('h2', {}, 'Últimas 12 semanas'), h('div', { class: 'gf-periodo', role: 'group', 'aria-label': 'O que mostrar' }, medidas.map(([k, r]) => h('button', { class: 'sec' + (k === medidaSemanas ? ' on' : ''), 'aria-pressed': String(k === medidaSemanas), onclick: () => { medidaSemanas = k; pintar(); } }, r))),
      h('div', { class: 'graf-caixa' }, graficoBarras(l.map((s, i) => ({ valor: s[medidaSemanas], texto: semanaEscrita(s), destaque: s.atual, rotulo: i === l.length - 1 ? 'agora' : i % 3 === 0 ? L.dataCurta(s.ini) : '' })), { nome: `${nome} por semana`, formato: fmt, sel, aoTocar: (i) => { sel = i; pintar(); } })),
      h('p', { class: 'mudo centro graf-aviso', id: 'an-semana-sel', role: 'status' }, semanaEscrita(l[sel])));
  };
  pintar(); return caixa;
}
function blocoEquilibrio(hist, hoje) {
  const e = AN.equilibrio(hist, hoje, gruposMusc || { grupos: [], exercicios: {}, palavras: [] }), f = MU.formatarSeriesGrupo;
  return h('section', { id: 'an-equilibrio' }, h('h2', {}, 'Equilíbrio dos músculos'),
    e.vazio ? h('div', { class: 'card mudo' }, 'Aparece depois de uma semana completa de treinos.') : h('div', { class: 'card' },
      e.grupos.map((g) => h('div', { class: 'eq-linha', role: 'img', 'aria-label': `${g.grupo}: ${f(g.media)} séries por semana, antes ${f(g.antes)}` }, h('span', {}, g.grupo), h('span', { class: 'eq-trilho' }, h('i', { style: `width:${(g.media / e.maximo) * 100}%` }), g.antes ? h('u', { style: `left:${(g.antes / e.maximo) * 100}%` }) : null), h('b', {}, f(g.media))))),
    e.vazio ? null : h('p', { class: 'mudo eq-nota' }, `Séries por semana, na média das últimas 4 semanas completas. Traço branco: as 4 anteriores.${e.menos ? ` Menos treinado: ${e.menos}.` : ''}`));
}
function blocoAno(hist, hoje) {
  const anos = AN.anosComTreino(hist, hoje), caixa = h('section', { id: 'an-ano' });
  const pintar = () => {
    if (!anos.includes(anoMapa)) anoMapa = anos[anos.length - 1];
    const m = AN.mapaDoAno(hist, anoMapa, hoje), i = anos.indexOf(anoMapa), C = 12.6, mudar = (d) => { anoMapa = anos[i + d]; pintar(); };
    const faixa = (metade) => { const svg = sv('svg', { viewBox: `0 0 ${27 * C} ${7 * C + 16}`, class: 'mapa-ano', 'aria-hidden': 'true' });
      for (const x of metade.meses) svg.append(sv('text', { x: x.coluna * C, y: 10, class: 'gf-eixo' }, L.MESES[x.mes].slice(0, 3)));
      metade.colunas.forEach((col, c) => col.forEach((d, k) => { if (d) svg.append(sv('rect', { x: c * C, y: 16 + k * C, width: C - 2, height: C - 2, rx: 2.5, class: d.futuro ? 'n-futuro' : 'n' + d.nivel })); })); return svg; };
    caixa.replaceChildren(h('h2', {}, 'Mapa do ano'), h('div', { class: 'card' }, h('div', { class: 'cal-cab' }, h('button', { class: 'sec mini so-ico', 'aria-label': 'Ano anterior', disabled: i === 0, onclick: () => mudar(-1) }, ico('voltar')), h('div', { class: 'cal-mes', 'aria-live': 'polite' }, String(anoMapa)),
      h('button', { class: 'sec mini so-ico', 'aria-label': 'Próximo ano', disabled: i === anos.length - 1, onclick: () => mudar(1) }, ico('seta'))),
      h('p', { class: 'centro', id: 'an-dias' }, m.dias === 1 ? '1 dia treinado' : `${m.dias} dias treinados`), ...m.metades.map(faixa),
      h('div', { class: 'mapa-escala mudo', 'aria-hidden': 'true' }, 'leve', ...[1, 2, 3, 4].map((n) => h('i', { class: 'n' + n })), 'pesado'),
      m.dias ? h('button', { class: 'sec', id: 'compartilhar-ano', style: 'width:100%;margin-top:12px', onclick: () => abrirImagem(AN.dadosImagemAno(hist, anoMapa, estado.nome), 'Meu ano', `meutreino-${anoMapa}.png`) }, ico('compartilhar'), 'Compartilhar o ano') : null));
  };
  pintar(); return caixa;
}
function blocoHabitos(hist) {
  const x = AN.habitos(hist), ordem = [1, 2, 3, 4, 5, 6, 0], dado = (rot, val) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot));
  return h('section', { id: 'an-habitos' }, h('h2', {}, 'Seus hábitos'),
    h('div', { class: 'graf-caixa' }, graficoBarras(ordem.map((d) => ({ valor: x.porDia[d], rotulo: L.DIAS_CURTOS[d], texto: `${L.DIAS[d]}: ${x.porDia[d]} ${x.porDia[d] === 1 ? 'treino' : 'treinos'}` })), { nome: 'Treinos por dia da semana', formato: String, H: 150 })),
    h('div', { class: 'dados tres' }, dado('Dia preferido', x.preferido || '—'), dado('Duração comum', L.formatarDuracao(x.duracao)), dado('Horário', x.turno || '—')));
}

// ---------- Histórico ----------
function telaHistorico(alvo = tela) {
  blocoMusculos(alvo); blocoResumoMes(alvo);
  alvo.append(h('a', { class: 'btn sec grande', id: 'adicionar-passado', style: 'margin-bottom:12px', href: '#/treino-passado' }, '+ Adicionar treino passado'));
  if (!estado.historico.length) { alvo.append(h('div', { class: 'vazio' }, 'Nada por aqui ainda. Conclua um treino para ele aparecer.')); return; }
  // lista longa: abre os 20 mais recentes e cresce sob demanda; com 10 treinos ou mais aparece a busca. A busca e o tamanho continuam ao voltar de um treino.
  const lista = h('div', { id: 'lista-historico' }), mais = h('div', {}), todos = L.historicoOrdenado(estado.historico);
  const campo = todos.length >= 10 ? h('input', { id: 'busca-historico', type: 'search', autocomplete: 'off', placeholder: 'Buscar exercício, dia, mês ou nota', 'aria-label': 'Buscar no histórico', value: buscaHistorico,
    oninput: (e) => { buscaHistorico = e.target.value; quantosHistorico = PAGINA_HISTORICO; pintar(); } }) : null;
  if (!campo) buscaHistorico = '';
  const pintar = () => {
    const achados = L.buscarHistorico(todos, buscaHistorico);
    lista.replaceChildren(...(achados.length ? achados.slice(0, quantosHistorico).map(cartaoDoHistorico) : [h('div', { class: 'vazio' }, 'Nenhum treino encontrado.')]));
    const resto = achados.length - quantosHistorico;
    mais.replaceChildren(...(resto > 0 ? [h('button', { class: 'sec grande', id: 'mais-historico', onclick: () => { quantosHistorico += PAGINA_HISTORICO; pintar(); } }, `Mostrar mais (${resto})`)] : []));
  };
  pintar();
  alvo.append(...[campo, lista, mais].filter(Boolean));
}
const PAGINA_HISTORICO = 20;
let quantosHistorico = PAGINA_HISTORICO, buscaHistorico = '';
function cartaoDoHistorico(reg) {
  return h('div', { class: 'card' },
      h('div', { class: 'linha' }, h('a', { class: 'cresce reg-link', href: '#/resumo/' + encodeURIComponent(reg.id), 'aria-label': 'Ver resumo de ' + reg.treinoNome, onclick: () => { resumoVoltar = '#/historico'; guardarRolagem(); } },
          h('div', { class: 'nome' }, reg.treinoNome), h('div', { class: 'mudo' }, dataBonita(reg.data))),
        h('button', { class: 'sec perigo mini', 'aria-label': 'Excluir registro', onclick: async () => {
          if (!(await confirmarFolha('Excluir este treino?', 'Ele sai do histórico, dos recordes e dos gráficos.', 'Excluir', true))) return;
          estado.historico = L.removerRegistro(estado.historico, reg.id); salvar(); redesenhar(); avisarDesfazer('Treino apagado.', desfazerTreino(reg)); } }, ico('lixo'))),
      reg.nota ? h('p', { class: 'reg-nota' }, reg.nota) : null,
      h('div', { class: 'reg-exs' }, reg.exercicios.map(linhaDoHistorico)));
}
// Um exercício do treino no Histórico: toca e abre a evolução dele. Sem carga nem tempo registrado não há o que mostrar, então fica só o texto.
// tocavel = false: só o texto (no resumo, para o "voltar" não se perder).
function linhaDoHistorico(e, tocavel = true) {
  const corpo = h('span', { class: 'cresce' }, h('b', {}, e.nome), h('small', {}, L.textoDoRegistro(e)), !tocavel && e.nota ? h('small', { class: 'nota-ex' }, e.nota) : null);
  if (!tocavel || (L.valorDoRegistro(e) === null && L.repsSemCarga(e) === null)) return h('div', { class: 'reg-ex' }, corpo);
  return h('a', { class: 'reg-ex', href: '#/evolucao/' + encodeURIComponent(e.nome), 'aria-label': `Ver evolução de ${e.nome}`, onclick: () => { guardarRolagem(); detalheDoHistorico = true; } }, corpo, ico('seta'));
}

// ---------- Editar treino, treino passado e peso (0.13.0) ----------
const campoData = (valor, id) => h('input', { type: 'date', id, value: valor, max: L.dataLocal(), min: '2000-01-01', 'aria-label': 'Data do treino', class: 'campo-data' });
const opcoesSeries = (total, atual) => {
  const s = h('select', { class: 'sel-fino' }, Array.from({ length: total + 1 }, (_, n) => h('option', { value: String(n) }, n === 1 ? '1 série' : `${n} séries`)));
  s.value = String(atual); return s;
};
const seletorCarga = (atual) => {
  const c = h('select', { class: 'sel-fino' }, h('option', { value: '' }, '— kg'), L.opcoesCarga(typeof atual === 'number' ? atual : null).map((v) => h('option', { value: String(v) }, `${L.numeroParaCampo(v)}\u00a0kg`)));
  c.value = typeof atual === 'number' ? String(Math.round(atual * 100) / 100) : ''; return c;
};
const seletorReps = (atual) => {
  const c = h('select', { class: 'sel-fino' }, h('option', { value: '0' }, '— reps'), L.opcoesReps(atual).map((n) => h('option', { value: String(n) }, n === 1 ? '1 rep' : `${n} reps`)));
  c.value = String(atual || 0); return c;
};
/** Uma série: rótulo, carga × repetições. aoMudar recebe { carga, reps } a cada troca. */
function linhaSerie(rotulo, s, aoMudar) {
  const carga = seletorCarga(s.carga), reps = seletorReps(s.reps);
  carga.setAttribute('aria-label', `Carga em kg: ${rotulo}`); reps.setAttribute('aria-label', `Repetições: ${rotulo}`);
  const mudou = () => aoMudar({ carga: L.lerCarga(carga.value), reps: Number(reps.value) });
  carga.addEventListener('change', mudou); reps.addEventListener('change', mudou);
  return h('div', { class: 'linha-serie' }, h('span', { class: 'mudo' }, rotulo), carga, h('span', { class: 'mudo', 'aria-hidden': 'true' }, '×'), reps);
}
// uma linha por exercício: séries feitas e, nos de repetição, a carga e (recolhido) série por série. `detalhe` = { series: [{ carga, reps }], tem: o registro já guarda porSerie }
function linhaExercicioEdicao(nome, total, feitas, carga, tempo, i, detalhe) {
  const series = opcoesSeries(total, feitas); series.id = 'series-' + i; series.setAttribute('aria-label', `Séries feitas: ${nome}`);
  let cargaEl = null;
  if (!tempo) { cargaEl = seletorCarga(carga); cargaEl.id = 'carga-' + i; cargaEl.setAttribute('aria-label', `Carga em kg: ${nome}`); }
  let porSerie = null, mexeu = !!detalhe?.tem, lista = detalhe?.series || [];
  if (cargaEl) {
    const caixa = h('div', { class: 'linhas-serie' });
    porSerie = h('details', { class: 'por-serie', id: 'por-serie-' + i }, h('summary', {}, 'Série por série', ico('seta')), caixa);
    const mostrarMaior = () => { // a carga geral mostra a maior; se ela não estiver na lista (ex.: 42,5), entra
      const maior = lista.reduce((m, s) => (s.carga !== null && (m === null || s.carga > m) ? s.carga : m), null), v = maior === null ? '' : String(Math.round(maior * 100) / 100);
      if (![...cargaEl.options].some((o) => o.value === v)) cargaEl.append(h('option', { value: v }, `${L.numeroParaCampo(maior)}\u00a0kg`));
      cargaEl.value = v;
    };
    const pintar = () => {
      porSerie.hidden = !lista.length;
      caixa.replaceChildren(...lista.map((s, k) => linhaSerie(`Série ${k + 1}`, s, (v) => { lista[k] = v; mexeu = true; mostrarMaior(); })));
      caixa.querySelectorAll('select').forEach((s) => s.setAttribute('aria-label', `${s.getAttribute('aria-label')} de ${nome}`));
    };
    series.addEventListener('change', () => { lista = L.ajustarTamanho(lista.length ? lista : detalhe?.series || [], Number(series.value)); pintar(); });
    cargaEl.addEventListener('change', () => { lista = lista.map((s) => ({ ...s, carga: L.lerCarga(cargaEl.value) })); pintar(); });
    pintar();
  }
  const valores = () => ({ seriesFeitas: series.value, ...(cargaEl ? { carga: cargaEl.value } : {}), ...(cargaEl && mexeu && lista.length ? { porSerie: lista } : {}) });
  return { valores, no: h('div', { class: 'card ex-edicao' }, h('div', { class: 'nome' }, nome),
    h('div', { class: 'grade ex-edicao-campos' }, h('div', {}, h('label', { for: 'series-' + i }, `Séries feitas (de ${total})`), series),
      cargaEl ? h('div', {}, h('label', { for: 'carga-' + i }, 'Carga (kg)'), cargaEl) : h('div', {}, h('label', {}, 'Tempo'), h('div', { class: 'mudo', style: 'min-height:44px;display:flex;align-items:center' }, `${tempo} s por série`))), porSerie) };
}
function telaEditar(r) {
  const reg = estado.historico.find((x) => x.id === r[1]);
  if (!reg) { irSemHistorico(['historico']); return; }
  const voltar = () => { resumoVoltar = origemEdicao || '#/historico'; };
  const data = campoData(reg.data, 'data-treino'), erro = h('div', { class: 'erro', role: 'alert', id: 'erro-edicao' });
  const linhas = reg.exercicios.map((e, i) => linhaExercicioEdicao(e.nome, e.seriesTotal || e.seriesFeitas, e.seriesFeitas, e.carga ?? null, e.tipo === 'tempo' ? (e.tempo ?? L.TEMPO_PADRAO) : null, i, { series: L.seriesDoExercicio(e), tem: Array.isArray(e.porSerie) && e.porSerie.length > 0 }));
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/resumo/' + encodeURIComponent(reg.id), onclick: voltar }, ico('voltar'), 'Cancelar')),
    h('h1', { class: 'h1-menor' }, 'Editar treino'), h('p', { class: 'sub' }, reg.treinoNome),
    h('label', { for: 'data-treino' }, 'Data do treino'), data,
    h('h2', {}, 'Exercícios'), ...linhas.map((l) => l.no),
    h('div', { class: 'mudo' }, 'Com 0 séries, o exercício sai deste treino. Volume, recordes e gráficos se recalculam.'), erro,
    h('button', { class: 'grande', id: 'salvar-edicao', style: 'margin-top:14px', onclick: () => {
      try {
        const novo = L.editarRegistro(reg, { data: data.value, exercicios: linhas.map((l) => l.valores()) });
        estado.historico = L.substituirRegistro(estado.historico, reg.id, novo); salvar(); avisar('Treino atualizado.'); voltar(); irSemHistorico(['resumo', reg.id]);
      } catch (e) { erro.textContent = e.message; }
    } }, 'Salvar alterações'),
    h('button', { class: 'perigo grande', id: 'apagar-na-edicao', style: 'margin-top:10px', onclick: () => apagarRegistro(reg) }, ico('lixo'), 'Apagar treino'));
}
function telaTreinoPassado() {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/historico' }, ico('voltar'), 'Cancelar')),
    h('h1', { class: 'h1-menor' }, 'Adicionar treino passado'), h('p', { class: 'sub' }, 'Para um treino que você fez e esqueceu de marcar. Entra no histórico na data escolhida.'));
  if (!estado.treinos.length) { tela.append(h('div', { class: 'vazio' }, 'Cadastre ao menos um dia de treino em Fichas.')); return; }
  const dia = h('select', { id: 'dia-passado', class: 'sel-fino', 'aria-label': 'Dia da ficha' }, estado.treinos.map((t) => h('option', { value: t.id }, t.nome)));
  const data = campoData(L.dataLocal(), 'data-passado'), lista = h('div', { id: 'lista-passado' }), erro = h('div', { class: 'erro', role: 'alert', id: 'erro-passado' });
  let linhas = [];
  const montar = () => {
    const t = L.acharTreino(estado, dia.value);
    linhas = t.exercicios.map((e, i) => { const total = Math.max(1, parseInt(e.series, 10) || 1); return { e, ...linhaExercicioEdicao(e.nome, total, total, e.carga ?? null, L.ehTempo(e) ? (e.tempo ?? L.TEMPO_PADRAO) : null, i, { series: L.ajustarTamanho([{ carga: e.carga ?? null, reps: L.repsDeCima(e.reps) }], total), tem: false }) }; });
    lista.replaceChildren(...linhas.map((l) => l.no));
  };
  dia.addEventListener('change', montar); montar();
  tela.append(h('label', { for: 'dia-passado' }, 'Dia da ficha'), dia, h('label', { for: 'data-passado' }, 'Data em que treinou'), data,
    h('h2', {}, 'O que você fez'), lista, h('div', { class: 'mudo' }, 'Já vem com todas as séries marcadas e a carga da ficha. Ajuste o que foi diferente; com 0 séries o exercício fica de fora.'), erro,
    h('button', { class: 'grande', id: 'salvar-passado', style: 'margin-top:14px', onclick: () => {
      try {
        const reg = L.registroPassado(L.acharTreino(estado, dia.value), { data: data.value, marcas: linhas.map((l) => ({ exId: l.e.id, ...l.valores() })) });
        estado.historico = L.historicoOrdenado([reg, ...estado.historico]); salvar(); avisar('Treino adicionado ao histórico.'); resumoVoltar = '#/historico'; irSemHistorico(['resumo', reg.id]);
      } catch (e) { erro.textContent = e.message; }
    } }, 'Adicionar ao histórico'));
}
function telaPeso() {
  const lista = L.normalizarPeso(estado.peso);
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/evolucao' }, ico('voltar'), 'Evolução')), h('h1', {}, 'Peso corporal'),
    h('p', { class: 'sub' }, 'Opcional. Data e peso, só neste aparelho; entra no backup.'));
  if (lista.length) {
    const d = L.dadosGraficoPeso(lista);
    tela.append(h('div', { class: 'graf-caixa' }, grafico(d)),
      h('p', { class: 'mudo centro graf-aviso' }, lista.length === 1 ? 'Registre de novo para ver a evolução.' : 'Toque num ponto para ver a data e o peso.'));
    const dado = (rot, val) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot));
    tela.append(h('div', { class: 'dados' }, dado('Peso atual', L.formatarCarga(d.atual)), dado('Desde o início', lista.length > 1 ? L.formatarVariacao(d.variacao) : '—')));
  }
  const data = campoData(L.dataLocal(), 'data-peso'); data.setAttribute('aria-label', 'Data do peso');
  const kg = h('select', { id: 'kg-peso', class: 'sel-fino', 'aria-label': 'Peso em kg' }, L.opcoesPeso(lista.length ? lista[lista.length - 1].kg : 70).map((v) => h('option', { value: String(v) }, `${L.numeroParaCampo(v)}\u00a0kg`)));
  kg.value = String(lista.length ? lista[lista.length - 1].kg : 70);
  const erro = h('div', { class: 'erro', role: 'alert' });
  tela.append(h('h2', {}, 'Registrar peso'), h('label', { for: 'data-peso' }, 'Data'), data, h('label', { for: 'kg-peso' }, 'Peso'), kg, erro,
    h('button', { class: 'grande', id: 'registrar-peso', style: 'margin-top:14px', onclick: () => {
      try { estado.peso = L.registrarPeso(estado.peso || [], { data: data.value, kg: kg.value }); salvar(); avisar('Peso registrado.'); redesenhar(); } catch (e) { erro.textContent = e.message; }
    } }, 'Registrar peso'));
  if (lista.length) {
    tela.append(h('h2', {}, 'Registros'));
    [...lista].reverse().forEach((p) => tela.append(h('div', { class: 'card linha' }, h('div', { class: 'cresce' }, dataBonita(p.data)), h('b', {}, L.formatarCarga(p.kg)),
      h('button', { class: 'sec perigo mini', 'aria-label': `Apagar o peso de ${L.dataCompleta(p.data)}`, onclick: async () => {
        if (!(await confirmarFolha('Apagar este peso?', `O registro de ${L.dataCompleta(p.data)} (${L.formatarCarga(p.kg)}) sai do app.`, 'Apagar', true))) return;
        estado.peso = L.removerPeso(estado.peso, p.id); salvar(); redesenhar(); } }, ico('lixo')))));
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
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'graf', role: 'img', 'aria-label': dados.rotuloGrafico || 'Gráfico da carga ao longo do tempo' });
  svg.append(sv('defs', {}), sv('text', { x: 4, y: 11, class: 'g-eixo' }, dados.tipo === 'tempo' ? 's' : dados.tipo === 'soma-reps' ? 'reps' : 'kg'));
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
    const alvo = sv('circle', { cx, cy, r: 16, class: 'g-alvo', tabindex: 0, role: 'button', 'aria-label': `${L.dataCompleta(p.data)}: ${L.formatarValor(p.carga, dados.tipo)}` });
    const abrir = (ev) => {
      ev.stopPropagation();
      if (aberto === i) { fechar(); return; }
      fechar(); aberto = i; marcas[i].classList.add('sel');
      t1.textContent = L.dataCompleta(p.data) + (p.recorde ? ' · recorde' : ''); t2.textContent = L.formatarValor(p.carga, dados.tipo);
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
// Detalhe com força estimada (Epley): gráfico por período, melhores marcas e últimos treinos. Exercício por tempo ou sem estimativa usa a tela de baixo.
let periodoForca = 'tudo';
function graficoForca(d) {
  const W = 340, H = 240, ml = 46, mr = 16, mt = 22, mb = 38, { escala, pontos, rotulos } = d;
  const x = (f) => ml + f * (W - ml - mr), y = (v) => mt + (H - mt - mb) * (1 - (v - escala.min) / (escala.max - escala.min));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'graf gf', id: 'graf-forca', role: 'img', 'aria-label': 'Gráfico da força estimada ao longo do tempo' });
  svg.append(sv('text', { x: 4, y: 14, class: 'gf-eixo' }, 'kg'));
  for (const v of escala.ticks) svg.append(sv('line', { x1: ml, x2: W - mr, y1: y(v), y2: y(v), class: 'g-grade' }), sv('text', { x: ml - 6, y: y(v) + 5, 'text-anchor': 'end', class: 'gf-eixo' }, L.numeroBR(v)));
  for (const r of rotulos) svg.append(sv('text', { x: x(r.frac), y: H - 12, 'text-anchor': r.frac === 0 ? 'start' : r.frac === 1 ? 'end' : 'middle', class: 'gf-eixo' }, L.dataCurta(r.data)));
  const xy = pontos.map((p) => [x(p.x), y(p.forca)]);
  if (xy.length > 1) svg.append(sv('polyline', { points: xy.map((q) => q.join(',')).join(' '), class: 'g-linha' }));
  const dica = sv('text', { class: 'gf-dica', 'text-anchor': 'middle', visibility: 'hidden' });
  pontos.forEach((p, i) => {
    svg.append(sv('circle', { cx: xy[i][0], cy: xy[i][1], r: 5, class: 'g-ponto' }));
    const alvo = sv('circle', { cx: xy[i][0], cy: xy[i][1], r: 18, class: 'g-alvo', tabindex: 0, role: 'button', 'aria-label': `${L.dataCompleta(p.data)}: ${FO.formatarKg(p.forca)}` });
    const abrir = (ev) => { ev.stopPropagation(); dica.textContent = `${L.dataCurta(p.data)} · ${FO.formatarKg(p.forca)}`; dica.setAttribute('x', Math.min(Math.max(xy[i][0], 70), W - 70)); dica.setAttribute('y', Math.max(xy[i][1] - 12, 16)); dica.setAttribute('visibility', 'visible'); };
    alvo.addEventListener('click', abrir); alvo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') abrir(ev); });
    svg.append(alvo);
  });
  svg.append(dica); svg.addEventListener('click', () => dica.setAttribute('visibility', 'hidden'));
  return svg;
}
function telaDetalheForca(nome) {
  const d = FO.detalheExercicio(estado.historico, nome, periodoForca, L.dataLocal());
  const explica = h('p', { class: 'card mudo gf-explica', id: 'explica-forca', hidden: true, role: 'note' }, FO.TEXTO_FORCA);
  const botInfo = h('button', { class: 'sec gf-info', id: 'info-forca', 'aria-label': 'O que é a força estimada?', 'aria-expanded': 'false', onclick: () => { explica.hidden = !explica.hidden; botInfo.setAttribute('aria-expanded', String(!explica.hidden)); } }, ico('info'));
  const atual = d.pontos.length ? d.pontos[d.pontos.length - 1].forca : null;
  tela.append(h('div', { class: 'topo' }, voltarDoDetalhe()), h('h1', { class: 'h1-menor' }, nome),
    h('div', { class: 'gf-cab' }, h('div', { class: 'cresce gf-valor', id: 'forca-atual' }, atual !== null ? FO.textoForca(atual) : 'Força estimada: —'), botInfo), explica,
    h('div', { class: 'gf-periodo', role: 'group', 'aria-label': 'Período do gráfico' }, [['1m', '1 mês'], ['3m', '3 meses'], ['tudo', 'Tudo']].map(([k, r]) =>
      h('button', { class: 'sec' + (periodoForca === k ? ' on' : ''), 'aria-pressed': String(periodoForca === k), onclick: () => { periodoForca = k; redesenhar(); } }, r))));
  tela.append(d.pontos.length ? h('div', { class: 'graf-caixa' }, graficoForca(d)) : h('div', { class: 'vazio' }, 'Nenhum treino neste período. Escolha "Tudo".'));
  if (d.pontos.length) tela.append(h('p', { class: 'mudo centro graf-aviso' }, d.pontos.length === 1 ? 'Treine mais vezes para ver a evolução.' : 'Toque num ponto para ver a data e a força.'));
  tela.append(...blocoMetaCarga(nome));
  const dado = (rot, m, fmt) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, m ? fmt(m.valor) : '—'), h('div', { class: 'mudo' }, rot), m ? h('div', { class: 'mudo pequeno' }, L.dataCurta(m.data)) : null);
  tela.append(h('h2', {}, 'Melhores marcas'), h('div', { class: 'dados tres', id: 'marcas' }, dado('Carga', d.marcas.carga, FO.formatarKg), dado('Força estimada', d.marcas.forca, FO.formatarKg), dado('Volume num treino', d.marcas.volume, L.formatarVolume)));
  tela.append(h('h2', {}, 'Últimos treinos'), ...d.ultimos.map((t) => h('div', { class: 'card gf-treino' },
    h('div', { class: 'linha' }, h('div', { class: 'cresce' }, dataBonita(t.data)), t.forca !== null ? h('b', {}, FO.formatarKg(t.forca)) : null),
    h('div', { class: 'mudo' }, t.texto), t.nota ? h('div', { class: 'mudo pequeno' }, t.nota) : null)));
}
// Meta de carga do exercício (opcional): barra até a meta, ou o botão para definir. Embaixo, um toque se a carga está parada.
function blocoMetaCarga(nome) {
  const s = ME.situacaoDaMeta(estado.historico, nome, estado.metas), parado = s?.batida ? 0 : ME.treinosParado(estado.historico, nome, L.dataLocal());
  return [s ? h('button', { class: 'card nota-treino meta-carga', id: 'meta-carga', type: 'button', 'aria-label': `Mudar a meta de ${nome}`, onclick: () => abrirMetaCarga(nome) },
      h('span', { class: 'cresce' }, h('small', {}, s.batida ? ME.textoMetaBatida(s) : 'Meta de carga'), h('span', {}, h('b', {}, L.formatarCarga(s.meta)), s.batida ? ' — que tal uma nova?' : ` · faltam ${L.formatarCarga(s.falta)}`), barra(s.fracao, 1, 'meta-' + nome)), ico('lapis'))
    : h('button', { class: 'sec grande', id: 'definir-meta', style: 'margin-top:4px', onclick: () => abrirMetaCarga(nome) }, 'Definir meta de carga'),
  parado ? h('p', { class: 'mudo parado', id: 'carga-parada' }, `Sem subir há ${parado} treinos. Tente uma repetição a mais em cada série antes de pôr mais peso.`) : null].filter(Boolean);
}
function abrirMetaCarga(nome) {
  const s = ME.situacaoDaMeta(estado.historico, nome, estado.metas), maior = FO.treinosDoExercicio(estado.historico, nome).reduce((m, t) => Math.max(m, t.carga), 0);
  const sel = seletorCarga(s && !s.batida ? s.meta : Math.min(L.CARGA_MAX, Math.max(Math.floor(maior) + 1, Math.round(maior * 1.1)))); sel.id = 'sel-meta'; sel.setAttribute('aria-label', 'Meta de carga em kg');
  const gravar = (kg, msg) => { const m = ME.definirMeta(estado.metas, nome, kg); if (Object.keys(m).length) estado.metas = m; else delete estado.metas; salvar(); fecharFolha(); redesenhar(); avisar(msg); };
  montarFolha('Meta de carga', [h('p', { class: 'mudo' }, `${nome}. Sua maior carga até hoje: ${maior ? L.formatarCarga(maior) : '—'}.`), h('label', { for: 'sel-meta' }, 'Quero chegar a'), sel,
    s ? h('button', { class: 'sec', id: 'tirar-meta', style: 'margin-top:14px;width:100%', onclick: () => gravar(null, 'Meta tirada.') }, 'Tirar a meta') : null].filter(Boolean),
  h('button', { class: 'grande', id: 'salvar-meta', onclick: () => { const kg = L.lerCarga(sel.value); if (!kg) { avisar('Escolha a carga.'); return; } gravar(kg, 'Meta salva.'); } }, 'Salvar meta'));
}
const voltarDoDetalhe = () => (detalheDoHistorico ? h('a', { class: 'btn sec mini', href: '#/historico' }, ico('voltar'), 'Histórico') : h('a', { class: 'btn sec mini', href: '#/evolucao' }, ico('voltar'), 'Evolução'));
function telaEvolucaoExercicio(nome) {
  if (FO.treinosDoExercicio(estado.historico, nome).some((t) => t.forca !== null)) return telaDetalheForca(nome);
  const comCarga = L.dadosGrafico(estado.historico, nome), d = comCarga.pontos.length ? comCarga : L.dadosGraficoReps(estado.historico, nome); // sem carga: evolui em repetições
  tela.append(h('div', { class: 'topo' }, voltarDoDetalhe()), h('h1', { class: 'h1-menor' }, nome));
  if (!d.pontos.length) { tela.append(h('div', { class: 'vazio' }, 'Sem cargas registradas para este exercício.')); return; }
  tela.append(h('div', { class: 'graf-caixa' }, grafico(d)));
  if (d.pontos.length === 1) tela.append(h('p', { class: 'mudo centro graf-aviso' }, 'Treine mais vezes para ver a evolução'));
  else tela.append(h('p', { class: 'mudo centro graf-aviso' }, d.tipo === 'soma-reps' ? 'Repetições somadas em cada treino. Toque num ponto para ver.' : 'Toque num ponto para ver a data e a carga.'));
  const dado = (rot, val, sub) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot), sub ? h('div', { class: 'mudo pequeno' }, sub) : null);
  tela.append(h('div', { class: 'dados tres' }, dado(d.tipo === 'tempo' ? 'Tempo atual' : d.tipo === 'soma-reps' ? 'Último treino' : 'Carga atual', L.formatarValor(d.atual, d.tipo)),
    dado('Recorde', L.formatarValor(d.recorde.carga, d.tipo), L.dataCurta(d.recorde.data)),
    dado('Desde o início', d.pontos.length > 1 ? L.formatarVariacao(d.variacao, d.tipo) : '—')));
  tela.append(h('h2', {}, 'Registros'));
  [...d.pontos].reverse().forEach((p) => tela.append(h('div', { class: 'card linha' }, h('div', { class: 'cresce' }, dataBonita(p.data)), h('b', {}, L.formatarValor(p.carga, d.tipo)))));
}
function telaEvolucao(r, alvo = tela, comRecordes = false) {
  if (r[1]) return telaEvolucaoExercicio(r[1]);
  const pesoAtual = estado.peso?.length ? L.formatarCarga(estado.peso[estado.peso.length - 1].kg) : null;
  alvo.append(h('a', { class: 'card linha', id: 'link-peso', href: '#/peso' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, 'Peso corporal'), h('div', { class: 'mudo' }, pesoAtual ? `Último registro: ${pesoAtual}` : 'Opcional. Fica só neste aparelho.')), ico('seta')));
  if (comRecordes) blocoRecordes(alvo);
  const lista = L.exerciciosNoHistorico(estado.historico), semCarga = L.exerciciosSemCarga(estado.historico);
  if (!lista.length && !semCarga.length) { alvo.append(h('div', { class: 'vazio' }, 'Conclua treinos anotando a carga para ver o gráfico aqui.')); return; }
  for (const it of lista) {
    const ev = L.evolucao(estado.historico, it.nome);
    alvo.append(h('a', { class: 'card linha', href: '#/evolucao/' + encodeURIComponent(it.nome) },
      h('div', { class: 'cresce' }, h('div', { class: 'nome' }, it.nome), h('div', { class: 'mudo' }, `${it.n} registro${it.n > 1 ? 's' : ''}${estado.metas?.[it.nome] ? ` · meta ${L.formatarCarga(estado.metas[it.nome])}` : ''}`)), h('b', {}, L.formatarValor(ev.ultimo, ev.tipo)), ico('seta')));
  }
  for (const it of semCarga) alvo.append(h('a', { class: 'card linha', href: '#/evolucao/' + encodeURIComponent(it.nome) }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, it.nome), h('div', { class: 'mudo' }, `${it.n} ${it.n === 1 ? 'treino' : 'treinos'} · sem carga`)), h('b', {}, `${it.ultimo} reps`), ico('seta')));
}

// ---------- Recordes ----------
function linhaRecorde(x) {
  return h('a', { class: 'card linha', href: '#/evolucao/' + encodeURIComponent(x.nome) },
    h('div', { class: 'cresce' }, h('div', { class: 'nome' }, x.nome), h('div', { class: 'mudo' }, `${L.dataCurta(x.data)} · antes: ${L.formatarValor(x.anterior, x.tipo)}`)), h('span', { class: 'chip' }, L.formatarValor(x.carga, x.tipo)));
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
  const pl = CQ.placarConquistas(CQ.conquistas(estado.historico, CQ.contextoConquistas(estado)));
  tela.append(h('h1', {}, 'Progresso'), h('a', { class: 'card linha cq-entrada', id: 'abrir-conquistas', href: '#/conquistas' }, h('span', { class: 'musculo' }, ico('trofeu')),
    h('div', { class: 'cresce' }, h('div', { class: 'nome' }, 'Conquistas'), h('div', { class: 'mudo' }, `${pl.ganhas} de ${pl.total} conquistadas`)), ico('seta')),
    estado.historico.length ? h('a', { class: 'card linha cq-entrada', id: 'abrir-analises', href: '#/analises' }, h('span', { class: 'musculo' }, ico('barras')), h('div', { class: 'cresce' }, h('div', { class: 'nome' }, 'Análises'), h('div', { class: 'mudo' }, 'Semanas, músculos, ano e hábitos')), ico('seta')) : null, seg, corpo);
  mostrar(L.rotaProgresso(r[0], opcaoProgresso).opcao, false);
}

// ---------- Conquistas ----------
function cartaoNovaConquista(c) {
  return h('a', { class: 'card nova-conquista', href: '#/conquistas/' + encodeURIComponent(c.id), role: 'status' },
    h('span', { class: 'cq-badge ganha' }, ico(c.icone)),
    h('div', { class: 'cresce' }, h('div', { class: 'etiqueta' }, 'Nova conquista'), h('div', { class: 'nome' }, c.titulo), h('div', { class: 'mudo' }, c.descricao)), ico('seta'));
}
function telaConquistas(r) {
  const lista = CQ.conquistas(estado.historico, CQ.contextoConquistas(estado));
  const topo = h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: r[1] ? '#/conquistas' : '#/progresso' }, ico('voltar'), r[1] ? 'Conquistas' : 'Progresso'));
  if (r[1]) {
    const c = lista.find((x) => x.id === r[1]);
    if (!c) { irSemHistorico(['conquistas']); return; }
    tela.append(topo, h('div', { class: 'cq-detalhe' + (c.conquistada ? ' ganha' : ''), id: 'cq-detalhe' },
      h('span', { class: 'cq-badge grande' + (c.conquistada ? ' ganha' : '') }, ico(c.conquistada ? c.icone : 'cadeado')),
      h('h1', { class: 'centro' }, c.titulo), h('p', { class: 'sub centro' }, c.grupo),
      h('p', { class: 'centro' }, c.descricao),
      c.conquistada ? h('div', { class: 'chip', style: 'align-self:center' }, 'Conquistada em ' + CQ.textoDataConquista(c))
        : h('div', { class: 'card cq-prog' }, barra(Math.round(c.fracao * 100), 100, 'cq-' + c.id), h('div', { class: 'mudo', style: 'margin-top:8px' }, c.faltam[0].toUpperCase() + c.faltam.slice(1)))));
    return;
  }
  const pl = CQ.placarConquistas(lista);
  tela.append(topo, h('h1', {}, 'Conquistas'), h('p', { class: 'sub', id: 'cq-placar' }, `${pl.ganhas} de ${pl.total} conquistadas`));
  for (const g of [...new Set(lista.map((c) => c.grupo))]) {
    tela.append(h('h2', { class: 'mais-sec' }, g), h('div', { class: 'cq-grade' }, lista.filter((c) => c.grupo === g).map((c) =>
      h('a', { class: 'cq-item' + (c.conquistada ? ' ganha' : ''), href: '#/conquistas/' + encodeURIComponent(c.id), 'aria-label': `${c.titulo}, ${c.conquistada ? 'conquistada' : 'bloqueada, ' + c.faltam}` },
        h('span', { class: 'cq-badge' + (c.conquistada ? ' ganha' : '') }, ico(c.icone)),
        h('b', {}, c.titulo), h('span', { class: 'mudo' }, c.conquistada ? L.dataCurta(c.data) : c.faltam)))));
  }
}

// ---------- Fichas ----------
function telaFichas(r) {
  if (r[1] && r[2] === 'biblioteca') return telaBiblioteca(r);
  if (r[1] && r[2] === 'ex') return telaFormExercicio(r);
  if (r[1]) return telaTreino(r);
  tela.append(h('h1', {}, 'Fichas'), h('p', { class: 'sub' }, 'Seus treinos e a semana'),
    h('h2', {}, 'Treino de cada dia'));
  L.DIAS.forEach((nome, d) => tela.append(h('div', { class: 'card linha' }, h('div', { class: 'dia-semana' }, nome),
    h('select', { 'aria-label': nome, onchange: (e) => { estado.semana[d] = e.target.value || null; salvar(); avisar('Semana salva.'); } },
      h('option', { value: '' }, 'Descanso'),
      estado.treinos.map((t) => h('option', { value: t.id, selected: estado.semana[d] === t.id }, t.nome))))));
  if (AG.diasComTreino(estado.semana, estado.treinos)) tela.append(h('button', { class: 'sec grande', id: 'por-calendario', onclick: abrirAgenda }, ico('calendario'), 'Pôr no calendário do celular'));
  tela.append(h('h2', {}, 'Treinos'));
  estado.treinos.forEach((t, i) => tela.append(h('div', { class: 'card linha' },
    h('a', { class: 'cresce', href: '#/fichas/' + encodeURIComponent(t.id), style: 'color:inherit;text-decoration:none;min-height:44px;display:flex;flex-direction:column;justify-content:center' }, h('div', { class: 'nome' }, t.nome), h('div', { class: 'mudo' }, `${t.descricao} · ${t.exercicios.length} exercícios`)),
    h('button', { class: 'sec mini', 'aria-label': 'Subir', disabled: i === 0, onclick: () => { estado.treinos = L.mover(estado.treinos, i, -1); salvar(); redesenhar(); } }, ico('cima')),
    h('button', { class: 'sec mini', 'aria-label': 'Descer', disabled: i === estado.treinos.length - 1, onclick: () => { estado.treinos = L.mover(estado.treinos, i, 1); salvar(); redesenhar(); } }, ico('baixo')))));
  tela.append(h('button', { class: 'grande', onclick: () => {
    const r2 = L.criarTreino(estado); estado = r2.estado; salvar(); ir(['fichas', r2.treino.id]); } }, '+ Novo treino'),
    h('a', { class: 'btn sec grande', id: 'montar-ficha', style: 'margin-top:12px', href: '#/montar-ficha' }, 'Montar uma ficha'),
    h('button', { class: 'sec grande', id: 'compartilhar-ficha', style: 'margin-top:12px', onclick: () => ir(['compartilhar-ficha']) }, ico('compartilhar'), 'Compartilhar ficha'),
    h('button', { class: 'sec grande', id: 'trocar-ficha', style: 'margin-top:12px', onclick: () => trocarDeFicha() }, ico('troca'), `Trocar para a ficha ${L.outraFicha(estado.config.ficha) === 'masculina' ? 'masculina' : 'feminina'}`));
}
// Lembretes de treino pelo Calendário do celular: um arquivo .ics com um evento por semana em cada dia da ficha.
const CHAVE_AGENDA = 'meutreino:agenda';
function abrirAgenda() {
  const [horaAntes, avisoAntes] = (lerLS(CHAVE_AGENDA) || '').split('|'), turno = AN.habitos(estado.historico).turno;
  const hora = h('select', { class: 'sel-fino', id: 'ag-hora' }, AG.HORARIOS.map((x) => h('option', { value: x }, x))), aviso = h('select', { class: 'sel-fino', id: 'ag-aviso' }, AG.AVISOS.map(([n, t]) => h('option', { value: String(n) }, t)));
  hora.value = AG.HORARIOS.includes(horaAntes) ? horaAntes : { Manhã: '07:00', Tarde: '15:00' }[turno] || '18:00'; aviso.value = AG.AVISOS.some(([n]) => String(n) === avisoAntes) ? avisoAntes : '30';
  montarFolha('Pôr no calendário', [h('p', { class: 'mudo' }, `O celular avisa nos dias de treino: ${AG.diasComTreino(estado.semana, estado.treinos)}. Cada evento se repete toda semana, com os exercícios do dia.`),
    h('div', { class: 'grade' }, h('div', {}, h('label', { for: 'ag-hora' }, 'Horário do treino'), hora), h('div', {}, h('label', { for: 'ag-aviso' }, 'Avisar'), aviso)),
    h('p', { class: 'mudo', style: 'margin-top:12px' }, 'O app cria um arquivo de calendário; escolha o Calendário para abrir e adicionar. Mudou a ficha ou o horário? Apague os eventos antigos no Calendário e gere de novo.')],
  h('button', { class: 'grande', id: 'ag-gerar', onclick: () => { gravarLS(CHAVE_AGENDA, `${hora.value}|${aviso.value}`); entregarArquivo(new File([AG.gerarIcs(estado, { hora: hora.value, aviso: Number(aviso.value) })], AG.nomeArquivoIcs(), { type: 'text/calendar' }), 'Meus treinos no calendário', 'Arquivo de calendário baixado.'); } }, 'Criar lembretes'));
}
// Troca a ficha em uso: confirma, guarda a cópia de segurança (a mesma de "Restaurar" em Mais) e só então troca. Histórico, peso e configurações ficam.
async function trocarDeFicha() {
  const qual = L.outraFicha(estado.config.ficha), f = L.FICHAS[qual];
  const ok = await confirmarFolha(`Trocar para a ${f.nome.toLowerCase()}?`,
    `Os seus treinos atuais (os 3 dias e a semana) serão substituídos pelos da ${f.nome.toLowerCase()}. O histórico, o peso e as configurações continuam como estão. Antes de trocar, o app guarda uma cópia da ficha atual; você restaura em Mais.`, 'Trocar ficha');
  if (!ok) return;
  let ficha;
  try { ficha = await (await fetch(f.arquivo)).json(); } catch { avisar('Não consegui abrir a ficha. Confira a internet e tente de novo.', 5000); return; }
  if (!guardarCopiaAntesDeSubstituir('troca-ficha')) { avisar('Não consegui guardar a cópia da sua ficha (armazenamento cheio?). Exporte um backup em Mais e tente de novo.', 7000); return; }
  estado = L.trocarFicha(estado, ficha, qual); salvar(); ultimaBarra.clear();
  for (const t of estado.treinos) for (const e of t.exercicios) if (e.anim) fetch(`animacoes/${e.anim}.webp`).catch(() => {}); // aquece o cache das animações da ficha nova
  avisar(`Ficha trocada. A anterior está guardada em Mais.`, 4000); redesenhar();
}
function telaTreino(r) {
  const t = L.acharTreino(estado, r[1]);
  if (!t) { ir(['fichas']); return; }
  const campo = (rot, k) => [h('label', { for: 'dia-' + k }, rot), h('input', { id: 'dia-' + k, value: t[k], onchange: (e) => { t[k] = e.target.value.trim(); salvar(); } })];
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas' }, ico('voltar'), 'Fichas')), h('h1', { class: 'h1-menor' }, 'Editar treino'),
    ...campo('Nome do treino', 'nome'), ...campo('Descrição', 'descricao'), h('h2', {}, 'Exercícios'));
  if (!t.exercicios.length) tela.append(h('div', { class: 'vazio' }, 'Nenhum exercício ainda.'));
  const lista = h('div', { class: 'lista-ex' });
  const rotulos = L.rotulosSuperserie(t.exercicios);
  const cartoes = t.exercicios.map((e, i) => {
    const alca = h('button', { class: 'alca', type: 'button', 'aria-label': `Arrastar ${e.nome} para mudar a ordem`, title: 'Segure e arraste' }, ico('alca'));
    const cartao = h('div', { class: 'card ex-item' },
      h('div', { class: 'linha' },
        h('div', { class: 'cresce' }, h('div', { class: 'nome' }, rotulos.has(e.id) ? h('span', { class: 'rot-super' }, rotulos.get(e.id)) : null, e.nome),
          h('div', { class: 'mudo' }, [L.descricaoSeries(e), L.ehTempo(e) ? null : L.formatarCarga(e.carga), `descanso ${e.descanso}\u00a0s`, e.aquecimento ? `${e.aquecimento} de aquecimento` : null].filter(Boolean).join(' · ')),
          rotulos.has(e.id) ? h('div', { class: 'mudo' }, 'Supersérie ' + rotulos.get(e.id)[0]) : null), alca),
      h('div', { class: 'acoes' },
        h('button', { class: 'sec mini', 'aria-label': 'Subir', disabled: i === 0, onclick: () => { t.exercicios = L.mover(t.exercicios, i, -1); semSessao(t); redesenhar(); } }, ico('cima')),
        h('button', { class: 'sec mini', 'aria-label': 'Descer', disabled: i === t.exercicios.length - 1, onclick: () => { t.exercicios = L.mover(t.exercicios, i, 1); semSessao(t); redesenhar(); } }, ico('baixo')),
        h('a', { class: 'btn sec mini', href: `#/fichas/${encodeURIComponent(t.id)}/ex/${encodeURIComponent(e.id)}` }, 'Editar'),
        h('button', { class: 'perigo mini', 'aria-label': `Excluir ${e.nome}`, onclick: async () => {
          if (!(await confirmarFolha('Excluir este exercício?', `"${e.nome}" sai da ficha deste dia. Os treinos que você já fez continuam no histórico.`, 'Excluir', true))) return;
          t.exercicios = t.exercicios.filter((x) => x !== e); semSessao(t); redesenhar();
          avisarDesfazer('Exercício excluído.', () => { const d = L.acharTreino(estado, t.id); if (d && !d.exercicios.some((x) => x.id === e.id)) { d.exercicios.splice(Math.min(i, d.exercicios.length), 0, e); semSessao(d); } }); } }, ico('lixo'))));
    return { cartao, alca };
  });
  lista.append(...cartoes.map((c) => c.cartao));
  tela.append(lista);
  cartoes.forEach((c, i) => arrastavel(c.alca, c.cartao, cartoes.map((x) => x.cartao), i, (para) => { t.exercicios = L.moverPara(t.exercicios, i, para); semSessao(t); redesenhar(); }));
  tela.append(h('div', { class: 'acoes dupla-ex' }, h('a', { class: 'btn grande', href: `#/fichas/${encodeURIComponent(t.id)}/ex/novo` }, '+ Novo exercício'),
    h('a', { class: 'btn sec grande', id: 'da-biblioteca', href: `#/fichas/${encodeURIComponent(t.id)}/biblioteca` }, '+ Da biblioteca')),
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
  montarFolha('Excluir este dia?', [h('p', {}, `"${t.nome}" e ${n === 1 ? 'o seu exercício' : `os seus ${n} exercícios`} serão apagados da ficha.`),
    h('p', { class: 'mudo' }, 'Os treinos que você já fez continuam no histórico.')],
  h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: fecharFolha }, 'Cancelar'),
    h('button', { class: 'perigo', onclick: () => {
      const i = estado.treinos.findIndex((x) => x.id === t.id), dias = estado.semana.map((x) => x === t.id);
      fecharFolha(); estado = L.excluirTreino(estado, t.id); salvar(); ir(['fichas']);
      avisarDesfazer('Dia excluído.', () => { if (L.acharTreino(estado, t.id)) return; estado.treinos.splice(Math.min(i, estado.treinos.length), 0, t); estado.semana = estado.semana.map((x, d) => (dias[d] && x === null ? t.id : x)); }); } }, 'Excluir')));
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
  t.exercicios = L.normalizarSuperseries(t.exercicios);
  if (estado.sessao?.treinoId === t.id && !L.sessaoTemMarcas(estado.sessao)) estado.sessao = null;
  salvar();
}
// Um quadro parado (animacoes/mini, gerado por ferramentas/gerar-miniaturas.mjs): a lista fica leve e sem dezenas de animações ao mesmo tempo. Sem miniatura, usa a animação.
function miniaturaAnim(id) {
  const caixa = h('span', { class: 'mini-anim' });
  if (id) caixa.append(h('img', { src: `animacoes/mini/${id}.webp`, alt: '', loading: 'lazy', onerror: (ev) => { const i = ev.target; if (i.dataset.inteira) i.remove(); else { i.dataset.inteira = '1'; i.src = `animacoes/${id}.webp`; } } }));
  else caixa.append(ico('halter'));
  return caixa;
}
const animacoesDaFicha = () => (estado.config.ficha === 'masculina' ? L.ANIMACOES_MASC : L.ANIMACOES);
const nomeAnim = (id) => (id ? [...L.ANIMACOES, ...L.ANIMACOES_MASC].find((a) => a.id === id)?.nome || id : 'Sem animação');
function telaFormExercicio(r) {
  const t = L.acharTreino(estado, r[1]);
  if (!t) { ir(['fichas']); return; }
  const novo = r[3] === 'novo';
  const e = novo ? L.normalizarExercicio({ id: L.novoId('ex'), nome: '', series: 3, reps: '10-12', carga: null, descanso: L.DESCANSO_PADRAO, anim: '' }) : t.exercicios.find((x) => x.id === r[3]);
  if (!e) { ir(['fichas', t.id]); return; }
  const f = {};
  let anim = e.anim || '', tipo = L.ehTempo(e) ? 'tempo' : 'reps', junta = e.superserie === true;
  const campo = (rot, k, extra = {}) => [h('label', { for: 'ex-' + k }, rot), (f[k] = h('input', { id: 'ex-' + k, value: k === 'carga' ? L.numeroParaCampo(e[k]) : (e[k] ?? ''), ...extra }))];
  const erro = h('div', { class: 'erro', role: 'alert' });
  const botaoAnim = h('button', { type: 'button', class: 'sec escolhe-anim', onclick: () => escolherAnimacao(anim, (id) => { anim = id; pintaAnim(); }) });
  const pintaAnim = () => botaoAnim.replaceChildren(miniaturaAnim(anim), h('span', { class: 'cresce' }, h('b', {}, nomeAnim(anim)), h('small', {}, tecnicas?.[anim] ? 'Mostra a animação e o "Como fazer?"' : 'Toque para escolher')), ico('seta'));
  pintaAnim();
  const descPresets = h('div', { class: 'presets', role: 'group', 'aria-label': 'Descansos comuns' },
    [60, 90, 120].map((n) => h('button', { type: 'button', class: 'sec mini', onclick: () => { f.descanso.value = n; } }, `${n} s`)));
  // tipo do exercício: repetições ou tempo (s)
  const blocoReps = h('div', {}, ...campo('Repetições', 'reps', { placeholder: '10-12' }));
  f.tempo = h('input', { id: 'ex-tempo', value: e.tempo ?? L.TEMPO_PADRAO, inputmode: 'numeric', placeholder: 'ex.: 30', 'aria-label': 'Tempo por série em segundos' });
  const blocoTempo = h('div', {}, h('label', { for: 'ex-tempo' }, 'Tempo por série (s)'), f.tempo);
  // carga: o mesmo seletor nativo da tela do exercício (0 a 300 kg, de 1 em 1; valor antigo quebrado entra no lugar certo)
  f.carga = h('select', { id: 'carga-ficha', class: 'sel-fino', 'aria-label': 'Carga em kg' }, h('option', { value: '' }, '— kg'), L.opcoesCarga(e.carga).map((v) => h('option', { value: String(v) }, `${L.numeroParaCampo(v)}\u00a0kg`)));
  f.carga.value = typeof e.carga === 'number' ? String(Math.round(e.carga * 100) / 100) : '';
  const blocoCarga = h('div', {}, h('label', { for: 'carga-ficha' }, 'Carga (kg)'), f.carga);
  const botoesTipo = [['reps', 'Repetições'], ['tempo', 'Tempo (s)']].map(([k, rot]) => h('button', { type: 'button', class: 'sec opcao-tipo', 'data-tipo': k, onclick: () => { tipo = k; pintaTipo(); } }, rot));
  const pintaTipo = () => {
    botoesTipo.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tipo === tipo)));
    blocoReps.hidden = tipo === 'tempo'; blocoTempo.hidden = tipo !== 'tempo'; blocoCarga.hidden = tipo === 'tempo';
  };
  // aquecimento (0 a 3) e supersérie
  f.aq = h('select', { id: 'aquecimento', class: 'sel-fino', 'aria-label': 'Séries de aquecimento' }, [0, 1, 2, 3].map((n) => h('option', { value: String(n), selected: n === (e.aquecimento || 0) }, n === 0 ? 'Nenhuma' : n === 1 ? '1 série' : `${n} séries`)));
  const podeJuntar = !novo && L.podeJuntarComProximo(t.exercicios, e.id);
  const chaveSuper = h('button', { type: 'button', class: 'chave', id: 'chave-super', role: 'switch', 'aria-checked': String(junta && podeJuntar), 'aria-label': 'Fazer junto com o próximo exercício (supersérie)', disabled: !podeJuntar,
    onclick: () => { junta = !junta; chaveSuper.setAttribute('aria-checked', String(junta)); } }, h('i'));
  if (!podeJuntar) junta = false;
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas/' + encodeURIComponent(t.id) }, ico('voltar'), 'Cancelar')), h('h1', { class: 'h1-menor' }, novo ? 'Novo exercício' : 'Editar exercício'),
    ...campo('Nome', 'nome'),
    h('label', {}, 'Tipo do exercício'), h('div', { class: 'tipo-seg', role: 'group', 'aria-label': 'Tipo do exercício' }, botoesTipo),
    h('div', { class: 'grade' }, h('div', {}, campo('Séries', 'series', { inputmode: 'numeric' })), blocoReps, blocoTempo),
    blocoCarga,
    ...campo('Descanso padrão (segundos)', 'descanso', { inputmode: 'numeric', placeholder: `vazio = ${L.DESCANSO_PADRAO}` }), descPresets,
    h('div', { class: 'mudo' }, 'O cronômetro da tela do exercício usa este valor.'),
    h('label', { for: 'aquecimento' }, 'Séries de aquecimento'), f.aq,
    h('div', { class: 'mudo' }, 'Aparecem antes das séries do treino e não contam no volume, no recorde nem no progresso.'),
    h('div', { class: 'card linha opcao-super' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, 'Fazer junto com o próximo'),
      h('div', { class: 'mudo' }, podeJuntar ? 'Supersérie: você alterna os dois exercícios e descansa só no fim de cada volta.' : novo ? 'Salve o exercício e volte aqui: precisa ter um exercício logo depois dele.' : 'Precisa de um exercício logo depois deste, que ainda não esteja em outra supersérie.')), chaveSuper),
    h('label', {}, 'Animação'), botaoAnim, erro,
    h('button', { class: 'grande', style: 'margin-top:14px', onclick: () => {
      const nome = f.nome.value.trim(), series = parseInt(f.series.value, 10), dsc = L.lerDescanso(f.descanso.value), seg = parseInt(f.tempo.value, 10);
      if (!nome) { erro.textContent = 'Informe o nome.'; return; }
      if (!(series >= 1 && series <= 20)) { erro.textContent = 'Séries: um número de 1 a 20.'; return; }
      if (tipo === 'tempo' && !(seg >= 1 && seg <= 3600)) { erro.textContent = 'Tempo: de 1 a 3600 segundos.'; return; }
      if (dsc === null) { erro.textContent = 'Descanso: de 1 a 1800 segundos.'; return; }
      const tempo = tipo === 'tempo';
      Object.assign(e, { nome, series, reps: tempo ? `${seg} s` : (f.reps.value.trim() || '—'), carga: tempo ? null : L.lerCarga(f.carga.value), descanso: dsc, anim,
        aquecimento: parseInt(f.aq.value, 10) || 0, tipo, tempo: tempo ? seg : null, superserie: junta && podeJuntar });
      if (novo) t.exercicios.push(e);
      semSessao(t);
      ir(['fichas', t.id]); } }, 'Salvar'),
    !novo && estado.treinos.length > 1 ? h('button', { class: 'sec grande', id: 'copiar-dia', style: 'margin-top:10px', onclick: () => copiarParaDia(t, e) }, ico('copia'), 'Copiar para outro dia') : null);
  pintaTipo();
}
// Copia o exercício (como está salvo) para o fim de outro dia da ficha.
function copiarParaDia(t, e) {
  montarFolha('Copiar para outro dia', [h('p', { class: 'mudo' }, `${e.nome}, com as mesmas séries, carga e descanso.`),
    ...estado.treinos.filter((x) => x.id !== t.id).map((x) => h('button', { type: 'button', class: 'sec grande copia-dia', style: 'margin-top:10px', onclick: () => {
      const novo = { ...L.normalizarExercicio(e), id: L.novoId('ex'), superserie: false };
      x.exercicios.push(novo); semSessao(x); fecharFolha();
      avisarDesfazer(`Copiado para ${x.nome}.`, () => { const d = L.acharTreino(estado, x.id); if (d) { d.exercicios = d.exercicios.filter((q) => q.id !== novo.id); semSessao(d); } }); } }, x.nome))]);
}
// ---------- Biblioteca de exercícios (Sprint 16): #/fichas/<dia>/biblioteca ----------
// soHoje: escolhe para o treino em andamento (a ficha não muda); senão, para o dia da ficha.
function telaBiblioteca(r, soHoje = false) {
  const t = L.acharTreino(estado, r[1]);
  if (!t) { ir(['fichas']); return; }
  if (soHoje && estado.sessao?.treinoId !== t.id) { irSemHistorico(['dia', t.id]); return; }
  const ficha = estado.config.ficha;
  const topo = h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: (soHoje ? '#/dia/' : '#/fichas/') + encodeURIComponent(t.id) }, ico('voltar'), t.nome));
  if (!biblioteca) { tela.append(topo, h('h1', { class: 'h1-menor' }, 'Biblioteca'), h('div', { class: 'vazio' }, 'Não consegui abrir a biblioteca. Confira a internet e tente de novo.')); return; }
  let busca = '', grupo = '';
  const lista = h('div', { class: 'lista-bib', id: 'lista-bib' }), contagem = h('div', { class: 'mudo', id: 'conta-bib' });
  const pilulas = h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Grupo muscular' });
  const campo = h('input', { id: 'busca-bib', type: 'search', autocomplete: 'off', placeholder: 'Buscar exercício', 'aria-label': 'Buscar exercício', oninput: (e) => { busca = e.target.value; pintar(); } });
  const pintaPilulas = () => pilulas.replaceChildren(...['', ...B.gruposUsados(biblioteca, gruposMusc?.grupos)].map((g) => h('button', { type: 'button', class: 'pilula' + (g === grupo ? ' sel' : ''), 'aria-pressed': String(g === grupo), onclick: () => { grupo = g; pintaPilulas(); pintar(); } }, g || 'Todos')));
  const pintar = () => {
    const achados = B.filtrarBiblioteca(biblioteca, { busca, grupo });
    contagem.textContent = achados.length === 1 ? '1 exercício' : achados.length + ' exercícios';
    lista.replaceChildren(...(achados.length ? achados.map((e) => h('button', { type: 'button', class: 'card item-bib', onclick: () => previaBiblioteca(e, t, ficha, soHoje) },
      miniaturaAnim(B.animDaFicha(e, ficha)), h('span', { class: 'cresce' }, h('b', {}, e.nome), h('small', {}, [...e.grupo, e.equipamento].join(' · '))), ico('seta'))) : [h('div', { class: 'vazio' }, 'Nenhum exercício encontrado.')]));
  };
  pintaPilulas(); pintar();
  tela.append(topo, h('h1', { class: 'h1-menor' }, 'Biblioteca'), h('p', { class: 'sub' }, soHoje ? 'Escolha um exercício extra. Vale só para o treino de hoje.' : 'Escolha um exercício para o ' + t.nome), campo, pilulas, contagem, lista);
}
function previaBiblioteca(e, t, ficha, soHoje = false) {
  const anim = B.animDaFicha(e, ficha), guia = tecnicas?.[anim];
  const adicionar = async () => {
    if (B.jaNoDia(soHoje ? L.treinoEfetivo(t, estado.sessao) : t, e) && !(await confirmarFolha('Já está neste dia', `"${e.nome}" já está no ${t.nome}. Adicionar de novo?`, 'Adicionar mesmo'))) return;
    if (soHoje) {
      const ultima = L.ultimaVez(estado.historico, e.nome); // já vem com a carga da última vez
      estado.sessao = L.adicionarExtra(estado.sessao, { ...B.exercicioDaBiblioteca(e, { ficha, id: L.novoId('hoje') }), carga: ultima?.carga ?? null }); salvar();
      fecharFolha(); avisar(`${e.nome} entrou no treino de hoje.`); irSemHistorico(['dia', t.id]); return;
    }
    t.exercicios.push(L.normalizarExercicio(B.exercicioDaBiblioteca(e, { ficha, id: L.novoId('ex') }))); semSessao(t);
    fecharFolha(); avisar(`Adicionado ao ${t.nome}. Ajuste séries e carga em Editar.`, 3500); irSemHistorico(['fichas', t.id]);
  };
  const corpo = [quadroAnimacao(anim), h('p', { class: 'mudo' }, [...e.grupo, e.equipamento].join(' · ') + ' · ' + (e.tipo === 'tempo' ? `${e.series} × ${e.tempo ?? 30} s` : `${e.series} × ${e.reps}`))];
  if (guia) {
    for (const [chave, rotulo] of SECOES) corpo.push(h('h3', {}, rotulo), h('ul', { class: 'lista-tec' }, guia[chave].map((x) => h('li', {}, x))));
    corpo.push(h('h3', {}, 'Respiração'), h('p', { class: 'resp' }, guia.respiracao));
  }
  montarFolha(e.nome, corpo, h('button', { class: 'grande', id: 'adicionar-bib', onclick: adicionar }, soHoje ? 'Fazer hoje' : 'Adicionar ao ' + t.nome));
}
function escolherAnimacao(atual, aoEscolher) {
  const opcao = (id, nome) => h('button', { type: 'button', class: 'op-anim' + (id === atual ? ' sel' : ''), 'aria-pressed': String(id === atual), onclick: () => { fecharFolha(); aoEscolher(id); } },
    miniaturaAnim(id), h('span', {}, nome));
  montarFolha('Escolher animação', [h('div', { class: 'grade-anim' }, opcao('', 'Sem animação'), animacoesDaFicha().map((a) => opcao(a.id, a.nome)))], h('button', { class: 'sec grande', onclick: fecharFolha }, 'Cancelar'));
}

// ---------- Montador de ficha (Sprint 25): #/montar-ficha ----------
let montador = { dias: 3, divisao: 'abc', tamanho: 'normal', foco: '' };
function telaMontarFicha() {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas' }, ico('voltar'), 'Fichas')), h('h1', {}, 'Montar uma ficha'));
  if (!biblioteca) { tela.append(h('div', { class: 'vazio' }, 'Não consegui abrir a biblioteca. Confira a internet e tente de novo.')); return; }
  tela.append(h('p', { class: 'sub' }, 'Responda e veja a ficha pronta. É um ponto de partida com os exercícios do app: se você tem professor, mostre a ele.'));
  const ctx = { ficha: estado.config.ficha, cargaDe: (nome) => L.ultimaVez(estado.historico, nome)?.carga ?? null }, escolhas = h('div', { id: 'mo-escolhas' }), previa = h('div', { id: 'mo-previa' });
  let ficha = null;
  const pilulas = (rotulo, campo, lista) => [h('h3', { class: 'mo-rot' }, rotulo), h('div', { class: 'pilulas', role: 'group', 'aria-label': rotulo }, lista.map(([v, t]) => h('button', { type: 'button', class: 'pilula' + (montador[campo] === v ? ' sel' : ''), 'aria-pressed': String(montador[campo] === v), onclick: () => {
    montador = { ...montador, [campo]: v }; if (campo === 'dias') montador.divisao = MO.DIVISOES[v][0].id; gerar(); } }, t)))];
  const pintaEscolhas = () => { const x = escolhas.querySelectorAll('.pilulas'), rol = [...x].map((p) => p.scrollLeft); const div = MO.DIVISOES[montador.dias];
    escolhas.replaceChildren(...pilulas('Quantos dias por semana?', 'dias', MO.DIAS_POSSIVEIS.map((n) => [n, `${n} dias`])), ...(div.length > 1 ? pilulas('Como dividir?', 'divisao', div.map((d) => [d.id, d.nome])) : []),
      ...pilulas('Quanto tempo por treino?', 'tamanho', [['normal', 'Normal'], ['curto', 'Curto']]), ...pilulas('Dar mais atenção a', 'foco', [['', 'Nada em especial'], ...(gruposMusc?.grupos || []).map((g) => [g, g])]));
    [...escolhas.querySelectorAll('.pilulas')].forEach((p, i) => { p.scrollLeft = rol.length === escolhas.querySelectorAll('.pilulas').length ? rol[i] : 0; }); };
  const gerar = () => { ficha = MO.montarFicha(montador, biblioteca, ctx); pintaEscolhas(); pintar(); };
  const pintar = () => {
    const series = MO.seriesDaFicha(ficha, biblioteca);
    previa.replaceChildren(...ficha.treinos.map((t, d) => h('div', { class: 'card mo-dia' }, h('div', { class: 'nome' }, `${t.nome}: ${t.descricao}`), h('div', { class: 'mudo' }, `${L.DIAS[ficha.semana.indexOf(t.id)]} · ${t.exercicios.length} exercícios · ${T.textoPrevisto(T.minutosPrevistos(t, []))}`),
      t.exercicios.map((e, i) => h('div', { class: 'mo-ex' }, miniaturaAnim(e.anim), h('span', { class: 'cresce' }, h('b', {}, e.nome), h('small', {}, L.descricaoSeries(e))),
        h('button', { class: 'sec troca-hoje', type: 'button', 'aria-label': `Trocar ${e.nome} por outro do mesmo músculo`, disabled: !MO.podeTrocarNoDia(ficha, d, i, biblioteca), onclick: () => { ficha = MO.trocarNoDia(ficha, d, i, biblioteca, ctx); pintar(); } }, ico('troca')),
        h('button', { class: 'sec troca-hoje', type: 'button', 'aria-label': `Tirar ${e.nome}`, disabled: t.exercicios.length < 2, onclick: () => { ficha = MO.tirarDoDia(ficha, d, i); pintar(); } }, ico('fechar')))))),
    h('p', { class: 'mudo' }, 'Séries por semana: ' + series.map((s) => `${s.grupo} ${MU.formatarSeriesGrupo(s.series)}`).join(', ') + '.'),
    h('button', { class: 'grande', id: 'mo-usar', onclick: async () => {
      if (!(await confirmarFolha('Trocar a sua ficha por esta?', 'Os seus dias de treino e a semana são substituídos. O histórico, o peso e as metas continuam. Antes de trocar, o app guarda uma cópia da ficha atual; você restaura em Mais.', 'Usar esta ficha'))) return;
      if (!guardarCopiaAntesDeSubstituir()) { avisar('Não consegui guardar a cópia da sua ficha (armazenamento cheio?). Exporte um backup em Mais e tente de novo.', 7000); return; }
      const antes = { treinos: estado.treinos, semana: estado.semana, sessao: estado.sessao };
      estado = L.aplicarFicha(estado, ficha, 'substituir'); salvar(); ultimaBarra.clear(); irSemHistorico(['fichas']); aquecerAnimacoes();
      avisarDesfazer('Ficha nova pronta.', () => { estado = { ...estado, ...antes }; }); } }, 'Usar esta ficha'),
    h('button', { class: 'sec grande', id: 'mo-adicionar', style: 'margin-top:10px', onclick: () => { estado = L.aplicarFicha(estado, ficha, 'adicionar'); salvar(); aquecerAnimacoes(); avisar('Dias adicionados às suas fichas.'); irSemHistorico(['fichas']); } }, 'Adicionar como novos dias'));
  };
  gerar(); tela.append(escolhas, h('h2', {}, 'Sua ficha'), previa);
}
/** Baixa por trás as animações da ficha em uso, para funcionarem sem internet. */
function aquecerAnimacoes() { if (navigator.onLine) for (const t of estado.treinos) for (const e of t.exercicios) if (e.anim) fetch(`animacoes/${e.anim}.webp`).catch(() => {}); }

// ---------- Ficha por link (compartilhar e receber) ----------
const baseDoApp = () => location.href.replace(/#.*$/, '');
async function copiarTexto(texto, campo) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* sem permissão: tenta o jeito antigo */ }
  try { campo.focus(); campo.select(); return document.execCommand('copy'); } catch { return false; }
}
function telaCompartilharFicha() {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas' }, ico('voltar'), 'Fichas')), h('h1', {}, 'Compartilhar ficha'),
    h('p', { class: 'sub' }, 'O link leva só a ficha: dias, exercícios e semana. Nada de histórico, nome ou cargas feitas.'));
  const area = h('div', { class: 'compartilhar' }, h('p', { class: 'mudo centro' }, 'Gerando o link…'));
  tela.append(area);
  if (!estado.treinos.length) { area.replaceChildren(h('div', { class: 'vazio' }, 'Cadastre ao menos um dia de treino para compartilhar.')); return; }
  L.codificarFicha(estado).then((token) => {
    if (!area.isConnected) return;
    const link = L.montarLinkFicha(baseDoApp(), token), res = L.resumoDaFicha({ treinos: estado.treinos });
    const campo = h('input', { id: 'link-ficha', readonly: true, value: link, 'aria-label': 'Link da ficha', onfocus: (ev) => ev.target.select() });
    let qrSvg = null, qrErro = null;
    try { qrSvg = qrParaSvg(gerarQR(link)); } catch (er) { qrErro = er.message; }
    const caixaQr = h('div', { class: 'qr-caixa', id: 'qr-ficha' });
    if (qrSvg) caixaQr.innerHTML = qrSvg; else caixaQr.append(h('p', { class: 'mudo centro' }, qrErro));
    area.replaceChildren(...[
      qrSvg ? h('div', { class: 'qr-moldura' }, caixaQr, h('p', { class: 'mudo centro' }, 'Peça para a pessoa apontar a câmera do celular para o código.')) : caixaQr,
      h('div', { class: 'mudo centro' }, `${res.dias} ${res.dias === 1 ? 'dia' : 'dias'} · ${res.exercicios} ${res.exercicios === 1 ? 'exercício' : 'exercícios'}`),
      h('label', { for: 'link-ficha' }, 'Link'), campo,
      h('button', { class: 'grande', id: 'copiar-link', style: 'margin-top:12px', onclick: async () => avisar(await copiarTexto(link, campo) ? 'Link copiado.' : 'Não consegui copiar. Segure no link e escolha copiar.') }, ico('copia'), 'Copiar link'),
      navigator.share ? h('button', { class: 'sec grande', id: 'compartilhar-link', style: 'margin-top:10px', onclick: async () => {
        try { await navigator.share({ title: 'Ficha de treino', text: 'Ficha de treino para abrir no MeuTreino', url: link }); } catch (er) { if (er.name !== 'AbortError') avisar('Não consegui abrir o compartilhar. Use "Copiar link".'); }
      } }, ico('compartilhar'), 'Compartilhar') : null,
      h('button', { class: 'sec grande', id: 'ficha-texto', style: 'margin-top:10px', onclick: async () => avisar(await copiarTexto(T.fichaEmTexto(estado)) ? 'Ficha copiada. É só colar na mensagem.' : 'Não consegui copiar.') }, ico('copia'), 'Copiar em texto')].filter(Boolean));
  }).catch(() => { if (area.isConnected) area.replaceChildren(h('div', { class: 'erro' }, 'Não consegui gerar o link. Tente de novo.')); });
}

// Guarda uma cópia dos dados antes de a ficha ser trocada (a mesma cópia de segurança da atualização; fica em Mais para restaurar).
function guardarCopiaAntesDeSubstituir(motivo = 'ficha') {
  guardarAgora(motivo);
  return guardarCopia({ ...L.montarCopia({ dados: L.exportar(estado), versaoOrigem: VERSAO_APP, motivo }), conferida: true });
}
/** Backup com treinos chegando num app que também tem treinos: 'juntar', 'substituir' ou null (cancelou). */
function perguntarImportacao(novo) {
  const j = CP.juntarBackup(estado, novo);
  return new Promise((ok) => {
    let resposta = null; const responder = (r) => () => { resposta = r; fecharFolha(); };
    montarFolha('Importar este backup?', [h('div', { class: 'card' }, h('div', { class: 'mudo pequeno' }, 'No backup'), h('div', {}, CP.resumoDosTreinos(novo.historico)), h('div', { class: 'mudo pequeno', style: 'margin-top:8px' }, 'Aqui no app'), h('div', {}, CP.resumoDosTreinos(estado.historico))),
      h('p', {}, h('b', {}, 'Juntar: '), j.novos ? `${j.novos === 1 ? 'entra 1 treino que falta' : `entram ${j.novos} treinos que faltam`} aqui, sem repetir${j.pesos ? `, e ${j.pesos} ${j.pesos === 1 ? 'registro' : 'registros'} de peso` : ''}. A ficha e o nome continuam os daqui.` : 'o backup não tem nenhum treino novo.'),
      h('p', { class: 'mudo' }, 'Substituir: vai SUBSTITUIR tudo que está aqui pelo que está no arquivo. O app guarda uma cópia do que está aqui agora.')],
    h('div', {}, h('button', { class: 'grande', id: 'juntar-backup', disabled: !j.novos && !j.pesos, onclick: responder('juntar') }, 'Juntar os treinos'), h('button', { class: 'perigo grande', id: 'importar-substituir', style: 'margin-top:10px', onclick: responder('substituir') }, 'Importar e substituir tudo'),
      h('button', { class: 'sec grande', style: 'margin-top:10px', onclick: responder(null) }, 'Cancelar')));
    const vigia = setInterval(() => { if (!folha.classList.contains('aberta')) { clearInterval(vigia); ok(resposta); } }, 80); // também cobre fechar arrastando ou pelo X
  });
}
async function abrirCopias() {
  const lista = await CP.listarCopias();
  montarFolha('Cópias automáticas', [h('p', { class: 'mudo' }, 'O app guarda sozinho uma cópia por dia de uso, só neste aparelho: as dos últimos 7 dias e uma por mês antes disso. Elas não substituem o backup em arquivo: se o aparelho se perder, vão junto.'),
    ...(lista.length ? lista.map((c) => h('div', { class: 'card linha copia-auto' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, dataBonita(c.dia)), h('div', { class: 'mudo' }, `${c.treinos} ${c.treinos === 1 ? 'treino' : 'treinos'} · versão ${c.versao}`)),
      h('button', { class: 'sec mini', 'aria-label': `Restaurar a cópia de ${L.dataCompleta(c.dia)}`, onclick: () => restaurarAutomatica(c) }, 'Restaurar'))) : [h('div', { class: 'vazio' }, 'Nenhuma cópia ainda. A primeira aparece depois do próximo treino.')])], h('button', { class: 'grande', onclick: fecharFolha }, 'Fechar'));
}
async function restaurarAutomatica(c) {
  let novo; try { novo = L.importar(c.texto); } catch { avisar('Esta cópia não abre. Tente a anterior.'); return; }
  if (!(await confirmarFolha('Restaurar esta cópia?', `O app volta a como estava em ${L.dataCompleta(c.dia)}: ${CP.resumoDosTreinos(novo.historico)}. O que está aqui agora fica guardado nas cópias automáticas.`, 'Restaurar', true))) return;
  await guardarAgora('restaurar'); gravarLS(CHAVE_DESCARTADOS, L.exportar(estado));
  const antes = estado; estado = novo; salvar(); ultimaBarra.clear(); redesenhar();
  avisarDesfazer('Cópia restaurada.', () => { estado = antes; });
}
function telaImportarFicha(r) {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas' }, ico('voltar'), 'Fichas')), h('h1', {}, 'Ficha recebida'));
  const corpo = h('div', { id: 'importar-corpo' }, h('p', { class: 'mudo' }, 'Lendo o link…'));
  tela.append(corpo);
  L.decodificarFicha(r.slice(1).join('/')).then((ficha) => {
    if (!corpo.isConnected) return;
    const res = L.resumoDaFicha(ficha), rotulos = (d) => L.rotulosSuperserie(d.exercicios);
    const cancelar = () => irSemHistorico(['fichas']);
    corpo.replaceChildren(
      h('h2', { class: 'pergunta' }, 'Substituir a minha ficha?'),
      h('p', { class: 'mudo' }, `A ficha recebida tem ${res.dias} ${res.dias === 1 ? 'dia' : 'dias'} e ${res.exercicios} ${res.exercicios === 1 ? 'exercício' : 'exercícios'}. Se substituir, o app guarda uma cópia da sua ficha atual (você restaura em Mais) e o seu histórico continua igual.`),
      ...ficha.treinos.map((d) => h('div', { class: 'card previa-dia' }, h('div', { class: 'nome' }, d.nome), d.descricao ? h('div', { class: 'mudo' }, d.descricao) : null,
        h('ul', { class: 'previa-ex' }, d.exercicios.map((e) => h('li', {}, rotulos(d).has(e.id) ? h('span', { class: 'rot-super' }, rotulos(d).get(e.id)) : null, e.nome, h('span', { class: 'mudo' }, ' · ' + L.descricaoSeries(e))))))),
      h('button', { class: 'grande', id: 'substituir-ficha', style: 'margin-top:6px', onclick: () => {
        if (!guardarCopiaAntesDeSubstituir()) { avisar('Não consegui guardar a cópia da sua ficha (armazenamento cheio?). Exporte um backup em Mais e tente de novo.', 7000); return; }
        estado = L.aplicarFicha(estado, ficha, 'substituir'); salvar(); ultimaBarra.clear(); avisar('Ficha substituída. A anterior está guardada em Mais.', 4000); irSemHistorico(['fichas']);
      } }, 'Substituir'),
      h('button', { class: 'sec grande', id: 'adicionar-ficha', style: 'margin-top:10px', onclick: () => {
        estado = L.aplicarFicha(estado, ficha, 'adicionar'); salvar(); avisar('Dias adicionados às suas fichas.'); irSemHistorico(['fichas']);
      } }, 'Adicionar como novos dias'),
      h('button', { class: 'sec grande', id: 'cancelar-ficha', style: 'margin-top:10px', onclick: cancelar }, 'Cancelar'));
  }).catch((er) => {
    if (!corpo.isConnected) return;
    corpo.replaceChildren(h('div', { class: 'card aviso-link', role: 'alert' }, h('div', { class: 'nome' }, 'Não consegui abrir esta ficha'), h('div', { class: 'mudo' }, er.message)),
      h('a', { class: 'btn grande', href: '#/fichas', style: 'width:100%' }, 'Ir para as fichas'));
  });
}

// ---------- Backup (usado pela página Mais, por Hoje, pelo resumo e pela tela do nome) ----------
// "Salvar backup": no iPhone abre a folha do sistema (Salvar em Arquivos / iCloud Drive); sem suporte, baixa o arquivo.
// A data do último backup só é gravada quando o compartilhamento ou o download termina sem erro. Cancelar a folha não conta. Devolve true se salvou.
async function salvarBackup() {
  const nome = L.nomeArquivoBackup(), arq = new File([L.exportar(estado)], nome, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [arq] })) { await navigator.share({ files: [arq], title: 'Backup MeuTreino' }); registrarBackup(); avisar('Backup salvo.'); return true; }
  } catch (e) { if (e.name === 'AbortError') { avisar('Backup cancelado. Nada foi salvo.'); return false; } }
  try {
    const url = URL.createObjectURL(arq);
    const a = h('a', { href: url, download: nome }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch { avisar('Não consegui salvar o backup. Tente de novo.'); return false; }
  registrarBackup(); avisar('Backup baixado.'); return true;
}
// "Exportar histórico (planilha)": folha de compartilhar do iPhone; sem suporte, baixa o arquivo. Não mexe na data do backup.
async function exportarPlanilha() {
  if (!estado.historico.length) { avisar('Ainda não há treinos no histórico.'); return; }
  const nome = EX.nomeArquivoCsv(), arq = new File([EX.montarCsv(estado)], nome, { type: 'text/csv' });
  try {
    if (navigator.canShare?.({ files: [arq] })) { await navigator.share({ files: [arq], title: 'Histórico MeuTreino' }); avisar('Planilha pronta.'); return; }
  } catch (e) { if (e.name === 'AbortError') { avisar('Exportação cancelada.'); return; } }
  try {
    const url = URL.createObjectURL(arq), a = h('a', { href: url, download: nome });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    avisar('Planilha baixada.');
  } catch { avisar('Não consegui exportar a planilha. Tente de novo.'); }
}
function registrarBackup() {
  gravarLS(CHAVE_BACKUP, L.dataLocal()); gravarLS(CHAVE_BACKUP_EM, new Date().toISOString());
  if (['mais', ''].includes(rota()[0])) redesenhar(); // Mais e Hoje: o aviso some na hora
}
// lembrete semanal (Mais) e cartão de Hoje (pode ser dispensado por 3 dias): só com histórico novo desde o último backup
function lembreteAtual(cartao = false) {
  const args = { ultimoBackup: lerLS(CHAVE_BACKUP), temHistorico: estado.historico.length > 0, historicoNovo: L.historicoNovoDesde(estado.historico, { data: lerLS(CHAVE_BACKUP), em: lerLS(CHAVE_BACKUP_EM) }) };
  return cartao ? L.cartaoBackupHoje({ ...args, dispensadoEm: lerLS(CHAVE_CARTAO) }) : L.lembreteBackup(args);
}
async function importarArquivo(ev, msg) {
  const arq = ev.target.files[0]; ev.target.value = '';
  if (!arq) return;
  try {
    const novo = L.importar(await arq.text());
    const resumo = `${novo.treinos.length} treinos e ${novo.historico.length} registros de histórico`;
    const aberturaVazia = L.oferecerRestaurarNaAbertura(estado) && !L.nomeValido(estado.nome); // instalação nova: não há nada para perder
    const texto = aberturaVazia ? `Vai carregar o backup: ${resumo}.` : `Vai SUBSTITUIR tudo que está no app agora por: ${resumo}. Não dá para desfazer. O app guarda uma cópia do que está aqui agora (você restaura em Mais).`;
    if (!aberturaVazia && estado.historico.length && novo.historico.length) {
      const como = await perguntarImportacao(novo);
      if (!como) { msg.textContent = 'Importação cancelada.'; return; }
      if (como === 'juntar') {
        await guardarAgora('juntar'); const antes = estado, j = CP.juntarBackup(estado, novo);
        estado = j.estado; salvar(); redesenhar(); avisarDesfazer(`${j.novos} ${j.novos === 1 ? 'treino entrou' : 'treinos entraram'} no histórico.`, () => { estado = antes; }); return;
      }
    } else if (!(await confirmarFolha(aberturaVazia ? 'Restaurar este backup?' : 'Importar este backup?', texto, aberturaVazia ? 'Restaurar' : 'Importar', !aberturaVazia))) { msg.textContent = 'Importação cancelada.'; return; }
    // a mesma cópia de segurança da atualização e da ficha: o que estava no app fica guardado e se restaura em Mais
    if (estado.historico.length && !guardarCopia({ ...L.montarCopia({ dados: L.exportar(estado), versaoOrigem: VERSAO_APP, motivo: 'importar' }), conferida: true })) {
      msg.className = 'erro'; msg.textContent = 'Não consegui guardar a cópia do que está no app (armazenamento cheio?). Nada foi importado.'; return;
    }
    estado = novo; salvar(); ultimaBarra.clear(); msg.className = 'ok'; msg.textContent = 'Backup importado com sucesso.'; avisar('Backup importado.');
    if (aberturaVazia && location.hash !== '#/') irSemHistorico(['']); else redesenhar(); // restaurou na instalação nova: abre em Hoje. Backup sem nome: o app pede o nome de novo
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
function abrirNovidades(lista) {
  montarFolha('O que há de novo', lista.flatMap((n) => [h('h3', {}, 'Versão ' + n.versao), h('ul', { class: 'lista-tec' }, n.itens.map((i) => h('li', {}, i)))]), h('button', { class: 'grande', onclick: fecharFolha }, 'Entendi'));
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
  const chaveMao = h('button', { class: 'chave', id: 'chave-mao', role: 'switch', 'aria-checked': String(!!estado.config.umaMao), 'aria-label': 'Modo uma mão', onclick: () => {
    estado.config.umaMao = !estado.config.umaMao; salvar(); chaveMao.setAttribute('aria-checked', String(estado.config.umaMao));
  } }, h('i'));
  const arq = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none', onchange: (ev) => importarArquivo(ev, msg) });
  const meta = h('select', { id: 'meta-semanal', class: 'sel-fino sel-meta', 'aria-label': 'Meta de treinos por semana', onchange: (ev) => { estado.config.metaSemanal = L.lerMeta(ev.target.value); salvar(); avisar('Meta salva.'); } },
    [1, 2, 3, 4, 5, 6, 7].map((n) => h('option', { value: String(n) }, n === 1 ? '1 treino' : `${n} treinos`)));
  meta.value = String(L.lerMeta(estado.config.metaSemanal));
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
  } }, `${copia.motivo === 'troca-ficha' ? 'Restaurar a ficha de antes de trocar' : copia.motivo === 'ficha' ? 'Restaurar a ficha de antes de importar' : copia.motivo === 'importar' ? 'Restaurar o que havia antes de importar o backup' : 'Restaurar cópia de antes da atualização'} (${L.dataCompleta(L.dataDaCopia(copia)).slice(0, 5)})`) : null;
  const lemb = lembreteAtual(), ultimo = lerLS(CHAVE_BACKUP);
  const avisoBackup = lemb.mostrar ? h('div', { class: 'lembrete', id: 'lembrete-backup', role: 'status' },
    h('div', { class: 'cresce' }, h('b', {}, 'Faça um backup'), h('div', { class: 'mudo' }, lemb.motivo === 'nunca' ? 'Você ainda não salvou nenhum backup dos seus treinos.' : `${L.textoLembrete(lemb)}, e há treinos novos.`)),
    h('button', { class: 'sec mini', onclick: () => salvarBackup() }, 'Salvar backup')) : null;
  tela.append(h('h1', {}, 'Mais'), h('p', { class: 'sub' }, 'Nome, backup e ajustes'), avisoBackup,
    h('h2', { class: 'mais-sec' }, 'Trocar nome'), h('div', { class: 'card' }, h('div', { class: 'linha' }, campo, salvarNome)),
    h('h2', { class: 'mais-sec' }, 'Backup'), h('div', { class: 'card' }, h('div', { class: 'mudo' }, 'Salva um arquivo com fichas, histórico, peso e nome. No iPhone, escolha "Salvar em Arquivos" (iCloud Drive). Importar substitui tudo.'),
      h('div', { class: 'mudo', id: 'ultimo-backup', style: 'margin-top:6px' }, ultimo && /^\d{4}-\d{2}-\d{2}$/.test(ultimo) ? `Último backup: ${L.dataCompleta(ultimo)}` : 'Você ainda não salvou nenhum backup.'),
      h('div', { class: 'acoes' }, h('button', { id: 'salvar-backup', onclick: () => salvarBackup() }, 'Salvar backup'), h('button', { class: 'sec', onclick: () => arq.click() }, 'Importar')), restaurarCopia, arq, msg),
    h('h2', { class: 'mais-sec' }, 'Seus dados'), h('div', { class: 'card' }, h('div', { class: 'mudo' }, 'Uma planilha com cada série do histórico (abre no Numbers e no Excel). Não leva nome nem peso corporal.'),
      h('div', { class: 'acoes' }, h('button', { class: 'sec', id: 'exportar-planilha', onclick: () => exportarPlanilha() }, 'Exportar histórico (planilha)')),
      h('div', { class: 'mudo', id: 'estado-copias', style: 'margin-top:14px' }, 'Cópias automáticas: verificando…'), h('button', { class: 'sec', id: 'ver-copias', style: 'width:100%;margin-top:10px', onclick: abrirCopias }, 'Ver cópias automáticas')),
    h('h2', { class: 'mais-sec' }, 'Meta semanal'), h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Treinos por semana (aparece em Hoje)'), meta),
    h('h2', { class: 'mais-sec' }, 'Som e vibração'), h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Avisar o fim do descanso com bipe e vibração'), chave),
    h('h2', { class: 'mais-sec' }, 'Tela'), h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Manter a tela acesa durante o treino'), chaveTela),
    h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Modo uma mão', h('div', { class: 'pequeno' }, 'Na tela do exercício, as séries, o descanso e o anterior/próximo ficam na metade de baixo.')), chaveMao),
    h('h2', { class: 'mais-sec' }, 'Sobre o app'), h('div', { class: 'card' },
      h('div', { class: 'mudo' }, `MeuTreino, versão ${VERSAO_APP}`), h('div', { class: 'mudo' }, 'Animações: personagem 3D Quaternius (CC0)'), h('div', { class: 'mudo' }, 'Seus dados ficam só neste telefone.'),
      h('a', { class: 'btn sec', id: 'abrir-ajuda', style: 'margin-top:12px;width:100%', href: '#/ajuda' }, ico('ajuda'), 'Ajuda'),
      h('button', { class: 'sec', id: 'ver-novidades', style: 'margin-top:12px;width:100%', onclick: () => abrirNovidades(NOVIDADES) }, 'O que há de novo')),
    h('h2', { class: 'mais-sec' }, 'Zona de risco'), h('div', { class: 'card' }, zona));
  pintarEstadoCopias();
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
  const standalone = navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;
  const alturaTela = Math.max(screen.height, screen.width);
  // idêntico à 0.11.1: o padding da nav vem só de paddingInferiorNav; o resto é só diagnóstico
  const padNav = retrato ? L.paddingInferiorNav({ standalone, alturaTela, innerH: innerHeight, safeTop, safeBottom }) : safeBottom;
  document.documentElement.style.setProperty('--pad-nav', padNav + 'px');
}
for (const ev of ['load', 'resize', 'orientationchange', 'pageshow']) window.addEventListener(ev, aplicarPadNav);
aplicarPadNav();
// ---------- Como fazer? (técnica do exercício) ----------
let gruposMusc = null; // dados/grupos.json (exercício → grupo muscular)
let tecnicas = null; // dados/como-fazer.json, chave = id da animação
let biblioteca = null; // dados/biblioteca.json (catálogo da Biblioteca de exercícios)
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
  for (const k of [CHAVE, CHAVE_COPIA, CHAVE_DESCARTADOS, CHAVE_BACKUP, CHAVE_BACKUP_EM, CHAVE_CARTAO, CHAVE_BARRA, CHAVE_AGENDA, CHAVE_INSTALAR]) localStorage.removeItem(k); // apagar tudo apaga também as cópias e as preferências
  if (!(await CP.apagarCopias())) console.warn('Cópias automáticas não puderam ser apagadas');
  try { desc = null; tickDescanso(); } catch { /* sem cronômetro */ }
  estado = await estadoNovo();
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
  if (navigator.onLine) reg.update().catch(() => {}); // procura versão nova já na abertura, sem esperar o navegador decidir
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
  try { gruposMusc = await (await fetch('dados/grupos.json')).json(); } catch { gruposMusc = null; }
  try { tecnicas = await (await fetch('dados/como-fazer.json')).json(); } catch { tecnicas = null; } // sem o arquivo, o botão não aparece
  try { biblioteca = B.comGrupos((await (await fetch('dados/biblioteca.json')).json()).exercicios, gruposMusc); } catch { biblioteca = null; } // sem o arquivo, a Biblioteca avisa
  if (!location.hash) location.hash = '#/';
  desenhar(true);
  guardarAgora('dia'); // por trás, sem segurar a abertura
  document.documentElement.dataset.app = 'ok'; try { sessionStorage.removeItem('socorro'); } catch { /* sem sessionStorage */ } // o app abriu (index.html vigia isto)
  if (avisoInicial) { avisar(avisoInicial.texto, avisoInicial.ms, avisoInicial.acao); avisoInicial = null; }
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
