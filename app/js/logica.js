// Lógica pura do MeuTreino (sem DOM, sem armazenamento). Testada em testes/.
export const VERSAO_ESQUEMA = 1;
export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const DESCANSO_PADRAO = 60;

/** Preferências do app. som: bipe e vibração ao fim do descanso. telaAcesa: manter a tela acesa durante o treino. */
export const CONFIG_PADRAO = { som: true, telaAcesa: true, luzMovimento: false };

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
    exercicios: (t.exercicios || []).map((e) => ({
      id: e.id || (e.anim ? t.id + '-' + e.anim : novoId('ex')),
      nome: e.nome,
      series: e.series,
      reps: e.reps,
      carga: e.carga ?? null,
      descanso: e.descanso ?? DESCANSO_PADRAO,
      anim: e.anim || '',
    })),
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

/** Cria uma sessão de treino em andamento. */
export function iniciarSessao(treino, data = new Date()) {
  const feitas = {};
  const cargas = {};
  for (const e of treino.exercicios) {
    feitas[e.id] = Array.from({ length: Math.max(1, parseInt(e.series, 10) || 1) }, () => false);
    cargas[e.id] = e.carga ?? null;
  }
  return { treinoId: treino.id, data: dataLocal(data), iniciadoEm: data.toISOString(), feitas, cargas };
}

export function sessaoTemMarcas(sessao) {
  return !!sessao && Object.values(sessao.feitas).some((arr) => arr.some(Boolean));
}

/** Alterna a série i do exercício; devolve nova sessão e se ficou marcada. */
export function alternarSerie(sessao, exId, i) {
  const arr = [...(sessao.feitas[exId] || [])];
  if (i < 0 || i >= arr.length) return { sessao, marcada: false };
  arr[i] = !arr[i];
  return { sessao: { ...sessao, feitas: { ...sessao.feitas, [exId]: arr } }, marcada: arr[i] };
}

export function definirCarga(sessao, exId, valor) {
  return { ...sessao, cargas: { ...sessao.cargas, [exId]: lerCarga(valor) } };
}

export function progresso(sessao) {
  let feitas = 0, total = 0;
  for (const arr of Object.values(sessao.feitas)) { total += arr.length; feitas += arr.filter(Boolean).length; }
  return { feitas, total };
}

/**
 * Conclui a sessão: grava no histórico (só exercícios com ao menos uma série feita)
 * e atualiza a carga da ficha com a última usada. Não altera o estado original.
 */
export function concluirSessao(estado, agora = new Date()) {
  const sessao = estado.sessao;
  if (!sessao) throw new Error('Nenhum treino em andamento.');
  const treino = acharTreino(estado, sessao.treinoId);
  if (!treino) throw new Error('Treino não encontrado.');
  const exercicios = [];
  for (const e of treino.exercicios) {
    const marcas = sessao.feitas[e.id] || [];
    const feitas = marcas.filter(Boolean).length;
    if (!feitas) continue;
    exercicios.push({
      exId: e.id, nome: e.nome, anim: e.anim, seriesFeitas: feitas, seriesTotal: marcas.length,
      reps: e.reps, carga: sessao.cargas[e.id] ?? null,
    });
  }
  const registro = {
    id: novoId('h'), data: sessao.data, iniciadoEm: sessao.iniciadoEm, concluidoEm: agora.toISOString(),
    treinoId: treino.id, treinoNome: treino.nome, exercicios,
  };
  const treinos = estado.treinos.map((t) => t.id !== treino.id ? t : {
    ...t, exercicios: t.exercicios.map((e) => {
      const c = sessao.cargas[e.id];
      return c !== null && c !== undefined && (sessao.feitas[e.id] || []).some(Boolean) ? { ...e, carga: c } : e;
    }),
  });
  return { ...estado, treinos, historico: [registro, ...estado.historico], sessao: null };
}

/** Exercícios que já aparecem no histórico (por nome), com contagem de registros com carga. */
export function exerciciosNoHistorico(historico) {
  const mapa = new Map();
  for (const h of historico) for (const e of h.exercicios) {
    if (e.carga === null || e.carga === undefined) continue;
    mapa.set(e.nome, (mapa.get(e.nome) || 0) + 1);
  }
  return [...mapa.entries()].map(([nome, n]) => ({ nome, n })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
}

/** Evolução da carga de um exercício: lista ordenada por data (mais antiga primeiro). */
export function evolucao(historico, nome) {
  const pontos = [];
  for (const h of historico) for (const e of h.exercicios) {
    if (e.nome === nome && e.carga !== null && e.carga !== undefined) pontos.push({ data: h.data, concluidoEm: h.concluidoEm, carga: e.carga });
  }
  pontos.sort((a, b) => (a.concluidoEm || a.data).localeCompare(b.concluidoEm || b.data));
  const maior = pontos.reduce((m, p) => Math.max(m, p.carga), 0);
  const primeiro = pontos[0]?.carga ?? null;
  const ultimo = pontos[pontos.length - 1]?.carga ?? null;
  return { pontos, maior, primeiro, ultimo, variacao: primeiro !== null ? +(ultimo - primeiro).toFixed(2) : null };
}

// ---------- Backup ----------
export function exportar(estado, agora = new Date()) {
  const { sessao, ...resto } = estado;
  return JSON.stringify({ app: 'MeuTreino', exportadoEm: agora.toISOString(), ...resto, sessao }, null, 2);
}

const ehTexto = (v) => typeof v === 'string';

/** Valida e devolve o estado; lança Error com mensagem em português se inválido. */
export function importar(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { throw new Error('O arquivo não é um backup válido (JSON ilegível).'); }
  if (!o || typeof o !== 'object' || o.app !== 'MeuTreino') throw new Error('Este arquivo não é um backup do MeuTreino.');
  if (typeof o.versao !== 'number' || o.versao > VERSAO_ESQUEMA) throw new Error('Backup de uma versão mais nova do app.');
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
    exercicios: t.exercicios.map((e) => ({
      id: e.id, nome: e.nome, series: e.series ?? 3, reps: ehTexto(e.reps) ? e.reps : String(e.reps ?? ''),
      carga: lerCarga(e.carga), descanso: Number.isFinite(e.descanso) ? e.descanso : DESCANSO_PADRAO, anim: ehTexto(e.anim) ? e.anim : '',
      ...(ehTexto(e.nota) && e.nota.trim() ? { nota: e.nota.trim().slice(0, 140) } : {}),
    })),
  }));
  const sessao = o.sessao && ids.has(o.sessao.treinoId) && o.sessao.feitas && o.sessao.cargas ? o.sessao : null;
  const nome = ehTexto(o.nome) ? nomeValido(o.nome) : null;
  const config = { som: o.config?.som !== false, telaAcesa: o.config?.telaAcesa !== false, luzMovimento: o.config?.luzMovimento === true }; // chave nova: ausente = ligada; esquema continua na versão 1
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
    if (typeof e.carga !== 'number' || !(e.carga > 0)) continue;
    let maior = null;
    for (const r of antes) for (const x of r.exercicios || []) {
      if (x.nome === e.nome && typeof x.carga === 'number' && (maior === null || x.carga > maior)) maior = x.carga;
    }
    if (maior !== null && e.carga > maior) recordes.push({ nome: e.nome, carga: e.carga, anterior: maior });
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
    if (!melhor || (r.concluidoEm || r.data) > (melhor.quando)) melhor = { quando: r.concluidoEm || r.data, data: r.data, carga: typeof e.carga === 'number' ? e.carga : null, seriesFeitas: e.seriesFeitas || 0, seriesTotal: e.seriesTotal || 0 };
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
export function formatarVariacao(v) {
  if (v === null || v === undefined) return '—';
  if (v === 0) return '0\u00a0kg';
  return (v > 0 ? '+' : '−') + numeroBR(Math.abs(v)) + '\u00a0kg';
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
    atual: ev.ultimo, recorde: iRecorde >= 0 ? { carga: ev.maior, data: pontos[iRecorde].data } : null, variacao: ev.variacao,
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
    for (const x of recordesDoDia(historico, r)) mais.set(x.nome, { nome: x.nome, carga: x.carga, anterior: x.anterior, data: r.data, quando: quando(r) });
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
export function montarCopia({ dados, versaoOrigem, agora = new Date() }) {
  return { formato: FORMATO_COPIA, versaoOrigem: String(versaoOrigem || 'anterior'), criadaEm: agora.toISOString(), conferida: false,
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

// ---------- Luz que acompanha o movimento (0.11.1) ----------
export const LUZ_MAX = 36; // deslocamento máximo, em px
export const LUZ_BASE = { x: 0, y: 0, escala: 1, opacidade: 0.18 };
const preso = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** Inclinação do aparelho (beta: frente/trás, gamma: esquerda/direita, em graus) para a posição da luz. O telefone na mão fica perto de beta 45. */
export function luzDeInclinacao({ beta, gamma } = {}, max = LUZ_MAX) {
  const gx = preso(num(gamma), -45, 45) / 45, gy = preso(num(beta) - 45, -30, 30) / 30;
  const mag = Math.min(1, Math.hypot(gx, gy));
  return { x: gx * max, y: gy * max, escala: 1 + 0.15 * mag, opacidade: LUZ_BASE.opacidade + 0.1 * mag };
}
/** Um passo de suavização (lerp) da luz atual em direção ao alvo; k de 0 a 1. Encosta no alvo quando a diferença é mínima. */
export function suavizarLuz(atual, alvo, k = 0.12) {
  const passo = (a, b) => (Math.abs(b - a) < 0.01 ? b : a + (b - a) * k);
  return { x: passo(atual.x, alvo.x), y: passo(atual.y, alvo.y), escala: passo(atual.escala, alvo.escala), opacidade: passo(atual.opacidade, alvo.opacidade) };
}
export const luzParada = (a, b) => a.x === b.x && a.y === b.y && a.escala === b.escala && a.opacidade === b.opacidade;
