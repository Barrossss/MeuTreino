// Elevação lateral com dois halteres (deltoide lateral). Em pé, braços levantados pelos lados até a altura do ombro,
// cotovelos levemente dobrados, palmas para baixo no topo; desce controlando.
import { THREE, DEG, M, v, halter, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrar } from '../equipamentos-dia2.js';

export default {
  id: 'elevacao-lateral',
  titulo: 'Elevação lateral com halteres',
  musculos: [],
  camera: { pos: [1.9, 2.3, 3.2], alvo: [0, 1.05, 0.0], fov: 30 },
  async montar(b) {
    const { scene, wp } = b;
    b.sombra(2.0, [0, 0.6, 0.2]);
    marcarMusculosDia2(b, ['deltoideLateral']);
    const hal = { l: halter(M.dark), r: halter(M.dark) };
    scene.add(hal.l, hal.r);
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      b.cabeca(2);
      const phi = lerp(14, 88, p) * DEG;
      const L = b.medidas.braco + b.medidas.antebraco;
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const dir = v(s * Math.sin(phi), -Math.cos(phi), 0.08 * Math.sin(phi)).normalize();
        const punho = sh.clone().addScaledVector(dir, L * 0.95);
        const d = v(s * Math.sin(phi), -Math.cos(phi), 0), palma = v(-s * Math.cos(phi), -Math.sin(phi), 0);
        const G = punho.clone().addScaledVector(d, 0.055).addScaledVector(palma, 0.03);
        agarrar(b, l, G, d, palma, v(0, 0, 1), v(0, 0, 1), v(0, -0.25, -1));
        hal[l].position.copy(G);
      }
      scene.updateMatrixWorld(true);
    };
  },
};
