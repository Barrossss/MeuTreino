// Página de antes e depois da 0.33.0 (gerar.mjs itens-033).
const T = 'Testado no computador. Falta o iPhone.';
export const PASTA = 'ferramentas/saida/novidades-033', SAIDA = 'docs/novidades-0.33.html', CHAVE = 'meutreino-novidades-033';
export const INTRO = (n) => `<p><b>A 0.32.0 já está no ar</b>, publicada em 24/12/2026 (com tudo da 0.29.0 à 0.32.0). <b>A 0.33.0 ainda não</b>: tem ${n} melhoria de conforto e espera a sua resposta.</p>`;
export const GRUPOS = { '0.33.0': ['0.33.0: aviso esquecido', 'Ainda não está no ar. Foi feita em cima da 0.32.0.'] };
export const ITENS = [
  { nome: 'Aviso de descanso esquecido some sozinho', muda: 'Se "Hora da próxima série!" ficar na tela por 5 minutos sem ninguém tocar, ele fecha sozinho. As séries e o treino não mudam.', onde: 'Fim do descanso', versao: '0.33.0', grupo: '0.33.0', commit: 'afdf954', testado: T, antes: null, depois: [] },
];
