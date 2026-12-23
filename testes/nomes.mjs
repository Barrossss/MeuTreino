// Procura, em app/js/*.js, nomes usados e nunca definidos e importações que não existem ou não são usadas. Um nome errado dentro de um toque de
// botão só daria erro na mão da pessoa. Sem dependências: usa o leitor de JavaScript que já vem no Node.
// Uso: node --expose-internals testes/nomes.mjs   (sai com 1 se achar problema)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const acorn = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn');
const pasta = fileURLToPath(new URL('../app/js/', import.meta.url));
const DO_NAVEGADOR = new Set(('window document navigator location history localStorage sessionStorage console setTimeout clearTimeout setInterval clearInterval requestAnimationFrame fetch URL Blob File Response Request Image AudioContext ' +
  'webkitAudioContext TextEncoder TextDecoder CompressionStream DecompressionStream indexedDB crypto matchMedia getComputedStyle innerHeight innerWidth screen Event CustomEvent Element Node SVGElement HTMLElement btoa atob structuredClone performance ' +
  'globalThis undefined NaN Infinity Object Array String Number Boolean Math JSON Date Map Set WeakMap WeakSet Promise RegExp Error TypeError Symbol Intl Uint8Array Uint16Array Uint32Array Int32Array ArrayBuffer DataView parseInt parseFloat isNaN isFinite encodeURIComponent decodeURIComponent').split(' '));

const nomesDoPadrao = (p, f) => { if (!p) return; if (p.type === 'Identifier') f(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((x) => nomesDoPadrao(x.type === 'RestElement' ? x.argument : x.value, f)); else if (p.type === 'ArrayPattern') p.elements.forEach((x) => nomesDoPadrao(x, f)); else if (p.type === 'AssignmentPattern') nomesDoPadrao(p.left, f); else if (p.type === 'RestElement') nomesDoPadrao(p.argument, f); };
const ehFuncao = (n) => /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n.type);
const filhos = (n) => Object.entries(n).filter(([k]) => k !== 'type').flatMap(([, v]) => (Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === 'string');

/** Declara no escopo tudo que o bloco cria (var, let, const, function, class); não entra em funções de dentro. */
function declarar(corpo, escopo) {
  for (const n of corpo) {
    if (n.type === 'ExportNamedDeclaration' && n.declaration) declarar([n.declaration], escopo);
    else if (n.type === 'VariableDeclaration') n.declarations.forEach((d) => nomesDoPadrao(d.id, (x) => escopo.add(x)));
    else if (/^(Function|Class)Declaration$/.test(n.type) && n.id) escopo.add(n.id.name);
    else if (n.type === 'ImportDeclaration') n.specifiers.forEach((s) => escopo.add(s.local.name));
  }
}
/** Nomes exportados por um módulo, lidos do texto (não executa: os de tela precisam do navegador). */
const exportados = (arq) => { const s = new Set(); for (const n of acorn.parse(fs.readFileSync(pasta + arq, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }).body) if (n.type === 'ExportNamedDeclaration') { if (n.declaration) declarar([n.declaration], s); n.specifiers.forEach((x) => s.add(x.exported.name)); } return s; };
const problemas = [];
for (const arq of fs.readdirSync(pasta).filter((f) => f.endsWith('.js'))) {
  const texto = fs.readFileSync(pasta + arq, 'utf8'), ast = acorn.parse(texto, { ecmaVersion: 'latest', sourceType: 'module', locations: true }), usados = new Set();
  const importadosAqui = new Set(ast.body.filter((x) => x.type === 'ImportDeclaration').flatMap((x) => x.specifiers.map((s) => s.local.name)));
  const conferir = (n, escopos) => { usados.add(n.name); if (!escopos.some((e) => e.has(n.name)) && !DO_NAVEGADOR.has(n.name)) problemas.push(`${arq}:${n.loc.start.line} usa "${n.name}", que não existe`); };
  const ver = (n, escopos) => {
    if (n.type === 'Identifier') { conferir(n, escopos); return; }
    if (n.type === 'ImportDeclaration') return;
    if (n.type === 'ExportNamedDeclaration' && n.specifiers.length && !n.source) { n.specifiers.forEach((s) => conferir(s.local, escopos)); return; }
    if (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') { const t = n.left || n.argument; if (t.type === 'Identifier' && importadosAqui.has(t.name) && !escopos.slice(0, -1).some((e) => e.has(t.name))) problemas.push(`${arq}:${n.loc.start.line} troca o valor de "${t.name}", que é importado`); }
    if (n.type === 'MemberExpression') { ver(n.object, escopos); if (n.computed) ver(n.property, escopos); return; }
    if (n.type === 'Property' || n.type === 'PropertyDefinition' || n.type === 'MethodDefinition') { if (n.computed) ver(n.key, escopos); if (n.value) ver(n.value, escopos); return; }
    if (/^(Labeled|Break|Continue)Statement$/.test(n.type)) { if (n.body) ver(n.body, escopos); return; }
    let dentro = escopos;
    if (ehFuncao(n)) { const e = new Set(['arguments']); if (n.id) e.add(n.id.name); n.params.forEach((p) => nomesDoPadrao(p, (x) => e.add(x))); if (n.body.type === 'BlockStatement') declarar(n.body.body, e); dentro = [e, ...escopos]; n.params.forEach((p) => verPadrao(p, dentro)); if (n.body.type === 'BlockStatement') n.body.body.forEach((x) => ver(x, dentro)); else ver(n.body, dentro); return; }
    if (n.type === 'BlockStatement' || n.type === 'Program') { const e = new Set(); declarar(n.body, e); dentro = [e, ...escopos]; n.body.forEach((x) => ver(x, dentro)); return; }
    if (/^For(In|Of)?Statement$/.test(n.type)) { const e = new Set(), i = n.init || n.left; if (i?.type === 'VariableDeclaration') declarar([i], e); dentro = [e, ...escopos]; filhos(n).forEach((x) => ver(x, dentro)); return; }
    if (n.type === 'SwitchStatement') { const e = new Set(); n.cases.forEach((c) => declarar(c.consequent, e)); dentro = [e, ...escopos]; }
    if (n.type === 'CatchClause') { const e = new Set(); nomesDoPadrao(n.param, (x) => e.add(x)); ver(n.body, [e, ...escopos]); return; }
    if (n.type === 'VariableDeclarator') { verPadrao(n.id, escopos); if (n.init) ver(n.init, escopos); return; }
    if (n.type === 'ObjectPattern' || n.type === 'ArrayPattern') { verPadrao(n, escopos, true); return; }
    filhos(n).forEach((x) => ver(x, dentro));
  };
  /** Valores padrão e chaves calculadas dentro de um padrão; com `atribuicao`, os nomes também precisam existir. */
  const verPadrao = (p, escopos, atribuicao = false) => {
    if (!p) return;
    if (p.type === 'AssignmentPattern') { ver(p.right, escopos); verPadrao(p.left, escopos, atribuicao); } else if (p.type === 'ObjectPattern') p.properties.forEach((x) => { if (x.computed) ver(x.key, escopos); verPadrao(x.type === 'RestElement' ? x.argument : x.value, escopos, atribuicao); });
    else if (p.type === 'ArrayPattern') p.elements.forEach((x) => verPadrao(x, escopos, atribuicao)); else if (p.type === 'RestElement') verPadrao(p.argument, escopos, atribuicao); else if (atribuicao) ver(p, escopos);
  };
  ver(ast, []);
  // importações: o que se pede existe no outro módulo? e "L.nome" de um import * as L?
  for (const n of ast.body.filter((x) => x.type === 'ImportDeclaration' && x.source.value.startsWith('./'))) {
    const m = exportados(n.source.value.slice(2));
    for (const s of n.specifiers) {
      if (!usados.has(s.local.name)) problemas.push(`${arq}:${n.loc.start.line} importa "${s.local.name}" e não usa`);
      if (s.type === 'ImportSpecifier' && !m.has(s.imported.name)) problemas.push(`${arq}:${n.loc.start.line} importa "${s.imported.name}", que não existe em ${n.source.value}`);
      if (s.type === 'ImportNamespaceSpecifier') for (const x of texto.matchAll(new RegExp(`(?<![\\w$.])${s.local.name}\\.([A-Za-z_$][\\w$]*)`, 'g'))) if (!m.has(x[1]) && !/^\s*(\/\/|\*)/.test(texto.slice(texto.lastIndexOf('\n', x.index) + 1, x.index))) problemas.push(`${arq}: usa ${s.local.name}.${x[1]}, que não existe em ${n.source.value}`);
    }
  }
}
console.log(problemas.length ? [...new Set(problemas)].join('\n') : 'nomes ok: nada indefinido, nenhuma importação sobrando');
process.exit(problemas.length ? 1 : 0);
