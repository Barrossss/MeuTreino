// Elevação de pernas no colchonete (abdômen). Deitada, mãos espalmadas ao lado do quadril, lombar apoiada.
// Pernas quase esticadas sobem de perto do chão até uns 90° e voltam sem encostar. Só o quadril se move.
// Feminina (padrão) e masculina (elevacao-pernas-masc.js) usam este mesmo código.
import { THREE, DEG, M, v, rbox, idaEVolta, lerp } from '../base.js';
import { marcar, preparar, maoAberta, pontosPele, pesoDe } from '../equipamentos-s28-forca.js';
import { personagemMasc } from '../personagem-masc.js';

const MAT = 0.045;                      // topo do colchonete
const DOBRA = 9 * DEG;                  // joelho quase esticado
const A1 = 90 * DEG;                    // pernas na vertical
const CALCANHAR = 0.075;                // altura do calcanhar acima do colchonete no ponto mais baixo (não encosta)
// inclinação (graus) de cada trecho da coluna em relação ao chão (positivo = sobe na direção da cabeça).
// A pose de repouso tem a lombar arqueada; estes valores deixam as costas apoiadas no colchonete.
const COLUNA = { l: -15, m: -14, t: 18, n: 4 };

export function criarCena({ masc = false } = {}) {
  return {
    id: 'elevacao-pernas',
    titulo: 'Elevação de pernas',
    musculos: [],
    ...(masc ? { personagem: personagemMasc } : {}),
    camera: { pos: [3.25, 1.8, -0.745], alvo: [0.0, 0.37, 0.115], fov: 34 },
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      window.DBG = { b, THREE, COLUNA };          // usado só nas conferências
      b.sombra(2.2, [0, 0.1, 0.1]);
      preparar(b);
      marcar(b, ['abdomen']);
      const { coxa, canela } = medidas;

      // colchonete do tamanho da pessoa deitada, inteiro dentro do quadro
      const tapete = rbox(0.82, MAT, 1.96, 0.02, M.mat, 0, MAT / 2, 0.08); tapete.name = 'colchonete'; scene.add(tapete);
      const base = rbox(0.86, 0.012, 2.0, 0.005, M.gray, 0, 0.006, 0.08); base.name = 'base'; scene.add(base);

      // ---------- tronco e cabeça deitados ----------
      let pelveY = 0.2, pescoco = 0;
      const dir = (graus) => v(0, Math.sin(graus * DEG), -Math.cos(graus * DEG));
      const deitar = () => {
        b.reset();
        b.pelve(v(0, pelveY, 0));
        aim('pelvis', 'spine_01', wp('pelvis').add(dir(COLUNA.l)));
        aim('spine_01', 'spine_02', wp('spine_01').add(dir(COLUNA.m)));
        aim('spine_02', 'spine_03', wp('spine_02').add(dir(COLUNA.t)));
        aim('spine_03', 'neck_01', wp('spine_03').add(dir(COLUNA.n)));
        aim('neck_01', 'Head', wp('neck_01').add(v(0, Math.sin(pescoco), -Math.cos(pescoco))));
      };
      const pesoCab = new Map();
      const naCabeca = ({ m, i }) => { if (!pesoCab.has(m)) pesoCab.set(m, pesoDe(m, ['Head'])); return pesoCab.get(m)(i) > 0.6; };
      const minimo = (filtro) => { let m = 9; for (const o of pontosPele(b, { cabelo: false })) if (filtro(o)) m = Math.min(m, o.p.y); return m; };
      deitar();
      pelveY += MAT - 0.006 - minimo((o) => !naCabeca(o) && Math.abs(o.p.x) < 0.14 && o.p.z > -0.55 && o.p.z < 0.1);
      let a = -30 * DEG, c = 30 * DEG;
      for (let k = 0; k < 18; k++) {
        pescoco = (a + c) / 2; deitar();
        if (minimo(naCabeca) < MAT - 0.006) a = pescoco; else c = pescoco;
      }

      // ---------- pernas e braços ----------
      const xPe = masc ? 0.095 : 0.085;
      const pernas = (ang) => {
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const q = wp('thigh_' + l);
          const d1 = v(0, Math.sin(ang), Math.cos(ang)), d2 = v(0, Math.sin(ang - DOBRA), Math.cos(ang - DOBRA));
          const joelho = q.clone().addScaledVector(d1, coxa); joelho.x = s * (xPe + 0.015);
          aim('thigh_' + l, 'calf_' + l, joelho);
          const k = wp('calf_' + l);
          const tornozelo = k.clone().addScaledVector(d2, canela); tornozelo.x = s * xPe;
          aim('calf_' + l, 'foot_' + l, tornozelo);
          const frente = v(0, Math.cos(ang - DOBRA), -Math.sin(ang - DOBRA));
          b.pe(l, frente.multiplyScalar(0.55).addScaledVector(d2, 0.83));          // pés relaxados, ponta um pouco estendida
        }
      };
      const maoX = masc ? 0.285 : 0.245;
      const maoY = { l: MAT + 0.03, r: MAT + 0.03 };
      const braços = () => {
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const S = wp('upperarm_' + l);
          const alcance = (medidas.braco + medidas.antebraco) * 0.995;
          const dx = s * maoX - S.x, dy = maoY[l] - S.y;
          const punho = v(s * maoX, maoY[l], S.z + Math.sqrt(Math.max(alcance * alcance - dx * dx - dy * dy, 0.01)));
          maoAberta(b, l, punho, { dedos: v(0, -0.06, 1), palma: v(0, -1, 0), polegar: v(-s, 0.1, 0.4), pole: v(s, 0.5, -0.1), dobra: v(0, 1, 0), curva: [6, 14, 20] });
        }
      };
      // mãos encostadas: desce/sobe o punho até o ponto mais baixo de cada mão ficar no colchonete
      const pesoMao = new Map();
      const naMao = (l) => ({ m, i }) => {
        const chave = m.uuid + l;
        if (!pesoMao.has(chave)) pesoMao.set(chave, pesoDe(m, ['hand_' + l, ...['index', 'middle', 'ring', 'pinky', 'thumb'].flatMap((f) => [1, 2, 3].map((n) => f + '_0' + n + '_' + l))]));
        return pesoMao.get(chave)(i) > 0.6;
      };
      deitar(); pernas(30 * DEG);
      for (let k = 0; k < 3; k++) {
        deitar(); pernas(30 * DEG); braços();
        for (const l of ['l', 'r']) maoY[l] += MAT - 0.003 - minimo(naMao(l));
      }

      // ---------- ponto mais baixo das pernas ----------
      const pesoPerna = new Map();
      const naPerna = ({ m, i }) => { if (!pesoPerna.has(m)) pesoPerna.set(m, pesoDe(m, ['calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r'])); return pesoPerna.get(m)(i) > 0.6; };
      let b0 = 0, b1 = 30 * DEG;
      for (let k = 0; k < 14; k++) {
        const m = (b0 + b1) / 2;
        deitar(); pernas(m);
        if (minimo(naPerna) < MAT + CALCANHAR) b0 = m; else b1 = m;
      }
      const A0 = b1;

      return function pose(u) {
        const p = idaEVolta(u, 0.44, 0.54);          // 0 = pernas perto do chão, 1 = na vertical
        const ang = lerp(A0, A1, p);
        deitar(); pernas(ang); braços();
        scene.updateMatrixWorld(true);
        window.MED = {
          angulo: ang / DEG,
          calcanharAcima: minimo(naPerna) - MAT,
          maoE: minimo(naMao('l')) - MAT, maoD: minimo(naMao('r')) - MAT,
          costas: minimo((o) => !naCabeca(o) && Math.abs(o.p.x) < 0.14 && o.p.z > -0.55 && o.p.z < 0.1) - MAT,
        };
      };
    },
  };
}

export default criarCena();
