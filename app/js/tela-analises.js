// Telas do MeuTreino: análises. Usa a base que fica em app.js (estado, desenho, navegação).
import * as AN from './analises.js';
import * as CA from './cardio.js';
import * as L from './logica.js';
import * as MU from './musculos.js';
import { estado, h, ico, tela } from './app.js';
import { gruposMusc } from './tela-mais.js';
import { abrirImagem, sv } from './tela-progresso.js';

// ---------- Análises (Sprint 24): #/analises ----------
// Um matiz só (laranja); número e texto sempre na cor do texto; tocar numa barra mostra os valores escritos.
let medidaSemanas = 'series', anoMapa = null;
export function telaAnalises() {
  const hoje = L.dataLocal(), hist = estado.historico, cardio = CA.normalizarCardio(estado.cardio);
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/historico' }, ico('voltar'), 'Progresso')), h('h1', {}, 'Análises'));
  if (!hist.length && !cardio.length) { tela.append(h('div', { class: 'vazio' }, 'Conclua um treino e as análises aparecem aqui.')); return; }
  if (hist.length) tela.append(blocoSemanas(hist, hoje));
  if (cardio.length) tela.append(blocoCardio(cardio, hoje));
  if (hist.length) tela.append(blocoEquilibrio(hist, hoje), blocoAno(hist, hoje), blocoHabitos(hist));
}
/** Barras verticais em SVG. itens: [{ rotulo, valor, texto, destaque }]; aoTocar(i). O rótulo do eixo aparece só onde vem preenchido. */
function graficoBarras(itens, { nome, formato, sel = null, aoTocar = null, H = 170 }) {
  const W = 340, mx = 12, mt = 20, mb = 24, topo = AN.topoRedondo(Math.max(...itens.map((x) => x.valor))), passo = (W - 2 * mx) / itens.length, larg = Math.min(28, passo - 4), base = H - mb;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'graf barras-graf', role: 'group', 'aria-label': nome });
  svg.append(sv('line', { x1: 0, x2: W, y1: base, y2: base, class: 'g-grade' }));
  const maior = itens.reduce((m, x, i) => (x.valor > itens[m].valor ? i : m), 0);
  itens.forEach((x, i) => {
    const cx = mx + passo * (i + 0.5), alt = (base - mt) * (x.valor / topo), y = base - alt, r = Math.min(4, alt), e = cx - larg / 2;
    const g = sv('g', { class: 'b-item' + (x.destaque ? ' atual' : '') + (sel === i ? ' sel' : ''), ...(aoTocar ? { role: 'button', tabindex: 0 } : { role: 'img' }), 'aria-label': x.texto });
    if (alt > 0) g.append(sv('path', { d: `M${e} ${base}V${y + r}Q${e} ${y} ${e + r} ${y}H${e + larg - r}Q${e + larg} ${y} ${e + larg} ${y + r}V${base}z`, class: 'b-barra-v' }));
    if (x.valor > 0 && (i === maior || i === sel)) g.append(sv('text', { x: Math.min(W - 14, Math.max(14, cx)), y: y - 6, 'text-anchor': 'middle', class: 'b-valor' }, formato(x.valor)));
    if (x.rotulo) g.append(sv('text', { x: cx, y: H - 7, 'text-anchor': 'middle', class: 'gf-eixo' }, x.rotulo));
    if (aoTocar) { g.append(sv('rect', { x: mx + passo * i, y: 0, width: passo, height: H, fill: 'transparent' })); const t = () => aoTocar(i); g.addEventListener('click', t); g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); t(); } }); }
    svg.append(g);
  });
  return svg;
}
const semanaEscrita = (s) => `${L.dataCurta(s.ini)} a ${L.dataCurta(s.fim)}: ${s.treinos ? `${s.treinos} ${s.treinos === 1 ? 'treino' : 'treinos'}, ${s.series} séries, ${MU.formatarVolumeMes(s.volume)}` : 'sem treino'}`;
function blocoSemanas(hist, hoje) {
  const l = AN.ultimasSemanas(hist, hoje), caixa = h('section', { id: 'an-semanas' }); let sel = l.length - 1;
  const medidas = [['series', 'Séries', (v) => String(v)], ['volume', 'Volume', (v) => MU.formatarVolumeMes(v)], ['treinos', 'Treinos', (v) => String(v)]];
  const pintar = () => {
    const [, nome, fmt] = medidas.find((m) => m[0] === medidaSemanas);
    caixa.replaceChildren(h('h2', {}, 'Últimas 12 semanas'), h('div', { class: 'gf-periodo', role: 'group', 'aria-label': 'O que mostrar' }, medidas.map(([k, r]) => h('button', { class: 'sec' + (k === medidaSemanas ? ' on' : ''), 'aria-pressed': String(k === medidaSemanas), onclick: () => { medidaSemanas = k; pintar(); } }, r))),
      h('div', { class: 'graf-caixa' }, graficoBarras(l.map((s, i) => ({ valor: s[medidaSemanas], texto: semanaEscrita(s), destaque: s.atual, rotulo: i === l.length - 1 ? 'agora' : i % 3 === 0 ? L.dataCurta(s.ini) : '' })), { nome: `${nome} por semana`, formato: fmt, sel, aoTocar: (i) => { sel = i; pintar(); } })),
      h('p', { class: 'mudo centro graf-aviso', id: 'an-semana-sel', role: 'status' }, semanaEscrita(l[sel])));
  };
  pintar(); return caixa;
}
/** Minutos de cardio por semana: o mesmo gráfico de barras das séries, à parte delas. Só aparece quando há cardio. */
function blocoCardio(cardio, hoje) {
  const l = CA.cardioPorSemana(cardio, hoje), caixa = h('section', { id: 'an-cardio' }); let sel = l.length - 1;
  const escrita = (s) => `${L.dataCurta(s.ini)} a ${L.dataCurta(s.fim)}: ${s.vezes ? `${s.vezes} ${s.vezes === 1 ? 'vez' : 'vezes'}, ${s.min} min${s.km ? `, ${String(s.km).replace('.', ',')} km` : ''}` : 'sem cardio'}`;
  const pintar = () => {
    caixa.replaceChildren(h('h2', {}, 'Cardio: minutos por semana'), ...(l.some((s) => s.vezes) ? [
      h('div', { class: 'graf-caixa' }, graficoBarras(l.map((s, i) => ({ valor: s.min, texto: escrita(s), destaque: s.atual, rotulo: i === l.length - 1 ? 'agora' : i % 3 === 0 ? L.dataCurta(s.ini) : '' })), { nome: 'Minutos de cardio por semana', formato: String, sel, aoTocar: (i) => { sel = i; pintar(); } })),
      h('p', { class: 'mudo centro graf-aviso', id: 'an-cardio-sel', role: 'status' }, escrita(l[sel]))] : [h('div', { class: 'card mudo' }, 'Nenhum cardio nas últimas 12 semanas.')]));
  };
  pintar(); return caixa;
}
function blocoEquilibrio(hist, hoje) {
  const e = AN.equilibrio(hist, hoje, gruposMusc || { grupos: [], exercicios: {}, palavras: [] }), f = MU.formatarSeriesGrupo;
  return h('section', { id: 'an-equilibrio' }, h('h2', {}, 'Equilíbrio dos músculos'),
    e.vazio ? h('div', { class: 'card mudo' }, 'Aparece depois de uma semana completa de treinos.') : h('div', { class: 'card' },
      e.grupos.map((g) => h('div', { class: 'eq-linha', role: 'img', 'aria-label': `${g.grupo}: ${f(g.media)} séries por semana, antes ${f(g.antes)}` }, h('span', {}, g.grupo), h('span', { class: 'eq-trilho' }, h('i', { style: `width:${(g.media / e.maximo) * 100}%` }), g.antes ? h('u', { style: `left:${(g.antes / e.maximo) * 100}%` }) : null), h('b', {}, f(g.media))))),
    e.vazio ? null : h('p', { class: 'mudo eq-nota' }, `Séries por semana, na média das últimas 4 semanas completas. Traço branco: as 4 anteriores.${e.menos ? ` Menos treinado: ${e.menos}.` : ''}`));
}
function blocoAno(hist, hoje) {
  const anos = AN.anosComTreino(hist, hoje), caixa = h('section', { id: 'an-ano' });
  const pintar = () => {
    if (!anos.includes(anoMapa)) anoMapa = anos[anos.length - 1];
    const m = AN.mapaDoAno(hist, anoMapa, hoje), i = anos.indexOf(anoMapa), C = 12.6, mudar = (d) => { anoMapa = anos[i + d]; pintar(); };
    const faixa = (metade) => { const svg = sv('svg', { viewBox: `0 0 ${27 * C} ${7 * C + 16}`, class: 'mapa-ano', 'aria-hidden': 'true' });
      for (const x of metade.meses) svg.append(sv('text', { x: x.coluna * C, y: 10, class: 'gf-eixo' }, L.MESES[x.mes].slice(0, 3)));
      metade.colunas.forEach((col, c) => col.forEach((d, k) => { if (d) svg.append(sv('rect', { x: c * C, y: 16 + k * C, width: C - 2, height: C - 2, rx: 2.5, class: d.futuro ? 'n-futuro' : 'n' + d.nivel })); })); return svg; };
    caixa.replaceChildren(h('h2', {}, 'Mapa do ano'), h('div', { class: 'card' }, h('div', { class: 'cal-cab' }, h('button', { class: 'sec mini so-ico', 'aria-label': 'Ano anterior', disabled: i === 0, onclick: () => mudar(-1) }, ico('voltar')), h('div', { class: 'cal-mes', 'aria-live': 'polite' }, String(anoMapa)),
      h('button', { class: 'sec mini so-ico', 'aria-label': 'Próximo ano', disabled: i === anos.length - 1, onclick: () => mudar(1) }, ico('seta'))),
      h('p', { class: 'centro', id: 'an-dias' }, m.dias === 1 ? '1 dia treinado' : `${m.dias} dias treinados`), ...m.metades.map(faixa),
      h('div', { class: 'mapa-escala mudo', 'aria-hidden': 'true' }, 'leve', ...[1, 2, 3, 4].map((n) => h('i', { class: 'n' + n })), 'pesado'),
      m.dias ? h('button', { class: 'sec', id: 'compartilhar-ano', style: 'width:100%;margin-top:12px', onclick: () => abrirImagem(AN.dadosImagemAno(hist, anoMapa, estado.nome), 'Meu ano', `meutreino-${anoMapa}.png`) }, ico('compartilhar'), 'Compartilhar o ano') : null));
  };
  pintar(); return caixa;
}
function blocoHabitos(hist) {
  const x = AN.habitos(hist), ordem = [1, 2, 3, 4, 5, 6, 0], dado = (rot, val) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot));
  return h('section', { id: 'an-habitos' }, h('h2', {}, 'Seus hábitos'),
    h('div', { class: 'graf-caixa' }, graficoBarras(ordem.map((d) => ({ valor: x.porDia[d], rotulo: L.DIAS_CURTOS[d], texto: `${L.DIAS[d]}: ${x.porDia[d]} ${x.porDia[d] === 1 ? 'treino' : 'treinos'}` })), { nome: 'Treinos por dia da semana', formato: String, H: 150 })),
    h('div', { class: 'dados tres' }, dado('Dia preferido', x.preferido || '—'), dado('Duração comum', L.formatarDuracao(x.duracao)), dado('Horário', x.turno || '—')));
}
