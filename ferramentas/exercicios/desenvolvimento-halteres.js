// Desenvolvimento sentado com halteres (personagem masculino). Deltoides (anterior e lateral) e tríceps.
// Banco com encosto quase vertical (80°): costas e cabeça apoiadas, pés no chão. Começa com os halteres na altura das orelhas,
// cotovelos a ~90° logo abaixo das mãos, pegada pronada (palmas para a frente). Empurra quase até estender, sem encostar os halteres.
import { THREE, DEG, M, v, rbox, box, cyl, between, halter, idaEVolta, lerp } from '../base.js';
import { marcarDeltoideTriceps } from "../musculos-masc-desenvolvimento-halteres.js";
import { agarrarM } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const LEAN = 10 * DEG;        // encosto a 80° do chão (10° para trás da vertical)
const PY = 0.52, PZ = 0.0;    // pelve
const SEAT_TOP = PY - 0.09;
const ZS0 = -0.155;           // face frontal do encosto na altura da pelve (ajustada olhando as fotos)

export default {
  id: 'desenvolvimento-halteres',
  titulo: 'Desenvolvimento sentado com halteres',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [2.5, 1.4, 2.8], alvo: [0.0, 0.9, 0.0], fov: 35 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.2, [0, 0.8, 0.0]);
    marcarDeltoideTriceps(b);
    const { tornozeloY: Ay, bolaY, pe: Lpe, braco, antebraco } = medidas;

    // ---- banco ----
    const n = v(0, Math.sin(LEAN), Math.cos(LEAN));        // normal da face do encosto (para a frente)
    const up = v(0, Math.cos(LEAN), -Math.sin(LEAN));      // direção "para cima" ao longo do encosto
    const HE = 1.0, TE = 0.09;                             // altura e espessura do encosto (cobre até a cabeça)
    const p0 = v(0, PY, ZS0);                              // ponto da face na altura da pelve
    const centro = p0.clone().addScaledVector(up, HE / 2 - 0.12).addScaledVector(n, -TE / 2);
    const encosto = rbox(0.34, HE, TE, 0.035, M.pad, 0, 0, 0);
    encosto.position.copy(centro); encosto.rotation.x = -LEAN; scene.add(encosto);
    // assento
    scene.add(rbox(0.34, 0.09, 0.50, 0.035, M.pad, 0, SEAT_TOP - 0.045, PZ + 0.03));
    // estrutura: base no chão, coluna do assento, escora do encosto
    scene.add(rbox(0.09, 0.05, 1.0, 0.015, M.white, 0, 0.025, -0.05));
    scene.add(rbox(0.5, 0.05, 0.08, 0.015, M.white, 0, 0.025, 0.40));
    scene.add(rbox(0.5, 0.05, 0.08, 0.015, M.white, 0, 0.025, -0.50));
    scene.add(rbox(0.07, SEAT_TOP - 0.09, 0.07, 0.012, M.white, 0, (SEAT_TOP - 0.09) / 2 + 0.05, 0.12));
    scene.add(rbox(0.12, 0.04, 0.22, 0.012, M.white, 0, SEAT_TOP - 0.11, 0.0));
    scene.add(between(v(0, 0.05, -0.50), p0.clone().addScaledVector(up, 0.30).addScaledVector(n, -TE - 0.01), 0.028, M.white));
    scene.add(between(v(0, SEAT_TOP - 0.11, -0.12), p0.clone().addScaledVector(up, 0.0).addScaledVector(n, -TE - 0.01), 0.025, M.white));

    // ---- halteres (cabo ao longo de x) ----
    const hal = { l: new THREE.Group(), r: new THREE.Group() };
    for (const l of ['l', 'r']) { const h = halter(M.dark); h.rotation.y = Math.PI / 2; hal[l].add(h); scene.add(hal[l]); }

    let apoioCabeca = false;
    return (u) => {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      b.pelve(v(0, PY, PZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(up));
      b.cabeca(0);
      if (!apoioCabeca) {   // apoio de cabeça: almofada entre o encosto e a nuca (posição medida no cabelo)
        apoioCabeca = true;
        const cx = new THREE.Box3().setFromObject(b.bones.Head);
        const zf = cx.min.z + 0.004, yc = (cx.min.y + cx.max.y) / 2 + 0.03;
        const zface = ZS0 - (yc - PY) * Math.tan(LEAN);
        const prof = Math.max(0.02, zf - zface + 0.01);
        scene.add(rbox(0.2, 0.17, prof, 0.03, M.pad, 0, yc, zface + prof / 2 - 0.01));
      }
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, v(s * 0.15, Ay, PZ + 0.40), v(s * 0.08, 0.4, 1));
        b.pe(l, v(s * 0.04 * Lpe, bolaY - Ay, 0.99 * Lpe));
      }
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        // punho: embaixo, junto às orelhas, cotovelo logo abaixo; em cima, braços quase estendidos
        const W0 = v(sh.x + s * 0.23, sh.y + 0.12, sh.z + 0.08);
        const W1 = v(sh.x + s * 0.02, sh.y + braco + antebraco - 0.07, sh.z + 0.05);
        const W = W0.clone().lerp(W1, p);
        const dedos = v(0, 1, 0.12), palma = v(0, 0, 1);
        const G = agarrarM(b, l, W, dedos, palma, v(-s, 0, 0), v(1, 0, 0), v(s * 0.35, -1, 0.15), { polegarCurva: [-35, 0, 30] });
        hal[l].position.copy(G);
      }
      scene.updateMatrixWorld(true);
    };
  },
};
