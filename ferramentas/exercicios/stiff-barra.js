// Stiff com barra (posterior de coxa e glúteo). Em pé, joelhos levemente flexionados (fixos),
// coluna neutra; o quadril vai para trás e o tronco inclina até a barra passar do joelho, rente às pernas.
import { THREE, DEG, M, v, idaEVolta, lerp } from '../base.js';
import { marcar, barra } from '../equipamentos-dia3.js';

const AZ = 0.0;                       // tornozelo
export default {
  id: 'stiff-barra',
  titulo: 'Stiff com barra',
  musculos: ['gluteo'],
  camera: { pos: [3.2, 1.45, -1.3], alvo: [0, 0.74, 0.1], fov: 38 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { coxa: L1, canela: L2, tornozeloY: Ay, bolaY, pe: Lpe, braco, antebraco } = medidas;
    marcar(b, ['posterior', 'gluteo']);
    b.sombra(2.2, [0, 0.6, 0.1]);
    const bar = barra();
    scene.add(bar);
    return function pose(u) {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      // joelho: canela inclina para frente, coxa para trás (joelho levemente flexionado)
      const ds = lerp(3, 9, p) * DEG, ph = lerp(4, 38, p) * DEG;
      const knee = v(0, Ay + L2 * Math.cos(ds), AZ + L2 * Math.sin(ds));
      const H = knee.clone().add(v(0, L1 * Math.cos(ph), -L1 * Math.sin(ph)));
      b.pelve(H);
      const lean = lerp(2, 78, p) * DEG;
      const tdir = v(0, Math.cos(lean), Math.sin(lean));
      aim('pelvis', 'spine_03', wp('pelvis').add(tdir));
      b.cabeca(lerp(2, 40, p));
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const tor = v(s * 0.115, Ay, AZ);
        b.perna(l, tor, v(0, 0.05, 1));
        b.pe(l, v(s * 0.01, bolaY - Ay, Lpe));
      }
      // barra: sai da frente da coxa até logo abaixo do joelho, rente à perna
      const by = lerp(0.88, 0.39, p), bz = lerp(0.14, 0.17, p);
      bar.position.set(0, by, bz);
      const dedos = v(0, -1, 0.0);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const centro = v(s * 0.2, by, bz);
        const mao = centro.clone().addScaledVector(dedos, -0.055).add(v(0, 0, 0));
        b.braco(l, mao, v(s * 0.4, -0.3, -1));
        b.segurar(l, { dedos, polegar: v(-s, 0, 0), eixo: v(1, 0, 0), giro: 1 });
      }
      scene.updateMatrixWorld(true);
    };
  },
};
