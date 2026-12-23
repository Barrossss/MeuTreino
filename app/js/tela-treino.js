// Telas do MeuTreino: o dia de treino, o exercício e o resumo. Usa a base que fica em app.js (estado, desenho, navegação).
import * as CQ from './conquistas.js';
import * as CP from './copias.js';
import * as L from './logica.js';
import * as ME from './metas.js';
import * as T from './treino.js';
import { CHAVE_BACKUP, abrirSessao, audio, avisar, avisarDesfazer, barra, bip, dataBonita, definirDirPedida, definirEstado, desfazerTreino, estado, fecharDescanso, gravarLS, guardarAgora, h, ico, iniciarDescanso, ir, irSemHistorico, lerLS, limparSessaoVelha, pedirTrocaDeTreino, redesenhar, resumoDoDia, salvar, tela, ultimaBarra } from './app.js';
import { linhaSerie, seletorCarga } from './tela-editar.js';
import { miniaturaAnim, telaBiblioteca } from './tela-fichas.js';
import { abrirTecnica, biblioteca, confirmarFolha, fecharFolha, montarFolha, salvarBackup, tecnicas } from './tela-mais.js';
import { cartaoNovaConquista, linhaDoHistorico, sv } from './tela-progresso.js';

// outros módulos só enxergam estas variáveis; para trocar o valor, usam estas funções
export function definirCron(v) { cron = v; }
export function definirResumoVoltar(v) { resumoVoltar = v; }

// ---------- Treino escolhido ----------
export function telaDia(r) {
  if (r[2] === 'extra') { telaBiblioteca(r, true); return; }
  const t0 = L.acharTreino(estado, r[1]);
  if (!t0) { irSemHistorico(['']); return; }
  if (!abrirSessao(t0)) { pedirTrocaDeTreino(t0); return; }
  const s = estado.sessao, p = L.progresso(s), t = L.treinoEfetivo(t0, s);
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/' }, ico('voltar'), 'Início')),
    h('div', { class: 'cab-dia' }, h('div', { class: 'tempo-total', role: 'timer', 'aria-label': 'Tempo de treino' }, ico('relogio'), h('b', { id: 'tempo-total' }, '00:00')), h('h1', {}, t.nome), h('p', { class: 'sub' }, t.descricao),
      h('div', { class: 'mudo' }, resumoDoDia(t0)),
      barra(p.feitas, p.total, 'dia-' + t.id), h('div', { class: 'mudo', id: 'dia-feitas' }, [`${p.feitas} de ${p.total} séries feitas`, p.feitas && p.feitas < p.total ? T.textoTermino(s.iniciadoEm, T.minutosPrevistos(t0, estado.historico)) : ''].filter(Boolean).join(' · '))));
  iniciarTempoTotal(s.iniciadoEm);
  if (t.exercicios.length && p.feitas < p.total) tela.append(h('a', { class: 'btn sec grande', id: 'ir-guiado', style: 'margin:2px 0 12px', href: '#/guiado/' + encodeURIComponent(t0.id) }, ico('play'), p.feitas ? 'Continuar no modo guiado' : 'Treino guiado'));
  for (const g of L.agruparTreino(t.exercicios)) {
    const cartoes = g.itens.map(({ ex: e, rotulo }) => cartaoDoDia(t0, e, rotulo, s));
    if (g.superserie) tela.append(h('div', { class: 'superserie', role: 'group', 'aria-label': `Supersérie ${g.superserie}` }, h('div', { class: 'etiqueta' }, `Supersérie ${g.superserie}`), ...cartoes));
    else tela.append(...cartoes);
  }
  tela.append(h('a', { class: 'btn sec grande', id: 'so-hoje', style: 'margin-top:8px', href: `#/dia/${encodeURIComponent(t0.id)}/extra` }, '+ Exercício só hoje'),
    h('button', { class: 'grande', style: 'margin-top:10px', disabled: p.feitas === 0, onclick: concluir }, 'Concluir treino'),
    h('button', { class: 'sec perigo grande', style: 'margin-top:10px', disabled: p.feitas === 0, onclick: async () => {
      if (!(await confirmarFolha('Limpar marcações?', 'Todas as séries marcadas neste treino serão desmarcadas.', 'Limpar', true))) return;
      const antes = estado.sessao;
      estado.sessao = (antes.extras || []).reduce(L.adicionarExtra, L.iniciarSessao(t0)); ultimaBarra.delete('dia-' + t0.id); salvar(); redesenhar();
      avisarDesfazer('Marcações limpas.', () => { if (!estado.sessao || (estado.sessao.treinoId === antes.treinoId && !L.sessaoTemMarcas(estado.sessao))) estado.sessao = antes; }); } }, 'Limpar marcações'));
}
function cartaoDoDia(t0, e, rotulo, s) {
  const marcas = s.feitas[e.id] || [];
  const feitas = marcas.filter(Boolean).length;
  const completo = feitas === marcas.length;
  const detalhe = [L.descricaoSeries(e), L.ehTempo(e) ? null : L.formatarCarga(s.cargas[e.id]), e.aquecimento ? `${e.aquecimento} de aquecimento` : null].filter(Boolean).join(' · ');
  const acoes = [];
  if (e.trocado && !feitas) acoes.push(h('button', { class: 'sec mini', onclick: () => { estado.sessao = L.desfazerTrocaHoje(estado.sessao, e.id, t0.exercicios.find((x) => x.id === e.id)); salvar(); redesenhar(); } }, 'Voltar ao da ficha'));
  const botaoTroca = h('button', { class: 'sec troca-hoje', type: 'button', 'aria-label': `Trocar hoje: ${e.nome}`, disabled: feitas > 0, title: feitas > 0 ? 'Só dá para trocar antes de marcar séries' : 'Trocar hoje', onclick: () => abrirTroca(t0, e) }, ico('troca'));
  const botaoTirar = e.extra ? h('button', { class: 'sec troca-hoje', type: 'button', 'aria-label': `Tirar de hoje: ${e.nome}`, disabled: feitas > 0, title: feitas > 0 ? 'Só dá para tirar antes de marcar séries' : 'Tirar de hoje', onclick: () => {
    const antes = estado.sessao; estado.sessao = L.tirarExtra(estado.sessao, e.id); salvar(); redesenhar();
    avisarDesfazer(`${e.nome} saiu de hoje.`, () => { if (estado.sessao?.treinoId === antes.treinoId) estado.sessao = L.adicionarExtra(estado.sessao, e); }); } }, ico('fechar')) : null;
  return h('div', { class: 'card ex-dia' + (rotulo ? ' em-super' : '') },
    h('a', { class: 'linha ex-link', href: '#/ex/' + encodeURIComponent(e.id) },
      h('div', { class: 'cresce' }, h('div', { class: 'nome' }, rotulo ? h('span', { class: 'rot-super' }, rotulo) : null, e.nome), h('div', { class: 'mudo' }, detalhe),
        e.trocado ? h('div', { class: 'mudo trocado' }, `Trocado hoje (na ficha: ${e.nomeDaFicha})`) : e.extra ? h('div', { class: 'mudo trocado' }, 'Só hoje') : null),
      h('span', { class: 'chip' }, completo ? [ico('check'), 'feito'] : `${feitas}/${marcas.length}`)),
    botaoTirar || botaoTroca, acoes.length ? h('div', { class: 'ex-dia-acoes' }, acoes) : null);
}
// Folha "Trocar hoje": os outros exercícios da ficha do dia e as animações conhecidas. Vale só para este treino.
export function abrirTroca(t0, ex) {
  const op = L.opcoesDeTroca(t0, ex.id, estado.config.ficha);
  const escolher = (novo) => {
    fecharFolha();
    const r = L.trocarExercicioHoje(estado.sessao, ex.id, novo);
    if (!r.trocou) { avisar('Só dá para trocar antes de marcar séries.'); return; }
    estado.sessao = r.sessao; salvar(); avisar('Trocado só por hoje. A ficha não mudou.'); redesenhar();
  };
  const opcao = (id, nome, novo) => h('button', { type: 'button', class: 'op-anim', onclick: () => escolher(novo) }, miniaturaAnim(id), h('span', {}, nome));
  const animacoes = op.animacoes.filter((a) => !op.daFicha.some((x) => x.anim === a.id));
  montarFolha('Trocar hoje', [h('p', { class: 'mudo' }, `No lugar de "${ex.nomeDaFicha || ex.nome}", só neste treino. A ficha continua igual e o histórico guarda o que você fez.`),
    op.daFicha.length ? h('h3', {}, 'Da ficha de hoje') : null,
    op.daFicha.length ? h('div', { class: 'grade-anim' }, op.daFicha.map((o) => opcao(o.anim, o.nome, { nome: o.nome, anim: o.anim, tipo: o.tipo, tempo: o.tempo, reps: o.reps, carga: o.carga }))) : null,
    h('h3', {}, 'Outros exercícios'),
    h('div', { class: 'grade-anim' }, animacoes.map((a) => opcao(a.id, a.nome, { nome: a.nome, anim: a.id, tipo: a.id === 'prancha' ? 'tempo' : 'reps', tempo: L.TEMPO_PADRAO, carga: null })))],
  h('button', { class: 'sec grande', onclick: fecharFolha }, 'Cancelar'));
}
// Cronômetro total: calculado por Date.now(), só roda com a tela do treino aberta.
let tempoTotal = null;
export function pararTempoTotal() { clearInterval(tempoTotal); tempoTotal = null; }
function iniciarTempoTotal(inicio) {
  pararTempoTotal();
  const t0 = Date.parse(inicio);
  const pinta = () => { const el = document.getElementById('tempo-total'); if (!el) { pararTempoTotal(); return; } el.textContent = L.formatarRelogio(Math.max(0, Math.floor((Date.now() - t0) / 1000))); };
  pinta(); tempoTotal = setInterval(pinta, 1000);
}
export async function concluir() {
  const p = L.progresso(estado.sessao);
  if (p.feitas < p.total && !(await confirmarFolha('Concluir assim mesmo?', `Você fez ${p.feitas} de ${p.total} séries.`, 'Concluir'))) return;
  definirEstado(L.concluirSessao(estado));
  salvar(); fecharDescanso(); guardarAgora('treino'); CP.protegerArmazenamento();
  ultimaBarra.clear();
  irSemHistorico(['resumo', estado.historico[0].id]);
}
// Anel laranja que se completa, com o check no meio (a comemoração). Sem emoji.
function anelFesta() {
  const f = h('div', { class: 'festa cabeca', 'aria-hidden': 'true' });
  f.innerHTML = '<svg viewBox="0 0 120 120"><circle class="anel-fundo" cx="60" cy="60" r="52"/><circle class="anel" cx="60" cy="60" r="52" pathLength="100"/><path class="visto" d="M38 62l16 16 30-34" pathLength="100"/></svg>';
  return f;
}
export let resumoVoltar = null; // de onde o resumo foi aberto: '#/historico' ou '#/calendario'
export let origemEdicao = null; // o mesmo, guardado para a edição voltar ao resumo com o botão certo
export async function apagarRegistro(reg) {
  if (!(await confirmarFolha('Apagar este treino?', `"${reg.treinoNome}" de ${L.dataCompleta(reg.data)} sai do histórico, dos recordes, dos gráficos e do calendário.`, 'Apagar', true))) return;
  estado.historico = L.removerRegistro(estado.historico, reg.id); salvar(); avisarDesfazer('Treino apagado.', desfazerTreino(reg)); irSemHistorico(['historico']);
}
export function telaResumo(r) {
  const reg = estado.historico.find((x) => x.id === r[1]);
  if (!reg) { irSemHistorico(['historico']); return; }
  const veio = resumoVoltar; resumoVoltar = null;
  const sf = L.seriesDoRegistro(reg), dur = L.duracaoSegundos(reg), recs = L.recordesDoDia(estado.historico, reg);
  const meta = L.progressoMeta(estado.historico, reg.data, estado.config.metaSemanal), bateu = !veio && L.bateuMetaNoRegistro(estado.historico, reg, estado.config.metaSemanal);
  origemEdicao = veio;
  const seqNova = bateu ? CQ.sequenciaMeta(estado.historico, reg.data, estado.config.metaSemanal) : 0;
  const novas = veio ? [] : CQ.conquistasNovas(estado.historico.filter((x) => x.id !== reg.id), estado.historico, CQ.contextoConquistas(estado));
  const dado = (rot, val) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot));
  tela.append(...[
    veio ? h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: veio }, ico('voltar'), veio === '#/calendario' ? 'Calendário' : 'Histórico')) : null,
    anelFesta(),
    recs.length ? h('div', { class: 'novo-recorde', role: 'status' }, 'Novo recorde!') : null,
    h('h1', { class: 'centro' }, veio ? reg.treinoNome : 'Treino concluído!'),
    h('p', { class: 'sub centro' }, veio ? dataBonita(reg.data) : `${reg.treinoNome} · ${dataBonita(reg.data)}`),
    h('div', { class: 'dados' }, dado('Duração', L.formatarDuracao(dur)), dado('Séries feitas', `${sf.feitas}/${sf.total}`),
      dado('Volume total', L.formatarVolume(L.volumeTotal(reg))), dado('Recordes', String(recs.length))),
    bateu ? h('div', { class: 'meta-batida', id: 'meta-batida', role: 'status' }, ico('check'), h('div', {}, h('b', {}, 'Meta da semana batida'), h('div', { class: 'mudo' }, `${meta.feitos} de ${meta.meta} treinos nesta semana`), seqNova ? h('div', { class: 'seq-meta', id: 'seq-resumo' }, ico('chama'), CQ.textoSequenciaMeta(seqNova)) : null)) : null,
    ...ME.metasBatidas(estado.historico, reg, estado.metas).map((m) => h('div', { class: 'meta-batida meta-carga-batida', role: 'status' }, ico('trofeu'), h('div', {}, h('b', {}, 'Meta de carga batida'), h('div', { class: 'mudo' }, `${m.nome}: ${L.formatarCarga(m.meta)}`)))),
    ...novas.map(cartaoNovaConquista),
    reg.nota ? h('button', { class: 'card nota-treino', id: 'nota-treino', type: 'button', 'aria-label': 'Editar a nota do treino: ' + reg.nota, onclick: () => abrirNotaTreino(reg) },
      h('span', { class: 'cresce' }, h('small', {}, 'Nota do treino'), h('span', {}, reg.nota)), ico('lapis')) : null,
    cartaoComparacao(reg),
    h('h2', {}, 'Recordes do dia'),
    ...(recs.length ? recs.map((x) => h('div', { class: 'card linha' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, x.nome),
        h('div', { class: 'mudo' }, `antes: ${L.formatarValor(x.anterior, x.tipo)}`)), h('span', { class: 'chip' }, L.formatarValor(x.carga, x.tipo))))
      : [h('div', { class: 'card mudo' }, 'Nenhum recorde de carga neste treino. Continue firme.')]),
    h('h2', {}, 'O que você fez'),
    h('div', { class: 'card', id: 'feito-no-treino' }, h('div', { class: 'reg-exs' }, reg.exercicios.map((e) => linhaDoHistorico(e, false)))),
    // consultando o histórico: Editar é a ação principal; recém-concluído: Voltar ao início é a principal e o backup é secundário
    veio ? h('a', { class: 'btn grande', id: 'editar-treino', style: 'margin-top:10px;width:100%', href: '#/editar/' + encodeURIComponent(reg.id) }, ico('lapis'), 'Editar treino') : null,
    reg.nota ? null : h('button', { class: 'sec grande', id: 'anotar-treino', style: 'margin-top:10px', onclick: () => abrirNotaTreino(reg) }, ico('lapis'), 'Anotar como foi o treino'),
    h('button', { class: 'sec grande', id: 'compartilhar-treino', style: 'margin-top:10px', onclick: () => compartilharTreino(reg) }, ico('compartilhar'), 'Compartilhar'),
    !veio && L.oferecerBackupNoResumo({ ultimoBackup: lerLS(CHAVE_BACKUP) }) ? h('button', { class: 'sec grande', id: 'resumo-backup', style: 'margin-top:10px', onclick: async (ev) => {
      const b = ev.currentTarget; if (await salvarBackup()) b.replaceWith(h('div', { class: 'mudo centro', role: 'status', style: 'margin-top:10px' }, 'Backup salvo.')); } }, 'Salvar backup') : null,
    veio ? h('button', { class: 'perigo grande', id: 'apagar-treino', style: 'margin-top:10px', onclick: () => apagarRegistro(reg) }, ico('lixo'), 'Apagar treino')
      : h('a', { class: 'btn grande', style: 'margin-top:10px;width:100%', href: '#/' }, 'Voltar ao início')].filter(Boolean));
  prepararImagem(reg);
}
// Como foi em relação ao último treino do mesmo dia da ficha. No primeiro, não aparece.
function cartaoComparacao(reg) {
  const c = T.compararComAnterior(estado.historico, reg);
  if (!c) return null;
  const kg = (n) => L.formatarVolume(Math.abs(n)), v = c.volume.dif, s = c.series.dif;
  const linha = (rotulo, texto, melhor) => h('div', { class: 'linha comp-linha' }, h('span', { class: 'cresce' }, rotulo), h('b', { class: melhor ? 'comp-subiu' : 'mudo' }, melhor ? ico('sobe') : null, texto));
  const de = (x) => (x.tipo === 'reps' ? `${x.de} → ${x.para} reps` : x.tipo === 'tempo' ? `${x.de} → ${L.formatarValor(x.para, 'tempo')}` : `${L.numeroParaCampo(x.de)} → ${L.formatarCarga(x.para)}`);
  const top = c.subiram.slice(0, 5), resto = c.subiram.length - top.length;
  return h('div', { class: 'card comparacao', id: 'comparacao' }, h('div', { class: 'nome' }, `Comparado com ${reg.treinoNome} de ${L.dataCurta(c.data)}`),
    linha('Volume', v === 0 ? 'igual' : `${v > 0 ? '+' : '−'}${kg(v)}`, v > 0),
    s ? linha('Séries', `${s > 0 ? '+' : '−'}${Math.abs(s)}`, s > 0) : null,
    ...top.map((x) => linha(x.nome, de(x), true)), resto > 0 ? h('div', { class: 'mudo pequeno' }, `e mais ${resto} que ${resto === 1 ? 'subiu' : 'subiram'}`) : null);
}
// Nota livre do treino do dia: fica no histórico e no backup, só neste aparelho. Não vai na imagem de compartilhar. Salvar vazio apaga.
function abrirNotaTreino(reg) {
  const campo = h('textarea', { id: 'nota-dia', maxlength: L.NOTA_TREINO_MAX, rows: 4, placeholder: 'ex.: dormi pouco, mas rendeu', 'aria-label': 'Nota do treino' });
  campo.value = reg.nota || '';
  const cont = h('div', { class: 'mudo', style: 'text-align:right' }), conta = () => { cont.textContent = `${campo.value.length}/${L.NOTA_TREINO_MAX}`; };
  campo.addEventListener('input', conta); conta();
  montarFolha('Como foi o treino?', [campo, cont], h('button', { class: 'grande', id: 'salvar-nota', onclick: () => {
    estado.historico = L.anotarTreino(estado.historico, reg.id, campo.value); salvar(); fecharFolha();
    resumoVoltar = origemEdicao; redesenhar(); } }, 'Salvar')); // redesenhar não pode perder de onde o resumo foi aberto
}
// Imagem do treino para compartilhar (PNG desenhado em canvas, com a paleta do app). Leva só o dia, os números e o nome escolhido no app.
let imagemTreino = null; // { id, promessa, blob }
export function desenharImagemTreino(d) {
  const W = 1080, H = 1350, F = '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif';
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const luz = g.createRadialGradient(240, 0, 0, 240, 0, 900); luz.addColorStop(0, 'rgba(247,148,67,0.34)'); luz.addColorStop(1, 'rgba(247,148,67,0)');
  g.fillStyle = luz; g.fillRect(0, 0, W, H);
  const cabe = (txt, peso, tam, larg) => { g.font = peso + ' ' + tam + 'px ' + F; while (g.measureText(txt).width > larg && tam > 28) { tam -= 2; g.font = peso + ' ' + tam + 'px ' + F; } return tam; };
  const corta = (txt, larg) => { if (g.measureText(txt).width <= larg) return txt; while (txt.length > 1 && g.measureText(txt + '…').width > larg) txt = txt.slice(0, -1); return txt.trimEnd() + '…'; };
  const caixa = (x, y, w, h2, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h2, r); else g.rect(x, y, w, h2); };
  // anel com o visto
  g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#F79443';
  g.beginPath(); g.arc(150, 170, 70, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(120, 172); g.lineTo(143, 196); g.lineTo(184, 144); g.stroke();
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillStyle = '#F79443'; const cabecalho = d.titulo || 'TREINO CONCLUÍDO'; cabe(cabecalho, 700, 40, 760); g.fillText(cabecalho, 260, d.nome || d.data ? 160 : 184);
  g.fillStyle = '#B3B3B3'; g.font = '500 38px ' + F; g.fillText([d.nome, d.data].filter(Boolean).join('  ·  '), 260, 214);
  g.fillStyle = '#fff'; const t = cabe(d.dia, 800, 104, 920); g.fillText(d.dia, 80, 400);
  // números
  const lx = 80, ly = 470, lw = 450, lh = 210, gap = 40;
  d.numeros.forEach((n, i) => {
    const x = lx + (i % 2) * (lw + gap), y = ly + Math.floor(i / 2) * (lh + gap);
    g.fillStyle = '#151515'; caixa(x, y, lw, lh, 36); g.fill(); g.lineWidth = 2; g.strokeStyle = '#2e2e2e'; caixa(x, y, lw, lh, 36); g.stroke();
    g.fillStyle = '#F79443'; cabe(n.valor, 700, 84, lw - 60); g.textAlign = 'center'; g.fillText(n.valor, x + lw / 2, y + 108);
    g.fillStyle = '#B3B3B3'; g.font = '500 36px ' + F; g.fillText(n.rotulo, x + lw / 2, y + 166);
  });
  // recordes
  g.textAlign = 'left'; g.fillStyle = '#F79443'; g.font = '700 38px ' + F; g.fillText(d.tituloLista || 'RECORDES DO DIA', 80, 1010);
  if (!d.recordes.length) { g.fillStyle = '#B3B3B3'; g.font = '500 44px ' + F; g.fillText(d.semLista || 'Sem recordes hoje. Continue firme.', 80, 1090); }
  d.recordes.forEach((r, i) => {
    const y = 1090 + i * 80;
    g.textAlign = 'right'; g.fillStyle = '#F79443'; g.font = '700 46px ' + F; const lv = g.measureText(r.texto).width; g.fillText(r.texto, W - 80, y);
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '600 46px ' + F; g.fillText(corta(r.nome, W - 160 - lv - 30), 80, y);
  });
  if (d.maisRecordes) { g.textAlign = 'left'; g.fillStyle = '#B3B3B3'; g.font = '500 38px ' + F; g.fillText('+ ' + d.maisRecordes + (d.maisRecordes === 1 ? ' recorde' : ' recordes'), 80, 1090 + d.recordes.length * 80); }
  g.textAlign = 'right'; g.fillStyle = '#B3B3B3'; g.font = '600 34px ' + F; g.fillText('MeuTreino', W - 80, H - 60);
  return c;
}
function gerarImagemTreino(reg) {
  const canvas = desenharImagemTreino(L.dadosImagemTreino(reg, estado.historico, estado.nome));
  return new Promise((ok) => canvas.toBlob(ok, 'image/png'));
}
// Gera a imagem assim que o resumo abre: o compartilhar do iPhone só aceita ser chamado logo depois do toque.
function prepararImagem(reg) {
  const atual = { id: reg.id, blob: null, promessa: null };
  atual.promessa = gerarImagemTreino(reg).then((b) => { atual.blob = b; return b; }).catch(() => null);
  imagemTreino = atual;
}
async function compartilharTreino(reg) {
  if (!imagemTreino || imagemTreino.id !== reg.id) prepararImagem(reg);
  const pronta = imagemTreino;
  const blob = pronta.blob || await pronta.promessa;
  if (!blob) { avisar('Não consegui gerar a imagem.'); return; }
  await compartilharImagem(blob, `meutreino-${reg.data}.png`, 'Meu treino');
}
export const compartilharImagem = (blob, nome, titulo) => entregarArquivo(new File([blob], nome, { type: 'image/png' }), titulo, 'Imagem baixada.');
/** Entrega um arquivo pela folha de compartilhar do celular ou, sem ela, baixando. */
export async function entregarArquivo(arq, titulo, baixado) {
  try {
    if (navigator.canShare?.({ files: [arq] })) { await navigator.share({ files: [arq], title: titulo }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const url = URL.createObjectURL(arq);
  const a = h('a', { href: url, download: arq.name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  avisar(baixado);
}


// ---------- Detalhe do exercício ----------
export function quadroAnimacao(anim) {
  const caixa = h('div', { class: 'anim' });
  const vazio = () => caixa.replaceChildren('Animação em breve');
  if (!anim) { vazio(); return caixa; }
  caixa.append(h('img', { src: `animacoes/${anim}.webp`, alt: 'Animação do exercício', onerror: vazio }));
  return caixa;
}
let recemMarcada = null;
// Cronômetro do exercício por tempo: conta regressiva do tempo alvo. O tempo vem de Date.now (não atrasa com a tela apagada).
export let cron = null; // { exId, alvo, base (s já contados), inicio (ms) ou null se parado, avisou }
export const cronDecorrido = (c) => c.base + (c.inicio ? (Date.now() - c.inicio) / 1000 : 0);
export function cronDoExercicio(e) {
  if (!cron || cron.exId !== e.id || cron.alvo !== e.tempo) cron = { exId: e.id, alvo: e.tempo, base: 0, inicio: null, avisou: false };
  return cron;
}
function cronAlternar() {
  if (!cron) return;
  if (cron.inicio) { cron.base = cronDecorrido(cron); cron.inicio = null; }
  else { if (cron.base >= cron.alvo) cron.base = 0; cron.avisou = false; cron.inicio = Date.now(); audio(); }
  pintarCron();
}
function pintarCron() {
  const el = document.getElementById('cron-tempo');
  if (!cron) return;
  const dec = cronDecorrido(cron), resta = Math.max(0, Math.ceil(cron.alvo - dec));
  if (dec >= cron.alvo && cron.inicio) { // chegou ao fim: para, avisa uma vez (bipe e vibração só com a preferência de som ligada)
    cron.base = cron.alvo; cron.inicio = null;
    if (!cron.avisou) { cron.avisou = true; if (estado.config.som) navigator.vibrate?.([300, 150, 300]); bip(); }
  }
  if (!el) return;
  el.textContent = L.formatarRelogio(resta);
  const fim = !cron.inicio && cron.base >= cron.alvo;
  el.closest('.cron')?.classList.toggle('fim', fim);
  const botao = document.getElementById('cron-botao');
  if (botao) { botao.replaceChildren(ico(cron.inicio ? 'pausa' : 'play'), cron.inicio ? 'Pausar' : fim ? 'Reiniciar' : cron.base > 0 ? 'Continuar' : 'Iniciar'); }
  const msg = document.getElementById('cron-msg');
  if (msg) msg.textContent = fim ? 'Tempo! Toque na série para marcar.' : `Alvo: ${cron.alvo} s`;
}
setInterval(() => { if (cron && cron.inicio) pintarCron(); }, 200);

export function painelCronometro(e) {
  const c = cronDoExercicio(e);
  return h('div', { class: 'cron', role: 'group', 'aria-label': 'Cronômetro do exercício' },
    h('b', { id: 'cron-tempo', role: 'timer', 'aria-label': 'Tempo restante' }, L.formatarRelogio(Math.max(0, Math.ceil(c.alvo - cronDecorrido(c))))),
    h('div', { class: 'cron-lado' }, h('span', { id: 'cron-msg', class: 'mudo' }, `Alvo: ${c.alvo} s`),
      h('button', { id: 'cron-botao', class: 'cron-botao', type: 'button', onclick: cronAlternar }, ico('play'), 'Iniciar')));
}

/** Animação grande numa folha, para ver o movimento de perto. */
function ampliarAnimacao(e) {
  if (!e.anim) return;
  const quadro = quadroAnimacao(e.anim), caixa = h('div', { class: 'anim-grande' }, quadro), botao = h('button', { class: 'sec grande', type: 'button', id: 'anim-perto', 'aria-pressed': 'false' }, 'Chegar mais perto');
  const alternar = () => {
    const perto = caixa.classList.toggle('perto'); botao.textContent = perto ? 'Ver inteira' : 'Chegar mais perto'; botao.setAttribute('aria-pressed', String(perto));
    quadro.scrollTo(perto ? { left: (quadro.scrollWidth - quadro.clientWidth) / 2, top: (quadro.scrollHeight - quadro.clientHeight) / 2 } : { left: 0, top: 0 });
  };
  quadro.addEventListener('click', alternar); botao.addEventListener('click', alternar); caixa.append(botao);
  montarFolha(e.nome, caixa, h('button', { class: 'grande', onclick: fecharFolha }, 'Fechar'));
}
/** Um toque amplia. Deslizar o dedo na animação passa para o exercício anterior ou o próximo (os mesmos botões do alto). */
function deslizavel(quadro, aoTocar) {
  let x0 = null, y0 = 0; quadro.classList.add('deslizavel');
  quadro.addEventListener('pointerdown', (ev) => { x0 = ev.clientX; y0 = ev.clientY; });
  quadro.addEventListener('pointercancel', () => { x0 = null; });
  quadro.addEventListener('pointerup', (ev) => {
    if (x0 === null) return; const dx = ev.clientX - x0, dy = ev.clientY - y0; x0 = null;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) { aoTocar(); return; }
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    tela.querySelector(`a[aria-label="${dx < 0 ? 'Próximo exercício' : 'Exercício anterior'}"]`)?.click();
  });
  return quadro;
}
export function telaExercicio(r) {
  limparSessaoVelha();
  const s = estado.sessao;
  const t0 = s && L.acharTreino(estado, s.treinoId);
  const t = t0 && L.treinoEfetivo(t0, s);
  const idx = t ? t.exercicios.findIndex((e) => e.id === r[1]) : -1;
  if (idx < 0) { irSemHistorico(['']); return; }
  const e = t.exercicios[idx], eFicha = t0.exercicios[idx] || s.extras.find((x) => x.id === r[1]); // e = o exercício de hoje (com a troca); eFicha = o da ficha, ou o extra de hoje (descanso e anotação vivem nele)
  const marcas = s.feitas[e.id], aquec = s.aquec?.[e.id] || [];
  const tempo = L.ehTempo(e), umaMao = !!estado.config.umaMao;
  const rotulo = L.rotulosSuperserie(t.exercicios).get(e.id) || null;
  const ultima = L.ultimaVez(estado.historico, e.nome), sug = tempo ? null : L.sugestaoCarga(ultima, s.cargas[e.id]);
  // carga: <select> nativo (no iPhone abre a roleta do sistema); 0 a 300 kg de 1 em 1, mais o valor salvo se for quebrado (42,5)
  const cargaSalva = typeof s.cargas[e.id] === 'number' ? s.cargas[e.id] : null;
  const campoCarga = h('select', { id: 'carga', 'aria-label': 'Carga em kg', onchange: (ev) => { estado.sessao = L.definirCarga(estado.sessao, e.id, ev.target.value); salvar(); pintarFeitas(); pintarAquec(); } },
    h('option', { value: '' }, '— kg'), L.opcoesCarga(cargaSalva).map((v) => h('option', { value: String(v) }, `${L.numeroParaCampo(v)} kg`)));
  campoCarga.value = cargaSalva === null ? '' : String(Math.round(cargaSalva * 100) / 100);
  // − e +: 1 kg por toque, a partir da carga escolhida ou, sem ela, da última vez
  const passoCarga = (d) => h('button', { class: 'sec', type: 'button', 'aria-label': d < 0 ? '1 kg a menos' : '1 kg a mais', onclick: () => { const v = L.lerCarga(campoCarga.value) ?? ((ultima?.carga ?? 0) - (ultima?.carga ? d : 0)); usarCarga(campoCarga, Math.max(0, Math.min(L.CARGA_MAX, Math.round((v + d) * 100) / 100))); } }, d < 0 ? '−' : '+');
  const vizinho = (d, icone, rotuloBtn) => {
    const o = t.exercicios[idx + d];
    return o ? h('a', { class: 'btn sec mini', 'aria-label': rotuloBtn, href: '#/ex/' + encodeURIComponent(o.id), onclick: () => { definirDirPedida(d > 0 ? 'frente' : 'volta'); } }, ico(icone))
      : h('button', { class: 'sec mini', 'aria-label': rotuloBtn, disabled: true }, ico(icone));
  };
  const contador = h('span', { class: 'mudo cresce contador', 'aria-label': `Exercício ${idx + 1} de ${t.exercicios.length}` }, `${idx + 1}/${t.exercicios.length}`);
  const marcarSerie = (i) => {
    const c = tempo ? cronDoExercicio(e) : null;
    const ss = tempo ? estado.sessao : L.definirCarga(estado.sessao, e.id, campoCarga.value);
    const res = L.alternarSerie(ss, e.id, i, tempo ? L.tempoDaSerie(cronDecorrido(c), e.tempo) : null, tempo ? null : L.repsDeCima(e.reps));
    estado.sessao = res.sessao; salvar();
    recemMarcada = res.marcada ? e.id + ':' + i : null;
    if (res.marcada && estado.config.som) navigator.vibrate?.(25); // confirma no dedo (o iPhone não deixa sites vibrarem)
    if (tempo) cron = null;
    if (res.marcada) {
      const passo = L.passoDepoisDeMarcar(t.exercicios, estado.sessao, e.id);
      if (passo.descanso > 0) iniciarDescanso(passo.descanso);
      if (passo.ir) { definirDirPedida('frente'); ir(['ex', passo.ir]); return; } // supersérie: segue para o outro exercício do par
    }
    redesenhar();
  };
  const botoesSerie = marcas.map((f, i) => h('button', { class: 'serie' + (f ? ' feita' : '') + (recemMarcada === e.id + ':' + i ? ' pop' : ''), 'aria-pressed': String(f), 'aria-label': `Série ${i + 1}`,
    onclick: () => marcarSerie(i) }, f ? ico('check') : i + 1));
  const botoesAquec = aquec.map((f, i) => h('button', { class: 'aq' + (f ? ' feita' : ''), 'aria-pressed': String(f), 'aria-label': `Aquecimento ${i + 1}`, title: 'Série de aquecimento (não conta no treino)',
    onclick: () => { estado.sessao = L.alternarAquecimento(estado.sessao, e.id, i).sessao; salvar(); redesenhar(); } }, f ? ico('check') : 'A'));
  // o que foi feito em cada série; tocar corrige. A linha tem altura fixa desde o início, para os círculos não saírem do lugar ao marcar a primeira.
  const linhaFeitas = tempo ? null : h('button', { class: 'feitas', id: 'ajustar-series', type: 'button', onclick: () => abrirAjusteSeries(e) });
  const pintarFeitas = () => {
    if (!linhaFeitas) return;
    const feitas = L.seriesDaSessao(estado.sessao, e), texto = L.resumoSeries(feitas);
    linhaFeitas.disabled = !feitas.length;
    if (feitas.length) linhaFeitas.setAttribute('aria-label', `Ajustar séries feitas: ${texto}`); else linhaFeitas.removeAttribute('aria-label');
    linhaFeitas.replaceChildren(h('span', {}, texto || 'Toque na série ao terminar'), ...(feitas.length ? [ico('lapis')] : []));
  };
  const rotAquec = h('span', { class: 'rot-aquec mudo', id: 'rot-aquec' });
  const pintarAquec = () => { rotAquec.textContent = tempo ? 'Aquecimento' : T.textoAquecimento(L.lerCarga(campoCarga.value), aquec.length); };
  pintarFeitas(); pintarAquec();
  const grupoSeries = h('div', { class: 'series-grupo' },
    aquec.length ? h('div', { class: 'series aquec', role: 'group', 'aria-label': 'Séries de aquecimento (não contam no treino)' }, rotAquec, botoesAquec) : null,
    linhaFeitas, // acima dos círculos: o painel de descanso cobre os círculos, e é no descanso que se corrige a série
    h('div', { class: 'series', role: 'group', 'aria-label': 'Séries (toque ao terminar cada uma)' }, botoesSerie));
  const iniciarBtn = h('button', { class: (tempo ? 'sec ' : '') + 'ex-descanso' + (umaMao ? '-dock' : ''), onclick: () => iniciarDescanso(eFicha.descanso) }, `Iniciar descanso (${eFicha.descanso} s)`);
  const painelCron = tempo ? painelCronometro(e) : null;
  const sub = [rotulo ? `Supersérie ${rotulo}` : null, `${e.series} séries × ${tempo ? e.tempo + ' s' : e.reps}`].filter(Boolean).join(' · ');
  const dock = umaMao ? h('div', { class: 'ex-dock' }, grupoSeries, h('div', { class: 'dock-botoes' }, vizinho(-1, 'voltar', 'Exercício anterior'), iniciarBtn, vizinho(1, 'seta', 'Próximo exercício'))) : null;
  tela.append(
    h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/dia/' + encodeURIComponent(t.id) }, ico('voltar'), 'Voltar'), contador,
      umaMao ? null : [vizinho(-1, 'voltar', 'Exercício anterior'), vizinho(1, 'seta', 'Próximo exercício')]),
    h('h1', { class: 'ex-titulo' }, e.nome),
    e.nota && !e.trocado ? h('div', { class: 'ex-nota mudo' }, e.nota) : null,
    h('div', { class: 'ex-sub-linha' }, h('p', { class: 'sub ex-sub' }, sub),
      h('span', { class: 'ex-botoes' }, e.trocado || e.extra ? null : h('button', { class: 'sec como-fazer so-ico', 'aria-label': 'Anotação', onclick: () => abrirNota(eFicha) }, ico('lapis')),
        tecnicas?.[e.anim] ? h('button', { class: 'sec como-fazer', onclick: () => abrirTecnica(e) }, ico('ajuda'), 'Como fazer?') : null)),
    ultima ? h('div', { class: 'ex-ultima' }, h('span', { class: 'mudo' }, `Última vez: ${L.dataCurta(ultima.data)} · ${ultima.tipo === 'tempo' ? L.formatarValor(ultima.tempo, 'tempo') : ultima.series ? L.resumoSeries(ultima.series) : L.formatarCarga(ultima.carga)} · ${ultima.seriesFeitas}/${ultima.seriesTotal}`),
      sug !== null ? h('button', { class: 'sec sugestao', onclick: (ev) => { campoCarga.value = String(sug); campoCarga.dispatchEvent(new Event('change')); ev.currentTarget.remove(); } }, `Que tal ${L.numeroParaCampo(sug)} kg hoje? (+${L.numeroParaCampo(Math.round((sug - ultima.carga) * 100) / 100)} kg)`) : null) : null,
    deslizavel(quadroAnimacao(e.anim), () => ampliarAnimacao(e)),
    painelCron,
    h('div', { class: 'ex-campos' + (tempo ? ' so-descanso' : '') },
      tempo ? null : h('div', {}, h('div', { class: 'rotulo-carga' }, h('label', { for: 'carga' }, 'Carga (kg)'),
        T.usaBarra(e, biblioteca) ? h('button', { class: 'link-barra', id: 'montar-barra', type: 'button', onclick: () => abrirBarra(L.lerCarga(campoCarga.value), (v) => { usarCarga(campoCarga, v); }) }, 'Montar barra') : null), h('div', { class: 'carga-passos' }, passoCarga(-1), campoCarga, passoCarga(1))),
      h('div', {}, h('label', { for: 'desc' }, 'Descanso (s)'),
        h('input', { id: 'desc', inputmode: 'numeric', value: eFicha.descanso, onchange: (ev) => {
          const n = parseInt(ev.target.value, 10);
          if (!(n > 0 && n < 1800)) { ev.target.value = eFicha.descanso; return; }
          eFicha.descanso = n; salvar(); avisar('Descanso salvo para este exercício.'); } }))),
    ...(umaMao ? [dock] : [grupoSeries, iniciarBtn]));
}

// Põe um valor no seletor de carga (cria a opção se ela não existir, ex.: 42,5) e avisa a tela.
function usarCarga(sel, v) {
  if (![...sel.options].some((o) => o.value === String(v))) sel.append(h('option', { value: String(v) }, `${L.numeroParaCampo(v)} kg`));
  sel.value = String(v); sel.dispatchEvent(new Event('change'));
}
// Folha "Montar barra": anilhas de cada lado para a carga total. A barra e as anilhas da academia ficam lembradas no aparelho.
export const CHAVE_BARRA = 'meutreino:barra';
function desenhoBarra(lado) {
  const W = 320, H = 116, alt = (p) => (p >= 20 ? 100 : p >= 15 ? 86 : p >= 10 ? 72 : p >= 5 ? 56 : 42), larg = Math.min(30, 200 / Math.max(1, lado.length));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'desenho-barra', role: 'img', 'aria-label': 'Um lado da barra: ' + T.textoLado(lado) });
  svg.append(sv('rect', { x: 0, y: H / 2 - 4, width: W - 20, height: 8, rx: 4, class: 'b-barra' }), sv('rect', { x: 52, y: H / 2 - 11, width: 8, height: 22, rx: 2, class: 'b-barra' }));
  lado.forEach((p, i) => { const x = 64 + i * (larg + 3), a = alt(p);
    svg.append(sv('rect', { x, y: (H - a) / 2, width: larg, height: a, rx: 5, class: 'b-anilha' }), sv('text', { x: x + larg / 2, y: H / 2 + 4, 'text-anchor': 'middle', class: 'b-num', 'font-size': larg < 24 ? 10 : 12 }, L.numeroParaCampo(p))); });
  return svg;
}
function abrirBarra(atual, aoUsar) {
  const pref = T.lerPrefBarra(lerLS(CHAVE_BARRA)); let total = atual;
  const sel = seletorCarga(atual); sel.id = 'barra-total'; sel.setAttribute('aria-label', 'Carga total com a barra');
  const selBarra = h('select', { class: 'sel-fino', id: 'barra-peso', 'aria-label': 'Peso da barra' }, T.BARRAS.map((b) => h('option', { value: String(b) }, b ? `${b}\u00a0kg` : 'Não contar')));
  selBarra.value = String(pref.barra);
  const result = h('div', { id: 'barra-resultado', role: 'status' }), pilulas = h('div', { class: 'pilulas quebra', role: 'group', 'aria-label': 'Anilhas que a academia tem' });
  const usar = h('button', { class: 'grande', id: 'barra-usar', onclick: () => { fecharFolha(); if (total !== atual) aoUsar(total); } });
  const pintar = () => {
    gravarLS(CHAVE_BARRA, JSON.stringify(pref));
    const m = total === null ? null : T.montarBarra(total, pref.barra, pref.anilhas);
    result.replaceChildren(...(!m ? [h('p', { class: 'mudo' }, 'Escolha a carga total.')] : m.menor ? [h('p', { class: 'mudo' }, `A barra sozinha já pesa ${pref.barra} kg.`)]
      : [desenhoBarra(m.lado), h('p', { class: 'barra-lado' }, T.textoLado(m.lado)), m.falta ? h('p', { class: 'mudo' }, `Com estas anilhas dá ${L.formatarCarga(m.total)}: ${m.falta === 1 ? 'falta' : 'faltam'} ${L.formatarCarga(m.falta)}.`) : null].filter(Boolean)));
    usar.textContent = total !== null && total !== atual ? `Usar ${L.formatarCarga(total)}` : 'Pronto';
  };
  const pintaPilulas = () => pilulas.replaceChildren(...T.ANILHAS.map((a) => h('button', { type: 'button', class: 'pilula' + (pref.anilhas.includes(a) ? ' sel' : ''), 'aria-pressed': String(pref.anilhas.includes(a)), onclick: () => {
    const nova = pref.anilhas.includes(a) ? pref.anilhas.filter((x) => x !== a) : T.ANILHAS.filter((x) => x === a || pref.anilhas.includes(x));
    if (!nova.length) return; // pelo menos uma
    pref.anilhas = nova; pintaPilulas(); pintar(); } }, L.numeroParaCampo(a))));
  sel.addEventListener('change', () => { total = L.lerCarga(sel.value); pintar(); });
  selBarra.addEventListener('change', () => { pref.barra = Number(selBarra.value); pintar(); });
  pintaPilulas(); pintar();
  montarFolha('Montar barra', [h('div', { class: 'grade' }, h('div', {}, h('label', { for: 'barra-total' }, 'Total com a barra'), sel), h('div', {}, h('label', { for: 'barra-peso' }, 'Peso da barra'), selBarra)),
    result, h('label', {}, 'Anilhas que a academia tem (kg)'), pilulas], usar);
}
// Folha "Ajustar séries": carga e repetições de cada série já marcada neste treino.
function abrirAjusteSeries(e) {
  const itens = L.seriesDaSessao(estado.sessao, e);
  if (!itens.length) return;
  montarFolha('Ajustar séries', [h('p', { class: 'mudo' }, 'A carga e as repetições que você fez em cada série.'),
    ...itens.map((x) => linhaSerie(`Série ${x.i + 1}`, x, (v) => Object.assign(x, v)))],
  h('button', { class: 'grande', id: 'salvar-series', onclick: () => {
    for (const x of itens) estado.sessao = L.ajustarSerie(estado.sessao, e.id, x.i, x);
    salvar(); fecharFolha(); redesenhar(); avisar('Séries ajustadas.'); } }, 'Salvar'));
}
function abrirNota(e) {
  const campo = h('textarea', { id: 'nota', maxlength: 140, rows: 3, placeholder: 'ex.: banco na posição 4', 'aria-label': 'Anotação do exercício' });
  campo.value = e.nota || '';
  const cont = h('div', { class: 'mudo', style: 'text-align:right' }, '');
  const conta = () => { cont.textContent = campo.value.length + '/140'; };
  campo.addEventListener('input', conta); conta();
  montarFolha('Anotação: ' + e.nome, [campo, cont], h('button', { class: 'grande', onclick: () => {
    const n = campo.value.replace(/\s+/g, ' ').trim().slice(0, 140);
    if (n) e.nota = n; else delete e.nota;
    fecharFolha(); salvar(); redesenhar(); } }, 'Salvar'));
}
