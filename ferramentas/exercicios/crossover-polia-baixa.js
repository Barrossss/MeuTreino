// Crossover de polias, polias embaixo (personagem masculino). Peitoral (parte superior) e deltoide anterior.
// Em pé no centro, um pé à frente, tronco um pouco inclinado. Puxa as alças de baixo para cima e para dentro
// até as mãos se encontrarem à frente do peito, na altura dos ombros; volta controlado.
import { crossover } from '../equipamentos-masc-crossover.js';
export default crossover({
  id: 'crossover-polia-baixa', titulo: 'Crossover na polia baixa', alta: false,
  musculos: ['peitoralSupM', 'deltoideAnterior'],
  camera: { pos: [2.5, 1.9, 3.2], alvo: [0.0, 1.05, 0.0], fov: 32 },
});
