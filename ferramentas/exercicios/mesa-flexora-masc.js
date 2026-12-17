// Mesa flexora deitada (personagem masculino). Posteriores de coxa.
// De bruços no banco, quadril apoiado, joelhos logo depois da borda, alinhados com o eixo da alavanca.
// O rolo fica atrás dos tornozelos; as mãos seguram as pegadas da frente.
// Física: o rolo, os braços e um came giram rígidos no eixo do joelho. O cabo sai do came, passa pela polia no alto da torre
// e desce até a pilha de pesos, que sobe ~12 cm quando o joelho flexiona (cabo enrolado no came = subida da pilha).
// Arquivo gerado com id próprio (mesa-flexora-masc) porque exercicios/mesa-flexora.js é a versão feminina.
import { THREE, DEG, M, v, rbox, box, cyl, between, esticar, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';
import { agarrarM, torreM, sobeTorre, caboPoli } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const PAD = 0.42;                 // altura do topo do estofado
const XA = 0.24;                  // x do braço do rolo / eixo
const XT = -0.52;                 // x da torre de pesos e do came (lado oposto à câmera)
const RC = 0.075;                 // raio do came: 94° de giro = ~12 cm de cabo = ~12 cm de subida da pilha
const ALT = 1.0;                  // altura da torre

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
    // came preso ao eixo do rolo (gira junto com a alavanca), torre de pesos atrás/ao lado e cabo
    const torre = torreM(XT, KZ - 0.8, ALT, 10); scene.add(torre.grupo);
    const ZP = KZ - 0.8 + 0.05, RP = 0.05, YP = ALT + 0.1;   // polia no alto da torre (lado de trás fica sobre a pilha)
    { const pol = cyl(RP, 0.03, M.steel, 'x'); pol.position.set(XT, YP, ZP); scene.add(pol); }
    scene.add(rbox(0.05, 0.06, 0.14, 0.01, M.gray, XT, ALT + 0.08, ZP));
    const camG = new THREE.Group(); scene.add(camG);
    camG.add(cyl(RC, 0.025, M.gray, 'x'), cyl(0.03, 0.05, M.steel, 'x'));
    for (const k of [0, 1, 2]) { const bolt = cyl(0.009, 0.035, M.steel, 'x'); bolt.position.set(0, 0.045 * Math.cos(k * 2.094), 0.045 * Math.sin(k * 2.094)); camG.add(bolt); }
    { const ax = cyl(0.016, XA - XT + 0.04, M.steel, 'x'); ax.position.x = (XA - XT) / 2 + XT * 0 + 0.0; ax.position.x = (-XA - XT) / 2; camG.add(ax); }
    const cabo = caboPoli(scene, 10);
    const NA = 8;                                             // trechos do arco do cabo no came
    const BETA0 = 6 * DEG, ARC0 = 130 * DEG;                  // no início, 130° de cabo enrolado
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
      for (let i = 0; i < 2; i++) {
        const sg = i ? 1 : -1;
        esticar(hastes[i], v(sg * XA, K.y, K.z), v(sg * XA, C.y, C.z));
      }
      // came + cabo (geometria no plano y-z; ψ medido de +y para +z; a alavanca gira ψ = beta - 90°)
      const O = v(XT, K.y, KZ);
      const qy = YP + RP - O.y, qz = ZP - KZ, D = Math.hypot(qy, qz);
      const psiT = Math.atan2(qz, qy) - Math.acos(RC / D);      // ponto onde o cabo sai do came
      const psiA = psiT - ARC0 + (beta - BETA0);                 // ponto de fixação, gira com o came
      const arc = ARC0 - (beta - BETA0);                         // cabo enrolado (rad)
      camG.position.copy(O); camG.rotation.set(beta, 0, 0);
      const pt = (psi) => v(XT, O.y + RC * Math.cos(psi), KZ + RC * Math.sin(psi));
      const pts = [];
      for (let k = 0; k <= NA; k++) pts.push(pt(psiA + (arc * k) / NA));
      const Q = v(XT, YP + RP, ZP);
      pts.push(Q);
      const dy = RC * (ARC0 - arc);                              // cabo puxado = subida da pilha
      const alvo = sobeTorre(torre, dy, 6);
      pts.push(v(XT, alvo.y, alvo.z));
      cabo(pts);
      scene.updateMatrixWorld(true);
    };
  },
};
