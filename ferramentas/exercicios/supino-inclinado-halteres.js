// Supino inclinado com halteres (personagem masculino). Peitoral (parte de cima) e deltoide anterior.
// Banco com encosto a 40° (cabeça, costas e glúteo apoiados), pés no chão. Pegada pronada, antebraços na vertical.
// Desce até a parte de cima do peito (cotovelos ~50° do tronco, abaixo da linha do banco) e empurra até quase estender,
// aproximando os halteres sem encostar um no outro. O banco é fixo: só os braços e os halteres se movem.
import { THREE, DEG, M, v, rbox, box, cyl, between, halter, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrarM } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const INCL = 40 * DEG;                 // inclinação do encosto em relação ao chão
const LEAN = 90 * DEG - INCL;          // inclinação do tronco em relação à vertical
const PY = 0.53, PZ = 0.0;             // osso da pelve

export default {
  id: 'supino-inclinado-halteres',
  titulo: 'Supino inclinado com halteres',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [2.4, 2.05, 2.0], alvo: [0.0, 0.8, -0.1], fov: 29 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.4, [0, 0.6, -0.2]);
    marcarMusculosDia2(b, ['peitoral', 'deltoideAnterior']);
    const { tornozeloY: Ay, bolaY, pe: Lpe, braco, antebraco } = medidas;
    const U = v(0, Math.cos(LEAN), -Math.sin(LEAN)), B = v(0, -Math.sin(LEAN), -Math.cos(LEAN)), Nf = B.clone().negate();
    // ---------- banco ----------
    const topoAssento = PY - 0.09;
    scene.add(rbox(0.32, 0.09, 0.38, 0.035, M.pad, 0, topoAssento - 0.045, PZ + 0.04));
    const enc = rbox(0.32, 0.92, 0.09, 0.04, M.pad, 0, 0, 0);
    enc.position.copy(v(0, PY, PZ).addScaledVector(U, 0.54).addScaledVector(B, 0.17));
    enc.rotation.x = -LEAN;
    scene.add(enc);
    scene.add(rbox(0.07, 0.07, 1.3, 0.02, M.white, 0, 0.05, -0.28));                    // viga do chão
    for (const z of [0.3, -0.85]) scene.add(rbox(0.52, 0.05, 0.07, 0.02, M.gray, 0, 0.025, z));   // pés do banco
    scene.add(rbox(0.07, topoAssento - 0.1, 0.07, 0.015, M.white, 0, (topoAssento - 0.1) / 2 + 0.07, 0.17));  // coluna do assento
    scene.add(rbox(0.07, 0.07, 0.34, 0.015, M.white, 0, topoAssento - 0.1, 0.0));      // sob o assento
    const sup = v(0, PY, PZ).addScaledVector(U, 0.62).addScaledVector(B, 0.235);
    scene.add(between(v(0, 0.06, -0.72), sup, 0.025, M.white));                          // escora do encosto
    scene.add(between(v(0, topoAssento - 0.08, -0.12), v(0, 0, 0).copy(v(0, PY, PZ)).addScaledVector(U, 0.2).addScaledVector(B, 0.235), 0.02, M.white));
    // ---------- halteres (cabo ao longo de x) ----------
    const hal = { l: new THREE.Group(), r: new THREE.Group() };
    for (const l of ['l', 'r']) { const h = halter(M.dark); h.rotation.y = Math.PI / 2; hal[l].add(h); scene.add(hal[l]); }
    const L = braco + antebraco;
    const dedos = v(0, 1, 0.25).normalize(), palma = v(0, -0.25, 1).normalize();
    const off = dedos.clone().multiplyScalar(0.115).addScaledVector(palma, 0.03);   // punho -> centro do cabo
    return (u) => {
      const p = idaEVolta(u, 0.42, 0.52);   // 0 = embaixo (peito), 1 = em cima
      b.reset();
      b.pelve(v(0, PY, PZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(U));
      b.cabeca(-30);
      for (const s of [-1, 1]) {   // pés firmes no chão
        const l = b.lado(s);
        b.perna(l, v(s * 0.2, Ay, PZ + 0.6), v(s * 0.15, 1, 0.3));
        b.pe(l, v(s * 0.05 * Lpe, bolaY - Ay, 0.99 * Lpe));
      }
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const S = wp('upperarm_' + l);
        // embaixo: cotovelo ao lado e um pouco abaixo da linha do ombro (braço ~55° do tronco), antebraço VERTICAL sob o halter
        const dir = v(s * 0.82, 0, 0).addScaledVector(U, -0.5).addScaledVector(B, 0.18).normalize();
        const E0 = S.clone().addScaledVector(dir, braco);
        const pb = E0.clone().addScaledVector(v(0, 1, 0), antebraco * 0.999);
        // em cima: braço quase estendido, halteres sobre os ombros e perto um do outro
        const dx = s * 0.27 - S.x, dz = 0.02;
        const pt = v(s * 0.27, S.y + Math.sqrt(Math.pow(0.965 * L, 2) - dx * dx - dz * dz), S.z + dz);
        const punho = pb.clone().lerp(pt, p);
        const pole = E0.clone().sub(S.clone().add(pb).multiplyScalar(0.5)).lerp(v(s * 0.5, -1, -0.1), p);
        b.braco(l, punho, pole);
        const dd = punho.clone().sub(wp('lowerarm_' + l)).normalize();   // pulso reto: dedos seguem o antebraço
        const pp = palma.clone().addScaledVector(dd, -palma.dot(dd)).normalize();
        const G = agarrarM(b, l, punho, dd, pp, v(-s, 0, 0), v(1, 0, 0), pole, { polegarCurva: [-35, 0, 30] });
        hal[l].position.copy(G);
      }
      scene.updateMatrixWorld(true);
    };
  },
};
