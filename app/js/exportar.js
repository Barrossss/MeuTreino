// Exportar o histórico como planilha (CSV). Lógica pura. Não leva nome nem peso corporal.
import { repsDeCima, dataLocal } from './logica.js';
import { epley } from './forca.js';

export const COLUNAS = ['data', 'dia/treino', 'exercício', 'série', 'carga (kg)', 'repetições', 'tempo (s)', 'força estimada', 'aquecimento', 'nota'];
export const nomeArquivoCsv = (hoje = dataLocal()) => `meutreino-historico-${hoje}.csv`;

const numero = (n) => (typeof n === 'number' && Number.isFinite(n) ? String(Math.round(n * 100) / 100).replace('.', ',') : '');

/** Um campo do CSV: aspas quando tem ; " ou quebra de linha (aspas viram ""); texto que começaria uma fórmula ganha um apóstrofo. */
export function campoCsv(v) {
  let t = v === null || v === undefined ? '' : String(v);
  if (/^[=+@\t\r]/.test(t)) t = "'" + t;
  return /[;"\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}

/** Linhas (listas de campos) do histórico, uma por série feita, do treino mais antigo para o mais novo. */
export function linhasHistorico(estado) {
  const notas = new Map();
  for (const t of estado.treinos || []) for (const e of t.exercicios || []) if (e.nota) notas.set(e.id, e.nota);
  const ordem = [...(estado.historico || [])].sort((a, b) => (a.concluidoEm || a.data).localeCompare(b.concluidoEm || b.data));
  const linhas = [];
  for (const r of ordem) for (const e of r.exercicios || []) {
    const n = Math.max(0, e.seriesFeitas || 0), tempo = e.tipo === 'tempo';
    const reps = repsDeCima(e.reps), forca = tempo ? null : epley(e.carga, reps);
    const nota = notas.get(e.exId) || '';
    for (let i = 0; i < n; i++) {
      linhas.push([r.data, r.treinoNome || '', e.nome, i + 1,
        tempo ? '' : numero(e.carga), tempo ? '' : (reps ? String(reps) : ''),
        tempo ? numero(e.tempos?.[i] ?? e.tempo) : '', numero(forca), 'não', nota]);
    }
  }
  return linhas;
}

/** CSV completo: separador ;, decimais com vírgula, UTF-8 com BOM, linhas terminadas em CRLF. */
export function montarCsv(estado) {
  const todas = [COLUNAS, ...linhasHistorico(estado)];
  return '\uFEFF' + todas.map((l) => l.map(campoCsv).join(';')).join('\r\n') + '\r\n';
}
