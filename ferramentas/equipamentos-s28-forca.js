// Ajudas das seis animações de força da versão 0.28.0 (feminina e masculina). Não altera nenhum arquivo compartilhado.
// - marcar(): vermelho nos músculos que base.js não tem (posterior) ou que o short masculino esconderia.
// - braco(): braço com o cotovelo virado para o lado certo (a torção da pele segue a anatomia).
// - agarrar() / maoAberta(): mão com a pegada exatamente no centro do cabo (serve para as duas mãos, tamanhos diferentes).
// - raioPele(): medida da pele, para encostar rolos, apoios e barras sem atravessar nem deixar folga.
import { THREE, DEG, v } from './base.js';

const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function malhas(b) {
  const r = [];
  b.pessoa.traverse((o) => { if (o.isSkinnedMesh && (/superhero/i.test(o.name) || o.name === 'Short')) r.push(o); });
  return r;
}
const pesoDe = (malha, nomesOssos) => {
  const sk = malha.geometry.attributes.skinIndex, sw = malha.geometry.attributes.skinWeight;
  const nomes = malha.skeleton.bones.map((x) => x.name);
  const set = new Set(nomesOssos.map((n) => nomes.indexOf(n)));
  return (i) => { let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
};

// ---------- músculo em vermelho ----------
function sombrear(malha, q) {
  malha.geometry.setAttribute('quad', new THREE.BufferAttribute(q, 1));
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

// regioes: 'posterior' | 'panturrilha' | 'abdomen' | 'dorsaisF' (dorsais só nas costas, sem pegar a lateral do busto). Calculado na pose de repouso; pinta também o short masculino.
export function marcar(b, regioes) {
  b.reset();
  b.scene.updateMatrixWorld(true);
  const eixo = (de, para) => { const a = b.wp(de), c = b.wp(para); return { a, d: c.clone().sub(a), n2: c.distanceToSquared(a) }; };
  const coxa = { l: eixo('thigh_l', 'calf_l'), r: eixo('thigh_r', 'calf_r') };
  const canela = { l: eixo('calf_l', 'foot_l'), r: eixo('calf_r', 'foot_r') };
  const cintura = b.wp('spine_01').y, costela = b.wp('spine_03').y;
  for (const malha of malhas(b)) {
    const geo = malha.geometry, n = geo.attributes.position.count;
    const pCoxa = pesoDe(malha, ['thigh_l', 'thigh_r']);
    const pPerna = pesoDe(malha, ['calf_l', 'calf_r', 'thigh_l', 'thigh_r']);
    const pTronco = pesoDe(malha, ['spine_01', 'spine_02', 'pelvis']);
    const pCostas = pesoDe(malha, ['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r']);
    const nm = new THREE.Matrix3().getNormalMatrix(malha.matrixWorld);
    const nor = new THREE.Vector3(), p = new THREE.Vector3();
    const q = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
      malha.getVertexPosition(i, p).applyMatrix4(malha.matrixWorld);
      const l = p.x >= 0 ? 'l' : 'r';
      const ao = (e) => p.clone().sub(e.a).dot(e.d) / e.n2;   // 0 = início do osso, 1 = fim
      let m = 0;
      for (const r of regioes) {
        if (r === 'posterior') {
          // parte de trás e de trás-e-do-lado da coxa (dá para ver de lado), da prega do glúteo até antes do joelho
          const t = ao(coxa[l]);
          m = Math.max(m, sstep(0.2, 0.6, pCoxa(i)) * sstep(0.30, -0.20, nor.z) * sstep(0.16, 0.30, t) * sstep(0.95, 0.83, t));
        } else if (r === 'panturrilha') {
          const t = ao(canela[l]);
          m = Math.max(m, sstep(0.3, 0.8, pPerna(i)) * sstep(0.25, -0.30, nor.z) * sstep(-0.04, 0.08, t) * sstep(0.72, 0.52, t));
        } else if (r === 'dorsaisF') {
          m = Math.max(m, sstep(0.2, 0.6, pCostas(i)) * sstep(-0.1, -0.5, nor.z) * sstep(1.11, 1.17, p.y) * sstep(1.41, 1.34, p.y)
            * sstep(0.2, 0.15, Math.abs(p.x)) * sstep(-0.02, -0.055, p.z));
        } else if (r === 'abdomen') {
          m = Math.max(m, sstep(0.2, 0.6, pTronco(i)) * sstep(0.2, 0.65, nor.z) * sstep(cintura - 0.09, cintura - 0.03, p.y)
            * sstep(costela + 0.05, costela - 0.03, p.y) * sstep(0.16, 0.11, Math.abs(p.x)));
        }
      }
      q[i] = m;
    }
    sombrear(malha, q);
  }
}

// ---------- braço ----------
const giroEixo = (bone, eixoMundo, ang) => {   // gira um osso em torno de um eixo do mundo que passa por ele
  const rq = new THREE.Quaternion().setFromAxisAngle(eixoMundo, ang);
  const bq = bone.getWorldQuaternion(new THREE.Quaternion());
  const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  bone.quaternion.copy(pq.multiply(rq.multiply(bq)));
  bone.updateWorldMatrix(false, true);
};
const perp = (a, eixo) => a.clone().addScaledVector(eixo, -a.dot(eixo)).normalize();
const angEm = (de, para, eixo) => { let a = Math.acos(Math.min(1, Math.max(-1, de.dot(para)))); if (new THREE.Vector3().crossVectors(de, para).dot(eixo) < 0) a = -a; return a; };

// ombro -> cotovelo -> punho. `dobra` = para onde a frente do cotovelo (a dobra) olha; sem ela, segue o antebraço.
// `girar` = false mantém a torção simples da base.
export function braco(b, l, punho, pole, dobra) {
  const up = 'upperarm_' + l, lo = 'lowerarm_' + l, hd = 'hand_' + l;
  const S = b.wp(up);
  const E = b.ik2(S, punho, b.medidas.braco, b.medidas.antebraco, pole);
  b.aim(up, lo, E);
  const eixo = E.clone().sub(S).normalize();
  const alvo = perp(dobra || punho.clone().sub(E), eixo);
  if (alvo.lengthSq() > 0.5) {
    const atual = perp(v(0, 0, 1).applyQuaternion(b.giroDe(up)), eixo);   // em repouso (braços abertos) a dobra olha para +z
    giroEixo(b.bones[up], eixo, angEm(atual, alvo, eixo));
  }
  b.aim(lo, hd, punho);
  return E;
}

const restos = new WeakMap();

// orienta a mão (dedos e polegar) e passa parte da torção para o antebraço (o punho não "torce como pano")
export function orientarMao(b, l, dedos, polegar, fracao = 0.65) {
  const h = b.bones['hand_' + l], ante = b.bones['lowerarm_' + l];
  const restoLocal = restos.get(b)[l];
  h.quaternion.copy(restoLocal);
  h.updateWorldMatrix(false, true);
  b.aim('hand_' + l, 'middle_01_' + l, b.wp('hand_' + l).add(dedos));
  const hp = b.wp('hand_' + l);
  const dm = b.wp('middle_01_' + l).sub(hp).normalize();
  const th = perp(b.wp('thumb_01_' + l).sub(hp), dm);
  giroEixo(h, dm, angEm(th, perp(polegar, dm), dm));
  // torção relativa ao antebraço
  const qh = h.getWorldQuaternion(new THREE.Quaternion());
  const qa = ante.getWorldQuaternion(new THREE.Quaternion());
  const neutro = qa.clone().multiply(restoLocal);
  const rel = qh.clone().multiply(neutro.invert());
  if (rel.w < 0) { rel.x *= -1; rel.y *= -1; rel.z *= -1; rel.w *= -1; }
  const eixo = hp.clone().sub(b.wp('lowerarm_' + l)).normalize();
  const tor = 2 * Math.atan2(v(rel.x, rel.y, rel.z).dot(eixo), rel.w);
  giroEixo(ante, eixo, tor * fracao);
  const pq = h.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  h.quaternion.copy(pq.multiply(qh));
  h.updateWorldMatrix(false, true);
  return tor;
}
// chame uma vez, logo depois do primeiro b.reset() de montar(), para guardar o repouso das mãos
export function preparar(b) {
  b.reset();
  const m = {};
  for (const l of ['l', 'r']) m[l] = b.bones['hand_' + l].quaternion.clone();
  restos.set(b, m);
}

const DEDOS = ['index', 'middle', 'ring', 'pinky'];
// fecha os dedos em volta de um cabo de eixo `eixo`; `palma` é o lado da palma (até o cabo)
export function fecharDedos(b, l, eixo, dedos, palma, curva = [60, 130, 190], polegar = [-35, 0, 30]) {
  const giro = Math.sign(new THREE.Vector3().crossVectors(eixo, dedos).dot(palma)) || 1;
  const dm = b.wp('middle_01_' + l).sub(b.wp('hand_' + l)).normalize();
  const cadeia = (f, angs) => {
    const n = [f + '_01_' + l, f + '_02_' + l, f + '_03_' + l, f + '_04_leaf_' + l];
    angs.forEach((deg, i) => {
      const d = dm.clone().applyAxisAngle(eixo, giro * deg * DEG);
      b.aim(n[i], n[i + 1], b.wp(n[i]).add(d));
    });
  };
  for (const f of DEDOS) cadeia(f, curva);
  if (polegar) cadeia('thumb', polegar);
}

// centro do cabo dentro da mão fechada (média entre a base e a penúltima junta dos quatro dedos)
export function centroPega(b, l) {
  const c = v();
  for (const f of DEDOS) c.add(b.wp(f + '_01_' + l)).add(b.wp(f + '_03_' + l));
  return c.multiplyScalar(1 / 8);
}

// mão fechada com o centro da pegada em G. dedos = para onde os dedos apontam; palma = do punho ao cabo;
// polegar = lado do polegar; eixo = eixo do cabo; pole = para onde o cotovelo sai; dobra = frente do cotovelo.
export function agarrar(b, l, G, { dedos, palma, polegar, eixo, pole, dobra, curva, curvaPolegar }) {
  const d = dedos.clone().normalize();
  const pn = perp(palma, d);
  const mcp = b.wp('hand_' + l).distanceTo(b.wp('middle_01_' + l));
  const punho = G.clone().addScaledVector(d, -mcp).addScaledVector(pn, -0.028);
  const posar = () => {
    braco(b, l, punho, pole, dobra);
    orientarMao(b, l, d, polegar);
    fecharDedos(b, l, eixo, d, pn, curva, curvaPolegar);
  };
  for (let k = 0; k < 3; k++) { posar(); punho.add(G.clone().sub(centroPega(b, l))); }
  posar();
  return { punho, centro: centroPega(b, l) };
}

// mão aberta e relaxada (apoiada): punho no lugar pedido
export function maoAberta(b, l, punho, { dedos, palma, polegar, pole, dobra, curva = [8, 16, 24] }) {
  braco(b, l, punho, pole, dobra);
  const d = dedos.clone().normalize();
  orientarMao(b, l, d, polegar);
  const pn = perp(palma, d);
  fecharDedos(b, l, new THREE.Vector3().crossVectors(d, pn).normalize(), d, pn, curva, null);
}

// ---------- medida da pele ----------
// maior distância da pele ao eixo A->B (ossos), na direção `dir`, perto da fração t (0 = A, 1 = B).
// Se a malha for esparsa demais na janela pedida, a janela cresce (nunca devolve zero sem avisar).
export function raioPele(b, A, B, t, dir, ossos, janela = 0.07) {
  b.scene.updateMatrixWorld(true);
  const a = b.wp(A), d = b.wp(B).sub(a), n2 = d.lengthSq(), u = d.clone().normalize();
  const dn = perp(dir, u);
  const p = new THREE.Vector3();
  for (let j = janela; j < janela * 3; j *= 1.4) {
    let r = 0;
    for (const m of malhas(b)) {
      const peso = pesoDe(m, ossos || [A, B]);
      const n = m.geometry.attributes.position.count;
      for (let i = 0; i < n; i++) {
        if (peso(i) < 0.6) continue;
        m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld).sub(a);
        if (Math.abs(p.dot(d) / n2 - t) > j) continue;
        const radial = p.clone().addScaledVector(u, -p.dot(u));
        if (radial.clone().normalize().dot(dn) < 0.85) continue;
        r = Math.max(r, radial.dot(dn));
      }
    }
    if (r > 0) return r;
  }
  throw new Error('raioPele sem pontos: ' + A + '->' + B + ' t=' + t);
}

// todos os pontos da pele/short/cabelo no mundo (para conferir o que atravessa o quê)
export function pontosPele(b, { cabelo = true } = {}) {
  b.scene.updateMatrixWorld(true);
  const pts = [];
  for (const m of malhas(b)) {
    const n = m.geometry.attributes.position.count;
    for (let i = 0; i < n; i++) pts.push({ p: m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld), m, i });
  }
  if (cabelo) b.pessoa.traverse((o) => {
    if (o.isMesh && !o.isSkinnedMesh && /hair/i.test(o.name)) {
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) pts.push({ p: new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld), m: o, i });
    }
  });
  return pts;
}
export { pesoDe };
