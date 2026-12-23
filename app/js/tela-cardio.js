// Telas do MeuTreino: cardio (a folha de registrar e editar e o cartão). Usa a base que fica em app.js (estado, desenho, navegação).
import * as CA from './cardio.js';
import * as L from './logica.js';
import { avisar, avisarDesfazer, dataBonita, estado, h, ico, salvar } from './app.js';
import { miniaturaAnim } from './tela-fichas.js';
import { confirmarFolha, fecharFolha, montarFolha } from './tela-mais.js';

// animações de cardio que existem (dados/cardio.json, lido na abertura)
let animacoes = [];
export function definirAnimCardio(v) { animacoes = Array.isArray(v) ? v : []; }
const animDe = (tipo) => CA.animDoCardio(tipo, estado.config.ficha, animacoes);
/** As da ficha em uso, para o app deixar guardadas e funcionarem sem internet. */
export const animacoesDoCardio = () => [...new Set(CA.TIPOS_CARDIO.map(([t]) => animDe(t)).filter(Boolean))];

function gravar(lista) { if (lista.length) estado.cardio = lista; else delete estado.cardio; salvar(); }

/** Folha de cardio: novo (c = null, na `data` dada) ou editar `c`. `aoMudar` redesenha quem chamou. */
export function abrirCardio(c, { data = L.dataLocal(), aoMudar }) {
  const tipo = h('select', { id: 'cardio-tipo', 'aria-label': 'Tipo de cardio' }, CA.TIPOS_CARDIO.map(([id, nome]) => h('option', { value: id }, nome)));
  tipo.value = c?.tipo || CA.normalizarCardio(estado.cardio)[0]?.tipo || 'esteira'; // começa no último tipo usado
  const min = h('input', { id: 'cardio-min', inputmode: 'numeric', autocomplete: 'off', value: c ? String(c.min) : '', placeholder: 'ex.: 30', 'aria-label': 'Minutos' });
  const km = h('input', { id: 'cardio-km', inputmode: 'decimal', autocomplete: 'off', value: typeof c?.km === 'number' ? L.numeroParaCampo(c.km) : '', placeholder: 'opcional', 'aria-label': 'Distância em km' });
  const quando = h('input', { type: 'date', id: 'cardio-data', value: c?.data || data, min: '2000-01-01', max: L.dataLocal(), 'aria-label': 'Data do cardio', class: 'campo-data' });
  const erro = h('div', { class: 'erro', role: 'alert' });
  // a animação do tipo escolhido; sem arquivo (ou "Outro"), o quadro não aparece
  const quadro = h('div', { class: 'anim cardio-anim' });
  const mostrar = () => {
    const a = animDe(tipo.value); quadro.hidden = !a;
    quadro.replaceChildren(...(a ? [h('img', { src: `animacoes/${a}.webp`, alt: `Animação: ${CA.nomeCardio(tipo.value)}`, onerror: () => { quadro.hidden = true; } })] : []));
  };
  tipo.addEventListener('change', mostrar); mostrar();
  montarFolha(c ? 'Editar cardio' : 'Registrar cardio', [
    quadro,
    h('label', { for: 'cardio-tipo' }, 'Tipo'), tipo,
    h('div', { class: 'cardio-campos' }, h('div', {}, h('label', { for: 'cardio-min' }, 'Minutos'), min), h('div', {}, h('label', { for: 'cardio-km' }, 'Distância (km)'), km)),
    h('label', { for: 'cardio-data' }, 'Data'), quando, erro,
    c ? h('button', { class: 'perigo grande', type: 'button', id: 'apagar-cardio', style: 'margin-top:16px', onclick: () => apagarCardio(c, aoMudar) }, ico('lixo'), 'Apagar cardio') : null],
  h('button', { class: 'grande', id: 'salvar-cardio', onclick: () => {
    let nova;
    try { nova = CA.salvarCardio(estado.cardio, { data: quando.value, tipo: tipo.value, min: min.value, km: km.value }, L.dataLocal(), c?.id); } catch (e) { erro.textContent = e.message; return; }
    fecharFolha(); gravar(nova); aoMudar(); avisar(c ? 'Cardio salvo.' : 'Cardio registrado.');
  } }, 'Salvar'));
}

/** Apaga como um treino: pergunta antes e dá para desfazer. */
async function apagarCardio(c, aoMudar) {
  if (!(await confirmarFolha('Apagar este cardio?', `${CA.nomeCardio(c.tipo)} de ${L.dataCompleta(c.data)} sai do histórico e das análises.`, 'Apagar', true))) return;
  gravar(CA.removerCardio(estado.cardio, c.id)); aoMudar();
  avisarDesfazer('Cardio apagado.', () => { if (!estado.cardio?.some((x) => x.id === c.id)) estado.cardio = CA.normalizarCardio([c, ...(estado.cardio || [])]); });
}

/** Cartão de um cardio: tocar edita. Tem aparência própria (ícone e etiqueta), para não se confundir com um treino. */
export function cartaoCardio(c, aoMudar, comData = true) {
  const detalhe = [CA.textoCardio(c), comData ? dataBonita(c.data) : null].filter(Boolean).join(' · ');
  return h('div', { class: 'card cardio-item' }, h('div', { class: 'linha' },
    h('button', { class: 'cardio-abrir cresce', type: 'button', 'aria-label': `Editar cardio: ${CA.nomeCardio(c.tipo)}, ${detalhe}`, onclick: () => abrirCardio(c, { aoMudar }) },
      animDe(c.tipo) ? miniaturaAnim(animDe(c.tipo)) : h('span', { class: 'cardio-ico' }, ico('cardio')),
      h('span', { class: 'cresce' }, h('span', { class: 'etiqueta' }, 'Cardio'), h('b', { class: 'nome' }, CA.nomeCardio(c.tipo)), h('span', { class: 'mudo' }, detalhe))),
    h('button', { class: 'sec perigo mini', type: 'button', 'aria-label': `Excluir cardio: ${CA.nomeCardio(c.tipo)}`, onclick: () => apagarCardio(c, aoMudar) }, ico('lixo'))));
}

/** No resumo recém-concluído: o cardio daquele dia e o botão de registrar. Atualiza só este pedaço (não refaz a comemoração). */
export function blocoCardioResumo(data) {
  const aoMudar = () => document.querySelector('#cardio-resumo')?.replaceWith(blocoCardioResumo(data));
  return h('div', { id: 'cardio-resumo' },
    CA.normalizarCardio(estado.cardio).filter((c) => c.data === data).map((c) => cartaoCardio(c, aoMudar, false)),
    h('button', { class: 'sec grande', type: 'button', id: 'registrar-cardio', onclick: () => abrirCardio(null, { data, aoMudar }) }, '+ Cardio'));
}
