// Lógica pura do MeuTreino (sem DOM, sem armazenamento). Testada em testes/.
// Esquema 2 (0.12.0): exercício ganha aquecimento, tipo (repetições ou tempo), tempo e supersérie; a sessão ganha aquec, tempos e trocas;
// a configuração ganha umaMao. Dados do esquema 1 (0.7.1 a 0.11.1) abrem pela migração (migrar) com valores padrão, sem perder nada.
export const VERSAO_ESQUEMA = 2;
export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const DESCANSO_PADRAO = 60;
export const MAX_AQUECIMENTO = 3;
export const TEMPO_PADRAO = 30;

/** Preferências do app. som: bipe e vibração ao fim do descanso. telaAcesa: manter a tela acesa durante o treino. umaMao: botões principais na metade de baixo. */
export const CONFIG_PADRAO = { som: true, telaAcesa: true, luzMovimento: false, umaMao: false };

export function novoId(prefixo = 'id') {
  return prefixo + '-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

/** Data local no formato AAAA-MM-DD. */
export function dataLocal(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Lê um número escrito à brasileira ou à americana: "42,5", "42.5", "1.250,5", "20 kg".
 * Vírgula ou ponto único = decimal; se tiver os dois, o último é o decimal. Vazio ou inválido vira null.
 */
export function lerNumeroBR(texto) {
  if (texto === null || texto === undefined) return null;
  if (typeof texto === 'number') return Number.isFinite(texto) && texto >= 0 ? texto : null;
  const m = String(texto).replace(/\s/g, '').match(/\d[\d.,]*/);
  if (!m) return null;
  let t = m[0].replace(/[.,]+$/, '');
  const ult = Math.max(t.lastIndexOf(','), t.lastIndexOf('.'));
  if (ult >= 0) {
    const inteiro = t.slice(0, ult).replace(/[.,]/g, ''), dec = t.slice(ult + 1);
    t = inteiro + '.' + dec;
  }
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

/** Converte "20", "22,5", "22.5", "20 kg" em número; vazio ou inválido vira null. */
export function lerCarga(texto) { return lerNumeroBR(texto); }

/** Número em pt-BR para texto ou campo: 42.5 vira "42,5"; até 2 casas; null vira "". */
export function numeroParaCampo(n) {
  if (n === null || n === undefined || n === '' || !Number.isFinite(Number(n))) return '';
  return String(Math.round(Number(n) * 100) / 100).replace('.', ',');
}

export function formatarCarga(n) {
  if (n === null || n === undefined || n === '') return '—';
  const t = numeroParaCampo(n);
  return t === '' ? '—' : t + '\u00a0kg';
}

export function estadoVazio() {
  // nome: obrigatório. null = ainda não informado (o app bloqueia até a pessoa preencher).
  return { versao: VERSAO_ESQUEMA, nome: null, config: { ...CONFIG_PADRAO }, treinos: [], semana: [null, null, null, null, null, null, null], historico: [], sessao: null };
}

/** Monta o estado inicial a partir do JSON da ficha inicial. */
export function estadoDaFichaInicial(ficha) {
  const est = estadoVazio();
  est.treinos = (ficha.treinos || []).map((t) => ({
    id: t.id,
    nome: t.nome,
    descricao: t.descricao || '',
    exercicios: (t.exercicios || []).map((e) => normalizarExercicio({ ...e, id: e.id || (e.anim ? t.id + '-' + e.anim : novoId('ex')) })),
  }));
  const sem = ficha.semana || {};
  est.semana = DIAS.map((_, i) => sem[i] ?? sem[String(i)] ?? null);
  return est;
}

/** Limpa o nome digitado: espaços sobrando saem e o tamanho é limitado. */
export function limparNome(texto) {
  return String(texto ?? '').replace(/\s+/g, ' ').trim().slice(0, 30);
}

/** Nome aceito: limpo e não vazio; texto vazio ou só com espaços vira null (recusado). */
export function nomeValido(texto) {
  const n = limparNome(texto);
  return n || null;
}

/** Frase de saudação da página inicial (o nome é obrigatório). */
export function saudacao(nome) {
  return `Olá, ${limparNome(nome)},`;
}

/** Id do treino recomendado para a data (regra da semana cadastrada) ou null no descanso. */
export function recomendadoId(estado, data = new Date()) {
  return treinoDoDia(estado, data)?.id ?? null;
}

/** dia da semana (0=Dom..6=Sáb) -> treino ou null (descanso). */
export function treinoDoDia(estado, data = new Date()) {
  const id = estado.semana[data.getDay()];
  if (!id) return null;
  return estado.treinos.find((t) => t.id === id) || null;
}

export function acharTreino(estado, id) {
  return estado.treinos.find((t) => t.id === id) || null;
}

// ---------- Exercício (esquema 2) ----------
/** Exercício com todos os campos do esquema 2 e valores padrão. Serve para a ficha inicial, backups, links de ficha e dados antigos. */
export function normalizarExercicio(e) {
  const tempo = e.tipo === 'tempo';
  const alvo = Number.isFinite(Number(e.tempo)) && Number(e.tempo) >= 1 ? Math.min(3600, Math.round(Number(e.tempo))) : TEMPO_PADRAO;
  const aq = parseInt(e.aquecimento, 10);
  return {
    id: e.id, nome: e.nome, series: e.series ?? 3, reps: typeof e.reps === 'string' ? e.reps : String(e.reps ?? ''),
    carga: lerCarga(e.carga), descanso: Number.isFinite(e.descanso) ? e.descanso : DESCANSO_PADRAO, anim: typeof e.anim === 'string' ? e.anim : '',
    ...(typeof e.nota === 'string' && e.nota.trim() ? { nota: e.nota.trim().slice(0, 140) } : {}),
    aquecimento: aq >= 0 ? Math.min(MAX_AQUECIMENTO, aq) : 0,
    tipo: tempo ? 'tempo' : 'reps', tempo: tempo ? alvo : null,
    superserie: e.superserie === true,
  };
}
export const ehTempo = (e) => e?.tipo === 'tempo';

/** "3 × 10-12" ou, nos exercícios por tempo, "3 × 30 s". */
export function descricaoSeries(e) {
  return ehTempo(e) ? `${e.series} × ${e.tempo ?? TEMPO_PADRAO} s` : `${e.series} × ${e.reps}`;
}

// ---------- Supersérie ----------
// Um exercício com superserie=true é feito junto com o PRÓXIMO. Só pares: o segundo de um par nunca começa outro, e o último não tem par.
/** Corrige as marcas de supersérie da lista (último sem par, par dentro de par). Devolve a mesma lista se já está certa. */
export function normalizarSuperseries(lista) {
  let mudou = false, anteriorAbriu = false;
  const nova = lista.map((e, i) => {
    const vale = e.superserie === true && i < lista.length - 1 && !anteriorAbriu;
    anteriorAbriu = vale;
    if ((e.superserie === true) === vale) return e;
    mudou = true;
    return { ...e, superserie: vale };
  });
  return mudou ? nova : lista;
}

/** Pares de posições [i, i+1] das superséries da lista. */
export function paresSuperserie(lista) {
  const pares = [], ok = normalizarSuperseries(lista);
  ok.forEach((e, i) => { if (e.superserie) pares.push([i, i + 1]); });
  return pares;
}

/** Rótulo de cada exercício que está em supersérie: id → "A1", "A2", "B1"... */
export function rotulosSuperserie(lista) {
  const mapa = new Map();
  paresSuperserie(lista).forEach(([a, b], k) => {
    const letra = String.fromCharCode(65 + (k % 26));
    mapa.set(lista[a].id, letra + '1'); mapa.set(lista[b].id, letra + '2');
  });
  return mapa;
}

/** O par [primeiro, segundo] (os exercícios) a que o exercício pertence, ou null. */
export function parDaSuperserie(lista, exId) {
  for (const [a, b] of paresSuperserie(lista)) if (lista[a].id === exId || lista[b].id === exId) return [lista[a], lista[b]];
  return null;
}

/** Agrupa a lista para a tela do treino: { superserie: 'A' | null, itens: [{ ex, rotulo }] }. */
export function agruparTreino(lista) {
  const rot = rotulosSuperserie(lista), grupos = [];
  for (let i = 0; i < lista.length; i++) {
    const e = lista[i], r = rot.get(e.id);
    if (r && r.endsWith('1') && lista[i + 1]) {
      grupos.push({ superserie: r[0], itens: [{ ex: e, rotulo: r }, { ex: lista[i + 1], rotulo: rot.get(lista[i + 1].id) }] });
      i++;
    } else grupos.push({ superserie: null, itens: [{ ex: e, rotulo: null }] });
  }
  return grupos;
}

/** Pode marcar este exercício como "fazer junto com o próximo"? Precisa ter próximo e não ser o segundo de um par. */
export function podeJuntarComProximo(lista, exId) {
  const i = lista.findIndex((e) => e.id === exId);
  if (i < 0 || i >= lista.length - 1) return false;
  return !(i > 0 && normalizarSuperseries(lista)[i - 1].superserie);
}

/**
 * Depois de marcar uma série de trabalho do exercício exId: quanto descansar e para onde ir.
 * Sem supersérie: descansa o descanso do exercício se ainda sobra série nele. Em supersérie: A1 → A2 sem descanso;
 * depois de A2, um descanso só, o do SEGUNDO exercício, e volta para o primeiro (ou fica no segundo se o primeiro já acabou).
 * Devolve { descanso: segundos (0 = nenhum), ir: id do exercício para abrir, ou null }.
 */
export function passoDepoisDeMarcar(exercicios, sessao, exId) {
  const restam = (id) => (sessao.feitas[id] || []).some((x) => !x);
  const par = parDaSuperserie(exercicios, exId);
  if (!par) {
    const e = exercicios.find((x) => x.id === exId);
    return { descanso: e && restam(exId) ? e.descanso : 0, ir: null };
  }
  const [a, b] = par;
  if (exId === a.id && restam(b.id)) return { descanso: 0, ir: b.id };
  const proximo = restam(a.id) ? a.id : restam(b.id) ? b.id : null;
  return { descanso: proximo ? b.descanso : 0, ir: proximo && proximo !== exId ? proximo : null };
}

// ---------- Trocar exercício só hoje ----------
/** O dia com as trocas de hoje aplicadas (nome, animação, tipo, tempo e repetições do exercício feito de verdade). A ficha não muda. */
export function treinoEfetivo(treino, sessao) {
  const trocas = sessao?.trocas || {};
  if (!Object.keys(trocas).length) return treino;
  return { ...treino, exercicios: treino.exercicios.map((e) => {
    const t = trocas[e.id];
    if (!t) return e;
    const { nota: _n, ...base } = e;
    return { ...base, ...t, id: e.id, trocado: true, nomeDaFicha: e.nome };
  }) };
}

/** Exercício que entra no lugar: as opções da ficha do dia (menos ele mesmo) e as animações conhecidas. */
export function opcoesDeTroca(treino, exId) {
  const atual = treino.exercicios.find((e) => e.id === exId);
  const daFicha = treino.exercicios.filter((e) => e.id !== exId && e.nome !== atual?.nome);
  return { daFicha, animacoes: ANIMACOES.filter((a) => !(a.nome === atual?.nome)) };
}

/** Troca o exercício do lugar exId só neste treino. Só vale enquanto o lugar não tem séries marcadas. Devolve { sessao, trocou }. */
export function trocarExercicioHoje(sessao, exId, novo) {
  if (!sessao.feitas[exId] || sessao.feitas[exId].some(Boolean)) return { sessao, trocou: false };
  const tempo = novo.tipo === 'tempo';
  const troca = { nome: novo.nome, anim: novo.anim || '', tipo: tempo ? 'tempo' : 'reps', tempo: tempo ? (novo.tempo || TEMPO_PADRAO) : null,
    ...(typeof novo.reps === 'string' && novo.reps ? { reps: novo.reps } : {}) };
  return { trocou: true, sessao: { ...sessao, trocas: { ...(sessao.trocas || {}), [exId]: troca },
    cargas: { ...sessao.cargas, [exId]: lerCarga(novo.carga) },
    aquec: { ...(sessao.aquec || {}), [exId]: (sessao.aquec?.[exId] || []).map(() => false) },
    tempos: { ...(sessao.tempos || {}), [exId]: (sessao.tempos?.[exId] || sessao.feitas[exId]).map(() => null) } } };
}

/** Volta ao exercício da ficha naquele lugar (carga da ficha de volta). */
export function desfazerTrocaHoje(sessao, exId, exercicioDaFicha) {
  if (!sessao.trocas?.[exId] || sessao.feitas[exId]?.some(Boolean)) return sessao;
  const { [exId]: _x, ...resto } = sessao.trocas;
  return { ...sessao, trocas: resto, cargas: { ...sessao.cargas, [exId]: exercicioDaFicha?.carga ?? null } };
}

// ---------- Sessão ----------
const vazias = (n) => Array.from({ length: n }, () => false);
const nSeries = (e) => Math.max(1, parseInt(e.series, 10) || 1);
/** Acrescenta à sessão o espaço de um exercício (séries, aquecimento, tempos e carga). Não mexe no que já existe. */
export function sessaoComExercicio(sessao, e) {
  if (sessao.feitas[e.id]) return sessao;
  return { ...sessao, feitas: { ...sessao.feitas, [e.id]: vazias(nSeries(e)) }, cargas: { ...sessao.cargas, [e.id]: e.carga ?? null },
    aquec: { ...(sessao.aquec || {}), [e.id]: vazias(e.aquecimento || 0) }, tempos: { ...(sessao.tempos || {}), [e.id]: Array(nSeries(e)).fill(null) } };
}

/** Cria uma sessão de treino em andamento. */
export function iniciarSessao(treino, data = new Date()) {
  let s = { treinoId: treino.id, data: dataLocal(data), iniciadoEm: data.toISOString(), feitas: {}, cargas: {}, aquec: {}, tempos: {}, trocas: {} };
  for (const e of treino.exercicios) s = sessaoComExercicio(s, e);
  return s;
}

/** Só as séries de trabalho contam como "marcas" (o aquecimento não). */
export function sessaoTemMarcas(sessao) {
  return !!sessao && Object.values(sessao.feitas).some((arr) => arr.some(Boolean));
}

/** Alterna a série i do exercício; devolve nova sessão e se ficou marcada. tempoFeito (s) é guardado ao marcar um exercício por tempo. */
export function alternarSerie(sessao, exId, i, tempoFeito = null) {
  const arr = [...(sessao.feitas[exId] || [])];
  if (i < 0 || i >= arr.length) return { sessao, marcada: false };
  arr[i] = !arr[i];
  const tempos = [...(sessao.tempos?.[exId] || arr.map(() => null))];
  tempos[i] = arr[i] && Number.isFinite(tempoFeito) && tempoFeito >= 0 ? Math.round(tempoFeito) : null;
  return { sessao: { ...sessao, feitas: { ...sessao.feitas, [exId]: arr }, tempos: { ...(sessao.tempos || {}), [exId]: tempos } }, marcada: arr[i] };
}

/** Alterna a série de aquecimento i. Não entra em progresso, volume, recorde nem histórico. */
export function alternarAquecimento(sessao, exId, i) {
  const arr = [...(sessao.aquec?.[exId] || [])];
  if (i < 0 || i >= arr.length) return { sessao, marcada: false };
  arr[i] = !arr[i];
  return { sessao: { ...sessao, aquec: { ...(sessao.aquec || {}), [exId]: arr } }, marcada: arr[i] };
}

/** Tempo a guardar ao marcar uma série por tempo: o que o cronômetro contou (arredondado) ou, sem cronômetro, o tempo alvo. */
export function tempoDaSerie(decorrido, alvo) {
  return Number.isFinite(decorrido) && decorrido >= 1 ? Math.round(decorrido) : (alvo || TEMPO_PADRAO);
}

export function definirCarga(sessao, exId, valor) {
  return { ...sessao, cargas: { ...sessao.cargas, [exId]: lerCarga(valor) } };
}

/** Progresso do dia: só séries de trabalho (aquecimento fora). */
export function progresso(sessao) {
  let feitas = 0, total = 0;
  for (const arr of Object.values(sessao.feitas)) { total += arr.length; feitas += arr.filter(Boolean).length; }
  return { feitas, total };
}

/**
 * Conclui a sessão: grava no histórico (só exercícios com ao menos uma série feita)
 * e atualiza a carga da ficha com a última usada. Não altera o estado original.
 * O registro leva o exercício feito de verdade (troca de hoje) e não leva o aquecimento.
 */
export function concluirSessao(estado, agora = new Date()) {
  const sessao = estado.sessao;
  if (!sessao) throw new Error('Nenhum treino em andamento.');
  const treino = acharTreino(estado, sessao.treinoId);
  if (!treino) throw new Error('Treino não encontrado.');
  const feito = treinoEfetivo(treino, sessao);
  const exercicios = [];
  for (const e of feito.exercicios) {
    const marcas = sessao.feitas[e.id] || [];
    const feitas = marcas.filter(Boolean).length;
    if (!feitas) continue;
    const reg = {
      exId: e.id, nome: e.nome, anim: e.anim, seriesFeitas: feitas, seriesTotal: marcas.length,
      reps: e.reps, carga: sessao.cargas[e.id] ?? null,
    };
    if (ehTempo(e)) {
      const feitos = marcas.map((m, i) => (m ? sessao.tempos?.[e.id]?.[i] ?? e.tempo ?? TEMPO_PADRAO : null)).filter((x) => x !== null);
      reg.tipo = 'tempo'; reg.tempo = Math.max(0, ...feitos); reg.tempos = feitos;
    }
    if (e.trocado) reg.trocado = true;
    exercicios.push(reg);
  }
  const registro = {
    id: novoId('h'), data: sessao.data, iniciadoEm: sessao.iniciadoEm, concluidoEm: agora.toISOString(),
    treinoId: treino.id, treinoNome: treino.nome, exercicios,
  };
  const treinos = estado.treinos.map((t) => t.id !== treino.id ? t : {
    ...t, exercicios: t.exercicios.map((e) => {
      const c = sessao.cargas[e.id];
      if (sessao.trocas?.[e.id]) return e; // exercício trocado só hoje: a carga da ficha não muda
      return c !== null && c !== undefined && (sessao.feitas[e.id] || []).some(Boolean) ? { ...e, carga: c } : e;
    }),
  });
  return { ...estado, treinos, historico: [registro, ...estado.historico], sessao: null };
}

/** Valor medido do exercício no registro: segundos (tempo) ou carga em kg. null se não há. */
export function valorDoRegistro(e) {
  if (e.tipo === 'tempo') return typeof e.tempo === 'number' ? e.tempo : null;
  return e.carga ?? null;
}

/** Exercícios que já aparecem no histórico (por nome), com contagem de registros com carga (ou tempo). */
export function exerciciosNoHistorico(historico) {
  const mapa = new Map();
  for (const h of historico) for (const e of h.exercicios) {
    if (valorDoRegistro(e) === null) continue;
    mapa.set(e.nome, (mapa.get(e.nome) || 0) + 1);
  }
  return [...mapa.entries()].map(([nome, n]) => ({ nome, n })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
}

/** Evolução de um exercício: lista ordenada por data (mais antiga primeiro). `carga` guarda o valor medido (kg, ou segundos se tipo for 'tempo'). */
export function evolucao(historico, nome) {
  const pontos = [];
  let tipo = null;
  for (const h of historico) for (const e of h.exercicios) {
    const v = e.nome === nome ? valorDoRegistro(e) : null;
    if (v === null) continue;
    pontos.push({ data: h.data, concluidoEm: h.concluidoEm, carga: v });
    if (e.tipo === 'tempo') tipo = 'tempo';
  }
  pontos.sort((a, b) => (a.concluidoEm || a.data).localeCompare(b.concluidoEm || b.data));
  const maior = pontos.reduce((m, p) => Math.max(m, p.carga), 0);
  const primeiro = pontos[0]?.carga ?? null;
  const ultimo = pontos[pontos.length - 1]?.carga ?? null;
  return { pontos, maior, primeiro, ultimo, variacao: primeiro !== null ? +(ultimo - primeiro).toFixed(2) : null, ...(tipo ? { tipo } : {}) };
}

/** "45 s" para exercícios por tempo, "42,5 kg" para os outros. */
export function formatarValor(v, tipo) {
  if (v === null || v === undefined || v === '') return '—';
  return tipo === 'tempo' ? `${Math.round(v)} s` : formatarCarga(v);
}

// ---------- Backup ----------
export function exportar(estado, agora = new Date()) {
  const { sessao, ...resto } = estado;
  return JSON.stringify({ app: 'MeuTreino', exportadoEm: agora.toISOString(), ...resto, sessao }, null, 2);
}

const ehTexto = (v) => typeof v === 'string';

/** Migração do esquema: 1 (0.7.1 a 0.11.1) → 2. Só acrescenta o que falta (valores padrão); nada é apagado ou renomeado. */
export function migrar(o) {
  if (o.versao >= VERSAO_ESQUEMA) return o;
  return { ...o, versao: VERSAO_ESQUEMA, config: { ...(o.config || {}), umaMao: o.config?.umaMao === true } };
}

/** Sessão em andamento com os campos do esquema 2 (aquec, tempos, trocas). */
function normalizarSessao(s, treinos) {
  const t = treinos.find((x) => x.id === s.treinoId);
  const out = { treinoId: s.treinoId, data: s.data, iniciadoEm: s.iniciadoEm, feitas: s.feitas, cargas: s.cargas, aquec: {}, tempos: {}, trocas: {} };
  for (const e of t?.exercicios || []) {
    const n = Array.isArray(s.feitas[e.id]) ? s.feitas[e.id].length : 0;
    out.aquec[e.id] = Array.from({ length: e.aquecimento }, (_, i) => s.aquec?.[e.id]?.[i] === true);
    out.tempos[e.id] = Array.from({ length: n }, (_, i) => (typeof s.tempos?.[e.id]?.[i] === 'number' ? s.tempos[e.id][i] : null));
    const tr = s.trocas?.[e.id];
    if (tr && typeof tr.nome === 'string') out.trocas[e.id] = { nome: tr.nome, anim: typeof tr.anim === 'string' ? tr.anim : '', tipo: tr.tipo === 'tempo' ? 'tempo' : 'reps', tempo: tr.tipo === 'tempo' ? (tr.tempo || TEMPO_PADRAO) : null, ...(typeof tr.reps === 'string' ? { reps: tr.reps } : {}) };
  }
  return out;
}

/** Valida e devolve o estado; lança Error com mensagem em português se inválido. */
export function importar(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { throw new Error('O arquivo não é um backup válido (JSON ilegível).'); }
  if (!o || typeof o !== 'object' || o.app !== 'MeuTreino') throw new Error('Este arquivo não é um backup do MeuTreino.');
  if (typeof o.versao !== 'number' || o.versao > VERSAO_ESQUEMA) throw new Error('Backup de uma versão mais nova do app.');
  o = migrar(o);
  if (!Array.isArray(o.treinos) || !Array.isArray(o.historico) || !Array.isArray(o.semana) || o.semana.length !== 7)
    throw new Error('Backup incompleto: faltam treinos, semana ou histórico.');
  const ids = new Set();
  for (const t of o.treinos) {
    if (!t || !ehTexto(t.id) || !ehTexto(t.nome) || !Array.isArray(t.exercicios)) throw new Error('Backup com treino inválido.');
    ids.add(t.id);
    for (const e of t.exercicios) {
      if (!e || !ehTexto(e.id) || !ehTexto(e.nome)) throw new Error('Backup com exercício inválido.');
    }
  }
  for (const d of o.semana) if (d !== null && !ids.has(d)) throw new Error('Backup com dia da semana apontando para treino inexistente.');
  for (const h of o.historico) {
    if (!h || !ehTexto(h.data) || !Array.isArray(h.exercicios)) throw new Error('Backup com histórico inválido.');
  }
  const treinos = o.treinos.map((t) => ({
    id: t.id, nome: t.nome, descricao: ehTexto(t.descricao) ? t.descricao : '',
    ...(ehTexto(t.icone) ? { icone: t.icone } : {}),
    exercicios: normalizarSuperseries(t.exercicios.map(normalizarExercicio)),
  }));
  const sessao = o.sessao && ids.has(o.sessao.treinoId) && o.sessao.feitas && o.sessao.cargas ? normalizarSessao(o.sessao, treinos) : null;
  const nome = ehTexto(o.nome) ? nomeValido(o.nome) : null;
  const config = { som: o.config?.som !== false, telaAcesa: o.config?.telaAcesa !== false, luzMovimento: o.config?.luzMovimento === true, umaMao: o.config?.umaMao === true }; // chaves novas ausentes = padrão
  return { versao: VERSAO_ESQUEMA, nome, config, treinos, semana: o.semana, historico: o.historico, sessao };
}

// ---------- Edição de fichas ----------
export function mover(lista, i, delta) {
  const j = i + delta;
  if (j < 0 || j >= lista.length) return lista;
  const nova = [...lista];
  [nova[i], nova[j]] = [nova[j], nova[i]];
  return nova;
}

/** Só dá para apagar um dia se sobrar pelo menos um. */
export function podeExcluirTreino(estado) {
  return estado.treinos.length > 1;
}

/** Apaga o dia de treino. O histórico fica intacto (cada registro guarda o nome do treino). Não apaga o último dia. */
export function excluirTreino(estado, id) {
  if (!podeExcluirTreino(estado) || !acharTreino(estado, id)) return estado;
  return {
    ...estado,
    treinos: estado.treinos.filter((t) => t.id !== id),
    semana: estado.semana.map((d) => (d === id ? null : d)),
    sessao: estado.sessao && estado.sessao.treinoId === id ? null : estado.sessao,
  };
}

/** Tira o item da posição de e coloca na posição para (arrastar). Fora do intervalo: devolve a mesma lista. */
export function moverPara(lista, de, para) {
  if (!Number.isInteger(de) || !Number.isInteger(para) || de === para) return lista;
  if (de < 0 || de >= lista.length || para < 0 || para >= lista.length) return lista;
  const nova = [...lista];
  const [item] = nova.splice(de, 1);
  nova.splice(para, 0, item);
  return nova;
}

/** Cria um dia de treino vazio no fim da lista. Devolve { estado, treino }. */
export function criarTreino(estado) {
  const nomes = new Set(estado.treinos.map((t) => t.nome));
  let n = estado.treinos.length + 1;
  while (nomes.has(`Treino ${n}`)) n++;
  const treino = { id: novoId('t'), nome: `Treino ${n}`, descricao: '', exercicios: [] };
  return { estado: { ...estado, treinos: [...estado.treinos, treino] }, treino };
}

/** Duplica o dia: "Nome (cópia)" logo depois do original, com exercícios de ids novos. A semana e o histórico não mudam. */
export function duplicarTreino(estado, id) {
  const i = estado.treinos.findIndex((t) => t.id === id);
  if (i < 0) return { estado, treino: null };
  const o = estado.treinos[i];
  const treino = { ...o, id: novoId('t'), nome: `${o.nome} (cópia)`, exercicios: o.exercicios.map((e) => ({ ...e, id: novoId('ex') })) };
  const treinos = [...estado.treinos];
  treinos.splice(i + 1, 0, treino);
  return { estado: { ...estado, treinos }, treino };
}

/** Animações que existem em app/animacoes e em dados/como-fazer.json (mesmos ids). */
export const ANIMACOES = [
  ['abdominal-solo', 'Abdominal no solo'], ['abducao-maquina', 'Abdução na máquina'], ['afundo-halteres', 'Passada/afundo com halteres'],
  ['agachamento-smith', 'Agachamento no smith'], ['agachamento-sumo', 'Agachamento sumô com halter'], ['biceps-polia', 'Bíceps na polia com barra W'],
  ['cadeira-extensora', 'Cadeira extensora'], ['coice-maquina', 'Coice na máquina'], ['elevacao-frontal', 'Elevação frontal unilateral com halteres'],
  ['elevacao-lateral', 'Elevação lateral'], ['elevacao-pelvica', 'Elevação pélvica na máquina'], ['leg-press-45', 'Leg press 45°'],
  ['mesa-flexora', 'Mesa flexora'], ['panturrilha-em-pe', 'Panturrilha em pé'], ['panturrilha-sentada', 'Panturrilha sentada'],
  ['prancha', 'Prancha'], ['puxada-frontal', 'Puxada frontal aberta na máquina'], ['remada-baixa', 'Remada baixa (triângulo)'],
  ['stiff-barra', 'Stiff com barra'], ['supino-maquina', 'Supino na máquina'], ['triceps-polia', 'Tríceps na polia com barra W'],
].map(([id, nome]) => ({ id, nome }));

/** Descanso digitado: número inteiro de 1 a 1800 s; vazio vira o padrão; inválido vira null (recusado). */
export function lerDescanso(texto) {
  if (texto === null || texto === undefined || String(texto).trim() === '') return DESCANSO_PADRAO;
  const n = parseInt(String(texto).trim(), 10);
  return n >= 1 && n <= 1800 ? n : null;
}

// Rotas da aba Progresso: #/progresso, e as antigas #/historico e #/evolucao (abrem Progresso na opção certa).
export function rotaProgresso(segmento, lembrada = 'historico') {
  if (segmento === 'historico') return { progresso: true, opcao: 'historico' };
  if (segmento === 'evolucao') return { progresso: true, opcao: 'evolucao' };
  if (segmento === 'calendario') return { progresso: true, opcao: 'calendario' };
  if (segmento === 'recordes') return { progresso: true, opcao: 'evolucao' };
  if (segmento === 'progresso') return { progresso: true, opcao: ['evolucao', 'calendario'].includes(lembrada) ? lembrada : 'historico' };
  return { progresso: false, opcao: null };
}

// Rede de segurança do iOS 26 (standalone): com o estilo de barra translúcida, o WebView pode ficar mais curto que a tela
// (innerH < alturaTela) e a área do indicador de início já fica fora dele. Aí a nav não deve reservar o safeBottom de novo.
// Tudo medido em tempo de execução (sem números de aparelho). Devolve o padding inferior da nav, em px.
export function paddingInferiorNav({ standalone, alturaTela, innerH, safeTop, safeBottom }) {
  const encurtado = standalone && innerH < alturaTela - 20 && safeTop > 0;
  return encurtado ? 0 : safeBottom;
}

// ---------- Resumo do treino ----------
/** Repetições por série para o volume: o número de cima da faixa ("10-12" vira 12) ou o primeiro número. Sem número: 0. */
export function repsDeCima(reps) {
  const t = String(reps ?? '');
  const f = t.match(/^\s*(\d+)\s*[-–]\s*(\d+)/);
  if (f) return Math.max(+f[1], +f[2]);
  const n = t.match(/\d+/);
  return n ? +n[0] : 0;
}

/** Volume total de um registro: soma de carga × repetições feitas (séries feitas × reps de cima). Sem carga conta 0. */
export function volumeTotal(registro) {
  let v = 0;
  for (const e of registro.exercicios || []) {
    if (typeof e.carga !== 'number' || !(e.carga > 0)) continue;
    v += e.carga * (e.seriesFeitas || 0) * repsDeCima(e.reps);
  }
  return Math.round(v * 100) / 100;
}

/** Séries feitas e total de um registro. */
export function seriesDoRegistro(registro) {
  let feitas = 0, total = 0;
  for (const e of registro.exercicios || []) { feitas += e.seriesFeitas || 0; total += e.seriesTotal || 0; }
  return { feitas, total };
}

/** Duração em segundos (iniciadoEm até concluidoEm). Registros antigos, sem os dois campos, devolvem null. */
export function duracaoSegundos(registro) {
  const a = Date.parse(registro?.iniciadoEm), b = Date.parse(registro?.concluidoEm);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  return Math.round((b - a) / 1000);
}

/** "1 h 05 min", "42 min" ou "< 1 min"; null vira "—". */
export function formatarDuracao(seg) {
  if (seg === null || seg === undefined) return '—';
  const min = Math.floor(seg / 60);
  if (min < 1) return '< 1\u00a0min';
  if (min < 60) return `${min}\u00a0min`;
  return `${Math.floor(min / 60)}\u00a0h ${String(min % 60).padStart(2, '0')}\u00a0min`;
}

/** "12.340 kg" (milhar com ponto, como se lê no Brasil). */
export function formatarVolume(kg) {
  return String(Math.round(kg)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '\u00a0kg';
}

/**
 * Recordes do registro: exercícios (por nome) cuja carga foi maior que a maior carga anterior no histórico.
 * "Anterior" = registros mais antigos que este. Sem carga anterior não há recorde (a primeira vez só define a base).
 */
export function recordesDoDia(historico, registro) {
  const quando = (r) => r.concluidoEm || r.data;
  const antes = historico.filter((r) => r.id !== registro.id && quando(r) < quando(registro));
  const recordes = [];
  for (const e of registro.exercicios || []) {
    const v = valorDoRegistro(e);
    if (typeof v !== 'number' || !(v > 0)) continue;
    let maior = null;
    for (const r of antes) for (const x of r.exercicios || []) {
      const xv = x.nome === e.nome ? valorDoRegistro(x) : null;
      if (typeof xv === 'number' && (maior === null || xv > maior)) maior = xv;
    }
    if (maior !== null && v > maior) recordes.push({ nome: e.nome, carga: v, anterior: maior, ...(e.tipo === 'tempo' ? { tipo: 'tempo' } : {}) });
  }
  return recordes;
}

/** Ícone do cartão do dia: campo opcional `icone` da ficha ('perna' | 'braco' | 'halter') ou palpite pelo nome e descrição. */
export function iconeDoTreino(treino) {
  if (['perna', 'braco', 'halter'].includes(treino.icone)) return treino.icone;
  const txt = `${treino.nome} ${treino.descricao}`.toLowerCase();
  if (/perna|quadr[ií]ceps|gl[uú]teo|panturrilha|inferior|posterior/.test(txt)) return 'perna';
  if (/superior|bra[çc]o|b[ií]ceps|tr[ií]ceps|peito|costas|ombro|tronco/.test(txt)) return 'braco';
  return 'halter';
}

// ---------- Sprint 8: treino mais inteligente ----------
/** Última vez que o exercício (por nome, como o histórico e os recordes) apareceu no histórico, ou null. */
export function ultimaVez(historico, nome) {
  let melhor = null;
  for (const r of historico) for (const e of r.exercicios || []) {
    if (e.nome !== nome) continue;
    if (!melhor || (r.concluidoEm || r.data) > (melhor.quando)) melhor = { quando: r.concluidoEm || r.data, data: r.data, carga: typeof e.carga === 'number' ? e.carga : null, seriesFeitas: e.seriesFeitas || 0, seriesTotal: e.seriesTotal || 0, ...(e.tipo === 'tempo' ? { tipo: 'tempo', tempo: typeof e.tempo === 'number' ? e.tempo : null } : {}) };
  }
  if (!melhor) return null;
  const { quando, ...res } = melhor;
  return res;
}

/** Data curta dd/mm a partir de AAAA-MM-DD. */
export function dataCurta(iso) {
  const [, m, d] = String(iso).split('-');
  return `${d}/${m}`;
}

/** Sugestão de carga em kg inteiros: +1 kg se a última foi até 20 kg, +2 kg acima disso (45 vira 47; 42,5 vira 44), se todas as séries foram feitas com carga registrada e a atual ainda é menor. Senão null. */
export function sugestaoCarga(ultima, cargaAtual = null) {
  if (!ultima || typeof ultima.carga !== 'number' || !(ultima.carga > 0)) return null;
  if (!(ultima.seriesTotal > 0) || ultima.seriesFeitas < ultima.seriesTotal) return null;
  const s = Math.floor(ultima.carga + (ultima.carga <= 20 ? 1 : 2));
  if (typeof cargaAtual === 'number' && cargaAtual >= s) return null;
  return s;
}

/** mm:ss, ou h:mm:ss acima de 1 hora. */
export function formatarRelogio(seg) {
  const s = Math.max(0, Math.floor(seg)), p = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`;
}

// ---------- Sprint 9: progresso ----------
// Datas AAAA-MM-DD viram "número do dia" (UTC, sem fuso nem horário de verão) para somar e comparar.
export function diaNum(iso) {
  const [a, m, d] = String(iso).split('-').map(Number);
  return Math.round(Date.UTC(a, m - 1, d) / 86400000);
}
export function isoDeDiaNum(n) {
  const d = new Date(n * 86400000), p = (x) => String(x).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

/**
 * Escala do eixo Y: valores "redondos" (passos 1, 2, 2,5 ou 5 × 10^k) cobrindo min e max, com 3 ou 4 marcas.
 * Devolve { min, max, passo, ticks }.
 */
export function escalaGrafico(valores) {
  const v = valores.filter((x) => Number.isFinite(x));
  if (!v.length) return { min: 0, max: 30, passo: 10, ticks: [0, 10, 20, 30] };
  const vmin = Math.min(...v), vmax = Math.max(...v);
  const faixa = vmax - vmin || Math.max(vmax * 0.2, 2);
  const lista = [];
  for (let e = -1; e <= 5; e++) for (const b of [1, 2, 2.5, 5]) lista.push(b * 10 ** e);
  let res = null;
  for (const passo of lista) {
    if (vmin === vmax && passo < faixa / 3) continue; // valor único: espaço visível em volta do ponto
    let min = Math.floor(vmin / passo + 1e-9) * passo, max = Math.ceil(vmax / passo - 1e-9) * passo;
    if (vmin === vmax) { min = Math.max(0, min - passo); max = min + passo * 2; if (max < vmax) max += passo; }
    let n = Math.round((max - min) / passo) + 1;
    while (n < 3) { max += passo; n++; }
    if (n <= 4) { res = { min, max, passo, n }; break; }
  }
  const { min, max, passo, n } = res || { min: 0, max: vmax, passo: vmax, n: 2 };
  const ticks = Array.from({ length: n }, (_, i) => Math.round((min + i * passo) * 100) / 100);
  return { min: ticks[0], max: ticks[ticks.length - 1], passo, ticks };
}

/** Posição horizontal (0 a 1) de cada data no gráfico, proporcional ao tempo. Uma data só: 0,5. */
export function posicoesX(datas) {
  const n = datas.map(diaNum), a = Math.min(...n), b = Math.max(...n);
  return n.map((x) => (b === a ? 0.5 : (x - a) / (b - a)));
}

/** Rótulos do eixo X: no máximo `max` datas curtas (dd/mm) espalhadas no tempo. Cada item: { frac, texto }. */
export function rotulosEixoX(datas, max = 4) {
  if (!datas.length) return [];
  const n = datas.map(diaNum), a = Math.min(...n), b = Math.max(...n);
  if (a === b) return [{ frac: 0.5, texto: dataCurta(isoDeDiaNum(a)) }];
  const qtd = Math.max(2, Math.min(max, b - a + 1));
  return Array.from({ length: qtd }, (_, i) => {
    const frac = i / (qtd - 1);
    return { frac, texto: dataCurta(isoDeDiaNum(Math.round(a + (b - a) * frac))) };
  });
}

/** "5,5" sem a unidade, para o eixo (inteiros sem vírgula). */
export function numeroBR(n) { return numeroParaCampo(n); }

/** "+2,5 kg", "−1 kg" ou "0 kg". */
export function formatarVariacao(v, tipo = 'reps') {
  const un = tipo === 'tempo' ? '\u00a0s' : '\u00a0kg';
  if (v === null || v === undefined) return '—';
  if (v === 0) return '0' + un;
  return (v > 0 ? '+' : '−') + numeroBR(Math.abs(v)) + un;
}

/** Data completa dd/mm/aaaa a partir de AAAA-MM-DD. */
export function dataCompleta(iso) {
  const [a, m, d] = String(iso).split('-');
  return `${d}/${m}/${a}`;
}

/** Dados da tela do gráfico: pontos com x (0-1), escala, rótulos, recorde (primeiro ponto com a maior carga) e números de baixo. */
export function dadosGrafico(historico, nome) {
  const ev = evolucao(historico, nome);
  const pontos = ev.pontos;
  const escala = escalaGrafico(pontos.map((p) => p.carga));
  const xs = posicoesX(pontos.map((p) => p.data));
  let iRecorde = -1;
  pontos.forEach((p, i) => { if (iRecorde < 0 && p.carga === ev.maior) iRecorde = i; });
  return {
    pontos: pontos.map((p, i) => ({ ...p, x: xs[i], recorde: i === iRecorde && pontos.length > 1 })),
    escala, rotulos: rotulosEixoX(pontos.map((p) => p.data)),
    atual: ev.ultimo, recorde: iRecorde >= 0 ? { carga: ev.maior, data: pontos[iRecorde].data } : null, variacao: ev.variacao, ...(ev.tipo ? { tipo: ev.tipo } : {}),
  };
}

// ---------- Calendário, sequência e números do período ----------
const mod = (a, b) => ((a % b) + b) % b;
/** Dia da semana de 0 (domingo) a 6 (sábado) a partir do número do dia. */
const diaDaSemana = (n) => mod(n + 4, 7);
/** Número do dia da segunda-feira da semana (segunda a domingo) que contém o dia n. */
const segundaDe = (n) => n - mod(n + 3, 7);

/** Soma meses a (ano, mês 0-11): vira o ano sozinho. */
export function somarMes(ano, mes, delta) {
  const t = ano * 12 + mes + delta;
  return { ano: Math.floor(t / 12), mes: mod(t, 12) };
}

export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/**
 * Grade do mês, de domingo a sábado: lista de células (múltiplo de 7). Dia vazio = null.
 * Dia: { dia, iso, treinado, hoje }. `treinados` é um Set (ou lista) de datas AAAA-MM-DD.
 */
export function gradeMes(ano, mes, treinados, hojeIso) {
  const set = treinados instanceof Set ? treinados : new Set(treinados);
  const p = (n) => String(n).padStart(2, '0');
  const primeiro = Math.round(Date.UTC(ano, mes, 1) / 86400000);
  const total = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const celulas = Array(diaDaSemana(primeiro)).fill(null);
  for (let d = 1; d <= total; d++) {
    const iso = `${ano}-${p(mes + 1)}-${p(d)}`;
    celulas.push({ dia: d, iso, treinado: set.has(iso), hoje: iso === hojeIso });
  }
  while (celulas.length % 7) celulas.push(null);
  return celulas;
}

/** Pode avançar para o mês seguinte? Não passa do mês de hoje. */
export function podeAvancarMes(ano, mes, hojeIso) {
  const [a, m] = hojeIso.split('-').map(Number);
  return ano * 12 + mes < a * 12 + (m - 1);
}

/** Datas (sem repetição) em que houve treino. */
export function diasTreinados(historico) {
  return new Set(historico.map((r) => r.data));
}

/** Treino mais recente de um dia (por concluidoEm), ou null. */
export function treinoDoDiaNoHistorico(historico, iso) {
  let melhor = null;
  for (const r of historico) if (r.data === iso && (!melhor || (r.concluidoEm || '') > (melhor.concluidoEm || ''))) melhor = r;
  return melhor;
}

/**
 * Semanas seguidas com treino (semana = segunda a domingo; basta 1 treino).
 * A semana atual só conta se já tiver treino; sem treino nela, a conta parte da semana passada.
 */
export function sequenciaSemanas(historicoOuDatas, hojeIso) {
  const datas = [...historicoOuDatas].map((x) => (typeof x === 'string' ? x : x.data));
  const semanas = new Set(datas.map((d) => segundaDe(diaNum(d))));
  let seg = segundaDe(diaNum(hojeIso));
  if (!semanas.has(seg)) seg -= 7;
  let n = 0;
  while (semanas.has(seg)) { n++; seg -= 7; }
  return n;
}

/** Treinos, séries feitas e volume dos registros com data entre ini e fim (inclusive, AAAA-MM-DD). */
export function totaisDoPeriodo(historico, ini, fim) {
  let treinos = 0, series = 0, volume = 0;
  for (const r of historico) {
    if (r.data < ini || r.data > fim) continue;
    treinos++; series += seriesDoRegistro(r).feitas; volume += volumeTotal(r);
  }
  return { treinos, series, volume: Math.round(volume * 100) / 100 };
}

/**
 * Números de "Esta semana" e "Este mês" até hoje, comparados com o MESMO PONTO do período anterior:
 * semana = segunda até o mesmo dia da semana passada; mês = dia 1 até o mesmo dia do mês passado
 * (se esse dia não existe lá, vale o último dia do mês passado). Cada um: { treinos, series, volume, anterior, difTreinos }.
 */
export function numerosDoPeriodo(historico, hojeIso) {
  const n = diaNum(hojeIso), seg = segundaDe(n);
  const [a, m, d] = hojeIso.split('-').map(Number);
  const p = (x) => String(x).padStart(2, '0');
  const ant = somarMes(a, m - 1, -1);
  const diasAnt = new Date(Date.UTC(ant.ano, ant.mes + 1, 0)).getUTCDate();
  const montar = (ini, fim, iniAnt, fimAnt) => {
    const atual = totaisDoPeriodo(historico, ini, fim), anterior = totaisDoPeriodo(historico, iniAnt, fimAnt);
    return { ...atual, anterior, difTreinos: atual.treinos - anterior.treinos };
  };
  return {
    semana: montar(isoDeDiaNum(seg), hojeIso, isoDeDiaNum(seg - 7), isoDeDiaNum(n - 7)),
    mes: montar(`${a}-${p(m)}-01`, hojeIso, `${ant.ano}-${p(ant.mes + 1)}-01`, `${ant.ano}-${p(ant.mes + 1)}-${p(Math.min(d, diasAnt))}`),
  };
}

/** Texto da comparação, sem tom de cobrança: "+2 treinos vs semana passada", "igual à semana passada". */
export function textoComparacao(dif, periodo) {
  const ref = periodo === 'semana' ? 'sem. passada (até hoje)' : 'mês passado (até hoje)';
  if (dif === 0) return `igual ${periodo === 'semana' ? 'à' : 'ao'} ${ref}`;
  const abs = Math.abs(dif);
  return `${dif > 0 ? '+' : '−'}${abs} ${abs === 1 ? 'treino' : 'treinos'} vs ${ref}`;
}

/**
 * Recordes de carga ao longo do histórico, com o mesmo critério de recordesDoDia (maior que a maior anterior; a primeira vez não conta).
 * Um por exercício (o mais recente), do mais recente para o mais antigo. `limite` corta a lista.
 */
export function recordesRecentes(historico, limite = Infinity) {
  const quando = (r) => r.concluidoEm || r.data;
  const mais = new Map();
  for (const r of [...historico].sort((a, b) => quando(a).localeCompare(quando(b)))) {
    for (const x of recordesDoDia(historico, r)) mais.set(x.nome, { nome: x.nome, carga: x.carga, anterior: x.anterior, ...(x.tipo ? { tipo: x.tipo } : {}), data: r.data, quando: quando(r) });
  }
  return [...mais.values()].sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, limite).map(({ quando: _q, ...x }) => x);
}


// ---------- Sprint 11: confiança ----------
export const DIAS_LEMBRETE_BACKUP = 30;
const diasEntre = (a, b) => {
  const [a1, m1, d1] = a.split('-').map(Number), [a2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000);
};

/**
 * Lembrete de backup (Mais). ultimoBackup: AAAA-MM-DD ou null. Avisa se passou de 30 dias,
 * ou se nunca exportou e já existe histórico de treino. Sem histórico e sem backup, não incomoda.
 * Devolve { mostrar, motivo: 'antigo' | 'nunca' | null, dias }.
 */
export function lembreteBackup({ ultimoBackup, temHistorico, hoje = dataLocal() }) {
  const valido = typeof ultimoBackup === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ultimoBackup);
  if (!valido) return temHistorico ? { mostrar: true, motivo: 'nunca', dias: null } : { mostrar: false, motivo: null, dias: null };
  const dias = diasEntre(ultimoBackup, hoje);
  return dias > DIAS_LEMBRETE_BACKUP ? { mostrar: true, motivo: 'antigo', dias } : { mostrar: false, motivo: null, dias: Math.max(0, dias) };
}

/** Faixa de versão nova: só quando já há um service worker controlando a página E existe um novo esperando (nunca na 1ª instalação). */
export function mostrarAvisoVersao({ temControlador, temEsperando }) { return !!temControlador && !!temEsperando; }

/** Recarga por troca de service worker: só se a pessoa pediu e ainda não recarregamos (evita laço de recarga). */
export function deveRecarregar({ pediu, jaRecarregou }) { return !!pediu && !jaRecarregou; }

/** Pergunta antes de sair do treino (dia/exercício) para outra área com séries marcadas e treino não concluído. */
export function precisaConfirmarSaida(rotaAtual, rotaDestino, sessao) {
  const dentro = (r) => r === 'dia' || r === 'ex';
  return dentro(rotaAtual) && !dentro(rotaDestino) && sessaoTemMarcas(sessao);
}

// ---------- Cópia de segurança ao atualizar (0.11.1) ----------
// A cópia é o mesmo conteúdo do backup exportado, guardado à parte (só a última), com a versão de origem e a data.
export const FORMATO_COPIA = 1;

/** Monta o registro da cópia. dados = texto do backup (JSON) ou o estado; vira texto. */
export function montarCopia({ dados, versaoOrigem, agora = new Date(), motivo = null }) {
  return { formato: FORMATO_COPIA, versaoOrigem: String(versaoOrigem || 'anterior'), criadaEm: agora.toISOString(), conferida: false, ...(motivo ? { motivo } : {}),
    dados: typeof dados === 'string' ? dados : exportar(dados, agora) };
}

/** Lê o texto guardado da cópia. Devolve a cópia (com `estado` já validado pelo mesmo importador do backup) ou null se não presta. */
export function lerCopia(texto) {
  if (typeof texto !== 'string' || !texto) return null;
  try {
    const c = JSON.parse(texto);
    if (!c || c.formato !== FORMATO_COPIA || typeof c.dados !== 'string' || typeof c.criadaEm !== 'string') return null;
    return { ...c, conferida: c.conferida === true, estado: importar(c.dados) };
  } catch { return null; }
}

/** Texto para guardar (sem o estado derivado). */
export function textoDaCopia(copia) {
  const { estado, ...resto } = copia;
  return JSON.stringify(resto);
}

/** Data AAAA-MM-DD (hora local) em que a cópia foi feita. */
export const dataDaCopia = (copia) => dataLocal(new Date(copia.criadaEm));

/**
 * Confere os dados carregados contra a cópia: esquema válido, fichas e histórico presentes
 * (histórico nunca menor que o da cópia) e o nome mantido. Devolve { ok, problemas: [...] }.
 */
export function conferirDados(estado, copia) {
  const problemas = [];
  const base = copia?.estado;
  if (!estado || typeof estado !== 'object') return { ok: false, problemas: ['dados ausentes'] };
  if (typeof estado.versao !== 'number' || estado.versao > VERSAO_ESQUEMA) problemas.push('esquema inválido');
  if (!Array.isArray(estado.treinos)) problemas.push('fichas ausentes');
  if (!Array.isArray(estado.historico)) problemas.push('histórico ausente');
  if (!Array.isArray(estado.semana) || estado.semana.length !== 7) problemas.push('semana inválida');
  if (!problemas.length && base) {
    if (estado.treinos.length < base.treinos.length) problemas.push('fichas a menos');
    if (base.treinos.length && !estado.treinos.some((t) => Array.isArray(t.exercicios) && t.exercicios.length)) problemas.push('fichas sem exercícios');
    if (estado.historico.length < base.historico.length) problemas.push('histórico a menos');
    if (base.nome && !estado.nome) problemas.push('nome perdido');
  }
  return { ok: problemas.length === 0, problemas };
}

/** Antes de carregar: precisa guardar uma cópia do que está salvo? Só se há dados, a versão mudou e não há cópia esperando conferência. */
export function precisaCopiarNaAbertura({ temDados, versaoGravada, versaoApp, copia }) {
  if (!temDados) return false;
  if (copia && !copia.conferida) return false; // a cópia feita ao tocar na faixa já está valendo
  return versaoGravada !== versaoApp;
}

/**
 * Depois de carregar: o que fazer. Entradas: copia (lerCopia ou null), estado (carregado ou null), erro (migração falhou).
 * Devolve { acao: 'nada' | 'ok' | 'restaurar' | 'preservar', motivo: 'atualizacao' | 'abertura' | null, problemas }.
 * - restaurar: volta a cópia (a atualização deu problema, ou os dados não abriram).
 * - preservar: dados ilegíveis e sem cópia: não sobrescrever; guardar o original à parte e avisar.
 */
export function decidirPosCarga({ copia, estado, erro }) {
  const pendente = !!copia && !copia.conferida;
  if (erro || !estado) return copia ? { acao: 'restaurar', motivo: pendente ? 'atualizacao' : 'abertura', problemas: ['erro ao abrir os dados'] } : { acao: 'preservar', motivo: 'abertura', problemas: ['erro ao abrir os dados'] };
  if (!pendente) return { acao: 'nada', motivo: null, problemas: [] };
  const c = conferirDados(estado, copia);
  return c.ok ? { acao: 'ok', motivo: 'atualizacao', problemas: [] } : { acao: 'restaurar', motivo: 'atualizacao', problemas: c.problemas };
}

// ---------- Carga por seletor nativo (0.11.1): opções de 0 a 300 kg, de 1 em 1 ----------
export const CARGA_MAX = 300;
/** Opções do seletor de carga: 0..300. Um valor salvo quebrado (42,5, de dado antigo) entra na posição certa, sem mudar o passo. */
export function opcoesCarga(atual = null, max = CARGA_MAX) {
  const v = Array.from({ length: max + 1 }, (_, i) => i);
  const a = typeof atual === 'number' && Number.isFinite(atual) && atual >= 0 ? Math.round(atual * 100) / 100 : null;
  if (a !== null && !v.includes(a)) { v.push(a); v.sort((x, y) => x - y); }
  return v;
}

// ---------- Luz que acompanha o movimento (0.11.1; 0.12.0: efeito maior, segundo brilho e pedido de permissão no toque) ----------
export const LUZ_MAX = 90; // deslocamento máximo do brilho principal, em px (visível no aparelho)
export const LUZ_BASE = { x: 0, y: 0, escala: 1, opacidade: 0.18, x2: 0, y2: 0, opacidade2: 0.1 };
const preso = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** Inclinação do aparelho (beta: frente/trás, gamma: esquerda/direita, em graus) para a posição das duas luzes. O telefone na mão fica perto de beta 45.
 *  A luz principal anda até `max` px; a segunda, menor, anda em sentido contrário (60%), para dar profundidade. */
export function luzDeInclinacao({ beta, gamma } = {}, max = LUZ_MAX) {
  const gx = preso(num(gamma), -45, 45) / 45, gy = preso(num(beta) - 45, -30, 30) / 30;
  const mag = Math.min(1, Math.hypot(gx, gy));
  return { x: gx * max, y: gy * max, escala: 1 + 0.2 * mag, opacidade: LUZ_BASE.opacidade + 0.14 * mag, x2: -gx * max * 0.6, y2: -gy * max * 0.6, opacidade2: LUZ_BASE.opacidade2 + 0.12 * mag };
}
/** Um passo de suavização (lerp) da luz atual em direção ao alvo; k de 0 a 1. Encosta no alvo quando a diferença é mínima. */
export function suavizarLuz(atual, alvo, k = 0.12) {
  const passo = (a, b) => (Math.abs(b - a) < 0.01 ? b : a + (b - a) * k);
  const r = {};
  for (const c of Object.keys(LUZ_BASE)) r[c] = passo(atual[c] ?? LUZ_BASE[c], alvo[c] ?? LUZ_BASE[c]);
  return r;
}
export const luzParada = (a, b) => Object.keys(LUZ_BASE).every((c) => (a[c] ?? LUZ_BASE[c]) === (b[c] ?? LUZ_BASE[c]));

/** Com a luz ligada, em Hoje: se depois de `esperaMs` nenhum evento do sensor chegou, vale pedir a permissão de novo no próximo toque (uma vez só). */
export function devePedirPermissaoNoToque({ querLuz, eventos, msDesdeLigada, jaPediu, esperaMs = 1000 }) {
  return !!querLuz && eventos === 0 && msDesdeLigada >= esperaMs && !jaPediu;
}
/** Texto de diagnóstico do sensor (Mais > Sobre, temporário): permissão, quantos eventos chegaram, últimos beta/gamma e "reduzir movimento". */
export function textoDiagnosticoSensor({ permissao, eventos, beta, gamma, reduzirMovimento, ligada }) {
  const n = (x) => (typeof x === 'number' && Number.isFinite(x) ? String(Math.round(x * 10) / 10).replace('.', ',') : '—');
  return `Sensor: luz ${ligada ? 'ligada' : 'desligada'} · permissão ${permissao || 'não pedida nesta abertura'} · eventos ${eventos || 0} · beta ${n(beta)} · gamma ${n(gamma)} · reduzir movimento ${reduzirMovimento ? 'sim' : 'não'}`;
}

// ---------- Ficha compartilhada por link (0.12.0) ----------
// Só a ficha (dias, exercícios e a semana): sem histórico, sem nome da pessoa, sem sessão, sem preferências.
export const FORMATO_FICHA = 1;
const MAX_TOKEN = 24000, MAX_JSON = 300000;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

/** Ficha do estado no formato curto do link: { app, v, t: [{ n, d, i?, e: [{ n, s, r, c?, p, a?, q?, k?, m?, j?, o? }] }], w: [índice do dia ou null × 7] }. */
export function fichaCompartilhavel(estado) {
  const t = estado.treinos.map((tr) => ({
    n: tr.nome, d: tr.descricao || '', ...(tr.icone ? { i: tr.icone } : {}),
    e: tr.exercicios.map((e) => ({
      n: e.nome, s: e.series, r: e.reps, ...(typeof e.carga === 'number' ? { c: e.carga } : {}), p: e.descanso,
      ...(e.anim ? { a: e.anim } : {}), ...(e.aquecimento ? { q: e.aquecimento } : {}),
      ...(e.tipo === 'tempo' ? { k: 't', m: e.tempo } : {}), ...(e.superserie ? { j: 1 } : {}), ...(e.nota ? { o: e.nota } : {}),
    })),
  }));
  const w = estado.semana.map((id) => { const i = estado.treinos.findIndex((x) => x.id === id); return i >= 0 ? i : null; });
  return { app: 'MeuTreino-ficha', v: FORMATO_FICHA, t, w };
}

/** Valida o objeto lido do link e devolve { treinos, semana } com ids novos. Lança Error em português se não presta. */
export function lerFichaCompartilhada(o) {
  if (!o || typeof o !== 'object' || o.app !== 'MeuTreino-ficha') throw new Error('Este link não é uma ficha do MeuTreino.');
  if (typeof o.v !== 'number' || o.v > FORMATO_FICHA) throw new Error('Esta ficha foi criada por uma versão mais nova do app. Atualize o MeuTreino e abra o link de novo.');
  if (!Array.isArray(o.t) || !o.t.length || o.t.length > 20) throw new Error('A ficha do link está vazia ou incompleta.');
  const txt = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const treinos = o.t.map((tr) => {
    if (!tr || typeof tr !== 'object' || !Array.isArray(tr.e) || tr.e.length > 60 || !txt(tr.n, 40)) throw new Error('A ficha do link tem um dia inválido.');
    const exercicios = normalizarSuperseries(tr.e.map((e) => {
      if (!e || typeof e !== 'object' || !txt(e.n, 60)) throw new Error('A ficha do link tem um exercício inválido.');
      const tempo = e.k === 't';
      return normalizarExercicio({ id: novoId('ex'), nome: txt(e.n, 60), series: clamp(parseInt(e.s, 10) || 3, 1, 20), reps: txt(e.r, 30) || '—',
        carga: typeof e.c === 'number' ? clamp(e.c, 0, CARGA_MAX) : null, descanso: clamp(Number.isFinite(e.p) ? Math.round(e.p) : DESCANSO_PADRAO, 1, 1800),
        anim: ANIMACOES.some((a) => a.id === e.a) ? e.a : '', aquecimento: clamp(parseInt(e.q, 10) || 0, 0, MAX_AQUECIMENTO),
        tipo: tempo ? 'tempo' : 'reps', tempo: tempo ? clamp(Math.round(Number(e.m)) || TEMPO_PADRAO, 1, 3600) : null, superserie: e.j === 1, nota: txt(e.o, 140) });
    }));
    return { id: novoId('t'), nome: txt(tr.n, 40), descricao: txt(tr.d, 80), ...(['perna', 'braco', 'halter'].includes(tr.i) ? { icone: tr.i } : {}), exercicios };
  });
  const w = Array.isArray(o.w) && o.w.length === 7 ? o.w : [null, null, null, null, null, null, null];
  return { treinos, semana: w.map((i) => (Number.isInteger(i) && treinos[i] ? treinos[i].id : null)) };
}

/** Resumo para a prévia: dias, exercícios e séries. */
export function resumoDaFicha(ficha) {
  return { dias: ficha.treinos.length, exercicios: ficha.treinos.reduce((n, t) => n + t.exercicios.length, 0) };
}

/** Aplica a ficha recebida. 'substituir': troca fichas e semana (o histórico fica; o treino em andamento sai). 'adicionar': novos dias no fim. */
export function aplicarFicha(estado, ficha, modo) {
  if (modo === 'substituir') return { ...estado, treinos: ficha.treinos, semana: ficha.semana, sessao: null };
  return { ...estado, treinos: [...estado.treinos, ...ficha.treinos] };
}

// base64url sem preenchimento
export function bytesParaBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function base64UrlParaBytes(texto) {
  if (typeof texto !== 'string' || !/^[A-Za-z0-9_-]*$/.test(texto) || texto.length % 4 === 1) throw new Error('texto inválido');
  const bin = atob(texto.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (texto.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function passarPeloFluxo(bytes, fluxo, limite = Infinity) {
  const leitor = new Blob([bytes]).stream().pipeThrough(fluxo).getReader();
  const partes = []; let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.length;
    if (total > limite) { await leitor.cancel(); throw new Error('grande demais'); }
    partes.push(value);
  }
  const saida = new Uint8Array(total); let pos = 0;
  for (const p of partes) { saida.set(p, pos); pos += p.length; }
  return saida;
}

/** Texto do link: "z.<dados>" (JSON em deflate-raw) ou "j.<dados>" (JSON puro, quando o aparelho não comprime), em base64url. */
export async function codificarFicha(estado) {
  const bytes = new TextEncoder().encode(JSON.stringify(fichaCompartilhavel(estado)));
  if (typeof CompressionStream !== 'undefined') return 'z.' + bytesParaBase64Url(await passarPeloFluxo(bytes, new CompressionStream('deflate-raw')));
  return 'j.' + bytesParaBase64Url(bytes);
}

/** Lê o texto do link e devolve { treinos, semana } validados. Link ilegível, corrompido ou de versão nova vira Error com frase amigável. */
export async function decodificarFicha(token) {
  const ruim = new Error('Este link de ficha está incompleto ou foi alterado. Peça um link novo a quem montou a ficha.');
  if (typeof token !== 'string' || token.length < 4 || token.length > MAX_TOKEN || token[1] !== '.') throw ruim;
  let json;
  try {
    const bytes = base64UrlParaBytes(token.slice(2));
    if (token[0] === 'z') {
      if (typeof DecompressionStream === 'undefined') throw new Error('Este aparelho não consegue abrir o link (falta descompressão). Atualize o iOS ou o navegador.');
      json = new TextDecoder('utf-8', { fatal: true }).decode(await passarPeloFluxo(bytes, new DecompressionStream('deflate-raw'), MAX_JSON));
    } else if (token[0] === 'j') json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    else throw ruim;
  } catch (e) { throw e === ruim || /descompress/.test(e.message) ? e : ruim; }
  let o;
  try { o = JSON.parse(json); } catch { throw ruim; }
  return lerFichaCompartilhada(o);
}

/** Endereço completo do link. base = endereço do app sem o # (ex.: https://…/MeuTreino/). */
export function montarLinkFicha(base, token) { return String(base).replace(/#.*$/, '') + '#/importar-ficha/' + token; }

// ---------- Imagem do treino (0.12.0) ----------
/**
 * Textos e números da imagem de compartilhar o treino, prontos para desenhar. Só leva o nome escolhido no app
 * (nunca e-mail, dispositivo ou outro dado). `recordes` lista até 3 e conta o resto em `maisRecordes`.
 */
export function dadosImagemTreino(registro, historico, nome = '') {
  const sf = seriesDoRegistro(registro), recs = recordesDoDia(historico, registro);
  const primeiros = recs.slice(0, 3);
  return {
    nome: limparNome(nome), dia: registro.treinoNome, data: dataCompleta(registro.data),
    numeros: [
      { rotulo: 'Duração', valor: formatarDuracao(duracaoSegundos(registro)) },
      { rotulo: 'Séries', valor: `${sf.feitas}/${sf.total}` },
      { rotulo: 'Volume', valor: formatarVolume(volumeTotal(registro)) },
      { rotulo: 'Recordes', valor: String(recs.length) },
    ],
    recordes: primeiros.map((r) => ({ nome: r.nome, texto: formatarValor(r.carga, r.tipo) })),
    maisRecordes: Math.max(0, recs.length - primeiros.length),
  };
}

/** Sessão em dia com a ficha: espaço para exercícios novos e o número de séries de aquecimento atual (as marcas que já existem ficam). */
export function sincronizarSessao(sessao, treino) {
  let s = sessao;
  for (const e of treino.exercicios) {
    s = sessaoComExercicio(s, e);
    const aq = s.aquec?.[e.id] || [], n = e.aquecimento || 0;
    if (aq.length !== n) s = { ...s, aquec: { ...(s.aquec || {}), [e.id]: Array.from({ length: n }, (_, i) => aq[i] === true) } };
  }
  return s;
}

// ---------- Tela cheia no iOS (0.12.0): barra de status translúcida ----------
/**
 * Medidas do shell, todas lidas em execução (nada fixo de aparelho). Com `black-translucent` + `viewport-fit=cover` o app desenha por baixo da
 * barra de status. No iOS 26 em modo app o WebView pode vir mais curto que a tela (WebKit 301108/316008): então o shell é estendido
 * até a altura real da tela (alturaApp, em px) e a nav continua colada embaixo, reservando só o safe-area de baixo.
 * Devolve { encurtado, barra, alturaApp (px ou null = 100%), padNav (px), padTopo (px, safe-area de cima) }.
 */
export function medidasShell({ standalone, alturaTela, innerH, safeTop = 0, safeBottom = 0 }) {
  const encurtado = !!standalone && alturaTela > 0 && innerH < alturaTela - 20 && safeTop > 0;
  // barra de status: 'por baixo' (translúcida: a página desenha sob ela e o safe-area de cima é > 0), 'separada' (a antiga `black`: o WebView começa abaixo dela e o safe-area de cima é 0)
  // ou 'navegador' (fora do modo app). Nos dois modos do app o padding sai do env(), então nunca há conteúdo sob a hora nem espaço duplicado.
  const barra = !standalone ? 'navegador' : safeTop > 0 ? 'por baixo' : (alturaTela - innerH >= 30 ? 'separada' : 'indefinida');
  // 0.12.1: volta ao comportamento da 0.11.1 (testado no iPhone): sem esticar o app; com o WebView encurtado a nav fica sem padding extra.
  return { encurtado, barra, alturaApp: null, padNav: encurtado ? 0 : Math.max(0, safeBottom), padTopo: Math.max(0, safeTop) };
}

/** Linha de diagnóstico temporária (Mais > Sobre), para a pessoa mandar o print e conferirmos no aparelho de verdade. */
export function textoDiagnosticoTela(m) {
  const n = (x) => (Number.isFinite(x) ? String(Math.round(x * 10) / 10).replace('.', ',') : '—');
  return `Tela: ${m.standalone ? 'modo app' : 'navegador'} · innerHeight ${n(m.innerH)} · screen ${n(m.alturaTela)} · topo seguro ${n(m.safeTop)} · base segura ${n(m.safeBottom)} · barra: ${m.barra === 'por baixo' ? 'por baixo' : m.barra === 'separada' ? 'separada' : m.barra === 'navegador' ? 'navegador' : 'indefinida'} · padding da nav ${n(m.padNav)} · altura do app ${m.alturaApp ? n(m.alturaApp) : '100%'}${m.encurtado ? ' (WebView encurtado)' : ''}`;
}
