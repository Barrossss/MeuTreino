// (MASCULINO) Leg press 45° (quadríceps e glúteo). Deitada no encosto reclinado, empurra a plataforma
// que desliza nos trilhos a 45°. Quadril fixo no assento; joelho vai de ~90° a quase estendido (sem travar).
import { marcarMusculosLegPressMasc } from '../musculos-leg-press-45-masc.js';
import { personagemMasc } from '../personagem-masc.js';
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, idaEVolta, lerp } from '../base.js';

const TH_B = 32 * DEG;                               // inclinação do encosto (a partir do chão)
const T = v(0, Math.sin(TH_B), -Math.cos(TH_B));     // quadril -> ombros
const N = v(0, Math.cos(TH_B), Math.sin(TH_B));      // sai do encosto, em direção ao corpo
const R = v(0, Math.SQRT1_2, Math.SQRT1_2);          // direção dos trilhos (45°)
const U = v(0, Math.SQRT1_2, -Math.SQRT1_2);         // perpendicular aos trilhos, no plano vertical
const X = v(1, 0, 0);
const H = v(0, 0.45, -0.05);                         // quadril
const RAIL_X = 0.47;
const D_MIN = 0.72, D_MAX = 0.93;                    // distância quadril -> plataforma (m)

const orient = (o, x, y, z) => o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
const P = (s, x = 0, du = 0) => H.clone().addScaledVector(R, s).addScaledVector(U, du).add(v(x, 0, 0));

export default {
  id: 'leg-press-45-masc',
  titulo: 'Leg press 45°',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [3.3, 2.6, -0.6], alvo: [0, 0.74, 0.12], fov: 33 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.4, [0, 0.6, 0.3]);
    marcarMusculosLegPressMasc(b);
    const maq = new THREE.Group();
    scene.add(maq);

    // ---- base no chão e trilhos ----
    const S0 = -0.34, S1 = 1.28;   // início e fim dos trilhos (ao longo de R)
    for (const s of [-1, 1]) {
      const x = s * RAIL_X;
      maq.add(box(0.07, 0.06, 1.95, M.gray, x, 0.03, 0.30));                       // viga no chão
      maq.add(between(P(S0, x), P(S1, x), 0.026, M.steel));                       // trilho
      for (const sp of [S0 + 0.04, 0.45, S1 - 0.02]) {                            // apoios do trilho
        const a = P(sp, x);
        maq.add(between(v(x, 0.05, a.z), a, 0.028, M.white));
      }
    }
    maq.add(box(1.02, 0.06, 0.10, M.gray, 0, 0.03, -0.62));
    maq.add(box(1.02, 0.06, 0.10, M.gray, 0, 0.03, 1.22));
    maq.add(between(P(S1, -RAIL_X), P(S1, RAIL_X), 0.026, M.white));              // travessa do topo
    maq.add(between(P(S0 + 0.04, -RAIL_X), P(S0 + 0.04, RAIL_X), 0.026, M.white)); // travessa de baixo

    // ---- encosto/assento reclinado ----
    const board = rbox(0.46, 0.98, 0.09, 0.04, M.pad);
    orient(board, X, T, N);
    board.position.copy(H).addScaledVector(N, -0.155).addScaledVector(T, 0.37);
    maq.add(board);
    const apoioPelve = rbox(0.40, 0.20, 0.08, 0.035, M.pad);                       // pad extra sob o quadril
    orient(apoioPelve, X, T, N);
    apoioPelve.position.copy(H).addScaledVector(N, -0.085).addScaledVector(T, -0.04);
    maq.add(apoioPelve);
    const cab = rbox(0.30, 0.20, 0.07, 0.03, M.pad);                               // apoio da cabeça
    orient(cab, X, T, N);
    cab.position.copy(H).addScaledVector(N, -0.125).addScaledVector(T, 0.86);
    maq.add(cab);
    // estrutura embaixo do encosto
    for (const s of [-1, 1]) {
      const x = s * 0.17;
      const a = H.clone().addScaledVector(N, -0.22).addScaledVector(T, 0.05); a.x = x;
      const c = H.clone().addScaledVector(N, -0.22).addScaledVector(T, 0.78); c.x = x;
      maq.add(between(a, c, 0.025, M.white));
      maq.add(between(a, v(x, 0.04, a.z + 0.05), 0.026, M.white));
      maq.add(between(c, v(x, 0.04, c.z - 0.10), 0.026, M.white));
      // alça lateral (mãos)
      const g0 = H.clone().addScaledVector(N, -0.10).addScaledVector(T, 0.05); g0.x = s * 0.24;
      const g1 = v(s * 0.315, H.y + 0.15, H.z + 0.02);
      maq.add(between(g0, v(g1.x, g1.y, g1.z - 0.10), 0.013, M.steel));
      const grip = cyl(0.02, 0.15, M.pad, 'z');
      grip.position.set(g1.x, g1.y, g1.z);
      maq.add(grip);
    }
    maq.add(between(P(-0.2, -0.17, -0.0).setY(0.04), P(-0.2, 0.17).setY(0.04), 0.025, M.white));

    // ---- plataforma (carrinho) ----
    const plat = new THREE.Group();
    orient(plat, X, U, R);                     // x = largura, y = ao longo de U (sobe e vai para trás), z = ao longo dos trilhos
    scene.add(plat);
    plat.add(rbox(0.80, 0.64, 0.045, 0.02, M.steel, 0, 0.0, 0));
    plat.add(rbox(0.80, 0.05, 0.06, 0.02, M.gray, 0, -0.30, 0.02));
    plat.add(rbox(0.80, 0.05, 0.06, 0.02, M.gray, 0, 0.30, 0.02));
    plat.add(rbox(0.06, 0.64, 0.06, 0.02, M.gray, -0.37, 0, 0.02));
    plat.add(rbox(0.06, 0.64, 0.06, 0.02, M.gray, 0.37, 0, 0.02));
    for (const s of [-1, 1]) {
      plat.add(rbox(0.11, 0.10, 0.12, 0.02, M.white, s * 0.43, -0.12, 0.02));      // braço até o trilho
      plat.add(rbox(0.07, 0.14, 0.20, 0.025, M.white, s * RAIL_X, -0.12, 0.02));   // carro no trilho
      const horn = cyl(0.026, 0.34, M.steel, 'x');
      horn.position.set(s * 0.65, -0.12, 0.06);
      plat.add(horn);
      for (let i = 0; i < 3; i++) {
        const d = cyl(0.19, 0.035, M.dark, 'x');
        d.position.set(s * (0.57 + i * 0.045), -0.12, 0.06);
        plat.add(d);
        const aro = cyl(0.045, 0.037, M.gray, 'x');
        aro.position.copy(d.position);
        plat.add(aro);
      }
    }

    // ---- pose ----
    return function pose(u) {
      const p = idaEVolta(u, 0.42, 0.53);
      b.reset();
      b.pelve(H);
      aim('pelvis', 'spine_03', wp('pelvis').add(T));
      const d = lerp(D_MIN, D_MAX, p);
      const centro = H.clone().addScaledVector(R, d);
      plat.position.copy(centro).addScaledVector(U, 0.03);
      // pernas: pés apoiados na face da plataforma voltada para a pessoa
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const xo = s * 0.145;
        const tornozelo = centro.clone().addScaledVector(R, -0.095).addScaledVector(U, -0.02); tornozelo.x = xo;
        const joelho = b.perna(l, tornozelo, U.clone().multiplyScalar(1).add(v(s * 0.30, 0, 0)));
        b.pe(l, U.clone().multiplyScalar(0.92).addScaledVector(R, 0.38));
        // braços: mãos nas alças laterais
        const G = v(s * 0.315, H.y + 0.15, H.z + 0.02);
        const dF = v(0, -0.6, 0.5).normalize();
        const alvo = G.clone().add(v(-s * 0.03, -0.06, -0.075));
        b.braco(l, alvo, v(s * 0.8, -0.4, -0.5));
        b.segurar(l, { dedos: dF, polegar: v(0, 0, 1), eixo: v(0, 0, 1), giro: -s });
      }
      scene.updateMatrixWorld(true);
    };
  },
};
