# MeuTreino

App de treino pessoal para iPhone, instalado como app web (PWA), sem App Store.
Mostra a ficha do dia, exercícios, séries, repetições, carga e vídeo de cada exercício; você marca o que fez.

App no ar em https://barrossss.github.io/MeuTreino/. Veja `CHANGELOG.md` e `docs/MANUAL.md`.

## App (`app/`)
HTML/CSS/JS puro, sem build. Para testar localmente: sirva a pasta `app/` por HTTP (ex.: `npx serve app` ou qualquer servidor estático) e abra no navegador em largura de iPhone.
Testes da lógica: `node --test testes/`. Testes de tela (precisam de Chrome ou Edge instalado, sem baixar nada): `node testes/telas-paralelo.mjs` (tudo, em cinco partes ao mesmo tempo) ou `node testes/telas.mjs` (`CAPTURAS=pasta` salva imagens; `NAVEGADOR=caminho` escolhe o navegador). Servidor local do app: `node testes/servidor-estatico.mjs`. Ícones: `node testes/gerar-icones.mjs`. Modo de uso: `docs/MANUAL.md`.
