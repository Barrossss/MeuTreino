// Panturrilha sentada na máquina (sóleo e panturrilha). Sentada, almofada sobre a parte baixa das coxas (acima dos joelhos),
// ponta dos pés na plataforma: calcanhares descem (alongam) e sobem o máximo possível, joelhos a ~90°.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, esticar, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

const DEGRAU = 0.12;
const ALFA_BAIXO = -12, ALFA_ALTO = 42;
const BX = 0.115;
export default {
  id: 'panturrilha-sentada',
  titulo: 'Panturrilha sentada',
  musculos: ['gluteo'],
  camera: { pos: [2.9, 1.9, -1.3], alvo: [0, 0.7, 0.2], fov: 38 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { coxa: L1, canela: L2, bolaY, pe: Lpe } = medidas;
    marcar(b, ['soleo', 'panturrilha']);
    b.sombra(2.2, [0, 0.5, 0.2]);
    const ZB = 0.62;                                       // z da bola do pé
    const HY = DEGRAU + 0.67, HZ = ZB - 0.41 - 0.02;       // quadril (pelve) fixo no assento
    const SEAT = HY - 0.125;
    const maq = new THREE.Group(); scene.add(maq);
    maq.add(rbox(0.50, 0.10, 0.36, 0.04, M.pad, 0, SEAT - 0.05, HZ - 0.08));            // assento (curto: as coxas avançam além da borda)
    const enc = rbox(0.44, 0.52, 0.09, 0.04, M.pad, 0, SEAT + 0.30, HZ - 0.28); enc.rotation.x = -8 * DEG; maq.add(enc);
    maq.add(rbox(0.10, SEAT - 0.1, 0.12, 0.02, M.white, 0, (SEAT - 0.1) / 2 + 0.05, HZ - 0.12));
    maq.add(rbox(0.09, 0.6, 0.07, 0.02, M.white, 0, SEAT + 0.1, HZ - 0.40));
    maq.add(rbox(0.9, 0.05, 0.1, 0.02, M.gray, 0, 0.025, HZ - 0.40));
    maq.add(rbox(0.12, 0.05, 1.5, 0.02, M.gray, 0, 0.025, HZ + 0.2));
    maq.add(rbox(0.9, 0.05, 0.1, 0.02, M.gray, 0, 0.025, ZB + 0.45));
    // plataforma dos pés (degrau inclinado)
    const ZP = ZB + 0.11;                                  // a plataforma começa logo antes da bola do pé: os calcanhares ficam livres para descer
    const deg = rbox(0.62, DEGRAU - 0.03, 0.30, 0.02, M.white, 0, 0.03 + (DEGRAU - 0.03) / 2, ZP);
    maq.add(deg);
    maq.add(box(0.60, 0.006, 0.28, M.dark, 0, DEGRAU + 0.001, ZP));
    maq.add(rbox(0.50, 0.04, 0.1, 0.015, M.white, 0, 0.06, ZB + 0.33));
    // almofada dos joelhos e braços da alavanca
    const almo = new THREE.Group(); scene.add(almo);
    almo.add(cyl(0.075, 0.46, M.pad, 'x'), cyl(0.02, 0.62, M.steel, 'x'));
    const hastes = [-1, 1].map(() => { const h = between(v(0, 0, 0), v(0, 1, 0), 0.02, M.white); scene.add(h); return h; });
    const corpos = []; b.pessoa.traverse((o) => { if (o.isSkinnedMesh) corpos.push(o); });
    const tmp = v();
    const PIVZ = ZB + 0.45;
    for (const s of [-1, 1]) {
      maq.add(rbox(0.07, 0.85, 0.07, 0.02, M.white, s * 0.31, 0.45, PIVZ));
      maq.add(rbox(0.08, 0.05, 0.6, 0.02, M.gray, s * 0.31, 0.025, PIVZ - 0.25));
      const e = cyl(0.04, 0.06, M.gray, 'x'); e.position.set(s * 0.31, 0.84, PIVZ); maq.add(e);
    }
    return function pose(u) {
      const p = idaEVolta(u, 0.42, 0.52);
      const alfa = lerp(ALFA_BAIXO, ALFA_ALTO, p) * DEG;
      b.reset();
      const A = [];
      for (const s of [-1, 1]) {
        const bola = v(s * BX, DEGRAU + bolaY + 0.022, ZB);
        A[s] = bola.clone().add(v(0, Math.sin(alfa) * Lpe, -Math.cos(alfa) * Lpe));
      }
      const K = A[1].clone().add(v(0, L2, 0.0));          // canela na vertical
      b.pelve(v(0, HY, HZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, 1, -0.10)));
      b.cabeca(2);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const Ka = A[s].clone().add(v(0, L2, 0.0));
        // mantém o quadril fixo: ajusta o tornozelo se a coxa não alcançar
        b.perna(l, A[s], v(0, 1, 0.5));
        const bola = v(s * BX, DEGRAU + bolaY + 0.022, ZB);
        b.pe(l, bola.clone().sub(A[s]));
      }
      // almofada sobre a coxa, logo acima dos joelhos
      const k = wp('calf_l'), h = wp('thigh_l');
      const P = k.clone().lerp(h, 0.22);
      // a almofada assenta tangente por cima da coxa (raio 7,5 cm)
      scene.updateMatrixWorld(true);
      let Py = -9;
      for (const sk of corpos) {
        const n = sk.geometry.attributes.position.count;
        for (let i = 0; i < n; i++) {
          sk.getVertexPosition(i, tmp).applyMatrix4(sk.matrixWorld);
          if (Math.abs(tmp.x) > 0.17) continue;
          const dz = tmp.z - P.z;
          if (Math.abs(dz) >= 0.075) continue;
          Py = Math.max(Py, tmp.y + Math.sqrt(0.075 * 0.075 - dz * dz));
        }
      }
      P.y = Py + 0.003;
      almo.position.set(0, P.y, P.z);
      hastes.forEach((hh, i) => { const s = i ? 1 : -1; esticar(hh, v(s * 0.26, P.y, P.z), v(s * 0.31, 0.84, PIVZ)); });
      // mãos sobre as extremidades da almofada
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const W = v(s * 0.17, P.y + 0.11, P.z - 0.05);
        b.braco(l, W, v(s * 0.9, 0.3, 0.3));
        b.segurar(l, { dedos: v(0, 0, 1), polegar: v(-s, 0, 0), eixo: v(1, 0, 0), giro: 1 });
        // dedos mais abertos, acompanhando a curva do estofado (a curva padrão entraria nele)
        const dm = wp('middle_01_' + l).sub(wp('hand_' + l)).normalize();
        for (const f of ['index', 'middle', 'ring', 'pinky']) {
          const nomes = [f + '_01_' + l, f + '_02_' + l, f + '_03_' + l, f + '_04_leaf_' + l];
          [8, 24, 42].forEach((deg, i) => aim(nomes[i], nomes[i + 1], wp(nomes[i]).add(dm.clone().applyAxisAngle(v(1, 0, 0), deg * DEG))));
        }
      }
      scene.updateMatrixWorld(true);
    };
  },
};
