// Base comum das animações 3D (ferramenta de geração, fora do app).
// Cuida de: luz, fundo, chão com sombra, personagem (Quaternius, CC0) + cabelo,
// ossos e IK, mãos, músculo em vermelho e as peças básicas para montar equipamentos.
// Cada exercício (ferramentas/exercicios/<id>.js) usa o objeto devolvido por criarBase().
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export { THREE };
export const DEG = Math.PI / 180;
export const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- materiais (cinza e branco, sem marca) ----------
export const M = {
  white: new THREE.MeshStandardMaterial({ color: 0xf1f2f4, roughness: 0.45, metalness: 0.05 }),
  gray: new THREE.MeshStandardMaterial({ color: 0xaeb3ba, roughness: 0.5, metalness: 0.2 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x5b6068, roughness: 0.7, metalness: 0.05 }),
  pad: new THREE.MeshStandardMaterial({ color: 0x3d4148, roughness: 0.85 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xd2d5da, roughness: 0.25, metalness: 0.7 }),
  mat: new THREE.MeshStandardMaterial({ color: 0x8f98a3, roughness: 0.9 }),
};

// ---------- peças ----------
export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const rbox = (w, h, d, r, mat, x = 0, y = 0, z = 0) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat, x, y, z);
export const box = (w, h, d, mat, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
export function cyl(r, len, mat, axis = 'y') {
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 24), mat);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
}
// cilindro entre dois pontos
export function between(a, b, r, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = mesh(new THREE.CylinderGeometry(r, r, dir.length(), 16), mat);
  m.userData.len = dir.length();
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}
// reposiciona/estica um cilindro já criado com `between` (para peças que se movem)
export function esticar(m, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.scale.set(1, dir.length() / (m.userData.len || 1), 1);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}
// halter hexagonal (cabo ao longo de z por padrão)
export function halter(mat = M.dark) {
  const g = new THREE.Group();
  const cabo = cyl(0.016, 0.16, M.steel, 'z');
  g.add(cabo);
  for (const s of [-1, 1]) {
    const cab = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.07, 6), mat);
    cab.rotation.x = Math.PI / 2;
    cab.position.z = s * 0.1;
    g.add(cab);
  }
  return g;
}

export const ease = (t) => t * t * (3 - 2 * t);
export const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
// vai (0 -> 1) e volta (1 -> 0) em um ciclo u de 0 a 1, com pausa no topo.
// subida ocupa [0, sobe], pausa até `pausaAte`, descida o resto.
export function idaEVolta(u, sobe = 0.4, pausaAte = 0.5) {
  if (u < sobe) return ease(u / sobe);
  if (u < pausaAte) return 1 - 0.02 * Math.sin(Math.PI * (u - sobe) / (pausaAte - sobe)); // pausa com leve acomodação (evita quadros idênticos)
  return 1 - ease((u - pausaAte) / (1 - pausaAte));
}

const URL_MODELO = new URL('../assets/modelos/superhero_female.glb', import.meta.url).href;
const URL_CABELO = new URL('../assets/modelos/cabelo_coque.glb', import.meta.url).href;

// personagem (opcional): { modelo, cabelo, cabeloCor, ajustar(pessoa, bones) } — padrão = Superhero Female com coque.
export async function criarBase({ musculos = [], personagem = {} } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);

  // ---------- luz ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe3e8, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(2.2, 3.6, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  function sombra(raio = 1.8, alvo = [0, 0.5, 0]) {
    Object.assign(key.shadow.camera, { left: -raio, right: raio, top: raio, bottom: -raio, near: 0.5, far: 12 });
    key.shadow.camera.updateProjectionMatrix();
    key.target.position.set(...alvo);
    key.position.set(alvo[0] + 2.2, alvo[1] + 3.1, alvo[2] + 2.4);
  }
  sombra();
  const fill = new THREE.DirectionalLight(0xeef3ff, 0.7);
  fill.position.set(-2.5, 1.8, 2.0);
  scene.add(fill);

  const chao = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.2 }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  scene.add(chao);

  // ---------- pessoa ----------
  const gltf = await new GLTFLoader().loadAsync(personagem.modelo || URL_MODELO);
  const pessoa = gltf.scene;
  scene.add(pessoa);
  pessoa.updateMatrixWorld(true);
  const bones = {};
  let corpo = null;
  pessoa.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
    if (o.isSkinnedMesh && /superhero/i.test(o.name)) corpo = o;
  });
  const rest = {};
  for (const n in bones) rest[n] = { p: bones[n].position.clone(), q: bones[n].quaternion.clone() };
  const restW = {}; // orientação de cada osso no mundo, em repouso
  for (const n in bones) restW[n] = bones[n].getWorldQuaternion(new THREE.Quaternion());

  const wp = (n, t = new THREE.Vector3()) => bones[n].getWorldPosition(t);
  const dist = (a, b) => wp(a).distanceTo(wp(b));
  const medidas = {
    coxa: dist('thigh_l', 'calf_l'),
    canela: dist('calf_l', 'foot_l'),
    pe: dist('foot_l', 'ball_l'),
    braco: dist('upperarm_l', 'lowerarm_l'),
    antebraco: dist('lowerarm_l', 'hand_l'),
    tornozeloY: wp('foot_l').y,       // altura do tornozelo com o pé no chão
    bolaY: wp('ball_l').y,
    quadrilY: wp('thigh_l').y,
    pelveY: wp('pelvis').y,
    quadrilX: wp('thigh_l').x,
    ombroX: wp('upperarm_l').x,
  };
  const headRestQ = bones.Head.getWorldQuaternion(new THREE.Quaternion());

  if (corpo && musculos.length) marcarMusculos(corpo, bones, musculos);

  // cabelo (coque) preso ao osso da cabeça
  const cabelo = personagem.cabelo === null ? null : (await new GLTFLoader().loadAsync(personagem.cabelo || URL_CABELO)).scene;
  if (cabelo) pessoa.add(cabelo);
  if (cabelo) {
    cabelo.updateMatrixWorld(true);
    cabelo.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.frustumCulled = false;
        o.material.color.set(personagem.cabeloCor ?? 0x5a3a28);
        o.material.side = THREE.DoubleSide;
      }
    });
    bones.Head.attach(cabelo);
  }
  if (personagem.ajustar) personagem.ajustar({ pessoa, bones, corpo, cabelo, THREE });

  // ---------- pose ----------
  const tq1 = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), tq3 = new THREE.Quaternion();
  function reset() {
    for (const n in bones) { bones[n].position.copy(rest[n].p); bones[n].quaternion.copy(rest[n].q); }
    pessoa.updateMatrixWorld(true);
  }
  // gira o osso para que a direção osso -> filho aponte para `target` (mundo)
  function aim(boneName, childName, target) {
    const b = bones[boneName], c = bones[childName];
    b.updateWorldMatrix(true, true);
    const bp = b.getWorldPosition(v());
    const cur = c.getWorldPosition(v()).sub(bp).normalize();
    const want = target.clone().sub(bp).normalize();
    const dq = tq1.setFromUnitVectors(cur, want);
    const bq = b.getWorldQuaternion(tq2);
    const pq = b.parent.getWorldQuaternion(tq3).invert();
    b.quaternion.copy(pq.multiply(dq.multiply(bq)));
    b.updateWorldMatrix(false, true);
  }
  // posição do joelho/cotovelo: duas barras L1 e L2 de S até T; `pole` indica para onde dobra
  function ik2(S, T, L1, L2, pole) {
    const d0 = T.clone().sub(S);
    const d = Math.min(d0.length(), L1 + L2 - 1e-4);
    const dir = d0.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
    const pp = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    return S.clone().addScaledVector(dir, a).addScaledVector(pp, h);
  }
  const lado = (s) => (s > 0 ? 'l' : 'r'); // osso 'l' fica em +x
  // perna: quadril -> joelho -> tornozelo. Devolve a posição do joelho.
  function perna(l, tornozelo, pole) {
    const hip = wp('thigh_' + l);
    const joelho = ik2(hip, tornozelo, medidas.coxa, medidas.canela, pole);
    aim('thigh_' + l, 'calf_' + l, joelho);
    aim('calf_' + l, 'foot_' + l, tornozelo);
    return joelho;
  }
  // pé: aponta o osso do pé (tornozelo -> bola) na direção dada
  function pe(l, dir) {
    aim('foot_' + l, 'ball_' + l, wp('foot_' + l).add(dir.clone().normalize()));
  }
  // braço: ombro -> cotovelo -> mão
  function braco(l, mao, pole) {
    const sh = wp('upperarm_' + l);
    const cot = ik2(sh, mao, medidas.braco, medidas.antebraco, pole);
    aim('upperarm_' + l, 'lowerarm_' + l, cot);
    aim('lowerarm_' + l, 'hand_' + l, mao);
    return cot;
  }
  // mão fechada em um cabo.
  //  dedos: direção para onde o dedo médio aponta;  polegar: para onde o polegar fica;
  //  eixo: eixo do cabo (os dedos se curvam em volta dele);  giro: +1/-1, sentido da curvatura
  function segurar(l, { dedos, polegar, eixo, giro }) {
    aim('hand_' + l, 'middle_01_' + l, wp('hand_' + l).add(dedos));
    const h = bones['hand_' + l];
    const hp = wp('hand_' + l);
    const dm = wp('middle_01_' + l).sub(hp).normalize();
    const th = wp('thumb_01_' + l).sub(hp);
    th.addScaledVector(dm, -th.dot(dm)).normalize();
    const alvo = polegar.clone(); alvo.addScaledVector(dm, -alvo.dot(dm)).normalize();
    let ang = Math.acos(Math.min(1, Math.max(-1, th.dot(alvo))));
    if (new THREE.Vector3().crossVectors(th, alvo).dot(dm) < 0) ang = -ang;
    const rq = new THREE.Quaternion().setFromAxisAngle(dm, ang);
    const bq = h.getWorldQuaternion(new THREE.Quaternion());
    const pq = h.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    h.quaternion.copy(pq.multiply(rq.multiply(bq)));
    h.updateWorldMatrix(false, true);
    const dm2 = wp('middle_01_' + l).sub(wp('hand_' + l)).normalize();
    for (const f of ['index', 'middle', 'ring', 'pinky']) {
      const nomes = [f + '_01_' + l, f + '_02_' + l, f + '_03_' + l, f + '_04_leaf_' + l];
      [60, 130, 190].forEach((deg, i) => {
        const d = dm2.clone().applyAxisAngle(eixo, giro * deg * DEG);
        aim(nomes[i], nomes[i + 1], wp(nomes[i]).add(d));
      });
    }
  }
  // pelve: coloca o osso da pelve em `pos` (mundo) mantendo a orientação atual
  function pelve(pos) {
    bones.pelvis.position.copy(bones.root.worldToLocal(pos.clone()));
    bones.root.updateWorldMatrix(false, true);
    pessoa.updateMatrixWorld(true);
  }
  // cabeça com orientação fixa no mundo (olhar reto), com inclinação extra em graus (positivo = olhar para baixo)
  function cabeca(inclinacao = 0) {
    const pq = bones.Head.parent.getWorldQuaternion(tq1).invert();
    const pitch = new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), inclinacao * DEG);
    bones.Head.quaternion.copy(pq.multiply(pitch.multiply(headRestQ)));
    pessoa.updateMatrixWorld(true);
  }
  // rotação atual de um osso em relação ao repouso (aplique a vetores do repouso)
  function giroDe(nome) {
    return bones[nome].getWorldQuaternion(new THREE.Quaternion()).multiply(restW[nome].clone().invert());
  }

  return { scene, pessoa, bones, medidas, wp, aim, ik2, perna, pe, braco, segurar, pelve, cabeca, giroDe, reset, sombra, lado, THREE };
}

// ---------- músculo trabalhado em vermelho (por cima da textura) ----------
// regiões: 'quadriceps', 'gluteo', 'panturrilha', 'abdomen'. Calculado na pose de repouso.
function marcarMusculos(corpo, bones, lista) {
  const geo = corpo.geometry;
  const n = geo.attributes.position.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = corpo.skeleton.bones.map((b) => b.name);
  const conj = (...ns) => new Set(ns.map((x) => nomes.indexOf(x)));
  const peso = (i, set) => { let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
  const nm = new THREE.Matrix3().getNormalMatrix(corpo.matrixWorld);
  const nor = new THREE.Vector3(), p = new THREE.Vector3();
  const Y = (n) => bones[n].getWorldPosition(new THREE.Vector3()).y;
  const hipY = Y('thigh_l'), kneeY = Y('calf_l'), ankleY = Y('foot_l');
  const waistY = Y('spine_01'), ribY = Y('spine_03');

  const coxas = conj('thigh_l', 'thigh_r');
  const bacia = conj('pelvis', 'thigh_l', 'thigh_r');
  const canelas = conj('calf_l', 'calf_r', 'thigh_l', 'thigh_r');
  const tronco = conj('spine_01', 'spine_02', 'pelvis');

  const regioes = {
    quadriceps: (i) => {
      const w = peso(i, coxas);
      const frente = sstep(0.05, 0.6, nor.z);
      const altura = sstep(hipY - 0.03, hipY - 0.10, p.y) * sstep(kneeY - 0.04, kneeY + 0.04, p.y);
      return sstep(0.12, 0.55, w) * frente * altura;
    },
    gluteo: (i) => {
      const w = peso(i, bacia);
      const tras = sstep(0.15, -0.35, nor.z);
      const altura = sstep(hipY - 0.20, hipY - 0.10, p.y) * sstep(hipY + 0.09, hipY + 0.02, p.y);
      const lateral = sstep(0.26, 0.20, Math.abs(p.x));
      return sstep(0.3, 0.8, w) * tras * altura * lateral;
    },
    panturrilha: (i) => {
      const w = peso(i, canelas);
      const tras = sstep(0.1, -0.45, nor.z);
      const altura = sstep(kneeY + 0.01, kneeY - 0.04, p.y) * sstep(ankleY + 0.12, ankleY + 0.24, p.y);
      return sstep(0.3, 0.8, w) * tras * altura;
    },
    abdomen: (i) => {
      const w = peso(i, tronco);
      const frente = sstep(0.25, 0.7, nor.z);
      const altura = sstep(waistY - 0.07, waistY - 0.02, p.y) * sstep(ribY + 0.02, ribY - 0.06, p.y);
      const lateral = sstep(0.15, 0.10, Math.abs(p.x));
      return sstep(0.2, 0.6, w) * frente * altura * lateral;
    },
  };
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    corpo.getVertexPosition(i, p).applyMatrix4(corpo.matrixWorld);
    let m = 0;
    for (const nome of lista) m = Math.max(m, regioes[nome](i));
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
