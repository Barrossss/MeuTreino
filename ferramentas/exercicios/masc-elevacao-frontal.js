// Personagem masculino: elevação frontal alternada com halteres (deltoide anterior). Em pé, joelhos levemente soltos,
// halteres na frente das coxas, pegada martelo (palma para dentro, polegar para cima). Quadros 0-11: braço direito sobe à frente até a
// altura do ombro e desce; quadros 12-23: o esquerdo. O outro braço fica parado na frente da coxa.
// (arquivo `masc-` porque já existe elevacao-frontal.js da ficha feminina; o WebP final se chama elevacao-frontal.webp)
import { THREE, DEG, M, v, halter, idaEVolta, lerp } from '../base.js';
import { marcarDeltoideAnteriorM } from '../musculos-masc-elevacao-frontal.js';
import { pesDeRepouso, joelhosSoltos } from '../pose-masc-elevacoes.js';
import { agarrarM } from '../equipamentos-masc.js';
import { personagemMasc } from '../personagem-masc.js';

export default {
  id: 'masc-elevacao-frontal',
  titulo: 'Elevação frontal alternada com halteres (masc)',
  musculos: [],
  personagem: personagemMasc,
  camera: { pos: [2.7, 1.5, 2.0], alvo: [0, 1.0, 0.3], fov: 30 },
  async montar(b) {
    const { scene, wp } = b;
    b.sombra(2.0, [0, 0.6, 0.2]);
    marcarDeltoideAnteriorM(b);
    const pe0 = pesDeRepouso(b);
    const grupos = { l: new THREE.Group(), r: new THREE.Group() };
    for (const l of ['l', 'r']) { const h = halter(M.dark); grupos[l].add(h); scene.add(grupos[l]); }   // cabo ao longo de z (orientado pelo polegar)
    const L = b.medidas.braco + b.medidas.antebraco;
    return (u) => {
      const direitoTrabalha = u < 0.5;
      const pt = idaEVolta((u * 2) % 1, 0.42, 0.5);
      b.reset();
      b.cabeca(1);
      joelhosSoltos(b, pe0);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const trabalha = (s < 0) === direitoTrabalha;    // s = -1 é o lado direito da pessoa
        const phi = lerp(18, 88, trabalha ? pt : 0) * DEG;   // elevação do braço (0 = para baixo, 90 = à frente, horizontal)
        const sh = wp('upperarm_' + l);
        const dir = v(s * 0.06 * (1 - (trabalha ? pt : 0)), -Math.cos(phi), Math.sin(phi)).normalize();
        const punho = sh.clone().addScaledVector(dir, L * 0.955);
        const d = v(0, -Math.cos(phi), Math.sin(phi));
        const palma = v(-s, 0, 0);                            // martelo (neutra): palma voltada para dentro
        const polegar = v(0, Math.sin(phi), Math.cos(phi));   // polegar para cima (para a frente com o braço embaixo)
        const G = agarrarM(b, l, punho, d, palma, polegar, polegar, v(s * 0.1, -0.3, -1));
        grupos[l].position.copy(G);
        grupos[l].quaternion.setFromUnitVectors(v(0, 0, 1), polegar);   // cabo do haltere ao longo do polegar
      }
      scene.updateMatrixWorld(true);
    };
  },
};
