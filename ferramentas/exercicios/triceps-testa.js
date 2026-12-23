// Tríceps testa (deitada em banco reto, barra W). Braços apontando para cima e parados; só o antebraço desce, levando a
// barra até perto da testa, sem tocar na cabeça; pés no chão. O ponto mais baixo é calculado pela distância real entre a
// barra e a pele da cabeça (folga de ~2,5 cm). A barra acompanha as mãos (gira junto com o antebraço).
// Feminina (padrão) e masculina (triceps-testa-masc.js) usam este mesmo código.
import { THREE, DEG, M, v, rbox, box, cyl, between, idaEVolta, lerp } from '../base.js';
import { preparar, braco, orientarMao, fecharDedos, centroPega, pontosPele, pesoDe } from '../equipamentos-s28-forca.js';
import { marcarTricepsM } from '../equipamentos-masc-triceps.js';
import { personagemMasc } from '../personagem-masc.js';

const BT = 0.45;                        // topo do banco
const TH0 = 8 * DEG;                    // antebraço no alto (quase estendido)
const TILT = 0 * DEG;                   // braço vertical, parado
const R_BARRA = 0.0135, FOLGA = 0.028;  // folga mínima entre barra e cabeça no ponto mais baixo

// barra W (curva "EZ"): vai ao longo de x; z local = lado da palma. Pegada nos trechos inclinados, centro em |x| = gx.
function barraEZ(gx) {
  const g = new THREE.Group();
  const meio = 0.045, dz = 0.022, x1 = gx - meio, x2 = gx + meio;
  const P = [[-0.40, dz], [-x2, dz], [-x1, -dz], [0, 0], [x1, -dz], [x2, dz], [0.40, dz]].map(([x, z]) => v(x, 0, z));
  for (let i = 0; i < P.length - 1; i++) {
    const t = between(P[i], P[i + 1], R_BARRA, M.steel); t.name = 'barra'; g.add(t);
    const j = new THREE.Mesh(new THREE.SphereGeometry(R_BARRA, 12, 8), M.steel); j.position.copy(P[i + 1]); j.castShadow = true; g.add(j);
  }
  for (const s of [-1, 1]) {
    const luva = cyl(0.019, 0.11, M.steel, 'x'); luva.position.set(s * 0.35, 0, dz); g.add(luva);
    const anilha = cyl(0.085, 0.03, M.dark, 'x'); anilha.position.set(s * 0.34, 0, dz); anilha.name = 'anilha'; g.add(anilha);
    const aro = cyl(0.03, 0.036, M.gray, 'x'); aro.position.set(s * 0.34, 0, dz); g.add(aro);
    const presilha = cyl(0.025, 0.016, M.gray, 'x'); presilha.position.set(s * 0.315, 0, dz); g.add(presilha);
  }
  g.userData.P = P;
  return g;
}

export function criarCena({ masc = false } = {}) {
  const GX = masc ? 0.128 : 0.112;         // afastamento da pegada (um pouco menor que os ombros)
  return {
    id: 'triceps-testa',
    titulo: 'Tríceps testa',
    musculos: [],
    ...(masc ? { personagem: personagemMasc } : {}),
    camera: { pos: [2.55, 2.0, 1.15], alvo: [0.0, 0.62, -0.14], fov: 33 },
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      window.DBG = { b, THREE };                  // usado só nas conferências
      b.sombra(2.4, [0, 0.5, -0.2]);
      preparar(b);
      marcarTricepsM(b);
      const { tornozeloY: Ay, bolaY, pe: Lpe, braco: L1, antebraco: L2 } = medidas;

      // ---------- corpo deitado: costas, nádegas e cabeça encostadas no banco ----------
      let pelveY = 1.0, pescoco = 0, tronco = 0;          // tronco > 0: cabeça mais alta que o quadril
      const deitar = () => {
        b.reset();
        b.pelve(v(0, pelveY, 0));
        aim('pelvis', 'spine_03', wp('pelvis').add(v(0, Math.sin(tronco), -Math.cos(tronco))));
        aim('neck_01', 'Head', wp('neck_01').add(v(0, Math.sin(pescoco), -Math.cos(pescoco))));
      };
      const minimo = (filtro) => { let m = 9; for (const o of pontosPele(b, { cabelo: false })) if (filtro(o)) m = Math.min(m, o.p.y); return m; };
      const pesoCabeca = new Map();
      const naCabeca = ({ m, i }) => {
        if (!pesoCabeca.has(m)) pesoCabeca.set(m, pesoDe(m, ['Head']));
        return pesoCabeca.get(m)(i) > 0.6;
      };
      // costas e nádegas encostam juntas (sem arco): acha a inclinação em que o ponto mais baixo das duas coincide
      const baixo = () => [minimo((o) => !naCabeca(o) && Math.abs(o.p.x) < 0.14 && o.p.z > -0.14 && o.p.z < 0.10 && o.p.y < 1.3),
        minimo((o) => !naCabeca(o) && Math.abs(o.p.x) < 0.14 && o.p.z < -0.24 && o.p.z > -0.55)];
      let t0 = -20 * DEG, t1 = 20 * DEG;
      for (let k = 0; k < 16; k++) {
        tronco = (t0 + t1) / 2; deitar();
        const [nadega, costas] = baixo();
        if (nadega > costas) t0 = tronco; else t1 = tronco;   // nádega alta demais: sobe mais a cabeça
      }
      deitar();
      pelveY += BT - 0.008 - Math.min(...baixo());
      // inclina o pescoço até a parte de trás da cabeça encostar
      let a = -30 * DEG, c = 25 * DEG;
      for (let k = 0; k < 18; k++) {
        pescoco = (a + c) / 2; deitar();
        if (minimo(naCabeca) < BT - 0.008) a = pescoco; else c = pescoco;
      }
      deitar();

      // ---------- banco ----------
      const topo = BT;
      const assento = rbox(0.30, 0.09, 1.04, 0.035, M.pad, 0, topo - 0.045, -0.36); assento.name = 'banco'; scene.add(assento);
      scene.add(rbox(0.09, 0.05, 0.96, 0.012, M.white, 0, topo - 0.115, -0.36));
      for (const z of [-0.77, 0.08]) {
        scene.add(rbox(0.07, topo - 0.14, 0.07, 0.015, M.white, 0, (topo - 0.14) / 2 + 0.04, z));
        scene.add(rbox(0.46, 0.05, 0.08, 0.02, M.gray, 0, 0.025, z));
      }

      // ---------- barra ----------
      const barra = barraEZ(GX);
      scene.add(barra);
      const lados = [-1, 1];
      const posarPernas = () => {
        for (const s of lados) {
          const l = b.lado(s);
          b.perna(l, v(s * (masc ? 0.22 : 0.2), Ay, 0.44), v(s * 0.3, 1, 0.3));
          b.pe(l, v(s * 0.1 * Lpe, bolaY - Ay, 0.99 * Lpe));
        }
      };
      const ajuste = { l: 0, r: 0 };                  // corrige o x do punho para a mão cair na pegada
      let calibrando = false;
      const braços = (th) => {
        const G = v(); const med = {};
        for (const s of lados) {
          const l = b.lado(s);
          const S = wp('upperarm_' + l);
          const dE = v(0, Math.cos(TILT), -Math.sin(TILT));
          const E = S.clone().addScaledVector(dE, L1);
          const dx = (s * GX - ajuste[l] - E.x) / L2, k = Math.sqrt(1 - dx * dx);
          const f = v(dx, k * Math.cos(th), -k * Math.sin(th));                  // antebraço: 0 = para cima, desce para a cabeça
          const W = E.clone().addScaledVector(f, L2);
          braco(b, l, W, E.clone().sub(S.clone().add(W).multiplyScalar(0.5)), v(0, 0, -1));
          const palma = v(0, Math.sin(th), Math.cos(th));                         // pegada pronada: palma para os pés no alto
          orientarMao(b, l, f, v(-s, 0, 0), 0.6);
          const eixo = v(s * 0.09, 0, 0.044).normalize().applyAxisAngle(v(1, 0, 0), -th);
          fecharDedos(b, l, eixo, f, palma, [62, 130, 188], [-28, 8, 40]);
          const C = centroPega(b, l);
          G.add(C.multiplyScalar(0.5));
          med['cot' + l] = wp('lowerarm_' + l).distanceTo(E);                     // deve ser 0: braço parado
          med['gx' + l] = Math.abs(centroPega(b, l).x - s * GX);                  // mão sobre a pegada
          if (calibrando) ajuste[l] += centroPega(b, l).x - s * GX;
        }
        barra.position.set(0, G.y, G.z);
        barra.rotation.x = -th;
        scene.updateMatrixWorld(true);
        return med;
      };
      posarPernas();
      calibrando = true;
      for (let k = 0; k < 8; k++) { deitar(); posarPernas(); braços(50 * DEG); }
      calibrando = false;

      // ---------- ponto mais baixo: a barra chega perto da testa sem tocar ----------
      deitar(); posarPernas();
      const cabeca = pontosPele(b).filter((o) => o.m.isSkinnedMesh ? naCabeca(o) : true).map((o) => o.p);
      const distCabeca = () => {
        let m = 9;
        const P = barra.userData.P;
        for (let i = 0; i < P.length - 1; i++) {
          for (let k = 0; k <= 8; k++) {
            const q = barra.localToWorld(P[i].clone().lerp(P[i + 1], k / 8));
            for (const c of cabeca) m = Math.min(m, c.distanceTo(q));
          }
        }
        return m - R_BARRA;
      };
      let TH1 = 60 * DEG;
      for (; TH1 < 135 * DEG; TH1 += 0.5 * DEG) {
        deitar(); braços(TH1);
        if (distCabeca() < FOLGA) break;
      }

      return function pose(u) {
        const p = idaEVolta(u, 0.46, 0.55);            // 0 = braços estendidos, 1 = barra perto da testa
        const th = lerp(TH0, TH1, p);
        deitar(); posarPernas();
        const med = braços(th);
        med.folgaCabeca = distCabeca();
        med.cotovelo = th / DEG;
        med.peEsqY = wp('foot_l').y - Ay;
        window.MED = med;
      };
    },
  };
}

export default criarCena();
