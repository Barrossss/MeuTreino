// Afundo (passada parada) com um halter em cada mão (quadríceps e glúteo).
// Pés fixos no chão (perna da frente com o pé inteiro apoiado, perna de trás na ponta do pé);
// o quadril desce na vertical até a coxa da frente ficar paralela ao chão e o joelho de trás quase tocar o chão.
import { THREE, DEG, M, v, mesh, cyl, halter, idaEVolta, lerp } from '../base.js';

const Z_FRENTE = 0.38;     // tornozelo da perna da frente
const Z_BOLA_TRAS = -0.43; // bola do pé de trás
const HY_TOPO = 0.80, HY_FUNDO = 0.545;   // altura da pelve
const HZ = -0.02;

export default {
  id: 'afundo-halteres',
  titulo: 'Afundo com halteres',
  musculos: ['quadriceps', 'gluteo'],
  camera: { pos: [3.3, 2.0, 0.2], alvo: [0, 0.76, 0.0], fov: 33 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.2, [0, 0.5, 0]);
    const { tornozeloY: Ay, bolaY, pe: Lpe, braco, antebraco } = medidas;
    const halteres = { l: halter(M.dark), r: halter(M.dark) };
    scene.add(halteres.l, halteres.r);

    return function pose(u) {
      const p = idaEVolta(u, 0.5, 0.56);
      b.reset();
      const H = v(0, lerp(HY_TOPO, HY_FUNDO, p), HZ);
      b.pelve(H);
      const lean = 5 * DEG;
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.cos(lean), Math.sin(lean))));
      b.cabeca(2);

      // perna da frente: lado +x (osso 'l'); perna de trás: lado -x
      const fr = v(0.115, Ay, Z_FRENTE);
      b.perna('l', fr, v(0.15, 0.3, 1));
      b.pe('l', v(0.07 * Lpe, bolaY - Ay, 0.99 * Lpe));
      const alfa = 58 * DEG;                                       // pé de trás: calcanhar levantado
      const bola = v(-0.115, bolaY, Z_BOLA_TRAS);
      const tr = bola.clone().add(v(0, Math.sin(alfa) * Lpe, -Math.cos(alfa) * Lpe));
      b.perna('r', tr, v(-0.1, -1, 0.35));
      b.pe('r', bola.clone().sub(tr));

      // braços estendidos ao lado do corpo, halter na mão (cabo para a frente)
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const mao = sh.clone().add(v(s * 0.12, -(braco + antebraco) * 0.97, 0.0));
        b.braco(l, mao, v(s * 0.3, -0.2, -1));
        b.segurar(l, { dedos: v(0, -1, 0.1), polegar: v(0, 0, 1), eixo: v(0, 0, 1), giro: -s });
        const dm = wp('middle_01_' + l).sub(wp('hand_' + l)).normalize();
        halteres[l].position.copy(wp('hand_' + l)).addScaledVector(dm, 0.055);
      }
      scene.updateMatrixWorld(true);
    };
  },
};
