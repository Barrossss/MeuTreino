// Coice na máquina (glute kickback), uma perna (glúteo). Em pé na plataforma, peito apoiado no estofado, mãos nas empunhaduras;
// o pé da perna de trabalho empurra a placa para trás (extensão do quadril, joelho quase estendido) e volta controlando.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, esticar, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

const PL = 0.10;                   // altura da plataforma
const LEAN = 22 * DEG;
export default {
  id: 'coice-maquina',
  titulo: 'Coice na máquina',
  musculos: ['gluteo'],
  camera: { pos: [3.3, 1.5, -1.5], alvo: [0, 0.78, -0.1], fov: 36 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { coxa: L1, canela: L2, tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    marcar(b, ['gluteoL']);
    b.sombra(2.4, [0, 0.6, 0.0]);
    const maq = new THREE.Group(); scene.add(maq);
    maq.add(rbox(0.78, PL, 1.0, 0.03, M.gray, 0, PL / 2, 0.05));
    maq.add(box(0.74, 0.006, 0.96, M.dark, 0, PL + 0.002, 0.05));
    // coluna frontal com estofado do peito e empunhaduras
    maq.add(rbox(0.09, 1.55, 0.09, 0.02, M.white, 0, 0.8, 0.62));
    maq.add(rbox(0.50, 0.07, 0.10, 0.02, M.white, 0, 1.58, 0.62));
    for (const s of [-1, 1]) {
      maq.add(rbox(0.07, 1.2, 0.07, 0.02, M.white, s * 0.27, 0.65, 0.64));
      const g1 = v(s * 0.24, 1.14, 0.44);
      maq.add(between(v(s * 0.27, 1.14, 0.62), v(g1.x, g1.y, g1.z + 0.1), 0.014, M.steel));
      const grip = cyl(0.02, 0.15, M.pad, 'z'); grip.position.copy(g1); maq.add(grip);
    }
    const peito = rbox(0.26, 0.36, 0.10, 0.04, M.pad); scene.add(peito);
    const haste = between(v(0, 0, 0), v(0, 1, 0), 0.02, M.white); scene.add(haste);
    // trilho lateral e placa que acompanha o pé da perna de trabalho (lado +x)
    const RX = 0.26, RY = 0.40;
    maq.add(rbox(0.05, 0.05, 1.25, 0.015, M.steel, RX, RY, -0.1));
    maq.add(rbox(0.07, 0.40, 0.07, 0.02, M.white, RX, 0.2, 0.52));
    maq.add(rbox(0.07, 0.40, 0.07, 0.02, M.white, RX, 0.2, -0.72));
    const placa = rbox(0.14, 0.024, 0.26, 0.012, M.steel); scene.add(placa);
    const bloco = rbox(0.07, 0.07, 0.16, 0.015, M.white); scene.add(bloco);
    const braco = between(v(0, 0, 0), v(0, 1, 0), 0.018, M.white); scene.add(braco);

    return function pose(u) {
      const p = idaEVolta(u, 0.42, 0.54);
      b.reset();
      b.pelve(v(0, PL + 0.91, -0.05));
      const t = v(0, Math.cos(LEAN), Math.sin(LEAN));
      aim('pelvis', 'spine_03', wp('pelvis').add(t));
      b.cabeca(lerp(18, 22, p));
      // perna de apoio (lado -x)
      b.perna('r', v(-0.115, PL + Ay, 0.0), v(-0.05, 0.2, 1));
      b.pe('r', v(0, bolaY - Ay, Lpe));
      // perna de trabalho (lado +x)
      const phi = lerp(15, -42, p) * DEG, kap = lerp(80, 12, p) * DEG;
      const hip = wp('thigh_l');
      const K = hip.clone().add(v(0, -Math.cos(phi), Math.sin(phi)).multiplyScalar(L1));
      const sg = phi - kap;
      const d = v(0, -Math.cos(sg), Math.sin(sg));
      const A = K.clone().addScaledVector(d, L2);
      b.perna('l', A, v(0.05, 0.2, 1));
      const f = v(0, d.z, -d.y).normalize();
      b.pe('l', f);
      // placa sob o pé
      const C = A.clone().addScaledVector(d, 0.085).addScaledVector(f, 0.05);
      placa.position.copy(C);
      const Xv = v(1, 0, 0), Zv = new THREE.Vector3().crossVectors(Xv, d).normalize();
      placa.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xv, d, Zv));
      bloco.position.set(RX, RY, C.z);
      esticar(braco, v(0.19, C.y, C.z), v(RX, RY, C.z));
      // peito no estofado
      const sp = wp('spine_03');
      const n = v(0, -Math.sin(LEAN), Math.cos(LEAN));
      const Pc = sp.clone().addScaledVector(n, 0.205).add(v(0, 0.02, 0));
      peito.position.copy(Pc);
      peito.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(1, 0, 0), t, n));
      esticar(haste, v(0, Pc.y, Pc.z + 0.06), v(0, Pc.y + 0.02, 0.62));
      // mãos nas empunhaduras
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const G = v(s * 0.24, 1.14, 0.44);
        b.braco(l, G.clone().add(v(-s * 0.03, -0.06, -0.075)), v(s * 0.8, -0.4, -0.2));
        b.segurar(l, { dedos: v(0, -0.6, 0.5).normalize(), polegar: v(0, 0, 1), eixo: v(0, 0, 1), giro: -s });
      }
      scene.updateMatrixWorld(true);
    };
  },
};
