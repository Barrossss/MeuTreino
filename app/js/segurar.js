// Botões de − e +: um toque muda 1; segurar continua mudando, sem tocar várias vezes.
export const ESPERA = 450, CADA = 110; // ms até começar a repetir e entre uma repetição e outra

/** Liga o botão a `fazer`: toque, teclado e segurar. Solta sozinho se o dedo sair do botão ou se a tela mudar. */
export function repetirAoSegurar(botao, fazer, { espera = ESPERA, cada = CADA } = {}) {
  let relogio = null, repetiu = false;
  const parar = () => { clearTimeout(relogio); relogio = null; if (repetiu) setTimeout(() => { repetiu = false; }, 350); }; // o clique que vem ao soltar não conta mais um
  botao.addEventListener('pointerdown', (ev) => {
    if (ev.button) return;
    clearTimeout(relogio); repetiu = false;
    const vai = () => { if (botao.isConnected === false || botao.disabled) { parar(); return; } repetiu = true; fazer(); relogio = setTimeout(vai, cada); };
    relogio = setTimeout(vai, espera);
  });
  for (const nome of ['pointerup', 'pointerleave', 'pointercancel']) botao.addEventListener(nome, parar);
  botao.addEventListener('contextmenu', (ev) => ev.preventDefault()); // segurar não abre o menu do celular
  botao.addEventListener('click', () => { if (repetiu) { repetiu = false; return; } fazer(); });
  return botao;
}
