// Remada baixa sentada com triângulo no cabo (dorsais, meio das costas). Pés no apoio, joelhos levemente dobrados.
// Parte com o tronco inclinado à frente e braços estendidos; puxa o triângulo até o abdômen, juntando as escápulas, tronco ereto; volta controlando.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrar, novoCabo, torrePesos, sobePlacas } from '../equipamentos-dia2.js';

const PY = 0.40, PZ = -0.50, ZPOL = 1.30, YPOL = 0.34;

export default {
  id: 'remada-baixa',
  titulo: 'Remada baixa',
  musculos: [],
  camera: { pos: [2.3, 2.1, -2.4], alvo: [0.0, 0.72, 0.3], fov: 33 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.8, [0, 0.4, 0.3]);
    marcarMusculosDia2(b, ['dorsais']);
    const { tornozeloY: Ay, pe: Lpe } = medidas;
    // plataforma longa, banco, apoio dos pés, coluna da polia e torre
    scene.add(rbox(0.5, 0.06, 2.45, 0.02, M.gray, 0, 0.03, 0.55));
    scene.add(rbox(0.44, 0.09, 0.40, 0.035, M.pad, 0, PY - 0.09 - 0.045, PZ));
    scene.add(rbox(0.11, 0.20, 0.11, 0.02, M.white, 0, 0.16, PZ));
    const ZF = PZ + 0.93, XP = 0.16, TILT = 20 * DEG;
    // pé apoiado na placa: sola contra a face da placa voltada para a pessoa, dedos para cima ao longo da placa
    const uP = v(0, Math.cos(TILT), -Math.sin(TILT)), mP = v(0, -Math.sin(TILT), -Math.cos(TILT)); // mP: normal da face voltada para a pessoa
    const tornozelo = (s) => v(s * XP, 0.43, ZF - 0.07);
    for (const s of [-1, 1]) {
      const A = tornozelo(s);
      const centro = A.clone().addScaledVector(uP, Lpe * 0.85).addScaledVector(mP, -(Ay + 0.03));
      const plac = rbox(0.15, 0.36, 0.06, 0.02, M.pad, centro.x, centro.y, centro.z);
      plac.rotation.x = -TILT; scene.add(plac);
      scene.add(rbox(0.05, centro.y - 0.14, 0.05, 0.01, M.white, s * XP, (centro.y - 0.14) / 2, centro.z + 0.12));
    }
    scene.add(rbox(0.12, 0.06, 0.16, 0.02, M.white, 0, 0.09, ZF + 0.1));
    for (const sx of [-1, 1]) scene.add(rbox(0.025, 0.5, 0.2, 0.01, M.white, sx * 0.07, 0.3, ZPOL + 0.08)); // duas bochechas: o cabo passa no meio
    const polia = cyl(0.06, 0.03, M.steel, 'x'); polia.position.set(0, YPOL, ZPOL); scene.add(polia);
    const tp = torrePesos(0, ZPOL + 0.4, 1.6); scene.add(tp.grupo);
    // triângulo: duas pegadas verticais, V para cima até o anel do cabo
    const tri = new THREE.Group();
    for (const s of [-1, 1]) {
      const gr = cyl(0.018, 0.11, M.pad, 'y'); gr.position.set(s * 0.055, 0, 0); tri.add(gr);
      tri.add(between(v(s * 0.055, 0.055, 0), v(0, 0.055, 0.1), 0.0135, M.steel));
      tri.add(between(v(s * 0.055, -0.055, 0), v(s * 0.055, 0.055, 0), 0.0135, M.steel));
    }
    tri.add(between(v(-0.055, -0.055, 0), v(0.055, -0.055, 0), 0.0135, M.steel));
    scene.add(tri);
    const cab = novoCabo(scene), cab2 = novoCabo(scene);
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      b.pelve(v(0, PY, PZ));
      const lean = lerp(16, -4, p) * DEG;
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.cos(lean), Math.sin(lean))));
      b.cabeca(lerp(0, 2, p) - lean / DEG * 0.4);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, tornozelo(s), v(s * 0.05, 1, 0.2));
        b.pe(l, uP);
      }
      const shM = wp('upperarm_l').add(wp('upperarm_r')).multiplyScalar(0.5);
      const z = lerp(shM.z + 0.47, shM.z + 0.22, p);
      const y = lerp(shM.y - 0.07, shM.y - 0.30, p);
      const Gm = v(0, y, z);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const G = v(s * 0.055, y, z);
        agarrar(b, l, G, v(0, 0, 1), v(-s, 0, 0), v(0, 1, 0), v(0, 1, 0), v(s * 0.7, -0.2, -0.6));
      }
      tri.position.copy(Gm);
      cab(v(0, y + 0.055, z + 0.1), v(0, YPOL + 0.06, ZPOL));
      cab2(v(0, YPOL - 0.06, ZPOL), v(0, 0.14 + 6 * 0.05 + 0.2 + 0.2 * p, ZPOL + 0.4));
      sobePlacas(tp.placas, 0.3 * p, 6);
      scene.updateMatrixWorld(true);
    };
  },
};
