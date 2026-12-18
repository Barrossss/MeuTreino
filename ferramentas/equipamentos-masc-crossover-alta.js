// Crossover de polias (personagem masculino): duas torres com pilha de pesos, polias que giram (swivel) e alças.
// Cópia para crossover-polia-alta (mãos sobem só até a altura dos ombros). Não altera nenhum arquivo compartilhado.
//
// Caminho do cabo (cada lado), comprimento total constante => a pilha sobe exatamente o que o cabo sai:
//   pilha -> sobe reto -> polia A (topo da torre) -> horizontal para a frente -> polia B -> desce reto pela coluna da frente
//   -> polia giratória do carrinho (no alto ou embaixo) -> alça (anel na ponta do cabo).
// A polia giratória gira em volta do cabo vertical para ficar sempre no plano do cabo que vai à mão,
// e o cabo sai tangente à roda (cálculo exato da tangente), portanto esticado e alinhado.
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from './base.js';
import { marcarMusculosCrossover } from './musculos-masc-crossover.js';
import { agarrarM, torreM, sobeTorre, caboPoli, em } from './equipamentos-masc.js';
import { personagemMasc } from './personagem-masc.js';

const XS = 0.92, ZS = -0.52, ZF = -0.16;     // torre (centro da pilha) e coluna da frente (onde o cabo desce)
const YA = 2.12, RA = 0.05, RC = 0.045;      // altura das polias do topo, raios
const TWO_PI = Math.PI * 2;

export function crossover({ id, titulo, alta, musculos, camera }) {
  const YC = alta ? 1.95 : 0.30;             // altura da polia giratória
  return {
    id, titulo, musculos: [], personagem: personagemMasc, camera,
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      b.sombra(2.8, [0, 0.9, 0.0]);
      marcarMusculosCrossover(b, musculos);
      const { tornozeloY: Ay, bolaY, pe: Lpe, braco, antebraco } = medidas;
      const Ltot = braco + antebraco;

      // ---------- máquina ----------
      const torres = {}, rodas = {}, aneis = {};
      scene.add(rbox(2 * XS + 0.5, 0.05, 0.14, 0.015, M.gray, 0, 0.025, ZS));       // base ligando as torres
      scene.add(rbox(2 * XS + 0.5, 0.06, 0.10, 0.02, M.white, 0, 2.03, ZS - 0.095));  // travessa do topo (atrás das pilhas)
      for (const s of [-1, 1]) {
        const xs = s * XS;
        const t = torreM(xs, ZS, 1.9); scene.add(t.grupo); torres[s] = t;
        scene.add(rbox(0.09, 0.05, ZF - ZS + 0.12, 0.015, M.white, xs, YA - 0.065, (ZS + ZF) / 2 + 0.06));   // braço do topo
        scene.add(em(cyl(RA, 0.024, M.steel, 'x'), xs, YA, ZS + RA));    // polia A
        scene.add(em(cyl(RA, 0.024, M.steel, 'x'), xs, YA, ZF - RA));    // polia B
        for (const z of [ZS + RA, ZF - RA]) scene.add(em(cyl(0.012, 0.05, M.dark, 'x'), xs, YA, z));
        scene.add(rbox(0.075, YA - 0.04, 0.06, 0.012, M.white, xs, (YA - 0.04) / 2 + 0.02, ZF - 0.075));   // coluna da frente
        scene.add(rbox(0.11, 0.05, 0.36, 0.015, M.gray, xs, 0.025, ZF - 0.075));                            // pé da coluna
        // carrinho (bloco que corre na coluna) + roda giratória
        scene.add(rbox(0.10, 0.15, 0.08, 0.015, M.gray, xs, YC, ZF - 0.075));
        scene.add(em(cyl(0.011, 0.07, M.steel, 'y'), xs, YC, ZF + 0.0));                                // pino do giro (por onde desce o cabo)
        const g = new THREE.Group(); g.add(cyl(RC, 0.022, M.steel, 'x')); g.add(cyl(0.014, 0.034, M.dark, 'x'));
        const yoke = box(0.006, 0.02, RC * 2.2, M.dark, 0.018, 0, 0); const yoke2 = box(0.006, 0.02, RC * 2.2, M.dark, -0.018, 0, 0);
        scene.add(g); rodas[s] = g;
      }

      // alças: barra de pegada (eixo local y), hastes e anel onde prende o cabo (+y)
      const alca = {};
      for (const s of [-1, 1]) {
        const g = new THREE.Group();
        g.add(cyl(0.0165, 0.125, M.pad, 'y'));
        for (const k of [-1, 1]) g.add(em(cyl(0.021, 0.012, M.dark, 'y'), 0, k * 0.066, 0));
        g.add(between(v(0, 0.07, 0), v(0, 0.108, 0), 0.0055, M.steel));
        const anel = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0045, 8, 16), M.steel); anel.castShadow = true;
        anel.position.set(0, 0.118, 0); anel.rotation.y = Math.PI / 2; g.add(anel);
        scene.add(g); alca[s] = g;
      }
      const cabos = { '-1': caboPoli(scene, 16), '1': caboPoli(scene, 16) };

      // ---------- cabo: tangente da roda giratória até a alça ----------
      function trajeto(s, Q) {
        const xs = s * XS;
        const ex0 = Q.x - xs, ez0 = Q.z - ZF, uh = Math.hypot(ex0, ez0);
        const ex = ex0 / uh, ez = ez0 / uh;
        const al = Math.atan2(Q.y - YC, uh - RC), d = Math.hypot(uh - RC, Q.y - YC);
        const th = al - Math.acos(RC / d);                        // sentido anti-horário (cabo desce pela esquerda da roda)
        const arco = Math.max(0.05, (((th - Math.PI) % TWO_PI) + TWO_PI) % TWO_PI);
        const T = (t) => { const u = RC + RC * Math.cos(t), y = YC + RC * Math.sin(t); return v(xs + ex * u, y, ZF + ez * u); };
        const livre = T(th).distanceTo(Q);
        return { ex, ez, arco, th, comp: RC * arco + livre, T, pts: [] };
      }
      function polilinha(s, tr, topo, Q) {
        const xs = s * XS, P = [topo, v(xs, YA, ZS)];
        for (let k = 1; k <= 3; k++) { const t = Math.PI - (k * Math.PI / 2) / 3; P.push(v(xs, YA + RA * Math.sin(t), ZS + RA + RA * Math.cos(t))); }
        for (let k = 0; k <= 3; k++) { const t = Math.PI / 2 -(k * Math.PI / 2) / 3; P.push(v(xs, YA + RA * Math.sin(t), ZF - RA + RA * Math.cos(t))); }
        P.push(v(xs, YC, ZF));
        for (let k = 1; k <= 6; k++) P.push(tr.T(Math.PI + (tr.arco * k) / 6));
        P.push(Q);
        return P;
      }

      // ---------- pose ----------
      const nL = alta ? { ini: v(0.93, -0.05, -0.2), fimY: -0.86, fimZ: 0.50 } : { ini: v(0.45, -0.86, -0.18), fimY: -0.08, fimZ: 0 };
      const LEAN = 14 * DEG, Lperna = medidas.coxa + medidas.canela;
      const base = { '-1': Infinity, '1': Infinity };
      let calibrando = true;
      const pose = (u) => {
        const p = idaEVolta(u, 0.45, 0.54);
        b.reset();
        const U = v(0, Math.cos(LEAN), Math.sin(LEAN));
        const alvos = { 1: v(0.13, Ay, 0.26), '-1': v(-0.13, Ay, -0.22) };
        let y = medidas.pelveY;
        for (let it = 0; it < 6; it++) {
          b.reset(); b.pelve(v(0, y, 0)); aim('pelvis', 'spine_03', wp('pelvis').add(U));
          let w = -1;
          for (const s of [-1, 1]) w = Math.max(w, wp('thigh_' + b.lado(s)).distanceTo(alvos[s]) - 0.955 * Lperna);
          if (Math.abs(w) < 0.002) break;
          y -= w;
        }
        b.cabeca(3);
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          b.perna(l, alvos[s], v(s * 0.12, 0.1, 1));
          b.pe(l, v(s * 0.05 * Lpe, bolaY - Ay, 0.99 * Lpe));
        }
        const lens = {}, tops = {};
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const S = wp('upperarm_' + l);
          const rw = Ltot * (0.95 - 0.07 * Math.sin(Math.PI * p));
          const d0 = v(s * nL.ini.x, nL.ini.y, nL.ini.z).normalize();
          const dx = (s * 0.085 - S.x) / rw;
          const yy = alta ? nL.fimY : nL.fimY, rest = Math.sqrt(Math.max(0, 1 - dx * dx - yy * yy));
          const d1 = v(dx, yy, rest).normalize();
          const q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(d0, d1), p);
          const d = d0.clone().applyQuaternion(q);
          const punho = S.clone().addScaledVector(d, rw);
          let pn = v(-s, alta ? -0.2 : 0.15, 0); pn.addScaledVector(d, -pn.dot(d)).normalize();
          const G = punho.clone().addScaledVector(d, 0.115).addScaledVector(pn, 0.03);
          let ax = new THREE.Vector3().crossVectors(d, pn).normalize();
          const polegar = v(0, d.z, -d.y).normalize();
          if (ax.dot(polegar) < 0) ax.negate();
          const pole = alta ? v(s * lerp(0.2, 0.6, p), lerp(-0.6, -0.3, p), lerp(-0.8, -0.7, p)) : v(s * lerp(0.6, 0.6, p), lerp(-0.2, -1, p), lerp(-0.8, -0.2, p));
          agarrarM(b, l, punho, d, pn, ax, ax, pole);
          const eixoCarr = v(s * XS, YC, ZF);
          const sg = ax.dot(eixoCarr.clone().sub(G).normalize()) >= 0 ? 1 : -1;
          const Q = G.clone().addScaledVector(ax, sg * 0.118);
          const tr = trajeto(s, Q);
          lens[s] = tr.comp;
          // alça
          const ah = alca[s]; ah.position.copy(G);
          ah.quaternion.setFromUnitVectors(v(0, 1, 0), ax.clone().multiplyScalar(sg));
          // roda giratória
          const rg = rodas[s]; rg.position.set(s * XS + tr.ex * RC, YC, ZF + tr.ez * RC); rg.rotation.y = Math.atan2(-tr.ex, -tr.ez);
          tops[s] = { tr, s, Q };
        }
        if (calibrando) { for (const s of [-1, 1]) base[s] = Math.min(base[s], lens[s]); return; }
        scene.updateMatrixWorld(true);
        for (const s of [-1, 1]) {
          const { tr, Q } = tops[s];
          const topo = sobeTorre(torres[s], lens[s] - base[s], 6);
          cabos[s](polilinha(s, tr, topo, Q));
        }
        scene.updateMatrixWorld(true);
      };
      for (let k = 0; k < 48; k++) pose(k / 48);
      calibrando = false;
      return pose;
    },
  };
}
