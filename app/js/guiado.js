// Sprint 22 (0.21.0): treino guiado. O app diz o que fazer agora e o que vem depois. Lógica pura, sem tela: tudo sai do treino de hoje
// (já com trocas e extras, ver treinoEfetivo) e das marcas da sessão; nada novo é guardado.
import { parDaSuperserie, passoDepoisDeMarcar, ehTempo, repsDeCima, resumoSeries, formatarCarga } from './logica.js';
import { cargasAquecimento } from './treino.js';

export const DESCANSO_AQUECIMENTO = 45;
const primeiraVazia = (l) => (l || []).findIndex((x) => !x);
const feitas = (l) => (l || []).filter(Boolean).length;

/**
 * O próximo passo do treino:
 * - { tipo: 'aquecimento' | 'serie', ex, i, n, total }: fazer a série n (de total) do exercício ex; i é a posição dela na sessão;
 * - { tipo: 'pulados', lista }: só falta o que a pessoa deixou para depois;
 * - { tipo: 'fim' }.
 * Segue a ordem da ficha. Aquecimento vem antes das séries e é esquecido se a pessoa já começou as séries. Na supersérie, alterna A1 e A2.
 */
export function proximoPasso(exercicios, sessao, pulados = new Set()) {
  const vistos = new Set();
  for (const e of exercicios) {
    if (vistos.has(e.id)) continue;
    const grupo = (parDaSuperserie(exercicios, e.id) || [e]); grupo.forEach((x) => vistos.add(x.id));
    const ativos = grupo.filter((x) => !pulados.has(x.id));
    for (const ex of ativos) {
      const aq = sessao.aquec?.[ex.id] || [], i = primeiraVazia(aq);
      if (i >= 0 && !feitas(sessao.feitas[ex.id])) return { tipo: 'aquecimento', ex, i, n: feitas(aq) + 1, total: aq.length };
    }
    const abertos = ativos.map((ex) => ({ ex, i: primeiraVazia(sessao.feitas[ex.id]), n: feitas(sessao.feitas[ex.id]) })).filter((x) => x.i >= 0);
    if (abertos.length) {
      const { ex, i, n } = abertos.reduce((m, x) => (x.n < m.n ? x : m)); // na supersérie, a vez é de quem fez menos (empate: A1)
      return { tipo: 'serie', ex, i, n: n + 1, total: sessao.feitas[ex.id].length };
    }
  }
  const lista = exercicios.filter((e) => pulados.has(e.id) && primeiraVazia(sessao.feitas[e.id]) >= 0);
  return lista.length ? { tipo: 'pulados', lista } : { tipo: 'fim' };
}

/** Segundos de descanso depois do passo feito (`sessao` já com a marca). Entre exercícios, o descanso do que acabou; do A1 para o A2, nenhum; se acabou tudo, nenhum. */
export function descansoDoPasso(exercicios, sessao, passo, pulados = new Set()) {
  const seguinte = proximoPasso(exercicios, sessao, pulados);
  if (seguinte.tipo === 'fim' || seguinte.tipo === 'pulados') return 0;
  if (passo.tipo === 'aquecimento') return Math.min(passo.ex.descanso || 0, DESCANSO_AQUECIMENTO);
  const p = passoDepoisDeMarcar(exercicios, sessao, passo.ex.id);
  if (p.descanso) return p.descanso;
  return seguinte.ex.id !== passo.ex.id && parDaSuperserie(exercicios, passo.ex.id)?.some((x) => x.id === seguinte.ex.id) ? 0 : passo.ex.descanso || 0;
}

/** "Série 2 de 4", "Aquecimento 1 de 2". */
export const tituloDoPasso = (p) => `${p.tipo === 'aquecimento' ? 'Aquecimento' : 'Série'} ${p.n} de ${p.total}`;
/** O alvo do passo: "10-12 repetições", "30 s", ou no aquecimento a carga sugerida ("24 kg, leve"). */
export function alvoDoPasso(p, carga) {
  if (p.tipo === 'aquecimento') { const c = cargasAquecimento(carga, p.total)[p.i]; return c ? `${formatarCarga(c)}, leve` : 'Carga leve'; }
  return ehTempo(p.ex) ? `${p.ex.tempo} s` : /^[\d\s-–]+$/.test(p.ex.reps) ? `${p.ex.reps} repetições` : p.ex.reps;
}
/** A série que vem depois do descanso fora do modo guiado: a próxima do exercício aberto ou, se ele acabou, do seguinte que ainda falta. */
export function proximaSerie(exercicios, sessao, idAberto) {
  const i0 = Math.max(0, exercicios.findIndex((e) => e.id === idAberto));
  for (const ex of [...exercicios.slice(i0), ...exercicios.slice(0, i0)]) {
    const marcas = sessao.feitas[ex.id] || [], i = marcas.findIndex((f) => !f);
    if (i >= 0) return { tipo: 'serie', ex, i, n: i + 1, total: marcas.length };
  }
  return { tipo: 'fim' };
}
/** Linha do "A seguir": "Leg press 45° · Série 2 de 4 · 40 kg". */
export const textoASeguir = (p, carga) => (p.ex ? [p.ex.nome, tituloDoPasso(p), p.tipo === 'serie' && !ehTempo(p.ex) && carga ? formatarCarga(carga) : null].filter(Boolean).join(' · ') : p.tipo === 'pulados' ? 'O que ficou para depois' : 'Fim do treino');

/** Repetições sugeridas para a série: as da série anterior deste exercício hoje, se houve ajuste; senão, as de cima da ficha. */
export function repsSugeridas(sessao, ex) {
  const antes = (sessao.porSerie?.[ex.id] || []).filter(Boolean);
  return antes.length ? antes[antes.length - 1].reps : repsDeCima(ex.reps);
}

/** Resumo do fim: [{ nome, texto, completo }] por exercício, com o que foi feito. */
export function resumoGuiado(exercicios, sessao, seriesDaSessao) {
  return exercicios.map((e) => {
    const n = feitas(sessao.feitas[e.id]), total = (sessao.feitas[e.id] || []).length;
    return { nome: e.nome, completo: n === total, texto: !n ? 'não feito' : ehTempo(e) ? `${n} de ${total} séries` : resumoSeries(seriesDaSessao(sessao, e)) };
  });
}
