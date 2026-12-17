// Voador (peck deck / crucifixo na máquina), personagem masculino. Peitoral.
// Sentado com as costas no encosto, pés no chão. Os dois braços da máquina giram em eixos verticais (cubos) logo atrás dos ombros;
// as mãos seguram pegadas verticais na altura dos ombros e fecham à frente do peito.
// Física: cada braço tem um rabicho atrás do cubo; dele sai um cabo até um nó (placa) que sobe e desce em um cabo vertical;
// esse cabo passa por duas polias no alto e sobe a pilha. Comprimento de cada cabo do nó até o rabicho é constante:
// quando os braços fecham, os rabichos se afastam, puxam o nó para baixo e a pilha sobe. Só braços, nó, cabo e placas se mexem.
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrarM, torreM, sobeTorre, caboPoli, em } from '../equipamentos-masc.js';
import { novoCabo } from '../equipamentos-dia2.js';
import { personagemMasc } from '../personagem-masc.js';

const LEAN = 8 * DEG, PY = 0.50, PZ = -0.05;
const HX = 0.28, HZ = -0.32, YB = 0.80;           // cubo do braço (x, z) e altura da viga do braço
const YH = 0.97;                                   // altura das mãos (ombro)
const L = 0.64;                                    // raio do cubo até a pegada
const PHI0 = 34 * DEG, PHI1 = -20 * DEG;           // aberto -> fechado
const RP = 0.06, YT = 2.12, ZT = -1.15, ZTP = ZT + RP, ZCP = -0.56, ZV = ZCP + RP;
const TAIL = 0.20, YK0 = 1.30;
const dTail = (s) => v(s * 0.83, 0, -0.55);        // direção do rabicho no referencial do braço (φ = 0)

export default {
  id: 'voador',
  titulo: 'Voador (crucifixo na máquina)',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [1.8, 2.2, 2.8], alvo: [0, 0.85, -0.05], fov: 30 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.6, [0, 0.8, -0.4]);
    marcarMusculosDia2(b, ['peitoral']);
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    const U = v(0, Math.cos(LEAN), -Math.sin(LEAN)), B = v(0, -Math.sin(LEAN), -Math.cos(LEAN));

    // ---- estrutura fixa ----
    scene.add(rbox(0.12, 0.06, 1.75, 0.02, M.gray, 0, 0.03, -0.30));      // trilho central no chão
    scene.add(rbox(0.9, 0.06, 0.14, 0.02, M.gray, 0, 0.03, HZ));           // travessa traseira (apoia os cubos)
    scene.add(rbox(0.11, 0.30, 0.11, 0.02, M.white, 0, 0.21, PZ));          // coluna do assento
    scene.add(rbox(0.44, 0.09, 0.50, 0.035, M.pad, 0, PY - 0.09 - 0.045, PZ + 0.02));
    const enc = rbox(0.38, 0.46, 0.09, 0.04, M.pad, 0, 0, 0);
    enc.position.copy(v(0, PY, PZ).addScaledVector(U, 0.32).addScaledVector(B, 0.17));
    enc.rotation.x = -LEAN; scene.add(enc);
    const zCol = -0.43;
    scene.add(rbox(0.07, YT + 0.04, 0.07, 0.015, M.white, 0, (YT + 0.04) / 2, zCol));   // coluna central traseira
    scene.add(between(v(0, 0.80, zCol + 0.03), v(0, 0.80, -0.30), 0.02, M.steel));      // suporte do encosto
    scene.add(rbox(0.09, 0.07, ZCP - ZT + 0.5, 0.02, M.white, 0, YT, (zCol + ZT) / 2 - 0.02)); // viga superior
    scene.add(rbox(0.09, 0.07, zCol - ZT + 0.12, 0.02, M.white, 0, YT, (zCol + ZT) / 2));
    for (const s of [-1, 1]) {
      scene.add(rbox(0.07, YB - 0.06, 0.07, 0.015, M.white, s * HX, (YB - 0.06) / 2 + 0.06 - 0.0, HZ));   // poste do cubo
      scene.add(em(cyl(0.04, 0.05, M.steel, 'y'), s * HX, YB - 0.025, HZ));
    }
    const tp = torreM(0, ZT, 1.9); scene.add(tp.grupo);
    for (const s of [-1, 1]) scene.add(rbox(0.05, YT - 1.98, 0.05, 0.01, M.white, s * 0.23, (YT + 1.98) / 2, ZT));
    scene.add(em(cyl(RP, 0.03, M.steel, 'x'), 0, YT - 0.07, ZTP));
    scene.add(em(cyl(RP, 0.03, M.steel, 'x'), 0, YT - 0.07, ZCP));
    // braços (giram em torno do eixo vertical do cubo)
    const bracos = {}, pontas = {};
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(s * HX, YB, HZ);
      const P1 = v(s * 0.15, 0, 0.46), G = v(0, 0, L);
      g.add(between(v(0, 0, 0), P1, 0.022, M.white));
      g.add(between(P1, G, 0.022, M.white));
      g.add(between(v(0, 0, 0), dTail(s).multiplyScalar(TAIL), 0.018, M.white));
      g.add(between(G, v(0, YH - YB - 0.075, L), 0.016, M.steel));          // haste até a pegada
      const gr = cyl(0.02, 0.15, M.pad, 'y'); gr.position.set(0, YH - YB, L); g.add(gr);   // pegada vertical
      g.add(em(cyl(0.032, 0.04, M.steel, 'y'), 0, 0, 0));
      scene.add(g); bracos[s] = g;
    }
    const caboT = { 1: novoCabo(scene), '-1': novoCabo(scene) };
    const caboPilha = caboPoli(scene, 4);
    const noK = rbox(0.07, 0.05, 0.04, 0.012, M.dark, 0, 0, ZV); scene.add(noK);
    const YP = YT - 0.07;
    const hubPos = (s) => v(s * HX, YB, HZ);
    const tailTip = (s, phi) => hubPos(s).add(dTail(s).multiplyScalar(TAIL).applyAxisAngle(v(0, 1, 0), s * phi));
    // comprimento fixo do cabo do nó ao rabicho (nó em YK0 com os braços abertos)
    const ref = tailTip(1, PHI0), Lc = Math.hypot(ref.x - 0, ref.z - ZV, YK0 - YB);
    const yK = (phi) => { const t = tailTip(1, phi); return YB + Math.sqrt(Lc * Lc - t.x * t.x - (t.z - ZV) ** 2); };
    const yK0 = yK(PHI0);

    return (u) => {
      const p = idaEVolta(u, 0.45, 0.55);
      const phi = lerp(PHI0, PHI1, p);
      b.reset();
      b.pelve(v(0, PY, PZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(U));
      b.cabeca(2);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, v(s * 0.16, Ay, PZ + 0.39), v(s * 0.1, 1, 0.4));
        b.pe(l, v(s * 0.05 * Lpe, bolaY - Ay, 0.99 * Lpe));
      }
      const sh = wp('upperarm_l');
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        bracos[s].rotation.y = s * phi;
        const G = hubPos(s).add(v(s * Math.sin(phi), 0, Math.cos(phi)).multiplyScalar(L)); G.y = YH;
        const dd = G.clone().sub(v(s * sh.x, YH, sh.z)); dd.y = 0; dd.normalize();
        const palma = v(-dd.z, 0, dd.x).multiplyScalar(s);
        const punho = G.clone().addScaledVector(dd, -0.115).addScaledVector(palma, -0.03);
        agarrarM(b, l, punho, dd, palma, v(0, 1, 0), v(0, 1, 0), v(s * 0.5, -0.25, -0.7), { polegarCurva: [25, 65, 95] });
        caboT[s](tailTip(s, phi), v(0, yK(phi), ZV));
      }
      const k = yK(phi);
      noK.position.set(0, k, ZV);
      const dy = yK0 - k;
      const fim = sobeTorre(tp, dy, 6);
      caboPilha([fim, v(0, YP, ZTP - RP), v(0, YP + RP, ZTP), v(0, YP + RP, ZCP), v(0, YP, ZCP + RP)]);
      // último trecho do cabo: da polia até o nó
      scene.userData.cabV = scene.userData.cabV || novoCabo(scene);
      scene.userData.cabV(v(0, YP, ZV), v(0, k + 0.025, ZV));
      scene.updateMatrixWorld(true);
    };
  },
};
