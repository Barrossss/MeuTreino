// Telas do MeuTreino: histórico, evolução, recordes, calendário e conquistas. Usa a base que fica em app.js (estado, desenho, navegação).
import * as CA from './cardio.js';
import * as CQ from './conquistas.js';
import * as FO from './forca.js';
import * as L from './logica.js';
import * as ME from './metas.js';
import * as MU from './musculos.js';
import * as PA from './pausas.js';
import { avisar, avisarDesfazer, barra, dataBonita, definirDetalheDoHistorico, definirOpcaoProgresso, desfazerTreino, detalheDoHistorico, estado, guardarRolagem, h, ico, irSemHistorico, opcaoProgresso, redesenhar, salvar, tela } from './app.js';
import { abrirCardio, cartaoCardio } from './tela-cardio.js';
import { seletorCarga } from './tela-editar.js';
import { confirmarFolha, fecharFolha, gruposMusc, montarFolha } from './tela-mais.js';
import { compartilharImagem, definirResumoVoltar, desenharImagemTreino } from './tela-treino.js';

// outros módulos só enxergam estas variáveis; para trocar o valor, usam estas funções
export function definirQuantosHistorico(v) { quantosHistorico = v; }
export function definirBuscaHistorico(v) { buscaHistorico = v; }

// ---------- Músculos da semana e Resumo do mês (Sprint 16) ----------
let grupoAberto = null; // grupo cujo detalhe está aberto
let mesResumo = null; // { ano, mes } do resumo mostrado; começa no mês de hoje
function blocoMusculos(alvo) {
  const caixa = h('div', { class: 'musc', id: 'musculos' });
  const desenhar = () => {
    const s = MU.musculosDaSemana(estado.historico, L.dataLocal(), gruposMusc || { grupos: [], exercicios: {}, palavras: [] });
    caixa.replaceChildren(h('div', { class: 'rec-cab' }, h('h2', {}, 'Músculos da semana'), h('span', { class: 'mudo pequeno-ok' }, `${L.dataCurta(s.ini)} a ${L.dataCurta(s.fim)}`)));
    if (s.vazia) { caixa.append(h('div', { class: 'card vazio-musc' }, 'Nenhuma série nesta semana ainda. Conclua um treino e os músculos trabalhados aparecem aqui.')); return; }
    const lista = h('div', { class: 'card musc-lista' });
    for (const g of s.grupos) {
      const aberto = grupoAberto === g.grupo, pct = (v) => (s.maximo ? Math.min(100, (v / s.maximo) * 100) : 0);
      const barra = h('span', { class: 'musc-trilho' }, h('i', { class: 'musc-fatia', style: `width:${pct(g.series)}%` }),
        g.anterior > 0 ? h('i', { class: 'musc-ant', style: `left:calc(${pct(g.anterior)}% - 1px)` }) : null);
      lista.append(h('button', { type: 'button', class: 'musc-linha sec', 'data-grupo': g.grupo, 'aria-expanded': String(aberto),
        'aria-label': `${g.grupo}: ${MU.formatarSeriesGrupo(g.series)} séries esta semana, ${MU.formatarSeriesGrupo(g.anterior)} na semana passada. Toque para ver os exercícios.`,
        onclick: () => { grupoAberto = aberto ? null : g.grupo; desenhar(); } },
      h('span', { class: 'musc-nome' }, g.grupo), barra, h('b', { class: 'musc-val' }, MU.formatarSeriesGrupo(g.series))));
      if (aberto) lista.append(h('div', { class: 'musc-det', role: 'region', 'aria-label': 'Exercícios de ' + g.grupo },
        g.exercicios.length ? g.exercicios.map((x) => h('div', { class: 'linha' }, h('span', { class: 'cresce' }, x.nome), h('b', {}, `${MU.formatarSeriesGrupo(x.series)} ${x.series === 1 ? 'série' : 'séries'}`)))
          : h('div', { class: 'mudo' }, 'Nenhuma série esta semana.'),
        h('div', { class: 'mudo musc-nota' }, `Semana passada: ${MU.formatarSeriesGrupo(g.anterior)} séries. Série de apoio conta meia.`)));
    }
    caixa.append(lista, h('div', { class: 'musc-leg mudo' }, h('i', { class: 'musc-ant musc-ant-leg' }), 'Traço branco: semana passada. Toque num músculo para ver os exercícios.'));
  };
  desenhar();
  alvo.append(caixa);
}
function setaDif(sentido) {
  return sentido === 'igual' ? h('span', { class: 'dif-igual', 'aria-hidden': 'true' }, '=') : ico(sentido === 'subiu' ? 'cima' : 'baixo', 'dif-seta');
}
/** O nome do mês no alto do resumo e do calendário. Com mais de um mês de treinos, tocar abre a lista para ir direto. */
function nomeDoMes(atual, texto, aoEscolher) {
  const hoje = L.dataLocal(), lim = MU.limitesDeMeses(estado.historico, hoje), varios = lim.min.ano !== lim.max.ano || lim.min.mes !== lim.max.mes;
  return h('div', { class: 'cal-mes', 'aria-live': 'polite' }, varios ? h('button', { class: 'cal-escolher', type: 'button', 'aria-label': `${texto}. Escolher outro mês`, onclick: () => abrirMeses(atual, hoje, aoEscolher) }, texto, ico('baixo')) : texto);
}
function abrirMeses(atual, hoje, aoEscolher) {
  const anos = MU.mesesParaEscolher(estado.historico, hoje).map(({ ano, meses }) => [h('h3', {}, String(ano)), h('div', { class: 'grade-meses', role: 'group', 'aria-label': String(ano) }, meses.map(({ mes, treinos, pode }) => {
    const aqui = ano === atual.ano && mes === atual.mes;
    return h('button', { type: 'button', class: 'mes-op' + (aqui ? ' sel' : ''), disabled: !pode, 'aria-pressed': String(aqui), 'aria-label': `${L.MESES[mes]} de ${ano}: ${treinos === 1 ? '1 treino' : `${treinos} treinos`}`, onclick: () => { fecharFolha(); aoEscolher({ ano, mes }); } },
      L.MESES[mes], h('small', {}, treinos ? (treinos === 1 ? '1 treino' : `${treinos} treinos`) : '—'));
  }))]);
  montarFolha('Escolher o mês', anos.flat(), h('button', { class: 'sec grande', onclick: fecharFolha }, 'Cancelar'));
}
function blocoResumoMes(alvo) {
  const hoje = L.dataLocal(), lim = MU.limitesDeMeses(estado.historico, hoje);
  if (!mesResumo) mesResumo = { ...lim.max };
  const idx = (m) => m.ano * 12 + m.mes;
  if (idx(mesResumo) < idx(lim.min) || idx(mesResumo) > idx(lim.max)) mesResumo = { ...lim.max };
  const caixa = h('div', { class: 'resumo-mes', id: 'resumo-mes' });
  const desenhar = () => {
    const r = MU.resumoDoMes(estado.historico, mesResumo.ano, mesResumo.mes, hoje);
    const mudar = (d) => { mesResumo = L.somarMes(mesResumo.ano, mesResumo.mes, d); desenhar(); };
    const dado = (rot, m, texto, tipo) => h('div', { class: 'rm-dado' },
      h('div', { class: 'valor' }, texto),
      h('div', { class: 'mudo' }, rot),
      r.temAnterior ? h('div', { class: 'rm-dif ' + m.sentido, 'aria-label': m.sentido === 'igual' ? 'igual ao mês anterior' : `${m.sentido === 'subiu' ? 'a mais' : 'a menos'} que no mês anterior: ${MU.textoDif(Math.abs(m.dif), tipo).slice(1)}` },
        setaDif(m.sentido), h('span', {}, MU.textoDif(m.dif, tipo))) : null);
    caixa.replaceChildren(h('h2', {}, 'Resumo do mês'),
      h('div', { class: 'card' },
        h('div', { class: 'cal-cab' },
          h('button', { class: 'sec mini so-ico', id: 'mes-ant', 'aria-label': 'Mês anterior', disabled: idx(mesResumo) <= idx(lim.min), onclick: () => mudar(-1) }, ico('voltar')),
          nomeDoMes(mesResumo, r.nome, (m) => { mesResumo = m; desenhar(); }),
          h('button', { class: 'sec mini so-ico', id: 'mes-prox', 'aria-label': 'Próximo mês', disabled: idx(mesResumo) >= idx(lim.max), onclick: () => mudar(1) }, ico('seta'))),
        r.vazio ? h('div', { class: 'vazio-mes mudo' }, 'Nenhum treino neste mês.')
          : h('div', { class: 'rm-grade' },
            dado(r.treinos.valor === 1 ? 'treino' : 'treinos', r.treinos, String(r.treinos.valor)),
            dado('séries', r.series, MU.formatarSeriesGrupo(r.series.valor)),
            dado('volume', r.volume, MU.formatarVolumeMes(r.volume.valor), 'volume'),
            dado(r.recordes.valor === 1 ? 'recorde' : 'recordes', r.recordes, String(r.recordes.valor))),
        !r.vazio && r.temAnterior ? h('div', { class: 'mudo musc-nota' }, r.parcial ? 'Comparado com o mês anterior até o mesmo dia.' : 'Comparado com o mês anterior.') : null,
        r.vazio ? null : h('button', { class: 'sec', id: 'compartilhar-mes', style: 'width:100%;margin-top:12px', onclick: () => abrirImagemDoMes(r) }, ico('compartilhar'), 'Compartilhar o mês')));
  };
  desenhar();
  alvo.append(caixa);
}

// Retrospectiva: mostra a imagem pronta antes de compartilhar (o iPhone só aceita compartilhar logo depois do toque, então ela já precisa existir).
const abrirImagemDoMes = (r) => abrirImagem(ME.dadosImagemMes(estado.historico, r.ano, r.mes, estado.nome), 'Meu mês', `meutreino-${r.ano}-${String(r.mes + 1).padStart(2, '0')}.png`);
export async function abrirImagem(d, titulo, arquivo) {
  const canvas = desenharImagemTreino(d);
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
  if (!blob) { avisar('Não consegui gerar a imagem.'); return; }
  const url = URL.createObjectURL(blob);
  montarFolha(titulo, [h('img', { src: url, class: 'previa-imagem', id: 'previa-mes', alt: `Imagem de ${d.dia}: ${d.numeros.map((n) => `${n.valor} ${n.rotulo.toLowerCase()}`).join(', ')}` })],
    h('button', { class: 'grande', id: 'enviar-mes', onclick: () => compartilharImagem(blob, arquivo, titulo + ' no treino') }, ico('compartilhar'), 'Compartilhar'));
}

// ---------- Histórico ----------
function telaHistorico(alvo = tela) {
  blocoMusculos(alvo); blocoResumoMes(alvo);
  alvo.append(h('div', { class: 'add-hist' }, h('a', { class: 'btn sec grande', id: 'adicionar-passado', href: '#/treino-passado' }, '+ Adicionar treino passado'),
    h('button', { class: 'sec grande', type: 'button', id: 'adicionar-cardio', onclick: () => abrirCardio(null, { aoMudar: redesenhar }) }, '+ Cardio')));
  // treinos e cardio na mesma lista, por data (no mesmo dia, o treino primeiro). O cardio não é treino: só aparece aqui e na análise dele.
  const cardio = CA.normalizarCardio(estado.cardio), todos = [...L.historicoOrdenado(estado.historico).map((reg) => ({ data: reg.data, reg, busca: reg })),
    ...cardio.map((c) => ({ data: c.data, c, busca: { data: c.data, treinoNome: 'Cardio ' + CA.nomeCardio(c.tipo) } }))].sort((a, b) => b.data.localeCompare(a.data));
  if (!todos.length) { alvo.append(h('div', { class: 'vazio' }, 'Nada por aqui ainda. Conclua um treino para ele aparecer.')); return; }
  // lista longa: abre os 20 mais recentes e cresce sob demanda; com 10 itens ou mais aparece a busca. A busca e o tamanho continuam ao voltar de um treino.
  const lista = h('div', { id: 'lista-historico' }), mais = h('div', {});
  const campo = todos.length >= 10 ? h('input', { id: 'busca-historico', type: 'search', autocomplete: 'off', placeholder: 'Buscar exercício, dia, mês ou nota', 'aria-label': 'Buscar no histórico', value: buscaHistorico,
    oninput: (e) => { buscaHistorico = e.target.value; quantosHistorico = PAGINA_HISTORICO; pintar(); } }) : null;
  if (!campo) buscaHistorico = '';
  const pintar = () => {
    const achou = new Set(L.buscarHistorico(todos.map((x) => x.busca), buscaHistorico)), achados = todos.filter((x) => achou.has(x.busca));
    lista.replaceChildren(...(achados.length ? achados.slice(0, quantosHistorico).map((x) => (x.reg ? cartaoDoHistorico(x.reg) : cartaoCardio(x.c, redesenhar))) : [h('div', { class: 'vazio' }, cardio.length ? 'Nada encontrado.' : 'Nenhum treino encontrado.')]));
    const resto = achados.length - quantosHistorico;
    mais.replaceChildren(...(resto > 0 ? [h('button', { class: 'sec grande', id: 'mais-historico', onclick: () => { quantosHistorico += PAGINA_HISTORICO; pintar(); } }, `Mostrar mais (${resto})`)] : []));
  };
  pintar();
  alvo.append(...[campo, lista, mais].filter(Boolean));
}
export const PAGINA_HISTORICO = 20;
export let quantosHistorico = PAGINA_HISTORICO, buscaHistorico = '';
function cartaoDoHistorico(reg) {
  return h('div', { class: 'card' },
      h('div', { class: 'linha' }, h('a', { class: 'cresce reg-link', href: '#/resumo/' + encodeURIComponent(reg.id), 'aria-label': 'Ver resumo de ' + reg.treinoNome, onclick: () => { definirResumoVoltar('#/historico'); guardarRolagem(); } },
          h('div', { class: 'nome' }, reg.treinoNome), h('div', { class: 'mudo' }, dataBonita(reg.data))),
        h('button', { class: 'sec perigo mini', 'aria-label': 'Excluir registro', onclick: async () => {
          if (!(await confirmarFolha('Excluir este treino?', 'Ele sai do histórico, dos recordes e dos gráficos.', 'Excluir', true))) return;
          estado.historico = L.removerRegistro(estado.historico, reg.id); salvar(); redesenhar(); avisarDesfazer('Treino apagado.', desfazerTreino(reg)); } }, ico('lixo'))),
      reg.nota ? h('p', { class: 'reg-nota' }, reg.nota) : null,
      h('div', { class: 'reg-exs' }, reg.exercicios.map(linhaDoHistorico)));
}
// Um exercício do treino no Histórico: toca e abre a evolução dele. Sem carga nem tempo registrado não há o que mostrar, então fica só o texto.
// tocavel = false: só o texto (no resumo, para o "voltar" não se perder).
export function linhaDoHistorico(e, tocavel = true) {
  const corpo = h('span', { class: 'cresce' }, h('b', {}, e.nome), h('small', {}, L.textoDoRegistro(e)), !tocavel && e.nota ? h('small', { class: 'nota-ex' }, e.nota) : null);
  if (!tocavel || (L.valorDoRegistro(e) === null && L.repsSemCarga(e) === null)) return h('div', { class: 'reg-ex' }, corpo);
  return h('a', { class: 'reg-ex', href: '#/evolucao/' + encodeURIComponent(e.nome), 'aria-label': `Ver evolução de ${e.nome}`, onclick: () => { guardarRolagem(); definirDetalheDoHistorico(true); } }, corpo, ico('seta'));
}

// ---------- Evolução ----------
const SVGNS = 'http://www.w3.org/2000/svg';
export function sv(tag, a, txt) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(a || {})) el.setAttribute(k, v);
  if (txt !== undefined) el.textContent = txt;
  return el;
}
// Gráfico de linha em SVG próprio: viewBox fixo, largura 100% (escala junto com a tela). Tocar num ponto abre o balão.
export function grafico(dados) {
  const W = 340, H = 236, ml = 40, mr = 16, mt = 18, mb = 34;
  const { escala, pontos, rotulos } = dados;
  const x = (f) => ml + f * (W - ml - mr);
  const y = (v) => mt + (H - mt - mb) * (1 - (v - escala.min) / (escala.max - escala.min));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'graf', role: 'img', 'aria-label': dados.rotuloGrafico || 'Gráfico da carga ao longo do tempo' });
  svg.append(sv('defs', {}), sv('text', { x: 4, y: 11, class: 'g-eixo' }, dados.tipo === 'tempo' ? 's' : dados.tipo === 'soma-reps' ? 'reps' : 'kg'));
  svg.firstChild.innerHTML = '<linearGradient id="g-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--laranja)" stop-opacity=".38"/><stop offset="1" style="stop-color:var(--laranja)" stop-opacity="0"/></linearGradient>';
  for (const v of escala.ticks) {
    svg.append(sv('line', { x1: ml, x2: W - mr, y1: y(v), y2: y(v), class: 'g-grade' }), sv('text', { x: ml - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'g-eixo' }, L.numeroBR(v)));
  }
  for (const r of rotulos) {
    const anc = r.frac === 0 ? 'start' : r.frac === 1 ? 'end' : 'middle';
    svg.append(sv('text', { x: x(r.frac) + (r.frac === 0 ? -6 : r.frac === 1 ? 6 : 0), y: H - 10, 'text-anchor': anc, class: 'g-eixo' }, r.texto));
  }
  const xy = pontos.map((p) => [x(p.x), y(p.carga)]);
  if (pontos.length > 1) {
    const linha = xy.map((q) => q.join(',')).join(' ');
    svg.append(sv('polygon', { points: `${xy[0][0]},${y(escala.min)} ${linha} ${xy[xy.length - 1][0]},${y(escala.min)}`, fill: 'url(#g-grad)' }),
      sv('polyline', { points: linha, class: 'g-linha' }));
  }
  const balao = sv('g', { class: 'g-balao', visibility: 'hidden', 'pointer-events': 'none' });
  const fundo = sv('rect', { rx: 8, ry: 8, height: 38 }), t1 = sv('text', { class: 'g-b1' }), t2 = sv('text', { class: 'g-b2' });
  balao.append(fundo, t1, t2);
  const marcas = [];
  let aberto = -1;
  const fechar = () => { aberto = -1; balao.setAttribute('visibility', 'hidden'); marcas.forEach((c, i) => c.classList.remove('sel')); };
  pontos.forEach((p, i) => {
    const [cx, cy] = xy[i];
    if (p.recorde) svg.append(sv('circle', { cx, cy, r: 10, class: 'g-halo' }));
    const c = sv('circle', { cx, cy, r: p.recorde ? 6 : 4.5, class: 'g-ponto' + (p.recorde ? ' rec' : '') });
    marcas.push(c); svg.append(c);
  });
  pontos.forEach((p, i) => {
    const [cx, cy] = xy[i];
    const alvo = sv('circle', { cx, cy, r: 16, class: 'g-alvo', tabindex: 0, role: 'button', 'aria-label': `${L.dataCompleta(p.data)}: ${L.formatarValor(p.carga, dados.tipo)}` });
    const abrir = (ev) => {
      ev.stopPropagation();
      if (aberto === i) { fechar(); return; }
      fechar(); aberto = i; marcas[i].classList.add('sel');
      t1.textContent = L.dataCompleta(p.data) + (p.recorde ? ' · recorde' : ''); t2.textContent = L.formatarValor(p.carga, dados.tipo);
      const larg = Math.max(86, t1.getComputedTextLength?.() + 18 || 0, 86);
      const bx = Math.min(Math.max(cx - larg / 2, 2), W - larg - 2), by = cy - 50 < 2 ? cy + 14 : cy - 50;
      fundo.setAttribute('x', bx); fundo.setAttribute('y', by); fundo.setAttribute('width', larg);
      t1.setAttribute('x', bx + larg / 2); t1.setAttribute('y', by + 15); t2.setAttribute('x', bx + larg / 2); t2.setAttribute('y', by + 31);
      balao.setAttribute('visibility', 'visible');
    };
    alvo.addEventListener('click', abrir);
    alvo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') abrir(ev); });
    svg.append(alvo);
  });
  svg.append(balao);
  svg.addEventListener('click', fechar);
  return svg;
}
// Detalhe com força estimada (Epley): gráfico por período, melhores marcas e últimos treinos. Exercício por tempo ou sem estimativa usa a tela de baixo.
let periodoForca = 'tudo';
function graficoForca(d) {
  const W = 340, H = 240, ml = 46, mr = 16, mt = 22, mb = 38, { escala, pontos, rotulos } = d;
  const x = (f) => ml + f * (W - ml - mr), y = (v) => mt + (H - mt - mb) * (1 - (v - escala.min) / (escala.max - escala.min));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'graf gf', id: 'graf-forca', role: 'img', 'aria-label': 'Gráfico da força estimada ao longo do tempo' });
  svg.append(sv('text', { x: 4, y: 14, class: 'gf-eixo' }, 'kg'));
  for (const v of escala.ticks) svg.append(sv('line', { x1: ml, x2: W - mr, y1: y(v), y2: y(v), class: 'g-grade' }), sv('text', { x: ml - 6, y: y(v) + 5, 'text-anchor': 'end', class: 'gf-eixo' }, L.numeroBR(v)));
  for (const r of rotulos) svg.append(sv('text', { x: x(r.frac), y: H - 12, 'text-anchor': r.frac === 0 ? 'start' : r.frac === 1 ? 'end' : 'middle', class: 'gf-eixo' }, L.dataCurta(r.data)));
  const xy = pontos.map((p) => [x(p.x), y(p.forca)]);
  if (xy.length > 1) svg.append(sv('polyline', { points: xy.map((q) => q.join(',')).join(' '), class: 'g-linha' }));
  const dica = sv('text', { class: 'gf-dica', 'text-anchor': 'middle', visibility: 'hidden' });
  pontos.forEach((p, i) => {
    svg.append(sv('circle', { cx: xy[i][0], cy: xy[i][1], r: 5, class: 'g-ponto' }));
    const alvo = sv('circle', { cx: xy[i][0], cy: xy[i][1], r: 18, class: 'g-alvo', tabindex: 0, role: 'button', 'aria-label': `${L.dataCompleta(p.data)}: ${FO.formatarKg(p.forca)}` });
    const abrir = (ev) => { ev.stopPropagation(); dica.textContent = `${L.dataCurta(p.data)} · ${FO.formatarKg(p.forca)}`; dica.setAttribute('x', Math.min(Math.max(xy[i][0], 70), W - 70)); dica.setAttribute('y', Math.max(xy[i][1] - 12, 16)); dica.setAttribute('visibility', 'visible'); };
    alvo.addEventListener('click', abrir); alvo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') abrir(ev); });
    svg.append(alvo);
  });
  svg.append(dica); svg.addEventListener('click', () => dica.setAttribute('visibility', 'hidden'));
  return svg;
}
function telaDetalheForca(nome) {
  const d = FO.detalheExercicio(estado.historico, nome, periodoForca, L.dataLocal());
  const explica = h('p', { class: 'card mudo gf-explica', id: 'explica-forca', hidden: true, role: 'note' }, FO.TEXTO_FORCA);
  const botInfo = h('button', { class: 'sec gf-info', id: 'info-forca', 'aria-label': 'O que é a força estimada?', 'aria-expanded': 'false', onclick: () => { explica.hidden = !explica.hidden; botInfo.setAttribute('aria-expanded', String(!explica.hidden)); } }, ico('info'));
  const atual = d.pontos.length ? d.pontos[d.pontos.length - 1].forca : null;
  tela.append(h('div', { class: 'topo' }, voltarDoDetalhe()), h('h1', { class: 'h1-menor' }, nome),
    h('div', { class: 'gf-cab' }, h('div', { class: 'cresce gf-valor', id: 'forca-atual' }, atual !== null ? FO.textoForca(atual) : 'Força estimada: —'), botInfo), explica,
    h('div', { class: 'gf-periodo', role: 'group', 'aria-label': 'Período do gráfico' }, [['1m', '1 mês'], ['3m', '3 meses'], ['tudo', 'Tudo']].map(([k, r]) =>
      h('button', { class: 'sec' + (periodoForca === k ? ' on' : ''), 'aria-pressed': String(periodoForca === k), onclick: () => { periodoForca = k; redesenhar(); } }, r))));
  tela.append(d.pontos.length ? h('div', { class: 'graf-caixa' }, graficoForca(d)) : h('div', { class: 'vazio' }, 'Nenhum treino neste período. Escolha "Tudo".'));
  if (d.pontos.length) tela.append(h('p', { class: 'mudo centro graf-aviso' }, d.pontos.length === 1 ? 'Treine mais vezes para ver a evolução.' : 'Toque num ponto para ver a data e a força.'));
  tela.append(...blocoMetaCarga(nome));
  const dado = (rot, m, fmt) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, m ? fmt(m.valor) : '—'), h('div', { class: 'mudo' }, rot), m ? h('div', { class: 'mudo pequeno' }, L.dataCurta(m.data)) : null);
  tela.append(h('h2', {}, 'Melhores marcas'), h('div', { class: 'dados tres', id: 'marcas' }, dado('Carga', d.marcas.carga, FO.formatarKg), dado('Força estimada', d.marcas.forca, FO.formatarKg), dado('Volume num treino', d.marcas.volume, L.formatarVolume)));
  tela.append(h('h2', {}, 'Últimos treinos'), ...d.ultimos.map((t) => h('div', { class: 'card gf-treino' },
    h('div', { class: 'linha' }, h('div', { class: 'cresce' }, dataBonita(t.data)), t.forca !== null ? h('b', {}, FO.formatarKg(t.forca)) : null),
    h('div', { class: 'mudo' }, t.texto), t.nota ? h('div', { class: 'mudo pequeno' }, t.nota) : null)));
}
// Meta de carga do exercício (opcional): barra até a meta, ou o botão para definir. Embaixo, um toque se a carga está parada.
function blocoMetaCarga(nome) {
  const s = ME.situacaoDaMeta(estado.historico, nome, estado.metas), parado = s?.batida ? 0 : ME.treinosParado(estado.historico, nome, L.dataLocal());
  return [s ? h('button', { class: 'card nota-treino meta-carga', id: 'meta-carga', type: 'button', 'aria-label': `Mudar a meta de ${nome}`, onclick: () => abrirMetaCarga(nome) },
      h('span', { class: 'cresce' }, h('small', {}, s.batida ? ME.textoMetaBatida(s) : 'Meta de carga'), h('span', {}, h('b', {}, L.formatarCarga(s.meta)), s.batida ? ' — que tal uma nova?' : ` · faltam ${L.formatarCarga(s.falta)}`), barra(s.fracao, 1, 'meta-' + nome)), ico('lapis'))
    : h('button', { class: 'sec grande', id: 'definir-meta', style: 'margin-top:4px', onclick: () => abrirMetaCarga(nome) }, 'Definir meta de carga'),
  parado ? h('p', { class: 'mudo parado', id: 'carga-parada' }, `Sem subir há ${parado} treinos. Tente uma repetição a mais em cada série antes de pôr mais peso.`) : null].filter(Boolean);
}
function abrirMetaCarga(nome) {
  const s = ME.situacaoDaMeta(estado.historico, nome, estado.metas), maior = FO.treinosDoExercicio(estado.historico, nome).reduce((m, t) => Math.max(m, t.carga), 0);
  const sel = seletorCarga(s && !s.batida ? s.meta : Math.min(L.CARGA_MAX, Math.max(Math.floor(maior) + 1, Math.round(maior * 1.1)))); sel.id = 'sel-meta'; sel.setAttribute('aria-label', 'Meta de carga em kg');
  const gravar = (kg, msg) => { const m = ME.definirMeta(estado.metas, nome, kg); if (Object.keys(m).length) estado.metas = m; else delete estado.metas; salvar(); fecharFolha(); redesenhar(); avisar(msg); };
  montarFolha('Meta de carga', [h('p', { class: 'mudo' }, `${nome}. Sua maior carga até hoje: ${maior ? L.formatarCarga(maior) : '—'}.`), h('label', { for: 'sel-meta' }, 'Quero chegar a'), sel,
    s ? h('button', { class: 'sec', id: 'tirar-meta', style: 'margin-top:14px;width:100%', onclick: () => gravar(null, 'Meta tirada.') }, 'Tirar a meta') : null].filter(Boolean),
  h('button', { class: 'grande', id: 'salvar-meta', onclick: () => { const kg = L.lerCarga(sel.value); if (!kg) { avisar('Escolha a carga.'); return; } gravar(kg, 'Meta salva.'); } }, 'Salvar meta'));
}
const voltarDoDetalhe = () => (detalheDoHistorico ? h('a', { class: 'btn sec mini', href: '#/historico' }, ico('voltar'), 'Histórico') : h('a', { class: 'btn sec mini', href: '#/evolucao' }, ico('voltar'), 'Evolução'));
function telaEvolucaoExercicio(nome) {
  if (FO.treinosDoExercicio(estado.historico, nome).some((t) => t.forca !== null)) return telaDetalheForca(nome);
  const comCarga = L.dadosGrafico(estado.historico, nome), d = comCarga.pontos.length ? comCarga : L.dadosGraficoReps(estado.historico, nome); // sem carga: evolui em repetições
  tela.append(h('div', { class: 'topo' }, voltarDoDetalhe()), h('h1', { class: 'h1-menor' }, nome));
  if (!d.pontos.length) { tela.append(h('div', { class: 'vazio' }, 'Sem cargas registradas para este exercício.')); return; }
  tela.append(h('div', { class: 'graf-caixa' }, grafico(d)));
  if (d.pontos.length === 1) tela.append(h('p', { class: 'mudo centro graf-aviso' }, 'Treine mais vezes para ver a evolução'));
  else tela.append(h('p', { class: 'mudo centro graf-aviso' }, d.tipo === 'soma-reps' ? 'Repetições somadas em cada treino. Toque num ponto para ver.' : 'Toque num ponto para ver a data e a carga.'));
  const dado = (rot, val, sub) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot), sub ? h('div', { class: 'mudo pequeno' }, sub) : null);
  tela.append(h('div', { class: 'dados tres' }, dado(d.tipo === 'tempo' ? 'Tempo atual' : d.tipo === 'soma-reps' ? 'Último treino' : 'Carga atual', L.formatarValor(d.atual, d.tipo)),
    dado('Recorde', L.formatarValor(d.recorde.carga, d.tipo), L.dataCurta(d.recorde.data)),
    dado('Desde o início', d.pontos.length > 1 ? L.formatarVariacao(d.variacao, d.tipo) : '—')));
  tela.append(h('h2', {}, 'Registros'));
  [...d.pontos].reverse().forEach((p) => tela.append(h('div', { class: 'card linha' }, h('div', { class: 'cresce' }, dataBonita(p.data)), h('b', {}, L.formatarValor(p.carga, d.tipo)))));
}
function telaEvolucao(r, alvo = tela, comRecordes = false) {
  if (r[1]) return telaEvolucaoExercicio(r[1]);
  const pesoAtual = estado.peso?.length ? L.formatarCarga(estado.peso[estado.peso.length - 1].kg) : null;
  alvo.append(h('a', { class: 'card linha', id: 'link-peso', href: '#/peso' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, 'Peso corporal'), h('div', { class: 'mudo' }, pesoAtual ? `Último registro: ${pesoAtual}` : 'Opcional. Fica só neste aparelho.')), ico('seta')));
  if (comRecordes) blocoRecordes(alvo);
  const lista = L.exerciciosNoHistorico(estado.historico), semCarga = L.exerciciosSemCarga(estado.historico);
  if (!lista.length && !semCarga.length) { alvo.append(h('div', { class: 'vazio' }, 'Conclua treinos anotando a carga para ver o gráfico aqui.')); return; }
  for (const it of lista) {
    const ev = L.evolucao(estado.historico, it.nome);
    alvo.append(h('a', { class: 'card linha', href: '#/evolucao/' + encodeURIComponent(it.nome) },
      h('div', { class: 'cresce' }, h('div', { class: 'nome' }, it.nome), h('div', { class: 'mudo' }, `${it.n} registro${it.n > 1 ? 's' : ''}${estado.metas?.[it.nome] ? ` · meta ${L.formatarCarga(estado.metas[it.nome])}` : ''}`)), h('b', {}, L.formatarValor(ev.ultimo, ev.tipo)), ico('seta')));
  }
  for (const it of semCarga) alvo.append(h('a', { class: 'card linha', href: '#/evolucao/' + encodeURIComponent(it.nome) }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, it.nome), h('div', { class: 'mudo' }, `${it.n} ${it.n === 1 ? 'treino' : 'treinos'} · sem carga`)), h('b', {}, `${it.ultimo} reps`), ico('seta')));
}

// ---------- Recordes ----------
function linhaRecorde(x) {
  return h('a', { class: 'card linha', href: '#/evolucao/' + encodeURIComponent(x.nome) },
    h('div', { class: 'cresce' }, h('div', { class: 'nome' }, x.nome), h('div', { class: 'mudo' }, `${L.dataCurta(x.data)} · antes: ${L.formatarValor(x.anterior, x.tipo)}`)), h('span', { class: 'chip' }, L.formatarValor(x.carga, x.tipo)));
}
function blocoRecordes(alvo) {
  const todos = L.recordesRecentes(estado.historico), top = todos.slice(0, 5);
  if (!top.length) return;
  alvo.append(h('div', { class: 'rec-cab' }, h('h2', {}, 'Seus recordes'),
    todos.length > 5 ? h('a', { class: 'ver-todos', href: '#/recordes' }, 'ver todos') : null), ...top.map(linhaRecorde), h('h2', {}, 'Exercícios'));
}
export function telaRecordes() {
  const todos = L.recordesRecentes(estado.historico);
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/evolucao' }, ico('voltar'), 'Evolução')), h('h1', {}, 'Seus recordes'));
  if (!todos.length) { tela.append(h('div', { class: 'vazio' }, 'Ainda sem recordes. Aumente a carga de um exercício para o primeiro aparecer.')); return; }
  tela.append(...todos.map(linhaRecorde));
}

// ---------- Calendário ----------
let mesCal = null; // { ano, mes } do mês mostrado; começa no mês de hoje
function telaCalendario(alvo) {
  const hoje = L.dataLocal();
  if (!mesCal) { const [a, m] = hoje.split('-').map(Number); mesCal = { ano: a, mes: m - 1 }; }
  const num = L.numerosDoPeriodo(estado.historico, hoje), seq = L.sequenciaSemanas(estado.historico, hoje, estado.pausas);
  const cartao = (titulo, n, periodo) => h('div', { class: 'card num' }, h('div', { class: 'num-t' }, titulo),
    h('div', { class: 'num-l' }, h('b', {}, String(n.treinos)), h('span', {}, n.treinos === 1 ? 'treino' : 'treinos')),
    h('div', { class: 'num-l' }, h('b', {}, String(n.series)), h('span', {}, 'séries')),
    h('div', { class: 'num-l' }, h('b', {}, L.formatarVolume(n.volume)), h('span', {}, 'volume')),
    h('div', { class: 'num-c ' + (n.difTreinos > 0 ? 'mais' : 'igual') }, L.textoComparacao(n.difTreinos, periodo)));
  alvo.append(h('div', { class: 'numeros' }, cartao('Esta semana', num.semana, 'semana'), cartao('Este mês', num.mes, 'mes')),
    h('div', { class: 'sequencia' }, 'Sequência: ', h('b', {}, seq === 1 ? '1 semana seguida' : `${seq} semanas seguidas`)));
  const { ano, mes } = mesCal, grade = L.gradeMes(ano, mes, L.diasTreinados(estado.historico), hoje);
  const mudar = (d) => { mesCal = L.somarMes(ano, mes, d); redesenhar(); };
  const pode = L.podeAvancarMes(ano, mes, hoje);
  const emPausa = new Set(grade.filter((c) => c && PA.pausaEm(estado.pausas, c.iso)).map((c) => c.iso));
  const cal = h('div', { class: 'cal' },
    h('div', { class: 'cal-cab' },
      h('button', { class: 'sec mini so-ico', 'aria-label': 'Mês anterior', onclick: () => mudar(-1) }, ico('voltar')),
      nomeDoMes(mesCal, `${L.MESES[mes]} ${ano}`, (m) => { mesCal = m; redesenhar(); }),
      h('button', { class: 'sec mini so-ico', 'aria-label': 'Próximo mês', disabled: !pode, onclick: () => mudar(1) }, ico('seta'))),
    h('div', { class: 'cal-grade' }, L.DIAS_CURTOS.map((d) => h('div', { class: 'cal-sem' }, d)),
      grade.map((c) => {
        if (!c) return h('div', { class: 'cal-dia vazio-dia' });
        const reg = c.treinado ? L.treinoDoDiaNoHistorico(estado.historico, c.iso) : null, folga = emPausa.has(c.iso);
        const cls = 'cal-dia' + (c.treinado ? ' treinou' : '') + (c.hoje ? ' hoje' : '') + (folga ? ' pausa' : '');
        return reg ? h('a', { class: cls, href: '#/resumo/' + encodeURIComponent(reg.id), 'aria-label': `${c.dia}: treino ${reg.treinoNome}${folga ? ', em pausa' : ''}`, onclick: () => { definirResumoVoltar('#/calendario'); } }, h('span', {}, c.dia))
          : h('div', { class: cls, 'aria-label': c.hoje || folga ? `${c.dia}${c.hoje ? ' (hoje)' : ''}${folga ? ': em pausa' : ''}` : null }, h('span', {}, c.dia));
      })),
    emPausa.size ? h('div', { class: 'cal-leg' }, h('i', { 'aria-hidden': 'true' }), 'Pausa (férias)') : null);
  alvo.append(cal);
}

// ---------- Progresso (Histórico, Evolução e Calendário) ----------
export function telaProgresso(r) {
  if (r[0] === 'evolucao' && r[1]) return telaEvolucao(r); // detalhe de um exercício, com seu botão Voltar
  const corpo = h('div', { id: 'progresso-corpo' });
  const botoes = {};
  const seg = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Histórico, Evolução ou Calendário' });
  const mostrar = (op, animar) => {
    definirOpcaoProgresso(op);
    seg.dataset.op = op;
    for (const k in botoes) botoes[k].setAttribute('aria-selected', String(k === op));
    corpo.replaceChildren();
    if (op === 'historico') telaHistorico(corpo); else if (op === 'calendario') telaCalendario(corpo); else telaEvolucao([], corpo, true);
    if (animar) { corpo.classList.remove('troca'); void corpo.offsetWidth; corpo.classList.add('troca'); }
    history.replaceState(null, '', '#/' + op); // a rota acompanha a opção, sem empilhar histórico
  };
  for (const [op, rot] of [['historico', 'Histórico'], ['evolucao', 'Evolução'], ['calendario', 'Calendário']]) {
    botoes[op] = h('button', { type: 'button', role: 'tab', onclick: () => { if (op !== opcaoProgresso) mostrar(op, true); } }, rot);
    seg.append(botoes[op]);
  }
  const pl = CQ.placarConquistas(CQ.conquistas(estado.historico, CQ.contextoConquistas(estado)));
  tela.append(h('h1', {}, 'Progresso'), h('a', { class: 'card linha cq-entrada', id: 'abrir-conquistas', href: '#/conquistas' }, h('span', { class: 'musculo' }, ico('trofeu')),
    h('div', { class: 'cresce' }, h('div', { class: 'nome' }, 'Conquistas'), h('div', { class: 'mudo' }, `${pl.ganhas} de ${pl.total} conquistadas`)), ico('seta')),
    estado.historico.length || estado.cardio?.length ? h('a', { class: 'card linha cq-entrada', id: 'abrir-analises', href: '#/analises' }, h('span', { class: 'musculo' }, ico('barras')), h('div', { class: 'cresce' }, h('div', { class: 'nome' }, 'Análises'), h('div', { class: 'mudo' }, estado.historico.length ? 'Semanas, músculos, ano e hábitos' : 'Cardio por semana')), ico('seta')) : null, seg, corpo);
  mostrar(L.rotaProgresso(r[0], opcaoProgresso).opcao, false);
}

// ---------- Conquistas ----------
export function cartaoNovaConquista(c) {
  return h('a', { class: 'card nova-conquista', href: '#/conquistas/' + encodeURIComponent(c.id), role: 'status' },
    h('span', { class: 'cq-badge ganha' }, ico(c.icone)),
    h('div', { class: 'cresce' }, h('div', { class: 'etiqueta' }, 'Nova conquista'), h('div', { class: 'nome' }, c.titulo), h('div', { class: 'mudo' }, c.descricao)), ico('seta'));
}
export function telaConquistas(r) {
  const lista = CQ.conquistas(estado.historico, CQ.contextoConquistas(estado));
  const topo = h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: r[1] ? '#/conquistas' : '#/progresso' }, ico('voltar'), r[1] ? 'Conquistas' : 'Progresso'));
  if (r[1]) {
    const c = lista.find((x) => x.id === r[1]);
    if (!c) { irSemHistorico(['conquistas']); return; }
    tela.append(topo, h('div', { class: 'cq-detalhe' + (c.conquistada ? ' ganha' : ''), id: 'cq-detalhe' },
      h('span', { class: 'cq-badge grande' + (c.conquistada ? ' ganha' : '') }, ico(c.conquistada ? c.icone : 'cadeado')),
      h('h1', { class: 'centro' }, c.titulo), h('p', { class: 'sub centro' }, c.grupo),
      h('p', { class: 'centro' }, c.descricao),
      c.conquistada ? h('div', { class: 'chip', style: 'align-self:center' }, 'Conquistada em ' + CQ.textoDataConquista(c))
        : h('div', { class: 'card cq-prog' }, barra(Math.round(c.fracao * 100), 100, 'cq-' + c.id), h('div', { class: 'mudo', style: 'margin-top:8px' }, c.faltam[0].toUpperCase() + c.faltam.slice(1)))));
    return;
  }
  const pl = CQ.placarConquistas(lista);
  tela.append(topo, h('h1', {}, 'Conquistas'), h('p', { class: 'sub', id: 'cq-placar' }, `${pl.ganhas} de ${pl.total} conquistadas`));
  for (const g of [...new Set(lista.map((c) => c.grupo))]) {
    tela.append(h('h2', { class: 'mais-sec' }, g), h('div', { class: 'cq-grade' }, lista.filter((c) => c.grupo === g).map((c) =>
      h('a', { class: 'cq-item' + (c.conquistada ? ' ganha' : ''), href: '#/conquistas/' + encodeURIComponent(c.id), 'aria-label': `${c.titulo}, ${c.conquistada ? 'conquistada' : 'bloqueada, ' + c.faltam}` },
        h('span', { class: 'cq-badge' + (c.conquistada ? ' ganha' : '') }, ico(c.icone)),
        h('b', {}, c.titulo), h('span', { class: 'mudo' }, c.conquistada ? L.dataCurta(c.data) : c.faltam)))));
  }
}
