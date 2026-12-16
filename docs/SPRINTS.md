# Sprints de melhorias (a partir da 0.6.3)

Cada sprint vira uma versão. Uma sessão por sprint, porque todas mexem em `app/js/app.js` e `app/css/app.css`. O cérebro confere, mostra a aparência ao usuário antes de publicar e publica.

## Sprint 7: acabamento e enfeites (versão 0.7.0)
- Tirar a linha de diagnóstico de Mais > Sobre.
- **Enfeites** (sem efeito de vidro):
  - brilho laranja suave atrás da saudação;
  - anel de progresso no cartão do dia com treino em andamento;
  - cabeçalho do treino do dia com faixa em gradiente;
  - ícones de músculo nos cartões dos dias.
- **Cronômetro de descanso** mais bonito:
  - anel que esvazia e números grandes;
  - botões +15 s e −15 s;
  - pular descanso.
- **Tela acesa durante o treino** (Wake Lock), só enquanto houver treino em andamento.
- **Tela de resumo ao concluir** o treino:
  - duração;
  - séries feitas;
  - volume total (carga × repetições);
  - recordes do dia.

## Sprint 8: treino mais inteligente (versão 0.8.0)
- No exercício, mostrar a **última vez**: data, carga e séries feitas.
- **Sugestão de carga**: quando a pessoa fez todas as séries no topo das repetições na última vez, mostrar "Que tal +2,5 kg?". É só uma sugestão, nunca muda nada sozinha.
- **Recorde pessoal** por exercício, com uma pequena comemoração ao bater (sem emoji).
- **Anotação por exercício**, por exemplo "banco na posição 4", que fica salva para a próxima vez.
- **Cronômetro total** do treino no topo da tela do treino do dia.

## Sprint 9: progresso (versão 0.9.0)
- **Gráfico de linha** da carga por exercício, em SVG próprio, sem biblioteca.
- **Calendário do mês** com os dias treinados e a sequência de semanas.
- **Números da semana e do mês**: treinos, séries e volume.

## Sprint 10: fichas (versão 0.10.0)
- Reordenar exercícios arrastando.
- Escolher uma das 21 animações para um exercício cadastrado pela pessoa.
- Descanso padrão por exercício na edição da ficha.
- Duplicar um dia de treino.

## Depois, só quando o usuário pedir ou decidir
- Efeito Liquid Glass.
- Versão oficial da academia: nome e logo da PulseOn. É decisão do usuário e do dono.
- Sincronizar entre aparelhos ou com o professor. Precisa de servidor, envolve custo e dados pessoais, e é decisão do usuário.
