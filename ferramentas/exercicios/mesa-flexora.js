// Mesa flexora (posterior de coxa). Deitada de bruços no banco, joelhos na borda, rolo na parte de trás dos tornozelos.
// Só o joelho se move: calcanhares sobem em direção ao glúteo (quase 100°) e descem controlado.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, esticar, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

const PAD = 0.42;                 // altura do banco
const Z_BORDA = -0.50;            // fim do banco (joelhos logo antes)

export default {
  id: 'mesa-flexora',
  titulo: 'Mesa flexora',
  musculos: ['gluteo'],
  camera: { pos: [2.6, 2.3, -2.2], alvo: [0, 0.5, 0.0], fov: 34 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { coxa: L1, canela: L2, pe: Lpe } = medidas;
    marcar(b, ['posterior', 'gluteo']);
    b.sombra(2.4, [0, 0.4, -0.1]);
    const maq = new THREE.Group();
    scene.add(maq);
    // banco: estofado + estrutura
    maq.add(rbox(0.46, 0.09, 1.34, 0.04, M.pad, 0, PAD - 0.045, (Z_BORDA + 0.84) / 2));
    maq.add(rbox(0.14, 0.05, 1.3, 0.02, M.white, 0, PAD - 0.115, (Z_BORDA + 0.84) / 2));
    for (const z of [-0.42, 0.62]) {
      maq.add(rbox(0.12, PAD - 0.12, 0.08, 0.02, M.white, 0, (PAD - 0.12) / 2 + 0.06, z));
      maq.add(rbox(0.66, 0.06, 0.12, 0.02, M.gray, 0, 0.03, z));
    }
    // pivôs da alavanca (alinhados com o eixo do joelho)
    const PZ = Z_BORDA - 0.05, PY = PAD + 0.04;
    for (const s of [-1, 1]) {
      maq.add(rbox(0.07, PY - 0.03, 0.10, 0.02, M.white, s * 0.27, (PY - 0.03) / 2 + 0.03, PZ));
      maq.add(rbox(0.66, 0.06, 0.12, 0.02, M.gray, 0, 0.03, PZ - 0.0));
      const eixo = cyl(0.035, 0.06, M.gray, 'x');
      eixo.position.set(s * 0.24, PY, PZ);
      maq.add(eixo);
      // empunhaduras na frente
      const g = cyl(0.02, 0.15, M.pad, 'z');
      g.position.set(s * 0.37, PAD + 0.07, 0.66);
      maq.add(g);
      maq.add(between(v(s * 0.37, PAD + 0.07, 0.60), v(s * 0.33, PAD - 0.02, 0.60), 0.013, M.steel));
    }
    const roloG = new THREE.Group(); scene.add(roloG);
    roloG.add(cyl(0.048, 0.34, M.pad, 'x'), cyl(0.016, 0.44, M.steel, 'x'));
    const hastes = [-1, 1].map(() => { const h = between(v(0, 0, 0), v(0, 1, 0), 0.017, M.white); scene.add(h); return h; });

    return function pose(u) {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      b.pelve(v(0, PAD + 0.12, 0.0));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, 0.07, 1)));
      b.cabeca(52);
      const beta = lerp(6, 100, p) * DEG;             // flexão do joelho
      const d = v(0, Math.sin(beta), -Math.cos(beta)); // canela
      const n = v(0, Math.cos(beta), Math.sin(beta));  // "costas" da perna
      let tornozeloC = null;
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const hip = wp('thigh_' + l);
        const K = hip.clone().add(v(0, -0.03, -1).normalize().multiplyScalar(L1));
        const A = K.clone().addScaledVector(d, L2);
        b.perna(l, A, v(0, -1, -0.1));
        b.pe(l, n.clone().multiplyScalar(-0.85).addScaledVector(d, 0.45));
        tornozeloC = A;
        // braços: mãos nas empunhaduras
        const G = v(s * 0.37, PAD + 0.07, 0.66);
        b.braco(l, G.clone().add(v(-s * 0.03, -0.06, -0.075)), v(s * 0.8, 0.5, -0.2));
        b.segurar(l, { dedos: v(0, -0.6, 0.5).normalize(), polegar: v(0, 0, 1), eixo: v(0, 0, 1), giro: -s });
      }
      // rolo atrás dos tornozelos
      const C = tornozeloC.clone().addScaledVector(n, 0.085);
      roloG.position.copy(C);
      hastes.forEach((h, i) => {
        const s = i ? 1 : -1;
        esticar(h, v(s * 0.21, C.y, C.z), v(s * 0.21, PY, PZ));
      });
      scene.updateMatrixWorld(true);
    };
  },
};
