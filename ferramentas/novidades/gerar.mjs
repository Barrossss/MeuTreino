// Gera docs/novidades-madrugada.html: uma página só, com as fotos embutidas, um cartão por melhoria e a escolha "fica / sai".
// Outra página: node ferramentas/novidades/gerar.mjs itens-029 (o arquivo diz a pasta das fotos, a saída, os grupos e o texto do alto).
// Uso: node ferramentas/novidades/gerar.mjs   (as fotos vêm de fotos.mjs, em ferramentas/saida/novidades/{antes,depois})
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const conj = await import(`./${process.argv[2] || 'itens'}.mjs`), { ITENS } = conj, grupos = conj.GRUPOS || null;
const pasta = conj.PASTA || 'ferramentas/saida/novidades', saida = conj.SAIDA || 'docs/novidades-madrugada.html', titulo = conj.TITULO || 'MeuTreino: novidades da madrugada';
const intro = conj.INTRO?.(ITENS.length) || `<p>${ITENS.length} melhorias publicadas em 23/12/2026, na versão 0.27.0 (antes, no ar estava a 0.16.0). As telas usam dados inventados. Toque numa imagem para ampliar.</p><p>Se quiser tirar alguma, marque "Sai", copie no fim e cole no chat.</p>`;
const filtros = [['tudo', 'Todas'], ...(grupos ? Object.entries(grupos).map(([g, [t]]) => [g, t.split(':')[0]]) : [['conforto', 'Só conforto'], ['dados', 'Guardam algo novo']]), ['sai', 'Marcadas para sair']];
const exe = [process.env.NAVEGADOR, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].filter(Boolean).find((c) => fs.existsSync(c));
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'meutreino-novid-')), nav = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = await new Promise((ok) => { let b = ''; nav.stderr.on('data', (d) => { b += d; const m = b.match(/ws:\/\/[^\s]+/); if (m) ok(m[0]); }); });
const s = new WebSocket(ws); await new Promise((ok) => s.addEventListener('open', ok)); let n = 0; const pend = new Map(); s.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d.result || d); pend.delete(d.id); } });
const cmd = (method, params = {}, sessionId) => new Promise((ok) => { const id = ++n; pend.set(id, ok); s.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' }), { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true });
const imagens = new Map(), faltam = []; // cada foto entra uma vez só no arquivo, mesmo se dois cartões a usam
async function foto(lado, nome) {
  const arq = path.join(pasta, lado, nome + '.png'), k = lado + '/' + nome; if (imagens.has(k)) return k; if (!fs.existsSync(arq)) { faltam.push(arq); return null; }
  const r = await cmd('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => { const i = new Image(); i.src = 'data:image/png;base64,${fs.readFileSync(arq).toString('base64')}'; await i.decode(); const w = 340, h = Math.round(i.height * w / i.width), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, h); return c.toDataURL('image/webp', 0.74); })()` }, sessionId);
  imagens.set(k, r.result.value); return k;
}
const e = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), cartoes = [];
for (const [i, x] of ITENS.entries()) {
  const antes = x.antes ? await foto('antes', x.antes) : null, depois = []; for (const d of x.depois) depois.push(d.startsWith('../') ? await foto('..', d.slice(3)) : await foto('depois', d));
  const fig = (k, leg) => (k ? `<figure><button class="foto" data-k="${e(k)}" aria-label="Ampliar: ${e(x.nome)}, ${leg}"><img data-k="${e(k)}" alt="${e(x.nome)}: ${leg}" loading="lazy"></button><figcaption>${leg}</figcaption></figure>` : '');
  if (grupos && x.grupo !== ITENS[i - 1]?.grupo) cartoes.push(`<section class="grupo" data-grupo="${x.grupo}"><h2>${e(grupos[x.grupo][0])}</h2><p>${e(grupos[x.grupo][1])}</p></section>`);
  cartoes.push(`<article id="m${i + 1}" data-n="${i + 1}" data-nome="${e(x.nome)}" data-commit="${x.commit}" data-tipo="${x.grupo || (x.dados ? 'dados' : 'conforto')}">
<h2><span>${i + 1}</span>${e(x.nome)}</h2><p>${e(x.muda)}</p>
<dl><dt>Onde ver</dt><dd>${e(x.onde)}</dd><dt>Versão</dt><dd>${x.versao} · <code>${x.commit}</code></dd><dt>Testado</dt><dd>${e(x.testado)}</dd>${x.dados ? '<dt>Dados</dt><dd>Guarda algo novo no aparelho. O que já existe não muda.</dd>' : ''}${x.nota ? `<dt>Atenção</dt><dd>${e(x.nota)}</dd>` : ''}</dl>
${x.semFoto ? `<p class="vazio">${e(x.semFoto)}</p>` : `<div class="fotos">${antes ? fig(antes, 'Antes') : '<figure><div class="nao">Não existia</div><figcaption>Antes</figcaption></figure>'}${depois.map((k, j) => fig(k, depois.length > 1 ? `Depois ${j + 1}` : 'Depois')).join('')}</div>`}
<div class="escolha" role="radiogroup" aria-label="${e(x.nome)}"><label><input type="radio" name="e${i + 1}" value="fica" checked>Fica</label><label><input type="radio" name="e${i + 1}" value="sai">Sai</label></div></article>`);
}
const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title>
<style>
:root{color-scheme:dark;--l:#F79443;--m:#B3B3B3;--c:#151515;--b:#2e2e2e}*{box-sizing:border-box}
body{margin:0;background:#000;color:#fff;font:16px/1.45 -apple-system,system-ui,"Segoe UI",Roboto,sans-serif;padding:20px 16px 120px}
header,main{max-width:760px;margin:0 auto}h1{font-size:1.7rem;line-height:1.15;margin:0 0 8px}header p{color:var(--m);margin:0 0 12px}
nav{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 18px}button{font:inherit;color:inherit;cursor:pointer}
nav button,#limpar{min-height:44px;padding:0 16px;border-radius:22px;border:1px solid var(--b);background:none}nav button[aria-pressed=true]{border:2px solid var(--l);color:var(--l);font-weight:700}
article{background:var(--c);border:1px solid var(--b);border-radius:18px;padding:16px;margin:0 0 16px}article.sai{opacity:.55}
h2{font-size:1.15rem;margin:0 0 6px;display:flex;gap:10px;align-items:baseline}h2 span{color:var(--l);font-variant-numeric:tabular-nums}article>p{margin:0 0 10px}
dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0 0 14px;font-size:.88rem}dt{color:var(--m)}dd{margin:0;overflow-wrap:anywhere}
.fotos{display:flex;gap:10px;overflow-x:auto;padding-bottom:4px}figure{margin:0;flex:1 0 150px;max-width:240px}figcaption{text-align:center;color:var(--m);font-size:.82rem;margin-top:4px}
.foto{display:block;width:100%;padding:0;border:1px solid var(--b);border-radius:12px;overflow:hidden;background:#000}.foto img{display:block;width:100%;aspect-ratio:430/932;object-fit:cover}
.nao{aspect-ratio:430/932;border:1px dashed #555;border-radius:12px;display:grid;place-items:center;color:var(--m);text-align:center;padding:8px}.vazio{color:var(--m);font-size:.9rem}
.escolha{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}.escolha label{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border:1px solid var(--b);border-radius:22px;cursor:pointer}.escolha label:has(:checked){border:2px solid var(--l);font-weight:700}.escolha input{accent-color:var(--l);width:18px;height:18px}
footer{position:fixed;left:0;right:0;bottom:0;background:#0d0d0df2;border-top:1px solid var(--b);padding:12px 16px calc(12px + env(safe-area-inset-bottom));display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap}
#copiar{min-height:48px;padding:0 22px;border-radius:24px;border:0;background:var(--l);color:#000;font-weight:700}
dialog{border:0;padding:0;background:none;max-width:min(94vw,430px)}dialog::backdrop{background:#000d}dialog img{width:100%;border-radius:14px;display:block}dialog button{width:100%;min-height:48px;margin-top:10px;border-radius:24px;border:1px solid var(--l);background:#000;color:var(--l)}
textarea{width:100%;min-height:160px;background:#111;color:#fff;border:1px solid var(--b);border-radius:12px;padding:10px;font:14px/1.4 ui-monospace,monospace}:focus-visible{outline:2px solid var(--l);outline-offset:2px}
.grupo{margin:30px 0 14px}.grupo h2{font-size:1.35rem;color:var(--l)}.grupo p{margin:0;color:var(--m)}
</style></head><body>
<header><h1>${titulo}</h1>${intro}
<nav aria-label="Filtrar">${filtros.map(([f, t], i) => `<button data-f="${f}" aria-pressed="${i === 0}">${e(t)}</button>`).join('')}</nav></header>
<main>${cartoes.join('\n')}</main>
<footer><span id="conta" role="status"></span><button id="copiar">Copiar minha escolha</button></footer>
<dialog id="ver"><img alt=""><button>Fechar</button></dialog><dialog id="texto"><p>Não consegui copiar sozinho. Segure no texto e copie:</p><textarea readonly></textarea><button>Fechar</button></dialog>
<script>
const FOTOS=${JSON.stringify(Object.fromEntries(imagens))};
const q=(s,r=document)=>[...r.querySelectorAll(s)],CH='${conj.CHAVE || 'meutreino-novidades'}',ler=()=>{try{return JSON.parse(localStorage.getItem(CH))||{}}catch{return{}}};
q('img[data-k]').forEach(i=>i.src=FOTOS[i.dataset.k]);
const escolha=a=>q('input:checked',a)[0].value,guardado=ler();
q('article').forEach(a=>{const v=guardado[a.dataset.nome];if(v)q('input[value='+v+']',a)[0].checked=true});
function contar(){let s=0;const g={};q('article').forEach(a=>{const v=escolha(a);g[a.dataset.nome]=v;a.classList.toggle('sai',v==='sai');if(v==='sai')s++});document.getElementById('conta').textContent='Ficam '+(q('article').length-s)+' · Saem '+s;try{localStorage.setItem(CH,JSON.stringify(g))}catch{}}
document.addEventListener('change',contar);contar();
q('nav button').forEach(b=>b.onclick=()=>{q('nav button').forEach(x=>x.setAttribute('aria-pressed',x===b));q('article').forEach(a=>a.hidden=!(b.dataset.f==='tudo'||b.dataset.f===a.dataset.tipo||(b.dataset.f==='sai'&&escolha(a)==='sai')));q('.grupo').forEach(g=>g.hidden=!(b.dataset.f==='tudo'||b.dataset.f===g.dataset.grupo))});
const ver=document.getElementById('ver'),texto=document.getElementById('texto');
q('.foto').forEach(b=>b.onclick=()=>{ver.querySelector('img').src=FOTOS[b.dataset.k];ver.querySelector('img').alt=b.getAttribute('aria-label');ver.showModal()});
q('dialog').forEach(d=>d.onclick=e=>{if(e.target===d||e.target.tagName==='BUTTON')d.close()});
document.getElementById('copiar').onclick=async e=>{const l=v=>q('article').filter(a=>escolha(a)===v).map(a=>a.dataset.n+'. '+a.dataset.nome+' ('+a.dataset.commit+')'),sai=l('sai'),t='MeuTreino, minha escolha\\n\\nFICA:\\n'+l('fica').join('\\n')+'\\n\\nSAI:\\n'+(sai.join('\\n')||'nada');try{await navigator.clipboard.writeText(t);e.target.textContent='Copiado';setTimeout(()=>e.target.textContent='Copiar minha escolha',2000)}catch{texto.querySelector('textarea').value=t;texto.showModal();texto.querySelector('textarea').select()}};
</script></body></html>
`;
fs.writeFileSync(saida, html); console.log(`${ITENS.length} melhorias, ${imagens.size} fotos, ${Math.round(html.length / 1024)} KB`, faltam.length ? '| FALTAM: ' + faltam.join(', ') : '');
nav.kill(); setTimeout(() => { try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {} process.exit(faltam.length ? 1 : 0); }, 400);
