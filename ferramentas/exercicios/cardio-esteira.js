// Corrida leve na esteira (quadríceps e panturrilha).
// 24 quadros = 3 ciclos de passada (0,8 s cada = 150 passos por minuto), lona a 1,9 m/s.
// O pé apoiado vai para trás exatamente junto com a lona; duas fases aéreas curtas por ciclo.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh } from '../base.js';
import { DUR, MC, mod, prepararCorpo, passada, calcar, quadril, torcer, bracoSolto, pintarMasc, marcas, tubo, camera,
  flexaoJoelho, solaMundo, folgaBracos } from '../equipamentos-cardio.js';

const CHAO = 0.18;                    // altura da lona
const PASSO = 0.6514, N_PASSOS = 7;   // marcas da lona: 7 por volta do WebP
const VEL = (PASSO * N_PASSOS) / DUR; // 1,9 m/s
const CICLOS = 3, T = DUR / CICLOS;
const APOIO = 0.375;                  // fração do ciclo com o pé na lona
const HZ = -0.05;                     // z do quadril

export function criar({ personagem, id = 'cardio-esteira' } = {}) {
  return {
    id,
    titulo: 'Esteira',
    musculos: personagem ? [] : ['quadriceps', 'panturrilha'],
    ...(personagem ? { personagem } : {}),
    camera: camera([0, 0.89, 0.04], 5.0, 66, 14, 26.8),
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      b.sombra(2.4, [0, 0.6, 0]);
      const prep = prepararCorpo(b);
      if (personagem) pintarMasc(b, prep, ['quadriceps', 'panturrilha']);
      const k = prep.L / 0.876;

      // ---- esteira ----
      const maq = new THREE.Group();
      scene.add(maq);
      const Z0 = -0.80, Z1 = 0.58;                                        // lona
      maq.add(box(0.52, 0.04, Z1 - Z0, MC.lona, 0, CHAO - 0.02, (Z0 + Z1) / 2));
      for (const s of [-1, 1]) {
        maq.add(rbox(0.13, 0.11, Z1 - Z0 + 0.10, 0.025, M.white, s * 0.335, 0.118, (Z0 + Z1) / 2));   // estribos
        maq.add(box(0.09, 0.008, Z1 - Z0 - 0.04, M.gray, s * 0.335, 0.176, (Z0 + Z1) / 2));           // friso antiderrapante
        maq.add(rbox(0.11, 0.07, 0.12, 0.02, M.dark, s * 0.335, 0.035, Z0 + 0.02));                    // pés
        maq.add(rbox(0.11, 0.07, 0.12, 0.02, M.dark, s * 0.335, 0.035, 0.86));
      }
      const rolo = cyl(0.045, 0.52, M.steel, 'x');
      rolo.position.set(0, CHAO - 0.045, Z0);
      maq.add(rolo);
      maq.add(rbox(0.80, 0.10, 0.08, 0.025, M.gray, 0, 0.11, Z0 - 0.07));
      maq.add(rbox(0.82, 0.19, 0.40, 0.06, M.white, 0, 0.165, 0.77));      // capô do motor
      // colunas, painel e apoios laterais
      for (const s of [-1, 1]) {
        maq.add(tubo([v(s * 0.40, 0.19, 0.78), v(s * 0.40, 1.04, 0.90), v(s * 0.34, 1.24, 0.90)], 0.030, M.white));
        maq.add(tubo([v(s * 0.40, 1.03, 0.90), v(s * 0.40, 1.06, 0.52)], 0.022, M.gray));
        maq.add(tubo([v(s * 0.40, 1.06, 0.52), v(s * 0.40, 1.04, 0.24)], 0.028, M.pad));                // punho
      }
      maq.add(between(v(-0.40, 1.04, 0.90), v(0.40, 1.04, 0.90), 0.022, M.gray));
      const painel = new THREE.Group();
      painel.position.set(0, 1.29, 0.90);
      painel.rotation.x = 28 * DEG;                                        // tela virada para quem corre
      painel.add(rbox(0.66, 0.24, 0.08, 0.035, M.white, 0, 0, 0));
      painel.add(rbox(0.36, 0.15, 0.02, 0.01, MC.tela, 0, 0.012, -0.042));
      for (const s of [-1, 1]) painel.add(rbox(0.09, 0.09, 0.02, 0.02, M.gray, s * 0.245, 0.0, -0.040));
      maq.add(painel);
      const correr = marcas(maq, { zMin: Z0 + 0.04, zMax: Z1 - 0.02, passo: PASSO, y: CHAO + 0.001, mat: MC.marca,
        itens: [{ dz: 0, w: 0.52, d: 0.030 }, { dz: PASSO * 0.5, x: -0.13, w: 0.09, d: 0.022 }, { dz: PASSO * 0.5, x: 0.13, w: 0.09, d: 0.022 }] });

      // ---- passada ----
      const cfg = {
        T, apoio: APOIO, vel: VEL, chao: CHAO, hz: HZ, k, zBola0: HZ + 0.31 * k,
        pitchApoio: [[0, -3], [0.07, 0], [0.20, 0], [0.29, 16], [APOIO, 44]],
        ar: [[0.50, -0.40, 0.30, 58], [0.625, -0.23, 0.44, 45], [0.75, 0.05, 0.35, 14], [0.875, 0.24, 0.20, -6]],
      };
      const pes = { l: passada(prep, 'l', cfg), r: passada(prep, 'r', cfg) };
      const alturaQuadril = (f) => CHAO + medidas.tornozeloY + prep.L * (0.941 - 0.030 * Math.cos(4 * Math.PI * (f - APOIO / 2)));

      const pose = (u) => {
        const f = mod(u * CICLOS, 1);
        const respira = Math.sin(2 * Math.PI * u);
        const c = Math.cos(2 * Math.PI * f);
        correr(VEL * DUR * u);
        b.reset();
        const incl = 8 * DEG;
        quadril(b, v(0, alturaQuadril(f), HZ), v(0, Math.cos(incl), Math.sin(incl)), -4 * c);
        torcer(b, 'spine_02', v(0, 1, 0), 10 * c);                       // ombros giram ao contrário da bacia
        torcer(b, 'spine_03', v(1, 0, 0), 0.9 * respira);
        b.cabeca(3 + 0.8 * respira);
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const fl = f + (s > 0 ? 0 : 0.5);
          const q = pes[l](fl);
          b.perna(l, v(s * 0.082, q.y, q.z), v(s * 0.04, 0, 1));
          calcar(b, prep, l, q.pitch, q.dedo);
          const frente = -Math.cos(2 * Math.PI * fl);                    // +1 = braço à frente (perna do mesmo lado atrás)
          bracoSolto(b, l, { flex: -12 + 32 * frente, cot: 89 + 4 * frente + 9 * (1 - frente * frente), abd: (personagem ? 11 : 22) + 8 * Math.max(-frente, 0), dentro: 0.04 + 0.10 * frente, curva: [22, 50, 72] });
        }
        scene.updateMatrixWorld(true);
      };

      window.MEDIR = (u) => {
        pose(u);
        const f = mod(u * CICLOS, 1), r = { bracoCorpo: folgaBracos(prep) };
        for (const l of ['l', 'r']) {
          const fl = mod(f + (l === 'l' ? 0 : 0.5), 1), pts = solaMundo(prep, l);
          r[l] = { apoio: fl <= APOIO, folga: Math.min(...pts.map((p) => p.y)) - CHAO, bolaZ: wp('ball_' + l).z,
            joelho: flexaoJoelho(b, l), erroTornozelo: wp('foot_' + l).distanceTo(v(wp('foot_' + l).x, pes[l](fl).y, pes[l](fl).z)) };
        }
        return r;
      };
      return pose;
    },
  };
}
export default criar();
