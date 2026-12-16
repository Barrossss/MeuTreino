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
    const corpos = []; b.pessoa.traverse((o) => { if (o.isSkinnedMesh) corpos.push(o); });
    const tmp = v();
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
      const Cy = sh.y - 0.40;
      // o halter se afasta do corpo o bastante para nenhuma parte (barriga, pube, coxas) entrar nas cabeças (raio 7 cm)
      scene.updateMatrixWorld(true);
      let Cz = sh.z + 0.14 + 0.1 * p;
      for (const sk of corpos) {
        const n = sk.geometry.attributes.position.count;
        for (let k = 0; k < n; k++) {
          sk.getVertexPosition(k, tmp).applyMatrix4(sk.matrixWorld);
          if (Math.abs(tmp.x) >= 0.07 || Math.abs(tmp.y - Cy + 0.165) > 0.20) continue;
          Cz = Math.max(Cz, tmp.z + Math.sqrt(0.07 * 0.07 - tmp.x * tmp.x) + 0.004);
        }
      }
      const Cm = v(0, Cy, Cz);
      hal.position.copy(Cm).add(v(0, -0.125 - 0.04, 0));
      const topo = Cm.clone();                         // centro da cabeça de cima
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const PAR = { wx: 0.12, wy: 0, wz: 0, c: [30, 70, 100] };   // palmas nas laterais da cabeça de cima, dedos envolvendo por baixo sem entrar nela
        const W = topo.clone().add(v(s * PAR.wx, PAR.wy, PAR.wz));
        b.braco(l, W, v(s * 0.7, -0.3, -0.7));
        b.segurar(l, { dedos: v(-s * 0.1, -1, 0.15).normalize(), polegar: v(0, 0, 1), eixo: v(0, 0, 1), giro: -s });
        const dm = wp('middle_01_' + l).sub(wp('hand_' + l)).normalize();
        for (const f of ['index', 'middle', 'ring', 'pinky']) {
          const nomes = [f + '_01_' + l, f + '_02_' + l, f + '_03_' + l, f + '_04_leaf_' + l];
          PAR.c.forEach((deg, i) => aim(nomes[i], nomes[i + 1], wp(nomes[i]).add(dm.clone().applyAxisAngle(v(0, 0, 1), -s * deg * DEG))));
        }
      }
      scene.updateMatrixWorld(true);
    };
  },
};
