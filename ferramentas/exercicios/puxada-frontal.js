// Puxada frontal aberta na máquina (dorsais). Sentada, coxas presas pelos roletes, tronco levemente inclinado para trás.
// Barra larga puxada da altura dos braços estendidos até a parte de cima do peito, cotovelos para baixo; volta controlando.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrar, novoCabo, torrePesos, sobePlacas } from '../equipamentos-dia2.js';

const LEAN = 12 * DEG, PY = 0.50, PZ = -0.12, ZC = 0.78, YT = 2.12, ZPOL = 0.12;

export default {
  id: 'puxada-frontal',
  titulo: 'Puxada frontal',
  musculos: [],
  camera: { pos: [2.5, 2.7, -2.7], alvo: [0.0, 1.17, 0.25], fov: 32 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.6, [0, 0.9, 0.2]);
    marcarMusculosDia2(b, ['dorsais']);
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    scene.add(box(0.12, 0.06, 1.5, M.gray, 0, 0.03, 0.3));
    scene.add(rbox(0.8, 0.06, 0.14, 0.02, M.gray, 0, 0.03, -0.45));
    scene.add(rbox(0.9, 0.06, 0.14, 0.02, M.gray, 0, 0.03, 0.9));
    scene.add(rbox(0.11, 0.30, 0.11, 0.02, M.white, 0, 0.21, PZ));
    scene.add(rbox(0.44, 0.09, 0.50, 0.035, M.pad, 0, PY - 0.09 - 0.045, PZ + 0.05));
    // colunas, viga superior com polia, apoio de coxas
    for (const s of [-1, 1]) {
      scene.add(rbox(0.07, 2.2, 0.07, 0.015, M.white, s * 0.3, 1.13, ZC));
      scene.add(between(v(s * 0.27, 0.64, ZC), v(s * 0.27, 0.64, 0.16), 0.018, M.steel));
    }
    scene.add(rbox(0.72, 0.07, 0.09, 0.02, M.white, 0, YT, ZC));
    scene.add(rbox(0.09, 0.09, 0.78, 0.02, M.white, 0, YT, (ZC + ZPOL - 0.05) / 2 + 0.05));
    const rolo = cyl(0.05, 0.50, M.pad, 'x'); rolo.position.set(0, 0.64, 0.17); scene.add(rolo);
    const polia = cyl(0.06, 0.03, M.steel, 'x'); polia.position.set(0, YT - 0.07, ZPOL); scene.add(polia);
    const polia2 = cyl(0.06, 0.03, M.steel, 'x'); polia2.position.set(0, YT - 0.07, ZC - 0.1); scene.add(polia2);
    const tp = torrePesos(0, ZC + 0.4, 1.9); scene.add(tp.grupo);
    // barra larga com pontas anguladas
    const barra = new THREE.Group();
    barra.add(between(v(-0.38, 0, 0), v(0.38, 0, 0), 0.0145, M.steel));
    for (const s of [-1, 1]) {
      barra.add(between(v(s * 0.38, 0, 0), v(s * 0.52, -0.07, 0.0), 0.0145, M.steel));
      const gr = cyl(0.0175, 0.12, M.pad, 'x'); gr.position.set(s * 0.43, -0.0, 0); barra.add(gr);
    }
    scene.add(barra);
    const cab1 = novoCabo(scene), cab2 = novoCabo(scene), cab3 = novoCabo(scene);
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      b.pelve(v(0, PY, PZ));
      const U = v(0, Math.cos(LEAN), -Math.sin(LEAN));
      aim('pelvis', 'spine_03', wp('pelvis').add(U));
      b.cabeca(0);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, v(s * 0.15, Ay, PZ + 0.40), v(s * 0.1, 1, 0.4));
        b.pe(l, v(s * 0.05 * Lpe, bolaY - Ay, 0.99 * Lpe));
      }
      const shM = wp('upperarm_l').add(wp('upperarm_r')).multiplyScalar(0.5);
      const y = lerp(1.38, 0.97, p), z = lerp(shM.z + 0.17, shM.z + 0.31, p);
      const gx = lerp(0.46, 0.44, p);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const G = v(s * gx, y - (s * s) * 0.0, z);
        agarrar(b, l, G, v(0, 1, 0.3), v(0, 0, 1), v(-s, 0, 0), v(1, 0, 0), v(s * 0.5, -0.7, -0.6));
      }
      barra.position.set(0, y, z);
      cab1(v(0, y, z), v(0, YT - 0.07 + 0.06, ZPOL));
      cab2(v(0, YT - 0.07 + 0.06, ZPOL), v(0, YT - 0.07 + 0.06, ZC - 0.1));
      cab3(v(0, YT - 0.07 + 0.06, ZC - 0.1), v(0, 0.14 + 6 * 0.05 + 0.1 + 0.2 * p + 0.2, ZC + 0.4));
      sobePlacas(tp.placas, 0.35 * p, 6);
      scene.updateMatrixWorld(true);
    };
  },
};
