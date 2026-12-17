// Personagem masculino: elevação lateral com halteres (deltoide lateral). Em pé, joelhos levemente soltos,
// halter em cada mão ao lado das coxas; sobe os dois braços pelos lados até a altura do ombro (cotovelos levemente
// dobrados, palma para baixo no topo) e desce controlando. Tronco e ombros parados.
// (arquivo `masc-` porque já existe elevacao-lateral.js da ficha feminina; o WebP final se chama elevacao-lateral.webp)
import { THREE, DEG, M, v, halter, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { pesDeRepouso, joelhosSoltos } from '../pose-masc-elevacoes.js';
import { agarrarM } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

export default {
  id: 'masc-elevacao-lateral',
  titulo: 'Elevação lateral com halteres (masc)',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [1.7, 1.55, 3.1], alvo: [0, 1.0, 0.1], fov: 30 },
  async montar(b) {
    const { scene, wp } = b;
    b.sombra(2.0, [0, 0.6, 0.2]);
    marcarMusculosDia2(b, ['deltoideLateral']);
    const pe0 = pesDeRepouso(b);
    const hal = { l: halter(M.dark), r: halter(M.dark) };
    for (const l of ['l', 'r']) scene.add(hal[l]);
    const L = b.medidas.braco + b.medidas.antebraco;
    return (u) => {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      b.cabeca(1);
      joelhosSoltos(b, pe0);
      const phi = lerp(13, 86, p) * DEG;     // abertura do braço (0 = para baixo, 90 = horizontal)
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const dir = v(s * Math.sin(phi), -Math.cos(phi), 0.07 * Math.sin(phi)).normalize();
        const punho = sh.clone().addScaledVector(dir, L * 0.955);     // braço quase reto: cotovelo levemente dobrado
        const d = v(s * Math.sin(phi), -Math.cos(phi), 0.05);          // dedos seguem o antebraço
        const palma = v(-s * Math.cos(phi), -Math.sin(phi), 0);        // palma para dentro (embaixo) e para baixo (em cima)
        const G = agarrarM(b, l, punho, d, palma, v(0, 0, 1), v(0, 0, 1), v(s * 0.15, -0.6, -1));
        hal[l].position.copy(G);
      }
      scene.updateMatrixWorld(true);
    };
  },
};
