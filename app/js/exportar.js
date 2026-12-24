// Exportar o histórico como planilha (CSV). Lógica pura. Não leva nome nem peso corporal.
import { seriesDoExercicio, dataLocal } from './logica.js';
import { epley } from './forca.js';

export const COLUNAS = ['data', 'dia/treino', 'exercício', 'série', 'carga (kg)', 'repetições', 'tempo (s)', 'força estimada', 'aquecimento', 'nota', 'nota do treino'];
export const nomeArquivoCsv = (hoje = dataLocal()) => `meutreino-historico-${hoje}.csv`;

const numero = (n) => (typeof n === 'number' && Number.isFinite(n) ? String(Math.round(n * 100) / 100).replace('.', ',') : '');

/** Um campo do CSV: aspas quando tem ; " ou quebra de linha (aspas viram ""); texto que começaria uma fórmula (= + - @) ganha um apóstrofo. */
export function campoCsv(v) {
  let t = v === null || v === undefined ? '' : String(v);
  if (/^[=+@\t\r]/.test(t) || /^-(?!\d+(,\d+)?$)/.test(t)) t = "'" + t; // "-" também abre fórmula; número negativo comum fica como está
  return /[;"\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}

/** Linhas (listas de campos) do histórico, uma por série feita (as de aquecimento antes, sem carga nem repetições), do treino mais antigo para o mais novo. As notas são as gravadas naquele dia. */
export function linhasHistorico(estado) {
  const ordem = [...(estado.historico || [])].sort((a, b) => (a.concluidoEm || a.data).localeCompare(b.concluidoEm || b.data));
  const linhas = [];
  for (const r of ordem) for (const e of r.exercicios || []) {
    const tempo = e.tipo === 'tempo', series = seriesDoExercicio(e), n = tempo ? Math.max(0, e.seriesFeitas || 0) : series.length;
    const inicio = [r.data, r.treinoNome || '', e.nome], fim = [e.nota || '', r.nota || ''];
    for (let i = 0; i < (e.aquecFeitas || 0); i++) linhas.push([...inicio, i + 1, '', '', '', '', 'sim', ...fim]);
    for (let i = 0; i < n; i++) {
      const s = series[i] || { carga: null, reps: 0 };
      linhas.push([...inicio, i + 1, numero(s.carga), s.reps ? String(s.reps) : '',
        tempo ? numero(e.tempos?.[i] ?? e.tempo) : '', numero(epley(s.carga, s.reps)), 'não', ...fim]);
    }
  }
  return linhas;
}

/** CSV completo: separador ;, decimais com vírgula, UTF-8 com BOM, linhas terminadas em CRLF. */
export function montarCsv(estado) {
  const todas = [COLUNAS, ...linhasHistorico(estado)];
  return '\uFEFF' + todas.map((l) => l.map(campoCsv).join(';')).join('\r\n') + '\r\n';
}
