// Remada serrote (remada unilateral com halter), personagem masculino. Dorsal.
// Joelho e mão esquerdos apoiados no banco, pé direito no chão, costas retas na horizontal.
// Só o braço direito trabalha: o halter sai de baixo do ombro, cotovelo para trás e para cima, e o halter chega perto do quadril.
import { THREE, DEG, M, v, rbox, box, cyl, between, halter, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrarM, segurarM, em } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const BANCO_Y = 0.43, XB = 0.16, ZB0 = -0.85, ZB1 = 0.45;
const ZP = -0.28;               // z da pelve

export default {
  id: 'remada-serrote',
  titulo: 'Remada serrote',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [-2.2, 1.8, -2.0], alvo: [0.0, 0.58, -0.05], fov: 36 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.2, [0, 0.5, 0]);
    marcarMusculosDia2(b, ['dorsaisM'], { lado: 'r' });
    const { coxa, canela, antebraco, braco, tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    // banco reto
    scene.add(rbox(0.30, 0.08, ZB1 - ZB0, 0.03, M.pad, XB, BANCO_Y - 0.04, (ZB0 + ZB1) / 2));
    scene.add(rbox(0.30, 0.03, ZB1 - ZB0 - 0.1, 0.01, M.white, XB, BANCO_Y - 0.095, (ZB0 + ZB1) / 2));
    for (const z of [ZB0 + 0.12, ZB1 - 0.12]) {
      scene.add(rbox(0.36, 0.05, 0.05, 0.01, M.white, XB, 0.025, z));
      scene.add(rbox(0.05, BANCO_Y - 0.11, 0.05, 0.01, M.white, XB, (BANCO_Y - 0.11) / 2 + 0.05, z));
    }
    const hal = halter(M.dark); scene.add(hal);
    const Ypel = BANCO_Y + 0.07 + coxa - 0.022;          // coxa esquerda na vertical, joelho sobre o banco
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      b.pelve(v(0, Ypel, ZP));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, 0.02, 1)));     // costas retas, horizontais
      b.cabeca(48);
      // perna esquerda: joelho sobre o banco, canela deitada para trás
      const hipL = wp('thigh_l');
      const joelhoL = v(hipL.x, BANCO_Y + 0.07, hipL.z);
      b.perna('l', v(hipL.x, BANCO_Y + 0.075, joelhoL.z - canela * 0.995), v(0, 0, 1));
      b.pe('l', v(0, -0.45, -1));
      // perna direita: em pé ao lado do banco, joelho levemente flexionado
      b.perna('r', v(-0.25, Ay, ZP + 0.06), v(-0.1, 0.1, 1));
      b.pe('r', v(0, bolaY - Ay, Lpe));
      // braço esquerdo: apoiado no banco, estendido na vertical
      const shL = wp('upperarm_l'), shR = wp('upperarm_r');
      const maoL = v(XB + 0.03, BANCO_Y + 0.045, shL.z - 0.05);
      b.braco('l', maoL, v(0.2, 0, -1));
      segurarM(b, 'l', { dedos: v(0, 0, 1), polegar: v(-1, 0, 0), eixo: v(1, 0, 0), giro: 1, curva: [8, 16, 24], polegarCurva: [0, 8, 8] });
      // braço direito: remada. alfa = ângulo do braço atrás da vertical
      const alfa = lerp(0, 102, p) * DEG;
      const E = shR.clone().add(v(-0.025 * Math.sin(alfa), -braco * Math.cos(alfa), -braco * Math.sin(alfa)));
      const f = v(0, -1, lerp(0, 0.12, p)).normalize();
      const punho = E.clone().addScaledVector(f, antebraco);
      const palma = v(1, 0, 0);                          // palma para dentro (para o corpo)
      const G = agarrarM(b, 'r', punho, f, palma, v(0, 0, 1), v(0, 0, 1), v(-0.3, 0.2, -1));
      hal.position.copy(G);
      scene.updateMatrixWorld(true);
    };
  },
};
