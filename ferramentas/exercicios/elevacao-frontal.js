// Elevação frontal unilateral com halter (deltoide anterior). Em pé, um braço por vez (aqui o esquerdo, +x):
// do halter na frente da coxa até a altura do ombro, braço quase reto, palma para baixo; volta controlando.
import { THREE, DEG, M, v, halter, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrar } from '../equipamentos-dia2.js';

export default {
  id: 'elevacao-frontal',
  titulo: 'Elevação frontal com halter',
  musculos: [],
  camera: { pos: [2.9, 2.2, 2.0], alvo: [0.05, 1.0, 0.15], fov: 30 },
  async montar(b) {
    const { scene, wp, aim } = b;
    b.sombra(2.0, [0, 0.6, 0.2]);
    marcarMusculosDia2(b, ['deltoideAnterior'], { lado: 'l' });
    const hal = halter(M.dark);
    hal.rotation.y = Math.PI / 2;           // cabo ao longo de x (pegada com palma para baixo)
    const hal2 = new THREE.Group(); hal2.add(hal); scene.add(hal2);
    return (u) => {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      b.cabeca(1);
      const phi = lerp(26, 90, p) * DEG;          // elevação do braço (0 = para baixo)
      const L = b.medidas.braco + b.medidas.antebraco;
      // braço de trabalho (esquerdo)
      const sh = wp('upperarm_l');
      const dir = v(0.03, -Math.cos(phi), Math.sin(phi)).normalize();
      const punho = sh.clone().addScaledVector(dir, L * 0.97);
      const d = v(0, -Math.cos(phi), Math.sin(phi)), palma = v(0, -Math.sin(phi), -Math.cos(phi));
      const G = punho.clone().addScaledVector(d, 0.055).addScaledVector(palma, 0.03);
      agarrar(b, 'l', G, d, palma, v(1, 0, 0).multiplyScalar(-1), v(1, 0, 0), v(0.3, -0.3, -1));
      hal2.position.copy(G);
      // outro braço: relaxado ao lado do corpo, mão fechada
      const sr = wp('upperarm_r');
      const pr = sr.clone().add(v(-0.07, -0.465, 0.0));
      agarrar(b, 'r', pr.clone().add(v(0, -0.055, 0)).add(v(0.03, 0, 0)), v(0, -1, 0.1), v(1, 0, 0), v(0, 0, 1), v(0, 0, 1), v(0, 0, 1), v(-0.3, -0.2, -1));
      scene.updateMatrixWorld(true);
    };
  },
};
