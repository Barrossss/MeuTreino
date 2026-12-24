// Service worker do MeuTreino: guarda o app e as animações para uso offline.
// Regra (0.18.0): os arquivos do app (BASE) de uma versão são baixados todos juntos na instalação e NÃO mudam mais. Antes, eles eram
// atualizados um a um em segundo plano; com a internet caindo no meio, sobravam arquivos de versões diferentes e o app abria em branco.
const VERSAO = 'meutreino-v47';
const BASE = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/socorro.js', 'js/abertura.js', 'js/segurar.js', 'js/trilha.js', 'js/tela-inicio.js', 'js/tela-treino.js', 'js/tela-guiado.js', 'js/tela-analises.js', 'js/tela-progresso.js', 'js/tela-editar.js', 'js/tela-fichas.js', 'js/tela-mais.js', 'js/logica.js', 'js/forca.js', 'js/exportar.js', 'js/treino.js', 'js/metas.js', 'js/guiado.js', 'js/copias.js', 'js/analises.js', 'js/montador.js', 'js/agenda.js', 'js/ajuda.js', 'js/conforto.js', 'js/tela-conforto.js', 'js/novidades.js', 'js/conquistas.js', 'js/pausas.js', 'js/cardio.js', 'js/tela-cardio.js', 'js/qr.js', 'js/biblioteca.js', 'dados/biblioteca.json', 'js/musculos.js', 'dados/grupos.json', 'dados/ficha-inicial.json', 'dados/ficha-masculina.json', 'dados/como-fazer.json', 'dados/cardio.json',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/apple-touch-icon.png'];
const caminho = (u) => new URL(u, self.registration.scope).pathname;
const DO_APP = new Set(BASE.map(caminho));

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const novo = await caches.open(VERSAO);
    await novo.addAll(BASE.map((u) => new Request(u, { cache: 'reload' }))); // direto da rede: o cache do navegador pode ter o arquivo da versão anterior
    // miniaturas da biblioteca e do cardio (uns 150 KB ao todo): se alguma falhar, a instalação segue
    const cat = (await (await novo.match('dados/biblioteca.json')).json()).exercicios;
    const cardio = (await (await novo.match('dados/cardio.json')).json()).animacoes; // só as que existem
    await Promise.allSettled([...cat.flatMap((x) => [x.anim, x.animMasc]).filter(Boolean), ...cardio].map((a) => novo.add(`animacoes/mini/${a}.webp`)));
    // As versões até a 0.17.0 misturam arquivos novos no cache antigo: completa o que faltar lá, para elas abrirem sem internet até a pessoa atualizar.
    for (const nome of (await caches.keys()).filter((k) => k.startsWith('meutreino-v') && k !== VERSAO)) {
      const velho = await caches.open(nome);
      for (const u of BASE) if (!(await velho.match(u))) await velho.put(u, await novo.match(u));
    }
  })());
  // não chama skipWaiting sozinho: a versão nova espera até a pessoa tocar em "atualizar" (mensagem SKIP_WAITING)
});
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const novo = await caches.open(VERSAO);
    // só as cópias do próprio app: outros sites no mesmo endereço (barrossss.github.io) têm as deles
    for (const nome of (await caches.keys()).filter((k) => k.startsWith('meutreino-v') && k !== VERSAO)) {
      // as animações já baixadas passam para a versão nova: não gastam internet de novo e continuam funcionando offline
      const velho = await caches.open(nome);
      for (const req of await velho.keys()) if (new URL(req.url).pathname.includes('/animacoes/') && !(await novo.match(req))) await novo.put(req, await velho.match(req));
      await caches.delete(nome);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const guardado = await cache.match(req, { ignoreSearch: true });
    if (guardado && DO_APP.has(url.pathname)) return guardado;
    // animações: usa a guardada e atualiza em segundo plano; só guarda respostas boas (não 404)
    const rede = fetch(req).then((r) => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => null);
    if (guardado) { e.waitUntil(rede); return guardado; }
    const r = await rede;
    if (r) return r;
    if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
    return Response.error();
  })());
});
