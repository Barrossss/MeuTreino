// Leitura dos arquivos de dados do app (grupos musculares, "Como fazer", Biblioteca, cardio) na abertura.
// Todos ao mesmo tempo e cada um com prazo: um pedido que não responde não pode deixar o app preso na tela de abertura.
// Antes eram lidos um depois do outro, sem prazo. Quem chega depois do prazo ainda é aproveitado (aoChegar).
export const PRAZO = 4000;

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
