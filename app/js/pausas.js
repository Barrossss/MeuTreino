// Sprint 28 (0.28.0): férias (pausa). Lógica pura, sem tela e sem importar o resto do app.
// Campo opcional do estado: `pausas: [{ ini, fim }]` (AAAA-MM-DD; fim null = sem data de volta). O primeiro e o último dia entram na pausa.
// Regra da sequência: semana com algum dia de pausa que não bateu a meta é neutra (não quebra nem soma); a que bateu, soma normal.
const dia = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Math.round(Date.UTC(a, m - 1, d) / 86400000); };
const isoDe = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const dataReal = (t) => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t) && t >= '2000-01-01' && Number.isFinite(dia(t)) && isoDe(dia(t)) === t;
const escrita = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Só os períodos válidos (item estranho é ignorado), em ordem; os que se sobrepõem viram um só. */
export function normalizarPausas(lista) {
  const validas = (Array.isArray(lista) ? lista : [])
    .filter((p) => p && dataReal(p.ini) && (p.fim === null || (dataReal(p.fim) && p.fim >= p.ini)))
    .map((p) => ({ ini: p.ini, fim: p.fim }))
    .sort((a, b) => a.ini.localeCompare(b.ini));
  const saida = [];
  for (const p of validas) {
    const u = saida[saida.length - 1];
    if (u && (u.fim === null || p.ini <= u.fim)) u.fim = u.fim === null || p.fim === null ? null : p.fim > u.fim ? p.fim : u.fim;
    else saida.push(p);
  }
  return saida;
}

/** A pausa que inclui o dia, ou null. */
export const pausaEm = (pausas, data) => normalizarPausas(pausas).find((p) => p.ini <= data && (p.fim === null || data <= p.fim)) || null;

/** A semana (segunda a domingo) que começa no dia número `seg` tem algum dia de pausa? */
export function semanaTemPausa(pausas, seg) {
  if (!pausas?.length) return false;
  const ini = isoDe(seg), fim = isoDe(seg + 6);
  return pausas.some((p) => p.ini <= fim && (p.fim === null || p.fim >= ini));
}
/** Todas as semanas entre as segundas `a` e `b` (sem contar as duas) têm pausa? Então uma sequência passa de `a` para `b`. */
export function soPausaEntre(pausas, a, b) {
  for (let s = a + 7; s < b; s += 7) if (!semanaTemPausa(pausas, s)) return false;
  return true;
}

/** Grava uma pausa: nova, ou no lugar da que começa em `antiga`. Lança Error em português. */
export function salvarPausa(pausas, { ini, fim }, antiga = null) {
  const f = fim || null;
  if (!dataReal(ini)) throw new Error('Escolha o dia em que a pausa começa.');
  if (f !== null && !dataReal(f)) throw new Error('Escolha uma data válida.');
  if (f !== null && f < ini) throw new Error('O último dia não pode ser antes do começo.');
  return normalizarPausas([...normalizarPausas(pausas).filter((p) => p.ini !== antiga), { ini, fim: f }]);
}
export const removerPausa = (pausas, ini) => normalizarPausas(pausas).filter((p) => p.ini !== ini);
/** "Voltar agora": a pausa de hoje termina ontem; se começou hoje, some. */
export function encerrarPausa(pausas, hojeIso) {
  const p = pausaEm(pausas, hojeIso);
  if (!p) return normalizarPausas(pausas);
  const resto = removerPausa(pausas, p.ini);
  return p.ini === hojeIso ? resto : normalizarPausas([...resto, { ini: p.ini, fim: isoDe(dia(hojeIso) - 1) }]);
}
/** Para juntar backups. A mesma pausa (mesmo começo) encerrada de um lado e aberta do outro vale encerrada, para ninguém voltar à pausa sem querer. */
export function unirPausas(aqui, outro) {
  const todas = [...normalizarPausas(aqui), ...normalizarPausas(outro)];
  const encerradas = new Set(todas.filter((p) => p.fim !== null).map((p) => p.ini));
  return normalizarPausas(todas.filter((p) => !(p.fim === null && encerradas.has(p.ini))));
}

/** "Em pausa até 10/01" ou "Em pausa". */
export const textoEmPausa = (p) => (p.fim ? `Em pausa até ${p.fim.slice(8)}/${p.fim.slice(5, 7)}` : 'Em pausa');
/** "01/12/2026 a 10/12/2026", "05/01/2027" (um dia só) ou "desde 01/12/2026". */
export const textoPeriodo = (p) => (p.fim === null ? `desde ${escrita(p.ini)}` : p.fim === p.ini ? escrita(p.ini) : `${escrita(p.ini)} a ${escrita(p.fim)}`);
