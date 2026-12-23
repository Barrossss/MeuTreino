// Sprint 25 (0.24.0): montador de ficha. Distribui os exercícios da Biblioteca pelos dias, conforme quantos dias a pessoa treina, o tempo
// e o músculo que quer priorizar. Lógica pura e sem sorteio: as mesmas escolhas dão a mesma ficha. É um ponto de partida para editar.
import { normalizarExercicio, novoId } from './logica.js';
import { animDaFicha } from './biblioteca.js';

const Q = 'Quadríceps', G = 'Glúteo', P = 'Posterior', PA = 'Panturrilha', AB = 'Abdome', PE = 'Peito', C = 'Costas', O = 'Ombro', B = 'Bíceps', T = 'Tríceps';
/** Divisões por número de dias. Cada dia: [descrição, [[grupo, quantos no treino normal, quantos no curto]]]. */
export const DIVISOES = {
  2: [{ id: 'corpo-todo', nome: 'Corpo todo', dias: [['Corpo todo A', [[Q, 1, 1], [PE, 1, 1], [C, 1, 1], [P, 1, 1], [O, 1, 0], [B, 1, 0], [AB, 1, 1]]], ['Corpo todo B', [[Q, 1, 1], [C, 1, 1], [PE, 1, 1], [G, 1, 1], [O, 1, 0], [T, 1, 0], [PA, 1, 1]]]] }],
  3: [{ id: 'abc', nome: 'Por partes do corpo', dias: [['Perna e glúteo', [[Q, 2, 2], [P, 1, 1], [G, 2, 1], [PA, 1, 1]]], ['Costas, bíceps e abdome', [[C, 3, 2], [B, 2, 1], [AB, 1, 1]]], ['Peito, ombro e tríceps', [[PE, 2, 2], [O, 2, 1], [T, 2, 1]]]] },
    { id: 'corpo-todo', nome: 'Corpo todo', dias: [['Corpo todo A', [[Q, 1, 1], [PE, 1, 1], [C, 1, 1], [P, 1, 1], [O, 1, 0], [AB, 1, 1]]], ['Corpo todo B', [[G, 1, 1], [C, 1, 1], [PE, 1, 1], [Q, 1, 1], [B, 1, 0], [PA, 1, 1]]], ['Corpo todo C', [[Q, 1, 1], [PE, 1, 1], [C, 1, 1], [P, 1, 1], [T, 1, 0], [AB, 1, 1]]]] }],
  4: [{ id: 'superior-inferior', nome: 'Superior e inferior', dias: [['Inferior A: quadríceps', [[Q, 3, 2], [G, 1, 1], [PA, 1, 1], [AB, 1, 1]]], ['Superior A: peito e costas', [[PE, 2, 1], [C, 2, 2], [O, 1, 1], [T, 1, 1]]], ['Inferior B: posterior e glúteo', [[P, 2, 2], [G, 2, 1], [Q, 1, 1], [PA, 1, 1]]], ['Superior B: ombro e braços', [[O, 2, 1], [PE, 1, 1], [C, 1, 1], [B, 1, 1], [T, 1, 1]]]] }],
  5: [{ id: 'abcde', nome: 'Um músculo por dia', dias: [['Quadríceps e panturrilha', [[Q, 4, 3], [PA, 2, 1]]], ['Peito e tríceps', [[PE, 4, 3], [T, 2, 1]]], ['Costas e bíceps', [[C, 3, 3], [B, 2, 1]]], ['Posterior e glúteo', [[P, 2, 2], [G, 3, 2]]], ['Ombro e abdome', [[O, 4, 3], [AB, 2, 1]]]] }],
};
export const DIAS_POSSIVEIS = [2, 3, 4, 5];
/** Dias da semana (0 = domingo) para n treinos, com descanso espalhado. */
const SEMANAS = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5] };

/**
 * Monta a ficha: { treinos, semana }, no formato de aplicarFicha.
 * op: { dias (2 a 5), divisao (id), tamanho ('normal' | 'curto'), foco (grupo ou '') }; catalogo: biblioteca com `grupo` (comGrupos);
 * ficha: 'feminina' | 'masculina' (qual animação usar); cargaDe(nome): última carga usada, ou null.
 */
export function montarFicha(op, catalogo, { ficha = 'feminina', cargaDe = () => null } = {}) {
  const opcoes = DIVISOES[op.dias] || DIVISOES[3], div = opcoes.find((d) => d.id === op.divisao) || opcoes[0], vez = new Map();
  const doGrupo = (g) => catalogo.filter((e) => e.grupo[0] === g);
  const tirar = (g, usados) => { // segue a fila do grupo: o dia B pega o que o dia A não pegou; acabou, recomeça
    const l = doGrupo(g); if (!l.length) return null;
    for (let k = 0; k < l.length; k++) { const i = ((vez.get(g) || 0) + k) % l.length; if (!usados.has(l[i].id)) { vez.set(g, i + 1); return l[i]; } }
    return null; // o dia já tem todos os deste grupo
  };
  const treinos = div.dias.map(([descricao, partes], d) => {
    const usados = new Set(), exercicios = [];
    for (const [g, normal, curto] of partes) {
      const n = (op.tamanho === 'curto' ? curto : normal) + (op.foco === g ? 1 : 0);
      for (let k = 0; k < n; k++) { const e = tirar(g, usados); if (e) { usados.add(e.id); exercicios.push(paraFicha(e, ficha, cargaDe)); } }
    }
    return { id: novoId('t'), nome: `Dia ${d + 1}`, descricao, exercicios };
  });
  const semana = Array(7).fill(null); SEMANAS[treinos.length].forEach((dia, i) => { semana[dia] = treinos[i].id; });
  return { treinos, semana };
}
function paraFicha(e, ficha, cargaDe) {
  const tempo = e.tipo === 'tempo';
  return normalizarExercicio({ id: novoId('ex'), nome: e.nome, series: e.series ?? 3, reps: e.reps ?? '10-12', carga: tempo ? null : cargaDe(e.nome) ?? null, descanso: e.grupo.length > 1 ? 90 : 60, anim: animDaFicha(e, ficha), ...(tempo ? { tipo: 'tempo', tempo: e.tempo ?? 30 } : {}) });
}
const noCatalogo = (ex, catalogo) => catalogo.find((c) => ex.anim && (c.anim === ex.anim || c.animMasc === ex.anim));

/** Ficha com o exercício trocado pelo próximo do mesmo grupo que ainda não está no dia. Sem outro, devolve a mesma. */
export function trocarNoDia(f, d, i, catalogo, { ficha = 'feminina', cargaDe = () => null } = {}) {
  const t = f.treinos[d], atual = t && noCatalogo(t.exercicios[i] || {}, catalogo);
  if (!atual) return f;
  const l = catalogo.filter((e) => e.grupo[0] === atual.grupo[0]), noDia = new Set(t.exercicios.map((x) => noCatalogo(x, catalogo)?.id)), p = l.indexOf(atual);
  const novo = Array.from({ length: l.length - 1 }, (_, k) => l[(p + 1 + k) % l.length]).find((e) => !noDia.has(e.id));
  return novo ? comDia(f, d, t.exercicios.map((x, k) => (k === i ? paraFicha(novo, ficha, cargaDe) : x))) : f;
}
/** Dá para trocar? (há outro do mesmo grupo fora do dia) */
export const podeTrocarNoDia = (f, d, i, catalogo) => trocarNoDia(f, d, i, catalogo) !== f;
/** Ficha sem o exercício; o último do dia não sai. */
export const tirarDoDia = (f, d, i) => (f.treinos[d].exercicios.length > 1 ? comDia(f, d, f.treinos[d].exercicios.filter((_, k) => k !== i)) : f);
const comDia = (f, d, exercicios) => ({ ...f, treinos: f.treinos.map((t, k) => (k === d ? { ...t, exercicios } : t)) });

/** Séries por semana de cada grupo na ficha montada (principal conta inteira, secundário meia), da maior para a menor: [{ grupo, series }]. */
export function seriesDaFicha(f, catalogo) {
  const s = new Map();
  for (const t of f.treinos) { const vezes = f.semana.filter((id) => id === t.id).length || 1; for (const e of t.exercicios) (noCatalogo(e, catalogo)?.grupo || []).forEach((g, i) => s.set(g, (s.get(g) || 0) + (Number(e.series) || 0) * vezes * (i ? 0.5 : 1))); }
  return [...s.entries()].map(([grupo, series]) => ({ grupo, series })).sort((a, b) => b.series - a.series || a.grupo.localeCompare(b.grupo, 'pt-BR'));
}
