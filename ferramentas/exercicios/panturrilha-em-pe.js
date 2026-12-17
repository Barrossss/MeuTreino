// Panturrilha em pé na máquina com apoios nos ombros (panturrilhas).
// Ponta dos pés no degrau, calcanhar livre: desce até alongar e sobe na ponta dos pés.
// Joelhos quase estendidos, tronco reto; só o tornozelo se move. Câmera por trás para mostrar a panturrilha.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh, idaEVolta, lerp } from '../base.js';

const ALFA_BAIXO = -9, ALFA_ALTO = 62;   // ângulo do pé em relação ao chão (graus); negativo = calcanhar abaixo do degrau
const DEGRAU = 0.15;                      // altura do degrau (um pouco mais alto: o calcanhar desce sem tocar a base)
const ZE = 0.0, ZF = 0.30;              // degrau começa logo atrás da bola do pé: o calcanhar fica livre
const HZ = -0.03;

export default {
  id: 'panturrilha-em-pe',
  titulo: 'Panturrilha em pé',
  musculos: ['panturrilha'],
  camera: { pos: [3.4, 1.5, -1.6], alvo: [0, 0.8, 0.2], fov: 38 },
  async montar(b) {
    const { scene, wp, aim, medidas } = b;
    b.sombra(2.2, [0, 0.6, 0.1]);
    const { coxa: L1, canela: L2, tornozeloY, bolaY, pe: Lpe } = medidas;

    // ---- máquina: base, degrau, coluna à frente, alavanca com apoios nos ombros ----
    const maq = new THREE.Group();
    scene.add(maq);
    maq.add(rbox(1.15, 0.05, 1.7, 0.02, M.gray, 0, 0.025, 0.28));
    maq.add(rbox(0.62, DEGRAU - 0.05, ZF - ZE, 0.02, M.white, 0, 0.05 + (DEGRAU - 0.05) / 2, (ZE + ZF) / 2));  // degrau
    maq.add(box(0.60, 0.006, ZF - ZE - 0.02, M.dark, 0, DEGRAU + 0.001, (ZE + ZF) / 2));                                  // borracha
    maq.add(rbox(0.16, 2.05, 0.12, 0.03, M.white, 0, 1.05, 0.80));                                    // coluna
    const guia = box(0.04, 1.7, 0.02, M.dark, 0, 1.0, 0.735);
    maq.add(guia);
    maq.add(rbox(0.5, 0.07, 0.26, 0.02, M.gray, 0, 2.08, 0.80));
    // torre de pesos atrás da coluna
    for (let i = 0; i < 12; i++) maq.add(rbox(0.30, 0.04, 0.2, 0.008, i % 2 ? M.gray : M.steel, 0, 0.22 + i * 0.05, 1.03));
    maq.add(box(0.36, 0.75, 0.03, M.white, 0, 0.55, 1.15));

    const alav = new THREE.Group();   // parte que sobe e desce junto com o corpo
    scene.add(alav);
    const carro = rbox(0.19, 0.22, 0.17, 0.03, M.white, 0, 0, 0.74);
    alav.add(carro);
    alav.add(rbox(0.62, 0.06, 0.07, 0.02, M.white, 0, 0.02, 0.66));
    const padL = rbox(0.13, 0.08, 0.22, 0.03, M.pad, 0, 0, 0), padR = rbox(0.13, 0.08, 0.22, 0.03, M.pad, 0, 0, 0);
    alav.add(padL, padR);
    const trilhos = [];
    for (const s of [-1, 1]) {
      const t = cyl(0.016, 1, M.steel, 'z');
      alav.add(t); trilhos.push(t);
    }
    const gripL = cyl(0.02, 0.14, M.pad, 'y'), gripR = cyl(0.02, 0.14, M.pad, 'y');
    const ligL = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 10), M.steel), ligR = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 10), M.steel);
    alav.add(gripL, gripR, ligL, ligR);

    return function pose(u) {
      const p = idaEVolta(u, 0.42, 0.52);
      const alfa = lerp(ALFA_BAIXO, ALFA_ALTO, p) * DEG;
      b.reset();
      // pé: bola apoiada na borda do degrau, o tornozelo gira em volta dela
      const bolaY0 = DEGRAU + bolaY + 0.004;
      const tornozelos = [];
      for (const s of [-1, 1]) {
        const bola = v(s * 0.115, bolaY0, 0.0);
        tornozelos[s] = bola.clone().add(v(0, Math.sin(alfa) * Lpe, -Math.cos(alfa) * Lpe));
      }
      const ay = tornozelos[1].y, az = tornozelos[1].z;
      const total = (L1 + L2) * 0.985;
      const hy = ay + Math.sqrt(total * total - (az - HZ) * (az - HZ));
      b.pelve(v(0, hy, HZ));
      aim('pelvis', 'spine_03', wp('pelvis').add(v(0, 1, 0.02)));
      b.cabeca(2);
      const pad = [];
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        b.perna(l, tornozelos[s], v(0, 0.2, 1));
        const bola = v(s * 0.115, bolaY0, 0.0);
        b.pe(l, bola.clone().sub(tornozelos[s]));
        aim("ball_" + l, "ball_leaf_" + l, bola.clone().add(v(0, 0, 1)));   // dedos sempre planos sobre o degrau
      }
      // apoios nos ombros e mãos nas empunhaduras da alavanca
      const ombroY = wp('upperarm_l').y;
      const yPad = ombroY + 0.085;
      alav.position.y = yPad - 0.02;
      for (const s of [-1, 1]) {
        const l = b.lado(s);
        const pp = v(s * 0.17, yPad, -0.01);
        (s > 0 ? padL : padR).position.copy(pp).sub(v(0, yPad - 0.02, 0));
        const gy = yPad - 0.19, gz = 0.30;
        const G = v(s * 0.31, gy, gz);
        b.braco(l, G.clone().add(v(s * 0.035, 0, -0.065)), v(s * 0.8, -0.6, -0.3));
        b.segurar(l, { dedos: v(0, -0.2, 1).normalize(), polegar: v(0, 1, 0), eixo: v(0, 1, 0), giro: -s });
        (s > 0 ? gripL : gripR).position.set(G.x, G.y - (yPad - 0.02), G.z);
        // ligação do grip até o trilho superior
        const t = trilhos[s > 0 ? 1 : 0];
        t.scale.y = 0.74; t.position.set(s * 0.17, 0.115 + 0.0, 0.34 + 0.0);
        t.userData.s = s;
        const lig = s > 0 ? ligL : ligR;
        lig.position.set((s * 0.17 + G.x) / 2, (0.115 + G.y - (yPad - 0.02)) / 2, G.z);
        const a = v(s * 0.17, 0.115, G.z), c = v(G.x, G.y - (yPad - 0.02) + 0.07, G.z);
        const d = c.clone().sub(a);
        lig.position.copy(a).addScaledVector(d, 0.5);
        lig.scale.set(1, d.length(), 1);
        lig.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
      }
      scene.updateMatrixWorld(true);
    };
  },
};
