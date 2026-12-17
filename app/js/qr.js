// Gerador de QR code próprio do MeuTreino (modo byte, correção de erro L ou M, versões 1 a 40). Sem dependências, sem rede.
// Uso: const m = gerarQR('https://...'); m.tamanho, m.modulos[y][x] (true = escuro); qrParaSvg(m) devolve o texto do <svg>.
const ECC_POR_BLOCO = { L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28] };
const BLOCOS = { L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49] };
const BITS_NIVEL = { L: 1, M: 0 };

const modulosBrutos = (v) => {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
};
const palavrasDeDados = (v, nivel) => Math.floor(modulosBrutos(v) / 8) - ECC_POR_BLOCO[nivel][v] * BLOCOS[nivel][v];

// ----- Reed-Solomon em GF(256), polinômio 0x11D -----
const mulGF = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; };
function divisorRS(grau) {
  const r = Array(grau).fill(0); r[grau - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grau; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = mulGF(r[j], raiz); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    raiz = mulGF(raiz, 0x02);
  }
  return r;
}
function restoRS(dados, divisor) {
  const r = divisor.map(() => 0);
  for (const b of dados) { const f = b ^ r.shift(); r.push(0); divisor.forEach((c, i) => { r[i] ^= mulGF(c, f); }); }
  return r;
}

function codificar(bytes, v, nivel) {
  const bits = [];
  const poe = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  poe(0x4, 4); poe(bytes.length, v <= 9 ? 8 : 16);
  for (const b of bytes) poe(b, 8);
  const capBits = palavrasDeDados(v, nivel) * 8;
  poe(0, Math.min(4, capBits - bits.length));
  poe(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xEC; bits.length < capBits; pad ^= 0xEC ^ 0x11) poe(pad, 8);
  const dados = [];
  for (let i = 0; i < bits.length; i += 8) dados.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  // divide em blocos, calcula a correção e entrelaça
  const nb = BLOCOS[nivel][v], eccLen = ECC_POR_BLOCO[nivel][v], bruto = Math.floor(modulosBrutos(v) / 8);
  const curtos = nb - (bruto % nb), tamCurto = Math.floor(bruto / nb);
  const div = divisorRS(eccLen), blocos = []; let k = 0;
  for (let i = 0; i < nb; i++) {
    const n = tamCurto - eccLen + (i < curtos ? 0 : 1);
    const d = dados.slice(k, k + n); k += n;
    blocos.push({ d, e: restoRS(d, div) });
  }
  const saida = [];
  for (let i = 0; i <= tamCurto - eccLen; i++) blocos.forEach((b) => { if (i < b.d.length) saida.push(b.d[i]); });
  for (let i = 0; i < eccLen; i++) blocos.forEach((b) => saida.push(b.e[i]));
  return saida;
}

function posicoesAlinhamento(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, passo = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
  const r = [6];
  for (let p = v * 4 + 10; r.length < n; p -= passo) r.splice(1, 0, p);
  return r;
}

const bitDe = (x, i) => ((x >>> i) & 1) !== 0;

function montar(codigo, v, nivel) {
  const tam = v * 4 + 17;
  const mod = Array.from({ length: tam }, () => Array(tam).fill(false));
  const fn = Array.from({ length: tam }, () => Array(tam).fill(false)); // true = parte fixa (não recebe dados nem máscara)
  const poe = (x, y, escuro) => { if (x >= 0 && x < tam && y >= 0 && y < tam) { mod[y][x] = escuro; fn[y][x] = true; } };
  // padrão de tempo
  for (let i = 0; i < tam; i++) { poe(6, i, i % 2 === 0); poe(i, 6, i % 2 === 0); }
  // localizadores
  const localizador = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      poe(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  };
  localizador(3, 3); localizador(tam - 4, 3); localizador(3, tam - 4);
  // alinhamento
  const al = posicoesAlinhamento(v);
  for (let i = 0; i < al.length; i++) for (let j = 0; j < al.length; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poe(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const formato = (mascara) => {
    const dados = (BITS_NIVEL[nivel] << 3) | mascara;
    let r = dados; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const bits = ((dados << 10) | r) ^ 0x5412;
    for (let i = 0; i <= 5; i++) poe(8, i, bitDe(bits, i));
    poe(8, 7, bitDe(bits, 6)); poe(8, 8, bitDe(bits, 7)); poe(7, 8, bitDe(bits, 8));
    for (let i = 9; i < 15; i++) poe(14 - i, 8, bitDe(bits, i));
    for (let i = 0; i < 8; i++) poe(tam - 1 - i, 8, bitDe(bits, i));
    for (let i = 8; i < 15; i++) poe(8, tam - 15 + i, bitDe(bits, i));
    poe(8, tam - 8, true);
  };
  formato(0); // reserva as áreas
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
    const bits = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const a = tam - 11 + (i % 3), b = Math.floor(i / 3), escuro = bitDe(bits, i);
      poe(a, b, escuro); poe(b, a, escuro);
    }
  }
  // dados em zigue-zague
  let i = 0;
  for (let dir = tam - 1; dir >= 1; dir -= 2) {
    if (dir === 6) dir = 5;
    for (let vert = 0; vert < tam; vert++) for (let j = 0; j < 2; j++) {
      const x = dir - j, cima = ((dir + 1) & 2) === 0, y = cima ? tam - 1 - vert : vert;
      if (!fn[y][x] && i < codigo.length * 8) { mod[y][x] = bitDe(codigo[i >>> 3], 7 - (i & 7)); i++; }
    }
  }
  const aplica = (m) => {
    for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
      const inv = [(x + y) % 2 === 0, y % 2 === 0, x % 3 === 0, (x + y) % 3 === 0, (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
        ((x * y) % 2) + ((x * y) % 3) === 0, (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (((x + y) % 2) + ((x * y) % 3)) % 2 === 0][m];
      if (!fn[y][x] && inv) mod[y][x] = !mod[y][x];
    }
  };
  let melhor = 0, menor = Infinity;
  for (let m = 0; m < 8; m++) {
    aplica(m); formato(m);
    const p = penalidade(mod, tam);
    if (p < menor) { menor = p; melhor = m; }
    aplica(m); // desfaz
  }
  aplica(melhor); formato(melhor);
  return mod;
}

function penalidade(mod, tam) {
  let total = 0;
  const linha = (get) => {
    for (let a = 0; a < tam; a++) {
      let corrida = 1, ant = get(a, 0);
      const hist = [];
      for (let b = 1; b <= tam; b++) {
        const c = b < tam ? get(a, b) : null;
        if (c === ant) corrida++;
        else { if (corrida >= 5) total += 3 + (corrida - 5); hist.push(corrida); ant = c; corrida = 1; }
      }
    }
  };
  linha((a, b) => mod[a][b]); linha((a, b) => mod[b][a]);
  for (let y = 0; y < tam - 1; y++) for (let x = 0; x < tam - 1; x++) { const c = mod[y][x]; if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) total += 3; }
  // padrões parecidos com o localizador (1:1:3:1:1 com 4 claros ao lado)
  const padrao = [true, false, true, true, true, false, true];
  const acha = (get) => {
    for (let a = 0; a < tam; a++) for (let b = 0; b + 7 <= tam; b++) {
      if (!padrao.every((p, k) => get(a, b + k) === p)) continue;
      const claro = (s, e) => { for (let k = s; k < e; k++) if (k >= 0 && k < tam && get(a, k)) return false; return true; };
      if (claro(b - 4, b)) total += 40;
      if (claro(b + 7, b + 11)) total += 40;
    }
  };
  acha((a, b) => mod[a][b]); acha((a, b) => mod[b][a]);
  let escuros = 0; for (const l of mod) for (const c of l) if (c) escuros++;
  total += (Math.ceil(Math.abs(escuros * 20 - tam * tam * 10) / (tam * tam)) - 1) * 10;
  return total;
}

/** Gera o QR do texto (UTF-8). Escolhe a menor versão; usa correção M quando a versão fica até 15, senão L. Lança Error se não couber (mais de ~2950 bytes). */
export function gerarQR(texto) {
  const bytes = Array.from(new TextEncoder().encode(String(texto)));
  const cabe = (v, nivel) => 4 + (v <= 9 ? 8 : 16) + bytes.length * 8 <= palavrasDeDados(v, nivel) * 8;
  let escolha = null;
  for (const nivel of ['M', 'L']) {
    for (let v = 1; v <= 40; v++) if (cabe(v, nivel)) { if (nivel === 'M' && v > 15) break; escolha = { v, nivel }; break; }
    if (escolha) break;
  }
  if (!escolha) throw new Error('O link é grande demais para virar QR code. Use "Copiar link".');
  const { v, nivel } = escolha;
  return { versao: v, nivel, tamanho: v * 4 + 17, modulos: montar(codificar(bytes, v, nivel), v, nivel) };
}

/** SVG do QR (módulos escuros em um só caminho, com a borda de 4 módulos exigida pela norma). Fundo claro e módulos escuros: o leitor precisa desse contraste. */
export function qrParaSvg(qr, { escuro = '#000', claro = '#fff', borda = 4, rotulo = 'QR code do link da ficha' } = {}) {
  const n = qr.tamanho + borda * 2;
  let d = '';
  qr.modulos.forEach((linha, y) => linha.forEach((c, x) => { if (c) d += `M${x + borda},${y + borda}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" role="img" aria-label="${rotulo}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${claro}"/><path d="${d}" fill="${escuro}"/></svg>`;
}
