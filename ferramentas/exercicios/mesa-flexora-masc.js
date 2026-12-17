// Mesa flexora deitada (personagem masculino). Posteriores de coxa.
// De bruços no banco, quadril apoiado, joelhos logo depois da borda, alinhados com o eixo da alavanca.
// O rolo fica atrás dos tornozelos; as mãos seguram as pegadas da frente.
// Física: a alavanca (rolo + braço de carga) gira rígida em torno do eixo do joelho. O braço de carga aponta para trás/baixo
// e SOBE quando o joelho flexiona; as anilhas (no pino do braço de carga) sobem junto.
// Arquivo gerado com id próprio (mesa-flexora-masc) porque exercicios/mesa-flexora.js é a versão feminina.
import { THREE, DEG, M, v, rbox, box, cyl, between, esticar, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';
import { agarrarM } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const PAD = 0.42;                 // altura do topo do estofado
const XA = 0.24;                  // x do braço do rolo / eixo
const ARM_COUNTER = 35 * DEG;     // ângulo do braço de carga abaixo do braço do rolo
const L_COUNTER = 0.36;

// O short cobre quase toda a coxa: o vermelho também precisa aparecer nele (parte de trás da coxa, da prega do glúteo até o joelho).
function marcarShort(b) {
  let short = null;
  b.pessoa.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Short') short = o; });
  b.reset(); short.updateMatrixWorld(true);
  const geo = short.geometry, n = geo.attributes.position.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = short.skeleton.bones.map((x) => x.name);
  const coxas = new Set(['thigh_l', 'thigh_r'].map((x) => nomes.indexOf(x)));
  const nm = new THREE.Matrix3().getNormalMatrix(short.matrixWorld);
  const nor = new THREE.Vector3(), p = new THREE.Vector3();
  const hipY = b.wp('thigh_l').y, kneeY = b.wp('calf_l').y;
  const sst = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (coxas.has(sk.getComponent(i, k))) w += sw.getComponent(i, k);
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    short.getVertexPosition(i, p).applyMatrix4(short.matrixWorld);
    q[i] = sst(0.2, 0.6, w) * sst(0.1, -0.35, nor.z) * sst(hipY - 0.08, hipY - 0.15, p.y) * sst(kneeY + 0.03, kneeY + 0.10, p.y);
  }
  geo.setAttribute('quad', new THREE.BufferAttribute(q, 1));
  const mat = short.material;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float quad;\nvarying float vQuad;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvQuad = quad;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vQuad;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.04, 0.05), clamp(vQuad * 0.9, 0.0, 0.9));');
  };
  mat.needsUpdate = true;
}

export default {
  id: 'mesa-flexora-masc',
  titulo: 'Mesa flexora',
  musculos: ['gluteo'],
  personagem: personagemMasc,
  camera: { pos: [2.6, 2.0, -2.4], alvo: [0, 0.45, -0.1], fov: 34 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { coxa: L1, canela: L2 } = medidas;
    marcar(b, ['posterior']);
    marcarShort(b);
    b.sombra(2.4, [0, 0.4, -0.1]);
    const HIPZ = 0.0;
    const KZ = HIPZ - L1;                 // joelho (eixo da alavanca)
    const ZB = KZ + 0.07;                 // borda do banco, logo antes do joelho
    const ZF = 0.86;                      // fim do banco (frente)
    const PY = PAD + 0.035;               // eixo do joelho (altura) — recalculado abaixo a partir do quadril
    const maq = new THREE.Group(); scene.add(maq);
    const zc = (ZB + ZF) / 2, cl = ZF - ZB;
    maq.add(rbox(0.40, 0.09, cl, 0.04, M.pad, 0, PAD - 0.045, zc));
    maq.add(rbox(0.14, 0.05, cl - 0.04, 0.02, M.white, 0, PAD - 0.115, zc));
    for (const z of [ZB + 0.12, ZF - 0.16]) {
      maq.add(rbox(0.12, PAD - 0.12, 0.08, 0.02, M.white, 0, (PAD - 0.12) / 2 + 0.06, z));
      maq.add(rbox(0.70, 0.06, 0.12, 0.02, M.gray, 0, 0.03, z));
    }
    // empunhaduras na frente (barras ao lado do banco)
    const GZ = 0.72, GY = PAD + 0.07, GX = 0.28;
    for (const s of [-1, 1]) {
      const g = cyl(0.02, 0.17, M.pad, 'x'); g.position.set(s * GX, GY, GZ); maq.add(g);
      for (const xe of [s * (GX - 0.085), s * (GX + 0.085)]) maq.add(between(v(xe, GY, GZ), v(xe, PAD - 0.04, GZ), 0.013, M.steel));
      maq.add(between(v(s * 0.2, PAD - 0.04, GZ), v(s * 0.2, PAD - 0.04, GZ - 0.12), 0.013, M.steel));
    }
    // rolo, braços, braço de carga, anilhas
    const roloG = new THREE.Group(); scene.add(roloG);
    roloG.add(cyl(0.048, 0.36, M.pad, 'x'), cyl(0.016, 2 * XA, M.steel, 'x'));
    const mk = (r) => { const h = between(v(0, 0, 0), v(0, 1, 0), r, M.white); scene.add(h); return h; };
    const hastes = [mk(0.017), mk(0.017)];
    const contra = [mk(0.015), mk(0.015)];
    const horns = [], placas = [];
    for (let i = 0; i < 2; i++) {
      const hg = new THREE.Group(); scene.add(hg);
      hg.add(cyl(0.012, 0.20, M.steel, 'x'));
      for (const [k, dx] of [[0, 0.045], [1, 0.08], [2, 0.115]]) {
        const pl = cyl(0.115 - k * 0.012, 0.03, M.dark, 'x'); pl.position.x = dx * (i ? 1 : -1); hg.add(pl);
      }
      horns.push(hg);
    }
    let fixas = false;
    return function pose(u) {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      b.pelve(v(0, PAD + 0.115, HIPZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, 0.06, 1)));
      b.cabeca(52);
      const beta = lerp(6, 100, p) * DEG;
      const d = v(0, Math.sin(beta), -Math.cos(beta));     // canela
      const n = v(0, Math.cos(beta), Math.sin(beta));      // "atrás" da canela
      const hip0 = wp('thigh_l');
      const K = v(0, hip0.y - 0.03, KZ);
      const A = K.clone().addScaledVector(d, L2);
      const C = A.clone().addScaledVector(n, 0.085);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const hip = wp('thigh_' + l);
        const Ks = v(hip.x * 1.0, K.y, K.z);
        const As = Ks.clone().addScaledVector(d, L2);
        b.perna(l, As, v(0, -1, -0.1));
        b.pe(l, n.clone().multiplyScalar(-0.85).addScaledVector(d, 0.45));
        const G = v(s * GX, GY, GZ);
        const ded = v(0, -0.3, 1).normalize(), palma = v(0, -1, 0);
        const punho = G.clone().addScaledVector(ded, -0.115).addScaledVector(palma, -0.03);
        agarrarM(b, l, punho, ded, palma, v(-s, 0, 0), v(1, 0, 0), v(s * 0.8, 0.5, -0.2));
      }
      // peças móveis
      roloG.position.copy(C);
      const cdir = d.clone().multiplyScalar(Math.cos(ARM_COUNTER)).addScaledVector(n, -Math.sin(ARM_COUNTER));
      const P = K.clone().addScaledVector(cdir, L_COUNTER);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        esticar(hastes[i], v(s * XA, K.y, K.z), v(s * XA, C.y, C.z));
        esticar(contra[i], v(s * XA, K.y, K.z), v(s * XA, P.y, P.z));
        horns[i].position.set(s * (XA + 0.08), P.y, P.z);
      }
      scene.updateMatrixWorld(true);
    };
  },
};
