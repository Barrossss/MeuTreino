// Crossover de polias, polias no alto (personagem masculino). Peitoral (parte inferior e média).
// Em pé no centro, um pé à frente, tronco um pouco inclinado. Puxa as alças de cima para baixo e para dentro, num arco,
// até as mãos se encontrarem à frente do quadril (cotovelos levemente flexionados); volta controlado.
import { crossover } from '../equipamentos-masc-crossover-alta.js';
export default crossover({
  id: 'crossover-polia-alta', titulo: 'Crossover na polia alta', alta: true,
  musculos: ['peitoralInfM'],
  camera: { pos: [2.5, 1.9, 3.2], alvo: [0.0, 1.05, 0.0], fov: 32 },
});
