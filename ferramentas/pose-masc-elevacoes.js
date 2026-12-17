// Joelhos levemente soltos para as elevações masculinas: baixa a pelve `queda` metros e refaz as pernas com os
// tornozelos exatamente onde estavam em pé (pés no chão, sem deslizar); os joelhos dobram para a frente.
// Chamar logo depois de b.reset() (e de b.cabeca). Antes, em montar(), guarde: const pe0 = pesDeRepouso(b).
import { v } from './base.js';
export function pesDeRepouso(b) {
  b.reset();
  const r = {};
  for (const l of ['l', 'r']) r[l] = { t: b.wp('foot_' + l), dir: b.wp('ball_' + l).sub(b.wp('foot_' + l)) };
  r.pelve = b.wp('pelvis');
  return r;
}
export function joelhosSoltos(b, r, queda = 0.03) {
  b.pelve(r.pelve.clone().add(v(0, -queda, 0)));
  for (const l of ['l', 'r']) { b.perna(l, r[l].t, v(0, 0.05, 1)); b.pe(l, r[l].dir); }
}
