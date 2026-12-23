// Sprint 26 (0.25.0): treinos no calendário do celular. Gera um arquivo .ics (padrão de calendário) com um evento por semana para cada dia
// de treino. Sem servidor e sem conta: a pessoa abre o arquivo e o próprio celular avisa. Lógica pura, sem tela.
import { DIAS, descricaoSeries, dataLocal } from './logica.js';
import { minutosPrevistos } from './treino.js';

const SIGLAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const doisDigitos = (n) => String(n).padStart(2, '0');
/** Horários do seletor: 05:00 a 22:30, de meia em meia hora. */
export const HORARIOS = Array.from({ length: 36 }, (_, i) => `${doisDigitos(5 + Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`);
export const AVISOS = [[0, 'Na hora'], [15, '15 min antes'], [30, '30 min antes'], [60, '1 hora antes']];

/** Texto dentro do .ics: barra, vírgula, ponto e vírgula e quebra de linha precisam de escape. */
export const escaparIcs = (t) => String(t ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Linhas de no máximo 75 bytes (regra do formato); a continuação começa com espaço. Não corta letra acentuada no meio. */
export function dobrarLinha(linha) {
  const bytes = (c) => new TextEncoder().encode(c).length, partes = []; let atual = '', n = 0;
  for (const c of linha) { const b = bytes(c); if (n + b > (partes.length ? 74 : 75)) { partes.push(atual); atual = ''; n = 0; } atual += c; n += b; }
  return [...partes, atual].join('\r\n ');
}
const instante = (d) => `${d.getFullYear()}${doisDigitos(d.getMonth() + 1)}${doisDigitos(d.getDate())}T${doisDigitos(d.getHours())}${doisDigitos(d.getMinutes())}00`;

/**
 * O arquivo .ics com os treinos da semana: um evento que se repete toda semana por dia com treino, no horário local (sem fuso: vale o do celular).
 * O identificador é fixo por dia da semana: importar de novo depois de mudar a ficha atualiza o evento em vez de duplicar (nos calendários que seguem o padrão).
 * op: { hora: 'HH:MM', aviso: minutos antes }. Só leva o nome do dia e os exercícios; nada de carga, histórico ou nome da pessoa. Sem treino na semana: null.
 */
export function gerarIcs({ treinos, semana, historico = [] }, { hora = '18:00', aviso = 30 } = {}, agora = new Date()) {
  const [h, min] = hora.split(':').map(Number), eventos = [];
  semana.forEach((id, dia) => {
    const t = id && treinos.find((x) => x.id === id);
    if (!t) return;
    const ini = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), h, min); ini.setDate(ini.getDate() + ((dia - ini.getDay() + 7) % 7)); if (ini <= agora) ini.setDate(ini.getDate() + 7);
    const fim = new Date(ini.getTime() + (minutosPrevistos(t, historico) || 60) * 60000);
    eventos.push(['BEGIN:VEVENT', `UID:treino-${SIGLAS[dia].toLowerCase()}@meutreino`, `DTSTAMP:${agora.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${instante(ini)}`, `DTEND:${instante(fim)}`, `RRULE:FREQ=WEEKLY;BYDAY=${SIGLAS[dia]}`,
      `SUMMARY:${escaparIcs(`Treino: ${t.nome}${t.descricao ? ` (${t.descricao})` : ''}`)}`, `DESCRIPTION:${escaparIcs(t.exercicios.map((e) => `${e.nome}: ${descricaoSeries(e)}`).join('\n').replace(/\u00a0/g, ' '))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escaparIcs(`Hora do treino: ${t.nome}`)}`, `TRIGGER:${aviso ? `-PT${aviso}M` : 'PT0M'}`, 'END:VALARM', 'END:VEVENT']);
  });
  if (!eventos.length) return null;
  return [...['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MeuTreino//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'], ...eventos.flat(), 'END:VCALENDAR'].map(dobrarLinha).join('\r\n') + '\r\n';
}
/** "Segunda, Quinta": dias com treino na semana, para mostrar antes de gerar. */
export const diasComTreino = (semana, treinos) => [1, 2, 3, 4, 5, 6, 0].filter((d) => treinos.some((t) => t.id === semana[d])).map((d) => DIAS[d]).join(', ');
export const nomeArquivoIcs = (hoje = dataLocal()) => `meutreino-calendario-${hoje}.ics`;
