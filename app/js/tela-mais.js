// Telas do MeuTreino: backup, cópias, página Mais, "Como fazer?" e folhas. Usa a base que fica em app.js (estado, desenho, navegação).
import * as CP from './copias.js';
import * as EX from './exportar.js';
import * as L from './logica.js';
import { NOVIDADES } from './novidades.js';
import * as PA from './pausas.js';
import { CHAVE, CHAVE_BACKUP, CHAVE_BACKUP_EM, CHAVE_CARTAO, CHAVE_COPIA, CHAVE_DESCANSO, CHAVE_DESCARTADOS, VERSAO_APP, avisar, avisarDesfazer, copiaGuardada, definirDesc, definirEstado, desenhar, estado, estadoNovo, folha, gravarLS, guardarAgora, guardarCopia, h, ico, irSemHistorico, lerLS, pintarEstadoCopias, redesenhar, rota, salvar, tela, tickDescanso, ultimaBarra } from './app.js';
import { CHAVE_AGENDA, abrirCopias, perguntarImportacao } from './tela-fichas.js';
import { CHAVE_INSTALAR } from './tela-inicio.js';

// outros módulos só enxergam estas variáveis; para trocar o valor, usam estas funções
export function definirGruposMusc(v) { gruposMusc = v; }
export function definirTecnicas(v) { tecnicas = v; }
export function definirBiblioteca(v) { biblioteca = v; }

// ---------- Backup (usado pela página Mais, por Hoje, pelo resumo e pela tela do nome) ----------
// "Salvar backup": no iPhone abre a folha do sistema (Salvar em Arquivos / iCloud Drive); sem suporte, baixa o arquivo.
// A data do último backup só é gravada quando o compartilhamento ou o download termina sem erro. Cancelar a folha não conta. Devolve true se salvou.
export async function salvarBackup() {
  const nome = L.nomeArquivoBackup(), arq = new File([L.exportar(estado)], nome, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [arq] })) { await navigator.share({ files: [arq], title: 'Backup MeuTreino' }); registrarBackup(); avisar('Backup salvo.'); return true; }
  } catch (e) { if (e.name === 'AbortError') { avisar('Backup cancelado. Nada foi salvo.'); return false; } }
  try {
    const url = URL.createObjectURL(arq);
    const a = h('a', { href: url, download: nome }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch { avisar('Não consegui salvar o backup. Tente de novo.'); return false; }
  registrarBackup(); avisar('Backup baixado.'); return true;
}
// "Exportar histórico (planilha)": folha de compartilhar do iPhone; sem suporte, baixa o arquivo. Não mexe na data do backup.
async function exportarPlanilha() {
  if (!estado.historico.length) { avisar('Ainda não há treinos no histórico.'); return; }
  const nome = EX.nomeArquivoCsv(), arq = new File([EX.montarCsv(estado)], nome, { type: 'text/csv' });
  try {
    if (navigator.canShare?.({ files: [arq] })) { await navigator.share({ files: [arq], title: 'Histórico MeuTreino' }); avisar('Planilha pronta.'); return; }
  } catch (e) { if (e.name === 'AbortError') { avisar('Exportação cancelada.'); return; } }
  try {
    const url = URL.createObjectURL(arq), a = h('a', { href: url, download: nome });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    avisar('Planilha baixada.');
  } catch { avisar('Não consegui exportar a planilha. Tente de novo.'); }
}
function registrarBackup() {
  gravarLS(CHAVE_BACKUP, L.dataLocal()); gravarLS(CHAVE_BACKUP_EM, new Date().toISOString());
  if (['mais', ''].includes(rota()[0])) redesenhar(); // Mais e Hoje: o aviso some na hora
}
// lembrete semanal (Mais) e cartão de Hoje (pode ser dispensado por 3 dias): só com histórico novo desde o último backup
export function lembreteAtual(cartao = false) {
  const args = { ultimoBackup: lerLS(CHAVE_BACKUP), temHistorico: estado.historico.length > 0, historicoNovo: L.historicoNovoDesde(estado.historico, { data: lerLS(CHAVE_BACKUP), em: lerLS(CHAVE_BACKUP_EM) }) };
  return cartao ? L.cartaoBackupHoje({ ...args, dispensadoEm: lerLS(CHAVE_CARTAO) }) : L.lembreteBackup(args);
}
export async function importarArquivo(ev, msg) {
  const arq = ev.target.files[0]; ev.target.value = '';
  if (!arq) return;
  try {
    const novo = L.importar(await arq.text());
    const resumo = `${novo.treinos.length} treinos e ${novo.historico.length} registros de histórico${novo.cardio ? `, mais ${novo.cardio.length} de cardio` : ''}`;
    const aberturaVazia = L.oferecerRestaurarNaAbertura(estado) && !L.nomeValido(estado.nome); // instalação nova: não há nada para perder
    const texto = aberturaVazia ? `Vai carregar o backup: ${resumo}.` : `Vai SUBSTITUIR tudo que está no app agora por: ${resumo}. Não dá para desfazer. O app guarda uma cópia do que está aqui agora (você restaura em Mais).`;
    if (!aberturaVazia && CP.temRegistros(estado) && CP.temRegistros(novo)) {
      const como = await perguntarImportacao(novo);
      if (!como) { msg.textContent = 'Importação cancelada.'; return; }
      if (como === 'juntar') {
        await guardarAgora('juntar'); const antes = estado, j = CP.juntarBackup(estado, novo);
        definirEstado(j.estado); salvar(); redesenhar(); avisarDesfazer(j.novos ? `${j.novos} ${j.novos === 1 ? 'treino entrou' : 'treinos entraram'} no histórico.` : j.cardios ? `${j.cardios} de cardio no histórico.` : 'Backup juntado.', () => { definirEstado(antes); }); return;
      }
    } else if (!(await confirmarFolha(aberturaVazia ? 'Restaurar este backup?' : 'Importar este backup?', texto, aberturaVazia ? 'Restaurar' : 'Importar', !aberturaVazia))) { msg.textContent = 'Importação cancelada.'; return; }
    // a mesma cópia de segurança da atualização e da ficha: o que estava no app fica guardado e se restaura em Mais
    if (CP.temRegistros(estado) && !guardarCopia({ ...L.montarCopia({ dados: L.exportar(estado), versaoOrigem: VERSAO_APP, motivo: 'importar' }), conferida: true })) {
      msg.className = 'erro'; msg.textContent = 'Não consegui guardar a cópia do que está no app (armazenamento cheio?). Nada foi importado.'; return;
    }
    definirEstado(novo); salvar(); ultimaBarra.clear(); msg.className = 'ok'; msg.textContent = 'Backup importado com sucesso.'; avisar('Backup importado.');
    if (aberturaVazia && location.hash !== '#/') irSemHistorico(['']); else redesenhar(); // restaurou na instalação nova: abre em Hoje. Backup sem nome: o app pede o nome de novo
  } catch (e) { msg.className = 'erro'; msg.textContent = e.message; }
}

// ---------- Férias (pausa), em Mais ----------
function gravarPausas(lista) { if (lista.length) estado.pausas = lista; else delete estado.pausas; salvar(); redesenhar(); }
/** Muda as pausas com "Desfazer" no aviso. */
function mudarPausas(nova, msg) {
  const antes = estado.pausas || [];
  gravarPausas(nova);
  avisarDesfazer(msg, () => { if (antes.length) estado.pausas = antes; else delete estado.pausas; });
}
function abrirPausa(p) {
  const campo = (id, rotulo, valor) => h('input', { type: 'date', id, value: valor, min: '2000-01-01', 'aria-label': rotulo, class: 'campo-data' });
  const ini = campo('pausa-ini', 'Começa em', p ? p.ini : L.dataLocal()), fim = campo('pausa-fim', 'Último dia da pausa', p?.fim || ''), erro = h('div', { class: 'erro', role: 'alert' });
  montarFolha(p ? 'Editar pausa' : 'Marcar férias', [
    h('p', { class: 'mudo' }, 'Semana com pausa em que você não bate a meta não quebra a sequência.'),
    h('label', { for: 'pausa-ini' }, 'Começa em'), ini, h('label', { for: 'pausa-fim' }, 'Último dia da pausa'), fim,
    h('p', { class: 'mudo pequeno' }, 'Deixe vazio se ainda não sabe quando volta.'),
    h('button', { class: 'sec mini', type: 'button', id: 'pausa-sem-data', onclick: () => { fim.value = ''; } }, 'Sem data de volta'), erro,
    p ? h('button', { class: 'perigo grande', type: 'button', id: 'apagar-pausa', style: 'margin-top:16px', onclick: () => { fecharFolha(); mudarPausas(PA.removerPausa(estado.pausas, p.ini), 'Pausa apagada.'); } }, ico('lixo'), 'Apagar pausa') : null],
  h('button', { class: 'grande', id: 'salvar-pausa', onclick: () => {
    let nova;
    try { nova = PA.salvarPausa(estado.pausas, { ini: ini.value, fim: fim.value }, p?.ini); } catch (e) { erro.textContent = e.message; return; }
    fecharFolha(); gravarPausas(nova); avisar('Pausa salva.');
  } }, 'Salvar'));
}
function blocoFerias() {
  const hoje = L.dataLocal(), ativa = PA.pausaEm(estado.pausas, hoje), outras = PA.normalizarPausas(estado.pausas).filter((p) => p.ini !== ativa?.ini).reverse();
  return [h('h2', { class: 'mais-sec' }, 'Férias'), h('div', { class: 'card', id: 'ferias' },
    h('div', { class: 'nome' }, ativa ? PA.textoEmPausa(ativa) : 'Sem pausa agora'),
    h('div', { class: 'mudo' }, ativa ? `Desde ${L.dataCompleta(ativa.ini)}. A sequência fica guardada.` : 'Nas semanas de pausa, a sequência não quebra.'),
    ativa ? h('div', { class: 'acoes' }, h('button', { class: 'sec', id: 'voltar-agora', onclick: () => mudarPausas(PA.encerrarPausa(estado.pausas, hoje), 'Pausa encerrada.') }, 'Voltar agora'),
      h('button', { class: 'sec', id: 'editar-pausa', onclick: () => abrirPausa(ativa) }, 'Editar')) : null,
    outras.map((p) => h('div', { class: 'ferias-linha' }, h('span', { class: 'cresce' }, PA.textoPeriodo(p)), h('button', { class: 'sec mini', 'aria-label': `Editar a pausa ${PA.textoPeriodo(p)}`, onclick: () => abrirPausa(p) }, 'Editar'))),
    h('button', { class: 'sec', id: 'marcar-pausa', style: 'width:100%;margin-top:12px', onclick: () => abrirPausa(null) }, ativa || outras.length ? 'Marcar outra pausa' : 'Marcar férias'))];
}

// ---------- Página Mais ----------
let respostaFolha = null; // resolve a Promise de confirmarFolha; fechar de outro jeito = "não"
export function fecharFolha() {
  if (respostaFolha) { const r = respostaFolha; respostaFolha = null; r(false); }
  folha.classList.remove('aberta'); folha.setAttribute('aria-hidden', 'true'); tela.style.overflowY = ''; // volta a rolar
}
// Monta a folha que sobe de baixo (usada por Como fazer?).
export function montarFolha(titulo, corpo, rodape = null) {
  const cab = h('div', { class: 'folha-cab' }, h('div', { class: 'puxador' }),
    h('div', { class: 'folha-tit' }, h('h2', {}, titulo), h('button', { class: 'sec mini so-ico fechar', type: 'button', 'aria-label': 'Fechar', onpointerdown: (e) => e.stopPropagation(), onclick: fecharFolha }, ico('fechar'))));
  const painel = h('div', { class: 'painel', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo }, cab,
    h('div', { class: 'folha-corpo' }, corpo), rodape ? h('div', { class: 'folha-rodape' }, rodape) : null);
  folha.replaceChildren(h('div', { class: 'fundo', onclick: fecharFolha }), painel);
  // arrastar para baixo fecha
  let y0 = null, dy = 0;
  cab.addEventListener('pointerdown', (e) => { y0 = e.clientY; dy = 0; painel.style.transition = 'none'; cab.setPointerCapture(e.pointerId); });
  cab.addEventListener('pointermove', (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); painel.style.transform = `translateY(${dy}px)`; });
  const soltar = () => { if (y0 === null) return; painel.style.transition = ''; painel.style.transform = ''; y0 = null; if (dy > 90) fecharFolha(); };
  cab.addEventListener('pointerup', soltar); cab.addEventListener('pointercancel', soltar);
  folha.classList.add('aberta'); folha.setAttribute('aria-hidden', 'false');
  tela.style.overflowY = 'hidden'; // trava a rolagem do fundo
}
export function abrirNovidades(lista) {
  montarFolha('O que há de novo', lista.flatMap((n) => [h('h3', {}, 'Versão ' + n.versao), h('ul', { class: 'lista-tec' }, n.itens.map((i) => h('li', {}, i)))]), h('button', { class: 'grande', onclick: fecharFolha }, 'Entendi'));
}
// Pergunta na folha do app (no lugar do confirm() nativo). Devolve Promise<boolean>.
export function confirmarFolha(titulo, texto, rotuloOk, perigo = false) {
  return new Promise((resolve) => {
    const sim = () => { respostaFolha = null; fecharFolha(); resolve(true); };
    montarFolha(titulo, [h('p', {}, texto)], h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: fecharFolha }, 'Cancelar'),
      h('button', { class: perigo ? 'perigo' : '', onclick: sim }, rotuloOk)));
    respostaFolha = resolve; // montarFolha não mexe nisso; fechar por fora (fundo, Esc, Cancelar) resolve false
  });
}
export function telaMais() {
  const msg = h('div', { class: 'mudo', style: 'margin-top:10px' });
  const campo = h('input', { id: 'nome-mais', maxlength: 30, autocomplete: 'off', placeholder: 'Seu nome', value: estado.nome || '', 'aria-label': 'Como você quer ser chamada?' });
  const salvarNome = h('button', { class: 'sec mini', style: 'min-width:96px', disabled: true, onclick: () => {
    const n = L.nomeValido(campo.value);
    if (!n) { avisar('O nome não pode ficar vazio.'); return; }
    estado.nome = n; salvar(); campo.value = n; salvarNome.disabled = true; avisar('Nome salvo.');
  } }, 'Salvar');
  campo.addEventListener('input', () => { const n = L.nomeValido(campo.value); salvarNome.disabled = !n || n === estado.nome; });
  const chave = h('button', { class: 'chave', role: 'switch', 'aria-checked': String(estado.config.som), 'aria-label': 'Som e vibração ao fim do descanso', onclick: () => {
    estado.config.som = !estado.config.som; salvar(); chave.setAttribute('aria-checked', estado.config.som);
  } }, h('i'));
  const chaveTela = h('button', { class: 'chave', role: 'switch', 'aria-checked': String(estado.config.telaAcesa), 'aria-label': 'Manter a tela acesa durante o treino', onclick: () => {
    estado.config.telaAcesa = !estado.config.telaAcesa; salvar(); chaveTela.setAttribute('aria-checked', estado.config.telaAcesa);
  } }, h('i'));
  const chaveMao = h('button', { class: 'chave', id: 'chave-mao', role: 'switch', 'aria-checked': String(!!estado.config.umaMao), 'aria-label': 'Modo uma mão', onclick: () => {
    estado.config.umaMao = !estado.config.umaMao; salvar(); chaveMao.setAttribute('aria-checked', String(estado.config.umaMao));
  } }, h('i'));
  const arq = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none', onchange: (ev) => importarArquivo(ev, msg) });
  const meta = h('select', { id: 'meta-semanal', class: 'sel-fino sel-meta', 'aria-label': 'Meta de treinos por semana', onchange: (ev) => { estado.config.metaSemanal = L.lerMeta(ev.target.value); salvar(); avisar('Meta salva.'); } },
    [1, 2, 3, 4, 5, 6, 7].map((n) => h('option', { value: String(n) }, n === 1 ? '1 treino' : `${n} treinos`)));
  meta.value = String(L.lerMeta(estado.config.metaSemanal));
  // apagar tudo: duas etapas, com texto claro de que não tem volta
  const zona = h('div', { class: 'apagar' });
  const etapa0 = () => zona.replaceChildren(h('button', { class: 'perigo grande', onclick: etapa1 }, 'Apagar todos os dados'));
  const etapa1 = () => zona.replaceChildren(h('div', { class: 'aviso-perigo' }, 'Isso apaga o seu nome, as fichas, o histórico (com o cardio e as férias) e as cargas deste telefone. Não dá para desfazer.'),
    h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: etapa0 }, 'Cancelar'), h('button', { class: 'perigo', onclick: etapa2 }, 'Continuar')));
  const etapa2 = () => zona.replaceChildren(h('div', { class: 'aviso-perigo' }, 'Última confirmação: tudo será apagado agora e o app volta para a tela do nome. Faça um backup antes se quiser guardar uma cópia.'),
    h('div', { class: 'acoes' }, h('button', { class: 'sec', onclick: etapa0 }, 'Voltar'), h('button', { class: 'perigo', onclick: apagarTudo }, 'Apagar tudo agora')));
  etapa0();
  const copia = copiaGuardada();
  const restaurarCopia = copia ? h('button', { class: 'sec', id: 'restaurar-copia', onclick: async () => {
    const e = copia.estado, quando = L.dataCompleta(L.dataDaCopia(copia));
    if (!(await confirmarFolha('Restaurar a cópia?', `Vai SUBSTITUIR tudo que está no app agora pelos dados de ${quando} (versão ${copia.versaoOrigem}): ${e.treinos.length} treinos e ${e.historico.length} registros de histórico. O que você fez depois dessa data some. Se quiser, exporte um backup do estado atual antes.`, 'Restaurar', true))) return;
    gravarLS(CHAVE_DESCARTADOS, L.exportar(estado));
    definirEstado(copia.estado); salvar(); ultimaBarra.clear(); avisar('Cópia restaurada.'); redesenhar();
  } }, `${copia.motivo === 'troca-ficha' ? 'Restaurar a ficha de antes de trocar' : copia.motivo === 'ficha' ? 'Restaurar a ficha de antes de importar' : copia.motivo === 'importar' ? 'Restaurar o que havia antes de importar o backup' : 'Restaurar cópia de antes da atualização'} (${L.dataCompleta(L.dataDaCopia(copia)).slice(0, 5)})`) : null;
  const lemb = lembreteAtual(), ultimo = lerLS(CHAVE_BACKUP);
  const avisoBackup = lemb.mostrar ? h('div', { class: 'lembrete', id: 'lembrete-backup', role: 'status' },
    h('div', { class: 'cresce' }, h('b', {}, 'Faça um backup'), h('div', { class: 'mudo' }, lemb.motivo === 'nunca' ? 'Você ainda não salvou nenhum backup dos seus treinos.' : `${L.textoLembrete(lemb)}, e há treinos novos.`)),
    h('button', { class: 'sec mini', onclick: () => salvarBackup() }, 'Salvar backup')) : null;
  tela.append(h('h1', {}, 'Mais'), h('p', { class: 'sub' }, 'Nome, backup e ajustes'), avisoBackup,
    h('h2', { class: 'mais-sec' }, 'Trocar nome'), h('div', { class: 'card' }, h('div', { class: 'linha' }, campo, salvarNome)),
    h('h2', { class: 'mais-sec' }, 'Backup'), h('div', { class: 'card' }, h('div', { class: 'mudo' }, 'Salva um arquivo com fichas, histórico, cardio, férias, peso e nome. No iPhone, escolha "Salvar em Arquivos" (iCloud Drive). Importar substitui tudo.'),
      h('div', { class: 'mudo', id: 'ultimo-backup', style: 'margin-top:6px' }, ultimo && /^\d{4}-\d{2}-\d{2}$/.test(ultimo) ? `Último backup: ${L.dataCompleta(ultimo)}` : 'Você ainda não salvou nenhum backup.'),
      h('div', { class: 'acoes' }, h('button', { id: 'salvar-backup', onclick: () => salvarBackup() }, 'Salvar backup'), h('button', { class: 'sec', onclick: () => arq.click() }, 'Importar')), restaurarCopia, arq, msg),
    h('h2', { class: 'mais-sec' }, 'Seus dados'), h('div', { class: 'card' }, h('div', { class: 'mudo' }, 'Uma planilha com cada série do histórico (abre no Numbers e no Excel). Não leva nome nem peso corporal.'),
      h('div', { class: 'acoes' }, h('button', { class: 'sec', id: 'exportar-planilha', onclick: () => exportarPlanilha() }, 'Exportar histórico (planilha)')),
      h('div', { class: 'mudo', id: 'estado-copias', style: 'margin-top:14px' }, 'Cópias automáticas: verificando…'), h('button', { class: 'sec', id: 'ver-copias', style: 'width:100%;margin-top:10px', onclick: abrirCopias }, 'Ver cópias automáticas')),
    h('h2', { class: 'mais-sec' }, 'Meta semanal'), h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Treinos por semana (aparece em Hoje)'), meta),
    ...blocoFerias(),
    h('h2', { class: 'mais-sec' }, 'Som e vibração'), h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Avisar o fim do descanso com bipe e vibração'), chave),
    h('h2', { class: 'mais-sec' }, 'Tela'), h('a', { class: 'card linha', id: 'abrir-aparencia', href: '#/aparencia' }, h('div', { class: 'cresce' }, h('div', { class: 'nome' }, 'Aparência e conforto'), h('div', { class: 'mudo' }, 'Tema, cor e outros ajustes')), ico('seta')),
    h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Manter a tela acesa durante o treino'), chaveTela),
    h('div', { class: 'card linha' }, h('div', { class: 'cresce mudo' }, 'Modo uma mão', h('div', { class: 'pequeno' }, 'Na tela do exercício, as séries, o descanso e o anterior/próximo ficam na metade de baixo.')), chaveMao),
    h('h2', { class: 'mais-sec' }, 'Sobre o app'), h('div', { class: 'card' },
      h('div', { class: 'mudo' }, `MeuTreino, versão ${VERSAO_APP}`), h('div', { class: 'mudo' }, 'Animações: personagem 3D Quaternius (CC0)'), h('div', { class: 'mudo' }, 'Seus dados ficam só neste telefone.'),
      h('a', { class: 'btn sec', id: 'abrir-ajuda', style: 'margin-top:12px;width:100%', href: '#/ajuda' }, ico('ajuda'), 'Ajuda'),
      h('button', { class: 'sec', id: 'ver-novidades', style: 'margin-top:12px;width:100%', onclick: () => abrirNovidades(NOVIDADES) }, 'O que há de novo')),
    h('h2', { class: 'mais-sec' }, 'Zona de risco'), h('div', { class: 'card' }, zona));
  pintarEstadoCopias();
}
// Mede em px o que o iOS reserva (env(safe-area-inset-*)) lendo o padding calculado de um elemento de teste.
const sonda = document.createElement('div');
sonda.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom) 0';
// Rede de segurança do iOS standalone: se o WebView ficou mais curto que a tela, a nav não reserva o safe-bottom de novo.
function aplicarPadNav() {
  if (!sonda.isConnected) document.body.append(sonda);
  const cs = getComputedStyle(sonda);
  const safeTop = parseFloat(cs.paddingTop) || 0, safeBottom = parseFloat(cs.paddingBottom) || 0;
  const retrato = innerHeight >= innerWidth;
  const standalone = navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;
  const alturaTela = Math.max(screen.height, screen.width);
  // idêntico à 0.11.1: o padding da nav vem só de paddingInferiorNav; o resto é só diagnóstico
  const padNav = retrato ? L.paddingInferiorNav({ standalone, alturaTela, innerH: innerHeight, safeTop, safeBottom }) : safeBottom;
  document.documentElement.style.setProperty('--pad-nav', padNav + 'px');
}
for (const ev of ['load', 'resize', 'orientationchange', 'pageshow']) window.addEventListener(ev, aplicarPadNav);
aplicarPadNav();
// ---------- Como fazer? (técnica do exercício) ----------
export let gruposMusc = null; // dados/grupos.json (exercício → grupo muscular)
export let tecnicas = null; // dados/como-fazer.json, chave = id da animação
export let biblioteca = null; // dados/biblioteca.json (catálogo da Biblioteca de exercícios)
export const SECOES = [['ajuste', 'Ajuste do aparelho'], ['posicao', 'Posição inicial'], ['execucao', 'Execução'], ['cuidados', 'Cuidados']];
export function abrirTecnica(e) {
  const t = tecnicas[e.anim];
  const corpo = [];
  for (const [chave, rotulo] of SECOES) corpo.push(h('h3', {}, rotulo), h('ul', { class: 'lista-tec' }, t[chave].map((x) => h('li', {}, x))));
  corpo.push(h('h3', {}, 'Respiração'), h('p', { class: 'resp' }, t.respiracao),
    h('p', { class: 'mudo nota-tec' }, 'Orientação geral. Em caso de dor, pare e fale com o professor da academia.'));
  montarFolha('Como fazer: ' + e.nome, corpo, h('button', { class: 'grande', onclick: fecharFolha }, 'Entendi'));
}
async function apagarTudo() {
  for (const k of [CHAVE, CHAVE_COPIA, CHAVE_DESCARTADOS, CHAVE_BACKUP, CHAVE_BACKUP_EM, CHAVE_CARTAO, CHAVE_AGENDA, CHAVE_INSTALAR, CHAVE_DESCANSO]) localStorage.removeItem(k); // apagar tudo apaga também as cópias e as preferências
  if (!(await CP.apagarCopias())) console.warn('Cópias automáticas não puderam ser apagadas');
  try { definirDesc(null); tickDescanso(); } catch { /* sem cronômetro */ }
  definirEstado(await estadoNovo());
  ultimaBarra.clear(); salvar(); irSemHistorico(['']); desenhar(true);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && folha.classList.contains('aberta')) fecharFolha(); });
