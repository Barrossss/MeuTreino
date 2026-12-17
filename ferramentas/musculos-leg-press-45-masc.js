// Músculos em vermelho para o leg press masculino: quadríceps (frente da coxa, do quadril até logo acima do joelho) e glúteo.
// Regiões medidas ao longo do osso da coxa (thigh -> calf), então valem em qualquer pose e sem pegar o joelho.
// O short é uma casca 3D por cima da coxa: o vermelho vai também nele (o músculo "aparece" através do tecido).
import { THREE } from './base.js';

const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function marcarMusculosLegPressMasc(b) {
  let corpo = null, short = null;
  b.pessoa.traverse((o) => { if (o.isSkinnedMesh && /superhero/i.test(o.name)) corpo = o; if (o.isSkinnedMesh && o.name === 'Short') short = o; });
  b.reset();
  const nomes = corpo.skeleton.bones.map((x) => x.name);
  const conj = (...ns) => new Set(ns.map((x) => nomes.indexOf(x)));
  const coxas = conj('thigh_l', 'thigh_r'), bacia = conj('pelvis', 'thigh_l', 'thigh_r');
  const eixo = (de, para) => { const a = b.wp(de), c = b.wp(para); return { a, d: c.clone().sub(a), n2: c.distanceToSquared(a) }; };
  const E = { l: eixo('thigh_l', 'calf_l'), r: eixo('thigh_r', 'calf_r') };
  const hipY = b.wp('thigh_l').y;
  for (const malha of [corpo, short].filter(Boolean)) pintar(malha, coxas, bacia, E, hipY);
}

function pintar(malha, coxas, bacia, E, hipY) {
  const geo = malha.geometry, n = geo.attributes.position.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const peso = (i, set) => { let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
  const nm = new THREE.Matrix3().getNormalMatrix(malha.matrixWorld);
  const nor = new THREE.Vector3(), p = new THREE.Vector3();
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    malha.getVertexPosition(i, p).applyMatrix4(malha.matrixWorld);
    const e = E[p.x >= 0 ? 'l' : 'r'];
    const t = p.clone().sub(e.a).dot(e.d) / e.n2;                       // 0 = quadril, 1 = joelho
    const quad = sstep(0.1, 0.5, peso(i, coxas)) * sstep(0.0, 0.35, nor.z) * sstep(0.05, 0.16, t) * sstep(0.84, 0.70, t);
    const glut = sstep(0.3, 0.8, peso(i, bacia)) * sstep(0.1, -0.3, nor.z) * sstep(hipY - 0.22, hipY - 0.12, p.y) * sstep(hipY + 0.10, hipY + 0.03, p.y) * sstep(0.27, 0.21, Math.abs(p.x));
    q[i] = Math.max(quad, glut);
  }
  geo.setAttribute('quad', new THREE.BufferAttribute(q, 1));
  const mat = malha.material;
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
