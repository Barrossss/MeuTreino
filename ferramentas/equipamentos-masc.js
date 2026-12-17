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
