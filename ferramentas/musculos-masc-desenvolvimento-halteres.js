// Destaque em vermelho para o desenvolvimento (deltoide e tríceps) pelo personagem masculino.
// Cópia reduzida de musculos-dia2.js, com regiões ligadas aos ossos do braço (o ombro do original pega o peito).
// Calculado na T-pose (b.reset()): as regiões seguem a pele em qualquer pose.
import { THREE } from './base.js';
const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function marcarDeltoideTriceps(b) {
  let corpo = null;
  b.pessoa.traverse((o) => { if (o.isSkinnedMesh && /superhero/i.test(o.name)) corpo = o; });
  b.reset();
  const geo = corpo.geometry, n = geo.attributes.position.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = corpo.skeleton.bones.map((x) => x.name);
  const conj = (...ns) => new Set(ns.map((x) => nomes.indexOf(x)));
  const peso = (i, set) => { let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
  const nm = new THREE.Matrix3().getNormalMatrix(corpo.matrixWorld);
  const nor = new THREE.Vector3(), p = new THREE.Vector3();
  const osso = conj('upperarm_l', 'upperarm_r');
  const clav = conj('clavicle_l', 'clavicle_r');
  const eixoOsso = (de, para) => { const a = b.wp(de), c = b.wp(para); return { a, d: c.clone().sub(a), n2: c.distanceToSquared(a) }; };
  const eixos = { l: eixoOsso('upperarm_l', 'lowerarm_l'), r: eixoOsso('upperarm_r', 'lowerarm_r') };
  const ao = (e) => p.clone().sub(e.a).dot(e.d) / e.n2;   // 0 = ombro, 1 = cotovelo
  const R = {
    // capuz do ombro: do ombro até ~45% do braço, exceto a parte de baixo (axila); pega a ponta do ombro (clavícula) por fora
    deltoide: () => {
      const t = ao(eixos[p.x >= 0 ? 'l' : 'r']);
      const braco = sstep(0.3, 0.7, peso(arguments_i, osso)) * sstep(-0.12, -0.02, t) * sstep(0.52, 0.40, t) * sstep(-0.75, -0.25, nor.y);
      const ponta = sstep(0.3, 0.7, peso(arguments_i, clav)) * sstep(0.17, 0.21, Math.abs(p.x)) * sstep(-0.3, 0.2, nor.y);
      return Math.max(braco, ponta);
    },
    // tríceps: atrás do braço (na T-pose), do 25% ao 90%
    triceps: () => {
      const t = ao(eixos[p.x >= 0 ? 'l' : 'r']);
      return sstep(0.3, 0.7, peso(arguments_i, osso)) * sstep(0.05, -0.35, nor.z) * sstep(0.18, 0.30, t) * sstep(0.95, 0.82, t);
    },
  };
  let arguments_i = 0;
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    arguments_i = i;
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    corpo.getVertexPosition(i, p).applyMatrix4(corpo.matrixWorld);
    q[i] = Math.max(R.deltoide(), R.triceps());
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
