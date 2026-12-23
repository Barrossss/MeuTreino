// Telas do MeuTreino: instalar o app e ajuda. Usa a base que fica em app.js (estado, desenho, navegação).
import * as AJ from './ajuda.js';
import * as L from './logica.js';
import { estado, gravarLS, h, ico, lerLS, redesenhar, tela } from './app.js';
import { fecharFolha, montarFolha } from './tela-mais.js';

// ---------- Instalar e ajuda (Sprint 27) ----------
export const CHAVE_INSTALAR = 'meutreino:instalar-dispensado';
let conviteInstalar = null; // Android: o navegador oferece instalar e a gente guarda o convite para o botão
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); conviteInstalar = e; }); // sem redesenhar: o convite chega a qualquer momento e apagaria o que a pessoa está digitando; "Ver como" olha na hora do toque
window.addEventListener('appinstalled', () => { conviteInstalar = null; document.getElementById('cartao-instalar')?.remove(); });
const jeitoDeInstalar = (semDispensa = false) => AJ.comoInstalar({ ua: navigator.userAgent, toques: navigator.maxTouchPoints || 0, instalado: navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, temConvite: !!conviteInstalar, dispensadoEm: semDispensa ? null : lerLS(CHAVE_INSTALAR), hoje: L.dataLocal() });
/** Cartão em Hoje para quem usa pelo navegador do celular. Instalado ou no computador: nada. */
export function cartaoInstalar() {
  if (!jeitoDeInstalar()) return null;
  return h('div', { class: 'lembrete cartao-backup', id: 'cartao-instalar', role: 'status' }, h('div', { class: 'cresce' }, h('b', {}, 'Instale o app'), h('div', { class: 'mudo' }, 'Para não perder seus treinos.')),
    h('button', { class: 'sec mini', id: 'instalar-como', onclick: abrirInstalar }, 'Ver como'),
    h('button', { class: 'sec mini so-ico', 'aria-label': 'Dispensar por 7 dias', onclick: () => { gravarLS(CHAVE_INSTALAR, L.dataLocal()); redesenhar(); } }, ico('fechar')));
}
async function abrirInstalar() {
  const jeito = jeitoDeInstalar(true);
  if (jeito === 'android' && conviteInstalar) { const c = conviteInstalar; conviteInstalar = null; await c.prompt(); redesenhar(); return; }
  montarFolha('Instalar o app', [h('p', {}, AJ.MOTIVO_INSTALAR), h('ol', { class: 'passos' }, (AJ.PASSOS_INSTALAR[jeito] || AJ.PASSOS_INSTALAR.ios).map((p) => h('li', {}, p))),
    estado.historico.length ? h('p', { class: 'mudo' }, 'Você já tem treinos aqui no navegador. Salve um backup em Mais antes e, no app instalado, toque em "Já usava o app? Restaurar um backup".') : null].filter(Boolean), h('button', { class: 'grande', onclick: fecharFolha }, 'Entendi'));
}
export function telaAjuda() {
  const lista = h('div', { id: 'lista-ajuda' });
  const pintar = (q) => { const s = AJ.buscarAjuda(q); lista.replaceChildren(...(s.length ? s.flatMap((x) => [h('h2', {}, x.titulo), h('div', { class: 'card' }, x.itens.map(([p, r]) => h('details', { class: 'por-serie ajuda-item', ...(q.trim() ? { open: true } : {}) }, h('summary', {}, h('span', { class: 'cresce' }, p), ico('seta')), h('p', { class: 'mudo' }, r))))]) : [h('div', { class: 'vazio' }, 'Nada encontrado. Tente outra palavra.')])); };
  pintar('');
  tela.append(h('div', { class: 'topo' }, h('a', { class: 'btn sec mini', href: '#/mais' }, ico('voltar'), 'Mais')), h('h1', {}, 'Ajuda'),
    h('input', { id: 'busca-ajuda', type: 'search', autocomplete: 'off', placeholder: 'Buscar', 'aria-label': 'Buscar na ajuda', oninput: (e) => pintar(e.target.value) }), lista,
    jeitoDeInstalar(true) ? h('button', { class: 'sec grande', style: 'margin-top:14px', onclick: abrirInstalar }, 'Como instalar o app') : null);
}
