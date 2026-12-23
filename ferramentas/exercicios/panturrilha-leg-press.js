// Panturrilha no leg press 45° (mesma máquina do leg-press-45.js). Joelhos quase esticados e parados, só a ponta dos pés
// na borda de baixo da plataforma (calcanhares para fora). O movimento é todo do tornozelo: a plataforma anda junto com o
// pé, no trilho. A sola toca a plataforma na bola do pé em todos os quadros e o ponto de apoio não escorrega.
// Feminina (padrão) e masculina (panturrilha-leg-press-masc.js) usam este mesmo código.
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from '../base.js';
import { marcar, preparar, agarrar, pontosPele, pesoDe } from '../equipamentos-s28-forca.js';
import { personagemMasc } from '../personagem-masc.js';

const TH_B = 32 * DEG;                               // inclinação do encosto
const T = v(0, Math.sin(TH_B), -Math.cos(TH_B));     // quadril -> ombros
const N = v(0, Math.cos(TH_B), Math.sin(TH_B));      // sai do encosto
const R = v(0, Math.SQRT1_2, Math.SQRT1_2);          // direção dos trilhos (45°)
const U = v(0, Math.SQRT1_2, -Math.SQRT1_2);         // perpendicular aos trilhos, para cima
const X = v(1, 0, 0);
const H = v(0, 0.45, -0.05);                         // quadril (igual ao leg press)
const RAIL_X = 0.47, RAIL_U = -0.17;                 // trilhos abaixo das pernas (não escondem a panturrilha)
const JOELHO = 10 * DEG;                             // joelho quase esticado, parado
const TH0 = -14 * DEG, TH1 = 30 * DEG;               // ângulo do pé: calcanhar baixo (alongado) -> ponta do pé empurrando
const ALT_PLAT = 0.64;
const EIXO_ALCA = v(0, 1, 0.36).normalize();

const orient = (o, x, y, z) => o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
const P = (s, x = 0, du = 0) => H.clone().addScaledVector(R, s).addScaledVector(U, du).add(v(x, 0, 0));

export function criarCena({ masc = false } = {}) {
  return {
    id: 'panturrilha-leg-press',
    titulo: 'Panturrilha no leg press',
    musculos: [],
    ...(masc ? { personagem: personagemMasc } : {}),
    camera: { pos: [3.5, 1.95, -0.46], alvo: [0, 0.87, 0.18], fov: 36.3 },
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      window.DBG = { b, THREE };                  // usado só nas conferências
      b.sombra(2.4, [0, 0.6, 0.3]);
      preparar(b);
      marcar(b, ['panturrilha']);
      const { coxa, canela, pe: Lpe } = medidas;

      // ---------- medida da sola na bola do pé ----------
      b.reset();
      let solaY = 9;
      {
        const bola = wp('ball_l');
        for (const { p } of pontosPele(b, { cabelo: false })) if (Math.abs(p.x - bola.x) < 0.04 && Math.abs(p.z - bola.z) < 0.025) solaY = Math.min(solaY, p.y);
        solaY = bola.y - solaY;                                 // quanto a sola fica abaixo da junta da bola do pé
      }

      const deitar = () => { b.reset(); b.pelve(H); aim('pelvis', 'spine_03', wp('pelvis').add(T)); };
      deitar();
      const quadril = wp('thigh_l');                             // junta do quadril (fixa)
      const RQ = quadril.clone().sub(H).dot(R), UQ = quadril.clone().sub(H).dot(U);
      const reach = Math.sqrt(coxa * coxa + canela * canela + 2 * coxa * canela * Math.cos(JOELHO));
      const UB = UQ + Lpe;                                        // altura (em U) da bola do pé: fixa na plataforma

      // posição do tornozelo para um ângulo do pé: a bola fica na mesma altura e o joelho no mesmo ângulo
      const tornozelo = (th) => {
        const ua = UB - Lpe * Math.cos(th);                      // U do tornozelo
        const du = ua - UQ, dr = Math.sqrt(reach * reach - du * du);
        return H.clone().addScaledVector(R, RQ + dr).addScaledVector(U, ua);
      };
      // distância (em R) da face da plataforma: a bola encosta nela
      const faceR = (A, th) => A.clone().sub(H).dot(R) + Lpe * Math.sin(th) + solaY + 0.006;

      // ---------- máquina ----------
      const maq = new THREE.Group();
      scene.add(maq);
      const S0 = -0.34, S1 = 1.28;
      for (const s of [-1, 1]) {
        const x = s * RAIL_X;
        maq.add(box(0.07, 0.06, 1.95, M.gray, x, 0.03, 0.30));
        maq.add(between(P(S0, x, RAIL_U), P(S1, x, RAIL_U), 0.026, M.steel));
        for (const sp of [S0 + 0.08, 0.45, S1 - 0.02]) {
          const a = P(sp, x, RAIL_U);
          maq.add(between(v(x, 0.05, a.z), a, 0.028, M.white));
        }
      }
      maq.add(box(1.02, 0.06, 0.10, M.gray, 0, 0.03, -0.62));
      maq.add(box(1.02, 0.06, 0.10, M.gray, 0, 0.03, 1.22));
      maq.add(between(P(S1, -RAIL_X, RAIL_U), P(S1, RAIL_X, RAIL_U), 0.026, M.white));
      maq.add(between(P(S0 + 0.08, -RAIL_X, RAIL_U), P(S0 + 0.08, RAIL_X, RAIL_U), 0.026, M.white));

      // encosto reclinado, apoio da bacia e da cabeça: a face de cada um fica onde a pele encosta (compressão de 1 cm)
      deitar();
      const pele = pontosPele(b, { cabelo: false });
      const pesoCab = new Map();
      const eCabeca = ({ m, i }) => { if (!pesoCab.has(m)) pesoCab.set(m, pesoDe(m, ['Head'])); return pesoCab.get(m)(i) > 0.6; };
      const fundo = (t0, t1, filtro) => {                        // quanto a pele desce abaixo do plano do quadril (-N), no trecho t0..t1
        let d = 0;
        for (const o of pele) {
          const q = o.p.clone().sub(H), t = q.dot(T);
          if (t > t0 && t < t1 && Math.abs(o.p.x) < 0.13 && filtro(o)) d = Math.max(d, -q.dot(N));
        }
        return d - 0.01;
      };
      const costas = fundo(0.08, 0.68, (o) => !eCabeca(o)), bacia = fundo(-0.12, 0.06, () => true), nuca = fundo(0.6, 1.1, eCabeca);
      const board = rbox(0.46, 0.74, 0.09, 0.04, M.pad); orient(board, X, T, N);
      board.position.copy(H).addScaledVector(N, -costas - 0.045).addScaledVector(T, 0.42); board.name = 'encosto'; maq.add(board);
      const apoioPelve = rbox(0.40, 0.24, 0.085, 0.035, M.pad); orient(apoioPelve, X, T, N);
      apoioPelve.position.copy(H).addScaledVector(N, -bacia - 0.0425).addScaledVector(T, -0.02); apoioPelve.name = 'apoio-pelve'; maq.add(apoioPelve);
      const cab = rbox(0.30, 0.22, 0.07, 0.03, M.pad); orient(cab, X, T, N);
      cab.position.copy(H).addScaledVector(N, -nuca - 0.035).addScaledVector(T, 0.83); cab.name = 'apoio-cabeca'; maq.add(cab);
      const alcas = {};
      for (const s of [-1, 1]) {
        const x = s * 0.17;
        const a = H.clone().addScaledVector(N, -0.22).addScaledVector(T, 0.05); a.x = x;
        const c = H.clone().addScaledVector(N, -0.22).addScaledVector(T, 0.78); c.x = x;
        maq.add(between(a, c, 0.025, M.white));
        maq.add(between(a, v(x, 0.04, a.z + 0.05), 0.026, M.white));
        maq.add(between(c, v(x, 0.04, c.z - 0.10), 0.026, M.white));
        // alças ao lado do quadril, quase em pé (perpendiculares ao antebraço: pegada neutra)
        const g0 = H.clone().addScaledVector(N, -0.14).addScaledVector(T, 0.10); g0.x = s * 0.23;
        const g1 = v(s * (masc ? 0.34 : 0.31), H.y + 0.17, H.z - 0.02);
        const base = g1.clone().addScaledVector(EIXO_ALCA, -0.07);
        maq.add(between(g0, v(base.x, g0.y, base.z), 0.014, M.steel));
        maq.add(between(v(base.x, g0.y, base.z), base, 0.014, M.steel));
        const grip = between(base, g1.clone().addScaledVector(EIXO_ALCA, 0.075), 0.017, M.pad); grip.name = 'alca'; maq.add(grip);
        alcas[s] = g1;
      }
      maq.add(between(P(-0.2, -0.17).setY(0.04), P(-0.2, 0.17).setY(0.04), 0.025, M.white));

      // plataforma (carrinho): x = largura, y = U, z = R
      const plat = new THREE.Group();
      orient(plat, X, U, R);
      scene.add(plat);
      const chapa = rbox(0.80, ALT_PLAT, 0.045, 0.02, M.steel); chapa.name = 'plataforma'; plat.add(chapa);
      plat.add(rbox(0.80, 0.05, 0.06, 0.02, M.gray, 0, -0.295, 0.02));
      plat.add(rbox(0.80, 0.05, 0.06, 0.02, M.gray, 0, 0.30, 0.02));
      plat.add(rbox(0.06, 0.64, 0.06, 0.02, M.gray, -0.37, 0, 0.02));
      plat.add(rbox(0.06, 0.64, 0.06, 0.02, M.gray, 0.37, 0, 0.02));
      // altura da plataforma: borda de baixo 2,5 cm abaixo do ponto de apoio (o calcanhar fica para fora)
      const UC = UB - 0.025 + ALT_PLAT / 2;
      const yTrilho = RAIL_U - UC;                                // trilho em coordenada local y da plataforma
      for (const s of [-1, 1]) {
        plat.add(rbox(0.07, 0.10, 0.20, 0.025, M.white, s * RAIL_X, yTrilho, 0.20));                     // carro no trilho
        plat.add(between(v(s * RAIL_X, yTrilho, 0.20), v(s * 0.43, 0.07, 0.07), 0.026, M.white));       // braço do carro (por trás da chapa)
        plat.add(between(v(s * RAIL_X, yTrilho, 0.20), v(s * 0.43, -0.24, 0.08), 0.02, M.white));
        plat.add(rbox(0.11, 0.10, 0.12, 0.02, M.white, s * 0.43, 0.22, 0.09));
        const horn = cyl(0.026, 0.34, M.steel, 'x'); horn.position.set(s * 0.65, 0.23, 0.17); plat.add(horn);
        for (let i = 0; i < 3; i++) {
          const d = cyl(0.165, 0.035, M.dark, 'x'); d.position.set(s * (0.57 + i * 0.045), 0.23, 0.17); d.name = 'anilha'; plat.add(d);
          const aro = cyl(0.045, 0.037, M.gray, 'x'); aro.position.copy(d.position); plat.add(aro);
        }
      }

      // ---------- pose ----------
      return function pose(u) {
        const p = idaEVolta(u, 0.42, 0.54);         // 0 = calcanhar baixo, 1 = ponta do pé empurrando
        const th = lerp(TH0, TH1, p);
        deitar();
        const A = tornozelo(th);
        const rf = faceR(A, th);
        plat.position.copy(H).addScaledVector(R, rf + 0.0225).addScaledVector(U, UC);
        const med = {};
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const alvo = A.clone(); alvo.x = s * (masc ? 0.14 : 0.13);
          b.perna(l, alvo, U.clone().add(v(s * 0.12, 0, 0)));
          b.pe(l, U.clone().multiplyScalar(Math.cos(th)).addScaledVector(R, Math.sin(th)));
          aim('ball_' + l, 'ball_leaf_' + l, wp('ball_' + l).add(U));                 // dedos chapados na plataforma
          const bola = wp('ball_' + l).sub(H);
          med['solaNaPlat' + l] = rf - bola.dot(R) - solaY - 0.006; // ≈ 0: apoiada
          med['alturaBola' + l] = bola.dot(U);                    // constante: não escorrega
          const coxaD = wp('calf_' + l).sub(wp('thigh_' + l)).normalize(), canelaD = wp('foot_' + l).sub(wp('calf_' + l)).normalize();
          med['joelho' + l] = Math.acos(Math.min(1, coxaD.dot(canelaD))) / DEG;       // parado (~10°)
          agarrar(b, l, alcas[s], {
            dedos: v(0, -0.36, 1), palma: v(-s, 0, 0), polegar: EIXO_ALCA, eixo: EIXO_ALCA,
            pole: v(s * 0.8, -0.3, -0.5), dobra: v(-s * 0.2, 0.9, 0.4),
          });
        }
        scene.updateMatrixWorld(true);
        med.plataforma = rf;
        med.angulo = th / DEG;
        window.MED = med;
      };
    },
  };
}

export default criarCena();
