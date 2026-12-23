// Telas do MeuTreino: fichas, biblioteca, montador e ficha por link. Usa a base que fica em app.js (estado, desenho, navegação).
import * as AG from './agenda.js';
import * as AN from './analises.js';
import * as B from './biblioteca.js';
import * as CP from './copias.js';
import * as L from './logica.js';
import * as MO from './montador.js';
import * as MU from './musculos.js';
import { gerarQR, qrParaSvg } from './qr.js';
import * as T from './treino.js';
import { CHAVE_DESCARTADOS, VERSAO_APP, avisar, avisarDesfazer, dataBonita, definirEstado, estado, folha, gravarLS, guardarAgora, guardarCopia, h, ico, ir, irSemHistorico, lerLS, redesenhar, salvar, tela, ultimaBarra } from './app.js';
import { SECOES, biblioteca, confirmarFolha, fecharFolha, gruposMusc, montarFolha, tecnicas } from './tela-mais.js';
import { entregarArquivo, quadroAnimacao } from './tela-treino.js';

// ---------- Fichas ----------
export function telaFichas(r) {
  if (r[1] && r[2] === 'biblioteca') return telaBiblioteca(r);
  if (r[1] && r[2] === 'ex') return telaFormExercicio(r);
  if (r[1]) return telaTreino(r);
  tela.append(h('h1', {}, 'Fichas'), h('p', { class: 'sub' }, 'Seus treinos e a semana'),
    h('h2', {}, 'Treino de cada dia'));
  L.DIAS.forEach((nome, d) => tela.append(h('div', { class: 'card linha' }, h('div', { class: 'dia-semana' }, nome),
    h('select', { 'aria-label': nome, onchange: (e) => { estado.semana[d] = e.target.value || null; salvar(); avisar('Semana salva.'); } },
      h('option', { value: '' }, 'Descanso'),
      estado.treinos.map((t) => h('option', { value: t.id, selected: estado.semana[d] === t.id }, t.nome))))));
  if (AG.diasComTreino(estado.semana, estado.treinos)) tela.append(h('button', { class: 'sec grande', id: 'por-calendario', onclick: abrirAgenda }, ico('calendario'), 'Pôr no calendário do celular'));
  tela.append(h('h2', {}, 'Treinos'));
  estado.treinos.forEach((t, i) => tela.append(h('div', { class: 'card linha' },
    h('a', { class: 'cresce', href: '#/fichas/' + encodeURIComponent(t.id), style: 'color:inherit;text-decoration:none;min-height:44px;display:flex;flex-direction:column;justify-content:center' }, h('div', { class: 'nome' }, t.nome), h('div', { class: 'mudo' }, `${t.descricao} · ${t.exercicios.length} exercícios`)),
    h('button', { class: 'sec mini', 'aria-label': 'Subir', disabled: i === 0, onclick: () => { estado.treinos = L.mover(estado.treinos, i, -1); salvar(); redesenhar(); } }, ico('cima')),
    h('button', { class: 'sec mini', 'aria-label': 'Descer', disabled: i === estado.treinos.length - 1, onclick: () => { estado.treinos = L.mover(estado.treinos, i, 1); salvar(); redesenhar(); } }, ico('baixo')))));
  tela.append(h('button', { class: 'grande', onclick: () => {
    const r2 = L.criarTreino(estado); definirEstado(r2.estado); salvar(); ir(['fichas', r2.treino.id]); } }, '+ Novo treino'),
    h('a', { class: 'btn sec grande', id: 'montar-ficha', style: 'margin-top:12px', href: '#/montar-ficha' }, 'Montar uma ficha'),
    h('button', { class: 'sec grande', id: 'compartilhar-ficha', style: 'margin-top:12px', onclick: () => ir(['compartilhar-ficha']) }, ico('compartilhar'), 'Compartilhar ficha'),
    h('button', { class: 'sec grande', id: 'trocar-ficha', style: 'margin-top:12px', onclick: () => trocarDeFicha() }, ico('troca'), `Trocar para a ficha ${L.outraFicha(estado.config.ficha) === 'masculina' ? 'masculina' : 'feminina'}`));
}
// Lembretes de treino pelo Calendário do celular: um arquivo .ics com um evento por semana em cada dia da ficha.
export const CHAVE_AGENDA = 'meutreino:agenda';
function abrirAgenda() {
  const [horaAntes, avisoAntes] = (lerLS(CHAVE_AGENDA) || '').split('|'), turno = AN.habitos(estado.historico).turno;
  const hora = h('select', { class: 'sel-fino', id: 'ag-hora' }, AG.HORARIOS.map((x) => h('option', { value: x }, x))), aviso = h('select', { class: 'sel-fino', id: 'ag-aviso' }, AG.AVISOS.map(([n, t]) => h('option', { value: String(n) }, t)));
  hora.value = AG.HORARIOS.includes(horaAntes) ? horaAntes : { Manhã: '07:00', Tarde: '15:00' }[turno] || '18:00'; aviso.value = AG.AVISOS.some(([n]) => String(n) === avisoAntes) ? avisoAntes : '30';
  montarFolha('Pôr no calendário', [h('p', { class: 'mudo' }, `O celular avisa nos dias de treino: ${AG.diasComTreino(estado.semana, estado.treinos)}. Cada evento se repete toda semana, com os exercícios do dia.`),
    h('div', { class: 'grade' }, h('div', {}, h('label', { for: 'ag-hora' }, 'Horário do treino'), hora), h('div', {}, h('label', { for: 'ag-aviso' }, 'Avisar'), aviso)),
    h('p', { class: 'mudo', style: 'margin-top:12px' }, 'O app cria um arquivo de calendário; escolha o Calendário para abrir e adicionar. Mudou a ficha ou o horário? Apague os eventos antigos no Calendário e gere de novo.')],
  h('button', { class: 'grande', id: 'ag-gerar', onclick: () => { gravarLS(CHAVE_AGENDA, `${hora.value}|${aviso.value}`); entregarArquivo(new File([AG.gerarIcs(estado, { hora: hora.value, aviso: Number(aviso.value) })], AG.nomeArquivoIcs(), { type: 'text/calendar' }), 'Meus treinos no calendário', 'Arquivo de calendário baixado.'); } }, 'Criar lembretes'));
}
// Troca a ficha em uso: confirma, guarda a cópia de segurança (a mesma de "Restaurar" em Mais) e só então troca. Histórico, peso e configurações ficam.
async function trocarDeFicha() {
  const qual = L.outraFicha(estado.config.ficha), f = L.FICHAS[qual];
  const ok = await confirmarFolha(`Trocar para a ${f.nome.toLowerCase()}?`,
    `Os seus treinos atuais (os 3 dias e a semana) serão substituídos pelos da ${f.nome.toLowerCase()}. O histórico, o peso e as configurações continuam como estão. Antes de trocar, o app guarda uma cópia da ficha atual; você restaura em Mais.`, 'Trocar ficha');
  if (!ok) return;
  let ficha;
  try { ficha = await (await fetch(f.arquivo)).json(); } catch { avisar('Não consegui abrir a ficha. Confira a internet e tente de novo.', 5000); return; }
  if (!guardarCopiaAntesDeSubstituir('troca-ficha')) { avisar('Não consegui guardar a cópia da sua ficha (armazenamento cheio?). Exporte um backup em Mais e tente de novo.', 7000); return; }
  definirEstado(L.trocarFicha(estado, ficha, qual)); salvar(); ultimaBarra.clear();
  for (const t of estado.treinos) for (const e of t.exercicios) if (e.anim) fetch(`animacoes/${e.anim}.webp`).catch(() => {}); // aquece o cache das animações da ficha nova
  avisar(`Ficha trocada. A anterior está guardada em Mais.`, 4000); redesenhar();
}
function telaTreino(r) {
  const t = L.acharTreino(estado, r[1]);
  if (!t) { ir(['fichas']); return; }
  const campo = (rot, k) => [h('label', { for: 'dia-' + k }, rot), h('input', { id: 'dia-' + k, value: t[k], onchange: (e) => { t[k] = e.target.value.trim(); salvar(); } })];
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas' }, ico('voltar'), 'Fichas')), h('h1', { class: 'h1-menor' }, 'Editar treino'),
    ...campo('Nome do treino', 'nome'), ...campo('Descrição', 'descricao'), h('h2', {}, 'Exercícios'));
  if (!t.exercicios.length) tela.append(h('div', { class: 'vazio' }, 'Nenhum exercício ainda.'));
  const lista = h('div', { class: 'lista-ex' });
  const rotulos = L.rotulosSuperserie(t.exercicios);
  const cartoes = t.exercicios.map((e, i) => {
    const alca = h('button', { class: 'alca', type: 'button', 'aria-label': `Arrastar ${e.nome} para mudar a ordem`, title: 'Segure e arraste' }, ico('alca'));
    const cartao = h('div', { class: 'card ex-item' },
      h('div', { class: 'linha' },
        h('div', { class: 'cresce' }, h('div', { class: 'nome' }, rotulos.has(e.id) ? h('span', { class: 'rot-super' }, rotulos.get(e.id)) : null, e.nome),
          h('div', { class: 'mudo' }, [L.descricaoSeries(e), L.ehTempo(e) ? null : L.formatarCarga(e.carga), `descanso ${e.descanso}\u00a0s`, e.aquecimento ? `${e.aquecimento} de aquecimento` : null].filter(Boolean).join(' · ')),
          rotulos.has(e.id) ? h('div', { class: 'mudo' }, 'Supersérie ' + rotulos.get(e.id)[0]) : null), alca),
      h('div', { class: 'acoes' },
        h('button', { class: 'sec mini', 'aria-label': 'Subir', disabled: i === 0, onclick: () => { t.exercicios = L.mover(t.exercicios, i, -1); semSessao(t); redesenhar(); } }, ico('cima')),
        h('button', { class: 'sec mini', 'aria-label': 'Descer', disabled: i === t.exercicios.length - 1, onclick: () => { t.exercicios = L.mover(t.exercicios, i, 1); semSessao(t); redesenhar(); } }, ico('baixo')),
        h('a', { class: 'btn sec mini', href: `#/fichas/${encodeURIComponent(t.id)}/ex/${encodeURIComponent(e.id)}` }, 'Editar'),
        h('button', { class: 'perigo mini', 'aria-label': `Excluir ${e.nome}`, onclick: async () => {
          if (!(await confirmarFolha('Excluir este exercício?', `"${e.nome}" sai da ficha deste dia. Os treinos que você já fez continuam no histórico.`, 'Excluir', true))) return;
          t.exercicios = t.exercicios.filter((x) => x !== e); semSessao(t); redesenhar();
          avisarDesfazer('Exercício excluído.', () => { const d = L.acharTreino(estado, t.id); if (d && !d.exercicios.some((x) => x.id === e.id)) { d.exercicios.splice(Math.min(i, d.exercicios.length), 0, e); semSessao(d); } }); } }, ico('lixo'))));
    return { cartao, alca };
  });
  lista.append(...cartoes.map((c) => c.cartao));
  tela.append(lista);
  cartoes.forEach((c, i) => arrastavel(c.alca, c.cartao, cartoes.map((x) => x.cartao), i, (para) => { t.exercicios = L.moverPara(t.exercicios, i, para); semSessao(t); redesenhar(); }));
  tela.append(h('div', { class: 'acoes dupla-ex' }, h('a', { class: 'btn grande', href: `#/fichas/${encodeURIComponent(t.id)}/ex/novo` }, '+ Novo exercício'),
    h('a', { class: 'btn sec grande', id: 'da-biblioteca', href: `#/fichas/${encodeURIComponent(t.id)}/biblioteca` }, '+ Da biblioteca')),
    h('button', { class: 'sec grande', style: 'margin-top:12px', onclick: () => {
      const r2 = L.duplicarTreino(estado, t.id); definirEstado(r2.estado); salvar(); avisar('Dia duplicado.'); ir(['fichas', r2.treino.id]); } }, ico('copia'), 'Duplicar dia'),
    h('button', { class: 'perigo grande', style: 'margin-top:12px', onclick: () => pedirExclusaoDia(t) }, 'Excluir dia'));
}
// Confirmação na folha do app (nada de confirm() nativo). O histórico é mantido e o último dia não sai.
function pedirExclusaoDia(t) {
  if (!L.podeExcluirTreino(estado)) {
    montarFolha('Não dá para excluir', [h('p', {}, 'Este é o único dia de treino. Crie outro dia antes de excluir este.')], h('button', { class: 'grande', onclick: fecharFolha }, 'Entendi'));
    return;
  }
  const n = t.exercicios.length;
  montarFolha('Excluir este dia?', [h('p', {}, `"${t.nome}" e ${n === 1 ? 'o seu exercício' : `os seus ${n} exercícios`} serão apagados da ficha.`),
    h('p', { class: 'mudo' }, 'Os treinos que você já fez continuam no histórico.')],
  h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: fecharFolha }, 'Cancelar'),
    h('button', { class: 'perigo', onclick: () => {
      const i = estado.treinos.findIndex((x) => x.id === t.id), dias = estado.semana.map((x) => x === t.id);
      fecharFolha(); definirEstado(L.excluirTreino(estado, t.id)); salvar(); ir(['fichas']);
      avisarDesfazer('Dia excluído.', () => { if (L.acharTreino(estado, t.id)) return; estado.treinos.splice(Math.min(i, estado.treinos.length), 0, t); estado.semana = estado.semana.map((x, d) => (dias[d] && x === null ? t.id : x)); }); } }, 'Excluir')));
}
// Arrastar pela alça com Pointer Events (funciona com o dedo no iOS; HTML5 drag-and-drop não funciona lá).
// A alça tem touch-action:none, então a tela não rola durante o arrasto. Ao soltar, chama aoSoltar(novaPosicao).
function arrastavel(alca, cartao, todos, de, aoSoltar) {
  let ativo = false, y0 = 0, rects = [], alvo = de;
  const desloc = () => rects[de].height + 10;
  const aplicar = (dy) => {
    const centro = rects[de].top + rects[de].height / 2 + dy;
    alvo = de;
    rects.forEach((q, k) => { if (centro >= q.top && centro <= q.bottom) alvo = k; });
    if (centro < rects[0].top) alvo = 0;
    if (centro > rects[rects.length - 1].bottom) alvo = rects.length - 1;
    cartao.style.transform = `translateY(${dy}px)`;
    todos.forEach((c, k) => {
      if (k === de) return;
      const d = k > de && k <= alvo ? -desloc() : k < de && k >= alvo ? desloc() : 0;
      c.style.transform = d ? `translateY(${d}px)` : '';
    });
  };
  const limpar = () => { todos.forEach((c) => { c.style.transform = ''; c.classList.remove('arrastando', 'desloca'); }); };
  alca.addEventListener('pointerdown', (ev) => {
    if (todos.length < 2) return;
    ev.preventDefault();
    ativo = true; y0 = ev.clientY; alvo = de;
    rects = todos.map((c) => c.getBoundingClientRect());
    alca.setPointerCapture(ev.pointerId);
    todos.forEach((c) => c.classList.add('desloca'));
    cartao.classList.add('arrastando');
  });
  alca.addEventListener('pointermove', (ev) => { if (ativo) aplicar(ev.clientY - y0); });
  const fim = (cancelado) => {
    if (!ativo) return;
    ativo = false; limpar();
    if (!cancelado && alvo !== de) aoSoltar(alvo);
  };
  alca.addEventListener('pointerup', () => fim(false));
  alca.addEventListener('pointercancel', () => fim(true));
  alca.addEventListener('contextmenu', (ev) => ev.preventDefault());
}
// Mudou a ficha: a sessão sem marcas é refeita; com marcas, é mantida (e protegida contra ids que sumiram).
function semSessao(t) {
  t.exercicios = L.normalizarSuperseries(t.exercicios);
  if (estado.sessao?.treinoId === t.id && !L.sessaoTemMarcas(estado.sessao)) estado.sessao = null;
  salvar();
}
// Um quadro parado (animacoes/mini, gerado por ferramentas/gerar-miniaturas.mjs): a lista fica leve e sem dezenas de animações ao mesmo tempo. Sem miniatura, usa a animação.
export function miniaturaAnim(id) {
  const caixa = h('span', { class: 'mini-anim' });
  if (id) caixa.append(h('img', { src: `animacoes/mini/${id}.webp`, alt: '', loading: 'lazy', onerror: (ev) => { const i = ev.target; if (i.dataset.inteira) i.remove(); else { i.dataset.inteira = '1'; i.src = `animacoes/${id}.webp`; } } }));
  else caixa.append(ico('halter'));
  return caixa;
}
const animacoesDaFicha = () => (estado.config.ficha === 'masculina' ? L.ANIMACOES_MASC : L.ANIMACOES);
const nomeAnim = (id) => (id ? [...L.ANIMACOES, ...L.ANIMACOES_MASC].find((a) => a.id === id)?.nome || id : 'Sem animação');
function telaFormExercicio(r) {
  const t = L.acharTreino(estado, r[1]);
  if (!t) { ir(['fichas']); return; }
  const novo = r[3] === 'novo';
  const e = novo ? L.normalizarExercicio({ id: L.novoId('ex'), nome: '', series: 3, reps: '10-12', carga: null, descanso: L.DESCANSO_PADRAO, anim: '' }) : t.exercicios.find((x) => x.id === r[3]);
  if (!e) { ir(['fichas', t.id]); return; }
  const f = {};
  let anim = e.anim || '', tipo = L.ehTempo(e) ? 'tempo' : 'reps', junta = e.superserie === true;
  const campo = (rot, k, extra = {}) => [h('label', { for: 'ex-' + k }, rot), (f[k] = h('input', { id: 'ex-' + k, value: k === 'carga' ? L.numeroParaCampo(e[k]) : (e[k] ?? ''), ...extra }))];
  const erro = h('div', { class: 'erro', role: 'alert' });
  const botaoAnim = h('button', { type: 'button', class: 'sec escolhe-anim', onclick: () => escolherAnimacao(anim, (id) => { anim = id; pintaAnim(); }) });
  const pintaAnim = () => botaoAnim.replaceChildren(miniaturaAnim(anim), h('span', { class: 'cresce' }, h('b', {}, nomeAnim(anim)), h('small', {}, tecnicas?.[anim] ? 'Mostra a animação e o "Como fazer?"' : 'Toque para escolher')), ico('seta'));
  pintaAnim();
  const descPresets = h('div', { class: 'presets', role: 'group', 'aria-label': 'Descansos comuns' },
    [60, 90, 120].map((n) => h('button', { type: 'button', class: 'sec mini', onclick: () => { f.descanso.value = n; } }, `${n} s`)));
  // tipo do exercício: repetições ou tempo (s)
  const blocoReps = h('div', {}, ...campo('Repetições', 'reps', { placeholder: '10-12' }));
  f.tempo = h('input', { id: 'ex-tempo', value: e.tempo ?? L.TEMPO_PADRAO, inputmode: 'numeric', placeholder: 'ex.: 30', 'aria-label': 'Tempo por série em segundos' });
  const blocoTempo = h('div', {}, h('label', { for: 'ex-tempo' }, 'Tempo por série (s)'), f.tempo);
  // carga: o mesmo seletor nativo da tela do exercício (0 a 300 kg, de 1 em 1; valor antigo quebrado entra no lugar certo)
  f.carga = h('select', { id: 'carga-ficha', class: 'sel-fino', 'aria-label': 'Carga em kg' }, h('option', { value: '' }, '— kg'), L.opcoesCarga(e.carga).map((v) => h('option', { value: String(v) }, `${L.numeroParaCampo(v)}\u00a0kg`)));
  f.carga.value = typeof e.carga === 'number' ? String(Math.round(e.carga * 100) / 100) : '';
  const blocoCarga = h('div', {}, h('label', { for: 'carga-ficha' }, 'Carga (kg)'), f.carga);
  const botoesTipo = [['reps', 'Repetições'], ['tempo', 'Tempo (s)']].map(([k, rot]) => h('button', { type: 'button', class: 'sec opcao-tipo', 'data-tipo': k, onclick: () => { tipo = k; pintaTipo(); } }, rot));
  const pintaTipo = () => {
    botoesTipo.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tipo === tipo)));
    blocoReps.hidden = tipo === 'tempo'; blocoTempo.hidden = tipo !== 'tempo'; blocoCarga.hidden = tipo === 'tempo';
  };
  // aquecimento (0 a 3) e supersérie
  f.aq = h('select', { id: 'aquecimento', class: 'sel-fino', 'aria-label': 'Séries de aquecimento' }, [0, 1, 2, 3].map((n) => h('option', { value: String(n), selected: n === (e.aquecimento || 0) }, n === 0 ? 'Nenhuma' : n === 1 ? '1 série' : `${n} séries`)));
  const podeJuntar = !novo && L.podeJuntarComProximo(t.exercicios, e.id);
  const chaveSuper = h('button', { type: 'button', class: 'chave', id: 'chave-super', role: 'switch', 'aria-checked': String(junta && podeJuntar), 'aria-label': 'Fazer junto com o próximo exercício (supersérie)', disabled: !podeJuntar,
    onclick: () => { junta = !junta; chaveSuper.setAttribute('aria-checked', String(junta)); } }, h('i'));
  if (!podeJuntar) junta = false;
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas/' + encodeURIComponent(t.id) }, ico('voltar'), 'Cancelar')), h('h1', { class: 'h1-menor' }, novo ? 'Novo exercício' : 'Editar exercício'),
    ...campo('Nome', 'nome'),
    h('label', {}, 'Tipo do exercício'), h('div', { class: 'tipo-seg', role: 'group', 'aria-label': 'Tipo do exercício' }, botoesTipo),
    h('div', { class: 'grade' }, h('div', {}, campo('Séries', 'series', { inputmode: 'numeric' })), blocoReps, blocoTempo),
    blocoCarga,
    ...campo('Descanso padrão (segundos)', 'descanso', { inputmode: 'numeric', placeholder: `vazio = ${L.DESCANSO_PADRAO}` }), descPresets,
    h('div', { class: 'mudo' }, 'O cronômetro da tela do exercício usa este valor.'),
    h('label', { for: 'aquecimento' }, 'Séries de aquecimento'), f.aq,
    h('div', { class: 'mudo' }, 'Aparecem antes das séries do treino e não contam no volume, no recorde nem no progresso.'),
    h('div', { class: 'card linha opcao-super' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, 'Fazer junto com o próximo'),
      h('div', { class: 'mudo' }, podeJuntar ? 'Supersérie: você alterna os dois exercícios e descansa só no fim de cada volta.' : novo ? 'Salve o exercício e volte aqui: precisa ter um exercício logo depois dele.' : 'Precisa de um exercício logo depois deste, que ainda não esteja em outra supersérie.')), chaveSuper),
    h('label', {}, 'Animação'), botaoAnim, erro,
    h('button', { class: 'grande', style: 'margin-top:14px', onclick: () => {
      const nome = f.nome.value.trim(), series = parseInt(f.series.value, 10), dsc = L.lerDescanso(f.descanso.value), seg = parseInt(f.tempo.value, 10);
      if (!nome) { erro.textContent = 'Informe o nome.'; return; }
      if (!(series >= 1 && series <= 20)) { erro.textContent = 'Séries: um número de 1 a 20.'; return; }
      if (tipo === 'tempo' && !(seg >= 1 && seg <= 3600)) { erro.textContent = 'Tempo: de 1 a 3600 segundos.'; return; }
      if (dsc === null) { erro.textContent = 'Descanso: de 1 a 1800 segundos.'; return; }
      const tempo = tipo === 'tempo';
      Object.assign(e, { nome, series, reps: tempo ? `${seg} s` : (f.reps.value.trim() || '—'), carga: tempo ? null : L.lerCarga(f.carga.value), descanso: dsc, anim,
        aquecimento: parseInt(f.aq.value, 10) || 0, tipo, tempo: tempo ? seg : null, superserie: junta && podeJuntar });
      if (novo) t.exercicios.push(e);
      semSessao(t);
      ir(['fichas', t.id]); } }, 'Salvar'),
    !novo && estado.treinos.length > 1 ? h('button', { class: 'sec grande', id: 'copiar-dia', style: 'margin-top:10px', onclick: () => copiarParaDia(t, e) }, ico('copia'), 'Copiar para outro dia') : null);
  pintaTipo();
}
// Copia o exercício (como está salvo) para o fim de outro dia da ficha.
function copiarParaDia(t, e) {
  montarFolha('Copiar para outro dia', [h('p', { class: 'mudo' }, `${e.nome}, com as mesmas séries, carga e descanso.`),
    ...estado.treinos.filter((x) => x.id !== t.id).map((x) => h('button', { type: 'button', class: 'sec grande copia-dia', style: 'margin-top:10px', onclick: () => {
      const novo = { ...L.normalizarExercicio(e), id: L.novoId('ex'), superserie: false };
      x.exercicios.push(novo); semSessao(x); fecharFolha();
      avisarDesfazer(`Copiado para ${x.nome}.`, () => { const d = L.acharTreino(estado, x.id); if (d) { d.exercicios = d.exercicios.filter((q) => q.id !== novo.id); semSessao(d); } }); } }, x.nome))]);
}
// ---------- Biblioteca de exercícios (Sprint 16): #/fichas/<dia>/biblioteca ----------
// soHoje: escolhe para o treino em andamento (a ficha não muda); senão, para o dia da ficha.
// A busca, o filtro e a rolagem de cada dia ficam só na memória, enquanto o app está aberto: nada é gravado.
let memoriaBib = null, rolagemBibOuvida = false; // { chave, busca, grupo, rolagem, lado }
export function telaBiblioteca(r, soHoje = false) {
  const t = L.acharTreino(estado, r[1]);
  if (!t) { ir(['fichas']); return; }
  if (soHoje && estado.sessao?.treinoId !== t.id) { irSemHistorico(['dia', t.id]); return; }
  const ficha = estado.config.ficha;
  const topo = h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: (soHoje ? '#/dia/' : '#/fichas/') + encodeURIComponent(t.id) }, ico('voltar'), t.nome));
  if (!biblioteca) { tela.append(topo, h('h1', { class: 'h1-menor' }, 'Biblioteca'), h('div', { class: 'vazio' }, 'Não consegui abrir a biblioteca. Confira a internet e tente de novo.')); return; }
  const chave = (soHoje ? 'hoje:' : 'ficha:') + t.id;
  const mem = memoriaBib?.chave === chave ? memoriaBib : (memoriaBib = { chave, busca: '', grupo: '', rolagem: 0, lado: 0 });
  if (!rolagemBibOuvida) { rolagemBibOuvida = true; tela.addEventListener('scroll', () => { if (memoriaBib && tela.querySelector('#lista-bib')) memoriaBib.rolagem = tela.scrollTop; }, { passive: true }); }
  const lista = h('div', { class: 'lista-bib', id: 'lista-bib' }), contagem = h('div', { class: 'mudo', id: 'conta-bib' });
  const pilulas = h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Grupo muscular' });
  pilulas.addEventListener('scroll', () => { mem.lado = pilulas.scrollLeft; }, { passive: true });
  const campo = h('input', { id: 'busca-bib', type: 'search', autocomplete: 'off', placeholder: 'Buscar exercício', 'aria-label': 'Buscar exercício', value: mem.busca, oninput: (e) => { mem.busca = e.target.value; pintar(); } });
  const pintaPilulas = () => pilulas.replaceChildren(...['', ...B.gruposUsados(biblioteca, gruposMusc?.grupos)].map((g) => h('button', { type: 'button', class: 'pilula' + (g === mem.grupo ? ' sel' : ''), 'aria-pressed': String(g === mem.grupo), onclick: () => { mem.grupo = g; pintaPilulas(); pintar(); } }, g || 'Todos')));
  const pintar = () => {
    const achados = B.filtrarBiblioteca(biblioteca, { busca: mem.busca, grupo: mem.grupo });
    contagem.textContent = achados.length === 1 ? '1 exercício' : achados.length + ' exercícios';
    lista.replaceChildren(...(achados.length ? achados.map((e) => h('button', { type: 'button', class: 'card item-bib', onclick: () => previaBiblioteca(e, t, ficha, soHoje) },
      miniaturaAnim(B.animDaFicha(e, ficha)), h('span', { class: 'cresce' }, h('b', {}, e.nome), h('small', {}, [...e.grupo, e.equipamento].join(' · '))), ico('seta'))) : [h('div', { class: 'vazio' }, 'Nenhum exercício encontrado.')]));
  };
  pintaPilulas(); pintar();
  tela.append(topo, h('h1', { class: 'h1-menor' }, 'Biblioteca'), h('p', { class: 'sub' }, soHoje ? 'Escolha um exercício extra. Vale só para o treino de hoje.' : 'Escolha um exercício para o ' + t.nome), campo, pilulas, contagem, lista);
  const { rolagem, lado } = mem; // depois que a navegação zerar a rolagem, volta para onde estava
  if (rolagem || lado) Promise.resolve().then(() => { tela.scrollTop = rolagem; pilulas.scrollLeft = lado; });
}
function previaBiblioteca(e, t, ficha, soHoje = false) {
  const anim = B.animDaFicha(e, ficha), guia = tecnicas?.[anim];
  const adicionar = async () => {
    if (B.jaNoDia(soHoje ? L.treinoEfetivo(t, estado.sessao) : t, e) && !(await confirmarFolha('Já está neste dia', `"${e.nome}" já está no ${t.nome}. Adicionar de novo?`, 'Adicionar mesmo'))) return;
    if (soHoje) {
      const ultima = L.ultimaVez(estado.historico, e.nome); // já vem com a carga da última vez
      estado.sessao = L.adicionarExtra(estado.sessao, { ...B.exercicioDaBiblioteca(e, { ficha, id: L.novoId('hoje') }), carga: ultima?.carga ?? null }); salvar();
      fecharFolha(); avisar(`${e.nome} entrou no treino de hoje.`); irSemHistorico(['dia', t.id]); return;
    }
    t.exercicios.push(L.normalizarExercicio(B.exercicioDaBiblioteca(e, { ficha, id: L.novoId('ex') }))); semSessao(t);
    fecharFolha(); avisar(`Adicionado ao ${t.nome}. Ajuste séries e carga em Editar.`, 3500); irSemHistorico(['fichas', t.id]);
  };
  const corpo = [quadroAnimacao(anim), h('p', { class: 'mudo' }, [...e.grupo, e.equipamento].join(' · ') + ' · ' + (e.tipo === 'tempo' ? `${e.series} × ${e.tempo ?? 30} s` : `${e.series} × ${e.reps}`))];
  if (guia) {
    for (const [chave, rotulo] of SECOES) corpo.push(h('h3', {}, rotulo), h('ul', { class: 'lista-tec' }, guia[chave].map((x) => h('li', {}, x))));
    corpo.push(h('h3', {}, 'Respiração'), h('p', { class: 'resp' }, guia.respiracao));
  }
  montarFolha(e.nome, corpo, h('button', { class: 'grande', id: 'adicionar-bib', onclick: adicionar }, soHoje ? 'Fazer hoje' : 'Adicionar ao ' + t.nome));
}
function escolherAnimacao(atual, aoEscolher) {
  const opcao = (id, nome) => h('button', { type: 'button', class: 'op-anim' + (id === atual ? ' sel' : ''), 'aria-pressed': String(id === atual), onclick: () => { fecharFolha(); aoEscolher(id); } },
    miniaturaAnim(id), h('span', {}, nome));
  montarFolha('Escolher animação', [h('div', { class: 'grade-anim' }, opcao('', 'Sem animação'), animacoesDaFicha().map((a) => opcao(a.id, a.nome)))], h('button', { class: 'sec grande', onclick: fecharFolha }, 'Cancelar'));
}

// ---------- Montador de ficha (Sprint 25): #/montar-ficha ----------
let montador = { dias: 3, divisao: 'abc', tamanho: 'normal', foco: '' };
export function telaMontarFicha() {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas' }, ico('voltar'), 'Fichas')), h('h1', {}, 'Montar uma ficha'));
  if (!biblioteca) { tela.append(h('div', { class: 'vazio' }, 'Não consegui abrir a biblioteca. Confira a internet e tente de novo.')); return; }
  tela.append(h('p', { class: 'sub' }, 'Responda e veja a ficha pronta. É um ponto de partida com os exercícios do app: se você tem professor, mostre a ele.'));
  const ctx = { ficha: estado.config.ficha, cargaDe: (nome) => L.ultimaVez(estado.historico, nome)?.carga ?? null }, escolhas = h('div', { id: 'mo-escolhas' }), previa = h('div', { id: 'mo-previa' });
  let ficha = null;
  const pilulas = (rotulo, campo, lista) => [h('h3', { class: 'mo-rot' }, rotulo), h('div', { class: 'pilulas', role: 'group', 'aria-label': rotulo }, lista.map(([v, t]) => h('button', { type: 'button', class: 'pilula' + (montador[campo] === v ? ' sel' : ''), 'aria-pressed': String(montador[campo] === v), onclick: () => {
    montador = { ...montador, [campo]: v }; if (campo === 'dias') montador.divisao = MO.DIVISOES[v][0].id; gerar(); } }, t)))];
  const pintaEscolhas = () => { const x = escolhas.querySelectorAll('.pilulas'), rol = [...x].map((p) => p.scrollLeft); const div = MO.DIVISOES[montador.dias];
    escolhas.replaceChildren(...pilulas('Quantos dias por semana?', 'dias', MO.DIAS_POSSIVEIS.map((n) => [n, `${n} dias`])), ...(div.length > 1 ? pilulas('Como dividir?', 'divisao', div.map((d) => [d.id, d.nome])) : []),
      ...pilulas('Quanto tempo por treino?', 'tamanho', [['normal', 'Normal'], ['curto', 'Curto']]), ...pilulas('Dar mais atenção a', 'foco', [['', 'Nada em especial'], ...(gruposMusc?.grupos || []).map((g) => [g, g])]));
    [...escolhas.querySelectorAll('.pilulas')].forEach((p, i) => { p.scrollLeft = rol.length === escolhas.querySelectorAll('.pilulas').length ? rol[i] : 0; }); };
  const gerar = () => { ficha = MO.montarFicha(montador, biblioteca, ctx); pintaEscolhas(); pintar(); };
  const pintar = () => {
    const series = MO.seriesDaFicha(ficha, biblioteca);
    previa.replaceChildren(...ficha.treinos.map((t, d) => h('div', { class: 'card mo-dia' }, h('div', { class: 'nome' }, `${t.nome}: ${t.descricao}`), h('div', { class: 'mudo' }, `${L.DIAS[ficha.semana.indexOf(t.id)]} · ${t.exercicios.length} exercícios · ${T.textoPrevisto(T.minutosPrevistos(t, []))}`),
      t.exercicios.map((e, i) => h('div', { class: 'mo-ex' }, miniaturaAnim(e.anim), h('span', { class: 'cresce' }, h('b', {}, e.nome), h('small', {}, L.descricaoSeries(e))),
        h('button', { class: 'sec troca-hoje', type: 'button', 'aria-label': `Trocar ${e.nome} por outro do mesmo músculo`, disabled: !MO.podeTrocarNoDia(ficha, d, i, biblioteca), onclick: () => { ficha = MO.trocarNoDia(ficha, d, i, biblioteca, ctx); pintar(); } }, ico('troca')),
        h('button', { class: 'sec troca-hoje', type: 'button', 'aria-label': `Tirar ${e.nome}`, disabled: t.exercicios.length < 2, onclick: () => { ficha = MO.tirarDoDia(ficha, d, i); pintar(); } }, ico('fechar')))))),
    h('p', { class: 'mudo' }, 'Séries por semana: ' + series.map((s) => `${s.grupo} ${MU.formatarSeriesGrupo(s.series)}`).join(', ') + '.'),
    h('button', { class: 'grande', id: 'mo-usar', onclick: async () => {
      if (!(await confirmarFolha('Trocar a sua ficha por esta?', 'Os seus dias de treino e a semana são substituídos. O histórico, o peso e as metas continuam. Antes de trocar, o app guarda uma cópia da ficha atual; você restaura em Mais.', 'Usar esta ficha'))) return;
      if (!guardarCopiaAntesDeSubstituir()) { avisar('Não consegui guardar a cópia da sua ficha (armazenamento cheio?). Exporte um backup em Mais e tente de novo.', 7000); return; }
      const antes = { treinos: estado.treinos, semana: estado.semana, sessao: estado.sessao };
      definirEstado(L.aplicarFicha(estado, ficha, 'substituir')); salvar(); ultimaBarra.clear(); irSemHistorico(['fichas']); aquecerAnimacoes();
      avisarDesfazer('Ficha nova pronta.', () => { definirEstado({ ...estado, ...antes }); }); } }, 'Usar esta ficha'),
    h('button', { class: 'sec grande', id: 'mo-adicionar', style: 'margin-top:10px', onclick: () => { definirEstado(L.aplicarFicha(estado, ficha, 'adicionar')); salvar(); aquecerAnimacoes(); avisar('Dias adicionados às suas fichas.'); irSemHistorico(['fichas']); } }, 'Adicionar como novos dias'));
  };
  gerar(); tela.append(escolhas, h('h2', {}, 'Sua ficha'), previa);
}
/** Baixa por trás as animações da ficha em uso, para funcionarem sem internet. */
function aquecerAnimacoes() { if (navigator.onLine) for (const t of estado.treinos) for (const e of t.exercicios) if (e.anim) fetch(`animacoes/${e.anim}.webp`).catch(() => {}); }

// ---------- Ficha por link (compartilhar e receber) ----------
const baseDoApp = () => location.href.replace(/#.*$/, '');
async function copiarTexto(texto, campo) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* sem permissão: tenta o jeito antigo */ }
  try { campo.focus(); campo.select(); return document.execCommand('copy'); } catch { return false; }
}
export function telaCompartilharFicha() {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas' }, ico('voltar'), 'Fichas')), h('h1', {}, 'Compartilhar ficha'),
    h('p', { class: 'sub' }, 'O link leva só a ficha: dias, exercícios e semana. Nada de histórico, nome ou cargas feitas.'));
  const area = h('div', { class: 'compartilhar' }, h('p', { class: 'mudo centro' }, 'Gerando o link…'));
  tela.append(area);
  if (!estado.treinos.length) { area.replaceChildren(h('div', { class: 'vazio' }, 'Cadastre ao menos um dia de treino para compartilhar.')); return; }
  L.codificarFicha(estado).then((token) => {
    if (!area.isConnected) return;
    const link = L.montarLinkFicha(baseDoApp(), token), res = L.resumoDaFicha({ treinos: estado.treinos });
    const campo = h('input', { id: 'link-ficha', readonly: true, value: link, 'aria-label': 'Link da ficha', onfocus: (ev) => ev.target.select() });
    let qrSvg = null, qrErro = null;
    try { qrSvg = qrParaSvg(gerarQR(link)); } catch (er) { qrErro = er.message; }
    const caixaQr = h('div', { class: 'qr-caixa', id: 'qr-ficha' });
    if (qrSvg) caixaQr.innerHTML = qrSvg; else caixaQr.append(h('p', { class: 'mudo centro' }, qrErro));
    area.replaceChildren(...[
      qrSvg ? h('div', { class: 'qr-moldura' }, caixaQr, h('p', { class: 'mudo centro' }, 'Peça para a pessoa apontar a câmera do celular para o código.')) : caixaQr,
      h('div', { class: 'mudo centro' }, `${res.dias} ${res.dias === 1 ? 'dia' : 'dias'} · ${res.exercicios} ${res.exercicios === 1 ? 'exercício' : 'exercícios'}`),
      h('label', { for: 'link-ficha' }, 'Link'), campo,
      h('button', { class: 'grande', id: 'copiar-link', style: 'margin-top:12px', onclick: async () => avisar(await copiarTexto(link, campo) ? 'Link copiado.' : 'Não consegui copiar. Segure no link e escolha copiar.') }, ico('copia'), 'Copiar link'),
      navigator.share ? h('button', { class: 'sec grande', id: 'compartilhar-link', style: 'margin-top:10px', onclick: async () => {
        try { await navigator.share({ title: 'Ficha de treino', text: 'Ficha de treino para abrir no MeuTreino', url: link }); } catch (er) { if (er.name !== 'AbortError') avisar('Não consegui abrir o compartilhar. Use "Copiar link".'); }
      } }, ico('compartilhar'), 'Compartilhar') : null,
      h('button', { class: 'sec grande', id: 'ficha-texto', style: 'margin-top:10px', onclick: async () => avisar(await copiarTexto(T.fichaEmTexto(estado)) ? 'Ficha copiada. É só colar na mensagem.' : 'Não consegui copiar.') }, ico('copia'), 'Copiar em texto')].filter(Boolean));
  }).catch(() => { if (area.isConnected) area.replaceChildren(h('div', { class: 'erro' }, 'Não consegui gerar o link. Tente de novo.')); });
}

// Guarda uma cópia dos dados antes de a ficha ser trocada (a mesma cópia de segurança da atualização; fica em Mais para restaurar).
function guardarCopiaAntesDeSubstituir(motivo = 'ficha') {
  guardarAgora(motivo);
  return guardarCopia({ ...L.montarCopia({ dados: L.exportar(estado), versaoOrigem: VERSAO_APP, motivo }), conferida: true });
}
/** Backup com treinos chegando num app que também tem treinos: 'juntar', 'substituir' ou null (cancelou). */
export function perguntarImportacao(novo) {
  const j = CP.juntarBackup(estado, novo);
  return new Promise((ok) => {
    let resposta = null; const responder = (r) => () => { resposta = r; fecharFolha(); };
    montarFolha('Importar este backup?', [h('div', { class: 'card' }, h('div', { class: 'mudo pequeno' }, 'No backup'), h('div', {}, CP.resumoDosTreinos(novo.historico) + CP.textoDoCardio(novo)), h('div', { class: 'mudo pequeno', style: 'margin-top:8px' }, 'Aqui no app'), h('div', {}, CP.resumoDosTreinos(estado.historico) + CP.textoDoCardio(estado))),
      h('p', {}, h('b', {}, 'Juntar: '), j.novos ? `${j.novos === 1 ? 'entra 1 treino que falta' : `entram ${j.novos} treinos que faltam`} aqui, sem repetir${j.pesos ? `, e ${j.pesos} ${j.pesos === 1 ? 'registro' : 'registros'} de peso` : ''}. A ficha e o nome continuam os daqui.` : 'o backup não tem nenhum treino novo.', j.cardios ? ` Também ${j.cardios === 1 ? 'entra 1 registro' : `entram ${j.cardios} registros`} de cardio.` : null, j.ferias ? ' As férias marcadas no backup também entram.' : null),
      h('p', { class: 'mudo' }, 'Substituir: vai SUBSTITUIR tudo que está aqui pelo que está no arquivo. O app guarda uma cópia do que está aqui agora.')],
    h('div', {}, h('button', { class: 'grande', id: 'juntar-backup', disabled: !j.novos && !j.pesos && !j.cardios && !j.ferias, onclick: responder('juntar') }, 'Juntar os treinos'), h('button', { class: 'perigo grande', id: 'importar-substituir', style: 'margin-top:10px', onclick: responder('substituir') }, 'Importar e substituir tudo'),
      h('button', { class: 'sec grande', style: 'margin-top:10px', onclick: responder(null) }, 'Cancelar')));
    const vigia = setInterval(() => { if (!folha.classList.contains('aberta')) { clearInterval(vigia); ok(resposta); } }, 80); // também cobre fechar arrastando ou pelo X
  });
}
export async function abrirCopias() {
  const lista = await CP.listarCopias();
  montarFolha('Cópias automáticas', [h('p', { class: 'mudo' }, 'O app guarda sozinho uma cópia por dia de uso, só neste aparelho: as dos últimos 7 dias e uma por mês antes disso. Elas não substituem o backup em arquivo: se o aparelho se perder, vão junto.'),
    ...(lista.length ? lista.map((c) => h('div', { class: 'card linha copia-auto' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, dataBonita(c.dia)), h('div', { class: 'mudo' }, `${c.treinos} ${c.treinos === 1 ? 'treino' : 'treinos'} · versão ${c.versao}`)),
      h('button', { class: 'sec mini', 'aria-label': `Restaurar a cópia de ${L.dataCompleta(c.dia)}`, onclick: () => restaurarAutomatica(c) }, 'Restaurar'))) : [h('div', { class: 'vazio' }, 'Nenhuma cópia ainda. A primeira aparece depois do próximo treino.')])], h('button', { class: 'grande', onclick: fecharFolha }, 'Fechar'));
}
async function restaurarAutomatica(c) {
  let novo; try { novo = L.importar(c.texto); } catch { avisar('Esta cópia não abre. Tente a anterior.'); return; }
  if (!(await confirmarFolha('Restaurar esta cópia?', `O app volta a como estava em ${L.dataCompleta(c.dia)}: ${CP.resumoDosTreinos(novo.historico)}${CP.textoDoCardio(novo)}. O que está aqui agora fica guardado nas cópias automáticas.`, 'Restaurar', true))) return;
  await guardarAgora('restaurar'); gravarLS(CHAVE_DESCARTADOS, L.exportar(estado));
  const antes = estado; definirEstado(novo); salvar(); ultimaBarra.clear(); redesenhar();
  avisarDesfazer('Cópia restaurada.', () => { definirEstado(antes); });
}
export function telaImportarFicha(r) {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/fichas' }, ico('voltar'), 'Fichas')), h('h1', {}, 'Ficha recebida'));
  const corpo = h('div', { id: 'importar-corpo' }, h('p', { class: 'mudo' }, 'Lendo o link…'));
  tela.append(corpo);
  L.decodificarFicha(r.slice(1).join('/')).then((ficha) => {
    if (!corpo.isConnected) return;
    const res = L.resumoDaFicha(ficha), rotulos = (d) => L.rotulosSuperserie(d.exercicios);
    const cancelar = () => irSemHistorico(['fichas']);
    corpo.replaceChildren(
      h('h2', { class: 'pergunta' }, 'Substituir a minha ficha?'),
      h('p', { class: 'mudo' }, `A ficha recebida tem ${res.dias} ${res.dias === 1 ? 'dia' : 'dias'} e ${res.exercicios} ${res.exercicios === 1 ? 'exercício' : 'exercícios'}. Se substituir, o app guarda uma cópia da sua ficha atual (você restaura em Mais) e o seu histórico continua igual.`),
      ...ficha.treinos.map((d) => h('div', { class: 'card previa-dia' }, h('div', { class: 'nome' }, d.nome), d.descricao ? h('div', { class: 'mudo' }, d.descricao) : null,
        h('ul', { class: 'previa-ex' }, d.exercicios.map((e) => h('li', {}, rotulos(d).has(e.id) ? h('span', { class: 'rot-super' }, rotulos(d).get(e.id)) : null, e.nome, h('span', { class: 'mudo' }, ' · ' + L.descricaoSeries(e))))))),
      h('button', { class: 'grande', id: 'substituir-ficha', style: 'margin-top:6px', onclick: () => {
        if (!guardarCopiaAntesDeSubstituir()) { avisar('Não consegui guardar a cópia da sua ficha (armazenamento cheio?). Exporte um backup em Mais e tente de novo.', 7000); return; }
        definirEstado(L.aplicarFicha(estado, ficha, 'substituir')); salvar(); ultimaBarra.clear(); avisar('Ficha substituída. A anterior está guardada em Mais.', 4000); irSemHistorico(['fichas']);
      } }, 'Substituir'),
      h('button', { class: 'sec grande', id: 'adicionar-ficha', style: 'margin-top:10px', onclick: () => {
        definirEstado(L.aplicarFicha(estado, ficha, 'adicionar')); salvar(); avisar('Dias adicionados às suas fichas.'); irSemHistorico(['fichas']);
      } }, 'Adicionar como novos dias'),
      h('button', { class: 'sec grande', id: 'cancelar-ficha', style: 'margin-top:10px', onclick: cancelar }, 'Cancelar'));
  }).catch((er) => {
    if (!corpo.isConnected) return;
    corpo.replaceChildren(h('div', { class: 'card aviso-link', role: 'alert' }, h('div', { class: 'nome' }, 'Não consegui abrir esta ficha'), h('div', { class: 'mudo' }, er.message)),
      h('a', { class: 'btn grande', href: '#/fichas', style: 'width:100%' }, 'Ir para as fichas'));
  });
}
