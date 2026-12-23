// Sprint 16: sequência de semanas batendo a meta e conquistas.
// Tudo é calculado a partir do histórico (nada é gravado): apagar ou editar um treino pode fazer uma conquista deixar de valer.
import { diaNum, lerMeta, volumeTotal, recordesPorTreino, valorDoRegistro, formatarVolume, dataCompleta } from './logica.js';
import { semanaTemPausa, soPausaEntre } from './pausas.js';

const mod = (a, b) => ((a % b) + b) % b;
const segundaDe = (n) => n - mod(n + 3, 7); // semana = segunda a domingo (mesmo critério do resto do app)
const quando = (r) => r.concluidoEm || r.data;
const cronologico = (historico) => [...historico].filter((r) => r && /^\d{4}-\d{2}-\d{2}$/.test(r.data || '')).sort((a, b) => a.data.localeCompare(b.data) || quando(a).localeCompare(quando(b)));

// ---------- semanas que bateram a meta ----------
/**
 * Semanas (segunda a domingo) em que a pessoa treinou em `meta` dias diferentes ou mais.
 * Devolve, em ordem, { seg (nº do dia da segunda), data (dia em que a meta foi batida) }.
 */
export function semanasQueBateram(historico, meta) {
  const m = lerMeta(meta), por = new Map();
  for (const r of historico) {
    if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(r.data || '')) continue;
    const seg = segundaDe(diaNum(r.data));
    if (!por.has(seg)) por.set(seg, new Set());
    por.get(seg).add(r.data);
  }
  return [...por.entries()].filter(([, dias]) => dias.size >= m).map(([seg, dias]) => ({ seg, data: [...dias].sort()[m - 1] })).sort((a, b) => a.seg - b.seg);
}

/** Maior sequência de semanas seguidas já batendo a meta, e a data em que cada tamanho foi alcançado. Semanas de férias no meio não quebram. */
function sequenciasHistoricas(historico, meta, pausas) {
  const semanas = semanasQueBateram(historico, meta), datas = []; // datas[n-1] = data em que a sequência chegou a n
  let corrida = 0, maior = 0, ant = null;
  for (const s of semanas) {
    corrida = ant !== null && soPausaEntre(pausas, ant, s.seg) ? corrida + 1 : 1; ant = s.seg;
    maior = Math.max(maior, corrida);
    if (!datas[corrida - 1] || s.data < datas[corrida - 1]) datas[corrida - 1] = s.data;
  }
  return { maior, datas };
}

/**
 * Semanas seguidas batendo a meta até `hojeIso`. A semana de hoje entra assim que bate a meta;
 * se ainda não bateu, ela não zera a sequência (a conta parte da semana passada).
 * Semana com pausa (férias) que não bateu a meta não quebra nem soma.
 */
export function sequenciaMeta(historico, hojeIso, meta, pausas = []) {
  const set = new Set(semanasQueBateram(historico.filter((r) => r.data <= hojeIso), meta).map((s) => s.seg)), primeira = Math.min(...set);
  let seg = segundaDe(diaNum(hojeIso));
  if (!set.has(seg)) seg -= 7;
  let n = 0;
  for (; seg >= primeira; seg -= 7) {
    if (set.has(seg)) n++;
    else if (!semanaTemPausa(pausas, seg)) break;
  }
  return n;
}

/** "3 semanas seguidas batendo a meta"; vazio quando é zero. */
export function textoSequenciaMeta(n) {
  if (!(n > 0)) return '';
  return n === 1 ? '1 semana batendo a meta' : `${n} semanas seguidas batendo a meta`;
}

// ---------- definição das conquistas ----------
export const TREINOS = [1, 10, 25, 50, 100, 200];
export const SEMANAS = [2, 4, 8, 12, 26, 52];
export const VOLUMES_T = [1, 10, 50, 100, 500];
export const RECORDES = [1, 10, 50];

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Ícones (path de 24×24, preenchidos, cor pelo currentColor). Entram no ICONES do app. */
export const ICONES_CONQUISTA = {
  medalha: '<path d="M7 2h4l1 4.2L13 2h4l-3 6.4a6.5 6.5 0 1 1-4 0zM12 11a4.3 4.3 0 1 0 .01 0zM12 12.8l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 14.9l2-.3z"/>',
  chama: '<path d="M12 2c.6 3.2 4.5 5.3 4.5 10a4.5 4.5 0 0 1-9 0c0-1.7.7-2.9 1.6-3.9.2 1.2.8 2 1.6 2.4C10.2 7.6 10.6 4.5 12 2zM12 21a6.5 6.5 0 0 0 6.5-6.5c0-1.6-.5-3-1.3-4.2.1 4.3-2.2 6.2-4.3 6.2-1.2 0-2-.7-2.2-1.7-1.8 1.2-2.7 2.7-2.7 4.4A3.8 3.8 0 0 0 12 21z" fill-rule="evenodd"/>',
  trofeu: '<path d="M6 3h12v2.5h3V8a4 4 0 0 1-4 4h-.4A6 6 0 0 1 13 15.9V18h3v2.5H8V18h3v-2.1A6 6 0 0 1 7.4 12H7a4 4 0 0 1-4-4V5.5h3zm0 4.5H5.5V8A1.5 1.5 0 0 0 7 9.5zm12 0V9.5A1.5 1.5 0 0 0 19.5 8v-.5z"/>',
  halter: '<path d="M7 4h2.5v16H7zM14.5 4H17v16h-2.5zM2.5 8H5v8H2.5zM19 8h2.5v8H19zM9.5 10.8h5v2.4h-5z"/>',
  peso: '<path d="M8.5 4h7l2.2 3H20l1.5 13h-19L4 7h2.3zm1.2 2.5L9 7.5h6l-.7-1zM12 10a3 3 0 1 0 .01 0z" fill-rule="evenodd"/>',
  calendario: '<path d="M7 2h2v2h6V2h2v2h2.5A1.5 1.5 0 0 1 21 5.5v14a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5v-14A1.5 1.5 0 0 1 4.5 4H7zM5 10v9h14v-9zm2.2 1.6 1.4-1.4 1.6 1.6-1.4 1.4zM11 13.5h2v2h-2zM14.8 13.5h2v2h-2z" fill-rule="evenodd"/>',
  dobro: '<path d="M12 2l7 7h-4.5v5h-5V9H5zM4 17h16v2.5H4zM6 21h12v1.5H6z"/>',
  cadeado: '<path d="M12 2a5 5 0 0 1 5 5v2.5h1A1.5 1.5 0 0 1 19.5 11v9a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20v-9A1.5 1.5 0 0 1 6 9.5h1V7a5 5 0 0 1 5-5zm0 2.2A2.8 2.8 0 0 0 9.2 7v2.5h5.6V7A2.8 2.8 0 0 0 12 4.2zM11 13.5h2v4h-2z" fill-rule="evenodd"/>',
};

/** Fatos do histórico usados pelas conquistas (um passo só, em ordem do tempo). */
function fatos(historico, { meta, diasFicha = 0, idsFicha = null, pausas = [] } = {}) {
  const lista = cronologico(historico);
  // treinos feitos e volume acumulado: data em que cada marca foi cruzada
  const dataTreino = {}, dataVolume = {}, dataRecorde = {};
  let nT = 0, vol = 0, nR = 0;
  for (const r of lista) {
    nT++; vol += volumeTotal(r);
    for (const a of TREINOS) if (nT >= a && !dataTreino[a]) dataTreino[a] = r.data;
    for (const t of VOLUMES_T) if (vol >= t * 1000 && !dataVolume[t]) dataVolume[t] = r.data;
    nR += recordesPorTreino(historico).get(r).length;
    for (const a of RECORDES) if (nR >= a && !dataRecorde[a]) dataRecorde[a] = r.data;
  }
  // semanas: dias distintos e treinos distintos da ficha
  const semanas = new Map();
  for (const r of lista) {
    const seg = segundaDe(diaNum(r.data));
    if (!semanas.has(seg)) semanas.set(seg, { dias: new Map(), ids: new Map() });
    const s = semanas.get(seg);
    if (!s.dias.has(r.data)) s.dias.set(r.data, r.data);
    if (r.treinoId && (!idsFicha || idsFicha.has(r.treinoId)) && !s.ids.has(r.treinoId)) s.ids.set(r.treinoId, r.data);
  }
  let melhorDias = 0, dataTresDias = null, melhorFicha = 0, dataFichaCompleta = null;
  for (const s of [...semanas.entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1])) {
    const dias = [...s.dias.keys()].sort();
    melhorDias = Math.max(melhorDias, dias.length);
    if (dias.length >= 3 && (!dataTresDias || dias[2] < dataTresDias)) dataTresDias = dias[2];
    if (diasFicha > 0) {
      const datas = [...s.ids.values()].sort();
      melhorFicha = Math.max(melhorFicha, Math.min(datas.length, diasFicha));
      if (datas.length >= diasFicha && (!dataFichaCompleta || datas[diasFicha - 1] < dataFichaCompleta)) dataFichaCompleta = datas[diasFicha - 1];
    }
  }
  // força: carga atual de um exercício (por nome) em relação à primeira carga registrada
  const base = new Map(); let melhorRazao = 0, dataDobro = null, exDobro = null;
  for (const r of lista) for (const e of r.exercicios || []) {
    if (e.tipo === 'tempo') continue;
    const c = valorDoRegistro(e);
    if (typeof c !== 'number' || !(c > 0)) continue;
    if (!base.has(e.nome)) { base.set(e.nome, c); continue; }
    const razao = c / base.get(e.nome);
    melhorRazao = Math.max(melhorRazao, razao);
    if (razao >= 2 && (!dataDobro || r.data < dataDobro)) { dataDobro = r.data; exDobro = e.nome; }
  }
  const seq = sequenciasHistoricas(historico, meta, pausas);
  return { nTreinos: nT, volume: vol, nRecordes: nR, dataTreino, dataVolume, dataRecorde, seq, melhorDias, dataTresDias, melhorFicha, dataFichaCompleta, melhorRazao, dataDobro, exDobro };
}

/**
 * Todas as conquistas, na ordem da tela. Cada uma:
 * { id, grupo, titulo, descricao, icone, conquistada, data (AAAA-MM-DD ou null), atual, alvo, fracao (0 a 1), faltam (texto, "" se conquistada), extra }.
 * `ctx`: { meta (config.metaSemanal), diasFicha (nº de dias de treino da ficha), idsFicha (Set com os ids dos treinos da ficha) }.
 */
export function conquistas(historico, ctx = {}) {
  const f = fatos(historico || [], ctx), lista = [];
  const add = (c) => { const conquistada = !!c.data; lista.push({ extra: null, ...c, conquistada, data: c.data || null, fracao: conquistada ? 1 : Math.max(0, Math.min(1, c.atual / c.alvo)), faltam: conquistada ? '' : c.faltam }); };
  for (const a of TREINOS) add({ id: `treinos-${a}`, grupo: 'Treinos feitos', titulo: a === 1 ? 'Primeiro treino' : `${a} treinos`, icone: a === 1 ? 'medalha' : 'halter',
    descricao: a === 1 ? 'Você concluiu o primeiro treino. O começo é o mais difícil.' : `Você concluiu ${a} treinos. Que constância!`,
    data: f.dataTreino[a], atual: f.nTreinos, alvo: a, faltam: `faltam ${plural(a - f.nTreinos, 'treino', 'treinos')}` });
  for (const a of SEMANAS) add({ id: `semanas-${a}`, grupo: 'Sequência de semanas', titulo: `${a} semanas seguidas`, icone: 'chama',
    descricao: `Você bateu a meta semanal por ${a} semanas seguidas.`,
    data: f.seq.datas[a - 1], atual: f.seq.maior, alvo: a, faltam: `faltam ${plural(a - f.seq.maior, 'semana', 'semanas')} seguidas` });
  for (const a of VOLUMES_T) add({ id: `volume-${a}`, grupo: 'Volume levantado', titulo: `${a} ${a === 1 ? 'tonelada' : 'toneladas'}`, icone: 'peso',
    descricao: `Somando todas as séries, você já levantou ${a} ${a === 1 ? 'tonelada' : 'toneladas'} (${formatarVolume(a * 1000)}).`,
    data: f.dataVolume[a], atual: f.volume, alvo: a * 1000, faltam: `faltam ${formatarVolume(Math.max(0, a * 1000 - f.volume))}` });
  for (const a of RECORDES) add({ id: `recordes-${a}`, grupo: 'Recordes', titulo: a === 1 ? 'Primeiro recorde' : `${a} recordes`, icone: 'trofeu',
    descricao: a === 1 ? 'Você passou a sua melhor carga num exercício.' : `Você bateu ${a} recordes de carga.`,
    data: f.dataRecorde[a], atual: f.nRecordes, alvo: a, faltam: `faltam ${plural(a - f.nRecordes, 'recorde', 'recordes')}` });
  add({ id: 'constancia-3dias', grupo: 'Constância', titulo: '3 dias na mesma semana', icone: 'calendario',
    descricao: 'Você treinou em 3 dias diferentes de uma mesma semana.', data: f.dataTresDias, atual: f.melhorDias, alvo: 3,
    faltam: `treine em 3 dias diferentes numa semana (melhor: ${f.melhorDias})` });
  const dF = Math.max(0, ctx.diasFicha || 0);
  add({ id: 'constancia-ficha', grupo: 'Constância', titulo: 'Ficha completa na semana', icone: 'calendario',
    descricao: 'Você fez todos os dias da sua ficha numa mesma semana.', data: dF > 0 ? f.dataFichaCompleta : null, atual: f.melhorFicha, alvo: Math.max(1, dF),
    faltam: dF > 0 ? `faça os ${dF} dias da ficha numa semana (melhor: ${f.melhorFicha})` : 'cadastre treinos na ficha' });
  add({ id: 'forca-dobro', grupo: 'Força', titulo: 'Carga dobrada', icone: 'dobro',
    descricao: f.exDobro ? `Você dobrou a carga inicial de ${f.exDobro}.` : 'Você dobrou a carga inicial de um exercício.', data: f.dataDobro, atual: f.melhorRazao, alvo: 2,
    faltam: 'dobre a carga inicial de um exercício', extra: f.exDobro });
  return lista;
}

/** Conquistas que valem depois do treino e não valiam antes. `antes` e `depois` são históricos. */
export function conquistasNovas(antes, depois, ctx = {}) {
  const tinha = new Set(conquistas(antes, ctx).filter((c) => c.conquistada).map((c) => c.id));
  return conquistas(depois, ctx).filter((c) => c.conquistada && !tinha.has(c.id));
}

/** Contexto das conquistas a partir do estado do app. */
export function contextoConquistas(estado) {
  const treinos = estado?.treinos || [];
  return { meta: estado?.config?.metaSemanal, diasFicha: treinos.length, idsFicha: new Set(treinos.map((t) => t.id)), pausas: estado?.pausas };
}

/** Resumo para a lista: quantas já foram ganhas. */
export function placarConquistas(lista) { return { ganhas: lista.filter((c) => c.conquistada).length, total: lista.length }; }

/** Texto de data de uma conquista ("12/03/2026" no formato do app). */
export function textoDataConquista(c) { return c.data ? dataCompleta(c.data) : ''; }

