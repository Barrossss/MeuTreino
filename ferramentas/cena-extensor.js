// Cena 3D da cadeira extensora. Ferramenta de geração (fora do app).
// Monta a máquina com geometria própria, posiciona o modelo humano CC0
// (Quaternius) sentado e anima só o joelho. p = 0 (dobrado) ... 1 (estendido).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const DEG = Math.PI / 180;
const A_MIN = 4 * DEG;   // joelho ~90° (canela quase vertical)
const A_MAX = 80 * DEG;  // perna estendida (quase horizontal)
const LEAN = 12 * DEG;   // tronco inclinado para trás
const SEAT_TOP = 0.44;
const HIP_Y = 0.53;
const KNEE_X = 0.135;

const M = {
  white: new THREE.MeshStandardMaterial({ color: 0xf1f2f4, roughness: 0.45, metalness: 0.05 }),
  gray: new THREE.MeshStandardMaterial({ color: 0xaeb3ba, roughness: 0.5, metalness: 0.2 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x5b6068, roughness: 0.7, metalness: 0.05 }),
  pad: new THREE.MeshStandardMaterial({ color: 0x3d4148, roughness: 0.85 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xd2d5da, roughness: 0.25, metalness: 0.7 }),
};

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat, x, y, z);
const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
function cyl(r, len, mat, axis = 'y') {
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 24), mat);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
}
// cilindro entre dois pontos
function between(a, b, r, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = mesh(new THREE.CylinderGeometry(r, r, dir.length(), 16), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

export async function criarCena(renderer, urlModelo, urlCabelo) {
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
  Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 9 });
  key.target.position.set(0, 0.5, 0);
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xeef3ff, 0.7);
  fill.position.set(-2.5, 1.8, 2.0);
  scene.add(fill);

  const chao = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.2 }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  scene.add(chao);

  // ---------- máquina ----------
  const maq = new THREE.Group();
  scene.add(maq);

  // base e pés
  maq.add(box(0.12, 0.06, 1.7, M.gray, 0, 0.03, 0.05));
  maq.add(rbox(0.72, 0.06, 0.14, 0.02, M.gray, 0, 0.03, 0.78));
  maq.add(rbox(0.72, 0.06, 0.14, 0.02, M.gray, 0, 0.03, -0.62));
  // coluna do assento
  maq.add(rbox(0.11, 0.32, 0.11, 0.02, M.white, 0, 0.22, -0.02));
  // assento (almofada)
  maq.add(rbox(0.44, 0.09, 0.50, 0.035, M.pad, 0, SEAT_TOP - 0.045, 0.0));
  // encosto inclinado + coluna
  const encosto = rbox(0.43, 0.62, 0.095, 0.04, M.pad, 0, 0, 0);
  encosto.position.set(0, SEAT_TOP + 0.33, -0.30);
  encosto.rotation.x = -LEAN;
  maq.add(encosto);
  maq.add(rbox(0.09, 0.80, 0.07, 0.02, M.white, 0, 0.62, -0.40));

  // alças laterais
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(s * 0.27, SEAT_TOP + 0.01, -0.06);
    const b = new THREE.Vector3(s * 0.30, 0.66, 0.0);
    maq.add(between(a, b, 0.014, M.steel));
    const g = cyl(0.019, 0.15, M.pad, 'y');
    g.position.set(s * 0.30, 0.66, 0.07);
    maq.add(g);
    maq.add(between(new THREE.Vector3(s * 0.30, 0.66, 0.0), new THREE.Vector3(s * 0.30, 0.66, 0.07), 0.013, M.steel));
    maq.add(between(new THREE.Vector3(s * 0.12, SEAT_TOP - 0.06, -0.02), a, 0.014, M.steel));
  }

  // torre de pesos (atrás)
  const torre = new THREE.Group();
  torre.position.set(0, 0, -0.78);
  maq.add(torre);
  torre.add(box(0.46, 1.62, 0.03, M.white, 0, 0.84, -0.12));
  torre.add(box(0.03, 1.62, 0.26, M.white, -0.23, 0.84, -0.01));
  torre.add(box(0.03, 1.62, 0.26, M.white, 0.23, 0.84, -0.01));
  torre.add(rbox(0.50, 0.07, 0.34, 0.02, M.gray, 0, 1.68, -0.01));
  for (const x of [-0.12, 0.12]) torre.add(mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.5, 12), M.steel, x, 0.83, 0));
  const placas = [];
  for (let i = 0; i < 12; i++) {
    const pl = rbox(0.36, 0.042, 0.22, 0.008, i % 2 ? M.gray : M.steel, 0, 0.16 + i * 0.05, 0);
    pl.userData.y0 = pl.position.y;
    torre.add(pl);
    placas.push(pl);
  }
  const PLACAS_QUE_SOBEM = 8; // placas acima do pino sobem
  // cabo
  const cabo = mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 8), M.dark);
  maq.add(cabo);

  // alavanca (gira no eixo do joelho)
  const alavanca = new THREE.Group();
  maq.add(alavanca);
  const L_PAD = 0.38;
  for (const s of [-1, 1]) {
    alavanca.add(between(new THREE.Vector3(s * 0.235, 0, 0), new THREE.Vector3(s * 0.235, -L_PAD, 0.10), 0.017, M.white));
    const eixo = cyl(0.04, 0.05, M.gray, 'x');
    eixo.position.set(s * 0.235, 0, 0);
    alavanca.add(eixo);
  }
  const rolo = cyl(0.046, 0.40, M.pad, 'x');
  rolo.position.set(0, -L_PAD, 0.10);
  alavanca.add(rolo);
  const rolo2 = cyl(0.016, 0.50, M.steel, 'x');
  rolo2.position.set(0, -L_PAD, 0.10);
  alavanca.add(rolo2);
  alavanca.add(between(new THREE.Vector3(-0.235, 0, 0), new THREE.Vector3(0.235, 0, 0), 0.02, M.steel));
  const cauda = new THREE.Vector3(0, 0.15, 0);
  alavanca.add(between(new THREE.Vector3(0, 0, 0), cauda, 0.022, M.white));
  // suporte do eixo (parte fixa)
  const suportes = new THREE.Group();
  maq.add(suportes);

  // ---------- pessoa ----------
  const gltf = await new GLTFLoader().loadAsync(urlModelo);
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
  // pose de repouso
  const rest = {};
  for (const n in bones) rest[n] = { p: bones[n].position.clone(), q: bones[n].quaternion.clone() };

  // medidas dos ossos
  const wp = (n, t = new THREE.Vector3()) => bones[n].getWorldPosition(t);
  const dist = (a, b) => wp(a).distanceTo(wp(b));
  const Lthigh = dist('thigh_l', 'calf_l');
  const Lcalf = dist('calf_l', 'foot_l');
  const Lfoot = dist('foot_l', 'ball_l');
  const Lupper = dist('upperarm_l', 'lowerarm_l');
  const Lfore = dist('lowerarm_l', 'hand_l');
  const headRestQ = bones.Head.getWorldQuaternion(new THREE.Quaternion());

  // ---------- quadríceps em vermelho ----------
  if (corpo) marcarQuadriceps(corpo, bones);

  // cabelo (coque) preso ao osso da cabeça
  const cabelo = (await new GLTFLoader().loadAsync(urlCabelo)).scene;
  pessoa.add(cabelo);
  cabelo.updateMatrixWorld(true);
  cabelo.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true; o.frustumCulled = false;
      o.material.color.set(0x5a3a28);
      o.material.side = THREE.DoubleSide;
    }
  });
  bones.Head.attach(cabelo);

  // ---------- pose ----------
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const tq1 = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), tq3 = new THREE.Quaternion();
  function aim(boneName, childName, target) {
    const b = bones[boneName], c = bones[childName];
    b.updateWorldMatrix(true, true);
    const bp = b.getWorldPosition(v(0, 0, 0));
    const cur = c.getWorldPosition(v(0, 0, 0)).sub(bp).normalize();
    const want = target.clone().sub(bp).normalize();
    const dq = tq1.setFromUnitVectors(cur, want);
    const bq = b.getWorldQuaternion(tq2);
    const pq = b.parent.getWorldQuaternion(tq3).invert();
    b.quaternion.copy(pq.multiply(dq.multiply(bq)));
    b.updateWorldMatrix(false, true);
  }
  function ik2(Sp, T, L1, L2, pole) {
    const d0 = T.clone().sub(Sp);
    const d = Math.min(d0.length(), L1 + L2 - 1e-4);
    const dir = d0.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
    const pp = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    return Sp.clone().addScaledVector(dir, a).addScaledVector(pp, h);
  }

  // mão segurando a alça vertical: dedos para a frente, polegar para cima, dedos curvados para dentro
  function segurar(l, xs, dF) {
    aim('hand_' + l, 'middle_01_' + l, wp('hand_' + l).add(dF));
    const h = bones['hand_' + l];
    const hp = wp('hand_' + l);
    const dm = wp('middle_01_' + l).sub(hp).normalize();
    const th = wp('thumb_01_' + l).sub(hp);
    th.addScaledVector(dm, -th.dot(dm)).normalize();
    const up = v(0, 1, 0); up.addScaledVector(dm, -up.dot(dm)).normalize();
    let ang = Math.acos(Math.min(1, Math.max(-1, th.dot(up))));
    if (new THREE.Vector3().crossVectors(th, up).dot(dm) < 0) ang = -ang;
    const rq = new THREE.Quaternion().setFromAxisAngle(dm, ang);
    const bq = h.getWorldQuaternion(new THREE.Quaternion());
    const pq = h.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    h.quaternion.copy(pq.multiply(rq.multiply(bq)));
    h.updateWorldMatrix(false, true);
    const dm2 = wp('middle_01_' + l).sub(wp('hand_' + l)).normalize();
    for (const f of ['index', 'middle', 'ring', 'pinky']) {
      const nomes = [f + '_01_' + l, f + '_02_' + l, f + '_03_' + l, f + '_04_leaf_' + l];
      [60, 130, 190].forEach((deg, i) => {
        const d = dm2.clone().applyAxisAngle(v(0, 1, 0), -xs * deg * DEG);
        aim(nomes[i], nomes[i + 1], wp(nomes[i]).add(d));
      });
    }
  }

  function ease(t) { return t * t * (3 - 2 * t); }
  // u (0..1) do ciclo -> posição p (0..1): sobe, pausa no topo, desce controlado
  function perfil(u) {
    if (u < 0.38) return ease(u / 0.38);
    if (u < 0.50) return 1 - 0.03 * Math.sin(Math.PI * (u - 0.38) / 0.12); // pausa no topo com leve acomodação
    return 1 - ease((u - 0.50) / 0.50);
  }

  function pose(p) {
    for (const n in bones) { bones[n].position.copy(rest[n].p); bones[n].quaternion.copy(rest[n].q); }
    pessoa.updateMatrixWorld(true);
    const a = A_MIN + (A_MAX - A_MIN) * p;

    // pelve e tronco
    const hip = v(0, HIP_Y, -0.03);
    bones.pelvis.position.copy(bones.root.worldToLocal(hip.clone()));
    bones.root.updateWorldMatrix(false, true);
    aim('pelvis', 'spine_03', bones.pelvis.getWorldPosition(v(0, 0, 0)).add(v(0, Math.cos(LEAN), -Math.sin(LEAN))));
    // cabeça olhando para frente
    const pq = bones.Head.parent.getWorldQuaternion(tq1).invert();
    const pitch = new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), 3 * DEG);
    bones.Head.quaternion.copy(pq.multiply(pitch.multiply(headRestQ)));
    pessoa.updateMatrixWorld(true);

    const kneeY = [];
    for (const s of [-1, 1]) {
      const l = s < 0 ? 'r' : 'l'; // osso 'l' fica em +x
      const hipP = wp('thigh_' + l);
      const dir = v(s * -0 + (l === 'l' ? 1 : -1) * 0.10, 0.04, 1).normalize();
      const knee = hipP.clone().addScaledVector(dir, Lthigh);
      aim('thigh_' + l, 'calf_' + l, knee);
      const ankle = knee.clone().add(v(0, -Math.cos(a), Math.sin(a)).multiplyScalar(Lcalf));
      aim('calf_' + l, 'foot_' + l, ankle);
      const fd = v(0, Math.sin(a), Math.cos(a)).add(v(0, -Math.cos(a), Math.sin(a)).multiplyScalar(0.2)).normalize();
      aim('foot_' + l, 'ball_' + l, ankle.clone().addScaledVector(fd, Lfoot));
      kneeY.push(knee);
      // braços
      const sh = wp('upperarm_' + l);
      const xs = l === 'l' ? 1 : -1;
      const G = v(xs * 0.30, 0.66, 0.07);
      const dF = v(0, -0.2, 1).normalize();
      const alvo = G.clone().addScaledVector(dF, -0.095).add(v(xs * 0.035, 0, 0));
      const elb = ik2(sh, alvo, Lupper, Lfore, v(xs * 0.35, -0.8, -0.5));
      aim('upperarm_' + l, 'lowerarm_' + l, elb);
      aim('lowerarm_' + l, 'hand_' + l, alvo);
      segurar(l, xs, dF);
    }
    pessoa.updateMatrixWorld(true);

    // máquina acompanha: eixo no joelho
    const kneeC = kneeY[0].clone().lerp(kneeY[1], 0.5);
    alavanca.position.copy(kneeC);
    alavanca.rotation.x = -a;
    // cabo da cauda até a placa de cima do pino
    alavanca.updateMatrixWorld(true);
    const ponta = alavanca.localToWorld(cauda.clone());
    const alvoCabo = v(0, 0.16 + 4 * 0.05 + 0.1 + 0.12 * p, -0.78);
    const dirC = alvoCabo.clone().sub(ponta);
    cabo.position.copy(ponta).addScaledVector(dirC, 0.5);
    cabo.scale.set(1, dirC.length(), 1);
    cabo.quaternion.setFromUnitVectors(v(0, 1, 0), dirC.normalize());
    // placas
    placas.forEach((pl, i) => { pl.position.y = pl.userData.y0 + (i >= 12 - PLACAS_QUE_SOBEM ? 0.12 * p : 0); });
    // suportes fixos do eixo
    suportes.clear();
    for (const s of [-1, 1]) {
      const c = kneeC.clone(); c.x = s * 0.235;
      suportes.add(between(c.clone().add(v(0, 0, -0.01)), v(s * 0.235, 0.26, -0.02), 0.035, M.white));
      suportes.add(between(v(s * 0.235, 0.26, -0.02), v(s * 0.06, 0.2, -0.02), 0.03, M.white));
    }
  }

  return { scene, pessoa, bones, pose, perfil, maq, A_MIN, A_MAX };
}

function marcarQuadriceps(corpo, bones) {
  const geo = corpo.geometry;
  const n = geo.attributes.position.count;
  const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = corpo.skeleton.bones.map((b) => b.name);
  const coxas = new Set([nomes.indexOf('thigh_l'), nomes.indexOf('thigh_r')]);
  const q = new Float32Array(n);
  const topo = new Float32Array(n), perna = new Float32Array(n);
  const idx = (...ns) => new Set(ns.map((x) => nomes.indexOf(x)));
  const iTorso = idx('spine_01', 'spine_02', 'spine_03');
  const iClav = idx('clavicle_l', 'clavicle_r');
  const iPerna = idx('pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r');
  const waistY = bones.spine_01.getWorldPosition(new THREE.Vector3()).y;
  const neckY = bones.neck_01.getWorldPosition(new THREE.Vector3()).y;
  const nm = new THREE.Matrix3().getNormalMatrix(corpo.matrixWorld);
  const nor = new THREE.Vector3();
  const wpos = new THREE.Vector3();
  const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const kneeY = bones.calf_l.getWorldPosition(new THREE.Vector3()).y;
  const hipY = bones.thigh_l.getWorldPosition(new THREE.Vector3()).y;
  for (let i = 0; i < n; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (coxas.has(sk.getComponent(i, k))) w += sw.getComponent(i, k);
    nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
    corpo.getVertexPosition(i, wpos).applyMatrix4(corpo.matrixWorld);
    // frente da coxa: normal para +Z (frente do modelo), entre o quadril e o joelho
    const frente = sstep(0.05, 0.6, nor.z);
    const altura = sstep(hipY - 0.03, hipY - 0.10, wpos.y) * sstep(kneeY - 0.04, kneeY + 0.04, wpos.y);
    q[i] = sstep(0.12, 0.55, w) * frente * altura;
    // roupa de academia: regata até a cintura e bermuda/legging até o joelho (pintadas no corpo)
    let wt = 0, wl = 0;
    for (let k = 0; k < 4; k++) {
      const j = sk.getComponent(i, k), pw = sw.getComponent(i, k);
      if (iTorso.has(j)) wt += pw;
      if (iClav.has(j) && Math.abs(wpos.x) < 0.13) wt += pw;
      if (iPerna.has(j)) wl += pw;
    }
    topo[i] = sstep(0.3, 0.7, wt) * sstep(waistY - 0.01, waistY + 0.01, wpos.y) * (1 - sstep(neckY - 0.01, neckY + 0.02, wpos.y));
    perna[i] = sstep(0.3, 0.7, wl) * sstep(kneeY - 0.01, kneeY + 0.02, wpos.y) * (1 - sstep(waistY + 0.0, waistY + 0.03, wpos.y));
  }
  geo.setAttribute('topo', new THREE.BufferAttribute(topo, 1));
  geo.setAttribute('perna', new THREE.BufferAttribute(perna, 1));
  const cTopo = new THREE.Color(0x3d4148), cPerna = new THREE.Color(0x191a1d);
  geo.setAttribute('quad', new THREE.BufferAttribute(q, 1));
  const mat = corpo.material;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float quad;\nattribute float topo;\nattribute float perna;\nvarying float vQuad;\nvarying float vTopo;\nvarying float vPerna;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvQuad = quad; vTopo = topo; vPerna = perna;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vQuad;\nvarying float vTopo;\nvarying float vPerna;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${cTopo.r}, ${cTopo.g}, ${cTopo.b}), smoothstep(0.45, 0.55, vTopo));\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${cPerna.r}, ${cPerna.g}, ${cPerna.b}), smoothstep(0.45, 0.55, vPerna));\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.04, 0.05), clamp(vQuad * 0.9, 0.0, 0.9));`);
  };
  mat.needsUpdate = true;
}
