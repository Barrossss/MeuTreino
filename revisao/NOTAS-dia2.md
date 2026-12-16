# Revisão do Dia 2 — notas por animação

Método: folha de 24 quadros (6×4) da versão atual (`*-antes.png`), zoom em quadros-chave (incluindo vistas laterais de depuração, fora da câmera aprovada), correção, nova folha (`*-depois.png`). Câmera e movimento mantidos (exceto onde indicado). `app/animacoes/` não foi tocado.

## supino-maquina — corrigida
- Errado: a ponta dos dedos dos pés entrava na barra de apoio da frente (pés a 0,46 m do quadril, barra em z=0,62).
- Mudou: pés recuados 7 cm (`PZ + 0.39`). Equipamento, pegada e movimento iguais. Mãos nas manoplas, cabos e encosto sem erro.

## puxada-frontal — corrigida
- Errado: nos quadros do meio (barra na altura do queixo) a barra atravessava o rosto/pescoço da personagem.
- Mudou: a barra passa mais à frente do corpo (z de +0,17 a +0,31 em relação aos ombros, antes +0,14 a +0,20). Cabo continua preso ao centro da barra. Roletes das coxas, banco e pés sem erro.

## remada-baixa — corrigida
- Errado 1: os pés atravessavam as placas de apoio (dedos saíam pelo outro lado da placa).
- Errado 2: o cabo que vai da polia à torre atravessava a caixa branca atrás da polia.
- Mudou: placas reposicionadas a partir do tornozelo (sola encostada na face da placa, inclinação de 20° mantida), pés abertos de ±0,13 para ±0,16 (o cabo passa livre entre as placas); caixa da polia trocada por duas bochechas laterais, deixando o cabo passar no meio. Pés agora apontam ao longo da placa. Movimento do tronco e dos braços igual.

## elevacao-frontal — sem erros encontrados
- Halter na mão, sem atravessar coxa ou tronco (conferido também por vista do lado oposto); outro braço pendurado ao lado do corpo sem entrar na coxa. Pés no chão. Nenhuma versão nova gerada.

## elevacao-lateral — sem erros encontrados
- Halteres na altura do quadril ficam ao lado do quadril, sem entrar nele, em todos os quadros (conferido a olho); mãos fechadas no cabo. Nenhuma versão nova gerada.

## biceps-polia — corrigida
- Errado: no alto da rosca a barra W encostava/entrava no peito (conferido por vista lateral).
- Mudou: cotovelos avançam até 6 cm para a frente conforme sobe (como numa rosca real), afastando a barra do peito; base com 1,5 cm a mais à frente. Cabo, pegada e pés sem erro.

## triceps-polia — corrigida (era o caso principal)
- Errado: na extensão, as mãos e a barra ficavam ATRÁS do quadril (dentro do glúteo) e o cabo atravessava o peito/corpo para chegar à barra.
- Mudou: cotovelos avançam levemente (2 → 7 cm à frente do ombro) e a extensão termina com o antebraço a 28° (antes 10°), deixando a barra na frente das coxas; o cabo desce da polia sem tocar o corpo. Movimento continua partindo de 90° e estendendo.

## prancha — sem erros encontrados
- Já está apoiada nos antebraços, cotovelos sob os ombros, mãos espalmadas no colchonete, peito e quadril sem tocar, pontas dos pés sobre o colchonete. Nenhuma versão nova gerada.

## Limites desta conferência
- Conferido a olho em 24 quadros e vistas ampliadas; não há detector automático de colisão. Contatos de ~1 cm entre mão e barra são intencionais (pegada).
- Nada foi mudado em `base.js`, `gerar.mjs`, `app/` ou arquivos de outros dias.
