// Leitura dos arquivos de dados do app (grupos musculares, "Como fazer", Biblioteca, cardio) na abertura.
// Todos ao mesmo tempo e cada um com prazo: um pedido que não responde não pode deixar o app preso na tela de abertura.
// Antes eram lidos um depois do outro, sem prazo. Quem chega depois do prazo ainda é aproveitado (aoChegar).
export const PRAZO = 4000;

/** Descanso guardado para o caso de o celular fechar o app no meio dele: { fim, total }. Terminou há pouco (até 2 min): ainda mostra "Hora da próxima série!". Velho ou estranho: null. */
export function descansoGuardado(texto, agora = Date.now()) {
  let d = null; try { d = JSON.parse(texto); } catch { /* vazio ou ilegível */ }
  if (!d || !Number.isFinite(d.fim) || !(d.total >= 1 && d.total < 7200) || d.fim - agora > 7200000 || agora - d.fim > 120000) return null;
  return { fim: d.fim, total: d.total, avisou: d.fim <= agora }; // se já acabou, não toca o som atrasado
}

/** Aviso de fim do descanso esquecido na tela: some sozinho 5 minutos depois (a série já não está mais esperando). */
export const FECHA_SOZINHO = 300;
export const descansoEsquecido = (fim, agora = Date.now()) => agora - fim >= FECHA_SOZINHO * 1000;

export async function lerArquivos(arquivos, { buscar = (u) => fetch(u), prazo = PRAZO, aoChegar = () => {} } = {}) {
  const lidos = {};
  const ler = async (url) => { const r = await buscar(url); if (r.ok === false) throw new Error(`${url}: ${r.status}`); return r.json(); };
  await Promise.all(Object.entries(arquivos).map(([nome, url]) => new Promise((segue) => {
    let passou = false;
    const relogio = setTimeout(() => { passou = true; lidos[nome] = null; segue(); }, prazo);
    ler(url).catch(() => null).then((v) => { // com erro, a tela que usa o arquivo avisa
      if (passou) { if (v !== null) aoChegar(nome, v); return; }
      clearTimeout(relogio); lidos[nome] = v; segue();
    });
  })));
  return lidos;
}
