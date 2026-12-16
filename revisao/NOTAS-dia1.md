# Revisão do Dia 1 — contatos e colisões

Método: para cada animação, folha 24 quadros antes/depois em `revisao/quadros/` e inspeção em zoom, inclusive com câmeras de apoio (lateral, frontal, de cima, com os discos escondidos) que não entram no resultado. Câmera, visual e movimento aprovados foram mantidos. `app/animacoes/` não foi alterado; os WebP novos estão em `revisao/animacoes/`.

## leg-press-45
- Erro: o pé estava inclinado ~22° para dentro da plataforma, então os dedos atravessavam a placa (quadros de extensão) e ficava folga/afundamento conforme o ciclo.
- Mudou: sola paralela à plataforma (direção do pé quase ao longo da placa) e tornozelo recuado para a sola encostar na face da placa, sem folga nem penetração. Mãos nas alças, costas no encosto e joelhos longe do peito: sem erro.

## agachamento-smith
- Erro: a barra passava atrás da mão (a mão não envolvia a barra; os dedos fechavam no vazio acima dela).
- Mudou: mão 3,5 cm abaixo e 4,5 cm atrás da posição antiga, e a barra fica dentro da curva dos dedos nos 24 quadros. Pés no chão, postes e carros: sem erro.

## cadeira-extensora
- Erro 1: o cabo do peso saía da ponta da alavanca, atravessava a coxa e o abdômen até a torre.
- Erro 2: a travessa de aço da alavanca passava pelo meio dos dois joelhos e a "cauda" da alavanca ficava dentro do espaço entre as coxas.
- Mudou: a cauda agora desce para baixo/atrás do joelho, com travessa abaixo da coxa; o cabo desce, corre embaixo do assento (a coluna única do assento virou duas colunas, deixando o caminho livre) e sobe dentro da torre. Rolo continua acompanhando a canela; mãos nas alças e pés: sem erro.

## afundo-halteres
- Erro: os halteres encostavam/entravam na coxa (principalmente na perna de trás no fundo do afundo).
- Mudou: mãos 3 cm mais para fora; halteres ficam ao lado das coxas com folga nos 24 quadros. Pés no chão, joelho de trás sem tocar o chão: sem erro.

## panturrilha-em-pe
- Erro 1: as mãos não envolviam as empunhaduras (a empunhadura ficava do lado errado da mão, fora da curva dos dedos).
- Erro 2: no quadro mais baixo o calcanhar encostava/afundava um pouco na base da máquina.
- Mudou: mão deslocada para a posição certa (empunhadura dentro do punho); ângulo mais baixo do pé de -15° para -9° (calcanhar fica sobre a base). Apoios nos ombros: sem erro.

## abdominal-solo
- Erro: nos quadros de baixo a cabeça ficava na ponta do colchonete: o coque atravessava a borda/superfície.
- Mudou: colchonete 30 cm mais longo do lado da cabeça (sem mover a personagem) e cabeça levantada 8° (apoio na superfície). Pés, quadril e braços cruzados: sem erro.

## Pendências
- Nenhuma de colisão encontrada que reste. Observação visual: em perspectiva, a mão distante pode parecer sobrepor o rosto no agachamento (é só profundidade, não toque).
- Não alterei `base.js`; o gerador só foi usado com `--saida=revisao/animacoes`.
