// Prancha isométrica nos antebraços sobre colchonete (core). Corpo em linha reta da cabeça aos calcanhares,
// cotovelos sob os ombros, ponta dos pés no colchonete. A respiração (quadril e ombros sobem/descem de leve) mantém o loop vivo.
import { THREE, DEG, M, v, rbox } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';

const MAT = 0.045;
export default {
  id: 'prancha',
  titulo: 'Prancha',
  musculos: [],
  camera: { pos: [2.9, 0.6, 1.45], alvo: [0.0, 0.2, -0.1], fov: 37 },
  async montar(b) {
    const { scene, wp, aim } = b;
    b.sombra(2.4, [0, 0.1, -0.1]);
    marcarMusculosDia2(b, ['core']);
    scene.add(rbox(0.78, MAT, 1.9, 0.02, M.mat, 0, MAT / 2, -0.12));
    scene.add(rbox(0.82, 0.012, 1.94, 0.005, M.gray, 0, 0.006, -0.12));
    return (u) => {
      const resp = Math.sin(u * Math.PI * 2);
      b.reset();
      const S = v(0, 0.34 + 0.007 * resp, 0.32);                        // meio dos ombros
      const A = v(0, 0.203, -0.86);                                       // meio dos tornozelos
      const L = S.distanceTo(A);
      const dir = S.clone().sub(A).normalize();                           // dos pés à cabeça
      const P = S.clone().addScaledVector(dir, -0.486);
      P.y += 0.012 * resp - 0.02;                                                // o quadril acompanha a respiração
      b.pelve(P);
      const tronco = dir.clone(); tronco.y += 0.004 * resp;
      aim('pelvis', 'spine_03', wp('pelvis').add(tronco.normalize()));
      b.cabeca(40 + 2 * resp);
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const hip = wp('thigh_' + l);
        const tor = hip.clone().addScaledVector(dir, -(b.medidas.coxa + b.medidas.canela) * 0.995);
        b.perna(l, tor, v(0, 1, 0.2));
        b.pe(l, v(0, -1, 0.3));
      }
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const sh = wp('upperarm_' + l);
        const punho = v(s * 0.15, MAT + 0.033, sh.z + 0.235);
        b.braco(l, punho, v(0, -0.7, -0.7));
        aim('hand_' + l, 'middle_01_' + l, wp('hand_' + l).add(v(-s * 0.1, 0, 1)));
      }
      scene.updateMatrixWorld(true);
    };
  },
};
