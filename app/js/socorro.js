// Carregado antes do app (script comum, não módulo). Fica num arquivo próprio para a regra de segurança da página (CSP) proibir código embutido.
// Rede de segurança: se o app não abrir (arquivo faltando sem internet, por exemplo), nunca fica a tela em branco. Se já há uma versão
// inteira baixada esperando, passa para ela; senão, explica e deixa tentar de novo. Os dados ficam no aparelho e não são tocados aqui.
(function () {
  var pedido = false;
  function aberto() { return document.documentElement.dataset.app === 'ok'; }
  function mostrar() {
    if (aberto()) return;
    document.getElementById('tela').innerHTML = '<div class="boas-vindas" id="socorro"><h1>O app não abriu</h1><p class="sub">Faltou baixar uma parte. Conecte à internet e toque no botão. Seus treinos estão guardados neste aparelho.</p><button class="grande" id="socorro-tentar">Tentar de novo</button></div>';
    document.getElementById('socorro-tentar').onclick = function () { sessionStorage.removeItem('socorro'); location.reload(); };
  }
  window.socorro = function () {
    if (pedido || aberto()) return; pedido = true;
    if (!navigator.serviceWorker) { mostrar(); return; }
    navigator.serviceWorker.getRegistration().then(function (r) {
      if (!r || !r.waiting || sessionStorage.getItem('socorro')) { mostrar(); return; }
      sessionStorage.setItem('socorro', '1'); // uma vez só: não entra em laço
      navigator.serviceWorker.addEventListener('controllerchange', function () { location.reload(); });
      r.waiting.postMessage({ type: 'SKIP_WAITING' });
      setTimeout(mostrar, 4000);
    }).catch(mostrar);
  };
  window.addEventListener('error', function (e) { if (!aberto() && !(e.target && e.target.tagName === 'IMG')) window.socorro(); }, true);
  setTimeout(function () { if (!aberto()) window.socorro(); }, 15000);
})();
