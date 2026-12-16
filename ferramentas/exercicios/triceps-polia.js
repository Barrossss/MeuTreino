// Tríceps na polia alta com barra W (tríceps). Em pé, leve inclinação à frente, cotovelos fixos junto ao tronco:
// antebraço parte na horizontal (cotovelo ~90°), estende até o braço ficar reto e volta controlando. Palmas para baixo.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrar, barraW, novoCabo, torrePesos, sobePlacas } from '../equipamentos-dia2.js';

export default {
  id: 'triceps-polia',
  titulo: 'Tríceps na polia alta',
  musculos: [],
  camera: { pos: [2.2, 2.2, -2.3], alvo: [0.0, 1.12, 0.38], fov: 30 },
  async montar(b) {
    const { scene, wp, aim } = b;
    b.sombra(2.4, [0, 0.8, 0.4]);
    marcarMusculosDia2(b, ['triceps']);
    const ZC = 0.62, YP = 2.12, ZP = 0.30;
    scene.add(rbox(0.9, 0.05, 1.7, 0.02, M.gray, 0, 0.025, 0.55));
    scene.add(rbox(0.16, 2.2, 0.12, 0.03, M.white, 0, 1.12, ZC));
    scene.add(rbox(0.12, 0.12, 0.62, 0.03, M.white, 0, YP + 0.04, (ZC + ZP) / 2));   // braço superior com a polia
    const polia = cyl(0.06, 0.03, M.steel, 'x'); polia.position.set(0, YP - 0.04, ZP); scene.add(polia);
    const tp = torrePesos(0, ZC + 0.32, 1.7); scene.add(tp.grupo);
    const barra = barraW(); scene.add(barra);
    const cabo = novoCabo(scene);
    return (u) => {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      const lean = 8 * DEG;
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.cos(lean), Math.sin(lean))));
      b.cabeca(3);
      const theta = lerp(98, 28, p) * DEG;     // antebraço: 90° = horizontal; 0 = para baixo
      const Ub = 0.238, Lf = b.medidas.antebraco;
      const Gs = [];
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const E = sh.clone().add(v(s * 0.035, -Ub, 0.02 + 0.05 * p));
        const f = v(0, -Math.cos(theta), Math.sin(theta));
        const punho = E.clone().addScaledVector(f, Lf);
        const d = f.clone(), palma = v(0, -Math.sin(theta), -Math.cos(theta));
        const G = punho.clone().addScaledVector(d, 0.055).addScaledVector(palma, 0.03);
        agarrar(b, l, G, d, palma, v(-s, 0, 0), v(1, 0, 0), v(s * 0.2, -0.3, -1));
        Gs.push(G);
      }
      const c = Gs[0].clone().lerp(Gs[1], 0.5);
      barra.position.set(0, c.y, c.z);
      cabo(v(0, YP - 0.04 - 0.06, ZP), v(0, c.y + 0.02, c.z));
      sobePlacas(tp.placas, 0.1 * p, 6);
      scene.updateMatrixWorld(true);
    };
  },
};
