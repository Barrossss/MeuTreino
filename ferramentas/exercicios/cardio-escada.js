// Escada (simulador de degraus rolantes; quadríceps e glúteo).
// 24 quadros = 1 ciclo (2 degraus, 50 degraus por minuto). Os degraus descem sem parar; o pé apoiado fica
// inteiro no degrau e desce junto com ele, enquanto o outro sobe e pisa mais acima. Mãos leves no corrimão.
import { THREE, DEG, M, v, rbox, box, cyl, between, mesh } from '../base.js';
import { MC, mod, rotX, hermite, prepararCorpo, alturaTornozelo, calcar, quadril, torcer, prepararMaos, empunhar, pintarMasc, tubo, camera,
  flexaoJoelho, solaMundo, folgaBracos } from '../equipamentos-cardio.js';

const SOBE = 0.19;               // altura de um degrau
const APOIO = 0.6;               // fração do ciclo com o pé no degrau
const TAMPO = 0.04;              // espessura do piso do degrau
const Y0 = 0.50;                 // altura do degrau onde o pé pisa
const HC = 0.21;                 // topo da carcaça de baixo, onde os degraus somem
const HZ = -0.04;

export function criar({ personagem, id = 'cardio-escada' } = {}) {
  return {
    id,
    titulo: 'Escada',
    musculos: personagem ? [] : ['quadriceps', 'gluteo'],
    ...(personagem ? { personagem } : {}),
    camera: camera([0, 0.99, -0.07], 5.2, 101, 16, personagem ? 26 : 25.5),
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      b.sombra(2.5, [0, 0.8, 0]);
      const prep = prepararCorpo(b);
      if (personagem) pintarMasc(b, prep, ['quadriceps', 'gluteo']);
      prepararMaos(b, prep);
      const RG = 0.023;                                      // raio do punho do corrimão
      const k = prep.L / 0.876;
      const so = prep.sola.l;
      const atras = so.A.z - so.zMin, frente = so.zMax - so.A.z;     // calcanhar e ponta em relação ao tornozelo
      const AVANCO = atras + frente - 0.005;                          // profundidade de um degrau
      const PISO_P = AVANCO + 0.035;                                  // piso (entra um pouco sob o degrau de cima)
      const Ay = alturaTornozelo(prep, 'l', 0);
      const Z0 = HZ + 0.17 * k;                                       // tornozelo ao pisar
      const ZN0 = Z0 - atras - 0.008;                                 // beirada do degrau pisado (quadro 1)
      const PX = medidas.quadrilX - 0.004;

      // ---- trajeto de um pé: f = 0 pisa; até APOIO desce com o degrau; depois sobe para o próximo ----
      const apoio = (f) => ({ z: Z0 - 2 * AVANCO * f, y: Y0 + Ay - 2 * SOBE * f, pitch: 0 });
      const ini = apoio(APOIO), fim = apoio(0);
      const chaves = [
        { t: APOIO, ...ini, mz: -2 * AVANCO, my: -2 * SOBE, mpitch: 0 },
        { t: 0.69, z: ini.z - 0.064, y: ini.y + 0.118, pitch: 20 },
        { t: 0.80, z: Z0 - 1.02 * AVANCO, y: fim.y + 0.030, pitch: 20 },
        { t: 0.90, z: Z0 - 0.42 * AVANCO, y: fim.y + 0.090, pitch: 4 },
        { t: 1, ...fim, mz: -2 * AVANCO * 0.6, my: -2 * SOBE, mpitch: 0 },
      ];
      const pe = (f) => {
        f = mod(f, 1);
        if (f <= APOIO) return apoio(f);
        return { z: hermite(chaves, f, 'z'), y: hermite(chaves, f, 'y'), pitch: hermite(chaves, f, 'pitch') };
      };

      // ---- quadril ----
      const { coxa, canela } = medidas;
      const dMax = Math.sqrt(coxa * coxa + canela * canela + 2 * coxa * canela * Math.cos(16 * DEG));
      const balanco = (u) => v(0.022 * Math.sin(2 * Math.PI * (u - 0.05)), -0.016 * Math.cos(4 * Math.PI * u), 0);
      let HY = 2;
      for (let i = 0; i <= 48; i++) {
        const u = (i / 48) * APOIO, q = pe(u), bl = balanco(u);
        const dx = PX - (medidas.quadrilX + bl.x), dz = q.z - HZ;
        HY = Math.min(HY, q.y + Math.sqrt(dMax * dMax - dz * dz - dx * dx) - bl.y);
      }

      // ---- máquina ----
      const maq = new THREE.Group();
      scene.add(maq);
      const rampa = (z, folga = 0) => Y0 + ((z - ZN0) / AVANCO) * SOBE - folga;
      const ZB = ZN0 - 1.64 * AVANCO;                 // frente da base (atrás de quem treina)
      const ZT = ZN0 + 1.62 * AVANCO;                 // começo da torre de cima
      const YT = Y0 + 2 * SOBE + 0.10;
      const LARG = 0.54;
      const TW = 0.43 * AVANCO + PISO_P + 0.03;          // fundo da torre: nenhum degrau aparece do outro lado
      // carcaça de baixo (única, até a torre): os degraus afundam nela e nunca chegam ao chão
      const Z_TRAS = ZB - AVANCO * 1.15;
      maq.add(rbox(LARG + 0.20, HC, ZT + 0.06 - Z_TRAS, 0.045, M.white, 0, HC / 2, (Z_TRAS + ZT + 0.06) / 2));
      const zAfunda = ZN0 + ((HC - Y0) / SOBE) * AVANCO;          // onde o degrau entra na carcaça
      maq.add(box(LARG + 0.02, 0.004, PISO_P + 0.02, M.dark, 0, HC + 0.001, zAfunda + PISO_P / 2));   // boca da entrada
      maq.add(rbox(LARG + 0.20, YT, TW, 0.07, M.white, 0, YT / 2, ZT + TW / 2));
      maq.add(rbox(LARG - 0.02, 0.05, 0.02, 0.008, M.gray, 0, YT - 0.09, ZT - 0.006));
      // laterais fechadas embaixo dos degraus
      const yBaixo = (z) => rampa(z, SOBE - 0.015);                // linha por baixo dos blocos
      const z0 = ZN0 + ((HC - Y0 + SOBE - 0.015) / SOBE) * AVANCO;
      const perfil = new THREE.Shape([new THREE.Vector2(z0, HC - 0.02), new THREE.Vector2(ZT + 0.02, HC - 0.02), new THREE.Vector2(ZT + 0.02, yBaixo(ZT + 0.02))]);
      for (const s of [-1, 1]) {
        const lado = mesh(new THREE.ExtrudeGeometry(perfil, { depth: 0.035, bevelEnabled: false }), M.white);
        lado.rotation.y = -Math.PI / 2;
        lado.position.x = s * (LARG / 2 + 0.035) + 0.0175;
        maq.add(lado);
      }
      const HR = Math.max(0.325, medidas.ombroX + 0.13);
      // corrimãos e painel
      const railY = (z) => HY + 0.045 + (z - HZ) * 0.16;
      const Z_A = HZ - 0.20, Z_B = HZ + 0.40;
      for (const s of [-1, 1]) {
        const x = s * HR;
        maq.add(tubo([v(x, railY(Z_A) - 0.09, Z_A - 0.03), v(x, railY(Z_A), Z_A), v(x, railY(Z_B), Z_B), v(s * 0.22, railY(Z_B) + 0.07, ZT + 0.14)], 0.022, M.steel));
        maq.add(tubo([v(x, railY(HZ + 0.04), HZ + 0.04), v(x, railY(HZ + 0.28), HZ + 0.28)], RG, M.pad));
        maq.add(tubo([v(x, railY(Z_A) - 0.09, Z_A - 0.03), v(x, HC - 0.03, Z_A - 0.03)], 0.020, M.white));
      }
      maq.add(tubo([v(0, YT - 0.05, ZT + 0.17), v(0, railY(Z_B) + 0.07, ZT + 0.16), v(0, HY + 0.45, ZT + 0.06)], 0.045, M.white));
      maq.add(tubo([v(-0.22, railY(Z_B) + 0.07, ZT + 0.14), v(0.22, railY(Z_B) + 0.07, ZT + 0.14)], 0.022, M.steel));
      const painel = new THREE.Group();
      painel.position.set(0, HY + 0.49, ZT + 0.05);
      painel.rotation.x = 26 * DEG;
      painel.add(rbox(0.36, 0.24, 0.07, 0.03, M.white, 0, 0, 0));
      painel.add(rbox(0.25, 0.16, 0.015, 0.006, MC.tela, 0, 0.012, -0.034));
      maq.add(painel);

      // degraus: piso, friso claro na beirada e espelho (frente)
      const degraus = [];
      for (let j = -4; j <= 3; j++) {
        const g = new THREE.Group();
        g.add(rbox(LARG, TAMPO, PISO_P, 0.012, M.pad, 0, -TAMPO / 2, PISO_P / 2));
        g.add(box(LARG - 0.03, 0.008, 0.028, M.steel, 0, -0.002, 0.017));
        const corpo = box(LARG - 0.02, SOBE - TAMPO, PISO_P - 0.03, M.gray, 0, -TAMPO - (SOBE - TAMPO) / 2, 0.022 + (PISO_P - 0.03) / 2);
        const fresta = box(LARG - 0.06, 0.022, 0.006, M.dark, 0, -TAMPO - 0.035, 0.0195);
        g.add(corpo, fresta);
        scene.add(g);
        degraus.push({ j, g });
      }
      const beirada = (j, u) => ({ z: ZN0 + (j - 2 * u) * AVANCO, y: Y0 + (j - 2 * u) * SOBE, n: j - 2 * u });

      // pegada no corrimão: ponto do tubo no meio da mão e direção do tubo
      const eixoRail = v(0, 0.16, 1).normalize();
      const centroMao = (s) => v(s * HR, railY(HZ + 0.15), HZ + 0.15);
      const alvos = {};

      const pose = (u) => {
        for (const { j, g } of degraus) {
          const d = beirada(j, u);
          g.visible = d.y > HC + 0.002 && d.n < 2.05;
          g.position.set(0, d.y, d.z);
        }
        const respira = Math.sin(2 * Math.PI * u * 2 + 0.8);
        b.reset();
        const incl = 9 * DEG;
        quadril(b, v(0, HY, HZ).add(balanco(u)), v(0, Math.cos(incl), Math.sin(incl)), 4 * Math.cos(2 * Math.PI * u));
        torcer(b, 'spine_02', v(0, 1, 0), -5 * Math.cos(2 * Math.PI * u));
        torcer(b, 'spine_03', v(1, 0, 0), 0.8 * respira);
        b.cabeca(6 + 0.7 * respira);
        for (const s of [-1, 1]) {
          const l = b.lado(s), q = pe(u + (s > 0 ? 0 : 0.5));
          b.perna(l, v(s * PX, q.y, q.z), v(s * 0.05, 0, 1));
          calcar(b, prep, l, q.pitch, 0);
          // mão leve por cima do corrimão, dedos em volta do tubo
          alvos[l] = empunhar(b, prep, l, { centro: centroMao(s), eixo: eixoRail, raio: RG, palmaPara: v(-s * 0.3, -1, 0),
            polo: v(s * 0.8, -0.35, -0.6), dir0: v(s * 0.45, -0.25, 0.85), reto: 0.6 }).punho;
        }
        scene.updateMatrixWorld(true);
      };

      // ---- conferência: pé apoiado encostado no degrau e nada atravessando degrau ----
      const geo = prep.corpo.geometry, sk = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
      const nomes = prep.corpo.skeleton.bones.map((x) => x.name);
      const pernas = new Set(nomes.map((n, i) => (/^(calf|foot|ball)/.test(n) ? i : -1)).filter((i) => i >= 0));
      const idx = [];
      for (let i = 0; i < geo.attributes.position.count; i++) {
        let w = 0; for (let j = 0; j < 4; j++) if (pernas.has(sk.getComponent(i, j))) w += sw.getComponent(i, j);
        if (w > 0.5) idx.push(i);
      }
      function invasao(u) {
        const p = v(); let pior = 0;
        const caixas = [];
        for (const { j } of degraus) {
          const d = beirada(j, u);
          if (d.y <= HC + 0.002 || d.n >= 2.05) continue;
          caixas.push([d.y - TAMPO, d.y, d.z, d.z + PISO_P], [d.y - SOBE, d.y - TAMPO, d.z + 0.022, d.z + PISO_P - 0.008]);
        }
        caixas.push([0, HC, Z_TRAS, ZT + 0.06]);
        for (const i of idx) {
          prep.corpo.getVertexPosition(i, p).applyMatrix4(prep.corpo.matrixWorld);
          for (const [y0, y1, z0, z1] of caixas) {
            if (p.y > y0 && p.y < y1 && p.z > z0 && p.z < z1) pior = Math.max(pior, Math.min(p.y - y0, y1 - p.y, p.z - z0, z1 - p.z));
          }
        }
        return pior;
      }
      window.MEDIR = (u) => {
        pose(u);
        const r = { bracoCorpo: folgaBracos(prep), HY, invade: invasao(u) };
        for (const s of [-1, 1]) {
          const l = b.lado(s), f = mod(u + (s > 0 ? 0 : 0.5), 1), q = pe(f), pts = solaMundo(prep, l);

          const piso = Y0 - 2 * SOBE * f;
          r[l] = { apoio: f <= APOIO, folga: Math.min(...pts.map((p) => p.y)) - piso,
            calcanharDaBeirada: f <= APOIO ? Math.min(...pts.map((p) => p.z)) - (ZN0 - 2 * AVANCO * f) : null,
            erro: wp('foot_' + l).distanceTo(v(s * PX, q.y, q.z)), joelho: flexaoJoelho(b, l), punho: wp('hand_' + l).distanceTo(alvos[l]),
            pontaDedo: wp('middle_04_leaf_' + l).sub(centroMao(s)).cross(eixoRail).length(), pontaPolegar: wp('thumb_04_leaf_' + l).sub(centroMao(s)).cross(eixoRail).length(),
            punhoDobra: wp('middle_01_' + l).sub(wp('hand_' + l)).angleTo(wp('hand_' + l).sub(wp('lowerarm_' + l))) / DEG };
        }
        return r;
      };
      return pose;
    },
  };
}
export default criar();
