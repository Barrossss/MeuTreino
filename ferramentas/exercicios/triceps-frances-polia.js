// Tríceps francês na polia (personagem masculino), sem barra: pegador curto simples, duas mãos. Destaque: tríceps (cabeça longa).
// De costas para a torre, polia na altura da cintura. Cotovelos para a frente e para cima, perto das orelhas, FIXOS.
// Estende os braços para cima e à frente, acima da cabeça, e volta. O cabo sai das mãos, desce por trás e vai à polia.
// Cabo: pegador -> polia baixa (cintura) -> sobe -> polia 2 -> polia 1 (topo) -> pilha. Comprimento constante.
import { THREE, DEG, M, v, rbox, cyl, between, idaEVolta, lerp } from '../base.js';
import { agarrarM, torreM, sobeTorre, caboPoli, em } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';
import { marcarTricepsM, tangente, arco, polia } from '../equipamentos-masc-triceps.js';

const LEAN = 10 * DEG, R = 0.06, YP = 2.05, ZS = -1.1;
const PA = new THREE.Vector3(0, YP, ZS + R);            // sobre a pilha
const PB = new THREE.Vector3(0, YP, ZS + 0.21);         // na frente
const PC = new THREE.Vector3(0, 1.8, ZS + 0.33);        // polia do carrinho (acima da cabeça)
const GX = 0.075;                                       // cada mão a 7,5 cm do centro do pegador

export default {
  id: 'triceps-frances-polia',
  titulo: 'Tríceps francês na polia',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [3.2, 1.7, 1.0], alvo: [0.0, 1.2, -0.5], fov: 42 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.8, [0, 0.9, -0.4]);
    marcarTricepsM(b);
    const { braco, antebraco } = medidas;
    // torre atrás dele
    scene.add(rbox(0.9, 0.06, 0.9, 0.02, M.gray, 0, 0.03, ZS - 0.06));
    for (const s of [-1, 1]) {
      scene.add(rbox(0.07, 2.3, 0.07, 0.015, M.white, s * 0.36, 1.15, ZS - 0.14));
      scene.add(rbox(0.06, 2.3, 0.06, 0.015, M.white, s * 0.23, 1.15, ZS + 0.21));          // trilhos do carrinho
    }
    const YB = YP + 0.13, zf = ZS + 0.21;
    scene.add(rbox(0.8, 0.07, 0.09, 0.02, M.white, 0, YB, ZS - 0.14));
    scene.add(rbox(0.09, 0.09, zf - (ZS - 0.14) + 0.09, 0.02, M.white, 0, YB, (zf + ZS - 0.14) / 2 - 0.0));
    scene.add(rbox(0.52, 0.07, 0.06, 0.015, M.white, 0, YB, zf));
    scene.add(rbox(0.52, 0.09, 0.05, 0.015, M.gray, 0, PC.y, zf));                          // carrinho
    polia(scene, PA, R); polia(scene, PB, R); polia(scene, PC, R);
    const tp = torreM(0, ZS, 1.9); scene.add(tp.grupo);
    // pegador curto simples (reto, empunhadura emborrachada, argola ao centro)
    const peg = new THREE.Group();
    peg.add(cyl(0.013, 0.3, M.steel, 'x'));
    for (const s of [-1, 1]) { peg.add(em(cyl(0.0175, 0.11, M.pad, 'x'), s * GX, 0, 0)); peg.add(em(cyl(0.021, 0.012, M.dark, 'x'), s * 0.14, 0, 0)); }
    scene.add(peg);
    const elo = between(v(0, 0, 0), v(0, 0.05, 0), 0.01, M.steel); scene.add(elo);
    const cabo = caboPoli(scene, 17);

    const maos = (p) => {
      const gam = lerp(262, 398, p) * DEG;           // antebraço no plano sagital: 0 = para cima, 90 = frente, 270 = para trás
      const r = [];
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const ud = v(-0.15 * s, Math.cos(18 * DEG), Math.sin(18 * DEG)).normalize();
        const E = sh.clone().addScaledVector(ud, braco);                 // cotovelo fixo, para cima e à frente
        const f0 = v(0, Math.cos(gam), Math.sin(gam));
        let fx = (s * GX - E.x) / antebraco; fx = Math.max(-0.45, Math.min(0.45, fx));
        const k = Math.sqrt(1 - fx * fx);
        const f = v(fx, f0.y * k, f0.z * k);
        const punho = E.clone().addScaledVector(f, antebraco);
        const dedos = f.clone();
        const palma = v(0, Math.cos(gam + 90 * DEG * 0) * 0, 0);
        // palma perpendicular aos dedos, no plano sagital, voltada para cima/trás (o pegador fica do lado do cabo)
        palma.set(0, -Math.sin(gam), Math.cos(gam)).normalize();
        const G = punho.clone().addScaledVector(dedos, 0.115).addScaledVector(palma, 0.03);
        r.push({ s, l, sh, E, punho, dedos, palma, G, f });
      }
      return r;
    };
    const comprimento = (m) => {
      const c = m[0].G.clone().lerp(m[1].G, 0.5);
      const hd = P_(PC).sub(c).normalize();
      const A = c.clone().addScaledVector(hd, 0.06);
      return { A, c, hd, t: tangente(A, PC, R, 'baixo', 5) };
    };
    const P_ = (x) => x.clone();
    let L0 = null;
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      aim('spine_01', 'spine_03', wp('spine_01').add(v(0, Math.cos(LEAN), Math.sin(LEAN))));
      b.cabeca(12);
      if (L0 === null) L0 = comprimento(maos(0)).t.len;
      const m = maos(p);
      for (const o of m) {
        const mid = o.sh.clone().add(o.punho).multiplyScalar(0.5);
        const pole = o.E.clone().sub(mid);
        const polegar = new THREE.Vector3().crossVectors(o.dedos, o.palma).multiplyScalar(-o.s);
        agarrarM(b, o.l, o.punho, o.dedos, o.palma, polegar, v(1, 0, 0), pole, { polegarCurva: [-35, 0, 30] });
      }
      const { A, c, hd, t } = comprimento(m);
      peg.position.copy(c);
      elo.position.copy(c).addScaledVector(hd, 0.03);
      elo.quaternion.setFromUnitVectors(v(0, 1, 0), hd);
      const dy = t.len - L0;
      const fim = sobeTorre(tp, dy, 6);
      cabo([...t.pts, ...arco(new THREE.Vector3(0, YP, ZS + 0.21), R, 0, 90, 4), ...arco(PA, R, 90, 180, 4), fim]);
      scene.updateMatrixWorld(true);
    };
  },
};
