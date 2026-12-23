// Preferências de conforto: ficam só neste aparelho, numa chave separada. Não fazem parte dos treinos, da ficha nem do backup.
export const CHAVE_CONFORTO = 'meutreino:conforto';
export const TEMAS = [['escuro', 'Escuro'], ['claro', 'Claro'], ['auto', 'Igual ao celular'], ['horario', 'Claro de dia']];
/** Tema por horário: claro da primeira hora até a última, sem incluir a última. */
export const DIA_CLARO = [6, 18];
/** Cor de destaque: no escuro, clara com texto preto em cima; no claro, escura com texto branco. A primeira é a do app. */
export const CORES = [['laranja', 'Laranja', '#F79443', '#B0520C'], ['azul', 'Azul', '#6FB1FF', '#1B5AAE'], ['verde', 'Verde', '#5FD08A', '#1B6E3E'], ['rosa', 'Rosa', '#FF8FB8', '#AD2860'], ['roxo', 'Roxo', '#B79BFF', '#6440BF'], ['dourado', 'Dourado', '#F0C64A', '#7A5A00']];
export const corDoTema = (cor, tema) => (CORES.find(([v]) => v === cor) || CORES[0])[tema === 'claro' ? 3 : 2];
/** "#F79443" → "247 148 67", como o CSS usa nos tons transparentes. */
export const tripla = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');
/** Tamanho do texto: multiplica o tamanho que o celular já usa. */
export const LETRAS = [['normal', 'Normal', 1], ['grande', 'Grande', 1.12], ['maior', 'Maior', 1.25]];
export const fatorDaLetra = (v) => (LETRAS.find(([x]) => x === v) || LETRAS[0])[2];
export const SONS = [['bipe', 'Bipe'], ['duplo', 'Dois bipes'], ['sino', 'Sino']];
export const VOLUMES = [['normal', 'Normal', 0.15], ['baixo', 'Baixo', 0.05], ['alto', 'Alto', 0.4]];
export const CONTAGEM = [['nao', 'Só no fim'], ['sim', 'Contar 3, 2, 1']];
/** Notas de cada som: [frequência, começo (s), duração (s), tipo de onda]. */
export const notasDoSom = (som) => ({ duplo: [[880, 0, 0.16, 'sine'], [880, 0.24, 0.16, 'sine']], sino: [[1047, 0, 0.9, 'triangle'], [1568, 0.02, 0.7, 'sine']] }[som] || [[880, 0, 0.3, 'sine']]);
export const ganhoDoVolume = (v) => (VOLUMES.find(([x]) => x === v) || VOLUMES[0])[2];
/** Menos movimento: as telas trocam sem deslizar. (Quem já pediu isso no celular continua atendido pelo próprio celular.) */
export const MOVIMENTO = [['normal', 'Normal'], ['menos', 'Menos movimento']];
/** Prancha: segundos para se posicionar entre tocar em Iniciar e o tempo começar. */
export const PREPARO = [['0', 'Na hora'], ['5', '5 segundos'], ['10', '10 segundos']];
/** Sair da tela do treino com séries marcadas: perguntar antes ou sair direto (as marcas ficam guardadas nos dois casos). */
export const SAIDA = [['perguntar', 'Perguntar antes'], ['direto', 'Sair direto']];
/** Campos e valores aceitos; o primeiro é o padrão (o app como sempre foi). */
const CAMPOS = { tema: TEMAS.map(([v]) => v), cor: CORES.map(([v]) => v), letra: LETRAS.map(([v]) => v), som: SONS.map(([v]) => v), volume: VOLUMES.map(([v]) => v), contagem: CONTAGEM.map(([v]) => v), movimento: MOVIMENTO.map(([v]) => v), preparo: PREPARO.map(([v]) => v), saida: SAIDA.map(([v]) => v) };

/** Lê as preferências guardadas; valor estranho ou ausente vira o padrão. */
export function lerConforto(texto) {
  let o = null; try { o = JSON.parse(texto); } catch { /* vazio ou ilegível */ }
  return Object.fromEntries(Object.entries(CAMPOS).map(([k, vs]) => [k, vs.includes(o?.[k]) ? o[k] : vs[0]]));
}
/** O tema que vale agora: 'claro' ou 'escuro'. */
export const temaEfetivo = (tema, celularClaro, hora = new Date().getHours()) => (tema === 'claro' || (tema === 'auto' && celularClaro) || (tema === 'horario' && hora >= DIA_CLARO[0] && hora < DIA_CLARO[1]) ? 'claro' : 'escuro');

/** Contraste entre duas cores #RRGGBB (1 a 21), pela regra de acessibilidade. */
export function contraste(a, b) {
  const l = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
}
