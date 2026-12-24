# Changelog

## 0.34.0 - 2026-12-24
O esquema de dados continua 3.
- Último exercício com tudo feito: o botão principal é "Concluir treino" (antes levava à tela do dia).
- Treino de outro dia com séries marcadas e não concluído: a tela inicial mostra "Treino de ontem não concluído" e o botão "Concluir o treino de ontem". O registro sai no dia em que o treino foi feito. O atalho da próxima série não aparece nesse caso.
- Segurança (auditoria de 23/12, aprovada pelo dono em 24/12): backup importado com número de séries absurdo fica entre 1 e 20; texto que começa com "-" não vira fórmula na planilha exportada; o service worker só apaga as próprias cópias, não as de outros sites no mesmo endereço; a página ganhou regra de segurança (CSP) e o código de socorro saiu da página para `js/socorro.js`.

## 0.33.0 - 2026-12-24
O esquema de dados continua 3.
- Aviso "Hora da próxima série!" esquecido: fecha sozinho 5 minutos depois do fim do descanso.

## 0.32.0 - 2026-12-24
Descanso mais flexível. O esquema de dados continua 3.
- Fim do descanso: botão "+30 s" (conta de novo, sem abrir o descanso outra vez) e "Terminou há X s" (em telas bem estreitas, como a do iPhone SE, essa linha não aparece para não cobrir as séries).
- Descanso contando: segurar "+15 s" ou "−15 s" continua mudando.

## 0.31.0 - 2026-12-23
Menos toques no começo e no fim do treino. O esquema de dados continua 3.
- Tela do dia: com todas as séries feitas, "Concluir treino" fica no alto; antes disso, continua no fim da lista.
- Tela do dia: mostra a nota deixada no último treino daquele dia.
- Resumo de quem acabou de treinar: cartão "Próximo treino", pela semana cadastrada, pulando os dias de férias.
- Aparência e conforto: "Sair no meio do treino", perguntar antes (padrão) ou sair direto. As séries marcadas ficam guardadas nos dois casos.

## 0.30.0 - 2026-12-23
Mais conforto no treino. O esquema de dados continua 3.
- Exercício terminado: o botão principal passa a ser "Próximo: …" (o próximo que falta) ou "Tudo feito: ir concluir". "Descanso" continua ao lado. No modo uma mão nada muda: as setas já ficam embaixo.
- Descanso do exercício com − e + (15 s por toque; segurar continua). Digitar ainda funciona.
- Prancha: tempo para se posicionar (na hora, 5 ou 10 segundos), em Aparência e conforto. O padrão continua "Na hora".
- "1 série" no singular na tela do exercício.

## 0.29.0 - 2026-12-23
Conforto na academia. Nada muda nos dados: o esquema continua 3, e as preferências novas e o descanso guardado ficam em chaves à parte, fora do backup.
- Abertura: os arquivos de dados do app são lidos ao mesmo tempo e com prazo de 4 s. Um pedido que não responde não prende mais o app na tela de abertura; quando ele chega, a tela se completa.
- Descanso em tela cheia: tocar no relógio amplia a contagem, com "A seguir". Vale para os próximos descansos até "Diminuir".
- O descanso continua se o celular fechar o app (chave `meutreino:descanso`); se acabou há menos de 2 minutos, avisa sem tocar o som atrasado.
- Hoje: atalho para a próxima série do treino em andamento.
- Exercício: tocar no contador ("1/6") abre a lista de hoje, com o que já foi feito, e leva direto a qualquer um.
- Segurar − ou + repete (carga no exercício e repetições no guiado).
- Prancha: cronômetro em tela cheia, com "Série feita" no fim (também no guiado).
- Voltar um passo devolve a lista no mesmo ponto da rolagem.
- Resumo do mês e Calendário: tocar no nome do mês abre a lista de meses, com quantos treinos cada um teve.
- Aparência e conforto: tema "Claro de dia" (claro das 6h às 18h) e "Menos movimento".
- Legenda dos músculos e do equilíbrio: "Traço fino" no lugar de "Traço branco", que estava errado no tema claro.

## 0.28.0 - 2026-12-23
Academia cheia, férias e volta. O esquema de dados continua 3; os campos novos (`pausas` e `cardio`) são opcionais, e um backup antigo abre como antes.
- Máquina ocupada: "Trocar hoje" (tela do dia e guiado) mostra primeiro os exercícios do mesmo músculo, cada um com a última carga usada, e a troca já entra com ela.
- Volta sem exagero: com 14 dias ou mais sem o exercício, a sugestão é voltar com uns 10% a menos ("Voltando agora? Que tal 36 kg"), sem mudar a carga sozinho. O aviso de carga parada também some depois de 14 dias (antes, 30).
- Férias, em Mais: marque o período de pausa. As semanas pausadas não quebram nem aumentam a sequência, Hoje mostra "Em pausa até", o calendário marca os dias. "Voltar agora", editar e apagar, com "Desfazer".
- Cardio: esteira, bicicleta, elíptico, escada, caminhada ou outro, com minutos e distância opcional, no resumo do fim do treino ou no Histórico (também com data passada). Aparece no Histórico, nas Análises (minutos por semana) e no backup. Não conta como treino, volume, recorde, músculo, conquista nem meta.
- Cardio com animação: ao registrar ou editar aparece a do aparelho escolhido e, na lista, a miniatura (ficha masculina usa a de `masc/`). Só quando o arquivo existe (`app/dados/cardio.json`, escrito por `ferramentas/gerar-miniaturas.mjs`); "Outro" não tem.
- Seis exercícios novos na Biblioteca, com animação feminina e masculina, "Como fazer?" e músculos: cadeira flexora, rosca direta com halteres, tríceps testa, panturrilha no leg press, elevação de pernas e puxada com triângulo.
- Biblioteca volta na mesma busca, filtro e rolagem (só enquanto o app está aberto).
- "Última vez" na tela do exercício é tocável e repete a carga.
- Saudação pelo horário em Hoje: bom dia, boa tarde ou boa noite.
- Ajuda: perguntas sobre férias, cardio e aparelho ocupado.
- Tema claro: o cartão "Sequência" do calendário ganhou contraste.

## 0.27.0 - 2026-12-23
Conforto: preferências só deste aparelho, fora dos treinos, da ficha e do backup.
- Tema claro, escuro ou igual ao celular, em Mais > Aparência e conforto. O padrão continua o escuro.
- Cor de destaque: laranja (padrão), azul, verde, rosa, roxo ou dourado. A imagem de compartilhar continua laranja.
- Tamanho do texto: normal, grande ou maior, somado ao do celular.
- Vibração curta ao marcar uma série (Android; segue o ajuste de som e vibração).
- Na tela do dia, com o treino em andamento, a hora prevista para acabar.
- Tocar na animação do exercício abre ela numa folha, com "Chegar mais perto" (quase o dobro do tamanho; arraste para ver o resto).
- Tocar na aba em que já se está volta ao topo da tela.
- O cabeçalho com o "voltar" acompanha a rolagem nas telas internas.
- Deslizar na animação passa para o exercício anterior ou o próximo.
- Botões − e + ao lado da carga na tela do exercício: 1 kg por toque.
- Som do fim do descanso (bipe, dois bipes ou sino), volume e contagem em 3, 2, 1. O padrão continua um bipe no fim.

## 0.26.0 - 2026-12-23
- Quem usa pelo navegador do celular, sem instalar, vê em Hoje como instalar (iPhone, Android ou navegador de dentro de outro app), com o motivo: o celular pode apagar os dados. Some quando instalado e dá para dispensar por 7 dias.
- Ajuda dentro do app, em Mais: perguntas por assunto, com busca, sem internet. Um teste confere se os botões citados existem.
- Resumo do treino: "O que você fez", com cada exercício, as séries e a anotação do dia.
- Interno: `app.js` dividido em oito módulos de tela (`tela-*.js`), sem mudar comportamento; `testes/nomes.mjs` acusa nome indefinido, importação quebrada e troca de valor importado; os toques dos testes de tela confirmam que chegaram no botão.

## 0.25.0 - 2026-12-23
- "Pôr no calendário do celular", em Fichas: cria um arquivo de calendário (.ics) com um evento por semana para cada dia de treino, no horário e com o aviso escolhidos, e os exercícios do dia. Sem servidor, conta ou custo. Não leva nome, carga nem histórico.
- Exercícios sem carga (abdominal, barra fixa) têm evolução pela soma das repetições, e o Histórico mostra "20 + 18 + 15 reps". Vale para treinos feitos a partir da 0.16.0, que guarda as repetições.

## 0.24.0 - 2026-12-23
- "Montar uma ficha", em Fichas: escolhe quantos dias (2 a 5), a divisão, o tempo e o músculo a priorizar, e o app distribui os exercícios da Biblioteca. Dá para trocar ou tirar cada um antes de usar. Mostra o tempo previsto e as séries por músculo na semana.
- Usar substitui a ficha (com cópia de segurança e "Desfazer") ou adiciona como novos dias. A carga já vem com a da última vez.
- É um ponto de partida, e a tela diz isso: quem tem professor deve mostrar a ele.

## 0.23.0 - 2026-12-23
- Análises, em Progresso: últimas 12 semanas (séries, volume ou treinos; tocar numa barra mostra os números), equilíbrio dos músculos (média das 4 semanas completas contra as 4 anteriores, e o menos treinado), mapa do ano (cada dia, mais claro quanto maior o volume) e hábitos (dia, duração e horário).
- "Compartilhar o ano": imagem com treinos, séries, volume, recordes e o que mais subiu. Leva só o nome escolhido no app.
- Nada novo nos dados guardados.

## 0.22.0 - 2026-12-23
- Cópias automáticas neste aparelho, num armazenamento separado (IndexedDB): ao abrir, ao concluir um treino e antes de importar, juntar, restaurar ou trocar a ficha. Ficam as dos últimos 7 dias de uso e uma por mês nos 3 meses anteriores.
- Se os dados principais sumirem ou não abrirem, o app recupera sozinho a cópia automática mais nova e avisa.
- Mais > "Ver cópias automáticas": restaurar qualquer uma, com "Desfazer".
- Importar backup com treinos dos dois lados: "Juntar os treinos" (sem repetir, com "Desfazer") ou "Importar e substituir tudo".
- Depois do primeiro treino concluído, o app pede ao navegador para não descartar os dados quando faltar espaço.
- "Apagar todos os dados" apaga também as cópias automáticas e as preferências.

## 0.21.0 - 2026-12-23
- Treino guiado: botão na tela do dia. Mostra uma série por vez (carga, repetições com − e +, "Série feita"), depois o descanso na tela inteira com o que vem a seguir, e passa sozinho para a próxima. Segue a ordem da ficha, põe o aquecimento antes e alterna a supersérie.
- "Fazer depois" deixa o exercício para o fim; "Trocar" abre a troca de hoje; "Desfazer" volta a última série. Dá para sair e voltar, ou misturar com a tela comum: as marcas são as mesmas.
- No guiado há descanso também entre um exercício e outro (na tela comum continua sem).
- Nada novo nos dados guardados.

## 0.20.0 - 2026-12-23
- "+ Exercício só hoje" na tela do dia: escolhe na Biblioteca um extra para o treino em andamento, já com a carga da última vez. A ficha não muda; o histórico guarda. Dá para tirar (com "Desfazer") antes de marcar séries. Campo opcional `extras` na sessão e `extra` no registro; o esquema continua 3.
- "Copiar para outro dia" na edição do exercício, com "Desfazer".
- "Copiar em texto" em Compartilhar ficha, para mandar por mensagem. Não leva carga, nome nem anotação.
- Em Hoje, há quantos dias cada treino foi feito.
- Correção: com o descanso correndo, o painel cobria o "Concluir treino" e não dava para rolar além dele.

## 0.19.0 - 2026-12-22
- Meta de carga por exercício, na Evolução: barra, quanto falta, "Meta batida" no resumo do treino. Guardada no campo opcional `metas` (esquema continua 3) e no backup.
- Aviso discreto quando um exercício está há 4 treinos ou mais sem subir (nem carga nem repetições).
- "Compartilhar o mês": imagem com treinos, séries, volume, recordes e o que mais subiu, com prévia. Leva só o nome escolhido no app.
- Correção: no Resumo do mês, queda aparecia com sinal de "+". E o mês atual agora se compara com o anterior até o mesmo dia, não com o mês inteiro.
- A faixa "Nova versão disponível" não aparece na tela do exercício: apertava a tela no meio da série.
- O período escolhido no gráfico de força ficou mais visível.

## 0.18.0 - 2026-12-22
- Correção importante: os arquivos do app de cada versão são baixados todos juntos e não mudam mais. Antes, abrir o app com internet depois de uma publicação e, na vez seguinte, sem internet, podia dar tela em branco (existe até a 0.17.0).
- Rede de segurança: se faltar um arquivo, o app usa a versão nova já baixada ou explica o que fazer, em vez de ficar em branco.
- Ao atualizar, as animações já baixadas passam para a versão nova (não gastam internet de novo). O app procura versão nova já na abertura.
- Miniaturas paradas nas listas: 120 KB no total, no lugar de uns 10 MB de animações. Funcionam sem internet.
- Histórico: 20 treinos por vez, "Mostrar mais" e busca por exercício, dia, mês, data ou nota (com 10 treinos ou mais).
- Recordes calculados numa passada só: com 600 treinos, Evolução e Resumo abrem de 3 a 4 vezes mais rápido.
- Leitor de tela: campos da edição de ficha com nome. Os testes de tela agora cobram isso em todas as telas.

## 0.17.0 - 2026-12-22
- Resumo do treino: comparação com o último treino do mesmo dia da ficha (volume, séries e exercícios em que a carga, o tempo ou as repetições subiram).
- Tempo previsto em Hoje e na tela do dia: mediana dos últimos treinos daquele dia ou, sem eles, uma estimativa pela ficha.
- Aquecimento com cargas sugeridas (de 40% a 80% da carga do treino).
- "Desfazer" no aviso ao apagar treino, exercício ou dia e ao limpar marcações.
- "O que há de novo": no aviso depois de atualizar e em Mais.
- Nada muda nos dados guardados.

## 0.16.0 - 2026-12-22
- Série por série: o histórico guarda a carga e as repetições de cada série e quantas de aquecimento foram feitas. Marcar continua com um toque; a linha acima dos círculos mostra o que foi feito e corrige.
- Volume, força estimada (melhor série), recordes (maior carga), "Última vez" e planilha usam as séries reais. A sugestão de mais carga só aparece se a carga foi a mesma em todas e nenhuma ficou abaixo do mínimo da ficha.
- Editar treino e treino passado: "Série por série", recolhido.
- Nota do treino no resumo e no Histórico (não vai na imagem de compartilhar). A anotação do exercício fica gravada com o treino do dia; treinos antigos deixam de repetir a anotação atual.
- Histórico: tocar num exercício abre a evolução dele, e voltar cai no mesmo ponto da lista.
- Planilha: linhas de aquecimento e coluna "nota do treino".
- Correções: cartão da nota e "Nova conquista" encostados no de cima; botão "i" da força estimada torto.
- Interno: `grupos.json` é a única lista de músculos; manual reescrito; testes de tela em seis partes ao mesmo tempo; a checagem de 8 px vale também para cartões. Esquema de dados continua 3 (campos opcionais).

## 0.15.1 - 2026-12-22
- Espaço entre botões: o botão de restaurar cópia (Backup) não fica mais colado em Salvar/Importar; as setas de exercício anterior/próximo e as linhas de aquecimento e séries no modo uma mão ganharam folga.
- Teste de telas novo: falha se dois botões ficarem a menos de 8 px um do outro em qualquer tela visitada.

## 0.15.0 - 2026-12-22
- Biblioteca de exercícios: em Fichas, "+ Da biblioteca" com busca, filtro por grupo muscular, prévia com animação e Como fazer?, e adicionar ao dia com um toque.
- Progresso: músculos da semana (séries por grupo, comparando com a semana anterior) e resumo do mês (treinos, séries, volume, recordes).
- Conquistas e sequência de semanas batendo a meta, com aviso de nova conquista no resumo do treino.
- Força estimada (1RM) e detalhe por exercício com gráfico, melhores marcas e últimos treinos.
- Exportar histórico em planilha (CSV), sem nome nem peso corporal.

## 0.0.0 - 2026-12-16
- Projeto criado; decisões de tecnologia, vídeos, fichas, dados e extras registradas.

## 0.1.0 - 2026-12-16
- Amostra aprovada do banco extensor: personagem 3D CC0 (Quaternius) com cabelo em coque, câmera fixa de cima em 3/4, quadríceps em vermelho, animação WebP de 24 quadros (`amostras/extensor.webp`).
- Ferramenta de geração dos quadros em `ferramentas/` (three.js local em `vendor/`).

## 0.2.0 - 2026-12-16
- App v1 em `app/`: treino do dia (Seg D1, Ter D2, Qua D3, Qui D1, Sex D2), detalhe com animação, marcação de séries, cronômetro de descanso, histórico, evolução de carga, cadastro de fichas, backup JSON, PWA offline.
- Ficha inicial do usuário (3 dias, 21 exercícios).
- Animações do Dia 1 (6) em `app/animacoes/` e gerador reutilizável em `ferramentas/` (`node ferramentas/gerar.mjs <id>|todos`).
- Pendente: animações dos Dias 2 e 3; hospedagem para instalar no iPhone.

## 0.3.0 - 2026-12-16
- Animações dos Dias 2 (8) e 3 (7): as 21 da ficha estão prontas em `app/animacoes/`.
- Service worker na versão meutreino-v3, para os aparelhos receberem as animações novas.

## 0.4.0 - 2026-12-16
- Corrigidas 7 animações: prancha, coice, abdução, stiff, elevação pélvica, abdominal e panturrilha em pé.
- App publicado em https://barrossss.github.io/MeuTreino/ (GitHub Pages, publicação automática). Service worker meutreino-v4.

## 0.5.0 - 2026-12-16
- Revisão quadro a quadro de colisões (partes do corpo atravessando máquinas e pesos). Por escolha do usuário, 12 animações novas: agachamento no smith, cadeira extensora, panturrilha em pé, abdominal, supino, remada baixa, bíceps, tríceps, mesa flexora, agachamento sumô, abdução e panturrilha sentada.
- Mantidas as versões anteriores de leg press, afundo, puxada frontal, elevação pélvica e coice.
- Service worker meutreino-v5.

## 0.6.0 - 2026-12-16
- Nova aparência com a paleta da academia (preto e laranja), ícones desenhados no lugar dos emojis e novo ícone do app.
- Página inicial com saudação pelo nome (obrigatório na 1ª abertura, guardado só no telefone) e escolha do dia com recomendação.
- Telas separadas (início, treino do dia, exercício) com transições suaves; tela do exercício cabe sem rolar.
- Abas Hoje, Histórico, Evolução e Fichas; menu de 3 pontinhos com nome, backup, som e vibração, sobre e apagar dados.
- Botão "Como fazer?" com orientação de técnica para os 21 exercícios.
- Elevação pélvica refeita na máquina; panturrilha sentada refeita no cavalinho; panturrilha em pé com o pé fora da base.

## 0.6.1 - 2026-12-16
- Barra de baixo com Hoje, Progresso (Histórico e Evolução juntos, com seletor), Fichas e Mais (menu de opções); botão de 3 pontinhos saiu do topo.
- Barra sempre colada no fundo da tela (estrutura em que só o conteúdo rola).
- Com o menu ou o Como fazer aberto, a tela de trás não rola mais.

## 0.6.2 - 2026-12-16
- Correção da barra de baixo alta no iOS 26 (app instalado): altura própria no modo standalone e ajuste medido no aparelho; linha de diagnóstico temporária em Mais > Sobre.
- Mais virou uma página própria (#/mais); o nome saiu de Fichas e fica só em Mais.

## 0.6.3 - 2026-12-16
- Barra de status opaca (black) para evitar o defeito do iOS 26 que encurta a área do app; barra de abas encaixada na área visível medida em cada aparelho (sem números fixos).

## 0.7.0 - 2026-12-16
- Enfeites: brilho na saudação, ícones de grupo muscular e anel de progresso nos cartões dos dias, cabeçalho do treino com barra de progresso.
- Cronômetro de descanso em anel, com −15 s, +15 s e Pular.
- Tela acesa durante o treino (opção em Mais).
- Resumo ao concluir (duração, séries, volume, recordes), também aberto pelo Histórico.
- Removida a linha de diagnóstico de Mais > Sobre.

## 0.7.1 - 2026-12-16
- Correção: o botão "Como fazer?" voltou a abrir (a função da folha tinha sido removida sem querer na 0.6.3). Teste de regressão novo.

## 0.8.0 - 2026-12-16
- No exercício: "Última vez" (data, carga e séries), sugestão de +2,5 kg quando todas as séries foram feitas, e anotação por exercício (também no backup).
- Resumo com destaque "Novo recorde!".
- Cronômetro total do treino no cabeçalho do treino do dia.

## 0.9.0 - 2026-12-16 (Sprint 9: progresso)
- Evolução: gráfico de linha em SVG próprio por exercício (toque no ponto mostra data e carga; recorde destacado), carga atual, recorde e variação desde o início.
- Progresso ganhou a opção Calendário: mês em grade, sequência de semanas seguidas, números de "Esta semana" e "Este mês" com comparação com o período anterior.
- Evolução mostra "Seus recordes" (5 mais recentes) e a lista completa em `#/recordes`.

## 0.10.0 - 2026-12-17 (Sprint 10: edição de fichas)
- Reordenar exercícios arrastando pela alça (funciona com o dedo; a tela não rola junto), com botões subir/descer como alternativa.
- Escolher a animação do exercício numa folha com miniaturas das 21 animações (ou "Sem animação"); o exercício passa a mostrar a animação e o "Como fazer?".
- Descanso padrão por exercício na edição, com atalhos de 60, 90 e 120 s; o cronômetro usa esse valor.
- Duplicar dia ("Nome (cópia)"), criar dia e excluir dia com confirmação na folha do app. O histórico fica intacto e o último dia não pode ser excluído.
- Dados: o formato não mudou (esquema continua 1). Backups e dados da 0.7.1 e 0.9.0 abrem sem perda. Service worker meutreino-v14.

## 0.11.0 - 2026-12-17 (Sprint 11: acabamento e confiança)
- Números em pt-BR em todo lugar: carga com vírgula (42,5), inclusive no campo ao tocar na sugestão. O campo aceita "42,5" e "42.5" e guarda número (`lerNumeroBR`, `numeroParaCampo`).
- Lembrete de backup em Mais: aparece com mais de 30 dias do último backup, ou se nunca exportou e já há histórico. A data fica em `meutreino:ultimo-backup` (fora do estado e do backup).
- Aviso de versão nova: faixa "Nova versão disponível — toque para atualizar". O service worker novo espera (não chama mais `skipWaiting` sozinho); ao tocar, recebe `SKIP_WAITING` e a página recarrega uma única vez. Não aparece na 1ª instalação nem recarrega sozinho.
- Acessibilidade: texto em `rem` com a raiz em `font: -apple-system-body` (cresce com o tamanho de fonte do iPhone), foco visível, áreas de toque de 44 px (calendário, chaves, "ver todos", sugestão e pontos do gráfico), botão fechar (X) nas folhas, `aria-current` nas abas, botões desativados mais legíveis.
- Proteção contra perda: confirmação (na folha do app) ao sair de um treino com séries marcadas, ao importar backup, ao excluir exercício, ao limpar marcações, ao concluir incompleto, ao excluir registro do histórico e ao trocar de treino em andamento. Não há mais `confirm()`/`alert()` nativo.
- Correção: a palavra "null" aparecia solta na tela do exercício (sem anotação).
- Testes de tela automáticos: `node testes/telas.mjs` abre o app no Chrome/Edge instalado (CDP, sem dependências), percorre as telas principais, o fluxo real de versão nova do service worker e falha se houver erro no console. `CAPTURAS=pasta` salva imagens.
- Dados: o esquema continua 1 (nenhum campo novo no estado). Dados da 0.7.1 e 0.10.0 e backups antigos abrem sem perda. Service worker meutreino-v15.

## 0.11.1 - 2026-12-17 (visual mais fino e cópia de segurança ao atualizar)
- Visual mais fino em todo o app: no máximo um botão principal cheio de laranja por tela (48 px, texto 14 px, peso 700); os secundários têm 40 px, contorno de 1 px e texto 13 px, peso 600. A área de toque continua com 44 px (vem de uma área invisível em volta do botão). Textos de botão sem caixa alta.
- Tela do exercício: "Voltar" virou ícone com texto pequeno, anterior/próximo são círculos finos, "Como fazer?" e o lápis são links discretos, as séries são círculos de 1 px (marcada = preenchimento laranja suave) e a animação ganhou mais espaço.
- Títulos com menos peso (só o título principal da tela fica forte), cartões com borda de 1 px mais suave, descanso com anel e borda mais finos, aviso (toast) discreto e faixa de versão nova sem preenchimento.
- Cópia de segurança automática: ao tocar em "Nova versão disponível", o app guarda uma cópia completa dos dados (mesmo conteúdo do backup) em `meutreino-copia-atualizacao`, só a última. Depois de recarregar, confere esquema, fichas, histórico (nunca menor que o da cópia) e nome. Tudo certo: aviso "Atualizado para 0.11.1. Seus dados estão salvos." Algo errado: restaura a cópia e avisa "Restauramos seus dados de antes da atualização".
- Quem vem de uma versão sem este recurso (ex.: 0.7.1) também ganha cópia: na primeira abertura com versão diferente, os dados salvos são copiados antes de qualquer mudança.
- Proteção na abertura normal: se os dados não abrem, o app não sobrescreve nada; tenta a cópia e, sem cópia, guarda o conteúdo em `meutreino:dados-descartados` e avisa. Nunca fica tela vazia sem aviso.
- Mais > Backup: "Restaurar cópia de antes da atualização (data)", com confirmação na folha. "Apagar todos os dados" também apaga a cópia.
- Dados: esquema continua 1; dados da 0.7.1 e backups antigos abrem sem perda. Service worker meutreino-v16.
- Ajustes pedidos depois de ver as telas: "Pular" o descanso agora pede dois toques (o 1º vira "Confirmar?" com contorno e avisa o leitor de tela; sem o 2º toque em 3 s volta ao normal); novo ícone de braço (bíceps) do Dia 2 em Hoje; carga por roleta de rolar (0 a 300 kg, de 1 em 1, `scroll-snap`, `role="spinbutton"`, setas do teclado ±1 kg, PageUp/PageDown ±10) no lugar do campo de digitar. Valor antigo quebrado (42,5) aparece selecionado, mas a roleta segue de 1 em 1. A sugestão passou a kg inteiros (+2 kg: "Que tal 47 kg hoje?") e, ao tocar, a roleta rola até o valor.
- Ajustes finais: a carga passou a ser um seletor nativo (`<select>` de 0 a 300 kg, de 1 em 1; no iPhone abre a roleta do sistema), do mesmo tamanho do campo de descanso, no lugar da roleta embutida (removida). Valor antigo quebrado (42,5) vira opção extra já selecionada. Ícone do Dia 2 é o haltere diagonal. "Continuar treino" fica só com a borda laranja, sem degradê (o degradê é do cartão "Recomendado hoje").
- Luz que acompanha o movimento (Hoje): o brilho laranja atrás de "Olá, Nome" agora é uma camada própria que se desloca até 36 px (e varia leve de tamanho e intensidade) conforme a inclinação do telefone (`deviceorientation`, suavizado com lerp). Só mexe em `transform`/`opacity`; escuta o sensor apenas com a tela Hoje aberta e visível e para ao sair. Interruptor em Mais ("Luz que acompanha o movimento"), desligado por padrão; ligar pede a permissão do iOS dentro do toque e, se negada, volta a desligado com uma frase. Guarda só a preferência (`config.luzMovimento`; esquema continua 1). Sem sensor ou com "reduzir movimento", a luz fica parada.
- Sugestão de carga mais suave: +1 kg até 20 kg e +2 kg acima, em kg inteiros, e mostra quanto sobe: "Que tal 47 kg hoje? (+2 kg)".

## 0.12.0 - 2026-12-17
Sprint 12, em três etapas.

**Etapa 1: treino na academia**
- **Supersérie**: na edição do exercício, "Fazer junto com o próximo" junta dois exercícios seguidos (só pares). No treino do dia eles aparecem agrupados ("Supersérie A", A1/A2). O fluxo alterna A1 → A2 sem descanso e, depois de A2, faz um descanso só, o do segundo exercício, e volta ao A1. Desfazer a chave volta tudo ao normal. Mexer na ordem ou apagar exercícios corrige marcas sem par.
- **Aquecimento** (0 a 3 séries por exercício): círculos tracejados com "A" antes das séries. Não contam no progresso, no volume, no recorde, na sugestão de carga, no "Última vez" nem no histórico, e não abrem descanso.
- **Exercício por tempo** (prancha e afins): o tipo do exercício vira "Repetições" ou "Tempo (s)". A tela mostra um cronômetro com contagem regressiva do tempo alvo, iniciar/pausar/continuar e, no fim, bipe e vibração (só com "Som e vibração" ligado). Marcar a série guarda o tempo feito (o contado ou, sem cronômetro, o alvo). Histórico, evolução, gráfico e recordes mostram segundos em vez de kg.
- **Trocar hoje**: cada exercício do treino do dia tem "Trocar hoje", que abre uma folha com os outros exercícios da ficha do dia e as 21 animações conhecidas. A troca vale só para o treino em andamento (a ficha e a carga da ficha não mudam), só antes de marcar séries, e o histórico registra o exercício feito de verdade. "Voltar ao da ficha" desfaz.
- **Modo uma mão** (Mais): na tela do exercício, séries, descanso e anterior/próximo ficam numa barra fixa na metade de baixo; o topo fica só com o título e as informações.

**Etapa 2: ficha pelo professor, sem servidor**
- **Compartilhar ficha** (Fichas): gera um link com a ficha inteira dentro do endereço (`#/importar-ficha/z.…`: JSON curto, compactado com `CompressionStream('deflate-raw')` quando existe, em base64url, com campo de versão) e um QR code em SVG desenhado por gerador próprio (`app/js/qr.js`, sem biblioteca e sem rede). Só vai a ficha (dias, exercícios, semana): sem histórico, sem nome, sem preferências. Botões "Copiar link" e "Compartilhar" (quando o aparelho tem `navigator.share`).
- **Abrir o link**: mostra a prévia (dias e exercícios) e "Substituir a minha ficha?", com Substituir, Adicionar como novos dias e Cancelar. Antes de substituir, guarda a cópia de segurança (a mesma da atualização, marcada como "ficha"; em Mais aparece "Restaurar a ficha de antes de importar"). O histórico e o nome continuam. Link quebrado, cortado, de outra coisa ou de versão mais nova mostra um aviso amigável. Quem ainda não informou o nome informa e segue para a prévia.
- **Compartilhar meu treino**: no resumo do treino, "Compartilhar" gera uma imagem PNG de 1080×1350 (canvas, paleta do app) com o dia, a duração, as séries, o volume e até 3 recordes. Leva só o nome escolhido no app. Usa `navigator.share` com arquivo; sem isso, baixa a imagem. A imagem é gerada ao abrir o resumo, para o compartilhar do iPhone aceitar o toque.

**Etapa 3: sobras da 0.11**
- O contador do topo do exercício agora é "1/6" e nunca é cortado, mesmo com fonte muito grande.
- O gesto/botão voltar do sistema pede a mesma confirmação ao sair de um treino com séries marcadas e não concluído (a tela fica onde está até a pessoa confirmar).

**Dados**
- Esquema 2. Exercício ganha `aquecimento`, `tipo` ('reps' | 'tempo'), `tempo` e `superserie`; a sessão ganha `aquec`, `tempos` e `trocas`; o histórico de exercício por tempo ganha `tipo`, `tempo` e `tempos` (e `trocado`); a configuração ganha `umaMao`. A migração (`migrar`/`importar`) só acrescenta valores padrão: dados da 0.7.1 e da 0.11.1, backups e cópias antigas abrem sem perda. Atenção: a 0.11.1 não abre dados do esquema 2 (voltar de versão exige um backup anterior).
- Service worker meutreino-v17 (`js/qr.js` entra no cache).

### 0.12.0 — acabamento pedido depois de ver o app no iPhone
- Tela cheia: `apple-mobile-web-app-status-bar-style` voltou para `black-translucent` (com `viewport-fit=cover`), para o app desenhar por baixo da barra de status; o brilho de Hoje começa no topo físico e o conteúdo usa `env(safe-area-inset-top)`. Se o WebView do iOS 26 vier mais curto que a tela (WebKit 301108/316008), o shell é estendido até `screen.height` (`--altura-app`) e a nav fica colada embaixo (`medidasShell`, tudo medido em execução).
- Mais > Sobre: linha de diagnóstico temporária da tela (modo app, innerHeight, screen, topo e base seguros, padding da nav, altura do app). Sai numa versão seguinte, depois de confirmada no aparelho.
- Descanso: "Pular" voltou a ser secundário (escuro, contorno de 1 px) e "Confirmar?" é o laranja cheio.
- Luz que acompanha o movimento: deslocamento de até 90 px (antes 36), variação maior de tamanho e opacidade e um segundo brilho menor em sentido contrário, ainda só com `transform`/`opacity` e suavização. A camada principal sobra para cima, sem corte no topo. Com a luz ligada em Hoje, se nenhum evento do sensor chegar em ~1 s (no iOS em modo app a permissão pode não valer de uma abertura para outra), o 1º toque pede a permissão de novo, uma vez só, e religa o ouvinte. Eventos vazios (beta e gamma nulos) não contam. Em Mais, abaixo do interruptor, aparece "O iPhone está com 'Reduzir movimento' ligado; a luz fica parada." quando for o caso.
- Diagnóstico temporário em Mais > Sobre: modo da barra de status ("barra: por baixo" / "separada"), permissão do sensor, eventos recebidos, últimos beta/gamma e "reduzir movimento".

## 0.12.1 - 2026-12-17
- Correção: no iPhone (iOS 26) a tela cheia da 0.12.0 deslocou o app para baixo e a barra de abas ficou sob o indicador de início. Voltamos a barra de status para `black` e o cálculo da barra de baixo ao da 0.11.1 (testado no aparelho). Dados e recursos da 0.12.0 continuam iguais. A linha de diagnóstico em Mais > Sobre continua.

## 0.12.2 - 2026-12-17
- Correção: o shell (`html`, `body`, `#tela`, `#abas`) volta a ser idêntico ao da 0.11.1: sem `body{height:var(--altura-app)}`, sem `--altura-app` e com o padding da nav calculado só por `paddingInferiorNav`. Barra de status `black`, como na 0.11.1.
- Removida a luz que acompanha o movimento (interruptor em Mais, sensor, pedido de permissão, camadas `#luz`/`#luz2` e testes). A preferência antiga `config.luzMovimento` é ignorada se existir no backup (sem mudar o esquema).
- O brilho laranja de Hoje voltou a ser estático, como na 0.11.0: `#tela.com-brilho::before`, 260 px, dentro do `main`.
- Mais > Sobre: mantida a linha "Tela: …" (modo, innerHeight, screen, topo e base seguros, barra, padding da nav) para conferir no aparelho.
- `paddingInferiorNav` devolve sempre a base segura: com a barra translúcida presa no iOS 26 o WebView vem deslocado para baixo (não cortado embaixo), então o ramo que zerava o padding deixava as abas encostadas no indicador de início.

## 0.12.3 - 2026-12-17
- Visual: o brilho laranja de Hoje agora nasce do preto no topo (máscara de 72 px no `#tela.com-brilho::before`). A primeira linha do `main` fica `#000` e emenda sem degrau com a barra de status preta, então a faixa da hora deixa de parecer uma barra separada. Cor e força perto do título continuam as mesmas.
- Cabeçalho do treino do dia e resumo conferidos: não encostam no topo (ficam abaixo da área segura), então não mudaram.
- Barra de status, meta, viewport, shell e `paddingInferiorNav` intactos.

## 0.12.4 - 2026-12-17
- Hoje sem o brilho laranja perto do nome: o fundo fica preto contínuo com a barra da hora do iPhone (sem recorte). O laranja fica só no cartão "Recomendado hoje".

## 0.13.0 - 2026-12-17
Sprint 14: dados seguros, histórico editável, metas e peso. Esquema de dados 3 (migração automática dos esquemas 1 e 2; backups da 0.7.1, 0.11.1 e 0.12.x continuam importando).
- Motivo: o iOS apaga o armazenamento do app junto com o ícone, e quem reinstala sem backup perde tudo.
- **Salvar backup**: em Mais, o botão abre a folha do iPhone (Salvar em Arquivos / iCloud Drive) com o arquivo `meutreino-backup-AAAA-MM-DD.json`. Sem suporte, baixa o arquivo. A data do último backup só é gravada quando o compartilhamento ou o download termina sem erro; cancelar a folha não conta.
- **Lembrete semanal** (antes: 30 dias): avisa em Mais e num cartão discreto no fim de Hoje ("Faz X dias sem backup"), quando passou de 7 dias e há histórico novo. O cartão pode ser dispensado por 3 dias.
- Depois de concluir um treino, o resumo oferece "Salvar backup" (ação secundária) se o último passou de 7 dias.
- Instalação nova (sem histórico): a tela do nome tem "Já usava o app? Restaurar um backup". Importar passa a guardar antes uma cópia do que estava no app (restaurável em Mais).
- Removida a linha de diagnóstico "Tela: …" de Mais > Sobre (e a função `textoDiagnosticoTela`).
- **Histórico editável**: o detalhe de um treino do histórico tem "Editar" (data, carga e séries feitas de cada exercício; volume, recordes e gráficos se recalculam) e "Apagar treino" (confirmação na folha do app). "Adicionar treino passado" registra um treino esquecido, escolhendo o dia da ficha e a data.
- **Meta semanal** (padrão 3, de 1 a 7, em Mais): anel pequeno em Hoje ("2 de 3 nesta semana"), dentro do fluxo da página, sem brilho no topo. Ao bater a meta, o resumo do treino mostra uma comemoração discreta, sem emoji.
- **Peso corporal** (opcional, em Progresso > Evolução): data e kg (seletor nativo de 30 a 200 kg, passo de 0,5), gráfico de linha com o mesmo componente da evolução. Fica só no aparelho e entra no backup.
- Esquema 3: `config.metaSemanal`, `peso` (lista de { id, data, kg }) e `editadoEm` opcional nos registros do histórico. Service worker `meutreino-v22`.
- Barra de status `black`, viewport, shell e `paddingInferiorNav` intactos.

## 0.13.1 - 2026-12-17
- Animação da panturrilha sentada (cavalinho) refeita igual à máquina da academia: alavanca com pivô atrás do banco, pino de anilhas na frente e baixo, subindo junto com os joelhos.
- Ferramentas: personagem masculino (Quaternius, CC0) para a futura ficha masculina (ainda não aparece no app).

## 0.14.0 - 2026-12-17
- **Ficha masculina** (3 dias, 20 exercícios, 3 séries de 10-12): Dia 1 costas, posterior de ombro e bíceps; Dia 2 perna e ombro, com elevação lateral + frontal em supersérie; Dia 3 peito e tríceps. As 21 animações masculinas (personagem CC0 Quaternius) ficam em `animacoes/masc/` e o "Como fazer?" de cada uma tem chave própria `masc/...`.
- **Escolha da ficha na 1ª abertura**: depois do nome, duas opções ("Ficha feminina" e "Ficha masculina") com miniatura e resumo dos 3 dias. O app guarda só qual ficha está em uso (`config.ficha`), nunca o sexo da pessoa. Quem já usa o app não vê a tela e mantém a ficha (dados antigos valem como feminina).
- **Trocar de ficha** em Fichas: pede confirmação (treinos atuais substituídos, histórico fica), guarda a cópia de segurança (restaurável em Mais) e não mexe em histórico, peso, nome nem configurações.
- Offline: as animações da ficha em uso são pré-baixadas; a ficha que não é usada não é baixada à força. Service worker `meutreino-v24`.
- Esquema de dados continua 3; `config.ficha` entra por migração que só acrescenta.

## 0.14.1 - 2026-12-18
- Ficha masculina: saiu a remada articulada (redundante com a remada baixa com triângulo); o Dia 1 ficou com 6 exercícios.
- Tela de escolha da ficha: as duas miniaturas ficam sempre dentro do card (tamanho fixo, cantos arredondados, centralizadas), sem sair pelas bordas no iPhone.
- "Como fazer?" novo: remada serrote (dois pés no chão, base escalonada, mão livre no banco, nenhum joelho no banco) e elevação frontal masculina (pegada martelo, polegar para cima, alternando os braços).
- Animações corrigidas: puxada frontal, remada baixa, serrote, crucifixo invertido, rosca na polia, leg press, panturrilha em pé, elevação frontal, supino inclinado, crossover polia alta e tríceps francês.
- Service worker `meutreino-v25`.
