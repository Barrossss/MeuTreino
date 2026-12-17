// Crucifixo invertido no peck deck (personagem masculino). Deltoide posterior.
// Sentado de frente para o encosto (peito apoiado no apoio), braços estendidos à frente, na altura dos ombros,
// cotovelos levemente flexionados. Abre os braços para trás em arco até a linha dos ombros e volta controlado.
// Máquina: dois braços com eixos verticais acima dos ombros (presos a um arco que vem de uma coluna atrás do banco);
// cada braço leva uma haste vertical que é a pegada (palmas uma de frente para a outra, polegar para cima).
// Cada eixo tem um tambor; o cabo sai do tambor, passa por uma polia no topo da torre e desce até a pilha:
// ao abrir, o tambor solta cabo (raio x ângulo) e a pilha sobe exatamente esse tanto.
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrarM, torreM, sobeTorre, caboPoli, em } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

const LEAN = 14 * DEG, PY = 0.52, PZ = 0;
const SX = 0.212, SY = 1.006, SZ = 0.032;      // ombro (medido na pose sentada)
const R = 0.585;                               // do eixo ao centro da pegada
const TH0 = 6 * DEG, TH1 = 92 * DEG;           // ângulo do braço da máquina (0 = para frente)
const YL = 1.46, YARCO = 1.56, YD = 1.66, RD = 0.09;   // altura da barra, do arco e do tambor; raio do tambor
const ZT = 1.3, YQ = 2.08;                     // torre (z) e altura da polia do topo

export default {
  id: 'crucifixo-invertido',
  titulo: 'Crucifixo invertido (peck deck)',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [0.0, 3.0, -2.0], alvo: [0.05, 1.0, 0.5], fov: 38 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.8, [0, 0.9, 0.5]);
    marcarMusculosDia2(b, ['deltoidePosteriorM']);
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    // ---- estrutura ----
    scene.add(rbox(0.9, 0.06, 2.1, 0.02, M.gray, 0, 0.03, 0.5));
    scene.add(rbox(0.11, 0.30, 0.11, 0.02, M.white, 0, 0.21, PZ - 0.02));
    scene.add(rbox(0.46, 0.09, 0.50, 0.035, M.pad, 0, PY - 0.09 - 0.045, PZ + 0.03));
    // apoio do peito + coluna
    const ZP = 0.20;
    scene.add(rbox(0.24, 0.30, 0.09, 0.03, M.pad, 0, 0.92, ZP));
    scene.add(rbox(0.09, 0.90, 0.09, 0.015, M.white, 0, 0.48, ZP + 0.14));
    scene.add(rbox(0.09, 0.09, 0.16, 0.015, M.white, 0, 0.92, ZP + 0.06));
    // duas colunas atrás do banco e, de cada uma, um braço de apoio para cada eixo
    const ZR = -0.42, XC = 0.52;
    for (const s of [-1, 1]) {
      scene.add(rbox(0.08, YARCO + 0.03, 0.08, 0.015, M.white, s * XC, (YARCO + 0.03) / 2, ZR));
      scene.add(rbox(0.07, 0.06, SZ - ZR + 0.07, 0.012, M.white, s * SX, YARCO, (SZ + ZR) / 2));
      scene.add(rbox(XC - SX + 0.04, 0.06, 0.07, 0.012, M.white, s * (XC + SX) / 2, YARCO, ZR));
    }
    // ---- torre de pesos (à frente) ----
    const tp = torreM(0, ZT, 1.9); scene.add(tp.grupo);
    const cabo = { l: caboPoli(scene, 2), r: caboPoli(scene, 2) };
    // ---- braços da máquina, tambores, polias ----
    const alav = {}, tambor = {}, Tp = {}, Qp = {};
    for (const s of [-1, 1]) {
      const l = b.lado(s);
      const g = new THREE.Group(); g.position.set(s * SX, 0, SZ); scene.add(g);
      g.add(between(v(0, YL, 0), v(0, YL, R), 0.015, M.steel));            // barra
      g.add(em(cyl(0.03, 0.05, M.white, 'y'), 0, YL, 0));                  // cubo
      g.add(between(v(0, 0.92, R), v(0, YL, R), 0.0175, M.steel));         // haste/pegada vertical
      const pega = cyl(0.0185, 0.2, M.pad, 'y'); pega.position.set(0, 1.0, R); g.add(pega);
      alav[l] = g;
      scene.add(em(cyl(0.012, YD - YL + 0.02, M.steel, 'y'), s * SX, (YD + YL) / 2, SZ));   // eixo
      const dr = new THREE.Group(); dr.position.set(s * SX, YD, SZ);
      dr.add(cyl(RD, 0.05, M.gray, 'y'));
      const marca = box(0.018, 0.056, 0.018, M.dark, RD * 0.8, 0, 0); dr.add(marca);
      scene.add(dr); tambor[l] = dr;
      // polia do topo (junto ao centro da torre)
      const qx = s * 0.022;
      scene.add(em(cyl(0.032, 0.014, M.steel, 'x'), qx, YQ - 0.04, ZT));
      Qp[l] = v(qx, YQ - 0.008, ZT);
      // ponto de tangência fixo do cabo no tambor (o centro do tambor não se move)
      const D = v(s * SX, YD, SZ), Q = Qp[l];
      const dx = Q.x - D.x, dz = Q.z - D.z, dist = Math.hypot(dx, dz), al = Math.atan2(dz, dx), be = Math.acos(RD / dist);
      // o tambor gira no sentido de φ: dφ = -s·dθ; o cabo sai quando a velocidade da superfície em T aponta para Q
      const sentido = -s;
      let melhor = null;
      for (const sg of [-1, 1]) {
        const ph = al + sg * be;
        const T = v(D.x + RD * Math.cos(ph), YD, D.z + RD * Math.sin(ph));
        const vel = v(-Math.sin(ph) * sentido, 0, Math.cos(ph) * sentido);
        const u = Q.clone().sub(T).setY(0).normalize();
        if (!melhor || vel.dot(u) > melhor.d) melhor = { T, d: vel.dot(u) };
      }
      Tp[l] = melhor.T; if (melhor.d <= 0) throw new Error('tambor solta cabo no sentido errado: ' + melhor.d);
    }
    const placaY0 = tp.topo0;
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      b.pelve(v(0, PY, PZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.cos(LEAN), Math.sin(LEAN))));
      b.cabeca(3);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, v(s * 0.2, Ay + 0.06, PZ + 0.40), v(s * 0.1, 1, 0.5));
        b.pe(l, v(s * 0.03 * Lpe, bolaY - Ay, 0.99 * Lpe));
      }
      const th = lerp(TH0, TH1, p);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const d = v(s * Math.sin(th), 0, Math.cos(th));
        const pal = v(-s * Math.cos(th), 0, Math.sin(th));
        const G = v(s * SX + s * R * Math.sin(th), 1.0, SZ + R * Math.cos(th));
        const punho = G.clone().addScaledVector(d, -0.115).addScaledVector(pal, -0.03);
        agarrarM(b, l, punho, d, pal, v(0, 1, 0), v(0, 1, 0), v(s * 0.3, -1, -0.3));
        alav[l].rotation.y = s * th;
        tambor[l].rotation.y = s * th;
      }
      const dy = RD * (th - TH0);          // cabo solto = raio do tambor x ângulo girado
      const fim = sobeTorre(tp, dy, 6);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        cabo[l]([Tp[l], Qp[l], v(s * 0.022, fim.y, fim.z)]);
      }
      scene.updateMatrixWorld(true);
    };
  },
};
