// Ajudas dos exercícios de tríceps na polia (personagem masculino). Arquivo próprio: não altera nenhum arquivo compartilhado.
// - marcarTricepsM: tríceps (parte de trás do braço) em vermelho, calculado pelos ossos do braço.
// - tangente/arco: cabo que sai da mão, encosta (tangente) na polia e acompanha a polia, sempre esticado.
// - polia, estruturas da torre alta (polia no topo) e da torre baixa (polia na altura da cintura).
import { THREE, DEG, M, v, rbox, box, cyl, between } from './base.js';
import { torreM, em } from './equipamentos-masc.js';

const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

// ---------- músculo ----------
export function marcarTricepsM(b) {
  let corpo = null;
  b.pessoa.traverse((o) => { if (o.isSkinnedMesh && /superhero/i.test(o.name)) corpo = o; });
  b.reset();
  const geo = corpo.geometry, n = geo.attributes.position.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = corpo.skeleton.bones.map((x) => x.name);
  const ossos = new Set(['upperarm_l', 'upperarm_r'].map((x) => nomes.indexOf(x)));
  const peso = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (ossos.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
  const eixoOsso = (de, para) => { const a = b.wp(de), c = b.wp(para); return { a, d: c.clone().sub(a), n2: c.distanceToSquared(a) }; };
  const eixos = { l: eixoOsso('upperarm_l', 'lowerarm_l'), r: eixoOsso('upperarm_r', 'lowerarm_r') };
  const nm = new THREE.Matrix3().getNormalMatrix(corpo.matrixWorld);
  const nor = new THREE.Vector3(), p = new THREE.Vector3();
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    corpo.getVertexPosition(i, p).applyMatrix4(corpo.matrixWorld);
    const e = eixos[p.x >= 0 ? 'l' : 'r'];
    const t = p.clone().sub(e.a).dot(e.d) / e.n2;            // 0 = ombro, 1 = cotovelo
    q[i] = sstep(0.3, 0.7, peso(i)) * sstep(0.05, -0.45, nor.z) * sstep(0.06, 0.22, t) * sstep(1.0, 0.86, t);
  }
  geo.setAttribute('quad', new THREE.BufferAttribute(q, 1));
  const mat = corpo.material;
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

// ---------- cabo e polia (plano y-z, x = 0) ----------
const P = (z, y) => v(0, y, z);
const noCirculo = (C, R, graus) => P(C.z + R * Math.cos(graus * DEG), C.y + R * Math.sin(graus * DEG));
// pontos de um arco da polia (de graus0 a graus1, n trechos)
export function arco(C, R, g0, g1, n) {
  return Array.from({ length: n + 1 }, (_, i) => noCirculo(C, R, g0 + (g1 - g0) * (i / n)));
}
// Cabo que vai do ponto A até a polia (centro C, raio R) e encosta nela.
// regiao 'esq': o cabo sobe pelo lado de -z e passa por cima (termina no topo, 90°);
// regiao 'baixo': o cabo desce pelo lado de -z e dá a volta por baixo (termina a 180° do lado de -z).
// Devolve { pts: [A, T, ...arco], len } com número fixo de pontos (n trechos no arco).
export function tangente(A, C, R, regiao, n) {
  const dz = A.z - C.z, dy = A.y - C.y, d = Math.hypot(dz, dy);
  const al = Math.atan2(dy, dz) / DEG, be = Math.acos(Math.min(1, R / d)) / DEG;
  const norm = (g) => ((g % 360) + 360) % 360;
  const cand = [norm(al + be), norm(al - be)];
  let fi;
  if (regiao === 'esq') { fi = cand.find((g) => g > 90 && g <= 270); if (fi === undefined) fi = cand[1]; }
  else { fi = cand.find((g) => g > 180 && g < 360); if (fi === undefined) fi = cand[1]; }
  const alvo = regiao === 'esq' ? 90 : 180;
  const arc = arco(C, R, fi, alvo, n);
  const len = A.distanceTo(arc[0]) + R * Math.abs(fi - alvo) * DEG;
  return { pts: [A, ...arc], len };
}

// polia visível (disco de aço, aro escuro, eixo) com eixo ao longo de x
export function polia(scene, C, R) {
  scene.add(em(cyl(R, 0.026, M.steel, 'x'), 0, C.y, C.z));
  scene.add(em(cyl(R * 0.45, 0.034, M.dark, 'x'), 0, C.y, C.z));
  scene.add(em(cyl(0.009, 0.12, M.dark, 'x'), 0, C.y, C.z));
  for (const s of [-1, 1]) scene.add(rbox(0.012, R * 2.6, R * 2.4, 0.004, M.gray, s * 0.05, C.y, C.z));   // bochechas
}
