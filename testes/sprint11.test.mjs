import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/js/logica.js';

test('lerNumeroBR: vírgula, ponto, milhar, unidade, lixo', () => {
  assert.equal(L.lerNumeroBR('42,5'), 42.5);
  assert.equal(L.lerNumeroBR('42.5'), 42.5);
  assert.equal(L.lerNumeroBR('1.250,5'), 1250.5);
  assert.equal(L.lerNumeroBR('1,250.5'), 1250.5);
  assert.equal(L.lerNumeroBR('20 kg'), 20);
  assert.equal(L.lerNumeroBR(' 7,'), 7);
  assert.equal(L.lerNumeroBR(35), 35);
  assert.equal(L.lerNumeroBR(''), null);
  assert.equal(L.lerNumeroBR('abc'), null);
  assert.equal(L.lerNumeroBR(null), null);
  assert.equal(L.lerNumeroBR(-3), null);
});

test('lerCarga guarda número (nunca texto) para "42,5" e "42.5"', () => {
  assert.strictEqual(L.lerCarga('42,5'), 42.5);
  assert.strictEqual(L.lerCarga('42.5'), 42.5);
  const s = { feitas: { a: [false] }, cargas: {} };
  assert.strictEqual(L.definirCarga(s, 'a', '42,5').cargas.a, 42.5);
});

test('numeroParaCampo e formatarCarga: vírgula, sem ruído de ponto flutuante', () => {
  assert.equal(L.numeroParaCampo(42.5), '42,5');
  assert.equal(L.numeroParaCampo(40), '40');
  assert.equal(L.numeroParaCampo(0.1 + 0.2), '0,3');
  assert.equal(L.numeroParaCampo(null), '');
  assert.equal(L.numeroParaCampo(''), '');
  assert.equal(L.formatarCarga(42.5), '42,5\u00a0kg');
  assert.equal(L.formatarCarga(null), '—');
  assert.equal(L.formatarVariacao(2.5), '+2,5\u00a0kg');
  assert.equal(L.numeroBR(7.25), '7,25');
  assert.equal(L.formatarVolume(12340), '12.340\u00a0kg');
});

test('lembrete de backup semanal: nunca com histórico; mais de 7 dias COM histórico novo; sem histórico novo não incomoda', () => {
  const hoje = '2026-12-17';
  assert.deepEqual(L.lembreteBackup({ ultimoBackup: null, temHistorico: true, hoje }), { mostrar: true, motivo: 'nunca', dias: null });
  assert.equal(L.lembreteBackup({ ultimoBackup: null, temHistorico: false, hoje }).mostrar, false);
  assert.equal(L.lembreteBackup({ ultimoBackup: '2026-12-10', temHistorico: true, hoje }).mostrar, false); // 7 dias: ainda não
  const antigo = L.lembreteBackup({ ultimoBackup: '2026-12-09', temHistorico: true, historicoNovo: true, hoje }); // 8 dias
  assert.equal(antigo.mostrar, true); assert.equal(antigo.motivo, 'antigo'); assert.equal(antigo.dias, 8);
  assert.equal(L.lembreteBackup({ ultimoBackup: '2026-11-01', temHistorico: true, historicoNovo: false, hoje }).mostrar, false); // antigo, mas nada novo
  assert.equal(L.lembreteBackup({ ultimoBackup: '2026-12-15', temHistorico: true, historicoNovo: true, hoje }).mostrar, false); // recente
  assert.equal(L.lembreteBackup({ ultimoBackup: '2027-01-05', temHistorico: true, hoje }).mostrar, false); // data no futuro
  assert.equal(L.lembreteBackup({ ultimoBackup: 'lixo', temHistorico: false, hoje }).mostrar, false);
  assert.equal(L.lembreteBackup({ ultimoBackup: '2025-12-17', temHistorico: false, hoje }).mostrar, false); // antigo, mas sem histórico: nada a perder
});

test('aviso de versão nova: não aparece na 1ª instalação; recarga só uma vez e só se a pessoa tocou', () => {
  assert.equal(L.mostrarAvisoVersao({ temControlador: false, temEsperando: true }), false);
  assert.equal(L.mostrarAvisoVersao({ temControlador: true, temEsperando: false }), false);
  assert.equal(L.mostrarAvisoVersao({ temControlador: true, temEsperando: true }), true);
  assert.equal(L.deveRecarregar({ pediu: false, jaRecarregou: false }), false);
  assert.equal(L.deveRecarregar({ pediu: true, jaRecarregou: false }), true);
  assert.equal(L.deveRecarregar({ pediu: true, jaRecarregou: true }), false);
});

test('confirmar saída do treino: só ao sair de dia/ex para outra área, com séries marcadas', () => {
  const com = { feitas: { a: [true, false] } }, sem = { feitas: { a: [false] } };
  assert.equal(L.precisaConfirmarSaida('dia', '', com), true);
  assert.equal(L.precisaConfirmarSaida('ex', 'progresso', com), true);
  assert.equal(L.precisaConfirmarSaida('ex', 'dia', com), false);
  assert.equal(L.precisaConfirmarSaida('dia', 'ex', com), false);
  assert.equal(L.precisaConfirmarSaida('dia', '', sem), false);
  assert.equal(L.precisaConfirmarSaida('dia', '', null), false);
  assert.equal(L.precisaConfirmarSaida('mais', '', com), false);
});

test('dados antigos (0.7.1/0.10.0) e backups continuam importando; esquema 2 (migra do 1)', () => {
  assert.equal(L.VERSAO_ESQUEMA, 3); // 0.13.0: esquema 3 (meta semanal e peso), com migração do 1 e do 2
  const velho = JSON.stringify({ app: 'MeuTreino', versao: 1, nome: 'Ana', treinos: [{ id: 't', nome: 'D', exercicios: [{ id: 'e', nome: 'X', series: 3, reps: '10', carga: '42,5', descanso: 60 }] }],
    semana: [null, null, null, null, null, null, null], historico: [{ id: 'h', data: '2026-12-01', treinoNome: 'D', exercicios: [] }] });
  const e = L.importar(velho);
  assert.equal(e.treinos[0].exercicios[0].carga, 42.5);
  assert.equal(e.historico.length, 1);
});
