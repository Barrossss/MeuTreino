// Agachamento sumô com um halter (glúteo, adutores, quadríceps). Pés bem afastados, pontas para fora,
// halter na vertical seguro com as duas mãos entre as pernas; desce com tronco ereto até a coxa ficar quase paralela ao chão.
import { THREE, DEG, M, v, cyl, mesh, idaEVolta, lerp } from '../base.js';
import { marcar } from '../equipamentos-dia3.js';

export default {
  id: 'agachamento-sumo',
  titulo: 'Agachamento sumô com halter',
  musculos: ['gluteo'],
  camera: { pos: [2.4, 2.2, 2.25], alvo: [0, 0.82, 0.0], fov: 33 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    const { tornozeloY: Ay, bolaY, pe: Lpe } = medidas;
    marcar(b, ['quadriceps', 'adutores', 'gluteo']);
    b.sombra(2.2, [0, 0.5, 0]);
    // halter vertical (eixo y): cabo + duas cabeças hexagonais
    const hal = new THREE.Group(); scene.add(hal);
    hal.add(cyl(0.017, 0.2, M.steel, 'y'));
    for (const s of [-1, 1]) hal.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.085, 6), M.dark, 0, s * 0.125, 0));
    const XF = 0.31;
    return function pose(u) {
      const p = idaEVolta(u, 0.45, 0.54);
      b.reset();
      const hy = lerp(0.915, 0.50, p);
      const H = v(0, hy, lerp(0.0, -0.10, p));
      b.pelve(H);
      const lean = lerp(2, 14, p) * DEG;
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.cos(lean), Math.sin(lean))));
      b.cabeca(lerp(2, 6, p));
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const tor = v(s * XF, Ay, 0);
        b.perna(l, tor, v(s * 0.75, 0.1, 1));
        const ang = 38 * DEG;     // ponta do pé para fora
        b.pe(l, v(s * Math.sin(ang) * Lpe, bolaY - Ay, Math.cos(ang) * Lpe));
      }
      // halter na vertical, cabeça de cima nas mãos
      const sh = wp('upperarm_l').add(wp('upperarm_r')).multiplyScalar(0.5);
      const Cm = v(0, sh.y - 0.40, sh.z + 0.14 + 0.1 * p);
      hal.position.copy(Cm).add(v(0, -0.125 - 0.04, 0));
      const topo = Cm.clone();                         // centro da cabeça de cima
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const W = topo.clone().add(v(s * 0.115, 0.035, 0.0));
        b.braco(l, W, v(s * 0.7, -0.3, -0.7));
        b.segurar(l, { dedos: v(-s * 0.1, -1, 0.15).normalize(), polegar: v(0, 0, 1), eixo: v(0, 0, 1), giro: -s });
      }
      scene.updateMatrixWorld(true);
    };
  },
};
