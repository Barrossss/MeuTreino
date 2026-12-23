// Rosca direta com halteres (bíceps). Em pé, os dois braços juntos, palmas para a frente/para cima (supinadas),
// cotovelos parados ao lado do corpo, tronco imóvel; o halter fica na mão o tempo todo (preso ao centro da pegada).
// Feminina (padrão) e masculina (rosca-direta-halteres-masc.js) usam este mesmo código.
import { THREE, DEG, M, v, halter, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { preparar, braco, orientarMao, fecharDedos, centroPega } from '../equipamentos-s28-forca.js';
import { personagemMasc } from '../personagem-masc.js';

export function criarCena({ masc = false } = {}) {
  // ângulo do antebraço (0 = para baixo, 90 = horizontal) e posição do cotovelo em relação ao ombro
  const T0 = masc ? 18 : 23, T1 = 134;
  const ex = masc ? 0.035 : 0.05, ez = 0.03;        // cotovelo um pouco para fora e à frente, ao lado do tronco
  const abre = masc ? 0.13 : 0.24;                  // ângulo de carregamento: a mão fica um pouco para fora do cotovelo
  return {
    id: 'rosca-direta-halteres',
    titulo: 'Rosca direta com halteres',
    musculos: [],
    ...(masc ? { personagem: personagemMasc } : {}),
    camera: { pos: [1.75, 1.55, 3.05], alvo: [0.0, 0.92, 0.06], fov: 31 },
    async montar(b) {
      const { scene, wp, medidas } = b;
      window.DBG = { b, THREE };                    // usado só nas conferências
      b.sombra(2.0, [0, 0.8, 0.1]);
      preparar(b);
      marcarMusculosDia2(b, ['bicepsOsso']);
      const { braco: L1, antebraco: L2 } = medidas;
      const hal = {};
      for (const l of ['l', 'r']) {
        hal[l] = new THREE.Group();
        const h = halter(M.dark); h.rotation.y = Math.PI / 2;       // cabo ao longo de x
        for (const m of h.children) m.name = 'halter';
        hal[l].add(h); scene.add(hal[l]);
      }
      return function pose(u) {
        const p = idaEVolta(u, 0.44, 0.54);
        const th = lerp(T0, T1, p) * DEG;
        b.reset();
        b.cabeca(2);
        const med = {};
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const S = wp('upperarm_' + l);
          const E = S.clone().add(v(s * ex, 0, ez));
          E.y = S.y - Math.sqrt(L1 * L1 - ex * ex - ez * ez);                 // braço com comprimento exato
          const f = v(s * abre * (1 - 0.8 * p), -Math.cos(th), Math.sin(th)).normalize();
          const W = E.clone().addScaledVector(f, L2);
          braco(b, l, W, E.clone().sub(S.clone().add(W).multiplyScalar(0.5)), v(0, 0, 1));
          const palma = v(0, Math.sin(th), Math.cos(th));                      // palma para a frente embaixo, para cima no alto
          orientarMao(b, l, f, v(s, 0, 0), 0.7);                               // polegar para fora (pegada supinada)
          fecharDedos(b, l, v(1, 0, 0), f, palma, [62, 132, 190], [-30, 10, 45]);
          const G = centroPega(b, l);
          hal[l].position.copy(G);
          hal[l].rotation.set(-th, 0, 0);
          med['cotovelo' + l] = wp('lowerarm_' + l).distanceTo(E);             // deve ser 0: cotovelo parado
          med['mao' + l] = centroPega(b, l).distanceTo(hal[l].position);
        }
        scene.updateMatrixWorld(true);
        window.MED = med;
      };
    },
  };
}

export default criarCena();
