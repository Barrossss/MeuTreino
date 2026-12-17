// TESTE (personagem masculino): rosca martelo com halteres (bíceps e braquiorradial).
// Em pé, pés na largura do quadril, cotovelos colados ao tronco, pegada neutra (polegares para cima).
// Sobe os dois halteres juntos até a altura dos ombros e desce controlado até estender o braço.
import { THREE, DEG, M, v, halter, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrar } from '../equipamentos-dia2.js';
import { personagemMasc } from '../personagem-masc.js';

const EX = 0.055;   // cotovelo em x em relação ao ombro (negativo = para dentro, junto ao tronco)
const EZ = 0.05;    // cotovelo um pouco à frente do eixo do ombro

export default {
  id: 'rosca-martelo',
  titulo: 'Rosca martelo com halteres',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [2.1, 1.5, 3.0], alvo: [0.0, 0.93, 0.15], fov: 30 },
  async montar(b) {
    const { scene, wp } = b;
    b.sombra(2.0, [0, 0.6, 0.2]);
    marcarMusculosDia2(b, ['bicepsOsso', 'braquiorradial']);
    const hal = { l: halter(M.dark), r: halter(M.dark) };
    const grupos = { l: new THREE.Group(), r: new THREE.Group() };
    for (const l of ['l', 'r']) { grupos[l].add(hal[l]); scene.add(grupos[l]); }
    const { braco, antebraco } = b.medidas;
    return (u) => {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      b.cabeca(1);
      const theta = lerp(6, 128, p) * DEG;        // ângulo do antebraço (0 = para baixo, 90 = horizontal)
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const E = sh.clone().add(v(s * EX, -braco, EZ));            // cotovelo: parado junto ao tronco
        const f = v(0, -Math.cos(theta), Math.sin(theta));          // direção do antebraço
        const polegar = v(0, Math.sin(theta), Math.cos(theta));     // polegar para cima no topo
        const palma = v(-s, 0, 0);                                  // palma para dentro
        const punho = E.clone().addScaledVector(f, antebraco);
        const G = punho.clone().addScaledVector(f, 0.055).addScaledVector(palma, 0.03);
        agarrar(b, l, G, f, palma, polegar, polegar, v(s * 0.15, -0.2, -1));
        grupos[l].position.copy(G);
        grupos[l].rotation.set(-theta, 0, 0);                        // cabo do halter ao longo do polegar
      }
      scene.updateMatrixWorld(true);
    };
  },
};
