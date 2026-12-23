// Sprint 16: músculos da semana e resumo do mês. Lógica pura (sem DOM), calculada só a partir do histórico.
// O histórico guarda séries de trabalho (o aquecimento nunca entra no registro) e a data do treino; por isso um
// treino editado ou adicionado depois conta na semana/mês da sua data, com as séries que ele tem agora.
import { diaNum, isoDeDiaNum, volumeTotal, recordesPorTreino, somarMes, MESES } from './logica.js';

export const OUTROS = 'Outros';
export const META_SECUNDARIO = 0.5; // grupo secundário conta meia série

const sem = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Grupos do exercício: { principal, secundarios } a partir do `anim` (grupos.json) ou, sem ele, de palavras do nome. */
export function gruposDoExercicio(ex, dados) {
  const m = dados?.exercicios || {};
  const anim = ex?.anim;
  const achado = anim ? (m[anim] || m[String(anim).replace(/^masc\//, '')]) : null;
  if (achado) return { principal: achado.p, secundarios: [...(achado.s || [])].filter((g) => g !== achado.p) };
  const nome = sem(ex?.nome);
  for (const [grupo, termos] of dados?.palavras || []) {
    if (termos.some((t) => new RegExp('(^|[^a-z])' + sem(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(nome))) return { principal: grupo, secundarios: [] };
  }
  return { principal: OUTROS, secundarios: [] };
}

const nSeries = (e) => { const n = Number(e?.seriesFeitas); return Number.isFinite(n) && n > 0 ? n : 0; };

/**
 * Séries por grupo num conjunto de registros. Devolve { grupo: { series, exercicios: [{ nome, series }] } }.
 * Principal conta a série inteira; secundário, meia. Exercício por tempo conta como série. Cada exercício da supersérie
 * já vem como linha própria no registro, então cada um conta uma vez.
 */
export function seriesPorGrupo(registros, dados) {
  const out = {};
  const somar = (grupo, nome, s) => {
    const g = out[grupo] || (out[grupo] = { series: 0, exercicios: [] });
    g.series += s;
    const x = g.exercicios.find((q) => q.nome === nome);
    if (x) x.series += s; else g.exercicios.push({ nome, series: s });
  };
  for (const r of registros || []) for (const e of r.exercicios || []) {
    const s = nSeries(e);
    if (!s) continue;
    const { principal, secundarios } = gruposDoExercicio(e, dados);
    somar(principal, e.nome, s);
    for (const g of secundarios) somar(g, e.nome, s * META_SECUNDARIO);
  }
  for (const g of Object.values(out)) g.exercicios.sort((a, b) => b.series - a.series || a.nome.localeCompare(b.nome, 'pt-BR'));
  return out;
}

/** Segunda a domingo da semana que contém o dia: { ini, fim } em AAAA-MM-DD. */
export function limitesDaSemana(iso) {
  const n = diaNum(iso), seg = n - ((((n + 3) % 7) + 7) % 7);
  return { ini: isoDeDiaNum(seg), fim: isoDeDiaNum(seg + 6) };
}
const noPeriodo = (hist, ini, fim) => (hist || []).filter((r) => r.data >= ini && r.data <= fim);

/**
 * Músculos da semana: grupos com séries nesta semana (segunda a domingo) e na anterior.
 * `grupos`: [{ grupo, series, anterior, exercicios }], na ordem de grupos.json e "Outros" por último; só os que têm série em alguma das duas.
 */
export function musculosDaSemana(historico, hojeIso, dados) {
  const { ini, fim } = limitesDaSemana(hojeIso);
  const atual = seriesPorGrupo(noPeriodo(historico, ini, fim), dados);
  const ant = seriesPorGrupo(noPeriodo(historico, isoDeDiaNum(diaNum(ini) - 7), isoDeDiaNum(diaNum(ini) - 1)), dados);
  const ordem = [...(dados?.grupos || []), OUTROS];
  const grupos = ordem.filter((g) => atual[g] || ant[g]).map((g) => ({
    grupo: g, series: atual[g]?.series || 0, anterior: ant[g]?.series || 0, exercicios: atual[g]?.exercicios || [],
  }));
  const maximo = Math.max(0, ...grupos.map((g) => Math.max(g.series, g.anterior)));
  return { ini, fim, grupos, maximo, vazia: !grupos.some((g) => g.series > 0) };
}

/** Totais de um mês (ano, mes 0-11): treinos, séries, volume (kg), recordes batidos. Recorde = o de recordesDoDia, contado por treino do mês. */
export function totaisDoMes(historico, ano, mes, ateDia = 31) {
  const p = (x) => String(x).padStart(2, '0');
  const ini = `${ano}-${p(mes + 1)}-01`, fim = `${ano}-${p(mes + 1)}-${p(ateDia)}`;
  const regs = noPeriodo(historico, ini, fim);
  let series = 0, volume = 0, recordes = 0;
  for (const r of regs) {
    for (const e of r.exercicios || []) series += nSeries(e);
    volume += volumeTotal(r);
    recordes += recordesPorTreino(historico).get(r).length;
  }
  return { ano, mes, treinos: regs.length, series, volume: Math.round(volume * 100) / 100, recordes };
}

const sentido = (dif) => (dif > 0 ? 'subiu' : dif < 0 ? 'caiu' : 'igual');
/**
 * Resumo do mês com a diferença para o mês anterior: cada métrica vira { valor, anterior, dif, sentido }.
 * Com `hojeIso` no próprio mês, o anterior conta só até o mesmo dia (`parcial`): dia 5 contra os 5 primeiros dias, não contra o mês inteiro.
 */
export function resumoDoMes(historico, ano, mes, hojeIso = null) {
  const parcial = !!hojeIso && hojeIso.slice(0, 7) === `${ano}-${String(mes + 1).padStart(2, '0')}`;
  const a = totaisDoMes(historico, ano, mes), pm = somarMes(ano, mes, -1), b = totaisDoMes(historico, pm.ano, pm.mes, parcial ? Number(hojeIso.slice(8)) : 31);
  const m = (k) => ({ valor: a[k], anterior: b[k], dif: Math.round((a[k] - b[k]) * 100) / 100, sentido: sentido(a[k] - b[k]) });
  return { ano, mes, nome: `${MESES[mes]} ${ano}`, parcial, vazio: a.treinos === 0, temAnterior: b.treinos > 0,
    treinos: m('treinos'), series: m('series'), volume: m('volume'), recordes: m('recordes') };
}

/** Meses navegáveis: do mais antigo com treino (ou o atual) até o mês de hoje. */
export function limitesDeMeses(historico, hojeIso) {
  const [ah, mh] = hojeIso.split('-').map(Number);
  const datas = (historico || []).map((r) => r.data).filter((d) => /^\d{4}-\d{2}/.test(d || '')).sort();
  const max = { ano: ah, mes: mh - 1 };
  if (!datas.length) return { min: max, max };
  const [a, m] = datas[0].split('-').map(Number);
  const min = a * 12 + m - 1 < max.ano * 12 + max.mes ? { ano: a, mes: m - 1 } : max;
  return { min, max };
}
/** Para escolher o mês direto: os anos, do mais novo ao mais antigo, com os 12 meses, quantos treinos cada um tem e se dá para abrir. */
export function mesesParaEscolher(historico, hojeIso) {
  const { min, max } = limitesDeMeses(historico, hojeIso), conta = new Map(), i = (a, m) => a * 12 + m;
  for (const r of historico || []) { const k = String(r.data || '').slice(0, 7); conta.set(k, (conta.get(k) || 0) + 1); }
  return Array.from({ length: max.ano - min.ano + 1 }, (_, n) => max.ano - n).map((ano) => ({ ano, meses: Array.from({ length: 12 }, (_, mes) => (
    { mes, treinos: conta.get(`${ano}-${String(mes + 1).padStart(2, '0')}`) || 0, pode: i(ano, mes) >= i(min.ano, min.mes) && i(ano, mes) <= i(max.ano, max.mes) })) }));
}

/** Séries com vírgula: 12, 12,5. */
export const formatarSeriesGrupo = (n) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10).replace('.', ','));

/** Volume: abaixo de 1.000 kg em kg; de 1.000 kg em diante em toneladas com vírgula ("12,4 t"). */
export function formatarVolumeMes(kg) {
  if (kg < 1000) return String(Math.round(kg)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '\u00a0kg';
  return (Math.round(kg / 100) / 10).toFixed(1).replace('.', ',') + '\u00a0t';
}

/** Diferença escrita: "+3", "−2", "igual" (volume em kg/t). */
export function textoDif(dif, tipo = 'n') {
  if (dif === 0) return 'igual';
  const s = dif > 0 ? '+' : '−', a = Math.abs(dif);
  return s + (tipo === 'volume' ? formatarVolumeMes(a) : formatarSeriesGrupo(a));
}
