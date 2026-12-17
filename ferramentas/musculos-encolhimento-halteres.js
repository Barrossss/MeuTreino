// Trapézio superior em vermelho (só desta animação; mesmo método de musculos-dia2.js).
import { THREE } from './base.js';
const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
export function marcarTrapezio(b) {
  let corpo = null;
  b.pessoa.traverse((o) => { if (o.isSkinnedMesh && /superhero/i.test(o.name)) corpo = o; });
  b.reset();
  const geo = corpo.geometry, n = geo.attributes.position.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = corpo.skeleton.bones.map((x) => x.name);
  const set = new Set(['clavicle_l', 'clavicle_r', 'spine_03', 'spine_02', 'neck_01'].map((x) => nomes.indexOf(x)));
  const peso = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
  const nm = new THREE.Matrix3().getNormalMatrix(corpo.matrixWorld);
  const nor = new THREE.Vector3(), p = new THREE.Vector3();
  const yOmbro = b.wp('upperarm_l').y;
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    corpo.getVertexPosition(i, p).applyMatrix4(corpo.matrixWorld);
    const ax = Math.abs(p.x);
    // alto do ombro, lateral/atrás do pescoço e costas altas; nada na frente (peito/clavícula)
    const topo = Math.max(sstep(0.2, 0.6, nor.y), sstep(-0.1, -0.5, nor.z));
    const alt = sstep(yOmbro - 0.11, yOmbro - 0.03, p.y) * sstep(yOmbro + 0.12, yOmbro + 0.07, p.y);
    const tras = sstep(0.05, -0.02, p.z);
    q[i] = sstep(0.2, 0.6, peso(i)) * topo * alt * tras * sstep(0.03, 0.06, ax) * sstep(0.215, 0.18, ax);
  }
  geo.setAttribute('quad', new THREE.BufferAttribute(q, 1));
  const mat = corpo.material;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float quad;\nvarying float vQuad;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQuad = quad;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vQuad;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.04, 0.05), clamp(vQuad * 0.9, 0.0, 0.9));');
  };
  mat.needsUpdate = true;
}
