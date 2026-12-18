// Remada baixa sentada com triângulo (personagem masculino). Dorsais e meio das costas.
// Pés no apoio, joelhos levemente dobrados, coluna neutra. Puxa o triângulo até o abdome, juntando as escápulas no fim; volta controlando.
// Cabo: triângulo -> polia baixa -> sobe até a polia do topo -> desce até a pilha (comprimento total constante; a pilha sobe quando o triângulo vem).
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrarM, torreM, sobeTorre, caboPoli, caboPolia, arcoPts, em } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const PY = 0.40, PZ = -0.50, ZPOL = 1.30, YC = 0.70, R1 = 0.06, R2 = 0.09, ALT = 1.7;
const YPOL = YC + R1;               // polia de saída na altura do triângulo: cabo horizontal (tangente por baixo da polia)
const Z0 = ZPOL + R1;                 // cabo sobe em z = Z0
const ZS = Z0 + 2 * R2;               // pilha logo abaixo do lado de fora da polia de cima
const YP2 = ALT + 0.05 + 0.035 + R2;  // centro da polia de cima

export default {
  id: 'remada-baixa-triangulo',
  titulo: 'Remada baixa com triângulo',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [2.2, 2.0, -2.3], alvo: [0.0, 0.95, 0.3], fov: 38 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.8, [0, 0.4, 0.4]);
    marcarMusculosDia2(b, ['dorsaisM', 'meioCostasM']);
    const { tornozeloY: Ay, pe: Lpe } = medidas;
    scene.add(rbox(0.5, 0.06, 2.6, 0.02, M.gray, 0, 0.03, 0.6));
    scene.add(rbox(0.44, 0.09, 0.40, 0.035, M.pad, 0, PY - 0.09 - 0.045, PZ));
    scene.add(rbox(0.11, 0.20, 0.11, 0.02, M.white, 0, 0.16, PZ));
    const ZF = PZ + 0.86, XP = 0.16, TILT = 20 * DEG;
    const uP = v(0, Math.cos(TILT), -Math.sin(TILT)), mP = v(0, -Math.sin(TILT), -Math.cos(TILT));
    const tornozelo = (s) => v(s * XP, 0.43, ZF - 0.07);
    for (const s of [-1, 1]) {
      const A = tornozelo(s);
      const centro = A.clone().addScaledVector(uP, Lpe * 0.85).addScaledVector(mP, -(Ay + 0.03));
      const plac = rbox(0.15, 0.36, 0.06, 0.02, M.pad, centro.x, centro.y, centro.z);
      plac.rotation.x = -TILT; scene.add(plac);
      scene.add(rbox(0.05, centro.y - 0.14, 0.05, 0.01, M.white, s * XP, (centro.y - 0.14) / 2, centro.z + 0.12));
    }
    scene.add(rbox(0.12, 0.06, 0.16, 0.02, M.white, 0, 0.09, ZF + 0.1));
    // polia baixa (duas bochechas) e polia do topo (suporte ligado ao topo da torre)
    for (const sx of [-1, 1]) scene.add(rbox(0.025, YPOL + 0.12, 0.2, 0.01, M.white, sx * 0.07, (YPOL + 0.12) / 2, ZPOL + 0.02));
    scene.add(em(cyl(R1, 0.03, M.steel, 'x'), 0, YPOL, ZPOL));
    scene.add(em(cyl(R2, 0.03, M.steel, 'x'), 0, YP2, Z0 + R2));
    for (const sx of [-1, 1]) scene.add(rbox(0.025, 0.16, 0.34, 0.01, M.white, sx * 0.045, YP2 - 0.02, Z0 + R2 + 0.1));
    const tp = torreM(0, ZS, ALT); scene.add(tp.grupo);
    // triângulo: duas pegadas verticais, V para cima até o anel do cabo
    const tri = new THREE.Group();
    for (const s of [-1, 1]) {
      const gr = cyl(0.018, 0.11, M.pad, 'y'); gr.position.set(s * 0.055, 0, 0); tri.add(gr);
      tri.add(between(v(s * 0.055, 0.055, 0), v(0, 0.055, 0.1), 0.0135, M.steel));
      tri.add(between(v(s * 0.055, -0.055, 0), v(s * 0.055, 0.055, 0), 0.0135, M.steel));
    }
    tri.add(between(v(-0.055, -0.055, 0), v(0.055, -0.055, 0), 0.0135, M.steel));
    scene.add(tri);
    const cabo = caboPoli(scene, 1 + 4 + 1 + 6 + 1);
    const C1 = v(0, YPOL, ZPOL), C2 = v(0, YP2, Z0 + R2);
    const A1 = v(0, YPOL, Z0), A2 = v(0, YP2, Z0), A3 = v(0, YP2, ZS);
    const arco2 = arcoPts(C2, R2, { a1: Math.PI, arco: Math.PI, ccw: false }, 6);   // de z0 (esquerda) por cima até ZS (direita)
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      b.pelve(v(0, PY, PZ));
      const lean = lerp(22, -4, p) * DEG;
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.cos(lean), Math.sin(lean))));
      b.cabeca(lerp(0, 2, p) - lean / DEG * 0.4);
      // escápulas se juntam no fim: ombros vão para trás
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const alvo = wp('upperarm_' + l).add(v(-s * 0.012 * p, -0.004 * p, -0.045 * p));
        aim('clavicle_' + l, 'upperarm_' + l, alvo);
      }
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, tornozelo(s), v(s * 0.05, 1, 0.2));
        b.pe(l, uP);
      }
      const shM = wp('upperarm_l').add(wp('upperarm_r')).multiplyScalar(0.5);
      const Lb = medidas.braco + medidas.antebraco, y0 = YC - 0.055;
      const zIni = shM.z + Math.sqrt(Math.max((0.97 * Lb) ** 2 - (shM.y - y0) ** 2 - 0.14 ** 2, 0.04)) + 0.115;   // início: braços totalmente estendidos
      const z = lerp(zIni, shM.z + 0.30, p);
      const y = YC - 0.055;          // altura constante: cabo horizontal do começo ao fim
      const Gm = v(0, y, z);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const dedos = v(0, 0, 1), palma = v(-s, 0, 0);
        const G = v(s * 0.055, y, z);
        const punho = G.clone().addScaledVector(dedos, -0.115).addScaledVector(palma, -0.03);
        agarrarM(b, l, punho, dedos, palma, v(0, 1, 0), v(0, 1, 0), v(s * 0.7, -0.2, -0.6));
      }
      tri.position.copy(Gm);
      const apice = v(0, y + 0.055, z + 0.1);
      const apice0 = v(0, y + 0.055, 0.35 + 0.1);   // referência fixa (não depende da inclinação do tronco)
      const r = caboPolia(apice, C1, R1, true, 90), r0 = caboPolia(apice0, C1, R1, true, 90);
      const dy = (apice.distanceTo(r.T1) + R1 * r.arco) - (apice0.distanceTo(r0.T1) + R1 * r0.arco);   // cabo total constante: a pilha sobe o que o lado da mão ganha
      const fim = sobeTorre(tp, dy, 6);
      cabo([apice, ...arcoPts(C1, R1, r, 4), A2, ...arco2, fim]);
      scene.updateMatrixWorld(true);
    };
  },
};
