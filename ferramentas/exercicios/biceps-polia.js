// Rosca bíceps na polia baixa com barra W (bíceps). Em pé, cotovelos fixos junto ao tronco,
// pegada por baixo (palmas para cima): a barra sobe até perto dos ombros e desce controlada.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrar, barraW, novoCabo, torrePesos, sobePlacas } from '../equipamentos-dia2.js';

export default {
  id: 'biceps-polia',
  titulo: 'Rosca bíceps na polia',
  musculos: [],
  camera: { pos: [2.5, 2.1, 2.6], alvo: [0.1, 0.95, 0.35], fov: 32 },
  async montar(b) {
    const { scene, wp } = b;
    b.sombra(2.4, [0, 0.6, 0.5]);
    marcarMusculosDia2(b, ['biceps']);
    // estação: base, coluna com polia baixa, torre de pesos
    const ZP = 1.0;
    scene.add(rbox(0.9, 0.05, 1.7, 0.02, M.gray, 0, 0.025, 0.55));
    scene.add(rbox(0.16, 0.9, 0.12, 0.03, M.white, 0, 0.5, ZP + 0.12));
    scene.add(rbox(0.12, 0.12, 0.2, 0.03, M.white, 0, 0.16, ZP + 0.02));
    const polia = cyl(0.06, 0.03, M.steel, 'x'); polia.position.set(0, 0.17, ZP - 0.04); scene.add(polia);
    const tp = torrePesos(0, ZP + 0.32, 1.6); scene.add(tp.grupo);
    const barra = barraW(); scene.add(barra);
    const cabo = novoCabo(scene);
    return (u) => {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      b.cabeca(1);
      const theta = lerp(12, 138, p) * DEG;   // ângulo do antebraço (0 = para baixo)
      const Ub = 0.238, Lf = b.medidas.antebraco;
      const Gs = [];
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const E = sh.clone().add(v(s * 0.035, -Ub, 0.045 + 0.06 * p));
        const f = v(0, -Math.cos(theta), Math.sin(theta));
        const punho = E.clone().addScaledVector(f, Lf);
        const d = f.clone(), palma = v(0, Math.sin(theta), Math.cos(theta));
        const G = punho.clone().addScaledVector(d, 0.055).addScaledVector(palma, 0.03);
        agarrar(b, l, G, d, palma, v(-s, 0, 0), v(1, 0, 0), v(s * 0.2, -0.3, -1));
        Gs.push(G);
      }
      const c = Gs[0].clone().lerp(Gs[1], 0.5);
      barra.position.set(0, c.y, c.z);
      barra.rotation.x = -(theta - 40 * DEG) * 0.0;
      const ponto = v(0, c.y - 0.02, c.z + 0.0);
      cabo(v(0, 0.17 + 0.06, ZP - 0.04), v(0, c.y + 0.02, c.z + 0.0));
      sobePlacas(tp.placas, 0.12 * p, 6);
      scene.updateMatrixWorld(true);
    };
  },
};
