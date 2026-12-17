// Personagem masculino: Quaternius "Superhero Male" (CC0), sem camisa, short escuro acima do joelho, cabelo curto.
// Usado por gerar-personagem.html (fotos de aprovação) e, depois, pelas animações da ficha masculina.
// O modelo já vem sem camisa e com uma sunga pintada na textura; o short é uma "casca" 3D feita aqui,
// copiando os triângulos do próprio corpo (mesma pele/ossos, então acompanha qualquer pose) e afastando-os do corpo.
import * as THREE from 'three';

const URL_MASC = new URL('./modelos/superhero_male.glb', import.meta.url).href;
const URL_CABELO_MASC = new URL('./modelos/cabelo_masc_curto.glb', import.meta.url).href;

// Short: do osso da pelve até `ACIMA_JOELHO` metros acima do joelho. Folga cresce do cós para a barra.
const ACIMA_JOELHO = 0.11;
const FOLGA_COS = 0.004, FOLGA_BARRA = 0.007;
const COR_SHORT = 0x2c2f35;

function criarShort(corpo, bones) {
  const geo = corpo.geometry;
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const idx = geo.index.array;
  const Y = (n) => bones[n].getWorldPosition(new THREE.Vector3()).y;
  const yCos = Y('pelvis') + 0.14;                  // cós na linha da cintura (cobre a sunga pintada)
  const yBarra = Y('calf_l') + ACIMA_JOELHO;        // barra acima do joelho
  const nomes = corpo.skeleton.bones.map((b) => b.name);
  const bracos = new Set(nomes.map((n, i) => (/upperarm|lowerarm|hand|thumb|index|middle|ring|pinky|clavicle/.test(n) ? i : -1)).filter((i) => i >= 0));
  const m = corpo.matrixWorld;
  const p = new THREE.Vector3();
  const mundoY = (i) => p.fromBufferAttribute(pos, i).applyMatrix4(m).y;
  const pesoBraco = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (bracos.has(si.getComponent(i, k))) w += sw.getComponent(i, k); return w; };

  // 1) triângulos cujo centro está entre o cós e a barra e que não são dos braços
  const usados = new Map(); const tri = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const cy = (mundoY(a) + mundoY(b) + mundoY(c)) / 3;
    if (cy > yCos + 0.05 || cy < yBarra) continue;
    if (pesoBraco(a) > 0.2 || pesoBraco(b) > 0.2 || pesoBraco(c) > 0.2) continue;
    tri.push(a, b, c);
  }
  // 2) nova geometria: posições deslocadas pela normal (folga cresce para baixo) e pontas cortadas retas
  const mapa = new Map(); const P = [], N = [], U = [], SI = [], SW = [], I = [];
  
  const v = new THREE.Vector3(), nn = new THREE.Vector3();
  for (const i of tri) {
    if (!mapa.has(i)) {
      v.fromBufferAttribute(pos, i); nn.fromBufferAttribute(nor, i).normalize();
      const w = v.clone().applyMatrix4(m);
      const t = Math.min(1, Math.max(0, (yCos - w.y) / (yCos - yBarra)));
      const folga = FOLGA_COS + (FOLGA_BARRA - FOLGA_COS) * t;
      // afasta pela normal, mas só no plano horizontal (o short não "incha" para cima/baixo)
      const h = new THREE.Vector3(nn.x, 0, nn.z); if (h.lengthSq() > 1e-4) h.normalize(); else h.set(0, 0, 0);
      v.addScaledVector(nn.lerp(h, 0.15).normalize(), folga);
      v.y = Math.min(Math.max(v.y, yBarra), yCos);            // borda reta
      mapa.set(i, P.length / 3);
      P.push(v.x, v.y, v.z); N.push(nn.x, nn.y, nn.z); U.push(uv.getX(i), uv.getY(i));
      for (let k = 0; k < 4; k++) { SI.push(si.getComponent(i, k)); SW.push(sw.getComponent(i, k)); }
    }
    I.push(mapa.get(i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  g.setIndex(I);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: COR_SHORT, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  const short = new THREE.SkinnedMesh(g, mat);
  short.bind(corpo.skeleton, corpo.bindMatrix);
  short.castShadow = true; short.receiveShadow = true; short.frustumCulled = false;
  short.name = 'Short';
  corpo.parent.add(short);
  return short;
}

export const personagemMasc = {
  modelo: URL_MASC,
  cabelo: URL_CABELO_MASC,
  cabeloCor: 0x2e2019,
  ajustar({ pessoa, bones, corpo }) {
    pessoa.updateMatrixWorld(true);
    criarShort(corpo, bones);
    // sobrancelhas na cor do cabelo
    pessoa.traverse((o) => { if (o.isMesh && o.name === 'Eyebrows') { o.material = o.material.clone(); o.material.color.set(0x2e2019); } });
    const Y = (n) => bones[n].getWorldPosition(new THREE.Vector3()).y;
    window.INFO = { pelve: Y('pelvis'), joelho: Y('calf_l'), quadril: Y('thigh_l'), cabeca: Y('Head') };
  },
};
