// Músculos em vermelho do Dia 2 (peitoral, dorsais, ombro, bíceps, tríceps).
// A base (base.js) só conhece pernas e abdômen; aqui está o mesmo método para os membros superiores.
// Uso dentro de montar(b): marcarMusculosDia2(b, ['peitoral']);  (deixe `musculos: []` no exercício)
import { THREE } from './base.js';

const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function marcarMusculosCrossover(b, lista, { lado } = {}) {   // lado: 'l' (+x) ou 'r' (-x): marca só um lado
  let corpo = null;
  b.pessoa.traverse((o) => { if (o.isSkinnedMesh && /superhero/i.test(o.name)) corpo = o; });
  b.reset();
  const geo = corpo.geometry;
  const n = geo.attributes.position.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = corpo.skeleton.bones.map((x) => x.name);
  const conj = (...ns) => new Set(ns.map((x) => nomes.indexOf(x)));
  const peso = (i, set) => { let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
  const nm = new THREE.Matrix3().getNormalMatrix(corpo.matrixWorld);
  const nor = new THREE.Vector3(), p = new THREE.Vector3();
  const braco = conj('upperarm_l', 'upperarm_r');
  const tronco = conj('spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'spine_01');
  const ombro = conj('upperarm_l', 'upperarm_r', 'clavicle_l', 'clavicle_r', 'spine_03');
  const ax = () => Math.abs(p.x);
  // regiões ligadas aos ossos do braço (servem para qualquer corpo; usadas no personagem masculino)
  const bracoOssos = conj('upperarm_l', 'upperarm_r');
  const antebraco = conj('lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r');
  const eixoOsso = (de, para) => { const a = b.wp(de), c = b.wp(para); return { a, d: c.clone().sub(a), n2: c.distanceToSquared(a) }; };
  const eixos = { l: { braco: eixoOsso('upperarm_l', 'lowerarm_l'), ante: eixoOsso('lowerarm_l', 'hand_l') }, r: { braco: eixoOsso('upperarm_r', 'lowerarm_r'), ante: eixoOsso('lowerarm_r', 'hand_r') } };
  const ao = (e) => p.clone().sub(e.a).dot(e.d) / e.n2;   // posição ao longo do osso (0 = início, 1 = fim)
  const waist = conj('spine_01', 'spine_02', 'pelvis');
  const R = {
    // core: abdômen e laterais do tronco (aparece mesmo com o corpo de lado)
    core: (i) => sstep(0.2, 0.6, peso(i, waist)) * sstep(-0.1, 0.25, nor.z) * sstep(1.02, 1.08, p.y) * sstep(1.27, 1.20, p.y) * sstep(0.2, 0.16, ax()),
    // peitoral masculino por faixa de altura: inferior/média (alta) e superior (baixa)
    peitoralInfM: (i) => sstep(0.2, 0.6, peso(i, tronco)) * sstep(0.2, 0.6, nor.z) * sstep(1.25, 1.29, p.y) * sstep(1.44, 1.37, p.y) * sstep(0.015, 0.04, ax()) * sstep(0.20, 0.16, ax()),
    peitoralSupM: (i) => sstep(0.2, 0.6, peso(i, tronco)) * sstep(0.2, 0.6, nor.z) * sstep(1.34, 1.38, p.y) * sstep(1.47, 1.43, p.y) * sstep(0.015, 0.04, ax()) * sstep(0.20, 0.16, ax()),
    peitoral: (i) => sstep(0.2, 0.6, peso(i, tronco)) * sstep(0.2, 0.6, nor.z) * sstep(1.25, 1.29, p.y) * sstep(1.45, 1.40, p.y) * sstep(0.015, 0.04, ax()) * sstep(0.19, 0.15, ax()),
    dorsais: (i) => sstep(0.2, 0.6, peso(i, tronco)) * sstep(-0.1, -0.5, nor.z) * sstep(1.12, 1.18, p.y) * sstep(1.40, 1.33, p.y) * sstep(0.2, 0.15, ax()),
    // deltoide: ombro, a ~0.07-0.22 do centro; anterior = frente, lateral = lado (em T cima/fora)
    deltoideAnterior: (i) => sstep(0.3, 0.7, peso(i, ombro)) * sstep(0.05, 0.5, nor.z) * sstep(0.06, 0.10, ax()) * sstep(0.30, 0.24, ax()),
    deltoideLateral: (i) => sstep(0.3, 0.7, peso(i, ombro)) * sstep(0.1, 0.6, nor.y) * sstep(0.09, 0.13, ax()) * sstep(0.27, 0.22, ax()),
    biceps: (i) => sstep(0.3, 0.7, peso(i, braco)) * sstep(0.1, 0.55, nor.z) * sstep(0.2, 0.25, ax()) * sstep(0.40, 0.35, ax()),
    bicepsOsso: (i) => { const e = eixos[p.x >= 0 ? 'l' : 'r'].braco, t = ao(e); return sstep(0.3, 0.7, peso(i, bracoOssos)) * sstep(0.0, 0.5, nor.z) * sstep(0.12, 0.30, t) * sstep(0.95, 0.80, t); },
    braquiorradial: (i) => { const e = eixos[p.x >= 0 ? 'l' : 'r'].ante, t = ao(e); return sstep(0.3, 0.7, peso(i, antebraco)) * sstep(0.0, 0.4, nor.z) * sstep(0.02, 0.12, t) * sstep(0.62, 0.45, t); },
    // regiões do personagem masculino (T-pose: ombro y≈1.455, spine_03 y≈1.31, pescoço y≈1.52)
    dorsaisM: (i) => sstep(0.2, 0.6, peso(i, tronco)) * sstep(-0.05, -0.45, nor.z) * sstep(1.08, 1.15, p.y) * sstep(1.47, 1.38, p.y) * sstep(0.30, 0.23, ax()) * sstep(0.03, 0.08, ax() + (p.y < 1.25 ? 0.08 : 0)),
    meioCostasM: (i) => sstep(0.2, 0.6, peso(i, tronco)) * sstep(-0.05, -0.45, nor.z) * sstep(1.27, 1.33, p.y) * sstep(1.50, 1.45, p.y) * sstep(0.17, 0.12, ax()),
    deltoidePosteriorM: (i) => { const e = eixos[p.x >= 0 ? 'l' : 'r'].braco, t = ao(e); return sstep(0.3, 0.7, peso(i, bracoOssos)) * sstep(0.0, -0.5, nor.z) * sstep(-0.02, 0.08, t) * sstep(0.62, 0.45, t); },
    triceps: (i) => sstep(0.3, 0.7, peso(i, braco)) * sstep(-0.1, -0.55, nor.z) * sstep(0.2, 0.25, ax()) * sstep(0.40, 0.35, ax()),
  };
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    corpo.getVertexPosition(i, p).applyMatrix4(corpo.matrixWorld);
    let m = 0;
    for (const nome of lista) m = Math.max(m, R[nome](i));
    if (lado === 'l' && p.x < 0.02) m = 0;
    if (lado === 'r' && p.x > -0.02) m = 0;
    q[i] = m;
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
