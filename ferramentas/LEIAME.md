# Gerador de animações 3D (ferramenta, fora do app)

Cada exercício vira um WebP animado (24 quadros de 100 ms, 640×640, em loop) em `app/animacoes/<id>.webp`.

## Gerar
```
node ferramentas/gerar.mjs <id>                 # um exercício
node ferramentas/gerar.mjs todos                # todos de ferramentas/exercicios/
node ferramentas/gerar.mjs <id> --previa        # só 4 quadros (0/25/50/75%) em ferramentas/.previa/<id>.png — rápido, para ajustar
node ferramentas/gerar.mjs todos --folha=ferramentas/conferencia-diaN.png   # gera tudo + folha de conferência
```
Precisa de Edge ou Chrome instalado (usado sem janela; ou defina `NAVEGADOR`). Nada é baixado. O comando abre e encerra o próprio servidor/navegador. Se o WebP passar de 400 KB, a qualidade é reduzida sozinha. Rodar `npm install` antes (sharp).

## Criar um exercício novo
Crie `ferramentas/exercicios/<id>.js` (copie o mais parecido: `leg-press-45.js` deitado em máquina, `agachamento-smith.js` em pé com barra, `afundo-halteres.js` em pé livre, `abdominal-solo.js` no chão, `panturrilha-em-pe.js` máquina por trás, `cadeira-extensora.js` sentado):

```js
import { THREE, DEG, M, v, rbox, box, cyl, between, halter, idaEVolta, lerp } from '../base.js';
export default {
  id: 'meu-exercicio',
  musculos: ['quadriceps'],             // quadriceps | gluteo | panturrilha | abdomen (vermelho por cima da textura)
  camera: { pos: [x,y,z], alvo: [x,y,z], fov: 30 },   // câmera fixa de cima, em 3/4
  async montar(b) {
    // 1) monte o equipamento com as peças (M.white/gray/dark/pad/steel, rbox, box, cyl, between, halter)
    // 2) devolva pose(u): u de 0 a 1 = um ciclo
    return (u) => {
      const p = idaEVolta(u, 0.4, 0.5);  // 0→1→0 com pausa no topo (nunca quadros idênticos: o WebP juntaria)
      b.reset();
      b.pelve(v(0, 0.9, 0));                                  // posição da pelve
      b.aim('pelvis', 'spine_03', b.wp('pelvis').add(v(0,1,0))); // direção do tronco
      b.cabeca(2);
      b.perna('l', tornozeloAlvo, poloDoJoelho); b.pe('l', direcaoDoPe);  // IK das pernas (l = +x, r = -x)
      b.braco('l', maoAlvo, poloDoCotovelo);
      b.segurar('l', { dedos, polegar, eixo, giro });          // mão fechada em cabo
    };
  },
};
```
Regras: modelo olha para +z, y é para cima, medidas do corpo em `b.medidas` (coxa, canela, pe, braco, antebraco, tornozeloY, bolaY). Pés apoiados: tornozelo em `medidas.tornozeloY` acima da superfície. Confira sempre sem peça atravessando o corpo ou o equipamento. Para a luz/sombra cobrir cenas grandes: `b.sombra(raio, [x,y,z])`.

## Arquivos
- `base.js`: luz, fundo, chão, personagem + cabelo, IK, mãos, músculo vermelho, peças.
- `gerar-quadros.html` + `servidor.mjs`: página que renderiza (1280², reduzido a 640) e servidor local de apoio.
- `gerar.mjs`: orquestra tudo e monta o WebP.
- `.quadros/` e `.previa/` são temporários (fora do Git).

## Personagem masculino (ficha masculina)
- Modelo: Quaternius "Superhero Male" (CC0), em `ferramentas/modelos/` (licença em `modelos/LICENCA.md`).
- `personagem-masc.js`: configuração do personagem (cabelo curto, short escuro acima do joelho criado em código). Use com `criarBase({ personagem: personagemMasc })`.
- Fotos de aprovação: `node ferramentas/gerar-personagem.mjs masc` (frente, costas, lado) e `... fem` (frente), em `ferramentas/saida/` (fora do Git).
