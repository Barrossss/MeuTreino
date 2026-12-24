import { descansoGuardado, lerArquivos, descansoEsquecido } from './abertura.js';
import * as B from './biblioteca.js';
import * as CQ from './conquistas.js';
import * as CP from './copias.js';
import * as L from './logica.js';
import { novidadesDesde } from './novidades.js';
import * as PA from './pausas.js';
import * as T from './treino.js';
import { criarTrilha } from './trilha.js';
import { telaAnalises } from './tela-analises.js';
import { animacoesDoCardio, definirAnimCardio } from './tela-cardio.js';
import { telaEditar, telaPeso, telaTreinoPassado } from './tela-editar.js';
import { miniaturaAnim, telaCompartilharFicha, telaFichas, telaImportarFicha, telaMontarFicha } from './tela-fichas.js';
import { telaGuiado, tickGuiado } from './tela-guiado.js';
import { cartaoInstalar, telaAjuda } from './tela-inicio.js';
import { abrirNovidades, confirmarFolha, definirBiblioteca, definirGruposMusc, definirTecnicas, fecharFolha, gruposMusc, importarArquivo, lembreteAtual, salvarBackup, telaMais } from './tela-mais.js';
import { PAGINA_HISTORICO, definirBuscaHistorico, definirQuantosHistorico, telaConquistas, telaProgresso, telaRecordes } from './tela-progresso.js';
import { aSeguirDoDescanso, atalhoDaProximaSerie, concluir, pararTempoTotal, telaDia, telaExercicio, telaResumo } from './tela-treino.js';
import { CHAVE_CONFORTO, corDoTema, fatorDaLetra, ganhoDoVolume, lerConforto, notasDoSom, temaEfetivo, tripla } from './conforto.js';
import { telaAparencia } from './tela-conforto.js';
import { repetirAoSegurar } from './segurar.js';

// para os outros módulos trocarem o valor (eles só enxergam a variável)
export function definirEstado(v) { estado = v; }
export function definirDesc(v) { desc = v; guardarDescanso(); cobrirTela(); }
export function definirDirPedida(v) { dirPedida = v; }
export function definirDetalheDoHistorico(v) { detalheDoHistorico = v; }
export function definirOpcaoProgresso(v) { opcaoProgresso = v; }

export const CHAVE = 'meutreino:v1';
export const CHAVE_BACKUP = 'meutreino:ultimo-backup'; // AAAA-MM-DD do último backup exportado (fora do estado: o esquema não muda)
export const VERSAO_APP = '0.33.0'; // mostrada em Mais > Sobre
export const CHAVE_BACKUP_EM = 'meutreino:ultimo-backup-em'; // instante (ISO) do último backup: separa o que é novo depois dele
export const CHAVE_CARTAO = 'meutreino:cartao-backup-dispensado'; // AAAA-MM-DD em que o cartão de Hoje foi dispensado (some por 3 dias)
export const CHAVE_COPIA = 'meutreino-copia-atualizacao'; // última cópia de segurança feita antes de atualizar (só uma)
const CHAVE_VERSAO = 'meutreino:versao-app'; // versão do app que gravou os dados por último
export const CHAVE_DESCARTADOS = 'meutreino:dados-descartados'; // o que estava salvo antes de uma restauração ou quando não abriu (nunca apagado sozinho)
export const lerLS = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export const gravarLS = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
export let estado = null;
const $ = (s) => document.querySelector(s);
export const tela = $('#tela');
export const folha = $('#folha');
// tela.append(null) escreveria a palavra "null" na tela: ignora o que é vazio
const anexarOriginal = tela.append.bind(tela);
tela.append = (...nos) => anexarOriginal(...nos.filter((n) => n !== null && n !== undefined && n !== false));

// ---------- ícones (SVG chapado, desenhado aqui) ----------
const ICONES = {
  ampliar: '<path d="M4 4h6.4v2.3H7.9l3.3 3.3-1.6 1.6-3.3-3.3v2.5H4zM20 20h-6.4v-2.3h2.5l-3.3-3.3 1.6-1.6 3.3 3.3v-2.5H20z"/>',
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
  cardio: '<path d="M2 12.5h4.6l2.6-7 5 13 2.8-6h5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  troca: '<path d="M3 8l5-5v3.5h13v3H8V13zM21 16l-5 5v-3.5H3v-3h13V11z"/>',
  compartilhar: '<path d="M12 2l5 5-1.4 1.4L13 5.8V15h-2V5.8L8.4 8.4 7 7zM5 11h3v2H6v7h12v-7h-2v-2h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/>',
  perna: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.5 12.5 12" stroke-width="6.5"/><path d="M12.5 12 10.5 19" stroke-width="4.8"/><path d="M9.5 21.5h7" stroke-width="3"/></g>',
  braco: '<g transform="rotate(-45 12 12)"><rect x="1.5" y="8" width="3.4" height="8" rx="1.3"/><rect x="5.6" y="5.5" width="3.8" height="13" rx="1.5"/><rect x="14.6" y="5.5" width="3.8" height="13" rx="1.5"/><rect x="19.1" y="8" width="3.4" height="8" rx="1.3"/><rect x="9" y="10.7" width="6" height="2.6" rx="1"/></g>'
};
Object.assign(ICONES, CQ.ICONES_CONQUISTA);
export function ico(nome, classe = '') {
  const el = document.createElement('span');
  el.className = 'ico ' + classe; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<svg viewBox="0 0 24 24">' + ICONES[nome] + '</svg>';
  return el;
}

// ---------- utilidades de DOM ----------
export function h(tag, attrs = {}, ...filhos) {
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
export function avisar(msg, ms = 2600, acao = null) {
  const a = $('#aviso'); a.hidden = false; a.classList.toggle('com-acao', !!acao);
  a.replaceChildren(h('span', {}, msg), ...(acao ? [h('button', { type: 'button', onclick: () => { a.hidden = true; acao.fn(); } }, acao.rotulo)] : []));
  clearTimeout(avisar.t); avisar.t = setTimeout(() => (a.hidden = true), ms);
}
/** Aviso de algo apagado, com 7 segundos para voltar atrás. */
export const avisarDesfazer = (msg, desfazer) => avisar(msg, 7000, { rotulo: 'Desfazer', fn: () => { desfazer(); salvar(); redesenhar(); avisar('Pronto, voltou.'); } });
export const desfazerTreino = (reg) => () => { if (!estado.historico.some((r) => r.id === reg.id)) estado.historico = L.historicoOrdenado([reg, ...estado.historico]); };
export const dataBonita = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return `${L.DIAS_CURTOS[dt.getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`;
};

// ---------- conforto (tema etc.): fora dos dados do treino ----------
export let conforto = lerConforto(localStorage.getItem(CHAVE_CONFORTO));
const celularClaro = matchMedia('(prefers-color-scheme: light)');
function aplicarConforto() {
  const raiz = document.documentElement, tema = raiz.dataset.tema = temaEfetivo(conforto.tema, celularClaro.matches);
  if (conforto.cor === 'laranja') { raiz.style.removeProperty('--laranja'); raiz.style.removeProperty('--l'); } else { const c = corDoTema(conforto.cor, tema); raiz.style.setProperty('--laranja', c); raiz.style.setProperty('--l', tripla(c)); }
  if (conforto.movimento === 'menos') raiz.dataset.movimento = 'menos'; else delete raiz.dataset.movimento;
  raiz.style.fontSize = ''; const f = fatorDaLetra(conforto.letra); if (f !== 1) raiz.style.fontSize = `${Math.round(parseFloat(getComputedStyle(raiz).fontSize) * f * 10) / 10}px`;
}
export function mudarConforto(campo, valor) { conforto = { ...conforto, [campo]: valor }; try { localStorage.setItem(CHAVE_CONFORTO, JSON.stringify(conforto)); } catch { /* sem espaço: vale até fechar */ } aplicarConforto(); }
celularClaro.addEventListener('change', aplicarConforto);
// tema por horário: troca sozinho com o app aberto e ao voltar para ele
const conferirHorario = () => { if (conforto.tema === 'horario' && document.documentElement.dataset.tema !== temaEfetivo('horario')) aplicarConforto(); };
setInterval(conferirHorario, 60000); document.addEventListener('visibilitychange', conferirHorario);
aplicarConforto();

// ---------- armazenamento ----------
export function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify({ app: 'MeuTreino', ...estado })); }
  catch { avisar('Não consegui salvar (armazenamento cheio?).'); }
  atualizarTela();
}
let avisoInicial = null; // {texto, ms}: mostrado depois da primeira tela
export const guardarCopia = (copia) => gravarLS(CHAVE_COPIA, L.textoDaCopia(copia));
export const copiaGuardada = () => L.lerCopia(lerLS(CHAVE_COPIA));
// Cópia automática (IndexedDB): uma por dia, sem a pessoa pedir. Roda por trás e não atrapalha se o navegador não deixar.
export const guardarAgora = (motivo) => CP.guardarAutomatica({ estado, texto: L.exportar(estado), dia: L.dataLocal(), versao: VERSAO_APP, motivo }).then((ok) => { if (ok) pintarEstadoCopias(); return ok; });
// linha em Mais > Seus dados; se a tela não está aberta, não faz nada
export async function pintarEstadoCopias() {
  if (!document.getElementById('estado-copias')) return;
  const l = await CP.listarCopias(), el = document.getElementById('estado-copias');
  if (el) el.textContent = l.length ? `Cópias automáticas: ${l.length}. A última é de ${L.dataCompleta(l[0].dia)}, com ${l[0].treinos} ${l[0].treinos === 1 ? 'treino' : 'treinos'}.` : 'Cópias automáticas: nenhuma ainda.';
}
/** A cópia automática mais nova que abre e tem registros: { copia, estado } ou null. */
async function ultimaCopiaBoa() {
  for (const copia of await CP.listarCopias()) { try { const e = L.importar(copia.texto); if (CP.temRegistros(e)) return { copia, estado: e }; } catch { /* ilegível: tenta a anterior */ } }
  return null;
}
export async function estadoNovo(escolher = true) { // 1ª abertura e "apagar tudo": ficha ainda não escolhida (config.ficha = null); a escolha vem depois do nome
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
export let desc = null; // {fim, total, avisou}
let audioCtx = null;
export function audio() {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch { /* sem áudio */ }
}
/** Toca o som escolhido em Aparência e conforto. `notas` serve para o tique da contagem. */
export function bip(notas = notasDoSom(conforto.som)) {
  if (!estado.config.som) return;
  try {
    const ganho = ganhoDoVolume(conforto.volume), t0 = audioCtx.currentTime;
    for (const [freq, ini, dur, onda] of notas) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.type = onda; o.frequency.value = freq; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(ganho, t0 + ini); g.gain.exponentialRampToValueAtTime(0.001, t0 + ini + dur); o.start(t0 + ini); o.stop(t0 + ini + dur + 0.02);
    }
  } catch { /* sem áudio */ }
}
let ultimoTique = null;
/** Tique em 3, 2 e 1 segundos do fim do descanso, se a pessoa ligou. */
export function contarFim(resta) {
  if (conforto.contagem !== 'sim' || resta > 3 || resta < 1) { if (resta > 3) ultimoTique = null; return; }
  if (ultimoTique === resta) return;
  ultimoTique = resta; bip([[660, 0, 0.09, 'sine']]);
}
/** O descanso fica anotado à parte (não faz parte dos treinos nem do backup): se o celular fechar o app, a contagem continua ao abrir de novo. */
export const CHAVE_DESCANSO = 'meutreino:descanso';
function guardarDescanso() { if (desc) gravarLS(CHAVE_DESCANSO, JSON.stringify({ fim: desc.fim, total: desc.total })); else try { localStorage.removeItem(CHAVE_DESCANSO); } catch { /* sem acesso */ } }
export const RAIO_ANEL = 46, CIRC_ANEL = 2 * Math.PI * RAIO_ANEL;
export function iniciarDescanso(segundos) {
  if (!(segundos >= 1)) return;
  audio();
  desc = { fim: Date.now() + segundos * 1000, total: segundos, avisou: false };
  guardarDescanso(); tickDescanso();
}
export function fecharDescanso() { desc = null; guardarDescanso(); redefinirPular(); tickDescanso(); }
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
/** Acabou o descanso e ainda não está pronto: mais alguns segundos, sem abrir o descanso de novo. */
function maisDescanso(s) { if (!desc) return; desc.fim = Date.now() + s * 1000; desc.total = s; desc.avisou = false; guardarDescanso(); tickDescanso(); }
export function ajustarDescanso(ms) { if (!desc) return; desc.fim += ms; desc.total = Math.max(desc.total, Math.ceil((desc.fim - Date.now()) / 1000)); guardarDescanso(); tickDescanso(); }
/** Contagem em tela cheia: para ler de longe, com o celular no chão ou no banco. Vale para os próximos descansos até a pessoa diminuir. */
let descGrande = false;
function mudarTamanhoDoDescanso(grande) { descGrande = grande; tickDescanso(); }
/** Com a contagem cobrindo a tela, o que está atrás não recebe toque nem foco. */
function cobrirTela() { const cobre = !!desc && descGrande && !document.body.classList.contains('guiado'); tela.inert = cobre; $('#abas').inert = cobre; return cobre; }
function pintarSeguir(el) { const b = el.querySelector('.desc-seguir b'), r = rota(); if (!b) return; const t = aSeguirDoDescanso(r[0] === 'ex' ? r[1] : null); if (b.textContent !== t) b.textContent = t; }
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && descGrande && desc && !folha.classList.contains('aberta')) mudarTamanhoDoDescanso(false); });
export const textoTempo = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s));
// O tempo vem sempre da hora de término (Date.now), nunca de contagem de ticks: não atrasa com a tela apagada.
export function tickDescanso() {
  const el = $('#descanso'), grande = cobrirTela(), seguir = () => h('div', { class: 'desc-seguir' }, h('small', {}, 'A seguir'), h('b'));
  if (desc && document.body.classList.contains('guiado')) { tickGuiado(); return; }
  if (!desc) { el.classList.remove('aberto'); el.dataset.modo = ''; return; }
  const resta = Math.ceil((desc.fim - Date.now()) / 1000);
  contarFim(resta);
  if (resta <= 0 && descansoEsquecido(desc.fim)) { fecharDescanso(); return; }
  if (resta <= 0) {
    if (!desc.avisou) { desc.avisou = true; if (estado.config.som) navigator.vibrate?.([300, 150, 300, 150, 300]); bip(); }
    if (el.dataset.modo !== 'fim') {
      el.dataset.modo = 'fim'; el.className = 'descanso fim aberto'; redefinirPular();
      el.replaceChildren(h('div', { class: 'tempo-fim' }, 'Hora da próxima série!', h('small', { class: 'desc-passou' })), seguir(),
        h('div', { class: 'desc-fim-botoes' }, h('button', { class: 'sec', type: 'button', 'aria-label': 'Mais 30 segundos de descanso', onclick: () => maisDescanso(30) }, '+30\u00a0s'), h('button', { onclick: fecharDescanso }, 'OK')));
    }
    const passou = el.querySelector('.desc-passou'), txt = -resta >= 5 ? `Terminou há ${textoTempo(-resta)}${-resta >= 60 ? ' min' : ' s'}` : ''; if (passou.textContent !== txt) passou.textContent = txt;
    el.classList.toggle('grande', grande); if (grande) pintarSeguir(el);
    return;
  }
  const frac = Math.max(0, Math.min(1, (desc.fim - Date.now()) / (desc.total * 1000)));
  if (el.dataset.modo !== 'conta') {
    el.dataset.modo = 'conta'; el.className = 'descanso aberto';
    const anel = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    anel.setAttribute('viewBox', '0 0 100 100'); anel.setAttribute('aria-hidden', 'true');
    anel.innerHTML = `<circle class="anel-fundo" cx="50" cy="50" r="${RAIO_ANEL}"/><circle class="anel-resta" cx="50" cy="50" r="${RAIO_ANEL}" stroke-dasharray="${CIRC_ANEL}"/>`;
    el.replaceChildren(
      h('button', { class: 'desc-diminuir', type: 'button', onclick: () => mudarTamanhoDoDescanso(false) }, ico('baixo'), 'Diminuir'),
      h('div', { class: 'relogio' }, anel, h('div', { class: 'tempo', role: 'timer', 'aria-label': 'Tempo de descanso' }, h('b'), h('small', {}, 'segundos')),
        h('button', { class: 'desc-ampliar', type: 'button', onclick: () => mudarTamanhoDoDescanso(!descGrande) }, ico('ampliar'))),
      seguir(),
      h('div', { class: 'desc-botoes' },
        h('div', { class: 'acoes' }, repetirAoSegurar(h('button', { class: 'mini', 'aria-label': 'Menos 15 segundos' }, '−15\u00a0s'), () => ajustarDescanso(-15000)),
          repetirAoSegurar(h('button', { class: 'mini', 'aria-label': 'Mais 15 segundos' }, '+15\u00a0s'), () => ajustarDescanso(15000))),
        h('button', { class: 'pular', onclick: pedirPular }, 'Pular'), h('span', { class: 'so-leitor', role: 'status' })));
  }
  el.classList.toggle('grande', grande); el.querySelector('.desc-ampliar').setAttribute('aria-label', grande ? 'Diminuir a contagem' : 'Ver a contagem em tela cheia');
  if (grande) pintarSeguir(el);
  el.querySelector('.tempo b').textContent = textoTempo(resta);
  el.querySelector('.anel-resta').style.strokeDashoffset = String(CIRC_ANEL * (1 - frac));
}
setInterval(() => { if (desc) tickDescanso(); }, 250);
document.addEventListener('visibilitychange', () => { if (desc) tickDescanso(); });

// ---------- navegação ----------
const decodificar = (x) => { try { return decodeURIComponent(x); } catch { return x; } }; // link com % quebrado não derruba a tela
export const rota = () => location.hash.replace(/^#\/?/, '').split('/').map(decodificar);
export const ir = (caminho) => { location.hash = '#/' + caminho.map(encodeURIComponent).join('/'); };
export const irSemHistorico = (caminho) => location.replace('#/' + caminho.map(encodeURIComponent).join('/'));
// Profundidade das telas do treino: início 0 > treino 1 > exercício 2. Define o lado de onde a tela entra.
const NIVEL = { '': 0, dia: 1, ex: 2, guiado: 2 };
let nivelAnterior = 0;
export let dirPedida = null; // anterior/próximo escolhe sozinho o lado
export let opcaoProgresso = 'historico'; // lembrada durante a sessão
let abaAtual = 'hoje';
function marcarAba() {
  document.querySelectorAll('#abas [data-aba]').forEach((a) => { a.classList.toggle('ativa', a.dataset.aba === abaAtual); if (a.dataset.aba === abaAtual) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
export function desenhar(animar = false) {
  const r = rota();
  if (r[0] === 'backup') { irSemHistorico(['mais']); return; } // a antiga tela de Backup virou a página Mais
  const prog = L.rotaProgresso(r[0], opcaoProgresso);
  if (prog.progresso && !detalheDoHistorico) opcaoProgresso = prog.opcao; // lembra a última opção usada (o exercício aberto pelo Histórico não conta: voltar cai no Histórico)
  abaAtual = prog.progresso ? 'progresso' : ({ '': 'hoje', dia: 'hoje', ex: 'hoje', guiado: 'hoje', fichas: 'fichas', 'montar-ficha': 'fichas', ajuda: 'mais', aparencia: 'mais', 'compartilhar-ficha': 'fichas', 'importar-ficha': 'fichas', mais: 'mais', resumo: 'progresso', recordes: 'progresso', calendario: 'progresso', editar: 'progresso', 'treino-passado': 'progresso', peso: 'progresso', conquistas: 'progresso', analises: 'progresso' }[r[0]] || 'hoje');
  marcarAba();
  const semNome = !L.nomeValido(estado.nome); // sem nome o app fica bloqueado na tela do nome
  const semFicha = !semNome && L.precisaEscolherFicha(estado); // depois do nome, na 1ª abertura, a pessoa escolhe a ficha
  document.body.classList.toggle('sem-nome', semNome || semFicha);
  const telas = { '': telaInicio, dia: telaDia, ex: telaExercicio, guiado: telaGuiado, progresso: telaProgresso, historico: telaProgresso, evolucao: telaProgresso, fichas: telaFichas, 'compartilhar-ficha': telaCompartilharFicha, 'importar-ficha': telaImportarFicha, mais: telaMais, resumo: telaResumo, recordes: telaRecordes, calendario: telaProgresso, editar: telaEditar, 'treino-passado': telaTreinoPassado, peso: telaPeso, conquistas: telaConquistas, analises: telaAnalises, 'montar-ficha': telaMontarFicha, ajuda: telaAjuda, aparencia: telaAparencia };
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
const mudarDeTela = criarTrilha();
const liberarSaida = (destino) => { saidaLiberada = true; setTimeout(() => { saidaLiberada = false; }, 600); location.hash = destino; };
window.addEventListener('hashchange', () => {
  if (saidaLiberada) saidaLiberada = false;
  else if (estado && !folha.classList.contains('aberta') && conforto.saida !== 'direto' && L.precisaConfirmarSaida(rotaVista, rota()[0], estado.sessao)) {
    // voltar do sistema: o endereço já mudou, mas a tela fica; põe a tela atual de volta no histórico (o próximo voltar pergunta de novo) e pergunta
    const destino = location.hash, p = L.progresso(estado.sessao);
    history.pushState(null, '', hashVisto);
    confirmarFolha('Sair do treino?', `Você marcou ${p.feitas} de ${p.total} séries e ainda não concluiu. As marcações ficam guardadas e você continua depois pela tela inicial.`, 'Sair').then((ok) => { if (ok) liberarSaida(destino); });
    return;
  }
  if (folha.classList.contains('aberta')) fecharFolha();
  const nova = rota(), ponto = mudarDeTela(hashVisto || '#/', location.hash || '#/', tela.scrollTop);
  if (nova[0] !== 'evolucao' || !nova[1]) detalheDoHistorico = false;
  desenhar(true); tela.scrollTop = nova[0] === 'historico' && rolagemHistorico !== null ? rolagemHistorico : ponto;
  if (!['evolucao', 'resumo', 'editar'].includes(nova[0])) { rolagemHistorico = null; if (nova[0] !== 'historico') { definirQuantosHistorico(PAGINA_HISTORICO); definirBuscaHistorico(''); } }
});
// Histórico → exercício ou resumo → voltar: a lista volta no mesmo ponto; o detalhe do exercício sabe de onde foi aberto.
export let rolagemHistorico = null, detalheDoHistorico = false;
export const guardarRolagem = () => { rolagemHistorico = tela.scrollTop; };
export const redesenhar = () => { const y = tela.scrollTop; desenhar(); tela.scrollTop = y; };
// Tocar na aba em que já se está volta ao topo da lista, como nos apps do celular.
document.querySelector('#abas').addEventListener('click', (ev) => { const x = ev.target.closest('a'); if (x && x.classList.contains('ativa') && tela.scrollTop > 0 && (x.getAttribute('href') === location.hash || (x.dataset.aba === 'progresso' && ['historico', 'evolucao', 'calendario'].includes(rota()[0]) && !rota()[1]))) { ev.preventDefault(); tela.scrollTo({ top: 0, behavior: conforto.movimento === 'menos' ? 'auto' : 'smooth' }); } });

// Sair do treino com séries marcadas (voltar ou trocar de aba): pergunta antes. As marcas ficam guardadas.
document.addEventListener('click', (ev) => {
  const a = ev.target.closest?.('a[href^="#/"]');
  if (!a || ev.defaultPrevented || !estado || folha.classList.contains('aberta')) return;
  const destino = a.getAttribute('href').replace(/^#\/?/, '').split('/')[0];
  if (conforto.saida === 'direto' || !L.precisaConfirmarSaida(rota()[0], destino, estado.sessao)) return;
  ev.preventDefault();
  const p = L.progresso(estado.sessao), href = a.getAttribute('href');
  confirmarFolha('Sair do treino?', `Você marcou ${p.feitas} de ${p.total} séries e ainda não concluiu. As marcações ficam guardadas e você continua depois pela tela inicial.`, 'Sair').then((ok) => { if (ok) liberarSaida(href); });
}, true);

// ---------- Sessão (treino em andamento) ----------
export function limparSessaoVelha() {
  const s = estado.sessao;
  if (s && ((s.data !== L.dataLocal() && !L.sessaoTemMarcas(s)) || !L.acharTreino(estado, s.treinoId))) { estado.sessao = null; salvar(); }
}
export function pedirTrocaDeTreino(t) {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/' }, ico('voltar'), 'Início')));
  confirmarFolha('Trocar de treino?', `Você tem séries marcadas em outro treino. Começar o ${t.nome} apaga essas marcações.`, 'Começar', true).then((ok) => {
    if (!ok) { irSemHistorico(['']); return; }
    estado.sessao = L.iniciarSessao(t); salvar(); redesenhar();
  });
}
// Garante que existe uma sessão do treino t. Se há outra com séries marcadas, pergunta antes de trocar.
export function abrirSessao(t) {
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
    const t = L.acharTreino(estado, andamento.id), p = andamento.p, velho = s.data !== L.dataLocal(); // ficou aberto de outro dia: o registro sai no dia em que foi feito
    const ontem = L.dataLocal(new Date(Date.now() - 864e5)) === s.data, quando = ontem ? 'de ontem' : 'de ' + dataBonita(s.data).replace(/\/\d{4}$/, '');
    tela.append(h('a', { class: 'card destaque continuar', href: '#/dia/' + encodeURIComponent(t.id) },
      h('div', { class: 'cresce' }, h('div', { class: 'etiqueta' }, velho ? `Treino ${quando} não concluído` : 'Continuar treino'), h('div', { class: 'nome grande-nome' }, t.nome),
        h('div', { class: 'mudo' }, `${p.feitas} de ${p.total} séries feitas`), barra(p.feitas, p.total)), ico('seta')));
    if (velho) tela.append(h('button', { class: 'grande', id: 'concluir-velho', style: 'margin:0 0 12px', onclick: concluir }, ico('check'), `Concluir o treino ${quando}`));
    const direto = velho ? null : atalhoDaProximaSerie(); if (direto) tela.append(h('a', { class: 'btn sec grande', id: 'proxima-serie', href: direto.href, 'aria-label': `Ir para a próxima série: ${direto.texto}` }, ico('play'), h('span', { class: 'corta' }, direto.texto)));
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
// meta da semana: anel pequeno dentro do fluxo da página (nada fixo no topo)
function cartaoMeta() {
  const hoje = L.dataLocal(), p = L.progressoMeta(estado.historico, hoje, estado.config.metaSemanal), c = 2 * Math.PI * 17, pausa = PA.pausaEm(estado.pausas, hoje);
  const seqMeta = CQ.sequenciaMeta(estado.historico, hoje, estado.config.metaSemanal, estado.pausas);
  const seq = seqMeta ? h('div', { class: 'seq-meta', id: 'seq-meta' }, ico('chama'), CQ.textoSequenciaMeta(seqMeta)) : null;
  if (pausa) { // nas férias não há cobrança: o cartão só diz que a pessoa está em pausa
    return h('div', { class: 'card meta pausada', id: 'meta-semana', role: 'img', 'aria-label': PA.textoEmPausa(pausa) }, h('span', { class: 'anel-meta', 'aria-hidden': 'true' }, ico('pausa')),
      h('div', { class: 'cresce' }, h('div', { class: 'nome' }, PA.textoEmPausa(pausa)), h('div', { class: 'mudo' }, 'A sequência fica guardada.'), seq));
  }
  const anel = h('span', { class: 'anel-meta', 'aria-hidden': 'true' });
  anel.innerHTML = `<svg viewBox="0 0 40 40"><circle class="anel-fundo" cx="20" cy="20" r="17"/><circle class="anel-resta" cx="20" cy="20" r="17" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p.fracao)}"/></svg>`;
  if (p.batida) anel.append(ico('check'));
  return h('div', { class: 'card meta' + (p.batida ? ' batida' : ''), id: 'meta-semana', role: 'img', 'aria-label': L.textoMeta(p) }, anel,
    h('div', { class: 'cresce' }, h('div', { class: 'nome' }, L.textoMeta(p)), h('div', { class: 'mudo' }, p.batida ? 'Meta da semana batida' : 'Meta da semana'), seq));
}
// barra de progresso: a largura é um scaleX, então cresce suave (só transform)
export const ultimaBarra = new Map();
export function barra(feitas, total, chave = 'x') {
  const f = total ? feitas / total : 0;
  const i = h('i', { style: `transform:scaleX(${ultimaBarra.has(chave) ? ultimaBarra.get(chave) : f})` });
  if (ultimaBarra.has(chave) && ultimaBarra.get(chave) !== f) requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transform = `scaleX(${f})`; }));
  ultimaBarra.set(chave, f);
  return h('div', { class: 'barra' }, i);
}

/** "6 exercícios · cerca de 50 min" (o tempo vem dos últimos treinos daquele dia ou, sem eles, de uma estimativa da ficha). */
export const resumoDoDia = (t) => [`${t.exercicios.length} exercício${t.exercicios.length === 1 ? '' : 's'}`, T.textoPrevisto(T.minutosPrevistos(t, estado.historico))].filter(Boolean).join(' · ');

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

function usarDados({ grupos, tecnicas, biblioteca, cardio }) {
  definirGruposMusc(grupos || null);
  definirTecnicas(tecnicas || null); // sem o arquivo, o botão não aparece
  try { definirBiblioteca(biblioteca ? B.comGrupos(biblioteca.exercicios, gruposMusc) : null); } catch { definirBiblioteca(null); } // sem o arquivo, a Biblioteca avisa
  definirAnimCardio(cardio?.animacoes || []);
}
/** Mostra na tela o que acabou de chegar, menos se a pessoa está digitando ou com uma folha aberta: aí aparece na próxima tela. */
function atualizarSemAtrapalhar() {
  if (!estado || folha.classList.contains('aberta') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) return;
  redesenhar();
}
async function iniciar() {
  await carregar();
  // os quatro ao mesmo tempo e com prazo: se um não responder, o app abre assim mesmo e o usa quando chegar
  let lidos = null; const tarde = {}, usar = () => usarDados({ ...lidos, ...tarde }); // tarde = o que passou do prazo
  lidos = await lerArquivos({ grupos: 'dados/grupos.json', tecnicas: 'dados/como-fazer.json', biblioteca: 'dados/biblioteca.json', cardio: 'dados/cardio.json' }, { aoChegar: (nome, v) => { tarde[nome] = v; if (lidos) { usar(); atualizarSemAtrapalhar(); } } });
  usar();
  if (!location.hash) location.hash = '#/';
  if (!desc && L.sessaoTemMarcas(estado.sessao)) desc = descansoGuardado(lerLS(CHAVE_DESCANSO)); // o celular fechou o app no meio do descanso
  desenhar(true); if (desc) tickDescanso();
  guardarAgora('dia'); // por trás, sem segurar a abertura
  document.documentElement.dataset.app = 'ok'; try { sessionStorage.removeItem('socorro'); } catch { /* sem sessionStorage */ } // o app abriu (index.html vigia isto)
  if (avisoInicial) { avisar(avisoInicial.texto, avisoInicial.ms, avisoInicial.acao); avisoInicial = null; }
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      vigiarVersaoNova(reg);
      // aquece o cache das animações (o service worker guarda o que existir)
      if (navigator.onLine) for (const t of estado.treinos) for (const e of t.exercicios) if (e.anim) fetch(`animacoes/${e.anim}.webp`).catch(() => {});
      if (navigator.onLine) for (const a of animacoesDoCardio()) fetch(`animacoes/${a}.webp`).catch(() => {});
    } catch (e) { console.warn('Service worker indisponível', e); }
  }
}
iniciar();
