# MeuTreino

App de treino pessoal para iPhone, instalado como app web (PWA), sem App Store.
Mostra a ficha do dia, exercícios, séries, repetições, carga e vídeo de cada exercício; você marca o que fez.

Status: planejamento (v0.0). Veja `CHANGELOG.md` e `docs/MANUAL.md`.

## App (`app/`)
HTML/CSS/JS puro, sem build. Para testar localmente: sirva a pasta `app/` por HTTP (ex.: `npx serve app` ou qualquer servidor estático) e abra no navegador em largura de iPhone.
Testes da lógica: `node --test testes/`. Ícones: `node testes/gerar-icones.mjs`. Modo de uso: `docs/MANUAL.md`.
