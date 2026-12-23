// Bicicleta ergométrica vertical (quadríceps).
// 24 quadros = 2 voltas do pedal (50 rpm). Pedais a 180°, pé preso no pedal (fita) o ciclo todo,
// quadril parado no selim e joelho ainda dobrado ~30° no ponto mais baixo.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh } from '../base.js';
import { MC, EX, rotX, prepararCorpo, alturaTornozelo, calcar, quadril, torcer, mao, pintarMasc, tubo, camera,
  flexaoJoelho, solaMundo, distPlano, folgaBracos, prepararMaos, empunhar } from '../equipamentos-cardio.js';

const CY = 0.34, CZ = 0.10;       // eixo do pedivela
const VOLTAS = 2;                 // voltas do pedal por volta do WebP
const PEDAL_MEIA = 0.015;         // do eixo do pedal ao piso do pedal
const teta = (u) => Math.PI / 2 - 2 * Math.PI * VOLTAS * u;      // ângulo do pedal esquerdo (90° = em cima)
const inclina = (t) => 8 - 10 * Math.sin(t) - 6 * Math.cos(t);   // inclinação do pé (ponta baixa embaixo/atrás)

export function criar({ personagem, id = 'cardio-bicicleta' } = {}) {
  return {
    id,
    titulo: 'Bicicleta',
    musculos: personagem ? [] : ['quadriceps'],
    ...(personagem ? { personagem } : {}),
    camera: camera([0, 0.89, 0.04], 4.8, 66, 15, personagem ? 27 : 26),
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      b.sombra(2.2, [0, 0.6, 0]);
      const prep = prepararCorpo(b);
      const maos = prepararMaos(b, prep);
      if (personagem) pintarMasc(b, prep, ['quadriceps']);
      const k = prep.L / 0.876;
      const R = 0.165 * k;                                  // braço do pedivela
      const PX = medidas.quadrilX + 0.032;                  // x dos pedais
      const HZ = CZ - 0.27 * k;

      const eixoPedal = (t, s) => v(s * PX, CY + R * Math.sin(t), CZ + R * Math.cos(t));
      // tornozelo quando a sola está no piso do pedal
      const tornozeloDe = (t, s) => {
        const a = inclina(t), l = s > 0 ? 'l' : 'r', so = prep.sola[l];
        const piso = eixoPedal(t, s).add(rotX(v(0, PEDAL_MEIA, 0), a));
        return piso.add(rotX(v(0, alturaTornozelo(prep, l, 0), so.A.z - so.B.z), a));
      };
      // altura do quadril: no ponto mais esticado o joelho fica com ~30° de dobra
      const { coxa, canela } = medidas;
      const d30 = Math.sqrt(coxa * coxa + canela * canela + 2 * coxa * canela * Math.cos(30 * DEG));
      const maxDist = (hy) => {
        let m = 0;
        for (let i = 0; i < 72; i++) m = Math.max(m, tornozeloDe((i / 72) * 2 * Math.PI, 1).distanceTo(v(medidas.quadrilX, hy, HZ)));
        return m;
      };
      let lo = 0.7, hi = 1.6;
      for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (maxDist(m) > d30) hi = m; else lo = m; }
      const HY = lo;

      // ---- tronco e braços ----
      function tronco(u) {
        const balanco = Math.sin(2 * Math.PI * u + 0.8);
        const incl = 22 * DEG;
        quadril(b, v(0, HY, HZ), v(0, Math.cos(incl), Math.sin(incl)));
        torcer(b, 'spine_02', EX, 9 + 0.9 * balanco);
        torcer(b, 'spine_02', v(0, 0, 1), 0.9 * Math.sin(2 * Math.PI * VOLTAS * u));
        b.cabeca(4 + 0.8 * balanco);
      }
      // guidão: medido pela posição dos ombros
      b.reset();
      tronco(0);
      const braco = (medidas.braco + medidas.antebraco) / 0.49;
      const ombro = wp('upperarm_l');
      const GX = medidas.ombroX + 0.055;
      const G = v(GX, ombro.y - 0.345 * braco, ombro.z + 0.385 * braco);
      const RG = 0.018;                                        // raio da empunhadura

      // ---- quadro da bicicleta ----
      const maq = new THREE.Group();
      scene.add(maq);
      const ZT = CZ - 0.56, ZF = CZ + 0.66;                    // apoios no chão (trás e frente)
      for (const z of [ZT, ZF]) {
        maq.add(tubo([v(-0.27, 0.045, z), v(0.27, 0.045, z)], 0.040, M.gray));
        for (const s of [-1, 1]) maq.add(rbox(0.07, 0.035, 0.11, 0.012, M.dark, s * 0.27, 0.0175, z));
      }
      maq.add(tubo([v(0, 0.07, ZT), v(0, 0.13, CZ - 0.16), v(0, CY - 0.05, CZ - 0.02)], 0.042, M.white));
      maq.add(tubo([v(0, 0.07, ZF), v(0, 0.16, CZ + 0.46), v(0, CY, CZ + 0.32)], 0.042, M.white));
      // carenagem com a roda de inércia na frente
      const RZ = CZ + 0.31, RY = CY + 0.02;
      const disco = (r, l, mat, x, y, z) => { const c = cyl(r, l, mat, 'x'); c.position.set(x, y, z); return c; };
      maq.add(disco(0.245, 0.100, M.white, 0, RY, RZ));
      maq.add(disco(0.135, 0.104, M.white, 0, CY, CZ));
      maq.add(rbox(0.100, 0.24, RZ - CZ, 0.040, M.white, 0, CY, (CZ + RZ) / 2));
      const roda = new THREE.Group();
      roda.position.set(0, RY, RZ);
      scene.add(roda);
      for (const s of [-1, 1]) {
        roda.add(disco(0.180, 0.006, M.gray, s * 0.053, 0, 0));
        roda.add(disco(0.050, 0.008, M.dark, s * 0.056, 0, 0));
        roda.add(disco(0.028, 0.009, M.steel, s * 0.056, 0.125, 0));    // marca que mostra o giro
      }
      // canote e selim
      const eixoBB = cyl(0.028, 0.20, M.steel, 'x');
      eixoBB.position.set(0, CY, CZ);
      maq.add(eixoBB);

      // acha a parte mais baixa do quadril sentado para encostar o selim
      tronco(0);
      for (const s of [-1, 1]) b.perna(b.lado(s), tornozeloDe(teta(s > 0 ? 0 : 0.25), s), v(s * 0.03, 0.2, 1));
      scene.updateMatrixWorld(true);
      const pontos = [];
      const p = v(), geo = prep.corpo.geometry;
      for (let i = 0; i < geo.attributes.position.count; i++) {
        prep.corpo.getVertexPosition(i, p).applyMatrix4(prep.corpo.matrixWorld);
        if (Math.abs(p.x) > 0.035 && Math.abs(p.x) < 0.085 && p.z > HZ - 0.09 && p.z < HZ - 0.02 && p.y > HY - 0.22 && p.y < HY) pontos.push(p.y);
      }
      const SELIM = Math.min(...pontos) + 0.014;               // o glúteo encosta e o estofado cede ~1 cm
      maq.add(rbox(0.23, 0.055, 0.15, 0.027, M.pad, 0, SELIM - 0.0275, HZ - 0.055));
      maq.add(rbox(0.115, 0.050, 0.11, 0.024, M.pad, 0, SELIM - 0.028, HZ + 0.045));
      maq.add(rbox(0.060, 0.042, 0.14, 0.020, M.pad, 0, SELIM - 0.028, HZ + 0.135));
      const baseSelim = v(0, SELIM - 0.075, HZ);
      maq.add(rbox(0.10, 0.035, 0.18, 0.012, M.gray, 0, SELIM - 0.068, HZ + 0.005));
      const pe0 = v(0, CY - 0.02, CZ - 0.06);
      maq.add(tubo([pe0, pe0.clone().lerp(baseSelim, 0.55)], 0.040, M.white));
      maq.add(tubo([pe0.clone().lerp(baseSelim, 0.50), baseSelim], 0.027, M.steel));
      const manipulo = cyl(0.026, 0.05, M.dark, 'z');
      manipulo.position.copy(pe0.clone().lerp(baseSelim, 0.45)).add(v(0, 0, -0.055));
      maq.add(manipulo);
      // coluna da frente, guidão e painel
      const haste = v(0, G.y - 0.065, G.z + 0.045);
      maq.add(tubo([v(0, RY + 0.18, RZ + 0.05), haste], 0.036, M.white));
      maq.add(tubo([haste, v(0, G.y, G.z)], 0.022, M.steel));
      maq.add(tubo([v(-GX - 0.062, G.y, G.z), v(GX + 0.062, G.y, G.z)], 0.014, M.steel));
      for (const s of [-1, 1]) {
        const pega = cyl(RG, 0.125, M.pad, 'x');
        pega.position.set(s * GX, G.y, G.z);
        const ponta = cyl(RG + 0.004, 0.014, M.gray, 'x');
        ponta.position.set(s * (GX + 0.069), G.y, G.z);
        maq.add(pega, ponta);
      }
      const PAINEL = v(0, G.y + 0.19, G.z + 0.21);        // à frente, para não tapar as mãos
      const painel = new THREE.Group();
      painel.position.copy(PAINEL);
      painel.rotation.x = 32 * DEG;
      painel.add(rbox(0.19, 0.12, 0.045, 0.02, M.white, 0, 0, 0));
      painel.add(rbox(0.14, 0.08, 0.012, 0.005, MC.tela, 0, 0.004, -0.022));
      maq.add(painel);
      maq.add(tubo([haste, v(0, G.y - 0.045, G.z + 0.17), PAINEL.clone().add(v(0, -0.02, 0.02))], 0.017, M.gray));

      // ---- pedivelas e pedais ----
      const pecas = [-1, 1].map((s) => {
        const manivela = between(v(0, 0, 0), v(0, R, 0), 0.017, M.dark);
        const capa = cyl(0.030, 0.03, M.gray, 'x');
        const pino = cyl(0.011, 0.075, M.steel, 'x');
        const pedal = new THREE.Group();
        pedal.add(rbox(0.095, 0.026, 0.135, 0.008, M.dark, 0, 0.002, -0.012));
        scene.add(manivela, capa, pino, pedal);
        // fita sobre o peito do pé: medida no próprio pé
        const so = prep.sola[s > 0 ? 'l' : 'r'];
        const zFita = 0.012;   // um pouco à frente da bola do pé
        let topo = 0.04, meia = 0.045;
        const nomes = prep.corpo.skeleton.bones.map((x) => x.name);
        const doPe = new Set(['foot_', 'ball_'].map((n) => nomes.indexOf(n + (s > 0 ? 'l' : 'r'))));
        const sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
        b.reset();
        for (let i = 0; i < geo.attributes.position.count; i++) {
          let w = 0; for (let j = 0; j < 4; j++) if (doPe.has(sk.getComponent(i, j))) w += sw.getComponent(i, j);
          if (w < 0.6) continue;
          prep.corpo.getVertexPosition(i, p).applyMatrix4(prep.corpo.matrixWorld);
          if (Math.abs(p.z - (so.B.z + zFita)) < 0.016) { topo = Math.max(topo, p.y); meia = Math.max(meia, Math.abs(p.x - so.B.x)); }
        }
        const h = topo + 0.008, w = meia + 0.008, y0 = PEDAL_MEIA - 0.006;
        const arco = new THREE.CatmullRomCurve3([v(-w, y0, zFita), v(-w * 0.94, h * 0.68, zFita), v(-w * 0.5, h + 0.008, zFita),
          v(w * 0.1, h + 0.012, zFita), v(w * 0.62, h + 0.002, zFita), v(w * 0.96, h * 0.62, zFita), v(w, y0, zFita)]);
        pedal.add(mesh(new THREE.TubeGeometry(arco, 40, 0.0065, 10), M.steel));
        return { s, manivela, capa, pino, pedal };
      });

      const pose = (u) => {
        b.reset();
        tronco(u);
        roda.rotation.x = -2 * Math.PI * 3 * u;
        for (const { s, manivela, capa, pino, pedal } of pecas) {
          const l = b.lado(s);
          const t = teta(u) + (s > 0 ? 0 : Math.PI);
          const a = inclina(t);
          const eixo = eixoPedal(t, s);
          // pedivela do eixo até o pino do pedal
          const raiz = v(s * 0.088, CY, CZ), ponta = v(s * 0.088, eixo.y, eixo.z);
          manivela.position.copy(raiz).lerp(ponta, 0.5);
          manivela.quaternion.setFromUnitVectors(v(0, 1, 0), ponta.clone().sub(raiz).normalize());
          capa.position.copy(raiz);
          pino.position.set(s * 0.118, eixo.y, eixo.z);
          pedal.position.copy(eixo);
          pedal.rotation.x = a * DEG;

          b.perna(l, tornozeloDe(t, s), v(s * 0.03, 0.2, 1));
          calcar(b, prep, l, a, 0);

          // mãos por cima do guidão, fechadas em volta da empunhadura
          empunhar(b, prep, l, { centro: v(s * GX, G.y, G.z), eixo: v(1, 0, 0), raio: RG, palmaPara: v(0, -1, -0.3),
            polo: v(s * 0.55, -1, -0.25), dir0: v(0, -0.45, 0.9) });
        }
        scene.updateMatrixWorld(true);
      };

      window.MEDIR = (u) => {
        pose(u);
        const r = { bracoCorpo: folgaBracos(prep), selim: SELIM, hy: HY, min: Math.min(...pontos) };
        for (const s of [-1, 1]) {
          const l = b.lado(s), t = teta(u) + (s > 0 ? 0 : Math.PI), a = inclina(t);
          const n = rotX(v(0, 1, 0), a);
          const piso = eixoPedal(t, s).addScaledVector(n, PEDAL_MEIA);
          const bola = wp('ball_' + l);
          r[l] = { folgaPedal: distPlano(solaMundo(prep, l), piso, n), erro: wp('foot_' + l).distanceTo(tornozeloDe(t, s)),
            bolaNoPedal: [bola.x - piso.x, bola.z - piso.z], joelho: flexaoJoelho(b, l),
            punhoDobra: wp('middle_01_' + l).sub(wp('hand_' + l)).angleTo(wp('hand_' + l).sub(wp('lowerarm_' + l))) / DEG,
            pontaDedo: Math.hypot(wp('middle_04_leaf_' + l).y - G.y, wp('middle_04_leaf_' + l).z - G.z),
            pontaPolegar: Math.hypot(wp('thumb_04_leaf_' + l).y - G.y, wp('thumb_04_leaf_' + l).z - G.z), maos: maos[l] };
        }
        return r;
      };
      return pose;
    },
  };
}
export default criar();
