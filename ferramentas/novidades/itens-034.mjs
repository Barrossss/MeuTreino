// Página de antes e depois da 0.34.0 (gerar.mjs itens-034).
const T = 'Testado no computador. Falta o iPhone.', v = (commit) => ({ versao: '0.34.0', grupo: '0.34.0', commit, testado: T });
export const PASTA = 'ferramentas/saida/novidades-034', SAIDA = 'docs/novidades-0.34.html', CHAVE = 'meutreino-novidades-034';
export const INTRO = (n) => `<p><b>A 0.33.0 já está no ar</b>, publicada em 24/12/2026. <b>A 0.34.0 ainda não</b>: tem ${n} melhorias de conforto e espera a sua resposta.</p>`;
export const GRUPOS = { '0.34.0': ['0.34.0: menos passos no fim do treino', 'Ainda não está no ar. Foi feita em cima da 0.33.0.'] };
export const ITENS = [
  { nome: 'Concluir no último exercício', muda: 'Com tudo feito, o botão principal do último exercício conclui o treino ali mesmo. Antes ele levava à tela do dia.', onde: 'Tela do exercício', ...v('3039c79'), antes: 'acabou-fim', depois: ['acabou-fim'] },
  { nome: 'Treino de ontem não concluído', muda: 'Se você marcou séries e esqueceu de concluir, a tela inicial avisa no dia seguinte e conclui com um toque. O treino fica registrado no dia em que foi feito.', onde: 'Tela inicial', ...v('3ff87d8'), antes: 'ontem', depois: ['ontem'] },
  { nome: 'Correções de segurança', muda: 'As 4 correções da auditoria: backup com número de séries absurdo fica entre 1 e 20; texto começando com "-" não vira fórmula na planilha; o app não apaga a memória guardada de outros sites no mesmo endereço (como o do casamento); a página só aceita código do próprio app. Não muda nada na tela.', onde: 'Por dentro do app', ...v('4841a52'), antes: null, depois: [] },
];
