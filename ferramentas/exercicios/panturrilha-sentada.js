// Panturrilha sentada de alavanca, carregada com anilhas (sóleo e gastrocnêmio). Geometria própria e genérica (sem marca),
// modelada a partir da máquina da academia da usuária (v3).
//
// PIVÔ (deduzido da foto): a viga das coxas fica numa coluna cinza que sai de um braço cinza horizontal (a "longarina") escondido
// sob o banco; esse braço é articulado no arco preto de TRÁS (eixo horizontal, transversal ao banco). Da ponta da viga sai o braço
// preto curvo que vai para a FRENTE e para o lado, até o pino cromado das anilhas. Tudo isso é uma peça rígida só (alavanca de 2ª classe):
//   pivô (atrás) — coluna/viga com os estofados (meio) — pino de anilhas (ponta, o mais longe do pivô).
// Os joelhos sobem -> a viga sobe -> a alavanca gira em volta do pivô de trás -> o pino de anilhas sobe junto (e mais, por estar mais longe).
// O peso resiste ao movimento, nunca ajuda. A rotação é calculada em cada quadro pela altura da coxa, para os estofados ficarem encostados.
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp, mesh } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

// materiais locais (preto de máquina, cinza escuro das ranhuras)
const PRETO = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.6, metalness: 0.1 });
const BORRACHA = new THREE.MeshStandardMaterial({ color: 0x2c2f35, roughness: 0.8 });
const GRAFITE = new THREE.MeshStandardMaterial({ color: 0x8b9097, roughness: 0.5, metalness: 0.25 });   // viga/coluna/braço cinza
const esfera = (r, mat, p) => { const m = mesh(new THREE.SphereGeometry(r, 16, 12), mat, p.x, p.y, p.z); return m; };

const DEGRAU = 0.10;                    // topo dos apoios dos pés (baixos, rente ao chão)
const ALFA_BAIXO = -10, ALFA_ALTO = 30;  // ângulo do pé: alongamento (calcanhar abaixo) -> contração
const BX = 0.125;
const YL = 0.26;                        // altura do braço sob o banco
export default {
  id: 'panturrilha-sentada',
  titulo: 'Panturrilha sentada',
  musculos: ['gluteo'],
  camera: { pos: [3.1, 2.0, 1.6], alvo: [0, 0.68, 0.5], fov: 36 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { bolaY, pe: Lpe } = medidas;
    marcar(b, ['soleo', 'panturrilha']);
    b.sombra(2.2, [0, 0.5, 0.4]);
    const ZB = 0.62;                                       // z da bola do pé
    const HY = DEGRAU + 0.67, HZ = ZB - 0.43;              // quadril (pelve) fixo no assento
    const corpos = []; b.pessoa.traverse((o) => { if (o.isSkinnedMesh) corpos.push(o); });
    const tmp = v();
    const RP = 0.075;                                      // raio do estofado
    const C = 0.10;                                        // do centro do estofado ao centro da viga

    function corpo(u) {
      const p = idaEVolta(u, 0.42, 0.52);
      const alfa = lerp(ALFA_BAIXO, ALFA_ALTO, p) * DEG;
      b.reset();
      const A = [];
      for (const s of [-1, 1]) {
        const bola = v(s * BX, DEGRAU + bolaY + 0.03, ZB);
        A[s] = bola.clone().add(v(0, Math.sin(alfa) * Lpe, -Math.cos(alfa) * Lpe));
      }
      b.pelve(v(0, HY, HZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, 1, -0.04)));
      aim('neck_01', 'Head', wp('neck_01').add(v(0, 1, 0.04)));
      b.cabeca(3);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, A[s], v(0, 1, 0.5));
        const bola = v(s * BX, DEGRAU + bolaY + 0.03, ZB);
        b.pe(l, bola.clone().sub(A[s]));
        aim('ball_' + l, 'ball_leaf_' + l, bola.clone().add(v(0, 0, 1)));
      }
      const k = wp('calf_l'), h = wp('thigh_l');
      const P = k.clone().lerp(h, 0.14);
      scene.updateMatrixWorld(true);
      P.y = topo(P.z) + 0.003;
      return P;
    }
    function topo(z) {
      let Py = -9;
      for (const sk of corpos) {
        const n = sk.geometry.attributes.position.count;
        for (let i = 0; i < n; i++) {
          sk.getVertexPosition(i, tmp).applyMatrix4(sk.matrixWorld);
          if (Math.abs(tmp.x) > 0.17) continue;
          const dz = tmp.z - z;
          if (Math.abs(dz) >= RP) continue;
          Py = Math.max(Py, tmp.y + Math.sqrt(RP * RP - dz * dz));
        }
      }
      return Py;
    }
    const P0 = corpo(0);
    // assento: a superfície encosta no ponto mais baixo do glúteo em todo o ciclo
    let SEAT = 9;
    for (let k = 0; k <= 12; k++) {
      corpo(k / 12); scene.updateMatrixWorld(true);
      for (const sk of corpos) {
        const n = sk.geometry.attributes.position.count;
        for (let i = 0; i < n; i++) {
          sk.getVertexPosition(i, tmp).applyMatrix4(sk.matrixWorld);
          if (Math.abs(tmp.x) < 0.2 && tmp.z > HZ - 0.2 && tmp.z < HZ + 0.17 && tmp.y < HY + 0.02) SEAT = Math.min(SEAT, tmp.y);
        }
      }
    }
    SEAT -= 0.003;
    corpo(0);

    const ZARC = HZ - 0.24;                                // plano do arco de trás
    const ZP = ZARC;                                       // pivô: eixo entre as pernas do arco
    const PV = v(0, YL, ZP);
    const ZCOL = P0.z - 0.13;                              // coluna entre as coxas, logo atrás dos estofados
    const ZFRENTE = P0.z + 0.62;                           // ponta da base na frente (travessa dos apoios dos pés)
    const YB = P0.y + C;                                   // altura do centro da viga

    // ---- estrutura fixa (preta) ----
    const maq = new THREE.Group(); scene.add(maq);
    // base longa no chão, do arco até a frente
    maq.add(rbox(0.075, 0.06, ZFRENTE - ZARC + 0.06, 0.015, PRETO, 0, 0.03, (ZFRENTE + ZARC) / 2));
    // arco/pé de trás: duas chapas grossas e um pé transversal no chão
    maq.add(rbox(0.60, 0.05, 0.12, 0.02, PRETO, 0, 0.025, ZARC));
    for (const s of [-1, 1]) maq.add(rbox(0.065, SEAT - 0.02, 0.17, 0.03, PRETO, s * 0.25, (SEAT - 0.02) / 2 + 0.03, ZARC));
    maq.add(rbox(0.565, 0.07, 0.17, 0.03, PRETO, 0, SEAT - 0.075, ZARC));
    // banco: assento estofado preto, plano, retangular, sobre uma placa presa ao arco e a dois apoios laterais
    const zs = HZ - 0.02;
    maq.add(rbox(0.38, 0.075, 0.38, 0.03, PRETO, 0, SEAT - 0.0375, zs));
    maq.add(rbox(0.30, 0.03, 0.40, 0.01, PRETO, 0, SEAT - 0.09, zs - 0.0));
    for (const s of [-1, 1]) maq.add(rbox(0.05, SEAT - 0.10 - 0.04, 0.06, 0.015, PRETO, s * 0.17, (SEAT - 0.10 + 0.04) / 2, zs + 0.10));
    // pino do pivô, entre as duas pernas do arco
    { const e = cyl(0.022, 0.5, M.steel, 'x'); e.position.copy(PV); maq.add(e); }
    // apoios dos pés: dois apoios pretos com ranhuras, rente ao chão, presos numa travessa
    const zD = ZB + 0.045, pD = 0.21;
    maq.add(rbox(0.60, 0.045, 0.055, 0.015, PRETO, 0, 0.0225, zD));
    for (const s of [-1, 1]) {
      maq.add(rbox(0.15, DEGRAU - 0.045 - 0.015, 0.20, 0.012, PRETO, s * BX, 0.045 + (DEGRAU - 0.06) / 2, zD));       // calço
      maq.add(rbox(0.16, 0.03, pD, 0.012, PRETO, s * BX, DEGRAU - 0.015, zD));
      for (let i = -3; i <= 3; i++) maq.add(box(0.14, 0.005, 0.012, BORRACHA, s * BX, DEGRAU + 0.0015, zD + i * 0.026));
    }
    // base do pino para o ciclo de peso (nenhuma peça fixa além disso)

    // ---- alavanca: peça rígida, desenhada em repouso e girada em torno do pivô ----
    const lev = new THREE.Group(); scene.add(lev);
    // braço cinza horizontal sob o banco, do pivô até a coluna
    lev.add(rbox(0.065, 0.07, ZCOL - ZP + 0.05, 0.015, GRAFITE, 0, YL, (ZCOL + ZP) / 2));
    // coluna cinza vertical (entre as coxas) com pino de regulagem
    const yTopCol = YB - 0.035, yBaseCol = YL + 0.035;
    lev.add(rbox(0.05, yTopCol - yBaseCol, 0.06, 0.012, GRAFITE, 0, (yTopCol + yBaseCol) / 2, ZCOL));
    { const knob = cyl(0.012, 0.05, M.steel, 'z'); knob.position.set(0, (yTopCol + yBaseCol) / 2 + 0.03, ZCOL + 0.05); lev.add(knob);
      const cab = cyl(0.02, 0.016, PRETO, 'z'); cab.position.set(0, (yTopCol + yBaseCol) / 2 + 0.03, ZCOL + 0.08); lev.add(cab); }
    // viga cinza transversal sobre as coxas
    lev.add(rbox(0.64, 0.07, 0.09, 0.012, GRAFITE, 0, YB, P0.z));
    // dois estofados pretos embaixo da viga (cilindro de contato + corpo arredondado), sobre as coxas
    const pads = [];
    for (const s of [-1, 1]) {
      const pd = rbox(0.18, 0.14, 0.17, 0.05, PRETO, 0, 0, 0); pd.userData.x = s * 0.105; lev.add(pd); pads.push(pd);
    }
    // alças pretas em U invertido, uma de cada lado, sobre a viga
    const grips = [];
    const yTopo = YB + 0.035 + 0.12;
    for (const s of [-1, 1]) {
      const x = s * 0.25;
      for (const dz of [-0.075, 0.075]) {
        lev.add(between(v(x, YB + 0.03, P0.z + dz), v(x, yTopo, P0.z + dz), 0.0165, PRETO));
        lev.add(esfera(0.0165, PRETO, v(x, yTopo, P0.z + dz)));
      }
      lev.add(between(v(x, yTopo, P0.z - 0.075), v(x, yTopo, P0.z + 0.075), 0.0185, PRETO));
      lev.add(between(v(x, YB + 0.035, P0.z - 0.075), v(x, YB + 0.035, P0.z + 0.075), 0.012, M.steel));   // base da alça
      grips.push(v(x, yTopo, P0.z));
    }
    // braço de pesos (lado -x, o mais afastado da câmera): tubo cinza da ponta da viga até um suporte, depois o braço preto curvo até o pino
    const sx = -1;
    const B0 = v(sx * 0.32, YB, P0.z);
    const B1 = v(sx * 0.37, YB + 0.01, P0.z + 0.26);
    lev.add(between(B0, B1, 0.028, GRAFITE));
    lev.add(rbox(0.09, 0.09, 0.12, 0.02, GRAFITE, B1.x, B1.y, B1.z));
    const K1 = v(sx * 0.395, YB + 0.07, P0.z + 0.37), K2 = v(sx * 0.41, YB + 0.15, P0.z + 0.43);
    lev.add(between(B1, K1, 0.03, PRETO)); lev.add(esfera(0.03, PRETO, K1));
    lev.add(between(K1, K2, 0.03, PRETO)); lev.add(esfera(0.03, PRETO, K2));
    // pino cromado de anilhas, inclinado para cima e para a frente, com uma anilha preta encaixada
    const dirP = v(sx * 0.15, 0.82, 0.55).normalize();
    lev.add(between(K2, K2.clone().addScaledVector(dirP, 0.50), 0.0165, M.steel));
    const luva = cyl(0.026, 0.07, M.steel, 'y'); luva.position.copy(K2).addScaledVector(dirP, 0.5); luva.quaternion.setFromUnitVectors(v(0, 1, 0), dirP); lev.add(luva);
    const plate = (d, r, esp, mat) => {
      const m = cyl(r, esp, mat, 'y');
      m.position.copy(K2).addScaledVector(dirP, d);
      m.quaternion.setFromUnitVectors(v(0, 1, 0), dirP);
      lev.add(m); return m;
    };
    const plateRef = plate(0.13, 0.125, 0.045, PRETO); plate(0.13, 0.04, 0.06, BORRACHA);
    const plateLocal = plateRef.position.clone();

    // conferência de colisão e medidas (só com __DEBUG)
    const caixas = []; for (const g of [maq, lev]) g.traverse((o) => { if (o.isMesh && o.geometry.type !== 'CylinderGeometry' && o.geometry.type !== 'SphereGeometry') caixas.push([o, g === lev]); });
    const bb = new THREE.Box3();
    function verificar(u, th, ypad) {
      const rel = [];
      for (const pd of pads) { pd.updateMatrixWorld(true); const iv = pd.matrixWorld.clone().invert(); let prof = 0; for (const sk of corpos) { const cnt = sk.geometry.attributes.position.count; for (let i = 0; i < cnt; i++) { sk.getVertexPosition(i, tmp).applyMatrix4(sk.matrixWorld).applyMatrix4(iv); const qx = Math.abs(tmp.x) - 0.04, qy = Math.abs(tmp.y) - 0.02, qz = Math.abs(tmp.z) - 0.035; const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.05; if (d < prof) prof = d; } } if (prof < -0.006) rel.push("PAD fundo " + (prof * 1000).toFixed(0) + "mm"); }
      for (const [c, movel] of caixas) {
        if (pads.includes(c)) continue;
        bb.setFromObject(c).expandByScalar(movel ? -0.03 : -0.004);
        let n = 0;
        for (const sk of corpos) {
          const cnt = sk.geometry.attributes.position.count;
          for (let i = 0; i < cnt; i++) { sk.getVertexPosition(i, tmp).applyMatrix4(sk.matrixWorld); if (bb.containsPoint(tmp)) n++; }
        }
        if (n) rel.push((movel ? 'alav ' : '') + c.position.toArray().map((x) => x.toFixed(2)) + ': ' + n);
      }
      const ya = plateLocal.clone().applyMatrix4(lev.matrix).y;
      (globalThis.__REL ||= []).push('f=' + Math.round(u * 24) + ' estof=' + (ypad * 100).toFixed(1) + ' anilha=' + (ya * 100).toFixed(1) + ' rot=' + (th / DEG).toFixed(2) + ' ' + (rel.join(' | ') || 'ok'));
      if (u > 0.95) throw new Error(globalThis.__REL.join(' ;; '));
    }

    return function pose(u) {
      const P = corpo(u);
      const decl = (topo(P.z + 0.07) - topo(P.z - 0.07)) / 0.14;   // inclinação do topo da coxa: o estofado acompanha
      // rotação φ (positivo = frente sobe): a viga, girada em torno do pivô de trás, fica a C acima do estofado (P)
      const hb = YB - PV.y, dzp = P.z - PV.z;
      const g = (ph) => PV.y + hb * Math.cos(ph) + (dzp + hb * Math.sin(ph)) * Math.tan(ph) - (P.y + C);
      let lo = -0.3, hi = 0.5;
      for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (g(mid) > 0) hi = mid; else lo = mid; }
      const phi = (lo + hi) / 2;
      const m = new THREE.Matrix4().makeTranslation(PV.x, PV.y, PV.z)
        .multiply(new THREE.Matrix4().makeRotationX(-phi))
        .multiply(new THREE.Matrix4().makeTranslation(-PV.x, -PV.y, -PV.z));
      lev.matrixAutoUpdate = false; lev.matrix.copy(m); lev.matrixWorldNeedsUpdate = true;
      lev.updateMatrixWorld(true);
      const inv = m.clone().invert();
      for (const pd of pads) {                                // cada estofado desliza na viga até encostar exatamente na coxa
        pd.position.copy(P).setX(pd.userData.x).applyMatrix4(inv);
        pd.position.y -= 0.005; pd.rotation.x = -Math.atan(decl) + phi;
      }
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const W = grips[s > 0 ? 1 : 0].clone().applyMatrix4(m).add(v(s * 0.04, 0.012, 0));
        b.braco(l, W, v(s * 0.9, 0.2, -0.3));
        b.segurar(l, { dedos: v(-s, -0.1, 0.25), polegar: v(0, 1, 0.1), eixo: v(0, 0, 1), giro: s });
      }
      scene.updateMatrixWorld(true);
      if (globalThis.__DEBUG) verificar(u, phi, pads[0].getWorldPosition(tmp).y);
    };
  },
};
