// Telas do MeuTreino: editar treino, treino passado e peso. Usa a base que fica em app.js (estado, desenho, navegação).
import * as L from './logica.js';
import { avisar, dataBonita, estado, h, ico, irSemHistorico, redesenhar, salvar, tela } from './app.js';
import { confirmarFolha } from './tela-mais.js';
import { grafico } from './tela-progresso.js';
import { apagarRegistro, definirResumoVoltar, origemEdicao } from './tela-treino.js';

// ---------- Editar treino, treino passado e peso (0.13.0) ----------
const campoData = (valor, id) => h('input', { type: 'date', id, value: valor, max: L.dataLocal(), min: '2000-01-01', 'aria-label': 'Data do treino', class: 'campo-data' });
const opcoesSeries = (total, atual) => {
  const s = h('select', { class: 'sel-fino' }, Array.from({ length: total + 1 }, (_, n) => h('option', { value: String(n) }, n === 1 ? '1 série' : `${n} séries`)));
  s.value = String(atual); return s;
};
export const seletorCarga = (atual) => {
  const c = h('select', { class: 'sel-fino' }, h('option', { value: '' }, '— kg'), L.opcoesCarga(typeof atual === 'number' ? atual : null).map((v) => h('option', { value: String(v) }, `${L.numeroParaCampo(v)}\u00a0kg`)));
  c.value = typeof atual === 'number' ? String(Math.round(atual * 100) / 100) : ''; return c;
};
const seletorReps = (atual) => {
  const c = h('select', { class: 'sel-fino' }, h('option', { value: '0' }, '— reps'), L.opcoesReps(atual).map((n) => h('option', { value: String(n) }, n === 1 ? '1 rep' : `${n} reps`)));
  c.value = String(atual || 0); return c;
};
/** Uma série: rótulo, carga × repetições. aoMudar recebe { carga, reps } a cada troca. */
export function linhaSerie(rotulo, s, aoMudar) {
  const carga = seletorCarga(s.carga), reps = seletorReps(s.reps);
  carga.setAttribute('aria-label', `Carga em kg: ${rotulo}`); reps.setAttribute('aria-label', `Repetições: ${rotulo}`);
  const mudou = () => aoMudar({ carga: L.lerCarga(carga.value), reps: Number(reps.value) });
  carga.addEventListener('change', mudou); reps.addEventListener('change', mudou);
  return h('div', { class: 'linha-serie' }, h('span', { class: 'mudo' }, rotulo), carga, h('span', { class: 'mudo', 'aria-hidden': 'true' }, '×'), reps);
}
// uma linha por exercício: séries feitas e, nos de repetição, a carga e (recolhido) série por série. `detalhe` = { series: [{ carga, reps }], tem: o registro já guarda porSerie }
function linhaExercicioEdicao(nome, total, feitas, carga, tempo, i, detalhe) {
  const series = opcoesSeries(total, feitas); series.id = 'series-' + i; series.setAttribute('aria-label', `Séries feitas: ${nome}`);
  let cargaEl = null;
  if (!tempo) { cargaEl = seletorCarga(carga); cargaEl.id = 'carga-' + i; cargaEl.setAttribute('aria-label', `Carga em kg: ${nome}`); }
  let porSerie = null, mexeu = !!detalhe?.tem, lista = detalhe?.series || [];
  if (cargaEl) {
    const caixa = h('div', { class: 'linhas-serie' });
    porSerie = h('details', { class: 'por-serie', id: 'por-serie-' + i }, h('summary', {}, 'Série por série', ico('seta')), caixa);
    const mostrarMaior = () => { // a carga geral mostra a maior; se ela não estiver na lista (ex.: 42,5), entra
      const maior = lista.reduce((m, s) => (s.carga !== null && (m === null || s.carga > m) ? s.carga : m), null), v = maior === null ? '' : String(Math.round(maior * 100) / 100);
      if (![...cargaEl.options].some((o) => o.value === v)) cargaEl.append(h('option', { value: v }, `${L.numeroParaCampo(maior)}\u00a0kg`));
      cargaEl.value = v;
    };
    const pintar = () => {
      porSerie.hidden = !lista.length;
      caixa.replaceChildren(...lista.map((s, k) => linhaSerie(`Série ${k + 1}`, s, (v) => { lista[k] = v; mexeu = true; mostrarMaior(); })));
      caixa.querySelectorAll('select').forEach((s) => s.setAttribute('aria-label', `${s.getAttribute('aria-label')} de ${nome}`));
    };
    series.addEventListener('change', () => { lista = L.ajustarTamanho(lista.length ? lista : detalhe?.series || [], Number(series.value)); pintar(); });
    cargaEl.addEventListener('change', () => { lista = lista.map((s) => ({ ...s, carga: L.lerCarga(cargaEl.value) })); pintar(); });
    pintar();
  }
  const valores = () => ({ seriesFeitas: series.value, ...(cargaEl ? { carga: cargaEl.value } : {}), ...(cargaEl && mexeu && lista.length ? { porSerie: lista } : {}) });
  return { valores, no: h('div', { class: 'card ex-edicao' }, h('div', { class: 'nome' }, nome),
    h('div', { class: 'grade ex-edicao-campos' }, h('div', {}, h('label', { for: 'series-' + i }, `Séries feitas (de ${total})`), series),
      cargaEl ? h('div', {}, h('label', { for: 'carga-' + i }, 'Carga (kg)'), cargaEl) : h('div', {}, h('label', {}, 'Tempo'), h('div', { class: 'mudo', style: 'min-height:44px;display:flex;align-items:center' }, `${tempo} s por série`))), porSerie) };
}
export function telaEditar(r) {
  const reg = estado.historico.find((x) => x.id === r[1]);
  if (!reg) { irSemHistorico(['historico']); return; }
  const voltar = () => { definirResumoVoltar(origemEdicao || '#/historico'); };
  const data = campoData(reg.data, 'data-treino'), erro = h('div', { class: 'erro', role: 'alert', id: 'erro-edicao' });
  const linhas = reg.exercicios.map((e, i) => linhaExercicioEdicao(e.nome, e.seriesTotal || e.seriesFeitas, e.seriesFeitas, e.carga ?? null, e.tipo === 'tempo' ? (e.tempo ?? L.TEMPO_PADRAO) : null, i, { series: L.seriesDoExercicio(e), tem: Array.isArray(e.porSerie) && e.porSerie.length > 0 }));
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/resumo/' + encodeURIComponent(reg.id), onclick: voltar }, ico('voltar'), 'Cancelar')),
    h('h1', { class: 'h1-menor' }, 'Editar treino'), h('p', { class: 'sub' }, reg.treinoNome),
    h('label', { for: 'data-treino' }, 'Data do treino'), data,
    h('h2', {}, 'Exercícios'), ...linhas.map((l) => l.no),
    h('div', { class: 'mudo' }, 'Com 0 séries, o exercício sai deste treino. Volume, recordes e gráficos se recalculam.'), erro,
    h('button', { class: 'grande', id: 'salvar-edicao', style: 'margin-top:14px', onclick: () => {
      try {
        const novo = L.editarRegistro(reg, { data: data.value, exercicios: linhas.map((l) => l.valores()) });
        estado.historico = L.substituirRegistro(estado.historico, reg.id, novo); salvar(); avisar('Treino atualizado.'); voltar(); irSemHistorico(['resumo', reg.id]);
      } catch (e) { erro.textContent = e.message; }
    } }, 'Salvar alterações'),
    h('button', { class: 'perigo grande', id: 'apagar-na-edicao', style: 'margin-top:10px', onclick: () => apagarRegistro(reg) }, ico('lixo'), 'Apagar treino'));
}
export function telaTreinoPassado() {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/historico' }, ico('voltar'), 'Cancelar')),
    h('h1', { class: 'h1-menor' }, 'Adicionar treino passado'), h('p', { class: 'sub' }, 'Para um treino que você fez e esqueceu de marcar. Entra no histórico na data escolhida.'));
  if (!estado.treinos.length) { tela.append(h('div', { class: 'vazio' }, 'Cadastre ao menos um dia de treino em Fichas.')); return; }
  const dia = h('select', { id: 'dia-passado', class: 'sel-fino', 'aria-label': 'Dia da ficha' }, estado.treinos.map((t) => h('option', { value: t.id }, t.nome)));
  const data = campoData(L.dataLocal(), 'data-passado'), lista = h('div', { id: 'lista-passado' }), erro = h('div', { class: 'erro', role: 'alert', id: 'erro-passado' });
  let linhas = [];
  const montar = () => {
    const t = L.acharTreino(estado, dia.value);
    linhas = t.exercicios.map((e, i) => { const total = Math.max(1, parseInt(e.series, 10) || 1); return { e, ...linhaExercicioEdicao(e.nome, total, total, e.carga ?? null, L.ehTempo(e) ? (e.tempo ?? L.TEMPO_PADRAO) : null, i, { series: L.ajustarTamanho([{ carga: e.carga ?? null, reps: L.repsDeCima(e.reps) }], total), tem: false }) }; });
    lista.replaceChildren(...linhas.map((l) => l.no));
  };
  dia.addEventListener('change', montar); montar();
  tela.append(h('label', { for: 'dia-passado' }, 'Dia da ficha'), dia, h('label', { for: 'data-passado' }, 'Data em que treinou'), data,
    h('h2', {}, 'O que você fez'), lista, h('div', { class: 'mudo' }, 'Já vem com todas as séries marcadas e a carga da ficha. Ajuste o que foi diferente; com 0 séries o exercício fica de fora.'), erro,
    h('button', { class: 'grande', id: 'salvar-passado', style: 'margin-top:14px', onclick: () => {
      try {
        const reg = L.registroPassado(L.acharTreino(estado, dia.value), { data: data.value, marcas: linhas.map((l) => ({ exId: l.e.id, ...l.valores() })) });
        estado.historico = L.historicoOrdenado([reg, ...estado.historico]); salvar(); avisar('Treino adicionado ao histórico.'); definirResumoVoltar('#/historico'); irSemHistorico(['resumo', reg.id]);
      } catch (e) { erro.textContent = e.message; }
    } }, 'Adicionar ao histórico'));
}
export function telaPeso() {
  const lista = L.normalizarPeso(estado.peso);
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/evolucao' }, ico('voltar'), 'Evolução')), h('h1', {}, 'Peso corporal'),
    h('p', { class: 'sub' }, 'Opcional. Data e peso, só neste aparelho; entra no backup.'));
  if (lista.length) {
    const d = L.dadosGraficoPeso(lista);
    tela.append(h('div', { class: 'graf-caixa' }, grafico(d)),
      h('p', { class: 'mudo centro graf-aviso' }, lista.length === 1 ? 'Registre de novo para ver a evolução.' : 'Toque num ponto para ver a data e o peso.'));
    const dado = (rot, val) => h('div', { class: 'card dado' }, h('div', { class: 'valor' }, val), h('div', { class: 'mudo' }, rot));
    tela.append(h('div', { class: 'dados' }, dado('Peso atual', L.formatarCarga(d.atual)), dado('Desde o início', lista.length > 1 ? L.formatarVariacao(d.variacao) : '—')));
  }
  const data = campoData(L.dataLocal(), 'data-peso'); data.setAttribute('aria-label', 'Data do peso');
  const kg = h('select', { id: 'kg-peso', class: 'sel-fino', 'aria-label': 'Peso em kg' }, L.opcoesPeso(lista.length ? lista[lista.length - 1].kg : 70).map((v) => h('option', { value: String(v) }, `${L.numeroParaCampo(v)}\u00a0kg`)));
  kg.value = String(lista.length ? lista[lista.length - 1].kg : 70);
  const erro = h('div', { class: 'erro', role: 'alert' });
  tela.append(h('h2', {}, 'Registrar peso'), h('label', { for: 'data-peso' }, 'Data'), data, h('label', { for: 'kg-peso' }, 'Peso'), kg, erro,
    h('button', { class: 'grande', id: 'registrar-peso', style: 'margin-top:14px', onclick: () => {
      try { estado.peso = L.registrarPeso(estado.peso || [], { data: data.value, kg: kg.value }); salvar(); avisar('Peso registrado.'); redesenhar(); } catch (e) { erro.textContent = e.message; }
    } }, 'Registrar peso'));
  if (lista.length) {
    tela.append(h('h2', {}, 'Registros'));
    [...lista].reverse().forEach((p) => tela.append(h('div', { class: 'card linha' }, h('div', { class: 'cresce' }, dataBonita(p.data)), h('b', {}, L.formatarCarga(p.kg)),
      h('button', { class: 'sec perigo mini', 'aria-label': `Apagar o peso de ${L.dataCompleta(p.data)}`, onclick: async () => {
        if (!(await confirmarFolha('Apagar este peso?', `O registro de ${L.dataCompleta(p.data)} (${L.formatarCarga(p.kg)}) sai do app.`, 'Apagar', true))) return;
        estado.peso = L.removerPeso(estado.peso, p.id); salvar(); redesenhar(); } }, ico('lixo')))));
  }
}
