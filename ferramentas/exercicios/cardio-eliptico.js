// Elíptico (quadríceps e glúteo). 24 quadros = 2 voltas (100 passos por minuto).
// Mecanismo de verdade: manivela na roda de trás (círculo) + haste do pé presa na ponta de baixo de uma
// alavanca com pivô no meio. A plataforma descreve uma elipse; quando ela vai para a frente,
// a mão do mesmo lado vem para trás. Os pés ficam inteiros nas plataformas.
import { THREE, DEG, M, v, rbox, box, cyl, between, esticar, mesh } from '../base.js';
import { MC, EX, rotX, prepararCorpo, alturaTornozelo, calcar, quadril, torcer, prepararMaos, empunhar, pintarMasc, tubo, camera,
  flexaoJoelho, solaMundo, distPlano, folgaBracos } from '../equipamentos-cardio.js';

const VOLTAS = 2;
const CZ = -0.72, CY = 0.36;          // eixo da manivela (roda, atrás)
const OZ = 0.43;                       // pivô da alavanca (coluna da frente)
const CURVA = 0.25;                   // a parte de cima da alavanca é curvada para quem treina (rad)
const PE_Z = -0.02;                    // meio do curso da plataforma
const F_Y = 0.24;                      // altura da ponta de baixo da alavanca
const PISO = 0.052;                    // piso da plataforma acima do meio da haste
const teta = (u) => Math.PI / 2 - 2 * Math.PI * VOLTAS * u;

export function criar({ personagem, id = 'cardio-eliptico' } = {}) {
  return {
    id,
    titulo: 'Elíptico',
    musculos: personagem ? [] : ['quadriceps', 'gluteo'],
    ...(personagem ? { personagem } : {}),
    camera: camera([0, 0.93, -0.14], 5.2, 66, 14, personagem ? 27.5 : 27),
    async montar(b) {
      const { scene, wp, aim, medidas } = b;
      b.sombra(2.5, [0, 0.7, -0.1]);
      const prep = prepararCorpo(b);
      if (personagem) pintarMasc(b, prep, ['quadriceps', 'gluteo']);
      prepararMaos(b, prep);
      const RG = 0.0235;                                     // raio da empunhadura
      const k = prep.L / 0.876;
      const R = 0.205 * k;                                    // manivela: passada de ~40 cm
      const OY = 1.12 * k;                                    // altura do pivô
      const LB = OY - F_Y;                                    // braço de baixo da alavanca
      const LT = 0.50 * k;                                    // braço de cima
      const LH = Math.hypot(OZ - CZ, F_Y - CY);               // comprimento da haste
      const KP = (PE_Z - CZ) / (OZ - CZ);                     // posição da plataforma na haste
      const PX = medidas.quadrilX + 0.047;                    // x das plataformas
      const HX = Math.max(PX + 0.095, medidas.ombroX + 0.075); // x das alavancas
      const HZ = PE_Z - 0.035;

      // ---- cinemática de um lado (a = ângulo da manivela) ----
      function lado(a) {
        const pino = v(0, CY + R * Math.sin(a), CZ + R * Math.cos(a));
        const baixo = (psi) => v(0, OY - LB * Math.cos(psi), OZ + LB * Math.sin(psi));
        let lo = -0.8, hi = 0.8;
        for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (baixo(m).distanceTo(pino) > LH) hi = m; else lo = m; }
        const psi = lo, frente = baixo(psi);
        const beta = Math.atan2(frente.y - pino.y, frente.z - pino.z);
        const n = v(0, Math.cos(beta), -Math.sin(beta));
        const piso = pino.clone().lerp(frente, KP).addScaledVector(n, PISO);
        return { pino, frente, psi, beta, n, piso, pitch: -beta / DEG };
      }
      const tornozeloDe = (q, s) => {
        const so = prep.sola[s > 0 ? 'l' : 'r'];
        const t = q.piso.clone().add(rotX(v(0, alturaTornozelo(prep, s > 0 ? 'l' : 'r', 0), so.A.z - (so.zMin + so.zMax) / 2), q.pitch));
        t.x = s * PX;
        return t;
      };
      // quadril: leve sobe e desce e balanço para o lado do pé de baixo
      const quadrilEm = (u, hy) => {
        const c = 2 * Math.PI * VOLTAS * u;
        return v(-0.012 * Math.cos(c), hy + 0.010 * Math.cos(2 * c), HZ);
      };
      const { coxa, canela } = medidas;
      const dMax = Math.sqrt(coxa * coxa + canela * canela + 2 * coxa * canela * Math.cos(17 * DEG));
      const maxDist = (hy) => {
        let m = 0;
        for (let i = 0; i < 48; i++) {
          const u = i / 48 / VOLTAS;
          for (const s of [-1, 1]) {
            const q = lado(teta(u) + (s > 0 ? 0 : Math.PI));
            m = Math.max(m, tornozeloDe(q, s).distanceTo(quadrilEm(u, hy).add(v(s * medidas.quadrilX, 0, 0))));
          }
        }
        return m;
      };
      let lo = 0.8, hi = 1.8;
      for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (maxDist(m) > dMax) hi = m; else lo = m; }
      const HY = lo;

      // ---- estrutura fixa ----
      const maq = new THREE.Group();
      scene.add(maq);
      const disco = (r, l, mat, x, y, z) => { const c = cyl(r, l, mat, 'x'); c.position.set(x, y, z); return c; };
      maq.add(tubo([v(0, 0.07, CZ - 0.34), v(0, 0.07, OZ + 0.20)], 0.052, M.gray));
      for (const z of [CZ - 0.34, OZ + 0.20]) {
        maq.add(tubo([v(-0.33, 0.045, z), v(0.33, 0.045, z)], 0.040, M.gray));
        for (const s of [-1, 1]) maq.add(rbox(0.08, 0.035, 0.11, 0.012, M.dark, s * 0.33, 0.0175, z));
      }
      // carenagem da roda (atrás)
      maq.add(disco(0.285, 0.135, M.white, 0, CY + 0.01, CZ));
      maq.add(rbox(0.135, 0.22, 0.42, 0.05, M.white, 0, 0.17, CZ));
      for (const s of [-1, 1]) maq.add(disco(0.215, 0.006, M.gray, s * 0.070, CY + 0.01, CZ));
      maq.add(disco(0.026, 0.20, M.steel, 0, CY, CZ));
      // coluna da frente, pivô das alavancas e painel
      maq.add(tubo([v(0, 0.09, OZ + 0.10), v(0, OY, OZ), v(0, OY + 0.36 * k, OZ - 0.02)], 0.048, M.white));
      maq.add(rbox(0.17, 0.30, 0.20, 0.05, M.white, 0, 0.18, OZ + 0.07));
      maq.add(disco(0.022, 2 * HX + 0.05, M.steel, 0, OY, OZ));
      maq.add(disco(0.052, 0.13, M.gray, 0, OY, OZ));
      const painel = new THREE.Group();
      painel.position.set(0, OY + 0.45 * k, OZ - 0.015);
      painel.rotation.x = 24 * DEG;
      painel.add(rbox(0.32, 0.22, 0.07, 0.03, M.white, 0, 0, 0));
      painel.add(rbox(0.22, 0.14, 0.015, 0.006, MC.tela, 0, 0.012, -0.034));
      maq.add(painel);

      // ---- partes móveis (um conjunto por lado) ----
      const conj = [-1, 1].map((s) => {
        const manivela = between(v(0, 0, 0), v(0, R, 0), 0.024, M.dark);
        const pino = cyl(0.015, PX - 0.07, M.steel, 'x');
        const haste = between(v(0, 0, 0), v(0, 0, LH), 0.023, M.gray);
        const junta = cyl(0.016, HX - PX + 0.03, M.steel, 'x');
        const luva = cyl(0.034, 0.05, M.dark, 'x');
        const plat = new THREE.Group();
        const comp = 0.34 * Math.max(1, k * 1.04);
        plat.add(rbox(0.135, 0.028, comp, 0.012, M.dark, 0, -0.014, 0));
        plat.add(rbox(0.135, 0.045, 0.022, 0.009, M.pad, 0, 0.004, comp / 2));          // borda da frente
        plat.add(rbox(0.135, 0.034, 0.018, 0.008, M.pad, 0, 0.000, -comp / 2));         // borda de trás
        plat.add(rbox(0.014, 0.030, comp, 0.006, M.pad, s * 0.066, 0.000, 0));          // aba de fora
        for (const z of [-0.09, 0.09]) plat.add(rbox(0.045, 0.030, 0.045, 0.01, M.gray, 0, -0.035, z));
        const baixo = between(v(0, 0, 0), v(0, LB, 0), 0.022, M.white);
        const cima = between(v(0, 0, 0), v(0, LT, 0), 0.022, M.white);
        const pega = cyl(RG, 0.17, M.pad, 'y');
        const topo = mesh(new THREE.SphereGeometry(0.023, 16, 12), M.pad);
        const cubo = cyl(0.040, 0.055, M.white, 'x');
        scene.add(manivela, pino, haste, junta, luva, plat, baixo, cima, pega, topo, cubo);
        return { s, manivela, pino, haste, junta, luva, plat, baixo, cima, pega, topo, cubo };
      });
      const marca = new THREE.Group();
      marca.position.set(0, CY + 0.01, CZ);
      for (const s of [-1, 1]) marca.add(disco(0.030, 0.009, M.dark, s * 0.072, 0.155, 0));
      scene.add(marca);

      const curva = personagem ? 0.31 : CURVA;
      const maoEm = (q, s) => {
        const cimaDir = v(0, Math.cos(q.psi + curva), -Math.sin(q.psi + curva));
        const g = v(s * HX, OY, OZ).addScaledVector(cimaDir, LT - 0.085);
        return { g, cimaDir };
      };
      const alvos = {};

      const pose = (u) => {
        const c = 2 * Math.PI * VOLTAS * u;
        const respira = Math.sin(2 * Math.PI * u + 0.8);
        marca.rotation.x = -2 * Math.PI * 3 * u;
        b.reset();
        const incl = 7 * DEG;
        quadril(b, quadrilEm(u, HY), v(0, Math.cos(incl), Math.sin(incl)), 2.5 * Math.sin(c));
        torcer(b, 'spine_02', v(0, 1, 0), -7 * Math.sin(c));
        torcer(b, 'spine_03', EX, 0.8 * respira);
        b.cabeca(3 + 0.7 * respira);
        for (const p of conj) {
          const { s } = p, l = b.lado(s);
          const q = lado(teta(u) + (s > 0 ? 0 : Math.PI));
          // manivela e haste
          const raiz = v(s * 0.088, CY, CZ), ponta = v(s * 0.088, q.pino.y, q.pino.z);
          esticar(p.manivela, raiz, ponta);
          p.pino.position.set(s * (0.075 + (PX - 0.07) / 2), q.pino.y, q.pino.z);
          const h0 = v(s * PX, q.pino.y, q.pino.z), h1 = v(s * PX, q.frente.y, q.frente.z);
          esticar(p.haste, h0, h1);
          p.luva.position.copy(h0);
          p.junta.position.set(s * (PX + HX) / 2, q.frente.y, q.frente.z);
          p.plat.position.set(s * PX, q.piso.y, q.piso.z);
          p.plat.rotation.x = q.pitch * DEG;
          // alavanca (pivô no meio)
          const pivo = v(s * HX, OY, OZ);
          esticar(p.baixo, v(s * HX, q.frente.y, q.frente.z), pivo);
          const m = maoEm(q, s);
          const alto = pivo.clone().addScaledVector(m.cimaDir, LT);
          esticar(p.cima, pivo, alto);
          p.cubo.position.copy(pivo);
          p.pega.position.copy(m.g);
          p.pega.quaternion.setFromUnitVectors(v(0, 1, 0), m.cimaDir);
          p.topo.position.copy(alto);

          b.perna(l, tornozeloDe(q, s), v(s * 0.04, 0, 1));
          calcar(b, prep, l, q.pitch, 0);
          // mão fechada em volta da haste, palma virada para dentro
          alvos[l] = empunhar(b, prep, l, { centro: m.g, eixo: m.cimaDir, raio: RG, palmaPara: v(-s, 0, 0),
            polo: v(s * 0.55, -0.8, -0.5), dir0: v(-s * 0.15, 0, 1) }).punho;
        }
        scene.updateMatrixWorld(true);
      };

      window.MEDIR = (u) => {
        pose(u);
        const r = { bracoCorpo: folgaBracos(prep), HY };
        for (const s of [-1, 1]) {
          const l = b.lado(s), q = lado(teta(u) + (s > 0 ? 0 : Math.PI)), m = maoEm(q, s);
          const sola = solaMundo(prep, l);
          r[l] = { folgaPlat: distPlano(sola, q.piso, q.n), erro: wp('foot_' + l).distanceTo(tornozeloDe(q, s)), joelho: flexaoJoelho(b, l),
            punho: wp('hand_' + l).distanceTo(alvos[l]),
            pontaDedo: wp('middle_04_leaf_' + l).sub(m.g).cross(m.cimaDir).length(), pontaPolegar: wp('thumb_04_leaf_' + l).sub(m.g).cross(m.cimaDir).length(),
            punhoDobra: wp('middle_01_' + l).sub(wp('hand_' + l)).angleTo(wp('hand_' + l).sub(wp('lowerarm_' + l))) / DEG, pz: q.piso.z, py: q.piso.y, mz: m.g.z, incl: q.pitch,
            sobra: [Math.min(...sola.map((p) => p.z)) - q.piso.z, Math.max(...sola.map((p) => p.z)) - q.piso.z] };
        }
        return r;
      };
      return pose;
    },
  };
}
export default criar();
