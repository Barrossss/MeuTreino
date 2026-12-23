// Força estimada (1RM por Epley) e evolução por exercício. Lógica pura, sem tela.
// Usa a carga e as repetições de cada série (seriesDoExercicio, em logica.js); em registro antigo elas são as mesmas em todas as séries.
import { repsDeCima, seriesDoExercicio, volumeDoExercicio, valorDoRegistro, numeroBR, dataLocal, diaNum, isoDeDiaNum } from './logica.js';

export const MAX_REPS_ESTIMATIVA = 12;
export const TEXTO_FORCA = 'Estimativa da carga que você levantaria uma vez, calculada pelas suas séries. Não é para testar.';

/** Arredonda de 0,5 em 0,5. */
export const arredondarMeio = (n) => Math.round(n * 2) / 2;

/** Epley: carga × (1 + reps/30), arredondada de 0,5 em 0,5. null sem carga, sem reps ou com mais de 12 reps. */
export function epley(carga, reps) {
  if (typeof carga !== 'number' || !(carga > 0)) return null;
  const r = Number(reps);
  if (!Number.isFinite(r) || r < 1 || r > MAX_REPS_ESTIMATIVA) return null;
  return arredondarMeio(carga * (1 + r / 30));
}

/** Força estimada de um exercício do histórico: a da melhor série. Exercício por tempo, sem carga ou só com séries de mais de 12 reps: null. */
export function forcaDoExercicio(e) {
  return seriesDoExercicio(e).reduce((m, s) => { const f = epley(s.carga, s.reps); return f !== null && (m === null || f > m) ? f : m; }, null);
}

/** "58 kg" (vírgula pt-BR, espaço sem quebra). */
export const formatarKg = (n) => `${numeroBR(n)}\u00a0kg`;
/** "Força estimada: 58 kg". */
export const textoForca = (n) => `Força estimada: ${formatarKg(n)}`;

const quando = (r) => r.concluidoEm || r.data;

/** Treinos do exercício (mais antigo primeiro) com carga, séries, reps, volume e força estimada. */
export function treinosDoExercicio(historico, nome) {
  const lista = [];
  for (const r of historico || []) for (const e of r.exercicios || []) {
    if (e.nome !== nome || e.tipo === 'tempo' || valorDoRegistro(e) === null) continue;
    const reps = repsDeCima(e.reps), n = e.seriesFeitas || 0;
    const carga = typeof e.carga === 'number' ? e.carga : 0;
    lista.push({ id: r.id, data: r.data, quando: quando(r), carga, series: n, reps, itens: seriesDoExercicio(e), forca: forcaDoExercicio(e), volume: volumeDoExercicio(e), nota: e.nota || '' });
  }
  return lista.sort((a, b) => a.quando.localeCompare(b.quando));
}

/** "40 × 12, 40 × 10, 35 × 8": as séries do treino (até `max`; o resto vira "…"). */
export function textoSeries(t, max = 6) {
  const itens = t.itens || Array.from({ length: t.series || 0 }, () => ({ carga: t.carga, reps: t.reps }));
  if (!itens.some((s) => s.reps)) return t.carga ? formatarKg(t.carga) : '—';
  return itens.slice(0, max).map((s) => `${s.carga === null ? '—' : numeroBR(s.carga)} × ${s.reps || '—'}`).join(', ') + (itens.length > max ? '…' : '');
}

/** Período: '1m' (30 dias), '3m' (90 dias) ou 'tudo'. */
export function filtrarPeriodo(treinos, periodo, hoje = dataLocal()) {
  const dias = periodo === '1m' ? 30 : periodo === '3m' ? 90 : null;
  if (!dias) return treinos;
  const corte = diaNum(hoje) - dias;
  return treinos.filter((t) => diaNum(t.data) >= corte);
}

/** Um ponto por dia: a melhor força estimada do dia (a melhor série). */
export function pontosForca(treinos) {
  const porDia = new Map();
  for (const t of treinos) if (t.forca !== null && (!porDia.has(t.data) || t.forca > porDia.get(t.data))) porDia.set(t.data, t.forca);
  return [...porDia.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([data, forca]) => ({ data, forca }));
}

/** Melhor marca de carga, de força estimada e de volume num treino, cada uma com a data (a primeira vez que ocorreu). */
export function melhoresMarcas(treinos) {
  const melhor = (campo) => {
    let m = null;
    for (const t of treinos) if (typeof t[campo] === 'number' && t[campo] > 0 && (m === null || t[campo] > m.valor)) m = { valor: t[campo], data: t.data };
    return m;
  };
  return { carga: melhor('carga'), forca: melhor('forca'), volume: melhor('volume') };
}

/** Últimos treinos do exercício, do mais novo para o mais antigo. A nota é a daquele dia, gravada no histórico (treino antigo não tem). */
export function ultimosTreinos(treinos, limite = 8) {
  return [...treinos].reverse().slice(0, limite).map((t) => ({ ...t, texto: textoSeries(t), nota: t.nota || '' }));
}

/** Escala do eixo Y da força: passos redondos cobrindo os valores, 3 a 4 marcas. */
export function escalaForca(valores) {
  const v = valores.filter(Number.isFinite);
  if (!v.length) return { min: 0, max: 30, ticks: [0, 10, 20, 30] };
  const lo = Math.min(...v), hi = Math.max(...v);
  for (const passo of [1, 2, 2.5, 5, 10, 20, 25, 50, 100]) {
    let min = Math.floor(lo / passo) * passo, max = Math.ceil(hi / passo) * passo;
    if (min === max) { min = Math.max(0, min - passo); max += passo; }
    const n = Math.round((max - min) / passo) + 1;
    if (n <= 4) { while (Math.round((max - min) / passo) + 1 < 3) max += passo; return { min, max, ticks: Array.from({ length: Math.round((max - min) / passo) + 1 }, (_, i) => min + i * passo) }; }
  }
  return { min: 0, max: hi, ticks: [0, hi] };
}

/** Tudo da tela de detalhe de um exercício, para o período escolhido. */
export function detalheExercicio(historico, nome, periodo = 'tudo', hoje = dataLocal()) {
  const todos = treinosDoExercicio(historico, nome);
  const doPeriodo = filtrarPeriodo(todos, periodo, hoje);
  const pontos = pontosForca(doPeriodo);
  const xs = pontos.map((p) => diaNum(p.data));
  const a = Math.min(...xs), b = Math.max(...xs);
  const comX = pontos.map((p, i) => ({ ...p, x: b === a ? 0.5 : (xs[i] - a) / (b - a) }));
  const rotulos = !pontos.length ? [] : a === b ? [{ frac: 0.5, data: isoDeDiaNum(a) }]
    : [0, 1 / 3, 2 / 3, 1].map((frac) => ({ frac, data: isoDeDiaNum(Math.round(a + (b - a) * frac)) }));
  return {
    pontos: comX, escala: escalaForca(pontos.map((p) => p.forca)), rotulos,
    marcas: melhoresMarcas(todos), ultimos: ultimosTreinos(todos, 8), temForca: todos.some((t) => t.forca !== null), total: todos.length,
  };
}
