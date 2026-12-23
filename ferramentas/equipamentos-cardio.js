// Cardio (esteira, bicicleta, elíptico, escada, caminhada): ajudas de pose, músculo vermelho do masculino
// e as peças que se repetem. Os exercícios ficam em ferramentas/exercicios/cardio-*.js.
// Convenções (as mesmas do base.js): a pessoa olha para +z, y para cima, osso 'l' fica em +x.
// Inclinação do pé ("pitch") em graus em torno de x: positivo = ponta para baixo.
import { THREE, DEG, M, v, mesh } from './base.js';

export const DUR = 2.4;                       // uma volta do WebP: 24 quadros de 100 ms
export const EX = v(1, 0, 0), EY = v(0, 1, 0);

export const MC = {
  lona: new THREE.MeshStandardMaterial({ color: 0x474c54, roughness: 0.92 }),
  marca: new THREE.MeshStandardMaterial({ color: 0x9aa1ab, roughness: 0.9 }),
  pista: new THREE.MeshStandardMaterial({ color: 0x9ba2ac, roughness: 0.95 }),
  faixa: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
  tela: new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.3, metalness: 0.25 }),
};

export const mod = (a, n) => ((a % n) + n) % n;
export const rotX = (vec, graus) => vec.clone().applyAxisAngle(EX, graus * DEG);
const qX = (graus) => new THREE.Quaternion().setFromAxisAngle(EX, graus * DEG);

// ---------- corpo: repouso e pontos da sola ----------
export function prepararCorpo(b) {
  b.reset();
  const restQ = {}, restP = {};
  for (const n in b.bones) { restQ[n] = b.bones[n].getWorldQuaternion(new THREE.Quaternion()); restP[n] = b.wp(n); }
  let corpo = null, short = null;
  b.pessoa.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (/superhero/i.test(o.name)) corpo = o;
    if (o.name === 'Short') short = o;
  });
  const geo = corpo.geometry, sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = corpo.skeleton.bones.map((x) => x.name);
  const conj = (...ns) => new Set(ns.map((x) => nomes.indexOf(x)));
  const peso = (i, set) => { let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
  const p = v();
  const sola = {};
  for (const l of ['l', 'r']) {
    const pe = conj('foot_' + l, 'ball_' + l, 'ball_leaf_' + l), dedos = conj('ball_' + l, 'ball_leaf_' + l);
    const pontos = [];
    for (let i = 0; i < geo.attributes.position.count; i++) {
      if (peso(i, pe) < 0.6) continue;
      corpo.getVertexPosition(i, p).applyMatrix4(corpo.matrixWorld);
      if (p.y > 0.03) continue;
      pontos.push({ i, p: p.clone(), dedo: peso(i, dedos) > 0.5 });
    }
    const zMin = Math.min(...pontos.map((q) => q.p.z)), zMax = Math.max(...pontos.map((q) => q.p.z));
    sola[l] = { pontos, A: restP['foot_' + l], B: restP['ball_' + l], zMin, zMax, calc: pontos.find((q) => q.p.z === zMin).p };
  }
  return { restQ, restP, corpo, short, sola, L: b.medidas.coxa + b.medidas.canela };
}

// pontos da sola relativos ao tornozelo, com o pé inclinado `pitch` e os dedos dobrados `dedo`
export function solaRel(prep, l, pitch, dedo = 0) {
  const s = prep.sola[l];
  const bola = rotX(s.B.clone().sub(s.A), pitch);
  return s.pontos.map((q) => (q.dedo ? rotX(q.p.clone().sub(s.B), pitch + dedo).add(bola) : rotX(q.p.clone().sub(s.A), pitch)));
}
// altura do tornozelo acima do apoio para o ponto mais baixo da sola encostar nele
export const alturaTornozelo = (prep, l, pitch, dedo = 0) => -Math.min(...solaRel(prep, l, pitch, dedo).map((q) => q.y));

// sola de verdade (já com a pele deformada), para conferir o contato
export const solaMundo = (prep, l) => prep.sola[l].pontos.map((q) => prep.corpo.getVertexPosition(q.i, v()).applyMatrix4(prep.corpo.matrixWorld));
export const distPlano = (pontos, p0, n) => Math.min(...pontos.map((p) => p.clone().sub(p0).dot(n)));

// menor distância (amostrada) entre antebraço/mão e tronco/coxas, para conferir se o braço atravessa o corpo
export function folgaBracos(prep) {
  if (!prep.amostras) {
    const geo = prep.corpo.geometry, sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    const nomes = prep.corpo.skeleton.bones.map((x) => x.name);
    const lista = (re, passo) => {
      const set = new Set(nomes.map((n, i) => (re.test(n) ? i : -1)).filter((i) => i >= 0));
      const r = [];
      for (let i = 0; i < geo.attributes.position.count; i++) {
        let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k);
        if (w > 0.75) r.push(i);
      }
      return r.filter((_, j) => j % passo === 0);
    };
    prep.amostras = { braco: lista(/^(lowerarm|hand|index|middle|ring|pinky|thumb)/, 3), tronco: lista(/^(pelvis|spine|thigh)/, 2) };
  }
  const P = (i) => prep.corpo.getVertexPosition(i, v()).applyMatrix4(prep.corpo.matrixWorld);
  const A = prep.amostras.braco.map(P), B = prep.amostras.tronco.map(P);
  const geo = prep.corpo.geometry, nm = geo.attributes.normal, p0 = geo.attributes.position;
  // normal já deformada do vértice do corpo (para saber se a mão está por fora ou por dentro)
  const normal = (k) => {
    const i = prep.amostras.tronco[k];
    const q = v().fromBufferAttribute(p0, i).addScaledVector(v().fromBufferAttribute(nm, i), 0.01);
    return prep.corpo.applyBoneTransform(i, q).applyMatrix4(prep.corpo.matrixWorld).sub(B[k]).normalize();
  };
  let m = Infinity;
  for (const a of A) {
    let melhor = Infinity, k = 0;
    for (let j = 0; j < B.length; j++) { const d = a.distanceToSquared(B[j]); if (d < melhor) { melhor = d; k = j; } }
    const d = Math.sqrt(melhor);
    const fora = d > 0.04 || a.clone().sub(B[k]).dot(normal(k)) >= 0;
    m = Math.min(m, fora ? d : -d);
  }
  return m;   // positivo = folga; negativo = o braço entrou no corpo
}

// ---------- ossos ----------
export function orientar(b, nome, q) {
  const o = b.bones[nome];
  const pq = o.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  o.quaternion.copy(pq.multiply(q));
  o.updateWorldMatrix(false, true);
}
// gira um osso (e o que vem depois dele) em torno de um eixo do mundo
export function torcer(b, nome, eixo, graus) {
  const q = b.bones[nome].getWorldQuaternion(new THREE.Quaternion());
  orientar(b, nome, new THREE.Quaternion().setFromAxisAngle(eixo, graus * DEG).multiply(q));
}
// pé com inclinação exata (a sola não "rola" de lado); `dedo` dobra só os dedos
export function calcar(b, prep, l, pitch, dedo = 0) {
  orientar(b, 'foot_' + l, qX(pitch).multiply(prep.restQ['foot_' + l]));
  orientar(b, 'ball_' + l, qX(pitch + dedo).multiply(prep.restQ['ball_' + l]));
}
// coloca o MEIO DOS DOIS QUADRIS em `alvo`, com o tronco na direção `tronco` e giro (guinada) da bacia
export function quadril(b, alvo, tronco, giro = 0) {
  b.pelve(alvo);
  b.aim('pelvis', 'spine_03', b.wp('pelvis').add(tronco));
  if (giro) torcer(b, 'pelvis', EY, giro);
  const meio = b.wp('thigh_l').add(b.wp('thigh_r')).multiplyScalar(0.5);
  b.pelve(b.wp('pelvis').add(alvo.clone().sub(meio)));
}

// mão: mesma orientação do b.segurar, com os dedos dobrados do tanto pedido
export function mao(b, l, { dedos, polegar, eixo, giro, curva = [35, 80, 110] }) {
  b.segurar(l, { dedos, polegar, eixo, giro });
  const dm = b.wp('middle_01_' + l).sub(b.wp('hand_' + l)).normalize();
  for (const f of ['index', 'middle', 'ring', 'pinky']) {
    const n = [f + '_01_' + l, f + '_02_' + l, f + '_03_' + l, f + '_04_leaf_' + l];
    curva.forEach((deg, i) => b.aim(n[i], n[i + 1], b.wp(n[i]).add(dm.clone().applyAxisAngle(eixo, giro * deg * DEG))));
  }
}
// braço solto no balanço: flex = quanto o braço vai para a frente (graus), cot = dobra do cotovelo,
// juntar = 0..1 aproxima o polegar do indicador (0 = polegar aberto)
export function bracoSolto(b, l, { flex, cot, abd = 8, dentro = 0, curva, juntar = 0 }) {
  const s = l === 'l' ? 1 : -1;
  const ombro = b.wp('upperarm_' + l);
  const f = flex * DEG, a = abd * DEG, t = (flex + cot) * DEG;
  b.aim('upperarm_' + l, 'lowerarm_' + l, ombro.add(v(s * Math.sin(a), -Math.cos(f) * Math.cos(a), Math.sin(f) * Math.cos(a))));
  const dF = v(-s * dentro, -Math.cos(t), Math.sin(t)).normalize();
  b.aim('lowerarm_' + l, 'hand_' + l, b.wp('lowerarm_' + l).add(dF));
  const polegar = v(0, Math.sin(t), Math.cos(t)).normalize();
  mao(b, l, { dedos: dF, polegar, eixo: polegar, giro: -s, curva });
  if (!juntar) return;
  const n = ['thumb_01_', 'thumb_02_', 'thumb_03_', 'thumb_04_leaf_'].map((x) => x + l);
  for (let i = 0; i < 3; i++) {
    const d = b.wp(n[i + 1]).sub(b.wp(n[i])).normalize();
    b.aim(n[i], n[i + 1], b.wp(n[i]).add(d.lerp(dF, juntar).normalize()));
  }
}

export const flexaoJoelho = (b, l) => {
  const k = b.wp('calf_' + l);
  return 180 - b.wp('thigh_' + l).sub(k).angleTo(b.wp('foot_' + l).sub(k)) / DEG;
};

// ---------- curvas ----------
// Hermite por trechos; `chaves` = [{t, <campo>...}], tangentes: as dadas em `m<campo>` ou Catmull-Rom
export function hermite(chaves, t, campo) {
  let i = 0;
  while (i < chaves.length - 2 && t > chaves[i + 1].t) i++;
  const tang = (j) => {
    const c = chaves[j];
    if (c['m' + campo] !== undefined) return c['m' + campo];
    const a = chaves[Math.max(j - 1, 0)], z = chaves[Math.min(j + 1, chaves.length - 1)];
    return (z[campo] - a[campo]) / (z.t - a.t);
  };
  const a = chaves[i], z = chaves[i + 1], h = z.t - a.t, s = (t - a.t) / h, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * a[campo] + (s3 - 2 * s2 + s) * h * tang(i) + (-2 * s3 + 3 * s2) * z[campo] + (s3 - s2) * h * tang(i + 1);
}

// ---------- passada (esteira e caminhada) ----------
// f = fase do ciclo daquele pé (0 = o pé toca o chão). Devolve {y, z} do tornozelo, pitch e dobra dos dedos.
// No apoio o pé vai para trás exatamente na velocidade do chão (`vel`), pivotando no calcanhar
// (ponta para cima) ou na bola do pé (calcanhar para cima): por isso não patina.
//  cfg: T (s por ciclo), apoio (fração do ciclo no chão), vel, chao (y), zBola0 (z da bola do pé no toque),
//       pitchApoio [[f, graus]], ar [[f, z relativo ao quadril, altura do tornozelo, pitch]], hz, k (escala da perna)
export function passada(prep, l, cfg) {
  const { T, apoio, vel, chao, zBola0, pitchApoio, ar, hz, k } = cfg;
  const s = prep.sola[l];
  const tab = pitchApoio.map(([t, p]) => ({ t, p }));
  const noApoio = (f) => {
    const pitch = hermite(tab, f, 'p');
    const dedo = -Math.min(Math.max(pitch, 0), 40);
    const zb = zBola0 - vel * T * f;
    const z = pitch < 0
      ? zb - (s.B.z - s.calc.z) - rotX(s.calc.clone().sub(s.A), pitch).z
      : zb - rotX(s.B.clone().sub(s.A), pitch).z;
    return { y: chao + alturaTornozelo(prep, l, pitch, dedo), z, pitch, dedo };
  };
  const fim = noApoio(apoio), ini = noApoio(0), e = 1e-3, antes = noApoio(apoio - e);
  const chaves = [
    { t: apoio, ...fim, mz: -vel * T, my: (fim.y - antes.y) / e },
    ...ar.map(([t, z, y, pitch]) => ({ t, z: hz + z * k, y: chao + y * k, pitch })),
    { t: 1, ...ini, mz: -vel * T, my: -0.15 },
  ];
  return (f) => {
    f = mod(f, 1);
    if (f <= apoio) return noApoio(f);
    const q = { z: hermite(chaves, f, 'z'), y: hermite(chaves, f, 'y'), pitch: hermite(chaves, f, 'pitch') };
    q.dedo = fim.dedo * Math.max(0, 1 - (f - apoio) / 0.1);
    q.y = Math.max(q.y, chao + alturaTornozelo(prep, l, q.pitch, q.dedo)); // nunca afunda no chão
    return q;
  };
}

// marcas que correm para trás numa lona/pista. `itens` = [{dz, x, w, d}] repetidos a cada `passo`.
// A cada volta do WebP o desenho anda um número inteiro de passos, então o loop fecha sem salto.
export function marcas(pai, { zMin, zMax, passo, itens, y, mat }) {
  const n = Math.ceil((zMax - zMin) / passo - 1e-6);
  const lista = [];
  for (let i = 0; i < n; i++) {
    for (const it of itens) {
      const m = mesh(new THREE.BoxGeometry(it.w, 0.003, it.d), mat, it.x || 0, y, 0);
      m.castShadow = false;
      pai.add(m);
      lista.push({ m, z0: i * passo + (it.dz || 0), meia: it.d / 2 });
    }
  }
  return (andou) => {
    for (const q of lista) {
      const z = zMin + mod(q.z0 - andou, n * passo);
      q.m.visible = z - q.meia >= zMin - 1e-6 && z + q.meia <= zMax + 1e-6;
      q.m.position.z = z;
    }
  };
}

// cilindro arredondado ao longo de uma lista de pontos (tubo de máquina)
export function tubo(pontos, r, mat) {
  const g = new THREE.Group();
  for (let i = 0; i < pontos.length; i++) {
    g.add(mesh(new THREE.SphereGeometry(r, 16, 12), mat, pontos[i].x, pontos[i].y, pontos[i].z));
    if (!i) continue;
    const a = pontos[i - 1], b = pontos[i], d = b.clone().sub(a);
    const c = mesh(new THREE.CylinderGeometry(r, r, d.length(), 16), mat);
    c.position.copy(a).addScaledVector(d, 0.5);
    c.quaternion.setFromUnitVectors(EY, d.normalize());
    g.add(c);
  }
  return g;
}

// ---------- músculo vermelho do personagem masculino ----------
// O short é uma casca 3D por cima da coxa: o vermelho vai também nele (como no leg press masculino).
// Regiões medidas ao longo dos ossos, então não pegam o joelho.
const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
export function pintarMasc(b, prep, lista) {
  b.reset();
  const { corpo, short } = prep;
  const nomes = corpo.skeleton.bones.map((x) => x.name);
  const conj = (...ns) => new Set(ns.map((x) => nomes.indexOf(x)));
  const coxas = conj('thigh_l', 'thigh_r'), bacia = conj('pelvis', 'thigh_l', 'thigh_r'), canelas = conj('calf_l', 'calf_r', 'thigh_l', 'thigh_r');
  const eixo = (de, para) => { const a = b.wp(de), c = b.wp(para); return { a, d: c.clone().sub(a), n2: c.distanceToSquared(a) }; };
  const E = { l: [eixo('thigh_l', 'calf_l'), eixo('calf_l', 'foot_l')], r: [eixo('thigh_r', 'calf_r'), eixo('calf_r', 'foot_r')] };
  const hipY = b.wp('thigh_l').y;
  for (const malha of [corpo, short].filter(Boolean)) {
    const geo = malha.geometry, n = geo.attributes.position.count;
    const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    const peso = (i, set) => { let w = 0; for (let k = 0; k < 4; k++) if (set.has(sk.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
    const nm = new THREE.Matrix3().getNormalMatrix(malha.matrixWorld);
    const nor = v(), p = v();
    const q = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      nor.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(nm).normalize();
      malha.getVertexPosition(i, p).applyMatrix4(malha.matrixWorld);
      const [cx, cn] = E[p.x >= 0 ? 'l' : 'r'];
      const t = p.clone().sub(cx.a).dot(cx.d) / cx.n2;   // 0 = quadril, 1 = joelho
      const u = p.clone().sub(cn.a).dot(cn.d) / cn.n2;   // 0 = joelho, 1 = tornozelo
      const R = {
        quadriceps: () => sstep(0.1, 0.5, peso(i, coxas)) * sstep(0.0, 0.35, nor.z) * sstep(0.05, 0.16, t) * sstep(0.90, 0.76, t),
        gluteo: () => sstep(0.3, 0.8, peso(i, bacia)) * sstep(0.1, -0.3, nor.z) * sstep(hipY - 0.22, hipY - 0.12, p.y) * sstep(hipY + 0.10, hipY + 0.03, p.y) * sstep(0.27, 0.21, Math.abs(p.x)),
        panturrilha: () => sstep(0.3, 0.8, peso(i, canelas)) * sstep(0.1, -0.4, nor.z) * sstep(0.02, 0.14, u) * sstep(0.74, 0.56, u),
      };
      q[i] = Math.max(...lista.map((nome) => R[nome]()));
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
}

// posição da câmera a partir de alvo, distância, azimute (0 = de frente, 90 = lado +x) e elevação
export const camera = (alvo, dist, az, el, fov = 30) => ({
  pos: [alvo[0] + dist * Math.cos(el * DEG) * Math.sin(az * DEG), alvo[1] + dist * Math.sin(el * DEG), alvo[2] + dist * Math.cos(el * DEG) * Math.cos(az * DEG)],
  alvo, fov,
});
export { M };

// ---------- mão segurando uma empunhadura redonda ----------
const DEDOS = ['index', 'middle', 'ring', 'pinky'];
// medidas da mão (em repouso): comprimento da palma, lado da palma e espessuras
function medirMao(b, prep, l) {
  b.reset();
  const h = b.wp('hand_' + l), m = b.wp('middle_01_' + l);
  const sinal = (() => {                       // para que lado aponta a palma no produto indicador x mínimo
    const n = b.wp('index_01_' + l).sub(h).cross(b.wp('pinky_01_' + l).sub(h));
    return n.dot(b.wp('thumb_01_' + l).sub(h)) >= 0 ? 1 : -1;
  })();
  const f = m.clone().sub(h).normalize();
  const n = b.wp('index_01_' + l).sub(h).cross(b.wp('pinky_01_' + l).sub(h)).multiplyScalar(sinal);
  n.addScaledVector(f, -n.dot(f)).normalize();
  const geo = prep.corpo.geometry, sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nomes = prep.corpo.skeleton.bones.map((x) => x.name);
  const peso = (i, nome) => { let w = 0; const j = nomes.indexOf(nome); for (let k = 0; k < 4; k++) if (sk.getComponent(i, k) === j) w += sw.getComponent(i, k); return w; };
  const meio = h.clone().lerp(m, 0.7), a2 = b.wp('middle_02_' + l), a3 = b.wp('middle_03_' + l), eixo2 = a3.clone().sub(a2).normalize();
  let palma = 0.01; const raios = [];
  const p = v();
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const wm = peso(i, 'hand_' + l), wd = peso(i, 'middle_02_' + l);
    if (wm < 0.4 && wd < 0.7) continue;
    prep.corpo.getVertexPosition(i, p).applyMatrix4(prep.corpo.matrixWorld);
    const d = p.clone().sub(meio);
    if (wm >= 0.4 && Math.abs(d.dot(f)) < 0.014 && d.clone().addScaledVector(n, -d.dot(n)).length() < 0.02) palma = Math.max(palma, d.dot(n));
    if (wd >= 0.7) { const r = p.clone().sub(a2); r.addScaledVector(eixo2, -r.dot(eixo2)); raios.push(r.length()); }
  }
  raios.sort((x, y) => x - y);
  return { sinal, Lh: h.distanceTo(m), palma, dedo: raios[Math.floor(raios.length / 2)] || 0.009 };
}

// põe o braço e a mão `l` segurando a empunhadura: a palma encosta nela, o punho fica reto e os dedos e o
// polegar dão a volta. centro = ponto do eixo no meio da mão; eixo = direção da empunhadura; raio;
// palmaPara = para onde a palma olha (aproximado); polo = para onde dobra o cotovelo; dir0 = direção inicial da mão.
export function empunhar(b, prep, l, { centro, eixo, raio, palmaPara, polo, dir0, reto = 1 }) {
  if (!prep.maos) prep.maos = {};
  const med = prep.maos[l];
  if (!med) throw new Error('chame prepararMaos antes de empunhar');
  const a = eixo.clone().normalize();
  const perp = (x) => x.clone().addScaledVector(a, -x.dot(a));
  let d = dir0.clone().normalize(), n, punho;
  const braco0 = [b.bones['upperarm_' + l].quaternion.clone(), b.bones['lowerarm_' + l].quaternion.clone()];
  for (let i = 0; i < 5; i++) {
    n = a.clone().cross(perp(d)).normalize();
    n.addScaledVector(d, -n.dot(d)).normalize();
    if (n.dot(palmaPara) < 0) n.negate();
    const no = centro.clone().addScaledVector(n, -(raio + med.palma)).addScaledVector(d, 0.012);   // nós dos dedos
    punho = no.addScaledVector(d, -med.Lh);
    b.bones['upperarm_' + l].quaternion.copy(braco0[0]);
    b.bones['lowerarm_' + l].quaternion.copy(braco0[1]);
    b.bones['upperarm_' + l].updateWorldMatrix(true, true);
    b.braco(l, punho, polo);
    const ante = b.wp('hand_' + l).sub(b.wp('lowerarm_' + l)).normalize();
    d = d.lerp(dir0.clone().normalize().lerp(ante, reto).normalize(), 0.7).normalize();
  }
  n = a.clone().cross(perp(d)).normalize();
  n.addScaledVector(d, -n.dot(d)).normalize();
  if (n.dot(palmaPara) < 0) n.negate();

  // gira a mão: nós dos dedos na direção `d`, palma para `n` (metade do giro fica no antebraço, para não torcer o punho)
  const atual = () => {
    const h = b.wp('hand_' + l);
    const f = b.wp('middle_01_' + l).sub(h).normalize();
    const m = b.wp('index_01_' + l).sub(h).cross(b.wp('pinky_01_' + l).sub(h)).multiplyScalar(med.sinal);
    m.addScaledVector(f, -m.dot(f)).normalize();
    return { f, m };
  };
  let c = atual();
  const q0 = new THREE.Quaternion().setFromUnitVectors(c.f, d);
  const m1 = c.m.clone().applyQuaternion(q0);
  const giro = Math.atan2(m1.clone().cross(n).dot(d), m1.dot(n));
  torcer(b, 'lowerarm_' + l, b.wp('hand_' + l).sub(b.wp('lowerarm_' + l)).normalize(), (giro / DEG) * 0.55);
  c = atual();
  const base = (f, m) => new THREE.Matrix4().makeBasis(f, m, f.clone().cross(m));
  const qd = new THREE.Quaternion().setFromRotationMatrix(base(d, n).multiply(base(c.f, c.m).transpose()));
  orientar(b, 'hand_' + l, qd.multiply(b.bones['hand_' + l].getWorldQuaternion(new THREE.Quaternion())));

  // dedos em volta da empunhadura
  const volta = n.clone().negate().cross(d).dot(a) >= 0 ? 1 : -1;
  const enrolar = (nomes, rw, sentido, limite) => {
    for (let i = 0; i < 3; i++) {
      const j = b.wp(nomes[i]), L = j.distanceTo(b.wp(nomes[i + 1]));
      const rel = j.clone().sub(centro), alt = rel.dot(a);
      const radial = rel.addScaledVector(a, -alt), r = radial.length();
      const e1 = radial.normalize(), e2 = a.clone().cross(e1);
      const cos = Math.max(-1, Math.min(1, (r * r + rw * rw - L * L) / (2 * r * rw)));
      const delta = Math.min(Math.acos(cos), limite[i] * DEG) * sentido;
      const alvo = centro.clone().addScaledVector(a, alt).addScaledVector(e1, rw * Math.cos(delta)).addScaledVector(e2, rw * Math.sin(delta));
      b.aim(nomes[i], nomes[i + 1], alvo);
    }
  };
  for (const f of DEDOS) enrolar([f + '_01_' + l, f + '_02_' + l, f + '_03_' + l, f + '_04_leaf_' + l], raio + med.dedo * 0.8, volta, [110, 95, 80]);
  enrolar(['thumb_01_' + l, 'thumb_02_' + l, 'thumb_03_' + l, 'thumb_04_leaf_' + l], raio + med.dedo, -volta, [70, 80, 75]);
  return { punho, d, n };
}
export function prepararMaos(b, prep) {
  prep.maos = { l: medirMao(b, prep, 'l'), r: medirMao(b, prep, 'r') };
  b.reset();
  return prep.maos;
}
