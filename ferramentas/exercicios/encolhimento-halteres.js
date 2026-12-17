// Encolhimento de ombros com halteres (trapézio superior), personagem masculino.
// Em pé, braços estendidos ao lado do corpo, halter em cada mão (pegada neutra, polegares para frente).
// Só as clavículas sobem (ombros em direção às orelhas, ~9 cm); cotovelos retos; halteres sobem junto com as mãos.
import { THREE, DEG, M, v, halter, idaEVolta, lerp } from '../base.js';
import { agarrarM } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';
import { marcarTrapezio } from '../musculos-encolhimento-halteres.js';

const SUBE = 0.09;   // quanto o ombro sobe (m)

export default {
  id: 'encolhimento-halteres',
  titulo: 'Encolhimento com halteres',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [-2.3, 1.75, -1.8], alvo: [0.0, 1.15, 0.0], fov: 30 },
  async montar(b) {
    const { scene, wp } = b;
    b.sombra(2.0, [0, 0.6, 0.2]);
    marcarTrapezio(b);
    const hal = { l: halter(M.dark), r: halter(M.dark) };
    scene.add(hal.l, hal.r);
    const { braco, antebraco } = b.medidas;
    const L = (braco + antebraco) * 0.998;           // braço quase totalmente reto
    return (u) => {
      const p = idaEVolta(u, 0.38, 0.52);
      b.reset();
      b.cabeca(0);
      const dy = SUBE * p;
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const S0 = wp('upperarm_' + l);
        b.aim('clavicle_' + l, 'upperarm_' + l, S0.clone().add(v(-s * 0.012 * p, dy, 0)));   // ombro sobe e vai um pouco para dentro
      }
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const dir = v(-s * 0.03, -1, 0.04).normalize();         // braço reto, pendurado
        const punho = sh.clone().addScaledVector(dir, L);
        const G = agarrarM(b, l, punho, dir, v(-s, 0, 0), v(0, 0, 1), v(0, 0, 1), v(s * 0.1, -0.1, -1));
        hal[l].position.copy(G);
      }
      scene.updateMatrixWorld(true);
    };
  },
};
