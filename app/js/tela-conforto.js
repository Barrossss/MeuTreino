// Telas do MeuTreino: aparência e conforto (#/aparencia). As preferências não mexem nos treinos.
import { CONTAGEM, CORES, DIA_CLARO, LETRAS, MOVIMENTO, PREPARO, SAIDA, SONS, TEMAS, VOLUMES, corDoTema } from './conforto.js';
import { audio, bip, conforto, estado, h, ico, mudarConforto, redesenhar, tela } from './app.js';

/** Um grupo de opções em pílulas: toca e já vale. */
function opcoes(titulo, campo, lista, explica = null) {
  return [h('h2', { class: 'mais-sec' }, titulo), h('div', { class: 'card' }, h('div', { class: 'pilulas quebra', role: 'group', 'aria-label': titulo }, lista.map(([v, t]) =>
    h('button', { type: 'button', class: 'pilula' + (conforto[campo] === v ? ' sel' : ''), 'data-opcao': `${campo}:${v}`, 'aria-pressed': String(conforto[campo] === v), onclick: () => { mudarConforto(campo, v); redesenhar(); } }, t))), explica ? h('div', { class: 'mudo', style: 'margin-top:8px' }, explica) : null)];
}
export function telaAparencia() {
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/mais' }, ico('voltar'), 'Mais')), h('h1', {}, 'Aparência e conforto'), h('p', { class: 'sub' }, 'Vale só neste aparelho. Não muda os seus treinos.'),
    ...opcoes('Tema', 'tema', TEMAS, `Claro de dia: claro das ${DIA_CLARO[0]}h às ${DIA_CLARO[1]}h e escuro à noite.`),
    ...opcoes('Cor de destaque', 'cor', CORES.map(([v, t]) => [v, [h('i', { class: 'amostra-cor', style: `background:${corDoTema(v, document.documentElement.dataset.tema)}`, 'aria-hidden': 'true' }), t]])),
    ...opcoes('Tamanho do texto', 'letra', LETRAS, 'Se você já aumentou a letra no celular, o app soma os dois.'),
    ...opcoes('Movimento das telas', 'movimento', MOVIMENTO, 'Tira os deslizes e efeitos ao trocar de tela. As animações dos exercícios continuam.'),
    ...opcoes('Começo da prancha', 'preparo', PREPARO, 'Tempo para se posicionar depois de tocar em Iniciar. Um bipe avisa quando começa.'),
    ...opcoes('Sair no meio do treino', 'saida', SAIDA, 'As séries marcadas ficam guardadas nos dois casos.'),
    ...opcoes('Som do fim do descanso', 'som', SONS), ...opcoes('Volume', 'volume', VOLUMES), ...opcoes('Fim do descanso', 'contagem', CONTAGEM, estado.config.som ? null : 'O som está desligado em Mais.'),
    h('button', { class: 'sec grande', id: 'ouvir-som', onclick: () => { audio(); bip(); } }, 'Ouvir'));
}
