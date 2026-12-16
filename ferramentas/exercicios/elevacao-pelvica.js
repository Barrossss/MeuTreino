// Elevação pélvica na máquina (glúteo). Parte alta das costas apoiada no banco, pés no chão,
// um apoio acolchoado sobre o quadril; o quadril sobe até o tronco e as coxas ficarem alinhados (joelho ~90°) e desce.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, esticar, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

const BANCO = 0.36;                 // altura do banco
const S = v(0, 0.47, -0.58);        // ombros (osso spine_03) apoiados no banco
const LT = 0.36;                    // pelve -> spine_03
const ZF = 0.22;                    // tornozelos
export default {
  id: 'elevacao-pelvica',
  titulo: 'Elevação pélvica na máquina',
  musculos: ['gluteo'],
  camera: { pos: [3.3, 1.9, -1.5], alvo: [0, 0.42, -0.28], fov: 34 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    marcar(b, ['gluteo']);
    b.sombra(2.4, [0, 0.4, -0.1]);
    const maq = new THREE.Group();
    scene.add(maq);
    // banco para a parte alta das costas
    maq.add(rbox(0.50, 0.10, 0.62, 0.04, M.pad, 0, BANCO - 0.05, -0.82));
    maq.add(rbox(0.50, 0.10, 0.62, 0.04, M.pad, 0, BANCO - 0.05, -0.82));
    for (const z of [-0.98, -0.66]) {
      maq.add(rbox(0.10, BANCO - 0.1, 0.10, 0.02, M.white, 0, (BANCO - 0.1) / 2 + 0.05, z));
      maq.add(rbox(0.62, 0.05, 0.10, 0.02, M.gray, 0, 0.025, z));
    }
    maq.add(rbox(0.1, 0.1, 0.4, 0.02, M.white, 0, 0.1, -0.82));
    // pivôs atrás do banco (alavanca do apoio do quadril)
    const PV = v(0, 0.95, -1.05);
    for (const s of [-1, 1]) {
      maq.add(rbox(0.07, 1.0, 0.07, 0.02, M.white, s * 0.36, 0.52, PV.z));
      maq.add(rbox(0.07, 0.05, 0.72, 0.02, M.gray, s * 0.36, 0.025, PV.z + 0.0));
      const e = cyl(0.04, 0.06, M.gray, 'x'); e.position.set(s * 0.36, PV.y, PV.z); maq.add(e);
    }
    const apoio = new THREE.Group(); scene.add(apoio);
    apoio.add(cyl(0.07, 0.44, M.pad, 'x'), cyl(0.02, 0.58, M.steel, 'x'));
    const hastes = [-1, 1].map(() => { const h = between(v(0, 0, 0), v(0, 1, 0), 0.02, M.white); scene.add(h); return h; });
    const aperto = [-1, 1].map(() => { const h = between(v(0, 0, 0), v(0, 1, 0), 0.016, M.steel); scene.add(h); return h; });
    // chão: placas de pé
    for (const s of [-1, 1]) maq.add(rbox(0.16, 0.012, 0.30, 0.005, M.dark, s * 0.15, 0.006, ZF + 0.03));

    return function pose(u) {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      const hy = lerp(0.215, 0.545, p);
      const sn = Math.max(-1, Math.min(1, (hy - S.y) / LT));
      const H = v(0, hy, S.z + LT * Math.sqrt(1 - sn * sn));
      b.pelve(H);
      const t = S.clone().sub(H).normalize();          // quadril -> ombros
      aim('pelvis', 'spine_03', wp('pelvis').add(t));
      b.cabeca(lerp(-25, -5, p) * -1);                  // olhando para frente/cima
      const n = v(0, t.z * -1, 0).setY(Math.abs(t.z)); n.z = t.y * -1 * -1; // normal da barriga (para cima)
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const tor = v(s * 0.13, Ay, ZF);
        b.perna(l, tor, v(s * 0.1, 1, 0.4));
        b.pe(l, v(s * 0.1 * Lpe, bolaY - Ay, 0.97 * Lpe));
      }
      // apoio sobre o quadril (acima da pelve)
      const nn = v(0, -t.z, t.y * -1 + 0).normalize();  // perpendicular ao tronco, para cima
      const nb = v(0, Math.abs(t.z), t.y).normalize();
      const C = H.clone().addScaledVector(nb, 0.135).add(v(0, 0, 0.03));
      apoio.position.copy(C);
      hastes.forEach((h, i) => { const s = i ? 1 : -1; esticar(h, v(s * 0.27, C.y, C.z), v(s * 0.36, PV.y, PV.z)); });
      aperto.forEach((h, i) => { const s = i ? 1 : -1; esticar(h, v(s * 0.27, C.y, C.z), v(s * 0.22, C.y, C.z)); });
      // mãos por cima do apoio, dedos envolvendo o estofado
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const W = C.clone().add(v(s * 0.15, 0.085, -0.045));
        b.braco(l, W, v(s * 0.9, 0.3, 0.3));
        b.segurar(l, { dedos: v(0, 0, 1), polegar: v(-s, 0, 0), eixo: v(1, 0, 0), giro: 1 });
      }
      scene.updateMatrixWorld(true);
    };
  },
};
