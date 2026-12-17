// Destaque vermelho do deltoide anterior (frente do ombro) para o personagem masculino.
// Diferente de musculos-dia2.js: só pega vértices ligados ao osso do braço (upperarm), na frente e no começo do
// osso (entre a clavícula e cerca de metade do braço). Não usa tronco/clavícula, então o peitoral não fica vermelho.
import { THREE } from './base.js';

const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function marcarDeltoideAnteriorM(b) {
  let corpo = null;
  b.pessoa.traverse((o) => { if (o.isSkinnedMesh && /superhero/i.test(o.name)) corpo = o; });
  b.reset();
  const geo = corpo.geometry, n = geo.attributes.position.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = corpo.skeleton.bones.map((x) => x.name);
  const braco = new Set([nomes.indexOf('upperarm_l'), nomes.indexOf('upperarm_r')]);
  const peso = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (braco.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
  const eixo = (de, para) => { const a = b.wp(de), c = b.wp(para); return { a, d: c.clone().sub(a), n2: c.distanceToSquared(a) }; };
  const E = { l: eixo('upperarm_l', 'lowerarm_l'), r: eixo('upperarm_r', 'lowerarm_r') };
  const nm = new THREE.Matrix3().getNormalMatrix(corpo.matrixWorld);
  const nor = new THREE.Vector3(), p = new THREE.Vector3();
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    corpo.getVertexPosition(i, p).applyMatrix4(corpo.matrixWorld);
    const e = E[p.x >= 0 ? 'l' : 'r'];
    const t = p.clone().sub(e.a).dot(e.d) / e.n2;                      // 0 = ombro, 1 = cotovelo
    q[i] = sstep(0.4, 0.75, peso(i)) * sstep(0.0, 0.4, nor.z) * sstep(-0.05, 0.03, t) * sstep(0.65, 0.45, t) * sstep(0.115, 0.15, Math.abs(p.x));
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
