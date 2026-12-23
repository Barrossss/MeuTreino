// Sprint 23 (0.22.0): dados à prova de perda. Cópias automáticas neste aparelho (IndexedDB, separado do armazenamento principal) e juntar backups.
// A primeira parte é lógica pura; a segunda (guarda) fala com o navegador e nunca derruba o app: se ele não deixar, devolve vazio.
import { historicoOrdenado, normalizarPeso, novoId, dataCompleta, lerMetasCarga } from './logica.js';
import { normalizarPausas, unirPausas } from './pausas.js';
import { juntarCardio } from './cardio.js';

export const COPIAS_POR_DIA = 7, COPIAS_POR_MES = 3;

/**
 * Quais cópias ficam: a última de cada um dos 7 dias mais recentes e, antes disso, a última de cada um dos 3 meses anteriores.
 * `copias`: [{ id (instante ISO), dia (AAAA-MM-DD) }]. Devolve os ids que ficam.
 */
export function copiasQueFicam(copias) {
  const ordem = [...copias].sort((a, b) => b.id.localeCompare(a.id)), dias = new Set(), meses = new Set(), ficam = new Set();
  for (const c of ordem) {
    if (dias.has(c.dia)) continue;
    if (dias.size < COPIAS_POR_DIA) { dias.add(c.dia); ficam.add(c.id); continue; }
    const mes = c.dia.slice(0, 7);
    if (!meses.has(mes) && meses.size < COPIAS_POR_MES) { meses.add(mes); ficam.add(c.id); }
  }
  return ficam;
}

/** Há algo que a pessoa registrou e que valha guardar (treino, cardio ou férias)? Ficha, nome e ajustes sozinhos não contam. */
export const temRegistros = (estado) => !!(estado?.historico?.length || estado?.cardio?.length || estado?.pausas?.length);
/** Vale guardar? Só com algum registro e se algo mudou desde a última cópia (o instante da exportação não conta como mudança). */
export function valeGuardar(estado, ultimoTexto) {
  if (!temRegistros(estado)) return false;
  const essencia = (o) => { const { exportadoEm: _e, sessao: _s, ...r } = typeof o === 'string' ? JSON.parse(o) : o; return JSON.stringify(r); };
  if (!ultimoTexto) return true;
  try { return essencia(ultimoTexto) !== essencia({ app: 'MeuTreino', ...estado }); } catch { return true; }
}

/** " e 3 de cardio", para completar o resumo dos treinos; vazio sem cardio. */
export const textoDoCardio = (estado) => (estado?.cardio?.length ? ` e ${estado.cardio.length} de cardio` : '');
/** "45 treinos, de 02/06/2026 a 21/12/2026" */
export function resumoDosTreinos(historico) {
  const n = historico.length;
  if (!n) return 'nenhum treino';
  const datas = historico.map((r) => r.data).sort(), a = dataCompleta(datas[0]), b = dataCompleta(datas[n - 1]);
  return `${n} ${n === 1 ? 'treino' : 'treinos'}, ${a === b ? `em ${a}` : `de ${a} a ${b}`}`;
}

/** Mesmo treino? Pelo id ou, se vieram de lugares diferentes, pelo dia, nome e instante de conclusão. */
const chaveDoTreino = (r) => [r.data, r.treinoNome, r.concluidoEm || ''].join('|');
/**
 * Junta dois históricos sem repetir treino: { historico, novos, repetidos }. Do repetido fica o editado por último (sem edição nos dois, o que já estava aqui).
 */
export function juntarHistorico(atual, outro) {
  const porId = new Map(atual.map((r) => [r.id, r])), porChave = new Map(atual.map((r) => [chaveDoTreino(r), r]));
  let novos = 0, repetidos = 0; const saida = new Map(atual.map((r) => [r, r]));
  for (const r of outro) {
    const aqui = (r.id && porId.get(r.id)) || porChave.get(chaveDoTreino(r));
    if (aqui) { repetidos++; if ((r.editadoEm || '') > ((saida.get(aqui) || aqui).editadoEm || '')) saida.set(aqui, { ...r, id: aqui.id }); continue; }
    const novo = r.id ? r : { ...r, id: novoId('h') };
    novos++; saida.set(novo, novo); porId.set(novo.id, novo); porChave.set(chaveDoTreino(novo), novo);
  }
  return { historico: historicoOrdenado([...saida.values()]), novos, repetidos };
}
/**
 * Junta um backup ao que está no app: treinos, cardio, peso, metas e férias dos dois lados. Fichas, semana, nome, configurações e o treino em andamento ficam como estão aqui.
 * Devolve { estado, novos, repetidos, pesos, cardios (quantos entram), ferias (a junção mudou as férias daqui?) }.
 */
export function juntarBackup(estado, outro) {
  const { historico, novos, repetidos } = juntarHistorico(estado.historico, outro.historico);
  const antes = estado.peso || [], dias = new Set(antes.map((p) => p.data)), pesosNovos = (outro.peso || []).filter((p) => !dias.has(p.data));
  const metas = { ...lerMetasCarga(outro.metas), ...lerMetasCarga(estado.metas) }; // se há nos dois, vale a daqui
  const pausas = unirPausas(estado.pausas, outro.pausas), ferias = JSON.stringify(pausas) !== JSON.stringify(normalizarPausas(estado.pausas));
  const { cardio, novos: cardios } = juntarCardio(estado.cardio, outro.cardio);
  const { metas: _m, pausas: _p, cardio: _c, ...base } = estado;
  return { estado: { ...base, historico, peso: normalizarPeso([...antes, ...pesosNovos]), ...(Object.keys(metas).length ? { metas } : {}), ...(pausas.length ? { pausas } : {}), ...(cardio.length ? { cardio } : {}) }, novos, repetidos, pesos: pesosNovos.length, cardios, ferias };
}

// ---------- guarda: IndexedDB ----------
const BANCO = 'meutreino-copias', LOJA = 'copias';
const comPrazo = (p, ms = 3000) => Promise.race([p, new Promise((_, falha) => setTimeout(() => falha(new Error('demorou demais')), ms))]); // há Safari que trava ao abrir o banco
const pedido = (r) => new Promise((ok, falha) => { r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
function abrir() {
  return comPrazo(new Promise((ok, falha) => {
    if (!globalThis.indexedDB) { falha(new Error('sem IndexedDB')); return; }
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA, { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); r.onblocked = () => falha(new Error('banco ocupado'));
  }));
}
async function comLoja(modo, f) {
  const db = await abrir();
  try {
    const tx = db.transaction(LOJA, modo), fim = new Promise((ok, falha) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => falha(tx.error); });
    const r = await comPrazo(f(tx.objectStore(LOJA))); await comPrazo(fim); return r;
  } finally { db.close(); }
}
/** Cópias guardadas, da mais nova para a mais antiga: [{ id, dia, motivo, versao, treinos, texto }]. Sem acesso: []. */
export async function listarCopias() {
  try { return (await comLoja('readonly', (l) => pedido(l.getAll()))).sort((a, b) => b.id.localeCompare(a.id)); } catch (e) { console.warn('Cópias automáticas indisponíveis', e?.message); return []; }
}
/** Guarda uma cópia (se algo mudou) e tira as que passaram do limite. Devolve true se guardou. */
export async function guardarAutomatica({ estado, texto, dia, versao, motivo = 'dia' }) {
  try {
    const todas = await comLoja('readonly', (l) => pedido(l.getAll())), ultima = todas.reduce((m, c) => (!m || c.id > m.id ? c : m), null);
    if (!valeGuardar(estado, ultima?.texto)) return false;
    const nova = { id: new Date().toISOString(), dia, motivo, versao, treinos: estado.historico.length, texto }, ficam = copiasQueFicam([...todas, nova]);
    await comLoja('readwrite', async (l) => { l.put(nova); for (const c of todas) if (!ficam.has(c.id)) l.delete(c.id); });
    return true;
  } catch (e) { console.warn('Não guardei a cópia automática', e?.message); return false; }
}
/** Apaga todas as cópias ("Apagar todos os dados"). */
export async function apagarCopias() { try { await comLoja('readwrite', async (l) => { l.clear(); }); return true; } catch { return false; } }
/** Pede ao navegador para não descartar os dados quando faltar espaço. Devolve true/false, ou null se ele não informa. */
export async function protegerArmazenamento() {
  try { if (!navigator.storage?.persisted) return null; return (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch { return null; }
}
