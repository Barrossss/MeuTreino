// Rosca bíceps na polia baixa com barra W (personagem masculino). Bíceps.
// Em pé de frente para a torre, a um passo, pés na largura do quadril, tronco ereto, cotovelos fixos junto ao corpo.
// Pegada supinada (palmas para cima) no trecho inclinado da barra W. A barra sobe até perto do peito e desce controlada.
// Cabo sempre esticado: barra -> polia baixa -> polia sob a pilha -> topo -> pilha. A pilha sobe quando a barra sobe.
import { DEG, M, v, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { agarrarM, PEGADA } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';
import { barraWM, pegadaW, ANEL_Y, montarEstacao } from '../equipamentos-masc-rosca-polia-barra-w.js';

const EX = 0.03, EZ = 0.045;       // cotovelo em relação ao ombro (x para fora, z para a frente)
const T0 = 9, T1 = 132;            // ângulo do antebraço (0 = para baixo, 90 = horizontal)

export default {
  id: 'rosca-polia-barra-w',
  titulo: 'Rosca bíceps na polia com barra W',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [2.7, 1.55, 1.9], alvo: [0.0, 0.95, 0.45], fov: 30 },
  async montar(b) {
    const { scene, wp } = b;
    b.sombra(2.6, [0, 0.8, 0.5]);
    marcarMusculosDia2(b, ['bicepsOsso']);
    const est = montarEstacao(scene);
    const barra = barraWM(); scene.add(barra);
    const { braco, antebraco } = b.medidas;
    const dy0 = { v: null };
    return (u) => {
      const p = idaEVolta(u, 0.42, 0.5);
      b.reset();
      b.cabeca(0);
      const th = lerp(T0, T1, p) * DEG;
      const f = v(0, -Math.cos(th), Math.sin(th));            // direção do antebraço
      const palma = v(0, Math.sin(th), Math.cos(th));        // palma para cima (supinada)
      const Gs = [];
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const E = sh.clone().add(v(s * EX, -braco, EZ));       // cotovelo parado
        const punho = E.clone().addScaledVector(f, antebraco);
        const eixo = pegadaW(s).eixo;
        const G = agarrarM(b, l, punho, f, palma, v(s, 0, 0), eixo, v(s * 0.15, -0.2, -1));
        Gs.push(G);
      }
      const G = Gs[0].clone().lerp(Gs[1], 0.5);
      const cb = pegadaW(1).centro;
      barra.position.set(0, G.y - cb.y, G.z - cb.z);
      const A = v(0, barra.position.y + ANEL_Y, barra.position.z);
      // comprimento do cabo constante: a pilha sobe o quanto o trecho da barra cresce
      if (dy0.v === null) {
        const th0 = T0 * DEG, f0 = v(0, -Math.cos(th0), Math.sin(th0));
        // posição inicial da barra (mesma conta, no ângulo T0)
        const sh = wp('upperarm_l');
        const E0 = sh.clone().add(v(EX, -braco, EZ)), pu0 = E0.addScaledVector(f0, antebraco);
        const pal0 = v(0, Math.sin(th0), Math.cos(th0));
        const G0 = pu0.clone().addScaledVector(f0, PEGADA.along).addScaledVector(pal0, PEGADA.palm);
        dy0.v = { y: G0.y - cb.y + ANEL_Y, z: G0.z - cb.z };
        dy0.len = Math.hypot(est.C1.z - dy0.v.z, est.C1.y - dy0.v.y);
      }
      est.pronto = true;
      // comprimento do trecho barra->polia (tangente ~ distância ao centro menos pouco): usa a distância ao centro da polia
      const dy = Math.hypot(est.C1.z - A.z, est.C1.y - A.y) - dy0.len;
      est.puxar(A, dy);
      scene.updateMatrixWorld(true);
    };
  },
};
