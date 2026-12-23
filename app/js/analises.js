// Sprint 24 (0.23.0): análises do histórico. Lógica pura, sem tela, tudo calculado a partir do que já está guardado.
import { diaNum, isoDeDiaNum, volumeTotal, seriesDoRegistro, duracaoSegundos, recordesPorTreino, limparNome, DIAS } from './logica.js';
import { limitesDaSemana, seriesPorGrupo, formatarVolumeMes, OUTROS } from './musculos.js';
import { quemMaisSubiuNo, textoSubiu } from './metas.js';

const noPeriodo = (h, ini, fim) => (h || []).filter((r) => r.data >= ini && r.data <= fim);
const somar = (regs) => regs.reduce((t, r) => ({ treinos: t.treinos + 1, series: t.series + seriesDoRegistro(r).feitas, volume: t.volume + volumeTotal(r) }), { treinos: 0, series: 0, volume: 0 });

/** As últimas n semanas (segunda a domingo), da mais antiga para a atual: [{ ini, fim, treinos, series, volume, atual }]. */
export function ultimasSemanas(historico, hojeIso, n = 12) {
  const seg = diaNum(limitesDaSemana(hojeIso).ini);
  return Array.from({ length: n }, (_, i) => { const a = seg - (n - 1 - i) * 7, ini = isoDeDiaNum(a), fim = isoDeDiaNum(a + 6); return { ini, fim, ...somar(noPeriodo(historico, ini, fim)), atual: i === n - 1 }; });
}

/**
 * Média de séries por semana de cada grupo nas últimas 4 semanas completas, e nas 4 anteriores: { grupos: [{ grupo, media, antes }], menos, maximo, vazio }.
 * A semana atual fica de fora (está pela metade). `menos` = o grupo com menor média entre os que a pessoa treina.
 */
export function equilibrio(historico, hojeIso, dados) {
  const seg = diaNum(limitesDaSemana(hojeIso).ini), grupos4 = (fim) => seriesPorGrupo(noPeriodo(historico, isoDeDiaNum(fim - 27), isoDeDiaNum(fim)), dados);
  const a = grupos4(seg - 1), b = grupos4(seg - 29), media = (o, g) => Math.round(((o[g]?.series || 0) / 4) * 10) / 10;
  const grupos = [...(dados?.grupos || []), OUTROS].filter((g) => a[g] || b[g]).map((g) => ({ grupo: g, media: media(a, g), antes: media(b, g) }));
  const usados = grupos.filter((g) => g.grupo !== OUTROS);
  return { grupos, maximo: Math.max(0, ...grupos.flatMap((g) => [g.media, g.antes])), menos: usados.length > 1 ? usados.reduce((m, g) => (g.media < m.media ? g : m)).grupo : null, vazio: !grupos.some((g) => g.media > 0) };
}

/** Anos com treino, do mais antigo ao atual. */
export function anosComTreino(historico, hojeIso) {
  const atual = Number(hojeIso.slice(0, 4)), l = (historico || []).map((r) => Number(String(r.data).slice(0, 4))).filter((a) => a >= 2000 && a <= atual), ini = Math.min(atual, ...l);
  return Array.from({ length: atual - ini + 1 }, (_, i) => ini + i);
}
/**
 * Mapa do ano em duas metades (para caber no celular sem rolar): [{ colunas: [[célula ou null × 7]], meses: [{ nome, coluna }] }].
 * Célula: { iso, nivel, futuro }; nivel 0 = sem treino, 1 a 4 pelo volume do dia em relação aos outros dias treinados do ano (treino sem carga = 1).
 */
export function mapaDoAno(historico, ano, hojeIso) {
  const por = new Map(); for (const r of noPeriodo(historico, `${ano}-01-01`, `${ano}-12-31`)) por.set(r.data, (por.get(r.data) || 0) + volumeTotal(r));
  const vols = [...por.values()].filter((v) => v > 0).sort((x, y) => x - y), corte = (q) => vols[Math.min(vols.length - 1, Math.floor(vols.length * q))];
  const nivel = (v) => (v === undefined ? 0 : !(v > 0) ? 1 : vols.length < 4 ? 4 : v >= corte(0.75) ? 4 : v >= corte(0.5) ? 3 : v >= corte(0.25) ? 2 : 1);
  const metade = (m1, m2) => {
    const a = diaNum(`${ano}-${String(m1).padStart(2, '0')}-01`), b = m2 === 12 ? diaNum(`${ano}-12-31`) : diaNum(`${ano}-${String(m2 + 1).padStart(2, '0')}-01`) - 1;
    const ini = diaNum(limitesDaSemana(isoDeDiaNum(a)).ini), colunas = [], meses = [];
    for (let s = ini; s <= b; s += 7) {
      const col = Array.from({ length: 7 }, (_, d) => { const n = s + d; if (n < a || n > b) return null; const iso = isoDeDiaNum(n); if (iso.endsWith('-01')) meses.push({ mes: Number(iso.slice(5, 7)) - 1, coluna: colunas.length }); return { iso, nivel: nivel(por.get(iso)), futuro: iso > hojeIso }; });
      colunas.push(col);
    }
    return { colunas, meses };
  };
  return { metades: [metade(1, 6), metade(7, 12)], dias: por.size };
}

const TURNOS = [['Madrugada', 0, 5], ['Manhã', 5, 12], ['Tarde', 12, 18], ['Noite', 18, 24]];
/** Hábitos: { porDia: [7, domingo a sábado], preferido (null se empatar), duracao (s) ou null, turno ou null }. Duração: mediana dos treinos de 10 min a 3 h. */
export function habitos(historico) {
  const porDia = Array(7).fill(0), turnos = new Map(), dur = [];
  for (const r of historico || []) {
    porDia[(((diaNum(r.data) + 4) % 7) + 7) % 7]++; // diaNum 0 = quinta, 01/01/1970
    const s = duracaoSegundos(r); if (s >= 600 && s <= 10800) dur.push(s);
    if (r.iniciadoEm && Number.isFinite(Date.parse(r.iniciadoEm))) { const h = new Date(r.iniciadoEm).getHours(), t = TURNOS.find(([, a, b]) => h >= a && h < b)[0]; turnos.set(t, (turnos.get(t) || 0) + 1); }
  }
  dur.sort((a, b) => a - b); const max = Math.max(...porDia);
  return { porDia, preferido: max > 0 && porDia.filter((n) => n === max).length === 1 ? DIAS[porDia.indexOf(max)] : null, duracao: dur.length ? dur[Math.floor(dur.length / 2)] : null, turno: turnos.size ? [...turnos.entries()].reduce((m, x) => (x[1] > m[1] ? x : m))[0] : null };
}

/** Textos e números da imagem do ano (mesmo desenho da imagem do treino). Só leva o nome escolhido no app. */
export function dadosImagemAno(historico, ano, nome = '') {
  const regs = noPeriodo(historico, `${ano}-01-01`, `${ano}-12-31`), t = somar(regs), recs = recordesPorTreino(historico), nr = regs.reduce((n, r) => n + recs.get(r).length, 0);
  return { titulo: 'MEU ANO NO TREINO', tituloLista: 'O QUE MAIS SUBIU', semLista: 'Um ano de constância.', nome: limparNome(nome), dia: String(ano), data: '',
    numeros: [{ rotulo: t.treinos === 1 ? 'Treino' : 'Treinos', valor: String(t.treinos) }, { rotulo: 'Séries', valor: String(t.series) }, { rotulo: 'Volume', valor: formatarVolumeMes(t.volume) }, { rotulo: nr === 1 ? 'Recorde' : 'Recordes', valor: String(nr) }],
    recordes: quemMaisSubiuNo(historico, `${ano}-`).map((x) => ({ nome: x.nome, texto: textoSubiu(x) })), maisRecordes: 0 };
}

/** Topo "redondo" de um eixo para o valor máximo: 7 → 8, 54 → 60, 12.400 → 15.000. */
export function topoRedondo(max) {
  if (!(max > 0)) return 1;
  const base = 10 ** Math.floor(Math.log10(max));
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((m) => m * base).find((v) => v >= max - 1e-9);
}
