// Agachamento no smith (quadríceps e glúteo). A barra desliza só na vertical, presa nos trilhos;
// pés um pouco à frente da barra, barra apoiada no trapézio, coxa chega a ~paralela ao chão.
// Pés fixos no chão; o quadril é calculado a partir do joelho e o tronco inclina para a barra ficar no trilho.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, idaEVolta, lerp } from '../base.js';

const POST_X = 0.64;
const PE_Z = 0.22;       // pés à frente do trilho da barra
const K_TOPO = 169, K_FUNDO = 58;     // ângulo interno do joelho (graus)
const PS_TOPO = 4, PS_FUNDO = 33;     // inclinação da canela para a frente (graus)

export default {
  id: 'agachamento-smith',
  titulo: 'Agachamento no smith',
  musculos: ['quadriceps', 'gluteo'],
  camera: { pos: [3.0, 2.3, 2.0], alvo: [0, 0.9, 0.0], fov: 35 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.3, [0, 0.6, 0.0]);
    const { coxa: L1, canela: L2, tornozeloY, bolaY, pe: Lpe } = medidas;

    // ---- máquina ----
    const maq = new THREE.Group();
    scene.add(maq);
    for (const s of [-1, 1]) {
      const x = s * POST_X;
      maq.add(box(0.08, 0.06, 1.7, M.gray, x, 0.03, 0.1));
      maq.add(rbox(0.09, 2.10, 0.09, 0.02, M.white, x, 1.08, -0.05));
      maq.add(box(0.014, 1.85, 0.02, M.dark, x, 1.05, 0.0));       // fenda do trilho
      for (let i = 0; i < 14; i++) maq.add(box(0.05, 0.012, 0.03, M.dark, x, 0.35 + i * 0.12, 0.0)); // furos dos ganchos
    }
    maq.add(rbox(1.5, 0.09, 0.09, 0.02, M.white, 0, 2.12, -0.05));
    maq.add(box(1.5, 0.06, 0.08, M.gray, 0, 0.03, -0.62));
    maq.add(box(1.5, 0.06, 0.08, M.gray, 0, 0.03, 0.9));
    // barra + carros + anilhas
    const barra = new THREE.Group();
    scene.add(barra);
    barra.add(cyl(0.015, 2.0, M.steel, 'x'));
    for (const s of [-1, 1]) {
      barra.add(rbox(0.12, 0.17, 0.13, 0.025, M.white, s * POST_X, 0, -0.03));
      barra.add(rbox(0.05, 0.05, 0.05, 0.01, M.dark, s * (POST_X - 0.065), 0, 0.02)); // gancho/trava
      for (let i = 0; i < 3; i++) {
        const d = cyl(0.21 - i * 0.012, 0.035, M.dark, 'x');
        d.position.x = s * (0.82 + i * 0.045);
        barra.add(d);
      }
      barra.add(cyl(0.032, 0.04, M.gray, 'x')).position.x = s * 0.96;
    }

    const Lb = wp('neck_01').distanceTo(wp('pelvis')) - 0.04; // pelve -> ponto da barra nas costas
    const DB = 0.095;                                           // barra atrás do eixo da coluna
    const Az = PE_Z, Ay = tornozeloY;

    return function pose(u) {
      const p = idaEVolta(u, 0.5, 0.56);
      const k = lerp(K_TOPO, K_FUNDO, p) * DEG;
      const ps = lerp(PS_TOPO, PS_FUNDO, p) * DEG;
      const pt = Math.PI - k - ps;
      const joelho = v(0, Ay + L2 * Math.cos(ps), Az + L2 * Math.sin(ps));
      const hz = joelho.z - L1 * Math.sin(pt), hy = joelho.y + L1 * Math.cos(pt);
      // inclinação do tronco: a barra tem de ficar em z = 0
      let lo = -10 * DEG, hi = 80 * DEG;
      for (let i = 0; i < 40; i++) {
        const m = (lo + hi) / 2;
        const bz = hz + Lb * Math.sin(m) - DB * Math.cos(m);
        if (bz > 0) hi = m; else lo = m;
      }
      const phi = (lo + hi) / 2;
      const tdir = v(0, Math.cos(phi), Math.sin(phi));
      const costas = v(0, Math.sin(phi), -Math.cos(phi));

      b.reset();
      const H = v(0, hy, hz);
      b.pelve(H);
      aim('pelvis', 'spine_03', wp('pelvis').add(tdir));
      b.cabeca(6);
      const barraPos = H.clone().addScaledVector(tdir, Lb).addScaledVector(costas, DB);
      barra.position.set(0, barraPos.y, 0);

      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const tornozelo = v(s * 0.15, Ay, Az);
        b.perna(l, tornozelo, v(s * 0.3, 0.25, 1));
        b.pe(l, v(s * 0.26 * Lpe, bolaY - Ay, 0.96 * Lpe));
        // mãos na barra, pegada um pouco mais larga que os ombros
        const mao = v(s * 0.36, barraPos.y - 0.035, -0.045);
        b.braco(l, mao, v(s * 0.5, -1, -0.5));
        b.segurar(l, { dedos: v(0, 1, 0.3), polegar: v(-s, 0, 0), eixo: v(1, 0, 0), giro: 1 });
      }
      scene.updateMatrixWorld(true);
    };
  },
};
