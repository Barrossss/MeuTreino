# Regras do projeto (toda sessão lê isto)

- App web instalável (PWA), uso pessoal, no iPhone (Safari > Adicionar à Tela de Início). Sem Mac, sem App Store, sem gasto.
- Dados só no aparelho (localStorage/IndexedDB). Sem login, sem servidor, sem dados pessoais. Deve ter exportar/importar backup.
- Fichas cadastradas dentro do app.
- Vídeos: só licença livre, com fonte e licença registradas em `docs/MIDIA.md`. Nada copiado do YouTube ou de outros apps. Nenhuma marca de terceiros.
- Versão 1: treino do dia, cadastro de fichas, vídeo por exercício, marcar feito, histórico, cronômetro de descanso, evolução de carga.
- Funciona offline (service worker). Código simples (HTML/JS), sem build pesado, a menos que o cérebro decida.
- Só branch main no GitHub (privado). Sessões de trabalho: commit só na própria branch; não fazem push, merge nem publicação.
- Proibido decidir sozinho: gastos, publicação, escopo, aparência final. Registrar dúvidas como Q-xx no relatório.
- Testes: automáticos + conferência no iPhone (descrever em 2-3 passos).
