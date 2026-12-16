// Elevação pélvica na máquina (glúteo). Parte alta das costas apoiada no banco, pés no chão,
// um apoio acolchoado sobre o quadril; o quadril sobe até o tronco e as coxas ficarem alinhados (joelho ~90°) e desce.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, esticar, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

const BANCO = 0.30;                 // altura do banco (topo do estofado: as escápulas apoiam em cima)
const S = v(0, 0.47, -0.58);        // ombros (osso spine_03) apoiados no banco
const LT = 0.36;                    // pelve -> spine_03
const GRIP_T = 0.5;                 // posição da empunhadura ao longo da haste (0 = apoio, 1 = pivô)
const GIRO = 1;
const ZF = 0.14;                    // tornozelos
export default {
  id: 'elevacao-pelvica',
  titulo: 'Elevação pélvica na máquina',
  musculos: ['gluteo'],
  camera: { pos: [3.1, 0.55, 0.9], alvo: [0, 0.4, -0.3], fov: 36 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { bolaY, pe: Lpe } = medidas;
    const Ay = medidas.tornozeloY + 0.012;   // os pés apoiam em cima das placas (1,2 cm), não dentro delas
    marcar(b, ['gluteo']);
    b.sombra(2.4, [0, 0.4, -0.1]);
    const maq = new THREE.Group();
    scene.add(maq);
    // banco para a parte alta das costas
    maq.add(rbox(0.50, 0.10, 0.62, 0.04, M.pad, 0, BANCO - 0.05, -0.82));
    for (const z of [-0.98, -0.66]) {
      maq.add(rbox(0.10, BANCO - 0.1, 0.10, 0.02, M.white, 0, (BANCO - 0.1) / 2 + 0.05, z));
      maq.add(rbox(0.62, 0.05, 0.10, 0.02, M.gray, 0, 0.025, z));
    }
    maq.add(rbox(0.1, 0.1, 0.4, 0.02, M.white, 0, 0.1, -0.82));
    // pivôs atrás do banco (alavanca do apoio do quadril)
    const PV = v(0, 0.95, -1.05);
    for (const s of [-1, 1]) {
      maq.add(rbox(0.07, 1.0, 0.07, 0.02, M.white, s * 0.42, 0.52, PV.z));
      maq.add(rbox(0.07, 0.05, 0.72, 0.02, M.gray, s * 0.42, 0.025, PV.z + 0.0));
      const e = cyl(0.04, 0.06, M.gray, 'x'); e.position.set(s * 0.42, PV.y, PV.z); maq.add(e);
    }
    const corpos = []; b.pessoa.traverse((o) => { if (o.isSkinnedMesh) corpos.push(o); });
    const tmp = v(0, 0, 0);
    const RA = 0.07;                // raio do apoio
    const apoio = new THREE.Group(); scene.add(apoio);
    apoio.add(cyl(0.07, 0.50, M.pad, 'x'), cyl(0.02, 0.66, M.steel, 'x'));
    const hastes = [-1, 1].map(() => { const h = between(v(0, 0, 0), v(0, 1, 0), 0.02, M.white); scene.add(h); return h; });
    const aperto = [-1, 1].map(() => { const h = between(v(0, 0, 0), v(0, 1, 0), 0.016, M.steel); scene.add(h); return h; });
    const punhos = [-1, 1].map(() => { const h = between(v(0, 0, 0), v(0, 1, 0), 0.027, M.dark); scene.add(h); return h; });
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
      b.cabeca(lerp(25, 12, p));                  // olhando para frente/cima
      const n = v(0, t.z * -1, 0).setY(Math.abs(t.z)); n.z = t.y * -1 * -1; // normal da barriga (para cima)
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const tor = v(s * 0.13, Ay, ZF);
        b.perna(l, tor, v(s * 0.1, 1, 0.4));
        b.pe(l, v(s * 0.1 * Lpe, bolaY - medidas.tornozeloY, 0.97 * Lpe));
      }
      // apoio sobre o quadril (acima da pelve)
      // o apoio assenta TANGENTE por cima do corpo: altura mínima em que o cilindro (raio RA) não toca a malha do corpo
      // na faixa do apoio (braços ainda em repouso, fora da faixa em x)
      const Cz = H.z - 0.03;
      scene.updateMatrixWorld(true);
      let Cy = -9;
      for (const sk of corpos) {
        const n = sk.geometry.attributes.position.count;
        for (let k = 0; k < n; k++) {
          sk.getVertexPosition(k, tmp).applyMatrix4(sk.matrixWorld);
          if (Math.abs(tmp.x) > 0.17) continue;
          const dz = tmp.z - Cz;
          if (Math.abs(dz) >= RA) continue;
          Cy = Math.max(Cy, tmp.y + Math.sqrt(RA * RA - dz * dz));
        }
      }
      const C = v(0, Cy + 0.003, Cz);
      apoio.position.copy(C);
      hastes.forEach((h, i) => { const s = i ? 1 : -1; esticar(h, v(s * 0.31, C.y, C.z), v(s * 0.42, PV.y, PV.z)); });
      aperto.forEach((h, i) => { const s = i ? 1 : -1; esticar(h, v(s * 0.31, C.y, C.z), v(s * 0.26, C.y, C.z)); });
      // mãos nas hastes do apoio (o braço não alcança o topo do estofado): cada mão fecha em volta de uma empunhadura na haste
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const A = v(s * 0.31, C.y, C.z), B2 = v(s * 0.42, PV.y, PV.z);
        const dir = B2.clone().sub(A).normalize();
        const P = A.clone().lerp(B2, GRIP_T);
        esticar(punhos[s > 0 ? 1 : 0], P.clone().addScaledVector(dir, -0.07), P.clone().addScaledVector(dir, 0.07));
        const dedos = v(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
        let W = P.clone().addScaledVector(dedos, -0.1);
        for (let it = 0; it < 3; it++) {
          b.braco(l, W, v(s * 0.5, -0.6, -0.3));
          b.segurar(l, { dedos, polegar: v(-s, 0, 0), eixo: dir, giro: GIRO });
          const ctr = v();
          const ns = ['middle_01_', 'middle_02_', 'middle_03_', 'middle_04_leaf_'];
          ns.forEach((n) => ctr.add(wp(n + l)));
          ctr.multiplyScalar(1 / ns.length);
          W = W.clone().add(P.clone().sub(ctr));
        }
      }
      scene.updateMatrixWorld(true);
    };
  },
};
