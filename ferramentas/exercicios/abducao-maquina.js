// Abdução de quadril na máquina sentada (glúteo médio). Sentada com as costas no encosto, almofadas do lado de fora
// dos joelhos; as pernas abrem contra as almofadas (cerca de 40° para cada lado) e voltam controlando.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, esticar, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

const HY = 0.545, HZ = -0.02;       // quadril (pelve)
const SEAT = HY - 0.115;
export default {
  id: 'abducao-maquina',
  titulo: 'Abdução na máquina',
  musculos: ['gluteo'],
  camera: { pos: [2.5, 3.0, 1.1], alvo: [0, 0.55, 0.05], fov: 34 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { coxa: L1, canela: L2, tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    marcar(b, ['gluteomedio', 'gluteo']);
    b.sombra(2.2, [0, 0.5, 0.1]);
    const maq = new THREE.Group(); scene.add(maq);
    maq.add(rbox(0.5, 0.09, 0.50, 0.04, M.pad, 0, SEAT - 0.045, -0.02));            // assento
    const enc = rbox(0.46, 0.60, 0.09, 0.04, M.pad, 0, SEAT + 0.35, -0.29);        // encosto
    enc.rotation.x = -8 * DEG; maq.add(enc);
    maq.add(rbox(0.10, SEAT - 0.08, 0.10, 0.02, M.white, 0, (SEAT - 0.08) / 2 + 0.04, -0.02));
    maq.add(rbox(0.09, 0.9, 0.07, 0.02, M.white, 0, 0.5, -0.42));
    maq.add(rbox(0.12, 0.06, 1.2, 0.02, M.gray, 0, 0.03, 0.0));
        maq.add(rbox(0.8, 0.06, 0.12, 0.02, M.gray, 0, 0.03, -0.55));
    // pivôs verticais dos braços (um de cada lado) e empunhaduras
    const PX = 0.46, PZ = 0.02;
    for (const s of [-1, 1]) {
      maq.add(rbox(0.09, 0.62, 0.09, 0.02, M.white, s * PX, 0.35, PZ));
      maq.add(rbox(0.09, 0.06, 0.26, 0.02, M.gray, s * PX, 0.03, -0.04));
      const g1 = v(s * 0.43, HY + 0.22, 0.24);
      maq.add(between(v(g1.x, SEAT + 0.02, g1.z + 0.07), v(g1.x, g1.y - 0.01, g1.z + 0.07), 0.013, M.steel));
      const grip = cyl(0.02, 0.15, M.pad, 'z'); grip.position.copy(g1); maq.add(grip);
    }
    const almofadas = [-1, 1].map(() => { const a = rbox(0.06, 0.24, 0.22, 0.025, M.pad); scene.add(a); return a; });
    const bracos = [-1, 1].map(() => { const a = between(v(0, 0, 0), v(0, 1, 0), 0.02, M.white); scene.add(a); return a; });

    return function pose(u) {
      const p = idaEVolta(u, 0.42, 0.52);
      b.reset();
      b.pelve(v(0, HY, HZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, 1, -0.12)));
      b.cabeca(2);
      const gam = lerp(6, 44, p) * DEG;      // abertura de cada coxa
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const hip = wp('thigh_' + l);
        const dir = v(s * Math.sin(gam), -0.02, Math.cos(gam)).normalize();
        const K = hip.clone().addScaledVector(dir, L1);
        const A = v(K.x + s * 0.03, Ay, K.z + 0.04);
        b.perna(l, A, v(s * 0.2, 0.3, 1));
        const ang = 20 * DEG + gam * 0.6;
        b.pe(l, v(s * Math.sin(ang) * Lpe, bolaY - Ay, Math.cos(ang) * Lpe));
        // almofada na face externa do joelho/coxa
        const kk = wp('calf_' + l);
        const pad = almofadas[s > 0 ? 1 : 0];
        const P = hip.clone().lerp(kk, 0.78);
        const OFF = 0.16;   // folga: a almofada encosta na face externa da coxa, sem entrar nela
        pad.position.set(P.x + s * OFF * Math.cos(gam), P.y - 0.04, P.z - OFF * Math.sin(gam));
        pad.rotation.y = s * gam;
        const bar = bracos[s > 0 ? 1 : 0];
        // a haste sai da ponta de trás da almofada (longe da canela) e vai ao pivô
        const zTras = pad.position.z - Math.cos(gam) * 0.11;
        esticar(bar, v(pad.position.x + s * 0.04, P.y - 0.12, zTras), v(s * PX, P.y - 0.12, PZ));
        // mãos nas empunhaduras laterais
        const G = v(s * 0.43, HY + 0.22, 0.24);
        b.braco(l, G.clone().add(v(-s * 0.03, -0.06, -0.075)), v(s * 0.8, -0.4, -0.5));
        b.segurar(l, { dedos: v(0, -0.6, 0.5).normalize(), polegar: v(0, 0, 1), eixo: v(0, 0, 1), giro: -s });
      }
      scene.updateMatrixWorld(true);
    };
  },
};
