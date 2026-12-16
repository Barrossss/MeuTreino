// Peças e ajudas do Dia 2 (cabos, barra W, pegada das mãos). Não altera base.js.
import { THREE, DEG, M, v, mesh, cyl, between, esticar, rbox, box } from './base.js';
export { esticar };

// cabo fino entre dois pontos: const cab = novoCabo(scene); cab(a, b) a cada quadro
export function novoCabo(scene, r = 0.006, mat = M.dark) {
  const m = mesh(new THREE.CylinderGeometry(r, r, 1, 8), mat);
  m.userData.len = 1;
  scene.add(m);
  return (a, b) => esticar(m, a, b);
}

// mão fechada em um cabo/barra.  G = centro da pegada; d = para onde os dedos apontam;
// palma = direção da palma até a barra; polegar; eixo = eixo da barra. Devolve a posição do punho.
export function agarrar(b, l, G, d, palma, polegar, eixo, pole) {
  const dn = d.clone().normalize(), pn = palma.clone().normalize();
  const giro = Math.sign(new THREE.Vector3().crossVectors(eixo, dn).dot(pn)) || 1;
  const punho = G.clone().addScaledVector(dn, -0.055).addScaledVector(pn, -0.03);
  b.braco(l, punho, pole);
  b.segurar(l, { dedos: dn, polegar, eixo, giro });
  return punho;
}

// barra W (rosca): ao longo de x, centro na origem do grupo; ângulos no plano x-z
export function barraW() {
  const g = new THREE.Group();
  const X = [-0.32, -0.15, -0.11, -0.04, 0.04, 0.11, 0.15, 0.32], Z = [0, 0, 0.04, 0, 0, 0.04, 0, 0];
  for (let i = 0; i < X.length - 1; i++) {
    if (i === 3) { g.add(between(v(X[i], 0, Z[i]), v(X[i + 1], 0, Z[i + 1]), 0.0135, M.steel)); continue; }
    g.add(between(v(X[i], 0, Z[i]), v(X[i + 1], 0, Z[i + 1]), 0.0135, M.steel));
  }
  for (const s of [-1, 1]) {
    const cap = cyl(0.02, 0.03, M.dark, 'x'); cap.position.x = s * 0.33; g.add(cap);
    const grip = cyl(0.0175, 0.15, M.pad, 'x'); grip.position.set(s * 0.235, 0, 0); g.add(grip);
  }
  const anel = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 8, 20), M.steel.clone());
  anel.position.set(0, 0.02, 0.0); anel.rotation.y = Math.PI / 2; anel.castShadow = true; g.add(anel);
  return g;
}

// torre de pesos simples (coluna de placas). Devolve { grupo, placas }.
export function torrePesos(x, z, altura = 1.7) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(box(0.46, altura, 0.03, M.white, 0, altura / 2 + 0.02, -0.13));
  g.add(box(0.03, altura, 0.26, M.white, -0.23, altura / 2 + 0.02, -0.01));
  g.add(box(0.03, altura, 0.26, M.white, 0.23, altura / 2 + 0.02, -0.01));
  g.add(rbox(0.50, 0.07, 0.34, 0.02, M.gray, 0, altura + 0.05, -0.01));
  g.add(rbox(0.52, 0.05, 0.36, 0.02, M.gray, 0, 0.03, -0.01));
  const placas = [];
  for (let i = 0; i < 12; i++) {
    const pl = rbox(0.36, 0.042, 0.22, 0.008, i % 2 ? M.gray : M.steel, 0, 0.14 + i * 0.05, 0);
    pl.userData.y0 = pl.position.y; g.add(pl); placas.push(pl);
  }
  return { grupo: g, placas };
}
export const sobePlacas = (placas, dy, n = 8) => placas.forEach((pl, i) => { pl.position.y = pl.userData.y0 + (i >= placas.length - n ? dy : 0); });
