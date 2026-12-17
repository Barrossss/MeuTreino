// Agachamento na máquina hack (personagem masculino). Quadríceps e glúteos.
// Carro com encosto e almofadas nos ombros desliza em trilhos a 45°; o corpo fica deitado no encosto (paralelo aos trilhos).
// Os pés ficam fixos numa plataforma inclinada (largura do quadril). Desce até a coxa ficar quase paralela à plataforma
// e sobe sem esticar o joelho por completo. Anilhas nos pinos do carro: sobem e descem junto com o corpo.
import { THREE, DEG, M, v, rbox, box, cyl, between, lerp } from '../base.js';
import { ease } from '../base.js';
import { agarrarM } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const C45 = Math.SQRT1_2;
const T = v(0, C45, -C45);           // ao longo dos trilhos e do tronco (para cima e para trás)
const N = v(0, C45, C45);            // sai do encosto em direção ao corpo
const X = v(1, 0, 0);
const TH = 18 * DEG;                 // inclinação da plataforma dos pés (sobe para a frente)
const RX = 0.37;                     // x dos trilhos
const orient = (o, x, y, z) => o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));

export default {
  id: 'agachamento-hack',
  titulo: 'Agachamento na máquina hack',
  musculos: ['quadriceps', 'gluteo'],
  personagem: personagemMasc,
  camera: { pos: [3.3, 1.9, 2.3], alvo: [0.0, 0.82, -0.28], fov: 33 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.9, [0, 0.6, -0.3]);
    const { coxa, canela, tornozeloY: Ay, bolaY } = medidas;

    // o short cobre a coxa: pinta de vermelho também a casca do short (frente = quadríceps, trás = glúteo)
    b.reset();
    b.pessoa.traverse((o) => {
      if (!(o.isSkinnedMesh && o.name === 'Short')) return;
      const g = o.geometry, n = g.attributes.position.count, q = new Float32Array(n);
      const ss = (a, c, x) => { const t = Math.min(Math.max((x - a) / (c - a), 0), 1); return t * t * (3 - 2 * t); };
      const hipY = wp('thigh_l').y, pv = new THREE.Vector3(), nv = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        pv.fromBufferAttribute(g.attributes.position, i); nv.fromBufferAttribute(g.attributes.normal, i);
        const quad = ss(0.05, 0.6, nv.z) * ss(hipY - 0.03, hipY - 0.10, pv.y);
        const glut = ss(0.15, -0.35, nv.z) * ss(hipY - 0.20, hipY - 0.10, pv.y) * ss(hipY + 0.09, hipY + 0.02, pv.y) * ss(0.26, 0.20, Math.abs(pv.x));
        q[i] = Math.max(quad, glut);
      }
      g.setAttribute('quad', new THREE.BufferAttribute(q, 1));
      o.material.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float quad;\nvarying float vQuad;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQuad = quad;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vQuad;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.04, 0.05), clamp(vQuad * 0.9, 0.0, 0.9));');
      };
      o.material.needsUpdate = true;
    });

    // ---------- geometria da pose (plano z-y) ----------
    const S = { z: 0.02, y: 0.30 };                                  // ponto da plataforma sob o tornozelo
    const f2 = [Math.cos(TH), Math.sin(TH)], n2 = [-Math.sin(TH), Math.cos(TH)];
    const A = v(0, S.y + n2[1] * Ay, S.z + n2[0] * Ay);               // tornozelo (x depois)
    const Dtopo = 0.87;                                               // quadril-tornozelo no alto: joelho quase reto, sem travar
    const LEG = 24 * DEG;
    const Htopo = A.clone().add(v(0, Dtopo * Math.cos(LEG), -Dtopo * Math.sin(LEG)));
    const kneeAng = 96 * DEG;                                         // joelho embaixo
    const Dfundo = Math.sqrt(coxa * coxa + canela * canela - 2 * coxa * canela * Math.cos(kneeAng));
    // acha s (descida ao longo de -T) em que |Htopo - s*T - A| = Dfundo
    const w = Htopo.clone().sub(A);
    const bq = -2 * w.dot(T), cq = w.lengthSq() - Dfundo * Dfundo;
    const SMAX = (-bq - Math.sqrt(bq * bq - 4 * cq)) / 2;             // menor raiz positiva
    const Hq = (s) => Htopo.clone().addScaledVector(T, -s);            // centro do quadril (entre as articulações) em função da descida

    // deslocamento do centro dos quadris em relação ao osso da pelve (rígido): mede uma vez
    b.reset(); b.pelve(v(0, 0.949, -0.043)); aim('pelvis', 'spine_03', wp('pelvis').add(T));
    const hipOff = wp('thigh_l').add(wp('thigh_r')).multiplyScalar(0.5).sub(wp('pelvis'));
    const bf = (H, x, t, n) => H.clone().addScaledVector(X, x).addScaledVector(T, t).addScaledVector(N, n);

    // ---------- máquina fixa ----------
    const maq = new THREE.Group(); scene.add(maq);
    const ZB0 = -1.75, ZB1 = 0.72;
    for (const s of [-1, 1]) maq.add(box(0.07, 0.06, ZB1 - ZB0, M.gray, s * RX, 0.03, (ZB0 + ZB1) / 2));
    maq.add(box(0.86, 0.06, 0.10, M.gray, 0, 0.03, ZB1 - 0.05));
    maq.add(box(0.86, 0.06, 0.10, M.gray, 0, 0.03, ZB0 + 0.05));
    maq.add(box(0.86, 0.06, 0.10, M.gray, 0, 0.03, -0.30));
    // trilhos (paralelos ao tronco), de abaixo do ponto mais baixo até acima da cabeça
    const rail0 = (x) => bf(Htopo, 0, 0, -0.40).setX(x);
    const tBaixo = -SMAX - 0.22, tAlto = 1.12;
    const trilho = (x, t) => rail0(x).addScaledVector(T, t);
    for (const s of [-1, 1]) {
      const x = s * RX, a = trilho(x, tBaixo), c = trilho(x, tAlto);
      maq.add(between(a, c, 0.026, M.steel));
      maq.add(between(v(x, 0.05, a.z - 0.0), a, 0.034, M.white));                              // coluna da ponta de baixo
      maq.add(between(c, v(x, 0.05, ZB0 + 0.1), 0.03, M.white));                               // escora traseira
      const m = trilho(x, (tBaixo + tAlto) * 0.45);
      maq.add(between(v(x, 0.05, m.z - 0.55), m, 0.024, M.white));                             // escora do meio
      // batente de baixo (amortecedor)
      const bat = cyl(0.04, 0.05, M.pad, 'y'); const pb = trilho(x, -SMAX - 0.045 + 0.0); bat.position.copy(pb); orient(bat, X, T, N); maq.add(bat);
    }
    maq.add(between(trilho(-RX, tAlto), trilho(RX, tAlto), 0.026, M.white));                   // travessa do topo
    maq.add(between(trilho(-RX, tBaixo + 0.02), trilho(RX, tBaixo + 0.02), 0.026, M.white));
    // plataforma dos pés
    const plat = new THREE.Group();
    const fdir = v(0, f2[1], f2[0]), ndir = v(0, n2[1], n2[0]);
    orient(plat, X, ndir, fdir);       // y = normal, z = ao longo da plataforma (sobe para a frente)
    const centroP = v(0, S.y, S.z).addScaledVector(fdir, 0.09).addScaledVector(ndir, -0.025);
    plat.position.copy(centroP);
    plat.add(rbox(0.74, 0.045, 0.52, 0.02, M.steel, 0, 0, 0));
    plat.add(rbox(0.74, 0.04, 0.05, 0.015, M.gray, 0, 0.022, -0.25));
    plat.add(rbox(0.74, 0.04, 0.05, 0.015, M.gray, 0, 0.022, 0.25));
    scene.add(plat);
    for (const s of [-1, 1]) {                                                                   // pernas da plataforma
      for (const pz of [-0.18, 0.26]) {
        const top = v(0, S.y, S.z).addScaledVector(fdir, pz).addScaledVector(ndir, -0.045);
        maq.add(between(v(s * 0.31, 0.05, top.z), top.clone().setX(s * 0.31), 0.022, M.white));
      }
    }

    // ---------- carro (move com o corpo) ----------
    const car = new THREE.Group(); scene.add(car);
    // peças definidas em coordenadas do carro: origem = centro do quadril, eixos X, T (y), N (z)
    const Cb = new THREE.Group(); car.add(Cb);
    const enc = rbox(0.44, 1.02, 0.09, 0.04, M.pad, 0, 0.40, -0.17); Cb.add(enc);                 // encosto
    Cb.add(rbox(0.28, 0.20, 0.07, 0.03, M.pad, 0, 0.84, -0.115));                                  // apoio da cabeça (um pouco mais alto)
    Cb.add(rbox(0.38, 0.22, 0.07, 0.03, M.pad, 0, -0.02, -0.125));                                 // apoio extra na pelve
    for (const s of [-1, 1]) {
      const x = s * 0.20;
      Cb.add(box(0.045, 1.12, 0.045, M.white, x, 0.42, -0.255));                                    // barras do carro atrás do encosto
      // almofadas dos ombros: sobre o trapézio, ao lado do pescoço
      Cb.add(rbox(0.13, 0.07, 0.15, 0.03, M.pad, s * 0.18, 0.585, -0.06));
      Cb.add(box(0.035, 0.10, 0.20, M.white, s * 0.21, 0.63, -0.15));                              // haste da almofada
      // pinos das anilhas, braço e corredor no trilho
      Cb.add(box(0.045, 0.05, 0.26, M.white, s * 0.28, -0.10, -0.31));
      for (const tt of [0.05, 0.78]) {                                                              // corredores (blocos) nos trilhos
        Cb.add(rbox(0.07, 0.11, 0.14, 0.02, M.white, s * RX, tt, -0.40));
        Cb.add(box(Math.abs(s * RX - x) + 0.0, 0.04, 0.04, M.white, s * (RX + x / s * 0.0 + 0) - (s * (RX - 0.20) / 2), tt, -0.34));
      }
      // empunhadura lateral
      Cb.add(between(v(s * 0.20, -0.02, -0.20), v(s * 0.30, -0.02, -0.15), 0.014, M.steel));
      const grip = cyl(0.0175, 0.12, M.pad, 'z'); grip.position.set(s * 0.30, -0.02, -0.04); Cb.add(grip);
      Cb.add(between(v(s * 0.30, -0.02, -0.15), v(s * 0.30, -0.02, -0.10), 0.014, M.steel));
      // anilhas
      const horn = cyl(0.026, 0.40, M.steel, 'x'); horn.position.set(s * 0.50, -0.10, -0.31); Cb.add(horn);
      for (let i = 0; i < 2; i++) {
        const d = cyl(0.19 - i * 0.02, 0.04, M.dark, 'x'); d.position.set(s * (0.40 + i * 0.05), -0.10, -0.31); Cb.add(d);
        const aro = cyl(0.045, 0.043, M.gray, 'x'); aro.position.copy(d.position); Cb.add(aro);
      }
    }
    Cb.add(box(0.40, 0.04, 0.04, M.white, 0, -0.02, -0.255));
    Cb.add(box(0.40, 0.04, 0.04, M.white, 0, 0.78, -0.255));
    Cb.add(box(0.40, 0.04, 0.04, M.white, 0, 0.36, -0.255));
    orient(car, X, T, N);              // eixos do carro: x = X, y = T, z = N

    // ---------- pose ----------
    return function pose(u) {
      // desce em 0..0.46, segura embaixo um instante, sobe até 1
      let d;
      if (u < 0.46) d = ease(u / 0.46);
      else if (u < 0.54) d = 1 - 0.02 * Math.sin(Math.PI * (u - 0.46) / 0.08);
      else d = 1 - ease((u - 0.54) / 0.46);
      const s = d * SMAX;
      const H = Hq(s);
      b.reset();
      b.pelve(v(0, 0.949, -0.043));
      aim('pelvis', 'spine_03', wp('pelvis').add(T));
      b.pelve(H.clone().sub(hipOff));
      b.cabeca(-22);
      car.position.copy(H);
      for (const sg of [-1, 1]) {
        const l = b.lado(sg);
        const tz = A.clone(); tz.x = sg * 0.145;
        b.perna(l, tz, v(sg * 0.22, 0.25, 1));
        const bola = v(sg * 0.145, S.y, S.z).addScaledVector(fdir, 0.142).addScaledVector(ndir, bolaY);
        b.pe(l, bola.sub(tz).add(v(sg * 0.04, 0, 0)));
        // mãos nas empunhaduras laterais do carro (eixo ao longo de N)
        const G = bf(H, sg * 0.30, -0.02, -0.04);
        const dedos = T.clone().multiplyScalar(-1).addScaledVector(X, -sg * 0.25).normalize();
        const palma = v(-sg, 0, 0);
        const punho = G.clone().addScaledVector(dedos, -0.115).addScaledVector(palma, -0.03);
        agarrarM(b, l, punho, dedos, palma, T.clone(), N.clone(), v(sg * 0.8, 0, -0.5), { polegarCurva: [25, 65, 95] });
      }
      scene.updateMatrixWorld(true);
    };
  },
};
