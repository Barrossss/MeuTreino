// Peças e ajustes só do Dia 3 (posterior de perna e glúteo). Não altera base.js.
//  - marcar(b, regioes): refaz o vermelho do músculo com regiões novas (posterior de coxa, glúteo médio,
//    adutores, sóleo). O exercício precisa declarar `musculos: ['gluteo']` para o shader existir.
//  - barra(): barra olímpica com anilhas (eixo x).
import { THREE, M, v, mesh, cyl, sstep } from './base.js';

export function marcar(b, lista) {
  let corpo = null;
  b.pessoa.traverse((o) => { if (o.isSkinnedMesh && /superhero/i.test(o.name)) corpo = o; });
  const geo = corpo.geometry;
  const q = geo.attributes.quad;
  if (!q) throw new Error('declare musculos: ["gluteo"] no exercício');
  b.reset();
  corpo.updateMatrixWorld(true);
  const n = q.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = corpo.skeleton.bones.map((x) => x.name);
  const conj = (...ns) => new Set(ns.map((x) => nomes.indexOf(x)));
  const peso = (i, set) => { let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
  const nm = new THREE.Matrix3().getNormalMatrix(corpo.matrixWorld);
  const nor = new THREE.Vector3(), p = new THREE.Vector3();
  const Y = (x) => b.wp(x).y;
  const hipY = Y('thigh_l'), kneeY = Y('calf_l'), ankleY = Y('foot_l');
  const coxas = conj('thigh_l', 'thigh_r');
  const bacia = conj('pelvis', 'thigh_l', 'thigh_r');
  const pernas = conj('calf_l', 'calf_r', 'thigh_l', 'thigh_r');
  const R = {
    gluteo: () => {
      const w = peso(R.i, bacia);
      return sstep(0.3, 0.8, w) * sstep(0.15, -0.35, nor.z) * sstep(hipY - 0.20, hipY - 0.10, p.y) * sstep(hipY + 0.09, hipY + 0.02, p.y) * sstep(0.26, 0.20, Math.abs(p.x));
    },
    gluteoL: () => R.gluteo() * sstep(-0.02, 0.03, p.x),
    posterior: () => {
      const w = peso(R.i, coxas);
      return sstep(0.2, 0.6, w) * sstep(0.1, -0.35, nor.z) * sstep(hipY - 0.08, hipY - 0.15, p.y) * sstep(kneeY + 0.03, kneeY + 0.10, p.y);
    },
    gluteomedio: () => {
      const w = peso(R.i, bacia);
      const lado = nor.x * Math.sign(p.x || 1);
      return sstep(0.3, 0.8, w) * sstep(0.1, 0.5, lado) * sstep(hipY - 0.15, hipY - 0.08, p.y) * sstep(hipY + 0.17, hipY + 0.10, p.y) * sstep(0.09, 0.15, Math.abs(p.x)) * sstep(0.6, 0.2, nor.z);
    },
    adutores: () => {
      const w = peso(R.i, coxas);
      const lado = nor.x * Math.sign(p.x || 1);
      return sstep(0.2, 0.6, w) * sstep(-0.1, -0.5, lado) * sstep(hipY - 0.10, hipY - 0.18, p.y) * sstep(kneeY + 0.10, kneeY + 0.20, p.y);
    },
    soleo: () => {
      const w = peso(R.i, pernas);
      return sstep(0.3, 0.8, w) * sstep(0.1, -0.45, nor.z) * sstep(kneeY - 0.03, kneeY - 0.08, p.y) * sstep(ankleY + 0.12, ankleY + 0.24, p.y);
    },
    panturrilha: () => {
      const w = peso(R.i, pernas);
      return sstep(0.3, 0.8, w) * sstep(0.1, -0.45, nor.z) * sstep(kneeY + 0.01, kneeY - 0.04, p.y) * sstep(ankleY + 0.12, ankleY + 0.24, p.y);
    },
    quadriceps: () => {
      const w = peso(R.i, coxas);
      return sstep(0.12, 0.55, w) * sstep(0.05, 0.6, nor.z) * sstep(hipY - 0.03, hipY - 0.10, p.y) * sstep(kneeY - 0.04, kneeY + 0.04, p.y);
    },
  };
  for (let i = 0; i < n; i++) {
    R.i = i;
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    corpo.getVertexPosition(i, p).applyMatrix4(corpo.matrixWorld);
    let m = 0;
    for (const nome of lista) m = Math.max(m, R[nome]());
    q.array[i] = m;
  }
  q.needsUpdate = true;
}

// barra olímpica ao longo de x, centro na origem
export function barra({ comp = 2.0, anilha = 0.2, camadas = 2 } = {}) {
  const g = new THREE.Group();
  g.add(cyl(0.014, comp, M.steel, 'x'));
  for (const s of [-1, 1]) {
    const luva = cyl(0.02, 0.4, M.steel, 'x');
    luva.position.set(s * (comp / 2 - 0.2), 0, 0);
    g.add(luva);
    for (let i = 0; i < camadas; i++) {
      const a = cyl(anilha, 0.035, M.dark, 'x');
      a.position.set(s * (0.46 + i * 0.045), 0, 0);
      g.add(a);
      const aro = cyl(0.04, 0.038, M.gray, 'x');
      aro.position.copy(a.position);
      g.add(aro);
    }
  }
  return g;
}
