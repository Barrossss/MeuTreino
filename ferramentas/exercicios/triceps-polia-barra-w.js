// Tríceps na polia alta com barra W (personagem masculino). Destaque: tríceps.
// Em pé, de frente para a torre, tronco levemente inclinado, cotovelos colados ao tronco e FIXOS.
// Empurra a barra para baixo até estender os braços e volta até o antebraço ficar um pouco acima da horizontal.
// Cabo: barra -> polia 1 (alta, na frente) -> polia 2 (sobre a pilha) -> pilha. Comprimento total constante: a pilha sobe quando a barra desce.
import { THREE, DEG, M, v, rbox, cyl, idaEVolta, lerp } from '../base.js';
import { agarrarM, torreM, sobeTorre, caboPoli, em, barraW } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';
import { marcarTricepsM, tangente, arco, polia } from '../equipamentos-masc-triceps.js';

const LEAN = 14 * DEG, RP = 0.06, YP = 2.05, ZP1 = 0.38, ZP2 = 0.88, ZS = ZP2 + RP, ZC = ZP2 + 0.14;
const GX = 0.235;   // pegada: centro da mão em x

export default {
  id: 'triceps-polia-barra-w',
  titulo: 'Tríceps na polia com barra W',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [2.6, 1.9, -1.4], alvo: [0.0, 1.15, 0.5], fov: 32 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.6, [0, 0.9, 0.5]);
    marcarTricepsM(b);
    const { braco, antebraco } = medidas;
    // estrutura da torre
    scene.add(rbox(0.9, 0.06, 0.9, 0.02, M.gray, 0, 0.03, ZS + 0.04));
    for (const s of [-1, 1]) scene.add(rbox(0.07, 2.3, 0.07, 0.015, M.white, s * 0.36, 1.15, ZC));
    const YB = YP + 0.13;
    scene.add(rbox(0.8, 0.07, 0.09, 0.02, M.white, 0, YB, ZC));
    scene.add(rbox(0.09, 0.09, ZC - ZP1 + 0.1, 0.02, M.white, 0, YB, (ZC + ZP1) / 2 - 0.05));
    const C1 = new THREE.Vector3(0, YP, ZP1), C2 = new THREE.Vector3(0, YP, ZP2);
    polia(scene, C1, RP); polia(scene, C2, RP);
    const tp = torreM(0, ZS, 1.9); scene.add(tp.grupo);
    const barra = barraW(); scene.add(barra);
    const cabo = caboPoli(scene, 13);
    const arco2 = (n) => arco(C2, RP, 90, 0, n);

    // posição das mãos em função de p (0 = começo, 1 = braços estendidos)
    const maos = (p) => {
      const th = lerp(104, 4, p) * DEG;            // antebraço: 0 = para baixo, 90 = horizontal
      const ph = lerp(100, 55, p) * DEG;           // dedos: ângulo da mão (pulso levemente estendido no fim)
      const r = [];
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const ud = v(s * 0.12, -1, 0).normalize();
        const E = sh.clone().addScaledVector(ud, braco);                  // cotovelo: fixo junto ao tronco
        const f0 = v(0, -Math.cos(th), Math.sin(th));
        let fx = (s * GX - E.x) / antebraco; fx = Math.max(-0.5, Math.min(0.5, fx));
        const k = Math.sqrt(1 - fx * fx);
        const f = v(fx, f0.y * k, f0.z * k);
        const punho = E.clone().addScaledVector(f, antebraco);
        const dedos = v(0, -Math.cos(ph), Math.sin(ph)), palma = v(0, -Math.sin(ph), -Math.cos(ph));
        const G = punho.clone().addScaledVector(dedos, 0.115).addScaledVector(palma, 0.03);
        r.push({ s, l, sh, E, punho, dedos, palma, G });
      }
      return r;
    };
    const comprimento = (m) => {
      const c = m[0].G.clone().lerp(m[1].G, 0.5);
      const A = v(0, c.y + 0.05, c.z);
      return { A, c, t: tangente(A, C1, RP, 'esq', 6) };
    };
    let L0 = null;
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      aim('spine_01', 'spine_03', wp('spine_01').add(v(0, Math.cos(LEAN), Math.sin(LEAN))));
      b.cabeca(6);
      if (L0 === null) L0 = comprimento(maos(0)).t.len;
      const m = maos(p);
      for (const o of m) {
        const mid = o.sh.clone().add(o.punho).multiplyScalar(0.5);
        const pole = o.E.clone().sub(mid);
        agarrarM(b, o.l, o.punho, o.dedos, o.palma, v(-o.s, 0, 0), v(1, 0, 0), pole, { polegarCurva: [-35, 0, 30] });
      }
      const { A, c, t } = comprimento(m);
      barra.position.set(0, c.y, c.z);
      const dy = t.len - L0;
      const fim = sobeTorre(tp, dy, 6);
      cabo([...t.pts, ...arco2(4), fim]);
      scene.updateMatrixWorld(true);
    };
  },
};
