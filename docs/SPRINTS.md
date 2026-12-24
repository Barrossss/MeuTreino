# Sprints de melhorias (a partir da 0.6.3)

Cada sprint vira uma versão. Uma sessão por sprint, porque todas mexem em `app/js/app.js` e `app/css/app.css`. O cérebro confere, mostra a aparência ao usuário antes de publicar e só publica com o OK dele.

## Situação
| Sprint | Versão | Estado |
|---|---|---|
| 7: acabamento e enfeites | 0.7.0 (+0.7.1 correção do Como fazer?) | publicada |
| 8: treino mais inteligente | 0.8.0 | publicada (dentro da 0.11.1) |
| 9: progresso | 0.9.0 | publicada (dentro da 0.11.1) |
| 10: fichas | 0.10.0 | publicada (dentro da 0.11.1) |
| 11: acabamento e confiança | 0.11.0 (+0.11.1 visual fino, cópia ao atualizar, carga em roleta nativa, luz com movimento) | publicada |
| 12: treino na academia | 0.12.0 | publicada (junto com a 13, tela cheia e luz) |
| 13: fichas pelo professor, sem servidor | dentro da 0.12.0 | publicada |
| 14: dados seguros, histórico editável, metas e peso | 0.13.0 | publicada |
| 15 e 16 | 0.14.0 a 0.15.1 | publicadas |
| 17 | 0.16.0 | publicada |
| 18 a 27 e conforto | 0.17.0 a 0.27.0 | publicadas juntas em 23/12/2026 (sem "Montar barra", a pedido) |
| 28: academia cheia, férias e volta | 0.28.0 | publicada em 23/12/2026 |
| 29: exercícios novos e animações de cardio | 0.28.0 | publicada junto com a 28 em 23/12/2026, a pedido |
| Conforto (sem sprint) | 0.29.0 | pronta na branch `conforto-0.29`, em cima da 0.28.0; não publicada |
| Conforto, 2ª rodada | 0.30.0 | pronta na branch `conforto-0.30`, em cima da 0.29.0; não publicada |
| Conforto, 3ª rodada | 0.31.0 | pronta na branch `conforto-0.31`, em cima da 0.30.0; não publicada |
| Conforto, 4ª rodada | 0.32.0 | publicada em 24/12 junto com 0.29 a 0.31 |
| Conforto, 5ª rodada | 0.33.0 | pronta na branch `conforto-0.33`; não publicada |

## Sprint 7: acabamento e enfeites (0.7.0), publicada
Enfeites, cronômetro em anel (−15 s, +15 s, pular), tela acesa durante o treino, resumo ao concluir e remoção do diagnóstico.

## Sprint 8: treino mais inteligente (0.8.0), pronta e não publicada
- Última vez.
- Sugestão de +2,5 kg.
- Novo recorde.
- Anotação por exercício.
- Cronômetro total.

## Sprint 9: progresso (0.9.0)
- **Gráfico de linha** da carga de cada exercício, em SVG próprio, sem biblioteca. Toque num ponto mostra a data e a carga.
- **Calendário do mês** com os dias treinados e a sequência de semanas seguidas.
- **Números da semana e do mês**: treinos, séries e volume, comparados com o período anterior.
- **Recordes**: lista dos melhores de cada exercício, com a data.

## Sprint 10: fichas (0.10.0)
- Reordenar exercícios arrastando.
- Escolher uma das 21 animações para um exercício cadastrado pela pessoa.
- Descanso padrão por exercício na edição da ficha.
- Duplicar um dia de treino.
- Criar e apagar um dia de treino, com confirmação.

## Sprint 11: acabamento e confiança (0.11.0)
- **Números em pt-BR** em todo lugar: vírgula na carga (42,5), inclusive no campo depois de tocar na sugestão.
- **Lembrete de backup**: aviso discreto em Mais quando o último backup tiver mais de 30 dias.
- **Aviso de versão nova**: quando houver atualização, um aviso "Nova versão disponível, toque para atualizar", sem precisar fechar e abrir o app duas vezes.
- **Acessibilidade**: contraste, rótulos de leitura de tela, área de toque mínima de 44 px e texto maior quando o iPhone usa fonte grande.
- **Proteção contra perda**: confirmar antes de sair de um treino com séries marcadas e de importar um backup por cima; trocar o `confirm()` nativo de excluir exercício pela folha do app.
- **Testes de tela automáticos**: um roteiro que abre cada tela no navegador e falha se algum botão principal der erro. Isso evita repetir o caso do "Como fazer?" quebrado.

- **Sobras da 0.11 (pequenas)**: com fonte muito grande o contador "1 de 6" no topo do exercício vira "1 …"; o botão voltar do sistema (gesto) não pede confirmação ao sair de treino com séries marcadas.

## Sprint 12: treino na academia (0.12.0)
- **Supersérie**: juntar dois exercícios para fazer alternando, com um só descanso.
- **Séries de aquecimento** opcionais, que não contam no volume nem no recorde.
- **Exercícios por tempo** (prancha): cronômetro próprio de 30 s dentro do exercício.
- **Trocar exercício no dia** (máquina ocupada): escolher outro da ficha só para hoje, sem mudar a ficha.
- **Modo uma mão**: botões principais na metade de baixo da tela.

## Sprint 13: fichas pelo professor, sem servidor (0.13.0)
- **Ficha por link ou QR code**: o professor monta a ficha num formulário do próprio app e gera um link ou QR. A ficha vai dentro do link, sem servidor e sem cadastro.
- **Abrir o link no aluno**: mostra a ficha e pergunta "Substituir a minha ficha?", com prévia.
- **Compartilhar meu treino**: imagem do resumo do treino para mandar por mensagem, sem dados pessoais além do nome escolhido.

## Sprint 14: dados seguros, histórico editável, metas e peso (0.13.0), pronta e não publicada
Motivo: reinstalar o app na tela de início apaga o armazenamento no iOS; quem não tinha backup perde tudo.
- **Dados seguros**: "Salvar backup" com a folha do iPhone (Arquivos / iCloud), lembrete semanal em Mais e cartão em Hoje (dispensável por 3 dias), oferta de backup no resumo do treino, "Restaurar um backup" na tela do nome quando o app abre vazio. Sem a linha de diagnóstico "Tela: …".
- **Histórico editável**: editar data, carga e séries de um treino; apagar com confirmação; adicionar treino passado.
- **Metas e peso**: meta semanal de treinos (anel em Hoje e comemoração discreta); peso corporal opcional com gráfico.
- Esquema de dados 3, com migração dos esquemas 1 e 2.

## Sprint 15: ficha masculina no app (0.14.0 e 0.14.1), publicada
- **Ficha masculina** de 3 dias com as 21 animações aprovadas (`animacoes/masc/`) e "Como fazer?" próprio.
- **Escolha da ficha** na 1ª abertura (depois do nome), guardando só `config.ficha`, nunca o sexo.
- **Trocar de ficha** em Fichas, com confirmação e cópia de segurança; histórico, peso e configurações ficam.
- Mudança visual (tela de escolha e botão de troca) só sai depois de a usuária aprovar as telas.

## Sprint 16: evolução e motivação (0.15.0 e 0.15.1), publicada
- **Biblioteca** de exercícios em Fichas, com busca, filtro e prévia.
- **Músculos da semana** e **resumo do mês** em Progresso.
- **Conquistas** e **sequência de semanas** batendo a meta, calculadas pelo histórico.
- **Força estimada**, detalhe por exercício e **planilha** do histórico.

## Sprint 17: série por série (0.16.0)
- **Série por série**: carga e repetições reais de cada série, com ajuste durante o descanso e na edição. Campos opcionais `porSerie`, `aquecFeitas` e `nota`; o esquema continua 3 e registros antigos não são reescritos.
- **Nota do treino** e **exercício tocável** no Histórico.
- **Arrumação**: lista única de músculos, manual em dia, testes de tela em paralelo.

## Sprint 18: treinar melhor (0.17.0)
- **Comparação** com o último treino igual, **tempo previsto** e **cargas de aquecimento** (`js/treino.js`, sem dado novo no estado).
- **Desfazer** ao apagar e **novidades** por versão (`js/novidades.js`: escrever as da versão nova a cada publicação; um teste cobra).

## Sprint 19: leve, rápido e confiável sem internet (0.18.0)
- **Service worker** com arquivos do app imutáveis por versão, migração das animações e tela de ajuda. Um teste cobra que todo módulo esteja no `BASE` do `sw.js`.
- **Miniaturas** (`ferramentas/gerar-miniaturas.mjs`, rodar ao criar ou trocar animação), **Histórico em páginas com busca**, **recordes numa passada**.

## Sprint 20: metas e retrospectiva (0.19.0)
- **Meta de carga**, **carga parada** e **imagem do mês** (`js/metas.js`); **Resumo do mês** com sinal certo e comparação até o mesmo dia.

## Sprint 21: dia a dia (0.20.0)
- **Exercício só hoje**, **copiar para outro dia**, **ficha em texto**, **há quantos dias** cada treino foi feito.

## Sprint 22: treino guiado (0.21.0)
- **Treino guiado** (`js/guiado.js` decide o próximo passo e o descanso; `telaGuiado` desenha).

## Sprint 23: dados à prova de perda (0.22.0)
- **Cópias automáticas** (`js/copias.js`, IndexedDB `meutreino-copias`), **recuperação sozinha** e **juntar backups**. Teste que simula instalação nova precisa de `semCopias()`.

## Sprint 24: análises (0.23.0)
- **Análises** (`js/analises.js`, `telaAnalises`): semanas, equilíbrio, mapa do ano, hábitos e **imagem do ano**. Um matiz só; escala do mapa validada para fundo escuro.

## Sprint 25: montador de ficha (0.24.0)
- **Montar uma ficha** (`js/montador.js`; divisões e quantidades em `DIVISOES`). Vale o usuário ou um professor conferir as divisões.

## Sprint 26: calendário e exercícios sem carga (0.25.0)
- **Calendário** (`js/agenda.js`, .ics). Falta conferir no iPhone como o Calendário abre o arquivo a partir do app instalado.
- **Evolução em repetições** para exercícios sem carga.

## Sprint 27: primeiros passos (0.26.0)
- **Instalar o app** (`comoInstalar`), **Ajuda** (`js/ajuda.js`: atualizar ao mudar nome de botão) e **resumo completo**.

## Conforto (0.27.0), um commit por melhoria
- Tema, cor, tamanho do texto e som do descanso em `#/aparencia` (`js/conforto.js`, `js/tela-conforto.js`). Preferências na chave `meutreino:conforto`, fora do estado e do backup. Cor nova: pôr em `CORES` (um teste cobra o contraste) e, no CSS, usar as variáveis, nunca a cor fixa.
- − e + na carga, deslizar entre exercícios, cabeçalho que acompanha a rolagem, tocar na aba volta ao topo.
- Página com antes e depois: `docs/novidades-madrugada.html`, gerada por `ferramentas/novidades/` (`fotos.mjs` nas duas versões, depois `gerar.mjs`).

## Código (desde a 0.26.0)
- `app.js`: base (dados, navegação, descanso, Hoje e início). Telas em `tela-treino`, `tela-guiado`, `tela-progresso`, `tela-analises`, `tela-editar`, `tela-fichas`, `tela-mais` e `tela-inicio`. Regras de negócio, sem tela, nos outros módulos (`logica`, `treino`, `guiado`, `forca`, `metas`, `musculos`, `analises`, `conquistas`, `copias`, `montador`, `agenda`, `ajuda`).
- As telas importam `estado` do `app.js` só para ler; para trocar o objeto inteiro, `definirEstado(novo)`. Nada de usar a base ao carregar o módulo, só dentro de funções.
- Módulo novo: pôr no `BASE` do `sw.js` (um teste cobra). Versão nova: `VERSAO_APP`, `VERSAO` do `sw.js`, `novidades.js`, CHANGELOG, MANUAL e "Atualizado para" em `testes/telas.mjs`.

## Sprint 28: academia cheia, férias e volta (0.28.0), publicada
Ordem de entrega: um commit por item, telas para aprovar antes de publicar. Esquema de dados continua 3, só com campos opcionais.
1. **Máquina ocupada**: em "Trocar hoje" (dia e guiado), primeiro os exercícios do mesmo músculo, cada um com a última carga usada. Hoje a lista (`opcoesDeTroca`) não olha o músculo e a carga vem vazia quando o exercício não é da ficha do dia.
2. **Volta sem exagero**: depois de 14 dias sem fazer o exercício, não sugerir mais carga (hoje `sugestaoCarga` ignora o tempo parado); sugerir uns 10% a menos, sempre como sugestão.
3. **Férias**: marcar um período de pausa. As semanas pausadas não quebram nem aumentam a sequência (`sequenciaMeta`, `sequenciaSemanas`), a meta da semana fica em pausa e o calendário mostra o período.
4. **Cardio**: registrar esteira, bicicleta, elíptico, escada ou caminhada, com minutos e distância opcional, no fim do treino ou à parte. Lista própria no estado, para não entrar em volume, recordes nem músculos. Aparece no Histórico, em Análises e no backup.
5. **Pequenos confortos**: voltar à Biblioteca no ponto em que estava, "repetir a última carga" com um toque e saudação pelo horário.
Regras propostas, a confirmar: cardio sozinho não conta como treino na meta da semana; 14 dias e 10% na volta.
Pronto quando: backup e cópias levam pausa e cardio; dados da 0.27.0 abrem iguais; atualização 0.27.0 para 0.28.0 provada sem internet; suíte completa limpa; página de antes e depois gerada.

## Sprint 29: exercícios novos, juntada à 28 (0.28.0)
O dono juntou esta sprint à 28 em 23/12/2026: sai tudo na 0.28.0, junto com as animações de cardio. O cadastro entra quando as animações estiverem conferidas.
Músculos com só 2 exercícios na Biblioteca: posterior, bíceps, tríceps, panturrilha e abdome; costas tem 3. Candidatos: cadeira flexora, rosca direta com halteres, tríceps testa, elevação de pernas, puxada com triângulo. Animação 3D própria, uma por vez, cada uma aprovada pelo usuário.

## Depois, só quando o usuário pedir ou decidir
- Falar a próxima série em voz alta no fim do descanso. Só vale a pena se não parar a música no iPhone: precisa de teste no aparelho dele antes.
- Efeito Liquid Glass.
- Versão oficial da academia: nome e logo da PulseOn. É decisão do usuário e do dono.
- Sincronizar entre aparelhos ou com o professor pela internet. Precisa de servidor, envolve custo e dados pessoais, e é decisão do usuário.
- Novas animações para exercícios fora da ficha atual: gerador 3D próprio, uma sessão por exercício.
