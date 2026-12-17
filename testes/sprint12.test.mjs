// Sprint 12 (0.12.0): supersérie, aquecimento, exercício por tempo, troca do dia, ficha por link, imagem do treino, migração do esquema.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/js/logica.js';
import { gerarQR, qrParaSvg } from '../app/js/qr.js';

const ex = (id, extra = {}) => L.normalizarExercicio({ id, nome: 'Ex ' + id, series: 3, reps: '10', carga: 20, descanso: 60, anim: '', ...extra });
const treino = (exs, id = 't1') => ({ id, nome: 'Dia', descricao: 'd', exercicios: exs });
const estadoCom = (exs) => ({ ...L.estadoVazio(), nome: 'Ana', treinos: [treino(exs)], semana: [null, 't1', null, null, null, null, null] });

// ---------- supersérie ----------
test('supersérie: só pares; último sem par e par dentro de par são corrigidos', () => {
  const l = [ex('a', { superserie: true }), ex('b', { superserie: true }), ex('c', { superserie: true })];
  const n = L.normalizarSuperseries(l);
  assert.deepEqual(n.map((e) => e.superserie), [true, false, false]); // b é o 2º do par: não abre outro; c é o último
  assert.equal(L.normalizarSuperseries(n), n, 'lista já correta volta igual');
  assert.deepEqual(L.paresSuperserie(l), [[0, 1]]);
  assert.deepEqual([...L.rotulosSuperserie(l)], [['a', 'A1'], ['b', 'A2']]);
});

test('supersérie: letras seguem a ordem (A, B) e o agrupamento do treino junta os pares', () => {
  const l = [ex('a', { superserie: true }), ex('b'), ex('c'), ex('d', { superserie: true }), ex('e')];
  const g = L.agruparTreino(l);
  assert.deepEqual(g.map((x) => [x.superserie, x.itens.map((i) => i.rotulo)]), [['A', ['A1', 'A2']], [null, [null]], ['B', ['B1', 'B2']]]);
  assert.deepEqual(L.parDaSuperserie(l, 'c'), null);
  assert.deepEqual(L.parDaSuperserie(l, 'd').map((e) => e.id), ['d', 'e']);
});

test('supersérie: só dá para juntar com o próximo se existe próximo e o anterior não abriu par', () => {
  const l = [ex('a', { superserie: true }), ex('b'), ex('c')];
  assert.equal(L.podeJuntarComProximo(l, 'a'), true);
  assert.equal(L.podeJuntarComProximo(l, 'b'), false, 'b já é o 2º de um par');
  assert.equal(L.podeJuntarComProximo(l, 'c'), false, 'último');
});

test('supersérie: fluxo A1 → A2 → descanso único (o do segundo) → A1; desfazer volta ao normal', () => {
  const l = [ex('a', { superserie: true, descanso: 30, series: 2 }), ex('b', { descanso: 90, series: 2 })];
  let s = L.iniciarSessao(treino(l));
  const marca = (id, i) => { s = L.alternarSerie(s, id, i).sessao; return L.passoDepoisDeMarcar(l, s, id); };
  assert.deepEqual(marca('a', 0), { descanso: 0, ir: 'b' });   // A1 → A2 sem descanso
  assert.deepEqual(marca('b', 0), { descanso: 90, ir: 'a' });  // depois de A2: descanso do segundo e volta para A1
  assert.deepEqual(marca('a', 1), { descanso: 0, ir: 'b' });
  assert.deepEqual(marca('b', 1), { descanso: 0, ir: null });  // acabou: sem descanso
  // desfazer a supersérie: cada um descansa o seu
  const solto = l.map((e) => ({ ...e, superserie: false }));
  const s2 = L.alternarSerie(L.iniciarSessao(treino(solto)), 'a', 0).sessao;
  assert.deepEqual(L.passoDepoisDeMarcar(solto, s2, 'a'), { descanso: 30, ir: null });
});

test('supersérie com números de séries diferentes: quem acabou sai da alternância', () => {
  const l = [ex('a', { superserie: true, series: 1 }), ex('b', { series: 3, descanso: 45 })];
  let s = L.iniciarSessao(treino(l));
  s = L.alternarSerie(s, 'a', 0).sessao;
  assert.deepEqual(L.passoDepoisDeMarcar(l, s, 'a'), { descanso: 0, ir: 'b' });
  s = L.alternarSerie(s, 'b', 0).sessao;
  assert.deepEqual(L.passoDepoisDeMarcar(l, s, 'b'), { descanso: 45, ir: null }, 'A1 já acabou: fica em A2');
});

// ---------- aquecimento ----------
test('aquecimento: 0 a 3, aparece na sessão e fica fora de progresso, marcas, volume, recorde, última vez e carga da ficha', () => {
  assert.equal(ex('a', { aquecimento: 9 }).aquecimento, 3);
  assert.equal(ex('a', { aquecimento: -2 }).aquecimento, 0);
  const l = [ex('a', { aquecimento: 2, carga: 40 })];
  let s = L.iniciarSessao(treino(l));
  assert.deepEqual(s.aquec.a, [false, false]);
  s = L.alternarAquecimento(s, 'a', 0).sessao; s = L.alternarAquecimento(s, 'a', 1).sessao;
  assert.deepEqual(s.aquec.a, [true, true]);
  assert.deepEqual(L.progresso(s), { feitas: 0, total: 3 }, 'aquecimento não entra no progresso');
  assert.equal(L.sessaoTemMarcas(s), false);
  assert.equal(L.alternarAquecimento(s, 'a', 5).sessao, s);
  s = L.definirCarga(L.alternarSerie(s, 'a', 0).sessao, 'a', 50);
  const e = L.concluirSessao({ ...estadoCom(l), sessao: s }, new Date('2026-12-14T10:30:00Z'));
  const reg = e.historico[0].exercicios[0];
  assert.equal(reg.seriesFeitas, 1); assert.equal(reg.seriesTotal, 3, 'o total só tem séries de trabalho');
  assert.equal(L.volumeTotal(e.historico[0]), 50 * 1 * 10, 'volume sem o aquecimento');
  assert.equal(JSON.stringify(e.historico[0]).includes('aquec'), false, 'nada de aquecimento no histórico');
  assert.deepEqual(L.ultimaVez(e.historico, 'Ex a'), { data: e.historico[0].data, carga: 50, seriesFeitas: 1, seriesTotal: 3 });
  assert.equal(L.sugestaoCarga(L.ultimaVez(e.historico, 'Ex a'), 50), null, 'séries incompletas: sem sugestão');
  assert.equal(L.recordesDoDia(e.historico, e.historico[0]).length, 0);
});

// ---------- tipo tempo ----------
test('exercício por tempo: padrão, tempo feito, histórico e evolução em segundos', () => {
  const t = ex('p', { tipo: 'tempo', tempo: 30, carga: null });
  assert.equal(t.tipo, 'tempo'); assert.equal(t.tempo, 30);
  assert.equal(ex('q').tipo, 'reps'); assert.equal(ex('q').tempo, null);
  assert.equal(ex('r', { tipo: 'tempo' }).tempo, L.TEMPO_PADRAO);
  assert.equal(L.descricaoSeries(t), '3 × 30 s'); assert.equal(L.descricaoSeries(ex('q')), '3 × 10');
  assert.equal(L.tempoDaSerie(0, 30), 30, 'sem cronômetro: o tempo alvo');
  assert.equal(L.tempoDaSerie(41.6, 60), 42);
  const dia = (n, seg, data) => {
    let s = L.iniciarSessao(treino([t]), new Date(data + 'T09:00:00Z'));
    s = L.alternarSerie(s, 'p', 0, seg).sessao; s = L.alternarSerie(s, 'p', 1, seg + 5).sessao;
    return L.concluirSessao({ ...estadoCom([t]), historico: n, sessao: s }, new Date(data + 'T09:30:00Z'));
  };
  let e = dia([], 30, '2026-12-01'); e = dia(e.historico, 40, '2026-12-08');
  const reg = e.historico[0].exercicios[0];
  assert.equal(reg.tipo, 'tempo'); assert.equal(reg.tempo, 45, 'o melhor tempo entre as séries'); assert.deepEqual(reg.tempos, [40, 45]);
  const ev = L.evolucao(e.historico, 'Ex p');
  assert.equal(ev.tipo, 'tempo'); assert.deepEqual(ev.pontos.map((p) => p.carga), [35, 45]); assert.equal(ev.variacao, 10);
  assert.deepEqual(L.exerciciosNoHistorico(e.historico), [{ nome: 'Ex p', n: 2 }]);
  assert.equal(L.formatarValor(45, 'tempo'), '45 s'); assert.equal(L.formatarValor(42.5), '42,5 kg');
  assert.equal(L.formatarVariacao(10, 'tempo'), '+10 s'); assert.equal(L.formatarVariacao(-2.5), '−2,5 kg');
  assert.equal(L.dadosGrafico(e.historico, 'Ex p').tipo, 'tempo');
  assert.deepEqual(L.recordesDoDia(e.historico, e.historico[0]), [{ nome: 'Ex p', carga: 45, anterior: 35, tipo: 'tempo' }], 'recorde de tempo');
  assert.equal(L.volumeTotal(e.historico[0]), 0, 'tempo não entra no volume');
  assert.equal(L.ultimaVez(e.historico, 'Ex p').tempo, 45);
  // desmarcar apaga o tempo
  let s = L.alternarSerie(L.iniciarSessao(treino([t])), 'p', 0, 33).sessao;
  assert.equal(s.tempos.p[0], 33);
  s = L.alternarSerie(s, 'p', 0).sessao; assert.equal(s.tempos.p[0], null);
});

// ---------- trocar hoje ----------
test('trocar hoje: vale só para o treino em andamento; a ficha não muda; o histórico leva o exercício feito de verdade', () => {
  const l = [ex('a', { nome: 'Leg press', anim: 'leg-press-45', carga: 100, nota: 'banco 4' }), ex('b', { nome: 'Extensora', anim: 'cadeira-extensora', carga: 30 })];
  const base = estadoCom(l);
  let s = L.iniciarSessao(base.treinos[0]);
  const op = L.opcoesDeTroca(base.treinos[0], 'a');
  assert.deepEqual(op.daFicha.map((e) => e.nome), ['Extensora']);
  assert.equal(op.animacoes.length, L.ANIMACOES.length); assert.equal(L.ANIMACOES.length, 21);
  const r = L.trocarExercicioHoje(s, 'a', { nome: 'Agachamento no smith', anim: 'agachamento-smith', carga: null });
  assert.equal(r.trocou, true); s = r.sessao;
  const ef = L.treinoEfetivo(base.treinos[0], s);
  assert.equal(ef.exercicios[0].nome, 'Agachamento no smith'); assert.equal(ef.exercicios[0].anim, 'agachamento-smith');
  assert.equal(ef.exercicios[0].nota, undefined, 'a anotação é do exercício da ficha');
  assert.equal(ef.exercicios[0].id, 'a', 'o lugar na sessão continua o mesmo');
  assert.equal(base.treinos[0].exercicios[0].nome, 'Leg press', 'a ficha não mudou');
  assert.equal(s.cargas.a, null);
  s = L.definirCarga(L.alternarSerie(s, 'a', 0).sessao, 'a', 60);
  assert.equal(L.trocarExercicioHoje(s, 'a', { nome: 'Outro' }).trocou, false, 'com séries marcadas não troca');
  assert.equal(L.desfazerTrocaHoje(s, 'a', l[0]), s, 'com séries marcadas não desfaz');
  const e = L.concluirSessao({ ...base, sessao: s }, new Date('2026-12-14T10:30:00Z'));
  assert.equal(e.historico[0].exercicios[0].nome, 'Agachamento no smith'); assert.equal(e.historico[0].exercicios[0].trocado, true);
  assert.equal(e.treinos[0].exercicios[0].nome, 'Leg press'); assert.equal(e.treinos[0].exercicios[0].carga, 100, 'a carga da ficha não muda');
  // troca por exercício da ficha que é por tempo, e desfazer
  let s2 = L.iniciarSessao(base.treinos[0]);
  s2 = L.trocarExercicioHoje(s2, 'a', { nome: 'Prancha', anim: 'prancha', tipo: 'tempo', tempo: 45 }).sessao;
  assert.equal(L.treinoEfetivo(base.treinos[0], s2).exercicios[0].tipo, 'tempo');
  s2 = L.desfazerTrocaHoje(s2, 'a', l[0]);
  assert.equal(L.treinoEfetivo(base.treinos[0], s2).exercicios[0].nome, 'Leg press'); assert.equal(s2.cargas.a, 100);
});

// ---------- migração do esquema ----------
test('esquema 2: dados da 0.11.1 (esquema 1) abrem sem perder nada e ganham os campos novos', () => {
  const v1 = JSON.stringify({ app: 'MeuTreino', versao: 1, nome: 'Ana', config: { som: false, telaAcesa: true, luzMovimento: true },
    treinos: [{ id: 't', nome: 'D', descricao: 'x', exercicios: [{ id: 'e', nome: 'Supino', series: 4, reps: '8-10', carga: 42.5, descanso: 90, anim: 'supino-maquina', nota: 'banco 3' }] }],
    semana: [null, 't', null, null, null, null, null],
    historico: [{ id: 'h', data: '2026-12-01', treinoId: 't', treinoNome: 'D', exercicios: [{ nome: 'Supino', carga: 40, seriesFeitas: 4, seriesTotal: 4, reps: '8-10' }] }],
    sessao: { treinoId: 't', data: '2026-12-17', iniciadoEm: '2026-12-17T10:00:00.000Z', feitas: { e: [true, false, false, false] }, cargas: { e: 42.5 } } });
  const e = L.importar(v1);
  assert.equal(e.versao, 2); assert.equal(e.nome, 'Ana');
  assert.deepEqual(e.config, { som: false, telaAcesa: true, luzMovimento: true, umaMao: false });
  assert.deepEqual(e.treinos[0].exercicios[0], { id: 'e', nome: 'Supino', series: 4, reps: '8-10', carga: 42.5, descanso: 90, anim: 'supino-maquina', nota: 'banco 3',
    aquecimento: 0, tipo: 'reps', tempo: null, superserie: false });
  assert.deepEqual(e.historico, JSON.parse(v1).historico, 'histórico intacto');
  assert.deepEqual(e.sessao.feitas, { e: [true, false, false, false] }); assert.equal(e.sessao.cargas.e, 42.5);
  assert.deepEqual(e.sessao.aquec, { e: [] }); assert.deepEqual(e.sessao.tempos, { e: [null, null, null, null] }); assert.deepEqual(e.sessao.trocas, {});
  assert.deepEqual(L.importar(L.exportar(e)), e, 'ida e volta no esquema 2');
  assert.throws(() => L.importar(JSON.stringify({ ...JSON.parse(v1), versao: 3 })), /mais nova/);
  assert.equal(L.migrar({ versao: 2, config: {} }).versao, 2);
});

test('esquema 2: backup antigo com cópia de segurança (lerCopia) e conferirDados continuam funcionando', () => {
  const v1 = JSON.stringify({ app: 'MeuTreino', versao: 1, nome: 'Ana', treinos: [{ id: 't', nome: 'D', exercicios: [{ id: 'e', nome: 'X', series: 3, reps: '10', carga: 20, descanso: 60 }] }], semana: [null, null, null, null, null, null, null], historico: [{ id: 'h', data: '2026-12-01', treinoNome: 'D', exercicios: [] }] });
  const c = L.lerCopia(L.textoDaCopia(L.montarCopia({ dados: v1, versaoOrigem: '0.11.1' })));
  assert.ok(c); assert.equal(c.estado.versao, 2);
  assert.equal(L.conferirDados(L.importar(v1), c).ok, true);
});

test('sessão em andamento ganha espaço para exercício novo na ficha (aquecimento, tempos, carga)', () => {
  let s = L.iniciarSessao(treino([ex('a')]));
  s = L.sessaoComExercicio(s, ex('b', { aquecimento: 2, series: 2, carga: 15 }));
  assert.deepEqual(s.feitas.b, [false, false]); assert.deepEqual(s.aquec.b, [false, false]); assert.deepEqual(s.tempos.b, [null, null]); assert.equal(s.cargas.b, 15);
  assert.equal(L.sessaoComExercicio(s, ex('b')), s);
});

// ---------- ficha por link ----------
const fichaDeTeste = () => {
  const e = estadoCom([ex('a', { superserie: true, aquecimento: 2, nota: 'banco 4', anim: 'prancha' }), ex('b', { tipo: 'tempo', tempo: 40, carga: null, series: 4 }), ex('c')]);
  e.treinos.push({ id: 't2', nome: 'Dia B ção', descricao: 'segundo', icone: 'perna', exercicios: [ex('d')] });
  e.semana = [null, 't1', null, 't2', null, 't1', null];
  e.historico = [{ id: 'h', data: '2026-12-01', treinoNome: 'Dia', exercicios: [] }];
  e.nome = 'Maria Segredo';
  return e;
};

test('ficha por link: ida e volta preserva a ficha e a semana; histórico, nome e preferências ficam de fora', async () => {
  const e = fichaDeTeste();
  const token = await L.codificarFicha(e);
  assert.match(token, /^z\.[A-Za-z0-9_-]+$/);
  const f = await L.decodificarFicha(token);
  assert.equal(f.treinos.length, 2);
  assert.deepEqual(f.treinos.map((t) => t.exercicios.map((x) => { const { id, ...r } = x; return r; })), e.treinos.map((t) => t.exercicios.map((x) => { const { id, ...r } = x; return r; })));
  assert.equal(f.treinos[1].icone, 'perna'); assert.equal(f.treinos[1].nome, 'Dia B ção');
  assert.deepEqual(f.semana, [null, f.treinos[0].id, null, f.treinos[1].id, null, f.treinos[0].id, null]);
  assert.notEqual(f.treinos[0].id, 't1', 'ids novos');
  const cru = JSON.stringify(L.fichaCompartilhavel(e));
  for (const proibido of ['Maria', 'Segredo', 'historico', '2026-12-01', 'som', 'config']) assert.equal(cru.includes(proibido), false, proibido);
  assert.equal(JSON.parse(cru).v, 1, 'campo de versão');
  assert.ok(token.length < 1500, 'link curto: ' + token.length);
});

test('ficha por link: sem compressão (j.) também abre; link corrompido, cortado, de outra coisa ou de versão nova dá aviso amigável', async () => {
  const e = fichaDeTeste();
  const json = JSON.stringify(L.fichaCompartilhavel(e));
  const j = 'j.' + L.bytesParaBase64Url(new TextEncoder().encode(json));
  assert.equal((await L.decodificarFicha(j)).treinos.length, 2);
  const token = await L.codificarFicha(e);
  const amigavel = /link de ficha está incompleto|não é uma ficha|vazia ou incompleta|inválido|mais nova/;
  for (const ruim of ['', 'z.', 'x.abc', 'zabc', 'z.%%%', token.slice(0, 40), token.slice(0, -7), token.slice(0, 20) + 'AAAA' + token.slice(24), 'z.' + 'A'.repeat(300), 'j.' + L.bytesParaBase64Url(new TextEncoder().encode('{nao json')),
    'j.' + L.bytesParaBase64Url(new TextEncoder().encode('{"app":"Outro"}')), 'j.' + L.bytesParaBase64Url(new TextEncoder().encode('[1,2]')), 'j.' + L.bytesParaBase64Url(new TextEncoder().encode('{"app":"MeuTreino-ficha","v":1,"t":[]}')),
    'j.' + L.bytesParaBase64Url(new TextEncoder().encode('{"app":"MeuTreino-ficha","v":1,"t":[{"n":"","e":[]}]}')), 'j.' + L.bytesParaBase64Url(new TextEncoder().encode('{"app":"MeuTreino-ficha","v":1,"t":[{"n":"X","e":[{"s":3}]}]}')),
    'z.' + 'A'.repeat(30000)]) {
    await assert.rejects(() => L.decodificarFicha(ruim), (er) => er instanceof Error && amigavel.test(er.message), 'deveria recusar: ' + String(ruim).slice(0, 30));
  }
  await assert.rejects(() => L.decodificarFicha('j.' + L.bytesParaBase64Url(new TextEncoder().encode(json.replace('"v":1', '"v":2')))), /mais nova/);
  assert.equal(L.base64UrlParaBytes(L.bytesParaBase64Url(Uint8Array.from([0, 250, 251, 255, 1]))).join(), '0,250,251,255,1');
  assert.throws(() => L.base64UrlParaBytes('a+b/'), /inválido/);
});

test('ficha por link: valores absurdos são limitados (séries, descanso, aquecimento, nomes, animação desconhecida)', async () => {
  const sujo = { app: 'MeuTreino-ficha', v: 1, t: [{ n: '  Dia   com   espaços  ', d: 'd', i: 'foguete', e: [{ n: 'X', s: 999, r: '10', p: 99999, q: 7, a: '../../etc', k: 't', m: 999999, j: 1, c: -5 }, { n: 'Y', s: 'abc', r: '', p: 'x' }] }], w: [0, 5, null, null, null, null, 'a'] };
  const f = L.lerFichaCompartilhada(sujo);
  const [x, y] = f.treinos[0].exercicios;
  assert.equal(f.treinos[0].nome, 'Dia com espaços'); assert.equal(f.treinos[0].icone, undefined);
  assert.deepEqual([x.series, x.descanso, x.aquecimento, x.anim, x.tempo, x.carga, x.superserie], [20, 1800, 3, '', 3600, 0, true]);
  assert.deepEqual([y.series, y.reps, y.descanso, y.superserie], [3, '—', 60, false]);
  assert.deepEqual(f.semana, [f.treinos[0].id, null, null, null, null, null, null]);
});

test('ficha por link: substituir troca fichas e semana e limpa o treino em andamento (histórico fica); adicionar só acrescenta dias', async () => {
  const e = fichaDeTeste(); e.sessao = L.iniciarSessao(e.treinos[0]);
  const nova = L.lerFichaCompartilhada({ app: 'MeuTreino-ficha', v: 1, t: [{ n: 'Novo', d: '', e: [{ n: 'Z', s: 2, r: '5', p: 30 }] }], w: [null, 0, null, null, null, null, null] });
  const sub = L.aplicarFicha(e, nova, 'substituir');
  assert.deepEqual(sub.treinos.map((t) => t.nome), ['Novo']); assert.equal(sub.semana[1], nova.treinos[0].id); assert.equal(sub.sessao, null);
  assert.equal(sub.historico.length, 1); assert.equal(sub.nome, 'Maria Segredo');
  const add = L.aplicarFicha(e, nova, 'adicionar');
  assert.deepEqual(add.treinos.map((t) => t.nome), ['Dia', 'Dia B ção', 'Novo']); assert.deepEqual(add.semana, e.semana); assert.ok(add.sessao);
  assert.deepEqual(L.resumoDaFicha(nova), { dias: 1, exercicios: 1 });
  assert.equal(L.importar(L.exportar(sub)).treinos[0].nome, 'Novo', 'resultado é um estado válido');
});

test('link da ficha: monta o endereço com o hash e não duplica #', () => {
  assert.equal(L.montarLinkFicha('https://x.github.io/MeuTreino/', 'z.abc'), 'https://x.github.io/MeuTreino/#/importar-ficha/z.abc');
  assert.equal(L.montarLinkFicha('https://x.github.io/MeuTreino/#/fichas', 'j.e'), 'https://x.github.io/MeuTreino/#/importar-ficha/j.e');
});

// ---------- QR ----------
test('QR: tamanho certo, localizadores nos cantos, versão cresce com o texto, recusa texto enorme, SVG com contraste', () => {
  const q = gerarQR('https://exemplo.com/#/importar-ficha/abc');
  assert.equal(q.tamanho, q.versao * 4 + 17); assert.equal(q.modulos.length, q.tamanho);
  for (const [cx, cy] of [[0, 0], [q.tamanho - 7, 0], [0, q.tamanho - 7]]) {
    assert.equal(q.modulos[cy][cx], true); assert.equal(q.modulos[cy + 3][cx + 3], true); assert.equal(q.modulos[cy + 1][cx + 1], false); assert.equal(q.modulos[cy][cx + 6], true);
  }
  assert.equal(q.modulos[q.tamanho - 8][8], true, 'módulo escuro fixo');
  assert.ok(gerarQR('x'.repeat(400)).versao > q.versao);
  assert.equal(gerarQR('x'.repeat(2900)).versao, 40);
  assert.throws(() => gerarQR('x'.repeat(3000)), /grande demais/);
  const svg = qrParaSvg(q);
  assert.match(svg, /^<svg[^>]+viewBox="0 0 \d+ \d+"/); assert.ok(svg.includes('fill="#fff"') && svg.includes('fill="#000"'));
  assert.deepEqual(gerarQR('igual').modulos, gerarQR('igual').modulos, 'determinístico');
});

// ---------- imagem do treino ----------
test('imagem do treino: números formatados, só o nome escolhido, até 3 recordes e o resto contado', () => {
  const reg = { id: 'h9', data: '2026-12-17', iniciadoEm: '2026-12-17T10:00:00.000Z', concluidoEm: '2026-12-17T10:52:00.000Z', treinoNome: 'Dia 1',
    exercicios: [1, 2, 3, 4].map((n) => ({ nome: 'Ex' + n, carga: 50, seriesFeitas: 3, seriesTotal: 3, reps: '10' })) };
  const antes = { id: 'h1', data: '2026-12-10', concluidoEm: '2026-12-10T10:00:00.000Z', exercicios: [1, 2, 3, 4].map((n) => ({ nome: 'Ex' + n, carga: 40, seriesFeitas: 3, seriesTotal: 3, reps: '10' })) };
  const d = L.dadosImagemTreino(reg, [reg, antes], '  Ana   Maria ');
  assert.equal(d.nome, 'Ana Maria'); assert.equal(d.dia, 'Dia 1'); assert.equal(d.data, '17/12/2026');
  assert.deepEqual(d.numeros, [{ rotulo: 'Duração', valor: '52 min' }, { rotulo: 'Séries', valor: '12/12' }, { rotulo: 'Volume', valor: '6.000 kg' }, { rotulo: 'Recordes', valor: '4' }]);
  assert.deepEqual(d.recordes.map((r) => r.nome), ['Ex1', 'Ex2', 'Ex3']); assert.equal(d.recordes[0].texto, '50 kg'); assert.equal(d.maisRecordes, 1);
  assert.deepEqual(Object.keys(d).sort(), ['data', 'dia', 'maisRecordes', 'nome', 'numeros', 'recordes']);
  const sem = L.dadosImagemTreino({ ...reg, iniciadoEm: undefined, exercicios: [] }, [], '');
  assert.equal(sem.numeros[0].valor, '—'); assert.equal(sem.recordes.length, 0); assert.equal(sem.nome, '');
});

// ---------- tela cheia (barra de status translúcida) ----------
test('medidasShell: iPhone 15 normal, encurtado (iOS 26), SE sem notch, Android S22 e navegador comum', () => {
  // iPhone 15, WebView inteiro: sem extensão; nav reserva só a base segura
  assert.deepEqual(L.medidasShell({ standalone: true, alturaTela: 852, innerH: 852, safeTop: 59, safeBottom: 34 }), { encurtado: false, barra: 'por baixo', alturaApp: null, padNav: 34, padTopo: 59 });
  // iPhone 15, WebView encurtado (innerHeight 793): estende até 852 e a nav fica colada embaixo (reserva a base segura, sem subir)
  assert.deepEqual(L.medidasShell({ standalone: true, alturaTela: 852, innerH: 793, safeTop: 59, safeBottom: 34 }), { encurtado: true, barra: 'por baixo', alturaApp: 852, padNav: 34, padTopo: 59 });
  // iPhone SE (sem notch, safe-top 20 só na barra, base 0)
  assert.deepEqual(L.medidasShell({ standalone: true, alturaTela: 667, innerH: 667, safeTop: 20, safeBottom: 0 }), { encurtado: false, barra: 'por baixo', alturaApp: null, padNav: 0, padTopo: 20 });
  assert.equal(L.medidasShell({ standalone: true, alturaTela: 667, innerH: 647, safeTop: 20, safeBottom: 0 }).encurtado, false, 'diferença pequena (≤ 20) não conta');
  // Android S22 (Chrome/PWA): sem safe-area, não é o caso do iOS
  assert.deepEqual(L.medidasShell({ standalone: true, alturaTela: 780, innerH: 780, safeTop: 0, safeBottom: 0 }), { encurtado: false, barra: 'indefinida', alturaApp: null, padNav: 0, padTopo: 0 });
  assert.equal(L.medidasShell({ standalone: true, alturaTela: 780, innerH: 700, safeTop: 0, safeBottom: 0 }).encurtado, false, 'sem safe-area de cima não estende');
  // navegador comum (fora do modo app): barras do navegador deixam a janela menor que a tela, e isso é normal
  assert.deepEqual(L.medidasShell({ standalone: false, alturaTela: 852, innerH: 660, safeTop: 59, safeBottom: 34 }), { encurtado: false, barra: 'navegador', alturaApp: null, padNav: 34, padTopo: 59 });
  // iOS ainda com a barra `black` antiga (guardada na instalação): o WebView começa abaixo da barra, safe-area de cima = 0 → nada a compensar
  assert.deepEqual(L.medidasShell({ standalone: true, alturaTela: 852, innerH: 806, safeTop: 0, safeBottom: 34 }), { encurtado: false, barra: 'separada', alturaApp: null, padNav: 34, padTopo: 0 });
  assert.deepEqual(L.medidasShell({ standalone: true, alturaTela: 852, innerH: 852, safeTop: -3, safeBottom: -1 }).padNav, 0, 'valor negativo vira 0');
});

test('diagnóstico de tela: texto com os números medidos', () => {
  const m = { standalone: true, innerH: 793, alturaTela: 852, safeTop: 59, safeBottom: 34, ...L.medidasShell({ standalone: true, alturaTela: 852, innerH: 793, safeTop: 59, safeBottom: 34 }) };
  assert.equal(L.textoDiagnosticoTela(m), 'Tela: modo app · innerHeight 793 · screen 852 · topo seguro 59 · base segura 34 · barra: por baixo · padding da nav 34 · altura do app 852 (WebView encurtado)');
  assert.match(L.textoDiagnosticoTela({ standalone: false, innerH: 660.5, alturaTela: 852, safeTop: 0, safeBottom: 0, padNav: 0, alturaApp: null, encurtado: false, barra: 'navegador' }), /navegador · innerHeight 660,5 .* altura do app 100%$/);
});

// ---------- luz que acompanha o movimento (efeito maior, permissão no toque, diagnóstico) ----------
test('luz: dois brilhos, o segundo menor e em sentido contrário; deslocamento de até 90 px; suavização e parada cobrem os dois', () => {
  assert.equal(L.LUZ_MAX, 90);
  const a = L.luzDeInclinacao({ beta: 75, gamma: 45 });
  assert.equal(a.x, 90); assert.equal(a.y, 90); assert.equal(a.x2, -54); assert.equal(a.y2, -54);
  assert.ok(a.opacidade > L.LUZ_BASE.opacidade && a.opacidade2 > L.LUZ_BASE.opacidade2 && a.escala > 1.1);
  assert.deepEqual(L.luzDeInclinacao({ beta: 45, gamma: 0 }), { x: 0, y: 0, escala: 1, opacidade: L.LUZ_BASE.opacidade, x2: -0, y2: -0, opacidade2: L.LUZ_BASE.opacidade2 });
  let atual = { ...L.LUZ_BASE };
  for (let i = 0; i < 400 && !L.luzParada(atual, a); i++) atual = L.suavizarLuz(atual, a);
  assert.ok(L.luzParada(atual, a)); assert.equal(atual.x2, a.x2);
  assert.equal(L.luzParada({ x: 0, y: 0, escala: 1, opacidade: 0.18 }, { ...L.LUZ_BASE }), true, 'luz antiga sem as chaves novas = base');
});

test('luz: sem eventos por 1 s, o próximo toque pede a permissão de novo (uma vez só)', () => {
  const base = { querLuz: true, eventos: 0, msDesdeLigada: 1000, jaPediu: false };
  assert.equal(L.devePedirPermissaoNoToque(base), true);
  assert.equal(L.devePedirPermissaoNoToque({ ...base, msDesdeLigada: 999 }), false, 'ainda cedo');
  assert.equal(L.devePedirPermissaoNoToque({ ...base, eventos: 3 }), false, 'sensor já funciona');
  assert.equal(L.devePedirPermissaoNoToque({ ...base, jaPediu: true }), false, 'uma vez só');
  assert.equal(L.devePedirPermissaoNoToque({ ...base, querLuz: false }), false);
});

test('diagnóstico do sensor: permissão, eventos, últimos beta/gamma e reduzir movimento', () => {
  assert.equal(L.textoDiagnosticoSensor({ ligada: true, permissao: 'granted', eventos: 120, beta: 44.26, gamma: -3, reduzirMovimento: false }),
    'Sensor: luz ligada · permissão granted · eventos 120 · beta 44,3 · gamma -3 · reduzir movimento não');
  assert.equal(L.textoDiagnosticoSensor({ ligada: false, reduzirMovimento: true }), 'Sensor: luz desligada · permissão não pedida nesta abertura · eventos 0 · beta — · gamma — · reduzir movimento sim');
});
