// Supino na máquina, sentada (peitoral, tríceps). Costas apoiadas no encosto (inclinado 8°), pés no chão.
// Os punhos acompanham as manoplas, que correm em trilhos na horizontal: empurra até estender os braços e volta controlando.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrar, novoCabo, torrePesos, sobePlacas } from '../equipamentos-dia2.js';

const LEAN = 8 * DEG, PY = 0.50, PZ = -0.05, HY = 0.88, XR = 0.43;

export default {
  id: 'supino-maquina',
  titulo: 'Supino na máquina',
  musculos: [],
  camera: { pos: [2.6, 2.0, 2.8], alvo: [0.0, 0.72, -0.05], fov: 31 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.4, [0, 0.5, -0.1]);
    marcarMusculosDia2(b, ['peitoral', 'triceps']);
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    // base, assento, encosto
    scene.add(box(0.12, 0.06, 1.5, M.gray, 0, 0.03, -0.1));
    scene.add(rbox(0.9, 0.06, 0.14, 0.02, M.gray, 0, 0.03, 0.62));
    scene.add(rbox(0.9, 0.06, 0.14, 0.02, M.gray, 0, 0.03, -0.62));
    scene.add(rbox(0.11, 0.30, 0.11, 0.02, M.white, 0, 0.21, PZ));
    scene.add(rbox(0.44, 0.09, 0.50, 0.035, M.pad, 0, PY - 0.09 - 0.045, PZ + 0.02));
    const U = v(0, Math.cos(LEAN), -Math.sin(LEAN)), B = v(0, -Math.sin(LEAN), -Math.cos(LEAN));
    const enc = rbox(0.44, 0.68, 0.09, 0.04, M.pad, 0, 0, 0);
    enc.position.copy(v(0, PY, PZ).addScaledVector(U, 0.42).addScaledVector(B, 0.17));
    enc.rotation.x = -LEAN;
    scene.add(enc);
    scene.add(rbox(0.09, 0.85, 0.07, 0.02, M.white, 0, 0.55, PZ - 0.34));
    // trilhos, colunas e polias
    for (const s of [-1, 1]) {
      scene.add(between(v(s * XR, HY, -0.62), v(s * XR, HY, 0.5), 0.016, M.steel));
      scene.add(rbox(0.05, HY + 0.08, 0.05, 0.01, M.white, s * XR, (HY + 0.08) / 2, -0.62));
      scene.add(between(v(s * XR, HY, 0.5), v(s * XR, 0.06, 0.5), 0.012, M.steel));
      const pol = cyl(0.04, 0.02, M.steel, 'x'); pol.position.set(s * XR, HY, -0.68); scene.add(pol);
    }
    scene.add(box(0.9, 0.05, 0.05, M.white, 0, HY + 0.08, -0.62));
        const tp = torrePesos(0, -1.0, 1.5); scene.add(tp.grupo);
    const manop = { l: new THREE.Group(), r: new THREE.Group() };
    const cabos = { l: novoCabo(scene), r: novoCabo(scene) };
    const cabos2 = { l: novoCabo(scene), r: novoCabo(scene) };
    for (const s of [-1, 1]) {
      const g = manop[b.lado(s)];
      g.add(rbox(0.07, 0.09, 0.12, 0.02, M.white, s * XR, 0, 0));          // carro no trilho
      g.add(between(v(s * XR, 0, 0), v(s * 0.30, 0, 0), 0.015, M.steel));   // haste
      const gr = cyl(0.019, 0.13, M.pad, 'x'); gr.position.set(s * 0.235, 0, 0); g.add(gr);
      g.add(rbox(0.03, 0.05, 0.05, 0.01, M.white, s * 0.30, 0, 0));
      scene.add(g);
    }
    return (u) => {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      b.pelve(v(0, PY, PZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(U));
      b.cabeca(2);
      for (const s of [-1, 1]) {   // pés no chão
        const l = b.lado(s);
        b.perna(l, v(s * 0.16, Ay, PZ + 0.39), v(s * 0.1, 1, 0.4));
        b.pe(l, v(s * 0.05 * Lpe, bolaY - Ay, 0.99 * Lpe));
      }
      const shM = wp('upperarm_l').add(wp('upperarm_r')).multiplyScalar(0.5);
      const z = lerp(shM.z + 0.2, shM.z + 0.45, p);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const G = v(s * 0.235, HY, z);
        agarrar(b, l, G, v(0, 0, 1), v(0, -1, 0), v(-s, 0, 0), v(1, 0, 0), v(s * 0.6, -0.4, -0.7));
        manop[l].position.set(0, HY, z);
        const pt = v(s * XR, HY, z - 0.06);
        cabos[l](pt, v(s * XR, HY, -0.68));
        cabos2[l](v(s * XR, HY, -0.68 - 0.04), v(s * 0.1, 0.16 + 5 * 0.05 + 0.16 + 0.12 * p, -0.9));
      }
      sobePlacas(tp.placas, 0.12 * p, 8);
      scene.updateMatrixWorld(true);
    };
  },
};
