// Equipamento da rosca na polia baixa (masculino): barra W maior e cabo completo
// (barra -> polia baixa -> polia sob a pilha -> subida atrás da torre -> polia do topo -> pilha).
// Comprimento do cabo constante: o trecho da barra cresce o mesmo que a pilha sobe.
import { THREE, DEG, M, v, rbox, box, cyl, between } from './base.js';
import { torreM, sobeTorre, caboPoli, em } from './equipamentos-masc.js';

const R = 0.04;   // raio das polias

// barra W: reta ao centro, dois trechos inclinados por lado. A pegada fica no trecho inclinado externo.
// Pontos (x, z): extremo 0.40 -> 0.25 (reta), 0.25 -> 0.15 (inclina para a frente), 0.15 -> 0.06 (volta), centro reto.
const X = [0.40, 0.25, 0.15, 0.06], Z = [0, 0, 0.05, 0];
export function barraWM() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) g.add(between(v(s * X[i], 0, Z[i]), v(s * X[i + 1], 0, Z[i + 1]), 0.0135, M.steel));
    const c = cyl(0.02, 0.03, M.dark, 'x'); c.position.set(s * 0.41, 0, 0); g.add(c);
    // empunhadura de borracha no trecho inclinado externo
    const a = v(s * 0.245, 0, 0.0), b2 = v(s * 0.155, 0, 0.05);
    g.add(between(a, b2, 0.0175, M.pad));
  }
  g.add(between(v(-X[3], 0, 0), v(X[3], 0, 0), 0.0135, M.steel));
  const anel = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 8, 20), M.steel.clone());
  anel.position.set(0, 0.026, 0.0); anel.rotation.y = Math.PI / 2; anel.castShadow = true; g.add(anel);
  return g;
}
// centro da pegada e eixo (direção) do trecho inclinado, em coordenadas da barra, para o lado s (+1 = +x)
export const pegadaW = (s) => ({ centro: v(s * 0.2, 0, 0.025), eixo: v(-s * 0.1, 0, 0.05).normalize() });
export const ANEL_Y = 0.052;   // topo do anel, onde o cabo prende

// ponto de tangência no círculo (centro C, raio R no plano z-y) vindo de A, cabo girando no sentido anti-horário (z para a direita, y para cima)
function tangenteCCW(A, C, r) {
  const dz = A.z - C.z, dy = A.y - C.y, d = Math.hypot(dz, dy), al = Math.atan2(dy, dz), de = Math.acos(Math.min(1, r / d));
  for (const f of [al + de, al - de]) {
    const T = [C.z + r * Math.cos(f), C.y + r * Math.sin(f)], vel = [-Math.sin(f), Math.cos(f)];
    if ((T[0] - A.z) * vel[0] + (T[1] - A.y) * vel[1] > 0) return f;
  }
  return al + de;
}

export function montarEstacao(scene, { ZP = 0.7, ZS = 1.08, altura = 1.9 } = {}) {
  const Yb = 0.09, ZP2 = ZS + 0.2, H = altura + 0.155;
  // plataforma sob a máquina
  scene.add(rbox(0.95, 0.03, 1.62, 0.012, M.gray, 0, 0.015, 0.5 + 0.81));
  const tp = torreM(0, ZS, altura, 12); scene.add(tp.grupo);
  const roda = (z, y) => scene.add(em(cyl(R, 0.025, M.steel, 'x'), 0, y, z));
  const eixo = (z, y, len = 0.14) => scene.add(em(cyl(0.008, len, M.dark, 'x'), 0, y, z));
  const placa = (z, y, h, l) => { for (const s of [-1, 1]) scene.add(rbox(0.018, h, l, 0.006, M.white, s * 0.052, y, z)); };
  // polia baixa (P1) em um garfo apoiado na plataforma
  const C1 = v(0, Yb + R, ZP);
  roda(C1.z, C1.y); eixo(C1.z, C1.y); placa(ZP, 0.16, 0.26, 0.15);
  // polia sob a pilha, atrás (P2)
  const C2 = v(0, Yb + R, ZP2);
  roda(C2.z, C2.y); eixo(C2.z, C2.y); placa(ZP2, 0.12, 0.18, 0.12);
  scene.add(rbox(0.12, 0.03, 0.2, 0.01, M.white, 0, 0.045, ZP2 + 0.01));
  // polias do topo (P3 atrás, P4 sobre a fenda da tampa)
  const C3 = v(0, H, ZP2), C4 = v(0, H, ZS + R);
  roda(C3.z, C3.y); roda(C4.z, C4.y); eixo(C3.z, C3.y, 0.14); eixo(C4.z, C4.y, 0.14);
  for (const s of [-1, 1]) scene.add(rbox(0.018, 0.2, ZP2 + 0.1 - ZS + 0.02, 0.006, M.white, s * 0.052, H - 0.07, (ZP2 + 0.1 + ZS) / 2 - 0.04));
  scene.add(rbox(0.13, 0.025, 0.12, 0.008, M.white, 0, altura + 0.115, ZS + 0.12));
  // cabo: barra -> arco em P1 -> reta embaixo -> arco em P2 -> subida -> arco em P3 -> reta no topo -> arco em P4 -> descida até a pilha
  const NARC = 3;
  const cabo = caboPoli(scene, 17);
  const arco = (C, a0, a1) => Array.from({ length: NARC }, (_, k) => { const f = (a0 + (a1 - a0) * (k + 1) / NARC) * DEG; return v(0, C.y + R * Math.sin(f), C.z + R * Math.cos(f)); });
  const f0 = (C, a) => v(0, C.y + R * Math.sin(a * DEG), C.z + R * Math.cos(a * DEG));
  function puxar(A, dy) {   // A = ponto de prender na barra; dy = quanto a pilha subiu; devolve o ponto no topo da placa
    const fim = sobeTorre(tp, dy, 6);
    let f1 = tangenteCCW(A, C1, R) / DEG; if (f1 < 90) f1 += 360;
    const T1 = f0(C1, f1);
    const pts = [A, T1, ...arco(C1, f1, 270), v(0, Yb, ZP2),   // P1 até a base de P2
      ...arco(C2, 270, 360), v(0, H, ZP2 + R),               // subida
      ...arco(C3, 0, 90), v(0, H + R, ZS + R),               // topo
      ...arco(C4, 90, 180), fim];
    cabo(pts);
    return pts;
  }
  return { tp, C1, puxar, ZP, ZS };
}
