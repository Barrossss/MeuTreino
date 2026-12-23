// Cadeira flexora (posterior de coxa). Sentada, encosto reclinado, apoio travando as coxas por cima e rolo ATRÁS dos
// tornozelos. As pernas saem quase esticadas e dobram para baixo e para trás; só o joelho se move.
// Máquina: o eixo da alavanca passa pelo joelho (o rolo gira junto com a canela e não escorrega); a alavanca fica do
// lado de fora (só de um lado) e gira uma roldana que puxa o cabo -> roldana do chão -> torre -> roldana de cima -> pilha.
// O comprimento total do cabo é constante: a pilha sobe exatamente o que a roldana enrola.
// Feminina (padrão) e masculina (cadeira-flexora-masc.js) usam este mesmo código.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, idaEVolta, lerp } from '../base.js';
import { marcar, preparar, agarrar, raioPele, pontosPele } from '../equipamentos-s28-forca.js';
import { torrePesos, sobePlacas } from '../equipamentos-dia2.js';
import { caboPoli, em } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const SEAT = 0.56;               // topo do assento
const LEAN = 16 * DEG;           // tronco reclinado (encosto)
const PZ = -0.15;                // quadril
const PHI0 = 6 * DEG;            // canela quase esticada (0 = horizontal para a frente)
const PHI1 = 108 * DEG;          // joelho dobrado (~110°), canela um pouco para trás
const T_ROLO = 0.86;             // rolo logo acima do tornozelo (fração da canela)
const T_APOIO = 0.80;            // apoio das coxas logo antes do joelho
const R_ROLO = 0.048, R_APOIO = 0.052, R_CAM = 0.075;
const XA = 0.29;                 // lado de fora onde ficam alavanca, eixo e roldana (lado esquerdo da pessoa = -x, longe da câmera)

export function criarCena({ masc = false } = {}) {
  return {
    id: 'cadeira-flexora',
    titulo: 'Cadeira flexora',
    musculos: [],
    ...(masc ? { personagem: personagemMasc } : {}),
    camera: { pos: [3.25, 2.0, 1.15], alvo: [-0.04, 0.72, -0.08], fov: 30 },
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      b.sombra(2.6, [0, 0.7, -0.1]);
      window.DBG = { b, THREE };                  // usado só nas conferências
      preparar(b);
      marcar(b, ['posterior']);
      const { coxa, canela, pe: Lpe } = medidas;

      // ---------- medidas da pele ----------
      b.reset();
      const rBaixo = raioPele(b, 'thigh_l', 'calf_l', 0.62, v(0, 0, -1), ['thigh_l']);   // baixo da coxa sentada (atrás, em repouso)
      const rCima = raioPele(b, 'thigh_l', 'calf_l', T_APOIO, v(0, 0, 1), ['thigh_l']);
      const rCanelaTras = raioPele(b, 'calf_l', 'foot_l', T_ROLO, v(0, 0, -1), ['calf_l']);

      // quadril: as nádegas encostam no assento (com uma leve compressão da almofada)
      const sentar = (hipY, dirY) => {
        b.reset();
        b.pelve(v(0, hipY, PZ));
        aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.cos(LEAN), -Math.sin(LEAN))));
        const joelhos = [];
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const dir = v(s * 0.05, dirY, 1).normalize();
          const k = wp('thigh_' + l).addScaledVector(dir, coxa);
          aim('thigh_' + l, 'calf_' + l, k);
          joelhos.push(k);
        }
        return joelhos;
      };
      sentar(1.0, 0);
      let minY = 9;
      for (const { p } of pontosPele(b, { cabelo: false })) if (p.z < PZ + 0.10 && p.z > PZ - 0.2 && p.y > 0.6 && p.y < 1.1 && Math.abs(p.x) < 0.2) minY = Math.min(minY, p.y);
      const HIP = SEAT - (minY - 1.0) - 0.010;
      const altQuadril = wp('thigh_l').y - wp('pelvis').y;       // junta do quadril em relação à pelve
      const dirY = (SEAT + rBaixo - 0.008 - (HIP + altQuadril)) / (0.62 * coxa);
      const joelhos0 = sentar(HIP, dirY);
      const K = joelhos0[0].clone().lerp(joelhos0[1], 0.5);      // eixo do joelho (fixo)
      const hipJ = wp('thigh_l').add(wp('thigh_r')).multiplyScalar(0.5);

      // ---------- máquina ----------
      const maq = new THREE.Group();
      scene.add(maq);
      const zT = PZ - 0.60;                                       // torre de pesos
      // base
      maq.add(box(0.11, 0.06, K.z - zT + 0.16, M.gray, -XA - 0.04, 0.03, (K.z + zT) / 2 - 0.02));
      maq.add(box(0.11, 0.06, 0.62, M.gray, 0, 0.03, PZ - 0.04));
      maq.add(rbox(0.82, 0.06, 0.13, 0.02, M.gray, 0, 0.03, PZ + 0.20));
      maq.add(rbox(0.82, 0.06, 0.13, 0.02, M.gray, 0, 0.03, PZ - 0.30));
      // assento: termina antes do joelho (a canela passa por trás da borda)
      const zFim = K.z - 0.14, zIni = PZ - 0.17;
      const assento = rbox(0.42, 0.085, zFim - zIni, 0.034, M.pad, 0, SEAT - 0.0425, (zFim + zIni) / 2);
      assento.name = 'assento'; maq.add(assento);
      for (const s of [-1, 1]) maq.add(rbox(0.055, SEAT - 0.13, 0.09, 0.015, M.white, s * 0.13, (SEAT - 0.13) / 2 + 0.05, PZ - 0.05));
      maq.add(rbox(0.36, 0.05, 0.08, 0.015, M.white, 0, SEAT - 0.11, PZ - 0.05));
      // encosto reclinado atrás das costas
      b.reset();
      let zCostas = 0, zLombar = 0;                               // quanto as costas (e a lombar) saem atrás da linha pelve -> peito
      {
        const a = wp('pelvis'), u = wp('spine_03').sub(a).normalize(), atras = v(0, u.z, -u.y);
        if (atras.z > 0) atras.negate();
        for (const { p } of pontosPele(b, { cabelo: false })) {
          const q = p.clone().sub(a), ao = q.dot(u);
          if (ao > 0.06 && ao < 0.50 && Math.abs(p.x) < 0.12) zCostas = Math.max(zCostas, q.dot(atras));
          if (ao > 0.06 && ao < 0.19 && Math.abs(p.x) < 0.09) zLombar = Math.max(zLombar, q.dot(atras));
        }
      }
      sentar(HIP, dirY);
      const U = v(0, Math.cos(LEAN), -Math.sin(LEAN)), Tr = v(0, -Math.sin(LEAN), -Math.cos(LEAN));
      const enc = rbox(0.38, 0.60, 0.095, 0.04, M.pad);
      enc.position.copy(wp('pelvis')).addScaledVector(U, 0.34).addScaledVector(Tr, zCostas + 0.0475 - 0.012);
      enc.rotation.x = -LEAN; enc.name = 'encosto'; maq.add(enc);
      const fundo = zCostas + 0.0475 - 0.012 - 0.0475, lomb = fundo - (zLombar - 0.012);   // vão entre o encosto e a lombar
      if (lomb > 0.01) {                                          // apoio lombar (encosto anatômico)
        const al = rbox(0.34, 0.20, lomb + 0.02, 0.018, M.pad);
        al.position.copy(wp('pelvis')).addScaledVector(U, 0.15).addScaledVector(Tr, fundo - lomb / 2 + 0.01);
        al.rotation.x = -LEAN; al.name = 'lombar'; maq.add(al);
      }
      maq.add(between(v(0, 0.05, PZ - 0.30), enc.position.clone().addScaledVector(Tr, 0.07), 0.028, M.white));

      // apoio das coxas (por cima), preso pelo lado de fora
      const dirCoxa = v(0, dirY, 1).normalize();
      const eixoCoxa = hipJ.clone().addScaledVector(dirCoxa, T_APOIO * coxa);
      const cima = v(0, 1, -dirY).normalize();
      const apoioC = eixoCoxa.clone().addScaledVector(cima, rCima + R_APOIO - 0.008);
      const apoio = cyl(R_APOIO, 0.45, M.pad, 'x'); apoio.position.set(0.0, apoioC.y, apoioC.z); apoio.name = 'apoio-coxa'; maq.add(apoio);
      const eixoApoio = cyl(0.014, 0.45 + 0.14, M.steel, 'x'); eixoApoio.position.set(-0.065, apoioC.y, apoioC.z); maq.add(eixoApoio);
      const colX = -XA - 0.055;
      maq.add(between(v(colX, 0.05, apoioC.z - 0.04), v(colX, apoioC.y, apoioC.z), 0.026, M.white));
      maq.add(cylAt(0.032, 0.07, M.gray, colX, apoioC.y, apoioC.z));

      // alças laterais (mãos), nas duas laterais do assento
      const alcaY = SEAT + 0.17, alcaZ = PZ + 0.09, alcaX = masc ? 0.31 : 0.285;
      for (const s of [-1, 1]) {
        const g = cyl(0.017, 0.14, M.pad, 'y'); g.position.set(s * alcaX, alcaY, alcaZ); g.name = 'alca'; maq.add(g);
        maq.add(between(v(s * alcaX, alcaY - 0.07, alcaZ), v(s * alcaX, SEAT - 0.07, alcaZ - 0.01), 0.012, M.steel));
        maq.add(between(v(s * alcaX, SEAT - 0.07, alcaZ - 0.01), v(s * 0.15, SEAT - 0.09, alcaZ - 0.03), 0.014, M.steel));
      }

      // eixo da alavanca no joelho (suporte do lado de fora) + roldana
      maq.add(between(v(colX, 0.05, K.z + 0.02), v(colX, K.y - 0.02, K.z), 0.028, M.white));
      maq.add(cylAt(0.036, 0.09, M.gray, colX + 0.005, K.y, K.z));

      // alavanca (gira no eixo do joelho): braço, rolo e roldana
      const alav = new THREE.Group();
      alav.position.copy(K);
      scene.add(alav);
      const Lp = T_ROLO * canela, off = rCanelaTras + R_ROLO - 0.006;
      alav.add(between(v(-XA, 0, 0), v(-XA, -off, Lp), 0.019, M.white));
      const hub = cylAt(0.034, 0.05, M.dark, -XA, 0, 0); alav.add(hub);
      const rolo = cyl(R_ROLO, 0.44, M.pad, 'x'); rolo.position.set(-0.02, -off, Lp); rolo.name = 'rolo'; alav.add(rolo);
      const eixoRolo = cyl(0.014, XA + 0.22, M.steel, 'x'); eixoRolo.position.set((-XA + 0.21) / 2, -off, Lp); alav.add(eixoRolo);
      const pontaRolo = cylAt(0.022, 0.02, M.gray, 0.21, -off, Lp); alav.add(pontaRolo);
      const XC = -XA - 0.035;                                     // plano da roldana e do cabo
      const cam = cyl(R_CAM, 0.018, M.gray, 'x'); cam.position.set(XC, 0, 0); alav.add(cam);
      const camAro = cyl(R_CAM * 0.35, 0.026, M.dark, 'x'); camAro.position.set(XC, 0, 0); alav.add(camAro);
      alav.add(between(v(XC - 0.012, 0, 0), v(XC - 0.012, 0, R_CAM * 0.95), 0.007, M.dark));   // raio (mostra o giro)

      // torre de pesos
      const altT = 1.5;
      const tp = torrePesos(0, zT, altT); maq.add(tp.grupo);
      // caminho do cabo: ponto de trás da roldana -> desce -> roldana do chão -> volta por baixo -> torre -> roldana de cima -> pilha
      const Rb = 0.045, zDesce = K.z - R_CAM, yChao = 0.11;
      const P1c = v(XC, yChao + Rb, zDesce - Rb);                 // roldana do chão sob o joelho
      const zSobe = zT - 0.095, yTopo = altT - 0.09;
      const P2c = v(0, yChao + Rb, zSobe + Rb);                   // roldana na base da torre
      const P3c = v(0, yTopo, zSobe + Rb), P4c = v(0, yTopo, zT - Rb);
      for (const c of [P1c, P2c]) { const r = cyl(Rb - 0.004, 0.024, M.steel, 'x'); r.position.copy(c); maq.add(r); maq.add(between(v(c.x, 0.05, c.z), c, 0.012, M.gray)); }
      for (const c of [P3c, P4c]) { const r = cyl(Rb - 0.004, 0.024, M.steel, 'x'); r.position.copy(c); maq.add(r); }
      maq.add(rbox(0.05, 0.05, zT - zSobe + 0.04, 0.01, M.gray, 0.035, yTopo, (zT + zSobe) / 2));
      const quarto = (c, a0, a1, n = 4) => Array.from({ length: n + 1 }, (_, i) => {   // arco no plano y-z (ângulo de z para y)
        const a = (a0 + (a1 - a0) * (i / n)) * DEG;
        return v(c.x, c.y + Rb * Math.sin(a), c.z + Rb * Math.cos(a));
      });
      const nCam = 7;
      const cabo = caboPoli(scene, nCam + 5 + 5 + 3 + 3 + 1, 0.0055);
      const topoPilha = 0.14 + 11 * 0.05 + 0.021;

      // ---------- pose ----------
      return function pose(u) {
        const p = idaEVolta(u, 0.42, 0.52);          // 0 = pernas quase esticadas, 1 = dobradas
        const phi = lerp(PHI0, PHI1, p);
        sentar(HIP, dirY);
        b.cabeca(5);
        const s_ = v(0, -Math.sin(phi), Math.cos(phi));                       // canela
        const ant = v(0, Math.cos(phi), Math.sin(phi));                       // frente da canela
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const k = wp('calf_' + l);
          const tornozelo = k.clone().addScaledVector(s_, canela);
          aim('calf_' + l, 'foot_' + l, tornozelo);
          b.pe(l, ant.clone().multiplyScalar(0.95).addScaledVector(s_, 0.30));
        }
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          agarrar(b, l, v(s * alcaX, alcaY, alcaZ), {
            dedos: v(-s * 0.1, -0.22, 1), palma: v(-s, 0, 0), polegar: v(0, 1, 0), eixo: v(0, 1, 0),
            pole: v(s * 0.55, -0.45, -0.7), dobra: v(-s * 0.3, 0.5, 0.8),
          });
        }
        alav.rotation.x = phi;
        // cabo: a parte enrolada na roldana cresce com o ângulo; a pilha sobe o mesmo tanto
        const dy = R_CAM * (phi - PHI0);
        sobePlacas(tp.placas, dy, 6);
        const fimCam = 90 * DEG - phi - 8 * DEG;                              // ponto onde o cabo se prende na roldana (gira com ela)
        const arcoCam = Array.from({ length: nCam + 1 }, (_, i) => {
          const a = lerp(fimCam, 180 * DEG, i / nCam);                        // do ponto preso até o ponto de trás, onde o cabo desce
          return v(K.x + XC, K.y + R_CAM * Math.sin(a), K.z + R_CAM * Math.cos(a));
        });
        cabo([
          ...arcoCam,
          ...quarto(P1c, 0, -90),                                             // desce pela frente da roldana do chão e sai para trás
          ...quarto(P2c, -90, -180),                                          // chega por baixo e sobe atrás da torre
          ...quarto(P3c, 180, 90, 2),
          ...quarto(P4c, 90, 0, 2),
          v(0, topoPilha + dy, zT),
        ]);
        scene.updateMatrixWorld(true);
        window.MED = {
          maoE: distPega(b, 'l', v(alcaX, alcaY, alcaZ)), maoD: distPega(b, 'r', v(-alcaX, alcaY, alcaZ)),
          roloPele: distRolo(b, alav, off), joelhoX: wp('calf_l').distanceTo(v(wp('calf_l').x, K.y, K.z)),
          flexao: (phi / DEG) + Math.atan(-dirY) / DEG, dobraMin: 0,
        };
      };
    },
  };
}
function cylAt(r, len, mat, x, y, z) { const c = cyl(r, len, mat, 'x'); c.position.set(x, y, z); return c; }
// distância entre o centro da mão fechada e o cabo pedido
function distPega(b, l, G) {
  const c = v();
  for (const f of ['index', 'middle', 'ring', 'pinky']) c.add(b.wp(f + '_01_' + l)).add(b.wp(f + '_03_' + l));
  return c.multiplyScalar(1 / 8).distanceTo(G);
}
// distância do eixo da canela ao eixo do rolo, no plano do movimento (deve ficar constante: o rolo não escorrega)
function distRolo(b, alav, off) {
  const k = b.wp('calf_l'), t = b.wp('foot_l').sub(k).normalize();
  const centro = alav.localToWorld(v(0, -off, T_ROLO * b.medidas.canela)); centro.x = k.x;
  const q = centro.sub(k);
  return q.addScaledVector(t, -q.dot(t)).length();
}

export default criarCena();
