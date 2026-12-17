// Ajudas do personagem masculino (mão maior que a feminina). Não altera base.js nem equipamentos-dia2.js.
import { THREE, DEG, v } from './base.js';
export { novoCabo, barraW, torrePesos, sobePlacas } from './equipamentos-dia2.js';

// A pegada fica no meio da palma: ~0.115 do punho ao longo dos dedos e ~0.03 para o lado da palma.
export const PEGADA = { along: 0.115, palm: 0.03 };
export const centro = (punho, dedos, palma) => punho.clone().addScaledVector(dedos.clone().normalize(), PEGADA.along).addScaledVector(palma.clone().normalize(), PEGADA.palm);

// mão fechada em cabo/barra. punho = posição do punho (osso 'hand'); dedos = para onde os dedos apontam;
// palma = do punho ao cabo (lado da palma); polegar = lado do polegar; eixo = eixo do cabo; polegarCurva = ângulos (graus) do polegar em volta do cabo.
// Devolve o centro da pegada (onde fica o cabo).
export function agarrarM(b, l, punho, dedos, palma, polegar, eixo, pole, { polegarCurva = [25, 65, 95], curva = [55, 125, 185] } = {}) {
  const dn = dedos.clone().normalize();
  const giro = Math.sign(new THREE.Vector3().crossVectors(eixo, dn).dot(palma)) || 1;
  b.braco(l, punho, pole);
  segurarM(b, l, { dedos: dn, polegar, eixo, giro, polegarCurva, curva });
  return centro(punho, dn, palma);
}

export function segurarM(b, l, { dedos, polegar, eixo, giro, polegarCurva, curva }) {
  const { aim, wp, bones } = b;
  aim('hand_' + l, 'middle_01_' + l, wp('hand_' + l).add(dedos));
  const h = bones['hand_' + l];
  const hp = wp('hand_' + l);
  const dm = wp('middle_01_' + l).sub(hp).normalize();
  const th = wp('thumb_01_' + l).sub(hp);
  th.addScaledVector(dm, -th.dot(dm)).normalize();
  const alvo = polegar.clone(); alvo.addScaledVector(dm, -alvo.dot(dm)).normalize();
  let ang = Math.acos(Math.min(1, Math.max(-1, th.dot(alvo))));
  if (new THREE.Vector3().crossVectors(th, alvo).dot(dm) < 0) ang = -ang;
  const rq = new THREE.Quaternion().setFromAxisAngle(dm, ang);
  const bq = h.getWorldQuaternion(new THREE.Quaternion());
  const pq = h.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  h.quaternion.copy(pq.multiply(rq.multiply(bq)));
  h.updateWorldMatrix(false, true);
  const dm2 = wp('middle_01_' + l).sub(wp('hand_' + l)).normalize();
  for (const f of ['index', 'middle', 'ring', 'pinky']) {
    const nomes = [f + '_01_' + l, f + '_02_' + l, f + '_03_' + l, f + '_04_leaf_' + l];
    curva.forEach((deg, i) => {
      const d = dm2.clone().applyAxisAngle(eixo, giro * deg * DEG);
      aim(nomes[i], nomes[i + 1], wp(nomes[i]).add(d));
    });
  }
  if (polegarCurva) {
    const nomes = ['thumb_01_' + l, 'thumb_02_' + l, 'thumb_03_' + l, 'thumb_04_leaf_' + l];
    polegarCurva.forEach((deg, i) => {
      const d = dm2.clone().applyAxisAngle(eixo, giro * deg * DEG);
      if (bones[nomes[i + 1]]) aim(nomes[i], nomes[i + 1], wp(nomes[i]).add(d));
    });
  }
}

// ---------- máquina de cabos com física ----------
import { M, rbox, box, cyl, between } from './base.js';
import { novoCabo as _novoCabo } from './equipamentos-dia2.js';

// torre de pesos (sem logo). Centro em (x,z); placas deslizam entre duas hastes; tampa com fenda para o cabo.
// Devolve { grupo, placas, topoY(n) }: n = quantas placas de cima sobem juntas.
export function torreM(x, z, altura = 1.9, nPlacas = 12) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  for (const s of [-1, 1]) {   // estrutura aberta (quatro colunas finas), para a pilha aparecer
    g.add(box(0.04, altura, 0.04, M.white, s * 0.23, altura / 2 + 0.02, -0.13));
    g.add(box(0.04, altura, 0.04, M.white, s * 0.23, altura / 2 + 0.02, 0.12));
  }
  for (const s of [-1, 1]) g.add(rbox(0.22, 0.07, 0.34, 0.02, M.gray, s * 0.14, altura + 0.05, -0.01));   // tampa com fenda de 0.06 no meio
  g.add(rbox(0.52, 0.05, 0.36, 0.02, M.gray, 0, 0.03, -0.01));
  for (const s of [-1, 1]) g.add(em(cyl(0.008, altura - 0.1, M.steel, 'y'), s * 0.14, altura / 2 + 0.02, 0));
  const placas = [];
  for (let i = 0; i < nPlacas; i++) {
    const pl = rbox(0.36, 0.042, 0.22, 0.008, i % 2 ? M.gray : M.steel, 0, 0.14 + i * 0.05, 0);
    pl.userData.y0 = pl.position.y; g.add(pl); placas.push(pl);
  }
  // haste do seletor: do topo da placa levantada até o ponto do cabo (comprimento redimensionado a cada quadro)
  const haste = cyl(0.008, 1, M.steel, 'y'); haste.userData.len = 1; g.add(haste);
  const topo0 = 0.14 + (nPlacas - 1) * 0.05 + 0.021;
  return { grupo: g, placas, topo0, haste, x, z };
}
// sobe as n placas de cima por dy; devolve o ponto do cabo no mundo (acima da placa)
export function sobeTorre(t, dy, n = 6, hCabo = 0.09) {
  t.placas.forEach((pl, i) => { pl.position.y = pl.userData.y0 + (i >= t.placas.length - n ? dy : 0); });
  const y0 = t.topo0 + dy, y1 = t.topo0 + dy + hCabo;
  t.haste.position.set(0, (y0 + y1) / 2, 0); t.haste.scale.set(1, y1 - y0, 1);
  return v(t.x, y1, t.z);
}
// cabo entre vários pontos (polilinha), um cilindro por trecho
export function caboPoli(scene, n, r = 0.006) {
  const cs = Array.from({ length: n }, () => _novoCabo(scene, r));
  return (pts) => cs.forEach((c, i) => c(pts[i], pts[i + 1]));
}

// posiciona um objeto (use no lugar de translateX/Y/Z, que seguem o eixo girado de cilindros deitados)
export const em = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// ---------- cabo em volta de uma polia (plano y-z; x fixo) ----------
// P = ponto de onde o cabo vem (y,z em v(0,y,z)); C = centro da polia; r = raio; ccw = true se o cabo dá a volta no sentido anti-horário
// (olhando com z para a direita e y para cima); fim = ponto em que o cabo sai da polia no ângulo `saida` (graus, direção do cabo ao sair).
// Devolve { T1, T2, comprimento (trecho reto + arco), arco }.
export function caboPolia(P, C, r, ccw, saidaDeg) {
  const p = [P.y, P.z], c = [C.y, C.z];
  const d = [c[0] - p[0], c[1] - p[1]], L = Math.hypot(d[0], d[1]);
  const t = Math.sqrt(Math.max(L * L - r * r, 0)), a = Math.asin(Math.min(1, r / L));
  const base = Math.atan2(d[0], d[1]);                       // ângulo (medido de z para y) da direção P->C
  // duas tangentes: direção base ± a; o centro deve ficar à esquerda (ccw) ou à direita (cw) do cabo
  let best = null;
  for (const s of [-1, 1]) {
    const ang = base + s * a, dir = [Math.sin(ang), Math.cos(ang)];            // [dy, dz]
    const T = [p[0] + dir[0] * t, p[1] + dir[1] * t];
    const cross = dir[1] * (c[0] - T[0]) - dir[0] * (c[1] - T[1]);             // (dz * dyc - dy * dzc) > 0 => centro à esquerda no plano (z,y)
    if ((cross > 0) === ccw) best = { T, dir, ang };
  }
  const aT1 = Math.atan2(best.T[0] - c[0], best.T[1] - c[1]);
  const ang2 = (saidaDeg * Math.PI) / 180;                  // direção de saída; ponto de saída = perpendicular
  const aT2 = ccw ? ang2 - Math.PI / 2 : ang2 + Math.PI / 2;
  let arco = ccw ? aT2 - aT1 : aT1 - aT2;
  arco = ((arco % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const T2 = [c[0] + r * Math.sin(aT2), c[1] + r * Math.cos(aT2)];
  return { T1: v(C.x, best.T[0], best.T[1]), T2: v(C.x, T2[0], T2[1]), comprimento: t + r * arco, arco, a1: aT1, ccw };
}

// pontos ao longo do arco de uma polia (de T1 até o fim do arco), n trechos
export function arcoPts(C, r, res, n = 4) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, a = res.a1 + (res.ccw ? 1 : -1) * res.arco * f;
    out.push(v(C.x, C.y + r * Math.sin(a), C.z + r * Math.cos(a)));
  }
  return out;
}
