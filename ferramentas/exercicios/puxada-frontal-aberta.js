// Puxada frontal aberta (personagem masculino). Dorsais.
// Sentado, coxas presas sob o rolete, tronco levemente inclinado para trás e fixo. Pegada aberta pronada.
// Puxa a barra da altura dos braços estendidos até a parte de cima do peito; cotovelos para baixo e para trás.
// Cabo: barra -> polia alta 1 -> polia alta 2 -> pilha de pesos (comprimento total constante: a pilha sobe quando a barra desce).
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrarM, torreM, sobeTorre, caboPoli, em } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const LEAN = 12 * DEG, PY = 0.52, PZ = -0.12, YT = 2.12, ZP1 = 0.14, ZP2 = 0.78, RP = 0.06;
const ZS = ZP2 + RP;        // a pilha fica logo abaixo do lado de fora da polia 2 (cabo vertical)

export default {
  id: 'puxada-frontal-aberta',
  titulo: 'Puxada frontal aberta',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [-2.8, 2.0, -1.5], alvo: [0.0, 1.15, 0.3], fov: 38 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.6, [0, 0.9, 0.2]);
    marcarMusculosDia2(b, ['dorsaisM']);
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    // chão da máquina, banco
    scene.add(rbox(0.9, 0.06, 2.0, 0.02, M.gray, 0, 0.03, 0.4));
    scene.add(rbox(0.11, 0.30, 0.11, 0.02, M.white, 0, 0.21, PZ));
    scene.add(rbox(0.46, 0.09, 0.50, 0.035, M.pad, 0, PY - 0.09 - 0.045, PZ + 0.05));
    // colunas, viga superior, apoio de coxas regulável (rolete sobre as coxas)
    const XC = 0.36, ZC = ZP2 + 0.14;
    for (const s of [-1, 1]) {
      scene.add(rbox(0.07, 2.2, 0.07, 0.015, M.white, s * XC, 1.13, ZC));
      scene.add(between(v(s * 0.3, 0.64, ZC), v(s * 0.3, 0.64, 0.16), 0.018, M.steel));
    }
    scene.add(rbox(0.8, 0.07, 0.09, 0.02, M.white, 0, YT, ZC));
    scene.add(rbox(0.09, 0.09, ZC - ZP1 + 0.1, 0.02, M.white, 0, YT, (ZC + ZP1) / 2 - 0.05));
    const rolo = cyl(0.05, 0.52, M.pad, 'x'); rolo.position.set(0, 0.65, 0.17); scene.add(rolo);
    scene.add(em(cyl(RP, 0.03, M.steel, 'x'), 0, YT - 0.07, ZP1));
    scene.add(em(cyl(RP, 0.03, M.steel, 'x'), 0, YT - 0.07, ZP2));
    const tp = torreM(0, ZS, 1.9); scene.add(tp.grupo);
    // barra larga com pontas anguladas para baixo
    const barra = new THREE.Group();
    barra.add(between(v(-0.38, 0, 0), v(0.38, 0, 0), 0.0145, M.steel));
    for (const s of [-1, 1]) {
      barra.add(between(v(s * 0.38, 0, 0), v(s * 0.52, -0.07, 0.0), 0.0145, M.steel));
      const gr = cyl(0.0175, 0.12, M.pad, 'x'); gr.position.set(s * 0.45, -0.035, 0); barra.add(gr);
    }
    barra.add(between(v(0, 0, 0), v(0, 0.05, 0), 0.01, M.steel));
    scene.add(barra);
    const cabo = caboPoli(scene, 5);
    const YP = YT - 0.07;
    const P1 = v(0, YP, ZP1 - RP), P1b = v(0, YP + RP, ZP1), P2b = v(0, YP + RP, ZP2), P2 = v(0, YP, ZP2 + RP);
        return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      b.pelve(v(0, PY, PZ));
      const U = v(0, Math.cos(LEAN), -Math.sin(LEAN));
      aim('pelvis', 'spine_03', wp('pelvis').add(U));
      b.cabeca(0);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, v(s * 0.15, Ay + 0.06, PZ + 0.42), v(s * 0.1, 1, 0.4));
        b.pe(l, v(s * 0.05 * Lpe, bolaY - Ay, 0.99 * Lpe));
      }
      const shM = wp('upperarm_l').add(wp('upperarm_r')).multiplyScalar(0.5);
      const Lb = medidas.braco + medidas.antebraco, yTop = shM.y + Math.sqrt(Math.max((0.96 * Lb) ** 2 - 0.28 ** 2 - 0.1 ** 2, 0.04)) + 0.15;   // em cima: braços quase retos
      const yb = (q) => lerp(yTop, shM.y - 0.01, q), zb = (q) => lerp(shM.z + 0.14, shM.z + 0.2, q);
      const y = yb(p), z = zb(p);
      const gx = lerp(0.47, 0.45, p);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const dedos = v(0, 1, 0.3), palma = v(0, 0, 1);
        // a pegada fica na barra: o punho é calculado a partir do centro da pegada
        const G = v(s * gx, y - 0.035, z);
        const punho = G.clone().addScaledVector(dedos.clone().normalize(), -0.115).addScaledVector(palma, -0.03);
        agarrarM(b, l, punho, dedos, palma, v(-s, 0, 0), v(1, 0, 0), v(s * 0.5, -0.7, -0.6), { polegarCurva: [-35, 0, 30] });
      }
      barra.position.set(0, y, z);
      const anel = v(0, y + 0.05, z);
      const L0 = v(0, yb(0) + 0.05, zb(0)).distanceTo(P1);
      const dy = anel.distanceTo(P1) - L0;      // comprimento total do cabo é constante: a pilha sobe o quanto o trecho da barra cresce
      const fim = sobeTorre(tp, dy, 6);
      cabo([anel, P1, P1b, P2b, P2, fim]);
      scene.updateMatrixWorld(true);
    };
  },
};
