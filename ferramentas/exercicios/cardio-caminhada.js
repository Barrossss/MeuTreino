// Caminhada ao ar livre (quadríceps e panturrilha), sobre uma faixa simples de pista que corre para trás.
// 24 quadros = 2 ciclos de passada (1,2 s cada = 100 passos por minuto), pista a 1,05 m/s.
// O calcanhar toca primeiro, o pé rola até a ponta e há sempre pelo menos um pé no chão.
import { THREE, DEG, M, v, rbox, box, mesh } from '../base.js';
import { DUR, MC, mod, prepararCorpo, passada, calcar, quadril, torcer, bracoSolto, pintarMasc, marcas, camera,
  flexaoJoelho, solaMundo, folgaBracos } from '../equipamentos-cardio.js';

const CHAO = 0.03;                    // altura da pista
const PASSO = 0.36, N_PASSOS = 7;     // marcas da pista: 7 por volta (ímpar: as duas passadas não repetem o mesmo quadro)
const VEL = (PASSO * N_PASSOS) / DUR; // 1,05 m/s
const CICLOS = 2, T = DUR / CICLOS;
const APOIO = 0.62;                   // fração do ciclo com o pé no chão (mais de 0,5: sempre um pé apoiado)
const HZ = -0.02;

export function criar({ personagem, id = 'cardio-caminhada' } = {}) {
  return {
    id,
    titulo: 'Caminhada',
    musculos: personagem ? [] : ['quadriceps', 'panturrilha'],
    ...(personagem ? { personagem } : {}),
    camera: camera([0, 0.775, 0.0], 5.0, 64, 14, personagem ? 25.6 : 24.8),
    async montar(b) {
      const { scene, wp, medidas } = b;
      b.sombra(2.2, [0, 0.6, 0]);
      const prep = prepararCorpo(b);
      if (personagem) pintarMasc(b, prep, ['quadriceps', 'panturrilha']);
      const k = prep.L / 0.876;

      // ---- faixa de pista ----
      const pista = new THREE.Group();
      scene.add(pista);
      const Z0 = -0.92, Z1 = 0.91, LARG = 0.82;   // curta o bastante para caber inteira no quadro
      pista.add(rbox(LARG, CHAO, Z1 - Z0 + 0.04, 0.008, MC.pista, 0, CHAO / 2, 0));
      for (const s of [-1, 1]) {
        pista.add(box(0.05, 0.004, Z1 - Z0, MC.faixa, s * (LARG / 2 - 0.07), CHAO + 0.001, 0));
        pista.add(box(0.045, CHAO + 0.012, Z1 - Z0 + 0.04, M.gray, s * (LARG / 2 + 0.02), (CHAO + 0.012) / 2, 0));   // guias
      }
      const correr = marcas(pista, { zMin: Z0 + 0.02, zMax: Z1 - 0.02, passo: PASSO, y: CHAO + 0.001, mat: MC.faixa,
        itens: [{ dz: 0, x: 0, w: 0.035, d: 0.17 }] });
      const pontos = marcas(pista, { zMin: Z0 + 0.02, zMax: Z1 - 0.02, passo: PASSO, y: CHAO + 0.001, mat: MC.marca,
        itens: [{ dz: PASSO * 0.45, x: -0.24, w: 0.03, d: 0.05 }, { dz: PASSO * 0.7, x: 0.22, w: 0.025, d: 0.04 }] });

      // ---- passada ----
      const cfg = {
        T, apoio: APOIO, vel: VEL, chao: CHAO, hz: HZ, k, zBola0: HZ + 0.455 * k,
        pitchApoio: [[0, -19], [0.07, -5], [0.12, 0], [0.34, 0], [0.45, 9], [0.54, 27], [APOIO, 48]],
        ar: [[0.70, -0.29, 0.232, 46], [0.78, -0.085, 0.152, 14], [0.86, 0.15, 0.122, -6], [0.94, 0.30, 0.108, -18]],
      };
      const pes = { l: passada(prep, 'l', cfg), r: passada(prep, 'r', cfg) };
      // altura do quadril (sobe e desce 2x por passada): ajustada para o joelho da perna de apoio seguir a
      // curva da marcha normal (quase reto no toque, ~17° ao receber o peso, quase reto no meio, ~38° na saída)
      const { coxa, canela } = medidas;
      const alvoJoelho = [[0, 5], [0.06, 13], [0.12, 17], [0.22, 11], [0.31, 6], [0.40, 5], [0.48, 9], [0.55, 21], [APOIO, 36]];
      const amostras = alvoJoelho.map(([t, g]) => {
        const q = pes.l(t);
        const d = Math.sqrt(coxa * coxa + canela * canela + 2 * coxa * canela * Math.cos(g * DEG));
        return { t, g, q, d };
      });
      const dobra = (dist) => 180 - Math.acos(Math.max(-1, Math.min(1, (coxa * coxa + canela * canela - dist * dist) / (2 * coxa * canela)))) / DEG;
      let melhor = null;
      for (let h0 = 0.940; h0 <= 0.995; h0 += 0.0025) for (let a = 0.010; a <= 0.030; a += 0.0025) for (let fase = 0.22; fase <= 0.40; fase += 0.01) {
        let erro = 0;
        for (const m of amostras) {
          const hy = CHAO + medidas.tornozeloY + prep.L * (h0 + a * Math.cos(4 * Math.PI * (m.t - fase)));
          const dist = Math.hypot(hy - m.q.y, m.q.z - HZ);
          erro += (dobra(dist) - m.g) ** 2;
          if (dist > coxa + canela - 0.001) erro += 1e5;                 // nunca estica além da perna
        }
        if (!melhor || erro < melhor.erro) melhor = { h0, a, fase, erro };
      }
      const alturaQuadril = (f) => CHAO + medidas.tornozeloY + prep.L * (melhor.h0 + melhor.a * Math.cos(4 * Math.PI * (f - melhor.fase)));

      const pose = (u) => {
        const f = mod(u * CICLOS, 1);
        const respira = Math.sin(2 * Math.PI * u + 0.8);
        const c = Math.cos(2 * Math.PI * f);
        correr(VEL * DUR * u);
        pontos(VEL * DUR * u);
        b.reset();
        const incl = 3 * DEG;
        const x = 0.016 * Math.sin(2 * Math.PI * (f - 0.06));           // peso um pouco sobre o pé de apoio
        quadril(b, v(x, alturaQuadril(f), HZ), v(0, Math.cos(incl), Math.sin(incl)), -4 * c);
        torcer(b, 'spine_02', v(0, 1, 0), 8 * c);
        torcer(b, 'spine_03', v(1, 0, 0), 0.7 * respira);
        b.cabeca(3 + 0.6 * respira);
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const fl = f + (s > 0 ? 0 : 0.5);
          const q = pes[l](fl);
          b.perna(l, v(s * 0.085, q.y, q.z), v(s * 0.04, 0, 1));
          calcar(b, prep, l, q.pitch, q.dedo);
          const frente = -Math.cos(2 * Math.PI * fl);                    // +1 = braço à frente
          bracoSolto(b, l, { flex: -2 + 21 * frente, cot: 16 + 11 * Math.max(frente, 0) + 3 * (1 - frente * frente),
            abd: personagem ? 14 : 25, dentro: personagem ? -0.05 : -0.11, curva: [22, 38, 52], juntar: 0.45 });
        }
        scene.updateMatrixWorld(true);
      };

      window.MEDIR = (u) => {
        pose(u);
        const f = mod(u * CICLOS, 1), r = { bracoCorpo: folgaBracos(prep), ajuste: melhor };
        for (const l of ['l', 'r']) {
          const fl = mod(f + (l === 'l' ? 0 : 0.5), 1), q = pes[l](fl), pts = solaMundo(prep, l);
          r[l] = { apoio: fl <= APOIO, folga: Math.min(...pts.map((p) => p.y)) - CHAO, bolaZ: wp('ball_' + l).z, pitch: q.pitch,
            joelho: flexaoJoelho(b, l), erro: wp('foot_' + l).distanceTo(v(wp('foot_' + l).x, q.y, q.z)) };
        }
        return r;
      };
      return pose;
    },
  };
}
export default criar();
