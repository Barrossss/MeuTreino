# Revisão das animações do Dia 3

Método: folha 6×4 com os 24 quadros antes e depois (`revisao/quadros/<id>-antes.png` e `-depois.png`), mais uma medição numérica por quadro (vértices do corpo dentro de banco, almofadas, rolos, barras, plataformas; tolerância ≤ 1 cm, que é o contato normal de mão em empunhadura). Versão atual em `app/animacoes/` não foi tocada. WebP novos em `revisao/animacoes/` (24 quadros, 640×640, loop, 158–310 KB).

## elevacao-pelvica (a pior) — corrigida
Estava errado:
- O corpo afundava até 5 cm no banco (as escápulas ficavam dentro dele).
- O apoio do quadril (cilindro) ficava 5–7 cm dentro do quadril/coxa em todos os quadros.
- As mãos, em cima do apoio, não alcançavam (o braço fica curto no topo) e os dedos entravam no estofado; antebraços encostavam nas hastes.
- Os pés afundavam 1,2 cm nas placas do chão.
- Havia um estofado do banco duplicado.
Mudou:
- Banco 6 cm mais baixo: as escápulas apoiam em cima do estofado.
- O apoio agora é calculado quadro a quadro para assentar tangente por cima do quadril (sem atravessar); fica um pouco mais largo, hastes mais afastadas.
- As mãos seguram empunhaduras novas nas hastes (alcançáveis em todo o ciclo), com cotovelos dobrados.
- Pés apoiados em cima das placas. Câmera e movimento do quadril iguais.

## stiff-barra — sem erros encontrados
Barra a ≥ 7 cm das coxas e canelas nos quadros de passagem (medido), anilhas fora do corpo, mãos na barra, pés no chão. Nenhuma versão nova gerada.

## mesa-flexora — corrigida
- Pontas dos dedos (mãos) entravam até 5 cm no canto do estofado do banco; empunhaduras afastadas para fora (x 0,30 → 0,37).
- O resto estava certo: o rolo acompanha o tornozelo e não atravessa a canela em nenhum quadro; coxas e tronco apoiam no banco (folga ≤ 7 mm). Medição final sem nenhum contato acima de 1,2 cm.

## agachamento-sumo — corrigida
- A cabeça de cima do halter entrava até 3,7 cm na barriga/púbis, e as mãos (dedos curvados como em cabo fino) entravam na cabeça.
- O halter agora se afasta do corpo o mínimo necessário em cada quadro (tangente) e as mãos seguram as laterais da cabeça de cima, com os dedos abertos por baixo, sem entrar nela. Coxas/pernas não tocam o halter.

## abducao-maquina — corrigida
- Almofadas laterais entravam até 3 cm nas coxas (e na mão); folga lateral ampliada, almofada mais baixa e mais curta, ainda acompanhando a coxa em todo o ângulo.
- Haste de ligação da almofada atravessava a canela com as pernas abertas: agora sai da ponta de trás da almofada.
- Escora das empunhaduras cruzava antebraço/canela: virou um poste vertical na frente; empunhaduras um pouco mais altas e afastadas.

## coice-maquina — corrigida
- Estofado do peito entrava até 4 cm no tórax e nos ombros/braços: afastado 5 cm e mais estreito (0,34 → 0,26 m).
- Sem outros contatos (placa do pé acompanha o pé; plataforma apoia os pés).

## panturrilha-sentada — corrigida
- Coxas afundavam até 5 cm no assento quando o calcanhar está embaixo: assento mais curto (a coxa avança além da borda).
- Calcanhares afundavam até 4,5 cm no degrau: degrau recuado para começar na bola do pé, calcanhar livre para descer; bola do pé 2 cm acima do degrau.
- Almofada entrava 6–7 cm nas coxas e as mãos nela: almofada assenta tangente por cima das coxas; mãos em cima do estofado, dedos abertos.

## Pendências / observações
- A medição só vê vértices do corpo dentro de caixas/cilindros; a conferência visual final foi feita nas folhas.
- Câmeras e movimentos mantidos; apenas a posição dos equipamentos mudou (um pouco mais largo/alto em alguns).
- A base (`base.js`) não foi alterada: os dedos abertos foram ajustados nos próprios arquivos dos exercícios.
