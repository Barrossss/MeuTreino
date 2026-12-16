// Elevação pélvica / hip thrust na MÁQUINA (glúteo): pessoa sentada e recostada.
// Estrutura compacta: encosto alto (escápulas), assento baixo, plataforma de pés elevada na frente,
// colunas laterais com o pivô do braço de alavanca na altura do encosto, rolo sobre o quadril,
// pegadores ao lado do quadril e UM pino de anilha no próprio braço. Geometria própria, sem marca.
import { THREE, DEG, M, v, rbox, cyl, between, esticar, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

const S = v(0, 0.60, -0.40);        // osso spine_03 (escápulas) apoiado no encosto — fixo
const LT = 0.36;                    // pelve -> spine_03
const A = 58 * DEG;                 // inclinação do encosto em relação ao chão
const PL = 0.20;                    // altura da plataforma de pés
const ZF = 0.42;                    // tornozelos (z)
const XB = 0.29;                    // x do braço de alavanca
const XC = 0.37;                    // x das colunas
const PADL = 0.24;                  // comprimento do encosto (acaba logo acima das escápulas: cabeça livre)
const PADC = -0.04;                 // centro do encosto, ao longo dele, a partir das escápulas
const D_ROLO = 0.17;                // pelve -> centro do rolo (perpendicular ao tronco)
const R_ROLO = 0.07;
const dP = v(0, Math.sin(A), -Math.cos(A));   // ao longo do encosto, rumo à cabeça
const nP = v(0, Math.cos(A), Math.sin(A));    // normal do encosto, rumo ao corpo

export default {
  id: 'elevacao-pelvica',
  titulo: 'Elevação pélvica na máquina',
  musculos: ['gluteo'],
  camera: { pos: [2.45, 1.95, -0.7], alvo: [0, 0.42, -0.02], fov: 42 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    marcar(b, ['gluteo']);
    b.sombra(2.2, [0, 0.4, 0]);
    const maq = new THREE.Group();
    scene.add(maq);

    // ---- base: viga central no chão, travessa traseira, trilhos laterais das colunas ----
    maq.add(rbox(0.07, 0.06, 1.85, 0.02, M.white, 0, 0.03, 0.0));
    maq.add(rbox(0.74, 0.05, 0.07, 0.02, M.white, 0, 0.025, -0.92));
    for (const s of [-1, 1]) {
      maq.add(rbox(0.07, 0.05, 0.56, 0.02, M.white, s * XC, 0.025, -0.65));
      maq.add(rbox(0.13, 0.03, 0.12, 0.012, M.dark, s * XC, 0.015, -0.92));
    }
    maq.add(rbox(0.12, 0.03, 0.14, 0.012, M.dark, 0, 0.015, 0.92));

    // ---- assento baixo (topo ~0,19 m) ----
    const zA = -0.17;
    maq.add(rbox(0.36, 0.09, 0.32, 0.035, M.pad, 0, 0.205, zA));
    maq.add(rbox(0.30, 0.02, 0.26, 0.008, M.white, 0, 0.155, zA));
    maq.add(between(v(0, 0.05, zA), v(0, 0.16, zA), 0.04, M.white));

    // ---- encosto alto, preso a um arco que desce até o chão ----
    const cPad = S.clone().addScaledVector(nP, -0.14).addScaledVector(dP, PADC);
    const pad = rbox(0.46, 0.10, PADL, 0.045, M.pad, cPad.x, cPad.y, cPad.z);
    pad.rotation.x = A;
    maq.add(pad);
    const placa = rbox(0.30, 0.03, PADL - 0.08, 0.012, M.white, 0, 0, 0);
    placa.rotation.x = A;
    placa.position.copy(cPad).addScaledVector(nP, -0.07);
    maq.add(placa);
    const trasPad = cPad.clone().addScaledVector(nP, -0.10);
    for (const s of [-0.12, 0.12]) {
      const a0 = trasPad.clone().addScaledVector(dP, 0.0); a0.x = s;
      const a1 = trasPad.clone().addScaledVector(dP, -0.16); a1.x = s;
      maq.add(between(a0, a1, 0.03, M.white));
      maq.add(between(a1, v(s, 0.05, -0.90), 0.03, M.white));         // arco: desce até o chão
    }
    maq.add(between(v(-0.12, 0.30, -0.80), v(0.12, 0.30, -0.80), 0.025, M.white));   // travessa do arco
    maq.add(between(v(0, 0.05, -0.50), v(0, 0.40, -0.66), 0.03, M.white));          // ligação viga -> arco

    // ---- plataforma de pés, estrutura própria ligada à viga ----
    const zP = 0.45;
    maq.add(rbox(0.66, 0.03, 0.50, 0.012, M.dark, 0, PL - 0.015, zP));
    maq.add(rbox(0.62, 0.012, 0.46, 0.006, M.gray, 0, PL - 0.002, zP));
    for (const s of [-1, 1]) for (const z of [zP - 0.20, zP + 0.20]) {
      maq.add(rbox(0.05, PL - 0.025, 0.05, 0.012, M.white, s * 0.29, (PL - 0.025) / 2 + 0.03, z));
    }
    for (const z of [zP - 0.20, zP + 0.20]) maq.add(rbox(0.66, 0.04, 0.05, 0.015, M.white, 0, 0.03, z));

    // ---- colunas laterais (pivô do braço, na altura do encosto) ----
    for (const s of [-1, 1]) {
      maq.add(rbox(0.07, S.y + 0.14, 0.08, 0.02, M.white, s * XC, (S.y + 0.14) / 2, S.z));
      const e = cyl(0.05, 0.12, M.steel, 'x'); e.position.set(s * (XC - 0.045), S.y, S.z); maq.add(e);
    }

    // ---- braço de alavanca (parte móvel): rolo + 2 barras + pegadores + 1 pino com 1 anilha ----
    const rolo = new THREE.Group(); scene.add(rolo);
    rolo.add(cyl(R_ROLO, 0.46, M.pad, 'x'), cyl(0.02, 0.58, M.steel, 'x'));
    const mk = (r, mat) => { const h = between(v(0, 0, 0), v(0, 1, 0), r, mat); scene.add(h); return h; };
    const barras = [mk(0.022, M.white), mk(0.022, M.white)];
    const caps = [mk(0.02, M.steel), mk(0.02, M.steel)];
    const postes = [mk(0.018, M.white), mk(0.018, M.white)];
    const cabos = [mk(0.022, M.dark), mk(0.022, M.dark)];
    const pino = mk(0.016, M.steel);
    const anilha = new THREE.Group();
    anilha.add(cyl(0.11, 0.045, M.pad, 'x'));
    scene.add(anilha);

    // ---- verificação numérica: cabeça, pescoço e cabelo x caixa do encosto (lida por ferramentas de conferência) ----
    const { pessoa, bones } = b;
    let corpo = null; pessoa.traverse((o) => { if (o.isSkinnedMesh && /superhero/i.test(o.name)) corpo = o; });
    const nomes = corpo.skeleton.bones.map((x) => x.name);
    const alvoOssos = new Set(['Head', 'neck_01'].map((n) => nomes.indexOf(n)));
    const sk = corpo.geometry.attributes.skinIndex, sw = corpo.geometry.attributes.skinWeight;
    const vCab = [];
    for (let i = 0; i < sk.count; i += 2) {
      let w = 0; for (let k = 0; k < 4; k++) if (alvoOssos.has(sk.getComponent(i, k))) w += sw.getComponent(i, k);
      if (w > 0.5) vCab.push(i);
    }
    const cabelos = []; bones.Head.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) cabelos.push(o); });
    const medirFolga = () => {
      corpo.skeleton.update(); scene.updateMatrixWorld(true);
      const pt = v(); let mn = 9;
      const h = [0.23, 0.05, PADL / 2];
      const testa = () => { pad.worldToLocal(pt); const q = [Math.abs(pt.x) - h[0], Math.abs(pt.y) - h[1], Math.abs(pt.z) - h[2]];
        const fora = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)); mn = Math.min(mn, fora + Math.min(Math.max(q[0], q[1], q[2]), 0)); };
      for (const i of vCab) { corpo.getVertexPosition(i, pt).applyMatrix4(corpo.matrixWorld); testa(); }
      for (const m of cabelos) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) { pt.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); testa(); } }
      return mn;
    };

    return function pose(u) {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      const hy = lerp(0.36, 0.52, p);
      const sn = Math.max(-1, Math.min(1, (hy - S.y) / LT));
      const H = v(0, hy, S.z + LT * Math.sqrt(1 - sn * sn));
      b.pelve(H);
      const t = S.clone().sub(H).normalize();          // quadril -> ombros
      aim('pelvis', 'spine_03', wp('pelvis').add(t));
      b.cabeca(lerp(24, 16, p));
      let joelho = null;
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        joelho = b.perna(l, v(s * 0.13, Ay + PL, ZF), v(s * 0.1, 1, 0.3));
        b.pe(l, v(s * 0.1 * Lpe, bolaY - Ay, 0.97 * Lpe));
      }
      // rolo sobre a pelve / dobra da virilha (perpendicular ao tronco, para frente e para cima)
      const nb = v(0, -t.z, t.y).normalize();
      const th = joelho.clone().sub(H).setX(0).normalize();     // direção da coxa
      const topo = v(0, th.z, -th.y);                            // perpendicular à coxa, para cima
      const C = H.clone().addScaledVector(nb.clone().add(topo).normalize(), D_ROLO);
      rolo.position.copy(C);
      // braço gira em torno do pivô (nas colunas, na altura do encosto)
      const rr = C.clone().sub(S);
      const K = S.clone().addScaledVector(rr, 1.35);   // ponto do pino de carga
      const G0 = C.clone().addScaledVector(nb, 0.09);  // base do pegador
      const G1 = G0.clone().addScaledVector(t, 0.13);  // ponta do pegador (rumo ao ombro)
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        esticar(barras[i], v(s * XB, S.y, S.z), v(s * XB, K.y, K.z));
        esticar(caps[i], v(s * 0.23, C.y, C.z), v(s * XB, C.y, C.z));
        esticar(postes[i], v(s * XB, C.y, C.z), v(s * XB, G0.y, G0.z));
        esticar(cabos[i], v(s * XB, G0.y, G0.z), v(s * XB, G1.y, G1.z));
      }
      esticar(pino, v(-XB, K.y, K.z), v(-0.56, K.y, K.z));
      anilha.position.set(-0.52, K.y, K.z);
      // mãos nos pegadores
      const gm = G0.clone().lerp(G1, 0.5);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const W = gm.clone().setX(s * (XB + 0.05));
        b.braco(l, W, v(s * 0.9, -0.3, 0.2));
        b.segurar(l, { dedos: v(-s, 0, 0), polegar: t.clone(), eixo: t.clone().negate(), giro: s });
      }
      scene.updateMatrixWorld(true);
      if (typeof window !== 'undefined') window.__folgaCabeca = medirFolga();
    };
  },
};
