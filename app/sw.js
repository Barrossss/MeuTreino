// Service worker do MeuTreino: guarda o app e as animações para uso offline.
const VERSAO = 'meutreino-v29';
const BASE = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/logica.js', 'js/forca.js', 'js/exportar.js', 'js/treino.js', 'js/novidades.js', 'js/conquistas.js', 'js/qr.js', 'js/biblioteca.js', 'dados/biblioteca.json', 'js/musculos.js', 'dados/grupos.json', 'dados/ficha-inicial.json', 'dados/ficha-masculina.json', 'dados/como-fazer.json',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(BASE)));
  // não chama skipWaiting sozinho: a versão nova espera até a pessoa tocar em "atualizar" (mensagem SKIP_WAITING)
});
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const guardado = await cache.match(req, { ignoreSearch: true });
    // atualiza em segundo plano; só guarda respostas boas (não 404)
    const rede = fetch(req).then((r) => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => null);
    if (guardado) { e.waitUntil(rede); return guardado; }
    const r = await rede;
    if (r) return r;
    if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
    return Response.error();
  })());
});
