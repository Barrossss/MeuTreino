// Sprint 18 (0.17.0): treinar melhor. Comparação com o último treino igual, tempo previsto e cargas de aquecimento.
// Lógica pura, sem tela: tudo sai da ficha e do histórico, nada novo é guardado.
import { duracaoSegundos, volumeTotal, seriesDoRegistro, seriesDoExercicio, valorDoRegistro, repsDeCima, ehTempo, paresSuperserie, TEMPO_PADRAO, DIAS, diaNum, rotulosSuperserie, descricaoSeries } from './logica.js';

const quando = (r) => r.concluidoEm || r.data;
const somaReps = (e) => seriesDoExercicio(e).reduce((n, s) => n + s.reps, 0);

/** O treino anterior do mesmo dia da ficha (pelo id; registro sem id, pelo nome), ou null. */
export function treinoAnterior(historico, registro) {
  const mesmo = (r) => (registro.treinoId ? r.treinoId === registro.treinoId : r.treinoNome === registro.treinoNome);
  return (historico || []).filter((r) => r.id !== registro.id && mesmo(r) && quando(r) < quando(registro))
    .reduce((m, r) => (!m || quando(r) > quando(m) ? r : m), null);
}

/**
 * Compara o treino com o anterior do mesmo dia: { data, volume, series, subiram }. `subiram` lista os exercícios que melhoraram:
 * carga (ou tempo) maior, ou a mesma carga com mais repetições no total ({ nome, tipo: 'carga'|'tempo'|'reps', de, para }). null se é o primeiro.
 */
export function compararComAnterior(historico, registro) {
  const antes = treinoAnterior(historico, registro);
  if (!antes) return null;
  const dif = (f) => { const agora = f(registro), era = f(antes); return { agora, antes: era, dif: Math.round((agora - era) * 100) / 100 }; };
  const subiram = [];
  for (const e of registro.exercicios || []) {
    const x = (antes.exercicios || []).find((q) => q.nome === e.nome && (q.tipo === 'tempo') === (e.tipo === 'tempo'));
    if (!x) continue;
    const a = valorDoRegistro(e), b = valorDoRegistro(x);
    if (typeof a === 'number' && typeof b === 'number' && a > b) subiram.push({ nome: e.nome, tipo: e.tipo === 'tempo' ? 'tempo' : 'carga', de: b, para: a });
    else if (a === b && e.tipo !== 'tempo' && Array.isArray(e.porSerie) && Array.isArray(x.porSerie) && somaReps(e) > somaReps(x)) subiram.push({ nome: e.nome, tipo: 'reps', de: somaReps(x), para: somaReps(e) });
  }
  return { data: antes.data, volume: dif(volumeTotal), series: dif((r) => seriesDoRegistro(r).feitas), subiram };
}

// ---------- tempo previsto ----------
const SEG_POR_REP = 4, SEG_AQUECIMENTO = 75, SEG_TROCA = 60; // troca de aparelho e ajuste, por exercício
/** Estimativa em segundos pela ficha: execução das séries, descansos, aquecimento e a troca de um exercício para o outro. */
export function estimarSegundos(treino) {
  const lista = treino?.exercicios || [], primeiros = new Set(paresSuperserie(lista).map(([i]) => i));
  return lista.reduce((total, e, i) => {
    const series = Math.max(1, parseInt(e.series, 10) || 1), exec = ehTempo(e) ? (e.tempo || TEMPO_PADRAO) : Math.max(20, repsDeCima(e.reps) * SEG_POR_REP);
    return total + series * (exec + (primeiros.has(i) ? 0 : e.descanso || 0)) + (e.aquecimento || 0) * SEG_AQUECIMENTO + SEG_TROCA; // na supersérie só o 2º do par descansa
  }, 0);
}
/** Minutos previstos, de 5 em 5: a mediana dos últimos treinos daquele dia (com pelo menos 2 de duração plausível) ou a estimativa da ficha. Sem exercício: null. */
export function minutosPrevistos(treino, historico) {
  if (!treino?.exercicios?.length) return null;
  const feitos = (historico || []).filter((r) => r.treinoId === treino.id).sort((a, b) => quando(b).localeCompare(quando(a)))
    .map(duracaoSegundos).filter((s) => s >= 600 && s <= 10800).slice(0, 5).sort((a, b) => a - b);
  const meio = feitos.length / 2;
  const seg = feitos.length < 2 ? estimarSegundos(treino) : feitos.length % 2 ? feitos[Math.floor(meio)] : (feitos[meio - 1] + feitos[meio]) / 2;
  return Math.max(5, Math.round(seg / 300) * 5);
}
/** "cerca de 50 min", "cerca de 1 h 10". */
export function textoPrevisto(min) {
  if (min === null) return '';
  return `cerca de ${min < 60 ? `${min}\u00a0min` : min % 60 ? `${Math.floor(min / 60)}\u00a0h\u00a0${String(min % 60).padStart(2, '0')}` : `${min / 60}\u00a0h`}`;
}

/** Dias desde a última vez que o dia da ficha foi feito: "feito hoje", "último ontem", "último há 8 dias"; nunca feito: "". */
const NO_DIA = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'];
/** O próximo treino da semana cadastrada, depois de `hojeIso`: { treino, quando: 'amanhã' | 'na sexta' } ou null. Dias de férias não contam. */
export function proximoTreino({ treinos = [], semana = [] }, hojeIso, emPausa = () => false) {
  const [a, m, d] = hojeIso.split('-').map(Number);
  for (let i = 1; i <= 7; i++) {
    const dia = new Date(a, m - 1, d + i), treino = treinos.find((t) => t.id === semana[dia.getDay()]);
    if (treino && !emPausa(`${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`)) return { treino, quando: i === 1 ? 'amanhã' : i === 7 ? `${NO_DIA[dia.getDay()]} que vem` : NO_DIA[dia.getDay()] };
  }
  return null;
}
/** A nota que a pessoa deixou na última vez que fez este dia ('' se não deixou). */
export function notaDaUltimaVez(historico, treinoId) {
  const r = (historico || []).filter((x) => x.treinoId === treinoId).sort((x, y) => (y.concluidoEm || y.data).localeCompare(x.concluidoEm || x.data))[0];
  return typeof r?.nota === 'string' ? r.nota.trim() : '';
}
export function textoUltimoDia(historico, treinoId, hojeIso) {
  const datas = (historico || []).filter((r) => r.treinoId === treinoId).map((r) => r.data).sort();
  if (!datas.length) return '';
  const n = diaNum(hojeIso) - diaNum(datas[datas.length - 1]);
  return n <= 0 ? 'feito hoje' : n === 1 ? 'último ontem' : `último há ${n} dias`;
}

/** A ficha em texto simples, para mandar por mensagem. Não leva carga, histórico nem anotação. */
export function fichaEmTexto(estado) {
  const dia = (t) => {
    const rot = rotulosSuperserie(t.exercicios), dias = (estado.semana || []).map((id, i) => (id === t.id ? DIAS[i] : null)).filter(Boolean);
    return [`${t.nome}${t.descricao ? ` — ${t.descricao}` : ''}${dias.length ? ` (${dias.join(', ')})` : ''}`,
      ...t.exercicios.map((e, i) => `${i + 1}. ${rot.has(e.id) ? `[${rot.get(e.id)}] ` : ''}${e.nome}: ${descricaoSeries(e)}, descanso ${e.descanso} s${e.aquecimento ? `, ${e.aquecimento} de aquecimento` : ''}`)].join('\n');
  };
  const temPar = (estado.treinos || []).some((t) => rotulosSuperserie(t.exercicios).size);
  return ['Minha ficha de treino', ...(estado.treinos || []).map(dia), ...(temPar ? ['A1 e A2: faça os dois seguidos e descanse no fim.'] : [])].join('\n\n').replace(/\u00a0/g, ' ');
}

/** "Termina por volta das 19:40": início do treino mais o tempo previsto, de 5 em 5 minutos. Sem previsão, ou se a hora já passou: "". */
export function textoTermino(iniciadoEm, minutos, agora = new Date()) {
  const t = Date.parse(iniciadoEm); if (!minutos || !Number.isFinite(t)) return '';
  const fim = new Date(Math.round((t + minutos * 60000) / 300000) * 300000); if (fim <= agora) return '';
  return `Termina por volta das ${String(fim.getHours()).padStart(2, '0')}:${String(fim.getMinutes()).padStart(2, '0')}`;
}

// ---------- aquecimento ----------
const FATORES = { 1: [0.5], 2: [0.4, 0.7], 3: [0.4, 0.6, 0.8] };
/** Cargas sugeridas para as séries de aquecimento, em kg inteiros, crescentes, a partir da carga do treino. Sem carga (ou leve demais para dividir): lista vazia. */
export function cargasAquecimento(carga, n) {
  if (typeof carga !== 'number' || carga < 10 || !FATORES[n]) return [];
  return FATORES[n].map((f) => Math.round(carga * f + 1e-9));
}
export const textoAquecimento = (carga, n) => { const l = cargasAquecimento(carga, n); return l.length ? `Aquecimento: ${l.join(' · ')}\u00a0kg` : 'Aquecimento'; };

