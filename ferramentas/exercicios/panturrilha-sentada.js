// Panturrilha sentada na máquina tipo "cavalinho" (sóleo e gastrocnêmio), geometria própria e genérica.
// Estrutura fixa: base baixa no chão, arco em U invertido atrás segurando o assento (sem encosto), degrau estreito preso à base,
// e o pivô atrás, sob o assento.
// Alavanca (peça rígida de 2ª classe, gira só nesse pivô): a longarina baixa (meio da canela) vai do pivô até a frente, onde fica o pino
// de anilhas; uma coluna sobe à frente dos joelhos e leva a barra sobre as coxas com a almofada e as alças.
// Quando os calcanhares sobem, as coxas empurram a almofada para cima e a alavanca inteira gira: a anilha, mais longe do pivô, sobe mais.
// A rotação é calculada em cada quadro pela altura da coxa, para a almofada ficar sempre encostada.
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

const DEGRAU = 0.12;
const ALFA_BAIXO = -9, ALFA_ALTO = 42;
const BX = 0.115;
const YL = 0.27;             // altura (centro) da longarina: meio da canela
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
    const RP = 0.075;                                      // raio da almofada
    const C = RP + 0.03;                                   // da almofada ao eixo da barra

    // ---- corpo na pose u; devolve o centro da almofada no contato com a coxa ----
    function corpo(u) {
      const p = idaEVolta(u, 0.42, 0.52);
      const alfa = lerp(ALFA_BAIXO, ALFA_ALTO, p) * DEG;
      b.reset();
      const A = [];
      for (const s of [-1, 1]) {
        const bola = v(s * BX, DEGRAU + bolaY + 0.022, ZB);
        A[s] = bola.clone().add(v(0, Math.sin(alfa) * Lpe, -Math.cos(alfa) * Lpe));
      }
      b.pelve(v(0, HY, HZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, 1, -0.04)));
      aim('neck_01', 'Head', wp('neck_01').add(v(0, 1, 0.04)));   // pescoço reto, sem tombar para o peito
      b.cabeca(3);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, A[s], v(0, 1, 0.5));
        const bola = v(s * BX, DEGRAU + bolaY + 0.022, ZB);
        b.pe(l, bola.clone().sub(A[s]));
        aim('ball_' + l, 'ball_leaf_' + l, bola.clone().add(v(0, 0, 1)));   // dedos planos sobre o degrau
      }
      const k = wp('calf_l'), h = wp('thigh_l');
      const P = k.clone().lerp(h, 0.14);
      scene.updateMatrixWorld(true);
      P.y = topo(P.z) + 0.003;
      return P;
    }
    // altura do topo da coxa em z (cilindro da almofada tangente): máximo sobre os vértices do corpo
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
    // assento: a superfície encosta no ponto mais baixo do glúteo (sem afundar) em todo o ciclo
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

    const ZARC = HZ - 0.20;                                // plano do arco de trás
    const ZP = ZARC + 0.07;                                // pivô: atrás, sob o assento, na ponta de trás da longarina
    const PV = v(0, YL, ZP);
    const ZQ = P0.z + 0.20;                                // coluna logo à frente dos joelhos
    const ZFRENTE = ZQ + 0.16;                             // ponta da frente da longarina (pino de anilhas)
    const YB = P0.y + C;                                   // altura da barra sobre as coxas (alavanca em repouso)

    // ---- estrutura fixa ----
    const maq = new THREE.Group(); scene.add(maq);
    // base do chão: trilho único, pés baixos na frente e atrás
    maq.add(rbox(0.07, 0.06, ZFRENTE - ZARC + 0.04, 0.015, M.dark, 0, 0.03, (ZFRENTE + ZARC) / 2));
    maq.add(rbox(0.62, 0.05, 0.08, 0.02, M.dark, 0, 0.025, ZARC));
    maq.add(rbox(0.50, 0.05, 0.08, 0.02, M.dark, 0, 0.025, ZFRENTE));
    // arco em U invertido atrás, segurando o assento
    for (const s of [-1, 1]) maq.add(rbox(0.055, SEAT - 0.08, 0.07, 0.02, M.white, s * 0.25, (SEAT - 0.08) / 2 + 0.03, ZARC));
    maq.add(rbox(0.555, 0.06, 0.08, 0.03, M.white, 0, SEAT - 0.09, ZARC));
    // assento: almofada pequena no fim de trás, sem encosto, sobre uma placa e dois apoios laterais (fora do caminho da longarina)
    maq.add(rbox(0.32, 0.07, 0.34, 0.03, M.pad, 0, SEAT - 0.035, HZ - 0.01));
    maq.add(rbox(0.12, 0.04, 0.42, 0.015, M.white, 0, SEAT - 0.09, HZ - 0.06));
    for (const s of [-1, 1]) maq.add(rbox(0.05, SEAT - 0.07 - 0.05, 0.06, 0.015, M.white, s * 0.2, (SEAT - 0.07 + 0.05) / 2, HZ + 0.06));
    // suporte do pivô: duas chapas laterais saindo do chão, com o eixo de aço entre elas
    for (const s of [-1, 1]) maq.add(rbox(0.03, YL + 0.05, 0.08, 0.01, M.white, s * 0.065, (YL + 0.05) / 2, ZP));
    { const e = cyl(0.025, 0.17, M.steel, 'x'); e.position.copy(PV); maq.add(e); }
    // degrau estreito e baixo, preso ao trilho do chão; só a ponta do pé apoia (borda de trás antes da bola do pé)
    const zD = ZB + 0.045, pD = 0.18;
    maq.add(rbox(0.52, 0.03, pD, 0.012, M.gray, 0, DEGRAU - 0.015, zD));
    maq.add(box(0.46, 0.006, pD - 0.04, M.dark, 0, DEGRAU + 0.001, zD));
    for (const s of [-1, 1]) maq.add(rbox(0.06, DEGRAU - 0.03 - 0.06, 0.14, 0.012, M.white, s * 0.21, 0.06 + (DEGRAU - 0.09) / 2, zD));

    // ---- alavanca: peça rígida, desenhada em repouso e girada em torno do pivô ----
    const lev = new THREE.Group(); scene.add(lev);
    const zr = (ZFRENTE + ZP) / 2;
    lev.add(rbox(0.07, 0.08, ZFRENTE - ZP + 0.05, 0.015, M.white, 0, YL, zr + 0.0));      // longarina = braço da alavanca
    // coluna à frente dos joelhos, subindo da longarina até a barra
    const hc = YB - (YL + 0.04);
    lev.add(rbox(0.06, hc, 0.05, 0.012, M.white, 0, YL + 0.04 + hc / 2, ZQ));
    // barra sobre as coxas (para trás), travessa das alças e almofada
    const zb0 = P0.z - 0.19, zb1 = ZQ + 0.03;
    lev.add(rbox(0.10, 0.05, zb1 - zb0, 0.012, M.white, 0, YB, (zb0 + zb1) / 2));
    lev.add(rbox(0.40, 0.035, 0.11, 0.012, M.white, 0, YB + 0.04, P0.z));
    const pad = cyl(RP, 0.34, M.pad, 'x'); pad.position.copy(P0); lev.add(pad);
    const grips = [];
    for (const s of [-1, 1]) {
      for (const dz of [-0.06, 0.06]) lev.add(between(v(s * 0.16, YB + 0.04, P0.z + dz), v(s * 0.16, YB + 0.16, P0.z + dz), 0.014, M.steel));
      lev.add(between(v(s * 0.16, YB + 0.16, P0.z - 0.085), v(s * 0.16, YB + 0.16, P0.z + 0.085), 0.019, M.pad));
      grips.push(v(s * 0.16, YB + 0.16, P0.z));
    }
    // pino de anilhas na ponta da frente da longarina, inclinado para fora e para cima, baixo
    const ang = 25 * DEG, dirP = v(0, Math.sin(ang), Math.cos(ang));
    const base = v(0, YL, ZFRENTE + 0.02);
    lev.add(between(base, base.clone().addScaledVector(dirP, 0.46), 0.016, M.steel));
    const plate = (d, r, esp, mat) => {
      const m = cyl(r, esp, mat, 'y');
      m.position.copy(base).addScaledVector(dirP, d);
      m.quaternion.setFromUnitVectors(v(0, 1, 0), dirP);
      lev.add(m); return m;
    };
    const plateRef = plate(0.20, 0.115, 0.04, M.dark); plate(0.245, 0.115, 0.04, M.dark); plate(0.29, 0.10, 0.04, M.pad);
    const plateLocal = plateRef.position.clone();

    // conferência de colisão e medidas (só com __DEBUG)
    const caixas = []; for (const g of [maq, lev]) g.traverse((o) => { if (o.isMesh && o.geometry.type !== 'CylinderGeometry') caixas.push([o, g === lev]); });
    const bb = new THREE.Box3();
    function verificar(u, th, ypad) {
      const rel = [];
      for (const [c, movel] of caixas) {
        bb.setFromObject(c).expandByScalar(movel ? -0.03 : -0.004);
        let n = 0;
        for (const sk of corpos) {
          const cnt = sk.geometry.attributes.position.count;
          for (let i = 0; i < cnt; i++) { sk.getVertexPosition(i, tmp).applyMatrix4(sk.matrixWorld); if (bb.containsPoint(tmp)) n++; }
        }
        if (n) rel.push((movel ? 'alav ' : '') + c.position.toArray().map((x) => x.toFixed(2)) + ': ' + n);
      }
      const ya = plateLocal.clone().applyMatrix4(lev.matrix).y;
      (globalThis.__REL ||= []).push('f=' + Math.round(u * 24) + ' alma=' + (ypad * 100).toFixed(1) + ' anilha=' + (ya * 100).toFixed(1) + ' rot=' + (th / DEG).toFixed(2) + ' ' + (rel.join(' | ') || 'ok'));
      if (u > 0.95) throw new Error(globalThis.__REL.join(' ;; '));
    }

    return function pose(u) {
      const P = corpo(u);
      // rotação φ (positivo = frente sobe): a barra da alavanca, girada em torno do pivô, passa por cima da almofada (P + C)
      const hb = YB - PV.y, dzp = P.z - PV.z;
      const g = (ph) => PV.y + hb * Math.cos(ph) + (dzp + hb * Math.sin(ph)) * Math.tan(ph) - (P.y + C);
      let lo = -0.3, hi = 0.5;                               // g cresce com a rotação
      for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (g(mid) > 0) hi = mid; else lo = mid; }
      const phi = (lo + hi) / 2;
      const m = new THREE.Matrix4().makeTranslation(PV.x, PV.y, PV.z)
        .multiply(new THREE.Matrix4().makeRotationX(-phi))
        .multiply(new THREE.Matrix4().makeTranslation(-PV.x, -PV.y, -PV.z));
      lev.matrixAutoUpdate = false; lev.matrix.copy(m); lev.matrixWorldNeedsUpdate = true;
      lev.updateMatrixWorld(true);
      pad.position.copy(P).applyMatrix4(m.clone().invert());   // a almofada desliza na barra até encostar exatamente na coxa
      // mãos nas alças
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const W = grips[s > 0 ? 1 : 0].clone().applyMatrix4(m).add(v(s * 0.045, 0.012, 0));   // punho um pouco para fora: os dedos envolvem a barra
        b.braco(l, W, v(s * 0.9, 0.2, -0.3));
        b.segurar(l, { dedos: v(-s, -0.1, 0.25), polegar: v(0, 1, 0.1), eixo: v(0, 0, 1), giro: s });
      }
      scene.updateMatrixWorld(true);
      if (globalThis.__DEBUG) verificar(u, phi, pad.getWorldPosition(tmp).y);
    };
  },
};
