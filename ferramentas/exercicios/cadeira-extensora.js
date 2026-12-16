// Cadeira extensora (quadríceps). Sentada, tronco inclinado 12° para trás, só o joelho se move.
import { THREE, DEG, M, v, rbox, box, cyl, between, esticar, mesh, ease } from '../base.js';

const A_MIN = 4 * DEG;   // joelho ~90° (canela quase vertical)
const A_MAX = 80 * DEG;  // perna estendida (quase horizontal)
const LEAN = 12 * DEG;   // tronco inclinado para trás
const SEAT_TOP = 0.44;
const HIP_Y = 0.53;

// u (0..1) do ciclo -> posição p (0..1): sobe, pausa no topo, desce controlado
function perfil(u) {
  if (u < 0.38) return ease(u / 0.38);
  if (u < 0.50) return 1 - 0.03 * Math.sin(Math.PI * (u - 0.38) / 0.12);
  return 1 - ease((u - 0.50) / 0.50);
}

export default {
  id: 'cadeira-extensora',
  titulo: 'Cadeira extensora',
  musculos: ['quadriceps'],
  camera: { pos: [2.25, 2.35, 3.0], alvo: [0.0, 0.78, 0.2], fov: 30 },
  async montar(b) {
    const { scene, bones, wp, aim, ik2, medidas, segurar } = b;
    const { coxa: Lthigh, canela: Lcalf, pe: Lfoot, braco: Lupper, antebraco: Lfore } = medidas;
    const maqGrupo = new THREE.Group();
    scene.add(maqGrupo);
    const maq = maqGrupo;

  // base e pés
  maq.add(box(0.12, 0.06, 1.7, M.gray, 0, 0.03, 0.05));
  maq.add(rbox(0.72, 0.06, 0.14, 0.02, M.gray, 0, 0.03, 0.78));
  maq.add(rbox(0.72, 0.06, 0.14, 0.02, M.gray, 0, 0.03, -0.62));
  // coluna do assento
  // (duas colunas, deixando o caminho do cabo livre no meio)
  for (const sx of [-1, 1]) maq.add(rbox(0.05, 0.32, 0.11, 0.015, M.white, sx * 0.105, 0.22, -0.02));
  // assento (almofada)
  maq.add(rbox(0.44, 0.09, 0.50, 0.035, M.pad, 0, SEAT_TOP - 0.045, 0.0));
  // encosto inclinado + coluna
  const encosto = rbox(0.43, 0.62, 0.095, 0.04, M.pad, 0, 0, 0);
  encosto.position.set(0, SEAT_TOP + 0.33, -0.30);
  encosto.rotation.x = -LEAN;
  maq.add(encosto);
  maq.add(rbox(0.09, 0.80, 0.07, 0.02, M.white, 0, 0.62, -0.40));

  // alças laterais
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(s * 0.27, SEAT_TOP + 0.01, -0.06);
    const b = new THREE.Vector3(s * 0.30, 0.66, 0.0);
    maq.add(between(a, b, 0.014, M.steel));
    const g = cyl(0.019, 0.15, M.pad, 'y');
    g.position.set(s * 0.30, 0.66, 0.07);
    maq.add(g);
    maq.add(between(new THREE.Vector3(s * 0.30, 0.66, 0.0), new THREE.Vector3(s * 0.30, 0.66, 0.07), 0.013, M.steel));
    maq.add(between(new THREE.Vector3(s * 0.12, SEAT_TOP - 0.06, -0.02), a, 0.014, M.steel));
  }

  // torre de pesos (atrás)
  const torre = new THREE.Group();
  torre.position.set(0, 0, -0.78);
  maq.add(torre);
  torre.add(box(0.46, 1.62, 0.03, M.white, 0, 0.84, -0.12));
  torre.add(box(0.03, 1.62, 0.26, M.white, -0.23, 0.84, -0.01));
  torre.add(box(0.03, 1.62, 0.26, M.white, 0.23, 0.84, -0.01));
  torre.add(rbox(0.50, 0.07, 0.34, 0.02, M.gray, 0, 1.68, -0.01));
  for (const x of [-0.12, 0.12]) torre.add(mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.5, 12), M.steel, x, 0.83, 0));
  const placas = [];
  for (let i = 0; i < 12; i++) {
    const pl = rbox(0.36, 0.042, 0.22, 0.008, i % 2 ? M.gray : M.steel, 0, 0.16 + i * 0.05, 0);
    pl.userData.y0 = pl.position.y;
    torre.add(pl);
    placas.push(pl);
  }
  const PLACAS_QUE_SOBEM = 8; // placas acima do pino sobem
  // cabo
  // (sai da ponta da alavanca para baixo, passa embaixo do assento e sobe dentro da torre: nunca atravessa o corpo)
  const P0 = v(0, 0, 0), P1 = v(0, 1, 0);
  const cabos = [0, 1, 2].map(() => { const c = between(P0, P1, 0.006, M.dark); maq.add(c); return c; });
  const Y_CABO = 0.11;

  // alavanca (gira no eixo do joelho)
  const alavanca = new THREE.Group();
  maq.add(alavanca);
  const L_PAD = 0.38;
  for (const s of [-1, 1]) {
    alavanca.add(between(new THREE.Vector3(s * 0.235, 0, 0), new THREE.Vector3(s * 0.235, -L_PAD, 0.10), 0.017, M.white));
    const eixo = cyl(0.04, 0.05, M.gray, 'x');
    eixo.position.set(s * 0.235, 0, 0);
    alavanca.add(eixo);
  }
  const rolo = cyl(0.046, 0.40, M.pad, 'x');
  rolo.position.set(0, -L_PAD, 0.10);
  alavanca.add(rolo);
  const rolo2 = cyl(0.016, 0.50, M.steel, 'x');
  rolo2.position.set(0, -L_PAD, 0.10);
  alavanca.add(rolo2);
  // (a travessa fica abaixo e atrás do joelho, nunca atravessa as pernas)
  const cauda = new THREE.Vector3(0, -0.5, -0.5).normalize().multiplyScalar(0.16);
  for (const s of [-1, 1]) alavanca.add(between(new THREE.Vector3(s * 0.235, 0, 0), new THREE.Vector3(s * 0.235, cauda.y, cauda.z), 0.02, M.white));
  alavanca.add(between(new THREE.Vector3(-0.235, cauda.y, cauda.z), new THREE.Vector3(0.235, cauda.y, cauda.z), 0.02, M.steel));
  // suporte do eixo (parte fixa)
  const suportes = new THREE.Group();
  maq.add(suportes);


    function pose(u) {
      const p = perfil(u);
      b.reset();
      const a = A_MIN + (A_MAX - A_MIN) * p;
      // pelve e tronco
      b.pelve(v(0, HIP_Y, -0.03));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.cos(LEAN), -Math.sin(LEAN))));
      b.cabeca(3);

      const kneeY = [];
      for (const s of [-1, 1]) {
        const l = s < 0 ? 'r' : 'l';
        const hipP = wp('thigh_' + l);
        const dir = v((l === 'l' ? 1 : -1) * 0.10, 0.04, 1).normalize();
        const knee = hipP.clone().addScaledVector(dir, Lthigh);
        aim('thigh_' + l, 'calf_' + l, knee);
        const ankle = knee.clone().add(v(0, -Math.cos(a), Math.sin(a)).multiplyScalar(Lcalf));
        aim('calf_' + l, 'foot_' + l, ankle);
        const fd = v(0, Math.sin(a), Math.cos(a)).add(v(0, -Math.cos(a), Math.sin(a)).multiplyScalar(0.2)).normalize();
        aim('foot_' + l, 'ball_' + l, ankle.clone().addScaledVector(fd, Lfoot));
        kneeY.push(knee);
        // braços
        const sh = wp('upperarm_' + l);
        const xs = l === 'l' ? 1 : -1;
        const G = v(xs * 0.30, 0.66, 0.07);
        const dF = v(0, -0.2, 1).normalize();
        const alvo = G.clone().addScaledVector(dF, -0.095).add(v(xs * 0.035, 0, 0));
        const elb = ik2(sh, alvo, Lupper, Lfore, v(xs * 0.35, -0.8, -0.5));
        aim('upperarm_' + l, 'lowerarm_' + l, elb);
        aim('lowerarm_' + l, 'hand_' + l, alvo);
        segurar(l, { dedos: dF, polegar: v(0, 1, 0), eixo: v(0, 1, 0), giro: -xs });
      }
      scene.updateMatrixWorld(true);

      // máquina acompanha: eixo no joelho
      const kneeC = kneeY[0].clone().lerp(kneeY[1], 0.5);
      alavanca.position.copy(kneeC);
      alavanca.rotation.x = -a;
      alavanca.updateMatrixWorld(true);
      const ponta = alavanca.localToWorld(cauda.clone());
      const alvoCabo = v(0, 0.16 + 4 * 0.05 + 0.1 + 0.12 * p, -0.78);
      const c1 = v(0, Y_CABO, ponta.z), c2 = v(0, Y_CABO, -0.78);
      esticar(cabos[0], ponta, c1);
      esticar(cabos[1], c1, c2);
      esticar(cabos[2], c2, alvoCabo);
      placas.forEach((pl, i) => { pl.position.y = pl.userData.y0 + (i >= 12 - PLACAS_QUE_SOBEM ? 0.12 * p : 0); });
      suportes.clear();
      for (const s of [-1, 1]) {
        const c = kneeC.clone(); c.x = s * 0.235;
        suportes.add(between(c.clone().add(v(0, 0, -0.01)), v(s * 0.235, 0.26, -0.02), 0.035, M.white));
        suportes.add(between(v(s * 0.235, 0.26, -0.02), v(s * 0.06, 0.2, -0.02), 0.03, M.white));
      }
    }
    return pose;
  },
};
