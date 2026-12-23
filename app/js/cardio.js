// Sprint 28 (0.28.0): cardio. Lógica pura, sem tela e sem importar o resto do app.
// Campo opcional do estado: `cardio: [{ id, data, tipo, min, km? }]`, em lista própria. NUNCA entra em `historico`: não conta em volume,
// recordes, músculos, força, conquistas, meta da semana, "há quantos dias" nem em dias treinados.
export const TIPOS_CARDIO = [['esteira', 'Esteira'], ['bicicleta', 'Bicicleta'], ['eliptico', 'Elíptico'], ['escada', 'Escada'], ['caminhada', 'Caminhada'], ['outro', 'Outro']];
export const MIN_MAX = 600, KM_MAX = 200;
const ehTipo = (t) => TIPOS_CARDIO.some(([id]) => id === t);
export const nomeCardio = (tipo) => (TIPOS_CARDIO.find(([id]) => id === tipo) || TIPOS_CARDIO[TIPOS_CARDIO.length - 1])[1];
/**
 * Animação do tipo (id em app/animacoes, `cardio-<tipo>`) ou '' se não há. `disponiveis` é a lista de dados/cardio.json: o app só pede o que existe.
 * A ficha masculina usa a de masc/ quando há; senão a padrão. "outro" nunca tem.
 */
export function animDoCardio(tipo, ficha, disponiveis = []) {
  if (!ehTipo(tipo) || tipo === 'outro') return '';
  const id = 'cardio-' + tipo;
  if (ficha === 'masculina' && disponiveis.includes('masc/' + id)) return 'masc/' + id;
  return disponiveis.includes(id) ? id : '';
}

const dia = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Math.round(Date.UTC(a, m - 1, d) / 86400000); };
const isoDe = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const dataReal = (t) => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t) && t >= '2000-01-01' && Number.isFinite(dia(t)) && isoDe(dia(t)) === t;
const novoIdCardio = () => 'c-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

/** Minutos: inteiro de 1 a 600 (texto ou número); inválido vira null. */
export function lerMinutos(v) {
  const t = String(v ?? '').trim();
  const n = /^\d{1,4}$/.test(t) ? Number(t) : NaN;
  return n >= 1 && n <= MIN_MAX ? n : null;
}
/** Distância em km, opcional, de 0 a 200, com vírgula ou ponto: número, undefined (em branco) ou null (inválida). */
export function lerKm(v) {
  const t = String(v ?? '').trim().replace(/\s*km$/i, '');
  if (!t) return undefined;
  const n = /^\d{1,3}([.,]\d{1,2})?$/.test(t) ? Number(t.replace(',', '.')) : NaN;
  return n >= 0 && n <= KM_MAX ? n : null;
}

const limpo = (c) => {
  if (!c || !dataReal(c.data)) return null;
  const min = lerMinutos(c.min), km = lerKm(c.km);
  if (min === null) return null;
  return { id: typeof c.id === 'string' && c.id ? c.id : novoIdCardio(), data: c.data, tipo: ehTipo(c.tipo) ? c.tipo : 'outro', min, ...(typeof km === 'number' ? { km } : {}) };
};
/** Só os registros válidos (item estranho é ignorado), sem id repetido, do mais recente para o mais antigo (no mesmo dia, a ordem de antes). */
export function normalizarCardio(lista) {
  const vistos = new Set(), saida = [];
  for (const item of Array.isArray(lista) ? lista : []) {
    const c = limpo(item);
    if (c && !vistos.has(c.id)) { vistos.add(c.id); saida.push(c); }
  }
  return saida.sort((a, b) => b.data.localeCompare(a.data));
}

/** Grava um registro: novo, ou no lugar do que tem `id`. `hoje` (AAAA-MM-DD) recusa data no futuro. Lança Error em português. */
export function salvarCardio(lista, { data, tipo, min, km }, hoje, id = null) {
  if (!dataReal(data)) throw new Error('Escolha uma data válida.');
  if (data > hoje) throw new Error('A data não pode ser no futuro.');
  if (!ehTipo(tipo)) throw new Error('Escolha o tipo de cardio.');
  const m = lerMinutos(min), d = lerKm(km);
  if (m === null) throw new Error(`Minutos: de 1 a ${MIN_MAX}, sem vírgula.`);
  if (d === null) throw new Error(`Distância: de 0 a ${KM_MAX} km, por exemplo 3,5.`);
  const novo = { id: id || novoIdCardio(), data, tipo, min: m, ...(d !== undefined ? { km: d } : {}) };
  return normalizarCardio([novo, ...normalizarCardio(lista).filter((c) => c.id !== novo.id)]);
}
export const removerCardio = (lista, id) => normalizarCardio(lista).filter((c) => c.id !== id);
/** Para juntar backups: os de fora que faltam aqui (pelo id). Do repetido fica o daqui. */
export function juntarCardio(aqui, outro) {
  const a = normalizarCardio(aqui), ids = new Set(a.map((c) => c.id)), novos = normalizarCardio(outro).filter((c) => !ids.has(c.id));
  return { cardio: normalizarCardio([...a, ...novos]), novos: novos.length };
}

/** "30 min" ou "30 min · 3,5 km". */
export const textoCardio = (c) => [`${c.min}\u00a0min`, typeof c.km === 'number' ? `${String(c.km).replace('.', ',')}\u00a0km` : null].filter(Boolean).join(' · ');

/** As últimas n semanas (segunda a domingo), da mais antiga para a atual: [{ ini, fim, min, vezes, km, atual }]. */
export function cardioPorSemana(lista, hojeIso, n = 12) {
  const hoje = dia(hojeIso), seg = hoje - ((((hoje + 3) % 7) + 7) % 7), todos = normalizarCardio(lista);
  return Array.from({ length: n }, (_, i) => {
    const a = seg - (n - 1 - i) * 7, ini = isoDe(a), fim = isoDe(a + 6), da = todos.filter((c) => c.data >= ini && c.data <= fim);
    return { ini, fim, min: da.reduce((t, c) => t + c.min, 0), vezes: da.length, km: Math.round(da.reduce((t, c) => t + (c.km || 0), 0) * 100) / 100, atual: i === n - 1 };
  });
}
