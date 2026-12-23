// Voltar no mesmo ponto: lembra a rolagem de cada tela por onde a pessoa passou.
// Ao voltar um passo (do exercício para o dia, de uma tela para a aba de onde saiu), a lista reaparece onde estava; indo para a frente, começa no alto.
const nome = (hash) => String(hash).replace(/^#\/?/, '').split('/')[0];
const LADO_A_LADO = new Set(['ex', 'guiado']); // passar de um exercício a outro não é um passo a mais: voltar cai no dia

export function criarTrilha(limite = 40) {
  const passos = [], pontos = new Map();
  /** Saiu de `de` (rolada até `y`) para `para`: devolve onde a tela nova deve começar. */
  return function mudar(de, para, y) {
    if (de === para) return y;
    if (passos[passos.length - 1] !== de) passos.push(de);
    pontos.set(de, y);
    if (passos[passos.length - 2] === para) { passos.pop(); return pontos.get(para) || 0; }
    if (LADO_A_LADO.has(nome(de)) && LADO_A_LADO.has(nome(para))) passos[passos.length - 1] = para; else passos.push(para);
    if (passos.length > limite) passos.shift();
    return 0;
  };
}
