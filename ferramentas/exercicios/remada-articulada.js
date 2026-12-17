// Remada articulada com apoio no peito (personagem masculino). Meio das costas (romboides/trapézio médio) e dorsais.
// Sentado, peito no apoio acolchoado, pés no chão. Pegadas neutras (palmas para dentro, polegares para cima).
// Máquina de anilhas com dois braços independentes: cada braço gira num pivô alto, à frente; a pegada fica na ponta de baixo
// e as anilhas ficam na ponta de trás (um braço rígido atrás do pivô). Quando ele puxa, a pegada vai para trás e as anilhas SOBEM.
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrarM, em } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const LEAN = 8 * DEG, PY = 0.52, PZ = -0.25;
const L = 0.8, LT = 0.38;            // comprimento do braço (pivô -> pegada) e do braço das anilhas (pivô -> anilhas)
const XH = 0.24, XL = 0.35, XC = 0.47; // x da pegada, do braço da máquina e das colunas

export default {
  id: 'remada-articulada',
  titulo: 'Remada articulada',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [2.5, 1.75, -1.0], alvo: [0.0, 1.05, 0.12], fov: 34 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    marcarMusculosDia2(b, ['dorsaisM', 'meioCostasM']);
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    const U = v(0, Math.cos(LEAN), Math.sin(LEAN));
    // pose fixa do corpo (tudo menos os braços)
    const corpo = () => {
      b.reset();
      b.pelve(v(0, PY, PZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(U));
      b.cabeca(3);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, v(s * 0.17, Ay + 0.06, PZ + 0.40), v(s * 0.1, 1, 0.4));
        b.pe(l, v(s * 0.06 * Lpe, bolaY - Ay, 0.99 * Lpe));
      }
    };
    corpo();
    const shM = wp('upperarm_l').add(wp('upperarm_r')).multiplyScalar(0.5);
    // trajetória da pegada: arco de raio L em torno do pivô
    const zH0 = shM.z + 0.56, zH1 = shM.z + 0.22;
    const ZP = zH1 - 0.12, YP = shM.y - 0.20 + Math.sqrt(L * L - (ZP - zH1) ** 2);
    const beta0 = Math.asin((zH0 - ZP) / L);
    const hand = (q) => { const be = Math.asin((lerp(zH0, zH1, q) - ZP) / L); return { z: ZP + L * Math.sin(be), y: YP - L * Math.cos(be), th: beta0 - be }; };

    b.sombra(2.6, [0, 1.0, 0.1]);
    // base, banco
    scene.add(rbox(1.2, 0.06, 2.1, 0.02, M.gray, 0, 0.03, 0.35));
    scene.add(rbox(0.11, 0.30, 0.11, 0.02, M.white, 0, 0.21, PZ));
    scene.add(rbox(0.46, 0.09, 0.50, 0.035, M.pad, 0, PY - 0.09 - 0.045, PZ + 0.05));
    // apoio do peito: almofada inclinada junto ao peito, braço central que vem de uma coluna na frente (entre os joelhos)
    const padY = shM.y - 0.15, padZ = shM.z + 0.20;
    const pad = rbox(0.30, 0.32, 0.09, 0.035, M.pad, 0, padY, padZ); pad.rotation.x = LEAN; scene.add(pad);
    const ZPOST = PZ + 0.74;
    scene.add(rbox(0.08, padY - 0.06, 0.08, 0.015, M.white, 0, (padY + 0.06) / 2 - 0.0, ZPOST));
    scene.add(rbox(0.07, 0.07, ZPOST - padZ, 0.015, M.white, 0, padY - 0.02, (ZPOST + padZ) / 2 + 0.03));
    // colunas laterais, travessa no topo, eixos dos pivôs
    for (const s of [-1, 1]) {
      scene.add(rbox(0.07, YP + 0.14, 0.07, 0.015, M.white, s * XC, (YP + 0.14) / 2 + 0.03, ZP));
      scene.add(em(cyl(0.045, 0.10, M.steel, 'x'), s * (XL + XC) / 2, YP, ZP));
    }
    scene.add(rbox(2 * XC + 0.07, 0.07, 0.08, 0.015, M.white, 0, YP + 0.14, ZP));
    // braços da máquina (um por lado)
    const lev = {};
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(0, YP, ZP);      // gira em torno do pivô (eixo x)
      // em repouso (th = 0) a pegada está em (z0, y0)
      const be = beta0, hy = -L * Math.cos(be), hz = L * Math.sin(be);
      g.add(between(v(s * XL, 0, 0), v(s * XL, hy + 0.06, hz), 0.02, M.white));
      g.add(between(v(s * XL, hy + 0.06, hz), v(s * XH, hy + 0.06, hz), 0.014, M.steel));
      g.add(between(v(s * XL, hy - 0.06, hz), v(s * XH, hy - 0.06, hz), 0.014, M.steel));
      g.add(between(v(s * XL, hy - 0.06, hz), v(s * XL, hy + 0.06, hz), 0.014, M.steel));
      const gr = cyl(0.0175, 0.12, M.pad, 'y'); gr.position.set(s * XH, hy, hz); g.add(gr);
      // braço das anilhas, para trás do pivô, com o pino e três anilhas
      g.add(between(v(s * XL, 0, 0), v(s * XL, 0, -LT), 0.02, M.white));
      g.add(between(v(s * 0.33, 0, -LT), v(s * 0.58, 0, -LT), 0.016, M.steel));
      [0.40, 0.45, 0.50].forEach((x, i) => { const pl = cyl(0.15, 0.04, i % 2 ? M.gray : M.dark, 'x'); pl.position.set(s * x, 0, -LT); g.add(pl); });
      scene.add(g); lev[s] = g;
    }
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      corpo();
      const h = hand(p);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const G = v(s * XH, h.y, h.z);
        const palma = v(-s, 0, 0), pole = v(s * 0.3, -0.8, -0.6);
        const f0 = v(-s * 0.05, 0, 1).normalize();
        const p0 = G.clone().addScaledVector(f0, -0.115).addScaledVector(palma, -0.03);
        const cot = b.braco(l, p0, pole);
        const f = p0.clone().sub(cot).normalize();
        const punho = G.clone().addScaledVector(f, -0.115).addScaledVector(palma, -0.03);
        agarrarM(b, l, punho, f, palma, v(0, 1, 0), v(0, 1, 0), pole);
        lev[s].rotation.x = h.th;
      }
      scene.updateMatrixWorld(true);
    };
  },
};
