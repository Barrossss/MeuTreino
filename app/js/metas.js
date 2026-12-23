// Sprint 20 (0.19.0): meta de carga por exercício, carga parada e retrospectiva do mês. Lógica pura, sem tela.
import { valorDoRegistro, recordesPorTreino, dataCompleta, limparNome, formatarCarga, formatarValor, numeroParaCampo, diaNum, DIAS_VOLTA, META_CARGA_MAX } from './logica.js';
import { treinosDoExercicio } from './forca.js';
import { resumoDoMes, formatarSeriesGrupo, formatarVolumeMes } from './musculos.js';

/** Metas com a do exercício trocada (kg) ou tirada (null). As metas são por nome, como o histórico. */
export function definirMeta(metas, nome, kg) {
  const { [nome]: _velha, ...resto } = metas || {};
  return typeof kg === 'number' && kg > 0 ? { ...resto, [nome]: Math.min(META_CARGA_MAX, kg) } : resto;
}

/** { meta, maior, fracao (0 a 1), falta, batida, data (do 1º treino que chegou lá) } ou null se o exercício não tem meta. */
export function situacaoDaMeta(historico, nome, metas) {
  const meta = metas?.[nome];
  if (!meta) return null;
  const treinos = treinosDoExercicio(historico, nome), maior = treinos.reduce((m, t) => Math.max(m, t.carga), 0), chegou = treinos.find((t) => t.carga >= meta);
  return { meta, maior, fracao: Math.min(1, maior / meta), falta: Math.max(0, Math.round((meta - maior) * 100) / 100), batida: !!chegou, data: chegou?.data || null };
}

/** Metas que este treino alcançou pela primeira vez: [{ nome, meta }]. */
export function metasBatidas(historico, registro, metas) {
  const quando = (r) => r.concluidoEm || r.data, antes = (historico || []).filter((r) => r.id !== registro.id && quando(r) < quando(registro));
  const chegou = (r, nome, meta) => (r.exercicios || []).some((e) => e.nome === nome && e.tipo !== 'tempo' && valorDoRegistro(e) >= meta);
  return Object.entries(metas || {}).filter(([nome, meta]) => chegou(registro, nome, meta) && !antes.some((r) => chegou(r, nome, meta))).map(([nome, meta]) => ({ nome, meta }));
}

export const TREINOS_PARADO = 4;
/**
 * Quantos treinos seguidos sem melhorar (nem mais carga, nem mais repetições com a mesma carga). Só avisa com 4 ou mais e se o exercício foi feito
 * há menos de DIAS_VOLTA dias: depois disso o app sugere voltar mais leve, e pedir mais esforço contradiria.
 */
export function treinosParado(historico, nome, hojeIso) {
  const t = treinosDoExercicio(historico, nome);
  if (t.length < TREINOS_PARADO + 1 || diaNum(hojeIso) - diaNum(t[t.length - 1].data) >= DIAS_VOLTA) return 0;
  const reps = (x) => x.itens.filter((s) => s.carga === x.carga).reduce((n, s) => n + s.reps, 0);
  let carga = 0, melhorReps = 0, desde = 0;
  for (const x of t) { const r = reps(x); if (x.carga > carga || (x.carga === carga && r > melhorReps)) { carga = x.carga; melhorReps = r; desde = 0; } else desde++; }
  return desde >= TREINOS_PARADO ? desde : 0;
}

export const quemMaisSubiu = (historico, ano, mes, max = 3) => quemMaisSubiuNo(historico, `${ano}-${String(mes + 1).padStart(2, '0')}-`, max);
/** Exercícios que mais subiram (em %) nas datas que começam com `pre` ("2026-12-" ou "2026-"): [{ nome, tipo, de, para }], `de` = a maior marca antes do primeiro recorde do período. */
export function quemMaisSubiuNo(historico, pre, max = 3) {
  const recs = recordesPorTreino(historico), por = new Map();
  for (const r of historico) if (String(r.data).startsWith(pre)) for (const x of recs.get(r)) {
    const y = por.get(x.nome);
    por.set(x.nome, { nome: x.nome, tipo: x.tipo, de: y ? Math.min(y.de, x.anterior) : x.anterior, para: y ? Math.max(y.para, x.carga) : x.carga });
  }
  return [...por.values()].filter((x) => x.de > 0).sort((a, b) => b.para / b.de - a.para / a.de || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, max);
}
export const textoSubiu = (x) => (x.tipo === 'tempo' ? `${x.de} → ${formatarValor(x.para, 'tempo')}` : `${numeroParaCampo(x.de)} → ${formatarCarga(x.para)}`);

/** Textos e números da imagem do mês (mesmo desenho da imagem do treino). Só leva o nome escolhido no app; nada de peso corporal nem de notas. */
export function dadosImagemMes(historico, ano, mes, nome = '') {
  const r = resumoDoMes(historico, ano, mes);
  return {
    titulo: 'MEU MÊS NO TREINO', tituloLista: 'O QUE MAIS SUBIU', semLista: 'Mês de manter o ritmo.', nome: limparNome(nome), dia: r.nome, data: '',
    numeros: [
      { rotulo: r.treinos.valor === 1 ? 'Treino' : 'Treinos', valor: String(r.treinos.valor) }, { rotulo: 'Séries', valor: formatarSeriesGrupo(r.series.valor) },
      { rotulo: 'Volume', valor: formatarVolumeMes(r.volume.valor) }, { rotulo: r.recordes.valor === 1 ? 'Recorde' : 'Recordes', valor: String(r.recordes.valor) },
    ],
    recordes: quemMaisSubiu(historico, ano, mes).map((x) => ({ nome: x.nome, texto: textoSubiu(x) })), maisRecordes: 0,
  };
}
export const textoMetaBatida = (s) => `Meta batida em ${dataCompleta(s.data)}`;
