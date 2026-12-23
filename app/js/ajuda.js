// Sprint 27 (0.26.0): instalar o app e ajuda dentro dele. Lógica pura e textos; quem desenha é o app.js.
import { diaNum } from './logica.js';

export const DIAS_DISPENSA_INSTALAR = 7;
/**
 * O app está aberto no navegador, sem instalar? Diz que instrução mostrar: 'ios' (compartilhar → Adicionar à Tela de Início), 'ios-outro'
 * (navegador de dentro de outro app: abrir no Safari), 'android' (há botão de instalar do navegador), 'android-menu', ou null (instalado, computador ou dispensado).
 */
export function comoInstalar({ ua = '', toques = 0, instalado = false, temConvite = false, dispensadoEm = null, hoje }) {
  if (instalado) return null;
  if (dispensadoEm && /^\d{4}-\d{2}-\d{2}$/.test(dispensadoEm) && diaNum(hoje) - diaNum(dispensadoEm) < DIAS_DISPENSA_INSTALAR) return null;
  if (/iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && toques > 1)) return /Instagram|FBAN|FBAV|Line\/|TikTok|musical_ly|GSA\//.test(ua) || !/Safari\//.test(ua) ? 'ios-outro' : 'ios';
  if (/Android/.test(ua)) return temConvite ? 'android' : 'android-menu';
  return null;
}
export const PASSOS_INSTALAR = {
  ios: ['Toque em Compartilhar, o quadrado com a seta para cima.', 'Role e toque em "Adicionar à Tela de Início".', 'Toque em "Adicionar". Depois, abra sempre pelo ícone novo.'],
  'ios-outro': ['Este navegador é de dentro de outro app e não instala.', 'Abra o menu dele e escolha "Abrir no Safari".', 'No Safari: Compartilhar, "Adicionar à Tela de Início".'],
  'android-menu': ['Toque no menu do navegador, os três pontinhos.', 'Escolha "Instalar app" ou "Adicionar à tela inicial".', 'Depois, abra sempre pelo ícone novo.'],
};
export const MOTIVO_INSTALAR = 'Pelo navegador, o celular pode apagar os seus treinos se você ficar uns dias sem abrir. Instalado, eles ficam guardados e o app abre sem internet.';

/** Ajuda: assuntos com perguntas e respostas curtas. */
export const AJUDA = [
  { titulo: 'Durante o treino', itens: [
    ['Como marco uma série?', 'Escolha a carga e toque no número da série ao terminar. O descanso começa sozinho.'],
    ['Como vejo o descanso de longe?', 'Toque no relógio do descanso: ele ocupa a tela inteira. "Diminuir" volta ao normal.'],
    ['Quero ir para outro exercício.', 'Toque no número no alto da tela do exercício, como "1/6", e escolha na lista.'],
    ['Como mudo o descanso de um exercício?', 'Na tela do exercício, use − e + ao lado do descanso: 15 segundos por toque. Fica guardado na ficha.'],
    ['Preciso de tempo para me posicionar na prancha.', 'Em Mais, Aparência e conforto, escolha 5 ou 10 segundos em "Começo da prancha". Um bipe avisa quando o tempo começa.'],
    ['O app pergunta toda vez que saio do treino.', 'Em Mais, Aparência e conforto, escolha "Sair direto". As séries marcadas ficam guardadas.'],
    ['Fiz menos repetições. Onde corrijo?', 'Toque na linha acima dos números, a que mostra carga × repetições, e ajuste cada série. Dá para fazer durante o descanso.'],
    ['O que é o treino guiado?', 'O app mostra uma série por vez, conta o descanso na tela e diz o que vem a seguir. Fica na tela do dia.'],
    ['O aparelho está ocupado. E agora?', 'Na tela do dia, o botão de setas troca o exercício só hoje; os do mesmo músculo vêm primeiro. No guiado, "Fazer depois" deixa para o fim.'],
    ['Como registro esteira ou bicicleta?', 'No resumo do fim do treino ou em Progresso, toque em "+ Cardio". Não conta como treino na meta nem no volume.'],
    ['Quero fazer um exercício a mais.', 'No fim da tela do dia, toque em "+ Exercício só hoje". A ficha não muda.'],
    ['Para que servem as séries com A?', 'São de aquecimento. Não contam em volume nem em recorde.'],
  ] },
  { titulo: 'Fichas', itens: [
    ['Como mudo a minha ficha?', 'Em Fichas, toque no treino. Dá para arrastar, editar, excluir e adicionar da Biblioteca.'],
    ['Não sei montar uma ficha.', 'Em Fichas, "Montar uma ficha" arruma os exercícios pelos dias que você treina. Se você tem professor, mostre a ele.'],
    ['Como mando a minha ficha para alguém?', '"Compartilhar ficha" gera um link, um QR code ou um texto. Não leva suas cargas nem o histórico.'],
    ['Como faço dois exercícios juntos?', 'Ao editar o primeiro, ligue "Fazer junto com o próximo". Eles viram A1 e A2.'],
    ['Quero um lembrete nos dias de treino.', '"Pôr no calendário do celular", em Fichas, cria os lembretes no Calendário.'],
  ] },
  { titulo: 'Progresso', itens: [
    ['O que é volume?', 'A carga vezes as repetições, somando todas as séries. Mostra o quanto você trabalhou.'],
    ['O que é força estimada?', 'A carga que você levantaria uma única vez, calculada pela sua melhor série. É uma estimativa, não é para testar.'],
    ['Esqueci de marcar um treino.', 'Em Progresso, "+ Adicionar treino passado".'],
    ['Vou viajar. Perco a sequência?', 'Não. Em Mais, toque em "Marcar férias". As semanas da pausa não quebram a sequência e a meta fica em pausa.'],
    ['Marquei errado num treino antigo.', 'Toque nele no Histórico e em "Editar treino".'],
    ['Como defino uma meta de carga?', 'Em Evolução, toque no exercício e em "Definir meta de carga".'],
  ] },
  { titulo: 'Seus dados', itens: [
    ['Onde ficam os meus treinos?', 'Só neste aparelho. Nada vai para a internet.'],
    ['Como não perco nada?', 'Salve um backup em Mais de vez em quando e guarde no iCloud Drive. O app também faz uma cópia por dia, mas ela fica no próprio aparelho.'],
    ['Troquei de celular.', 'No antigo, "Salvar backup". No novo, instale o app e toque em "Já usava o app? Restaurar um backup".'],
    ['Apaguei algo sem querer.', 'Toque em "Desfazer" no aviso. Se já sumiu, veja "Ver cópias automáticas", em Mais.'],
    ['Preciso reinstalar para atualizar?', 'Não. Toque na faixa "Nova versão disponível". Apagar o app apaga os seus dados.'],
  ] },
];
const semAcento = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Assuntos com as perguntas em que todas as palavras da busca aparecem (na pergunta ou na resposta). Vazio = tudo. */
export function buscarAjuda(busca, lista = AJUDA) {
  const p = semAcento(busca).split(/\s+/).filter(Boolean);
  return lista.map((s) => ({ ...s, itens: s.itens.filter(([q, r]) => p.every((x) => semAcento(q + ' ' + r).includes(x))) })).filter((s) => s.itens.length);
}
