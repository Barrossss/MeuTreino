// Preferências de conforto: ficam só neste aparelho, numa chave separada. Não fazem parte dos treinos, da ficha nem do backup.
export const CHAVE_CONFORTO = 'meutreino:conforto';
export const TEMAS = [['escuro', 'Escuro'], ['claro', 'Claro'], ['auto', 'Igual ao celular']];
/** Campos e valores aceitos; o primeiro é o padrão (o app como sempre foi). */
const CAMPOS = { tema: TEMAS.map(([v]) => v) };

/** Lê as preferências guardadas; valor estranho ou ausente vira o padrão. */
export function lerConforto(texto) {
  let o = null; try { o = JSON.parse(texto); } catch { /* vazio ou ilegível */ }
  return Object.fromEntries(Object.entries(CAMPOS).map(([k, vs]) => [k, vs.includes(o?.[k]) ? o[k] : vs[0]]));
}
/** O tema que vale agora: 'claro' ou 'escuro'. */
export const temaEfetivo = (tema, celularClaro) => (tema === 'claro' || (tema === 'auto' && celularClaro) ? 'claro' : 'escuro');

/** Contraste entre duas cores #RRGGBB (1 a 21), pela regra de acessibilidade. */
export function contraste(a, b) {
  const l = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
}
