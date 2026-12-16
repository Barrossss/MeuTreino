// Abdominal no solo (abdômen), num colchonete. Deitada de costas, joelhos dobrados, pés no chão,
// braços cruzados no peito (sem puxar o pescoço). Sobe só a parte de cima das costas (~35°),
// lombar sempre apoiada, e volta devagar.
import { THREE, DEG, M, v, rbox, idaEVolta, lerp } from '../base.js';

const MAT_TOPO = 0.045;
const F_MAX = 55;   // elevação máxima dos ombros (graus)

export default {
  id: 'abdominal-solo',
  titulo: 'Abdominal no solo',
  musculos: ['abdomen'],
  camera: { pos: [3.1, 1.2, 0.9], alvo: [0, 0.2, 0.0], fov: 37 },
  async montar(b) {
    const { scene, wp, aim, medidas, giroDe } = b;
    b.sombra(2.2, [0, 0.1, 0]);
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    const mat = rbox(0.78, MAT_TOPO, 2.3, 0.02, M.mat, 0, MAT_TOPO / 2, -0.05);
    scene.add(mat);
    scene.add(rbox(0.82, 0.012, 2.34, 0.005, M.gray, 0, 0.006, -0.05));

    return function pose(u) {
      const p = idaEVolta(u, 0.45, 0.52);
      const f = F_MAX * p * DEG;
      b.reset();
      const H = v(0, MAT_TOPO + 0.095, -0.12);
      b.pelve(H);
      const dir = (beta) => v(0, Math.sin(beta), -Math.cos(beta));  // cabeça fica em -z
      const seq = [['pelvis', 'spine_01', 0], ['spine_01', 'spine_02', f * 0.12], ['spine_02', 'spine_03', f * 0.5],
        ['spine_03', 'neck_01', f * 0.95], ['neck_01', 'Head', f * 1.05 + 8 * DEG]];
      for (const [a, c, beta] of seq) aim(a, c, wp(a).add(dir(beta)));
      b.bones.Head.rotateX(32 * DEG * p);   // queixo aproximando do peito
      scene.updateMatrixWorld(true);

      // pernas: quadril e joelho dobrados, pés inteiros no chão
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const tornozelo = v(s * 0.13, MAT_TOPO + Ay, H.z + 0.52);
        b.perna(l, tornozelo, v(s * 0.25, 1, 0));
        b.pe(l, v(s * 0.08 * Lpe, bolaY - Ay, 0.99 * Lpe));
      }
      // braços cruzados no peito
      const g = giroDe('spine_03');
      const nrm = v(0, 0, 1).applyQuaternion(g), cima = v(0, 1, 0).applyQuaternion(g), lat = v(1, 0, 0).applyQuaternion(g);
      const centro = wp('spine_03');
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const alvo = centro.clone().addScaledVector(nrm, s > 0 ? 0.135 : 0.115).addScaledVector(cima, 0.075).addScaledVector(lat, -s * 0.10);
        b.braco(l, alvo, lat.clone().multiplyScalar(s).addScaledVector(nrm, 0.7));
      }
      scene.updateMatrixWorld(true);
    };
  },
};
