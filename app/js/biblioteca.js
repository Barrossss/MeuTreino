// Biblioteca de exercícios (Sprint 16): funções puras. O catálogo vem de dados/biblioteca.json.
// Sem acesso à tela nem ao localStorage: quem usa (app.js) carrega o JSON e chama estas funções.
// Os grupos musculares vêm só de dados/grupos.json (Sprint 17): o catálogo não repete essa informação.
import { gruposDoExercicio, OUTROS } from './musculos.js';

export const EQUIPAMENTOS = ['Máquina', 'Polia', 'Halteres', 'Barra', 'Peso do corpo', 'Smith'];

/** Minúsculas e sem acento, para a busca não diferenciar "Bíceps" de "biceps". */
export function semAcento(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Animação a usar para a ficha em uso: a masculina quando existe e a ficha é a masculina; senão a padrão. */
export function animDaFicha(ex, ficha = 'feminina') {
  return ficha === 'masculina' && ex.animMasc ? ex.animMasc : ex.anim;
}

/** Catálogo com o `grupo` de cada exercício (principal primeiro), tirado de grupos.json. Sem os dados, a lista fica vazia e a Biblioteca abre assim mesmo. */
export function comGrupos(lista, dados) {
  return (lista || []).map((e) => {
    const g = dados ? gruposDoExercicio(e, dados) : { principal: OUTROS, secundarios: [] };
    return { ...e, grupo: g.principal === OUTROS ? [] : [g.principal, ...g.secundarios] };
  });
}

/** Filtra o catálogo por texto (nome, sem acento) e por grupo muscular (vazio = todos). Mantém a ordem do catálogo. */
export function filtrarBiblioteca(lista, { busca = '', grupo = '' } = {}) {
  const q = semAcento(busca);
  return (lista || []).filter((e) => (!grupo || e.grupo.includes(grupo)) && (!q || semAcento(e.nome).includes(q)));
}

/** Grupos que têm ao menos um exercício, na ordem de `ordem` (a lista de grupos.json). */
export function gruposUsados(lista, ordem) {
  return (ordem || []).filter((g) => (lista || []).some((e) => e.grupo.includes(g)));
}

/** O exercício já está no dia? Compara pela animação (as duas versões) ou pelo nome. */
export function jaNoDia(treino, ex) {
  const anims = new Set([ex.anim, ex.animMasc].filter(Boolean));
  const nome = semAcento(ex.nome);
  return (treino?.exercicios || []).some((e) => (e.anim && anims.has(e.anim)) || semAcento(e.nome) === nome);
}

/** Exercício novo para a ficha, com séries e reps padrão. `id` vem de fora (L.novoId) para a função continuar pura.
 *  Devolve o formato que L.normalizarExercicio aceita (esquema 3, sem campos novos). */
export function exercicioDaBiblioteca(ex, { ficha = 'feminina', id, descanso = 60 } = {}) {
  const tempo = ex.tipo === 'tempo';
  return {
    id, nome: ex.nome, series: ex.series ?? 3, reps: ex.reps ?? '10-12', carga: null, descanso,
    anim: animDaFicha(ex, ficha),
    ...(tempo ? { tipo: 'tempo', tempo: ex.tempo ?? 30 } : {}),
  };
}
