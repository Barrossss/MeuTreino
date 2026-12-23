// Telas do MeuTreino: treino guiado. Usa a base que fica em app.js (estado, desenho, navegação).
import * as G from './guiado.js';
import * as L from './logica.js';
import { repetirAoSegurar } from './segurar.js';
import { CIRC_ANEL, RAIO_ANEL, abrirSessao, ajustarDescanso, audio, avisar, barra, bip, contarFim, definirDesc, desc, desenhar, estado, folha, h, ico, irSemHistorico, salvar, tela, textoTempo } from './app.js';
import { seletorCarga } from './tela-editar.js';
import { miniaturaAnim } from './tela-fichas.js';
import { abrirTecnica, tecnicas } from './tela-mais.js';
import { abrirTroca, concluir, cronDecorrido, cronDoExercicio, definirCron, painelCronometro, quadroAnimacao } from './tela-treino.js';

// ---------- Treino guiado (Sprint 22): #/guiado/<dia> ----------
// Uma coisa por vez: a série de agora (carga, repetições, "Feito"), depois o descanso com o que vem a seguir, e assim até o fim.
// As marcas são as mesmas da tela do exercício: dá para sair e voltar, ou misturar os dois jeitos.
let guia = { treino: null, pulados: new Set(), ultimo: null, passo: '', reps: null }; // treino = o início desta sessão: outro treino do mesmo dia começa do zero
export function telaGuiado(r) {
  const t0 = L.acharTreino(estado, r[1]);
  if (!t0) { irSemHistorico(['']); return; }
  if (!abrirSessao(t0)) { irSemHistorico(['dia', t0.id]); return; } // há outro treino em andamento: a tela do dia pergunta
  const s = estado.sessao;
  if (guia.treino !== s.iniciadoEm) guia = { treino: s.iniciadoEm, pulados: new Set(), ultimo: null, passo: '', reps: null };
  const t = L.treinoEfetivo(t0, s), p = L.progresso(s), passo = G.proximoPasso(t.exercicios, s, guia.pulados);
  const cab = h('div', { class: 'topo guia' }, h('a', { class: 'btn sec mini', href: '#/dia/' + encodeURIComponent(t0.id) }, ico('voltar'), 'Lista'), h('span', { class: 'mudo cresce contador' }, `${p.feitas} de ${p.total} séries`),
    guia.ultimo ? h('button', { class: 'sec mini', id: 'g-desfazer', onclick: desfazerGuiado }, 'Desfazer') : null);
  const andamento = barra(p.feitas, p.total, 'dia-' + t0.id);
  if (passo.tipo === 'fim' || passo.tipo === 'pulados') { definirDesc(null); tela.append(cab, andamento, ...telaFimGuiado(t, s, passo)); return; }
  if (desc) { tela.append(cab, andamento, ...telaDescansoGuiado(passo, s)); tickGuiado(); return; }
  const e = passo.ex, tempo = L.ehTempo(e), aquec = passo.tipo === 'aquecimento', chave = `${e.id}:${passo.tipo}:${passo.i}`;
  if (guia.passo !== chave) { guia.passo = chave; guia.reps = G.repsSugeridas(s, e); }
  const sel = tempo ? null : seletorCarga(s.cargas[e.id]);
  const alvo = h('p', { class: 'sub ex-sub', id: 'g-alvo' });
  const pintaAlvo = () => { alvo.textContent = `${G.tituloDoPasso(passo)} · ${G.alvoDoPasso(passo, sel ? L.lerCarga(sel.value) : null)}`; };
  if (sel) { sel.id = 'carga'; sel.setAttribute('aria-label', 'Carga em kg'); sel.addEventListener('change', () => { estado.sessao = L.definirCarga(estado.sessao, e.id, sel.value); salvar(); pintaAlvo(); }); }
  pintaAlvo();
  const valor = h('b', { id: 'g-reps', 'aria-live': 'polite' }, String(guia.reps || '—'));
  const muda = (d) => { guia.reps = Math.max(1, Math.min(L.REPS_MAX, (guia.reps || 0) + d)); valor.textContent = String(guia.reps); };
  const ultima = L.ultimaVez(estado.historico, e.nome), rot = L.rotulosSuperserie(t.exercicios).get(e.id), podeTrocar = !e.extra && !(s.feitas[e.id] || []).some(Boolean);
  const feito = () => {
    guia.ultimo = { sessao: estado.sessao };
    if (aquec) estado.sessao = L.alternarAquecimento(estado.sessao, e.id, passo.i).sessao;
    else {
      const base = tempo ? estado.sessao : L.definirCarga(estado.sessao, e.id, sel.value);
      estado.sessao = L.alternarSerie(base, e.id, passo.i, tempo ? L.tempoDaSerie(cronDecorrido(cronDoExercicio(e)), e.tempo) : null, tempo ? null : guia.reps || 0).sessao;
      if (tempo) definirCron(null);
    }
    salvar(); audio();
    const seg = G.descansoDoPasso(t.exercicios, estado.sessao, passo, guia.pulados);
    definirDesc(seg > 0 ? { fim: Date.now() + seg * 1000, total: seg, avisou: false } : null);
    desenhar(true); tela.scrollTop = 0;
  };
  tela.append(cab, andamento, h('h1', { class: 'ex-titulo', id: 'g-nome' }, rot ? `${rot} · ${e.nome}` : e.nome), alvo,
    e.nota && !e.trocado ? h('div', { class: 'ex-nota mudo' }, e.nota) : null,
    ultima ? h('div', { class: 'ex-ultima' }, h('span', { class: 'mudo' }, `Última vez: ${ultima.tipo === 'tempo' ? L.formatarValor(ultima.tempo, 'tempo') : ultima.series ? L.resumoSeries(ultima.series) : L.formatarCarga(ultima.carga)}`)) : null,
    quadroAnimacao(e.anim),
    tempo && !aquec ? painelCronometro(e, feito) : null,
    tempo || aquec ? (sel ? h('div', { class: 'ex-campos so-descanso' }, h('div', {}, h('label', { for: 'carga' }, 'Carga do treino (kg)'), sel)) : null)
      : h('div', { class: 'ex-campos' }, h('div', {}, h('label', { for: 'carga' }, 'Carga (kg)'), sel),
        h('div', {}, h('label', {}, 'Repetições'), h('div', { class: 'g-passos' }, repetirAoSegurar(h('button', { class: 'sec', type: 'button', 'aria-label': 'Uma repetição a menos' }, '−'), () => muda(-1)), valor, repetirAoSegurar(h('button', { class: 'sec', type: 'button', 'aria-label': 'Uma repetição a mais' }, '+'), () => muda(1))))),
    h('button', { class: 'grande', id: 'g-feito', onclick: feito }, ico('check'), aquec ? 'Aquecimento feito' : 'Série feita'),
    h('div', { class: 'g-extras' }, h('button', { class: 'sec', id: 'g-depois', onclick: () => { guia.pulados.add(e.id); desenhar(true); } }, 'Fazer depois'),
      podeTrocar ? h('button', { class: 'sec', id: 'g-trocar', onclick: () => abrirTroca(t0, e) }, 'Trocar') : null,
      tecnicas?.[e.anim] ? h('button', { class: 'sec', onclick: () => abrirTecnica(e) }, 'Como fazer?') : null));
}
function desfazerGuiado() {
  if (!guia.ultimo || guia.ultimo.sessao.iniciadoEm !== estado.sessao?.iniciadoEm) return;
  estado.sessao = guia.ultimo.sessao; guia.ultimo = null; guia.passo = ''; definirDesc(null); definirCron(null); salvar(); desenhar(true); avisar('Última série desfeita.');
}
function telaDescansoGuiado(passo, s) {
  const anel = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); anel.setAttribute('viewBox', '0 0 100 100'); anel.setAttribute('aria-hidden', 'true');
  anel.innerHTML = `<circle class="anel-fundo" cx="50" cy="50" r="${RAIO_ANEL}"/><circle class="anel-resta" cx="50" cy="50" r="${RAIO_ANEL}" stroke-dasharray="${CIRC_ANEL}"/>`;
  return [h('h1', { class: 'centro', id: 'g-descanso' }, 'Descanso'), h('div', { class: 'g-relogio', role: 'timer', 'aria-label': 'Tempo de descanso' }, anel, h('b', { id: 'g-tempo' })),
    h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: () => ajustarDescanso(-15000) }, '−15\u00a0s'), h('button', { class: 'sec', onclick: () => ajustarDescanso(15000) }, '+15\u00a0s')),
    h('div', { class: 'card linha g-seguir', id: 'g-seguir' }, miniaturaAnim(passo.ex.anim), h('div', { class: 'cresce' }, h('div', { class: 'mudo pequeno' }, 'A seguir'), h('div', { class: 'nome' }, G.textoASeguir(passo, s.cargas[passo.ex.id])))),
    h('button', { class: 'grande', id: 'g-pular', onclick: () => { definirDesc(null); desenhar(true); } }, 'Pular descanso')];
}
// Relógio do descanso na tela guiada: a mesma conta do painel (hora de término). No fim, avisa e já mostra a próxima série.
export function tickGuiado() {
  if (!desc) return;
  const resta = Math.ceil((desc.fim - Date.now()) / 1000);
  contarFim(resta);
  if (resta <= 0) {
    if (!desc.avisou) { desc.avisou = true; if (estado.config.som) navigator.vibrate?.([300, 150, 300]); bip(); }
    if (folha.classList.contains('aberta')) return; // com uma folha aberta, espera ela fechar para passar à próxima série
    definirDesc(null); desenhar(true); return;
  }
  const n = document.getElementById('g-tempo'), a = document.querySelector('.g-relogio .anel-resta');
  if (!n || !a) return;
  n.textContent = textoTempo(resta); a.style.strokeDashoffset = String(CIRC_ANEL * (1 - Math.max(0, Math.min(1, (desc.fim - Date.now()) / (desc.total * 1000)))));
}
function telaFimGuiado(t, s, passo) {
  const falta = passo.tipo === 'pulados';
  return [h('h1', { id: 'g-fim' }, falta ? 'Falta o que ficou para depois' : 'Treino completo!'),
    ...(falta ? passo.lista.map((e) => h('button', { class: 'card linha g-voltar', type: 'button', onclick: () => { guia.pulados.delete(e.id); desenhar(true); } }, miniaturaAnim(e.anim), h('span', { class: 'cresce nome' }, e.nome), h('span', { class: 'chip' }, 'Fazer agora')))
      : [h('div', { class: 'card' }, G.resumoGuiado(t.exercicios, s, L.seriesDaSessao).map((x) => h('div', { class: 'reg-ex' }, h('span', { class: 'cresce' }, h('b', {}, x.nome), h('small', {}, x.texto)), x.completo ? ico('check') : null)))]),
    h('button', { class: falta ? 'sec grande' : 'grande', id: 'g-concluir', disabled: !L.sessaoTemMarcas(s), onclick: concluir }, 'Concluir treino')];
}
