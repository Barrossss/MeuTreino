// Puxada na polia alta com pegador triângulo (dorsais). Sentada, coxas presas sob o rolete, tronco levemente inclinado
// para trás e parado. Mãos próximas, palmas uma de frente para a outra. Puxa o pegador dos braços quase estendidos até o
// alto do peito, cotovelos descendo junto ao corpo.
// O triângulo se inclina junto com o cabo (olhal giratório). Cabo: pegador -> polia alta 1 -> polia alta 2 -> pilha. O cabo encosta na polia (sem folga) e o comprimento total é
// constante: a pilha sobe exatamente o que o pegador desce.
// Feminina (padrão) e masculina (puxada-triangulo-masc.js) usam este mesmo código.
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from '../base.js';
import { marcarMusculosDia2 } from '../musculos-dia2.js';
import { preparar, marcar, agarrar, raioPele, pontosPele } from '../equipamentos-s28-forca.js';
import { torreM, sobeTorre, caboPoli, em } from '../equipamentos-masc.js';
import { tangente, arco, polia } from '../equipamentos-masc-triceps.js';
import { personagemMasc } from '../personagem-masc.js';

const PZ = -0.12, SEAT = 0.50, YT = 2.20, RP = 0.06;
const ALT_V = 0.155;                                   // altura do vértice do triângulo acima das pegadas
const CHAO = 0.06;                                     // topo da base da máquina (onde ficam os pés)

export function criarCena({ masc = false } = {}) {
  const gx = masc ? 0.06 : 0.05, meio = masc ? 0.078 : 0.066;   // meia distância entre as pegadas e meio comprimento de cada
  return {
    id: 'puxada-triangulo',
    titulo: 'Puxada com triângulo',
    musculos: [],
    ...(masc ? { personagem: personagemMasc } : {}),
    camera: { pos: [3.18, 2.35, -1.9], alvo: [0.08, 1.082, 0.35], fov: 36.5 },
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      // ponto de baixo, medido a partir dos ombros: pegadas na frente do alto do peito (sem o punho entrar nele)
      const P = masc
        ? { inclina: 15, sobe: 0.01, frente: 0.33, cotovelo: 0.34 }
        : { inclina: 15, sobe: 0.01, frente: 0.30, cotovelo: 0.30 };
      window.DBG = { b, THREE, P };               // usado só nas conferências
      b.sombra(2.8, [0, 0.9, 0.2]);
      preparar(b);
      if (masc) marcarMusculosDia2(b, ['dorsaisM']); else marcar(b, ['dorsaisF']);
      const { tornozeloY: Ay, bolaY, pe: Lpe, braco: L1, antebraco: L2, coxa } = medidas;

      // ---------- sentar: as nádegas encostam no banco ----------
      const sentar = (py) => {
        b.reset();
        b.pelve(v(0, py, PZ));
        aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.cos(P.inclina * DEG), -Math.sin(P.inclina * DEG))));
        b.cabeca(0);
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          b.perna(l, v(s * 0.17, Ay + CHAO, PZ + 0.43), v(s * 0.12, 1, 0.4));          // pés em cima da base
          b.pe(l, v(s * 0.05 * Lpe, bolaY - Ay, 0.99 * Lpe));
        }
      };
      sentar(0.70);
      let minY = 9;
      for (const { p } of pontosPele(b, { cabelo: false })) if (p.z < PZ + 0.08 && p.z > PZ - 0.2 && p.y > 0.45 && p.y < 0.8 && Math.abs(p.x) < 0.2) minY = Math.min(minY, p.y);
      const PY = SEAT - (minY - 0.70) - 0.010;
      sentar(PY);

      // ---------- máquina ----------
      const ZP1 = 0.28, ZP2 = 0.82, ZS = ZP2 + RP, ZC = ZP2 + 0.14, XC = 0.38, YP = YT - 0.10;
      scene.add(rbox(0.84, 0.06, ZC - PZ + 0.46, 0.02, M.gray, 0, 0.03, (ZC + PZ) / 2 + 0.13));       // base: termina logo atrás do pé do banco
      scene.add(rbox(0.11, SEAT - 0.15, 0.11, 0.02, M.white, 0, (SEAT - 0.15) / 2 + 0.05, PZ));
      const banco = rbox(0.42, 0.09, 0.40, 0.035, M.pad, 0, SEAT - 0.045, PZ + 0.02); banco.name = 'banco'; scene.add(banco);
      for (const s of [-1, 1]) {
        const c = rbox(0.07, YT + 0.04, 0.07, 0.015, M.white, s * XC, (YT + 0.04) / 2 + 0.02, ZC); c.name = 'coluna'; scene.add(c);
      }
      scene.add(rbox(2 * XC + 0.10, 0.07, 0.09, 0.02, M.white, 0, YT, ZC));
      scene.add(rbox(0.09, 0.09, ZC - ZP1 + 0.08, 0.02, M.white, 0, YT, (ZC + ZP1) / 2 - 0.02));
      const C1 = v(0, YP, ZP1), C2 = v(0, YP, ZP2);
      polia(scene, C1, RP); polia(scene, C2, RP);
      for (const C of [C1, C2]) scene.add(rbox(0.11, 0.035, 0.05, 0.01, M.gray, 0, C.y + RP * 1.4, C.z));
      const tp = torreM(0, ZS, 1.95); scene.add(tp.grupo);

      // rolete sobre as coxas, preso nas colunas
      const rCima = raioPele(b, 'thigh_l', 'calf_l', 0.66, v(0, 1, 0), ['thigh_l']);
      const rolo = v(0, 0, 0);
      {
        const a = wp('thigh_l'), c = wp('calf_l');
        const q = a.clone().lerp(c, 0.66);
        const dir = c.clone().sub(a).normalize(), cima = v(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
        rolo.copy(q).addScaledVector(cima, rCima + 0.055 - 0.006);
        rolo.x = 0;
      }
      // apoio das coxas num poste entre as pernas, como nas máquinas de puxada
      for (const s of [-1, 1]) { const r1 = cyl(0.055, 0.20, M.pad, 'x'); r1.position.set(s * 0.145, rolo.y, rolo.z); r1.name = 'rolete'; scene.add(r1); }
      const r2 = cyl(0.016, 0.50, M.steel, 'x'); r2.position.copy(rolo); scene.add(r2);
      const poste = rbox(0.042, rolo.y - CHAO, 0.042, 0.01, M.white, 0, (rolo.y + CHAO) / 2, rolo.z); poste.name = 'poste'; scene.add(poste);
      scene.add(rbox(0.07, 0.09, 0.07, 0.015, M.gray, 0, rolo.y, rolo.z));
      scene.add(rbox(0.07, 0.10, 0.07, 0.015, M.gray, 0, CHAO + 0.05, rolo.z));

      // ---------- pegador triângulo (pegadas ao longo de z; o triângulo sobe até o olhal do cabo) ----------
      const tri = new THREE.Group();
      for (const s of [-1, 1]) {
        const g = cyl(0.0165, meio * 2, M.pad, 'z'); g.position.set(s * gx, 0, 0); g.name = 'pegada'; tri.add(g);
        for (const z of [-meio, meio]) {
          const h = between(v(s * gx, 0, z), v(0, ALT_V, z * 0.35), 0.0095, M.steel); h.name = 'haste'; tri.add(h);
          const j = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 10, 8), M.steel); j.position.set(s * gx, 0, z); tri.add(j);
        }
      }
      tri.add(between(v(0, ALT_V, -meio * 0.35), v(0, ALT_V, meio * 0.35), 0.013, M.steel));
      tri.add(between(v(0, ALT_V, 0), v(0, ALT_V + 0.035, 0), 0.008, M.steel));
      const olhal = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.005, 8, 20), M.steel); olhal.position.set(0, ALT_V + 0.05, 0); olhal.rotation.y = Math.PI / 2; olhal.castShadow = true; tri.add(olhal);
      scene.add(tri);
      const Y_OLHAL = ALT_V + 0.067;
      const cabo = caboPoli(scene, 12, 0.0065);                  // 13 pontos: pegador, arco da polia 1, arco da polia 2, pilha

      // ---------- trajetória do pegador ----------
      const dxOmbro = () => Math.abs(wp('upperarm_l').x) - gx;
      // ângulo em que o triângulo fica pendurado: o vértice segue a linha do cabo (olhal giratório)
      const pendurar = (y, z) => {
        let ang = 0, t;
        for (let k = 0; k < 6; k++) {
          t = tangente(v(0, y + Y_OLHAL * Math.cos(ang), z + Y_OLHAL * Math.sin(ang)), C1, RP, 'esq', 6);
          ang = Math.atan2(t.pts[1].z - z, t.pts[1].y - y);
        }
        return { ang, t };
      };

      return function pose(u) {
        const p = idaEVolta(u, 0.45, 0.55);           // 0 = em cima (braços estendidos), 1 = no peito
        sentar(PY);
        const shM = wp('upperarm_l').add(wp('upperarm_r')).multiplyScalar(0.5);
        const alcance = 0.955 * (L1 + L2) + 0.06;                              // braços quase estendidos
        const zAlto = shM.z + 0.22, zBaixo = shM.z + P.frente;
        const yAlto = shM.y + Math.sqrt(alcance ** 2 - dxOmbro() ** 2 - (zAlto - shM.z) ** 2);
        const yBaixo = shM.y + P.sobe;                                          // alto do peito (acima do busto)
        const L0 = pendurar(yAlto, zAlto).t.len;
        const y = lerp(yAlto, yBaixo, p), z = lerp(zAlto, zBaixo, p);
        const { ang, t } = pendurar(y, z);
        const eixo = v(0, -Math.sin(ang), Math.cos(ang));                       // eixo das pegadas (inclinado junto com o triângulo)
        // escápulas: sobem um pouco no alto, descem e vão para trás no fim
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          aim('clavicle_' + l, 'upperarm_' + l, wp('upperarm_' + l).add(v(-s * 0.008, lerp(0.022, -0.012, p), lerp(0.004, -0.028, p))));
        }
        const med = {};
        for (const s of [-1, 1]) {
          const l = b.lado(s);
          const S = wp('upperarm_' + l);
          const G = v(s * gx, y, z);
          const pole = v(s * lerp(1.0, P.cotovelo, p), lerp(-0.2, -1.0, p), lerp(0.25, -0.35, p));      // cotovelos descem junto ao corpo
          // os dedos saem do antebraço o mais reto possível, perpendiculares à pegada
          let ante = G.clone().sub(b.ik2(S, G.clone().add(v(0, -0.09, 0)), L1, L2, pole)).normalize();
          let r;
          for (let k = 0; k < 3; k++) {
            const dedos = ante.clone().addScaledVector(eixo, -ante.dot(eixo)).normalize();
            r = agarrar(b, l, G, { dedos, palma: v(-s, 0, 0), polegar: eixo.clone().negate().add(v(0, 0.1, 0)), eixo, pole, curva: [62, 132, 192], curvaPolegar: [-20, 20, 50] });
            ante = wp('hand_' + l).sub(wp('lowerarm_' + l)).normalize();
          }
          med['mao' + l] = r.centro.distanceTo(G);
          med['punhoDobra' + l] = ante.angleTo(wp('middle_01_' + l).sub(wp('hand_' + l))) / DEG;
          med['cotoveloX' + l] = Math.abs(wp('lowerarm_' + l).x);
        }
        tri.position.set(0, y, z);
        tri.rotation.x = ang;
        const dy = t.len - L0;                                        // cabo total constante: a pilha sobe o quanto o trecho da mão cresce
        const fim = sobeTorre(tp, dy, 6);
        cabo([...t.pts, ...arco(C2, RP, 90, 0, 3), fim]);
        scene.updateMatrixWorld(true);
        med.pilhaSobe = dy; med.pegadorY = y; med.triangulo = ang / DEG;
        med.caboDesvio = (Math.atan2(t.pts[1].z - z, t.pts[1].y - y) - ang) / DEG;   // 0 = cabo alinhado com o triângulo
        window.MED = med;
      };
    },
  };
}

export default criarCena();
