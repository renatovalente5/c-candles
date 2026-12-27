// C'CANDLES — o que mexe no browser: o carrinho (gaveta e página), a ficha (escolhas, aroma, preço ao vivo,
// galeria, barra de compra), o finalizar (validação, portes, total, a encomenda pelo WhatsApp), as lembranças (mensagem de WhatsApp),
// o menu do telemóvel, os separadores que não voltam ao topo e as entradas ao descer.
// O preço nunca vem da página: refaz-se com as regras (./regras.mjs, cópia de src/lib/regras.mjs).
import { conferirEscolha, linhaDoCarrinho, portesDe, centimos, opcoesDe, modoDoAroma, compravel, LIMITES } from './regras.mjs';

/* As visitas do site: a página e de onde se veio, sem cookies nem nada guardado no browser. Recarregar ou voltar atrás não é outra visita. */
try { if (!navigator.webdriver) navigator.sendBeacon('/visita', JSON.stringify({ c: location.pathname, o: /^(reload|back_forward)$/.test((performance.getEntriesByType('navigation')[0] || {}).type) ? location.hostname : document.referrer ? new URL(document.referrer).hostname : '' })); } catch (e) { /* contar nunca estraga a página */ }

const BASE = document.documentElement.dataset.base || '';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
const euro = (c) => (c / 100).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const menosMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ICONE = (d) => `<svg class="icone icone--p" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const MAIS = ICONE('<path d="M12 5v14M5 12h14"/>');
const MENOS = ICONE('<path d="M5 12h14"/>');

// ── O catálogo (uma vez por página) ──
let catalogoP = null;
const catalogo = () => (catalogoP ||= fetch(`${BASE}/assets/dados/catalogo.json`).then((r) => { if (!r.ok) throw new Error('catálogo'); return r.json(); }));

// ── O carrinho (localStorage) ──
const CHAVE = 'cc:carrinho:v1';
function lerCarrinho() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) || '[]');
    return Array.isArray(v) ? v.filter((l) => l && typeof l.slug === 'string' && Number.isInteger(l.qtd)) : [];
  } catch { return []; }
}
function gravarCarrinho(linhas) {
  try { localStorage.setItem(CHAVE, JSON.stringify(linhas)); } catch { avisar('Não foi possível guardar o carrinho neste browser.'); }
  contarCarrinho();
}
const idDaLinha = (l) => l.slug + '|' + JSON.stringify([l.opcoes || {}, l.aroma || '', (l.texto || '').trim()]);
function juntar(nova) {
  const linhas = lerCarrinho();
  const id = idDaLinha(nova);
  const ja = linhas.find((l) => idDaLinha(l) === id);
  if (ja) ja.qtd = Math.min(LIMITES.quantidade[1], ja.qtd + nova.qtd); else linhas.push(nova);
  gravarCarrinho(linhas);
}
function contarCarrinho() {
  const n = lerCarrinho().reduce((s, l) => s + l.qtd, 0);
  for (const el of $$('[data-conta]')) { el.textContent = String(n); el.hidden = n === 0; }
  const saco = $('.topo__saco');
  if (saco) saco.setAttribute('aria-label', n ? `Carrinho, ${n} ${n === 1 ? 'artigo' : 'artigos'}` : 'Carrinho, vazio');
}
addEventListener('storage', (e) => { if (e.key === CHAVE) { contarCarrinho(); desenharTudo(); } });

/** As linhas recalculadas: [{ linha, p, r }] (r.ok false = a linha já não se compra). */
async function linhasCalculadas() {
  const cat = await catalogo();
  return lerCarrinho().map((linha) => {
    const p = cat.produtos[linha.slug];
    const r = p ? linhaDoCarrinho(p, linha, cat.aromas) : { ok: false, erro: 'Este produto já não está à venda.' };
    return { linha, p, r };
  });
}

function linhaHtml({ linha, p, r }, i, { editar = true } = {}) {
  const nome = p ? esc(p.nome) : 'Produto indisponível';
  const resumo = r.ok ? r.resumo.map(esc).join(' · ') : '';
  return `<div class="linha" data-i="${i}">
  <div class="linha__foto">${p?.foto ? `<img src="${esc(p.foto)}" alt="" width="84" height="104" loading="lazy">` : ''}</div>
  <div>
    ${p ? `<a class="linha__nome" href="${esc(p.url)}${linha.aroma ? `#aroma=${esc(linha.aroma)}` : ''}">${nome}</a>` : `<span class="linha__nome">${nome}</span>`}
    ${resumo ? `<p class="linha__resumo">${resumo}</p>` : ''}
    ${!r.ok ? `<p class="linha__erro">${esc(r.erro)}</p>` : ''}
    ${editar ? `<div class="linha__acoes">${r.ok ? `<div class="quantidade quantidade--pequena"><button type="button" data-linha-menos aria-label="Menos um">${MENOS}</button><input type="number" inputmode="numeric" min="1" max="${LIMITES.quantidade[1]}" value="${linha.qtd}" aria-label="Quantidade de ${nome}" data-linha-qtd><button type="button" data-linha-mais aria-label="Mais um">${MAIS}</button></div>` : ''}<button type="button" class="linha__remover" data-linha-remover>Remover</button></div>` : `<p class="linha__resumo">Quantidade: ${linha.qtd}</p>`}
  </div>
  <p class="linha__preco">${r.ok ? euro(r.total) : ''}</p>
</div>`;
}

let ultimaRemovida = null;
function ligarLinhas(raiz) {
  raiz.addEventListener('click', (e) => {
    const el = e.target.closest('[data-i]');
    if (!el) return;
    const i = Number(el.dataset.i);
    const linhas = lerCarrinho();
    if (!linhas[i]) return;
    if (e.target.closest('[data-linha-mais]')) { linhas[i].qtd = Math.min(LIMITES.quantidade[1], linhas[i].qtd + 1); gravarCarrinho(linhas); desenharTudo(); }
    else if (e.target.closest('[data-linha-menos]')) {
      if (linhas[i].qtd > 1) { linhas[i].qtd -= 1; gravarCarrinho(linhas); desenharTudo(); } else remover(i);
    } else if (e.target.closest('[data-linha-remover]')) remover(i);
  });
  raiz.addEventListener('change', (e) => {
    const inp = e.target.closest('[data-linha-qtd]');
    if (!inp) return;
    const i = Number(inp.closest('[data-i]').dataset.i);
    const linhas = lerCarrinho();
    const q = Math.round(Number(inp.value));
    if (!linhas[i]) return;
    if (!Number.isFinite(q) || q < 1) { remover(i); return; }
    linhas[i].qtd = Math.min(LIMITES.quantidade[1], q);
    gravarCarrinho(linhas); desenharTudo();
  });
}
async function remover(i) {
  const linhas = lerCarrinho();
  const [tirada] = linhas.splice(i, 1);
  gravarCarrinho(linhas);
  ultimaRemovida = { linha: tirada, i };
  const cat = await catalogo();
  avisar(`Tiraste ${cat.produtos[tirada.slug]?.nome || 'o produto'} do carrinho.`, { desfazer: () => { const l = lerCarrinho(); l.splice(ultimaRemovida.i, 0, ultimaRemovida.linha); gravarCarrinho(l); desenharTudo(); } });
  desenharTudo();
}

// ── Gaveta do carrinho ──
const gaveta = $('#gaveta');
async function desenharGaveta() {
  if (!gaveta) return;
  const corpo = $('[data-linhas]', gaveta);
  const pe = $('[data-pe]', gaveta);
  let calc;
  try { calc = await linhasCalculadas(); } catch { corpo.innerHTML = '<p class="vazio__texto">Não foi possível abrir o carrinho. Verifica a ligação e tenta outra vez.</p>'; return; }
  if (!calc.length) {
    corpo.innerHTML = `<div class="vazio"><p class="vazio__texto">O carrinho está vazio.</p><a class="botao" href="${BASE}/loja/">Ir à loja</a></div>`;
    pe.hidden = true;
    return;
  }
  corpo.innerHTML = calc.map((c, i) => linhaHtml(c, i)).join('');
  $('[data-subtotal]', gaveta).textContent = euro(calc.reduce((s, c) => s + (c.r.ok ? c.r.total : 0), 0));
  pe.hidden = false;
}
function abrirGaveta(aviso = '') {
  if (!gaveta) { location.href = `${BASE}/carrinho/`; return; }
  const av = $('[data-aviso]', gaveta);
  av.textContent = aviso; av.hidden = !aviso;
  desenharGaveta();
  if (!gaveta.open) gaveta.showModal();
}
if (gaveta) {
  ligarLinhas($('[data-linhas]', gaveta));
  gaveta.addEventListener('click', (e) => { if (e.target === gaveta || e.target.closest('[data-fechar]')) gaveta.close(); });
}
for (const a of $$('[data-abrir-carrinho]')) a.addEventListener('click', (e) => { if (e.button || e.metaKey || e.ctrlKey) return; e.preventDefault(); abrirGaveta(); });

// ── Página do carrinho ──
const paginaCarrinho = $('[data-pagina-carrinho]');
async function desenharPaginaCarrinho() {
  if (!paginaCarrinho) return;
  const lista = $('[data-linhas]', paginaCarrinho);
  const resumo = $('[data-resumo]', paginaCarrinho);
  let calc;
  try { calc = await linhasCalculadas(); } catch { lista.innerHTML = '<p class="vazio__texto">Não foi possível abrir o carrinho.</p>'; return; }
  if (!calc.length) { lista.innerHTML = $('template[data-vazio]').innerHTML; resumo.hidden = true; return; }
  lista.innerHTML = calc.map((c, i) => linhaHtml(c, i)).join('');
  $('[data-subtotal]', resumo).textContent = euro(calc.reduce((s, c) => s + (c.r.ok ? c.r.total : 0), 0));
  resumo.hidden = false;
}
if (paginaCarrinho) ligarLinhas($('[data-linhas]', paginaCarrinho));
function desenharTudo() { desenharGaveta(); desenharPaginaCarrinho(); desenharFinalizar(); }

// ── Aviso flutuante ──
let avisoT;
function avisar(texto, { desfazer } = {}) {
  const el = $('[data-aviso-flutuante]');
  if (!el) return;
  el.innerHTML = esc(texto) + (desfazer ? ' <button type="button" class="linha__remover" style="color:inherit;margin-left:8px">Desfazer</button>' : '');
  el.style.pointerEvents = desfazer ? 'auto' : 'none';
  if (desfazer) $('button', el).addEventListener('click', () => { desfazer(); el.classList.remove('aviso-flutuante--visto'); }, { once: true });
  el.classList.add('aviso-flutuante--visto');
  clearTimeout(avisoT);
  avisoT = setTimeout(() => { el.classList.remove('aviso-flutuante--visto'); el.style.pointerEvents = 'none'; }, desfazer ? 5000 : 2600);
}

// ── Topo e menu do telemóvel ──
const topo = $('.topo');
const aoRolar = () => topo?.classList.toggle('topo--rolado', scrollY > 8);
addEventListener('scroll', aoRolar, { passive: true }); aoRolar();
const menu = $('#menu');
const botaoMenu = $('[data-menu]');
const ICONE_MENU = botaoMenu?.innerHTML;
function fecharMenu() {
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  document.documentElement.classList.remove('menu-aberto');
  botaoMenu.setAttribute('aria-expanded', 'false');
  botaoMenu.innerHTML = ICONE_MENU;
}
botaoMenu?.addEventListener('click', () => {
  if (!menu.hidden) { fecharMenu(); return; }
  menu.hidden = false;
  document.documentElement.classList.add('menu-aberto');
  botaoMenu.setAttribute('aria-expanded', 'true');
  botaoMenu.innerHTML = `${ICONE('<path d="M6 6l12 12M18 6 6 18"/>').replace('icone--p', '')}<span class="topo__rotulo">Fechar</span>`;
  $('a', menu)?.focus({ preventScroll: true });
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharMenu(); });
matchMedia('(min-width: 901px)').addEventListener('change', (m) => { if (m.matches) fecharMenu(); });

// ── Separadores que são páginas: a página fica onde estava ──
const separadores = $('[data-separadores]');
if (separadores) {
  const ul = $('ul', separadores);
  separadores.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    try { sessionStorage.setItem('cc:lugar', JSON.stringify({ para: new URL(a.href).pathname, topo: separadores.getBoundingClientRect().top, esq: ul.scrollLeft, t: Date.now() })); } catch { /* sem sessionStorage: abre no topo */ }
  });
  if (!document.documentElement.dataset.lugar) {
    const atual = $('[aria-current]', ul);
    if (atual && ul.scrollWidth > ul.clientWidth) ul.scrollLeft = atual.offsetLeft - (ul.clientWidth - atual.offsetWidth) / 2;
  }
}

// ── Galeria da ficha ──
for (const g of $$('[data-galeria]')) {
  const faixa = $('[data-faixa]', g);
  const minis = $$('[data-ir]', g);
  const conta = $('[data-conta-fotos]', g);
  const total = $$('.galeria__foto', faixa).length;
  const ir = (i) => faixa.scrollTo({ left: i * faixa.clientWidth, behavior: menosMovimento() ? 'auto' : 'smooth' });
  minis.forEach((b) => b.addEventListener('click', () => ir(Number(b.dataset.ir))));
  let raf = 0;
  faixa.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const i = Math.round(faixa.scrollLeft / Math.max(1, faixa.clientWidth));
      minis.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
      if (conta) conta.textContent = `${i + 1}/${total}`;
    });
  }, { passive: true });
  faixa.addEventListener('keydown', (e) => {
    const i = Math.round(faixa.scrollLeft / Math.max(1, faixa.clientWidth));
    if (e.key === 'ArrowRight') { e.preventDefault(); ir(Math.min(total - 1, i + 1)); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); ir(Math.max(0, i - 1)); }
  });
}

// ── Ficha do produto: escolhas, aroma, preço ao vivo, juntar ao carrinho ──
const form = $('[data-comprar]');
if (form) ligarFicha(form);
async function ligarFicha(form) {
  const slug = form.dataset.slug;
  const cat = await catalogo().catch(() => null);
  const p = cat?.produtos[slug];
  if (!p) return;
  const base = centimos(p.preco);
  const ops = opcoesDe(p);
  const modo = modoDoAroma(p);
  const grupoAroma = $('[data-escolha-aroma]', form);
  const notas = $('[data-notas]', form);
  const nomeAroma = $('[data-aroma-nome]', form);
  const erroAroma = $('[data-erro-aroma]', form);
  const qtd = $('input[name="qtd"]', form);
  const totalEls = [$('[data-total]', form), $('[data-total-barra]')].filter(Boolean);
  const precoEl = $('[data-preco]');
  const texto = $('#texto', form);
  const contador = $('[data-contador]', form);
  // A primeira fotografia muda para a snapbar: na ficha da snapbar (a do aroma) e nos queimadores quando se escolhe «Snapbar»
  const eSnap = (v) => /^snapbar/i.test(v?.nome || '');
  const trocaFoto = slug === 'snapbar' || ops.some((o) => o.valores.some(eSnap));
  const primeira = $('.galeria__foto', document);
  const primeiraOriginal = primeira?.innerHTML;
  let fotoMostrada = '';
  const minis = [...form.querySelectorAll('[data-mini-snap]')];
  const miniOriginal = minis[0]?.getAttribute('src');

  const escolha = () => ({
    opcoes: Object.fromEntries(ops.map((o) => [o.id, Number(form.querySelector(`input[name="op-${o.id}"]:checked`)?.value ?? 0)])),
    aroma: form.querySelector('input[name="aroma"]:checked')?.value || '',
    texto: texto?.value || '',
  });
  const pedeAroma = () => modo === 'sempre' || (modo === 'se-wax' && ops.some((o) => {
    const i = escolha().opcoes[o.id];
    return o.valores[i]?.aroma;
  }));
  function atualizar() {
    const e = escolha();
    let unit = base;
    for (const o of ops) unit += o.valores[e.opcoes[o.id]]?.suplemento || 0;
    const q = Math.min(LIMITES.quantidade[1], Math.max(1, Math.round(Number(qtd.value) || 1)));
    for (const el of totalEls) el.textContent = euro(unit * q);
    if (precoEl) precoEl.textContent = euro(unit);
    if (grupoAroma && modo === 'se-wax') grupoAroma.hidden = !pedeAroma();
    const a = cat.aromas.find((x) => x.id === e.aroma);
    if (nomeAroma) nomeAroma.textContent = a ? a.nome : '';
    if (notas) {
      if (a) {
        const pir = a.piramide ? `<dl class="piramide"><div><dt>Saída</dt><dd>${a.piramide.saida.map(esc).join(' · ')}</dd></div><div><dt>Coração</dt><dd>${a.piramide.coracao.map(esc).join(' · ')}</dd></div><div><dt>Fundo</dt><dd>${a.piramide.fundo.map(esc).join(' · ')}</dd></div></dl>` : `<dl class="piramide"><div><dt>Notas</dt><dd>${(a.notas || []).map(esc).join(' · ')}</dd></div></dl>`;
        notas.innerHTML = `<p>${esc(a.frase)}</p>${pir}`;
        notas.hidden = false;
      } else notas.hidden = true;
    }
    for (const m of minis) { const s = a?.foto || miniOriginal; if (m.getAttribute('src') !== s) m.src = s; }
    if (trocaFoto && primeira) {
      const comSnap = slug === 'snapbar' || ops.some((o) => eSnap(o.valores[e.opcoes[o.id]]));
      const src = !comSnap ? '' : a?.foto || (slug === 'snapbar' ? '' : cat.fotoSnapbar || '');
      if (src !== fotoMostrada) {
        if (src) primeira.innerHTML = `<img src="${esc(src)}" alt="Snapbar${a?.foto ? ' ' + esc(a.nome) : ''}" width="720" height="900" style="width:100%;height:100%;object-fit:cover">`;
        else primeira.innerHTML = primeiraOriginal;
        fotoMostrada = src;
        const faixa = $('[data-faixa]');
        if (faixa && faixa.scrollLeft) faixa.scrollTo({ left: 0 });
      }
    }
    if (a) { erroAroma && (erroAroma.hidden = true); grupoAroma?.classList.remove('campo--erro'); }
  }
  form.addEventListener('change', (e) => {
    atualizar();
    // Uma escolha com fotografia própria (ex.: Professora / Educadora / Auxiliar) leva a galeria a essa foto
    const o = (p.opcoes || []).find((x) => e.target.name === `op-${x.id}`);
    const f = o?.valores[Number(e.target.value)]?.foto;
    const fig = f && $(`.galeria__foto[data-foto="${CSS.escape(f)}"]`);
    const faixa = fig && fig.closest('[data-faixa]');
    if (faixa) faixa.scrollTo({ left: [...faixa.children].indexOf(fig) * faixa.clientWidth, behavior: menosMovimento() ? 'auto' : 'smooth' });
    if (e.target.name === 'aroma') history.replaceState(null, '', `#aroma=${e.target.value}`);
  });
  texto?.addEventListener('input', () => { if (contador) contador.textContent = `${texto.value.length}/${texto.maxLength}`; });
  $('[data-menos]', form).addEventListener('click', () => { qtd.value = Math.max(1, (Number(qtd.value) || 1) - 1); atualizar(); });
  $('[data-mais]', form).addEventListener('click', () => { qtd.value = Math.min(LIMITES.quantidade[1], (Number(qtd.value) || 1) + 1); atualizar(); });
  qtd.addEventListener('input', atualizar);

  // #aroma=… vem da página dos aromas ou do carrinho («editar»)
  const pedido = new URLSearchParams(location.hash.slice(1)).get('aroma');
  if (pedido) {
    const r = form.querySelector(`input[name="aroma"][value="${CSS.escape(pedido)}"]`);
    if (r) {
      r.checked = true;
      if (modo === 'se-wax') { const snap = form.querySelector('input[data-pede-aroma]'); if (snap) snap.checked = true; }
    }
  }
  atualizar();

  function adicionar() {
    const e = escolha();
    if (pedeAroma() && !e.aroma) {
      erroAroma.hidden = false;
      grupoAroma.classList.add('campo--erro');
      grupoAroma.scrollIntoView({ behavior: menosMovimento() ? 'auto' : 'smooth', block: 'center' });
      form.querySelector('input[name="aroma"]')?.focus({ preventScroll: true });
      return;
    }
    const q = Math.min(LIMITES.quantidade[1], Math.max(1, Math.round(Number(qtd.value) || 1)));
    const linha = { slug, opcoes: e.opcoes, aroma: pedeAroma() ? e.aroma : '', texto: e.texto.trim(), qtd: q };
    const r = conferirEscolha(p, linha, cat.aromas);
    if (!r.ok) { avisar(r.erro); return; }
    juntar(linha);
    abrirGaveta(`Juntaste ${q > 1 ? q + ' × ' : ''}${p.nome} ao carrinho.`);
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); adicionar(); });
  $('[data-comprar-barra]')?.addEventListener('click', adicionar);

  // A barra de compra aparece quando o botão principal sai do ecrã (telemóvel)
  const barra = $('[data-barra-compra]');
  const botao = $('[data-botao-comprar]', form);
  if (barra && botao && 'IntersectionObserver' in window) {
    barra.hidden = false;
    new IntersectionObserver(([en]) => barra.classList.toggle('barra-compra--vista', !en.isIntersecting && en.boundingClientRect.top < 0), { threshold: 0 }).observe(botao);
  }
}

// ── Finalizar: a encomenda segue pelo WhatsApp da loja, já escrita ──
// O botão é uma ligação a sério (wa.me, separador novo): no telemóvel abre a app do WhatsApp, coisa que um
// window.open depois de uma espera nem sempre consegue. O endereço acompanha o formulário a cada mudança, e o
// toque só segue quando o formulário está certo.
const fin = $('[data-finalizar]');
const formFin = $('[data-form-finalizar]');
let pedidoFin = null; // { calc, cat }: as linhas válidas e o catálogo que o resumo mostra
const zonaFin = () => formFin.querySelector('input[name="zona"]:checked')?.value || 'continente';
function contasFin() {
  const { calc, cat } = pedidoFin;
  const sub = calc.reduce((s, c) => s + c.r.total, 0);
  const certos = portesDe({ entrega: cat.entrega }, zonaFin(), sub);
  const portes = certos && cat.entrega.porConfirmar ? null : certos; // sem valores confirmados pela loja, não se anuncia nenhum
  return { sub, portes, total: sub + (portes || 0) };
}
// O texto segue o TEXTO_ENCOMENDA_WHATSAPP da legal-comum: os artigos, os portes, o total com IVA e os dados de entrega
function mensagemFin() {
  const { calc, cat } = pedidoFin;
  const { portes, total } = contasFin();
  const d = Object.fromEntries(new FormData(formFin));
  const limpo = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const zona = cat.entrega.zonas.find((z) => z.id === zonaFin());
  const morada = zonaFin() === 'mao' ? '' : [d.morada, d.andar, [d.cp, d.localidade].map(limpo).filter(Boolean).join(' ')].map(limpo).filter(Boolean).join(', ');
  return [
    'Olá! Quero fazer esta encomenda:',
    'Artigos:',
    ...calc.map((c) => `- ${c.linha.qtd} × ${c.p.nome}${c.r.resumo.length ? ` (${c.r.resumo.join(' · ')})` : ''} — ${euro(c.r.unitario)} cada — ${euro(c.r.total)}`),
    `Portes: ${portes === null ? 'a confirmar' : portes ? euro(portes) : 'grátis'}${zona ? ` (${zona.nome})` : ''}`,
    `${portes === null ? 'Total sem os portes' : 'Total'}: ${euro(total)}`,
    `Nome: ${limpo(d.nome)}`,
    morada && `Entrega: ${morada}`,
    `Email: ${limpo(d.email)}`,
    d.nif && `NIF: ${String(d.nif).replace(/\D/g, '')}`,
    `Pagamento: ${limpo(d.pagamento)}`,
    limpo(d.notas) && `Notas: ${limpo(d.notas)}`,
    `Condições: ${new URL($('[data-termos]', formFin).getAttribute('href'), location.href).href}`,
  ].filter(Boolean).join('\n');
}
const botaoEnviar = formFin && $('[data-enviar]', formFin);
function atualizarEnvio() {
  if (pedidoFin && botaoEnviar) botaoEnviar.href = `https://wa.me/${pedidoFin.cat.whatsapp}?text=${encodeURIComponent(mensagemFin())}`;
}
async function desenharFinalizar() {
  if (!fin) return;
  let calc;
  try { calc = await linhasCalculadas(); } catch { return; }
  const validas = calc.filter((c) => c.r.ok);
  if (!validas.length) { pedidoFin = null; fin.innerHTML = $('template[data-vazio-finalizar]').innerHTML; return; }
  pedidoFin = { calc: validas, cat: await catalogo() };
  $('[data-linhas-resumo]', fin).innerHTML = calc.map((c, i) => linhaHtml(c, i, { editar: false })).join('');
  const { sub, portes, total } = contasFin();
  $('[data-subtotal]', fin).textContent = euro(sub);
  $('[data-portes]', fin).textContent = portes === null ? 'a confirmar' : portes === 0 ? 'Grátis' : euro(portes);
  $('[data-total-resumo]', fin).textContent = euro(total);
  $('[data-total-final]', fin).textContent = euro(total);
  $('[data-nota-total]', fin).textContent = portes === null ? 'sem os portes' : '';
  atualizarEnvio();
}
if (formFin) {
  const morada = $('[data-morada]', formFin);
  const cp = $('#cp', formFin);
  const nif = $('#nif', formFin);
  const mostrarMorada = () => {
    const mao = zonaFin() === 'mao';
    morada.hidden = mao;
    for (const i of $$('input[required]', morada)) i.disabled = mao;
  };
  formFin.addEventListener('change', (e) => { if (e.target.name === 'zona') { mostrarMorada(); desenharFinalizar(); } });
  mostrarMorada();
  cp.addEventListener('input', () => {
    const d = cp.value.replace(/\D/g, '').slice(0, 7);
    cp.value = d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d;
    if (d.length === 7) validar(cp);
  });
  const nifValido = (v) => {
    if (!/^\d{9}$/.test(v)) return false;
    const s = [...v.slice(0, 8)].reduce((a, c, i) => a + Number(c) * (9 - i), 0);
    const ctrl = 11 - (s % 11);
    return Number(v[8]) === (ctrl >= 10 ? 0 : ctrl);
  };
  const REGRAS = {
    email: (v) => (!v ? 'Escreve o teu email.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Este email não parece certo. Ex.: nome@gmail.com'),
    nome: (v) => (v.trim().length >= 2 ? '' : 'Escreve o teu nome.'),
    morada: (v) => (v.trim().length >= 4 ? '' : 'Escreve a morada (rua e número).'),
    cp: (v) => (!v ? 'Escreve o código postal.' : /^\d{4}-\d{3}$/.test(v) ? '' : 'O código postal tem 7 algarismos, ex.: 3720-123.'),
    localidade: (v) => (v.trim().length >= 2 ? '' : 'Escreve a localidade.'),
    nif: (v) => (!v || nifValido(v.replace(/\D/g, '')) ? '' : 'Este NIF não é válido. Confirma os 9 algarismos.'),
  };
  function validar(input) {
    const regra = REGRAS[input.name];
    if (!regra || input.disabled) return true;
    const erro = regra(input.value);
    const campo = input.closest('.campo');
    const el = $('.campo__erro', campo);
    campo.classList.toggle('campo--erro', !!erro);
    if (el) { el.textContent = erro; el.hidden = !erro; }
    input.setAttribute('aria-invalid', erro ? 'true' : 'false');
    if (el) { el.id ||= `erro-${input.name}`; input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby')?.replace(el.id, '').trim(), erro ? el.id : ''].filter(Boolean).join(' ')); }
    return !erro;
  }
  formFin.addEventListener('focusout', (e) => { const i = e.target; if (i.matches('input') && (i.value || i.getAttribute('aria-invalid') === 'true')) validar(i); });
  formFin.addEventListener('input', (e) => { const i = e.target; if (i.getAttribute('aria-invalid') === 'true') validar(i); });
  formFin.addEventListener('input', atualizarEnvio);
  formFin.addEventListener('change', atualizarEnvio);
  formFin.addEventListener('submit', (e) => e.preventDefault()); // o Enter num campo não envia: o botão é a ligação
  let enviado = false;
  botaoEnviar.addEventListener('click', (e) => {
    const maus = $$('input', formFin).filter((i) => REGRAS[i.name]).filter((i) => !validar(i));
    if (maus.length) {
      e.preventDefault();
      maus[0].focus();
      maus[0].scrollIntoView({ block: 'center', behavior: menosMovimento() ? 'auto' : 'smooth' });
      return;
    }
    if (!pedidoFin) return; // sem o catálogo, a ligação abre a conversa sem texto
    atualizarEnvio(); // o endereço que este toque abre
    const { total } = contasFin();
    const nome = new FormData(formFin).get('nome');
    try { sessionStorage.setItem('cc:ultima', JSON.stringify({ nome, total, wa: botaoEnviar.href, linhas: pedidoFin.calc.map((c) => ({ nome: c.p.nome, resumo: c.r.resumo, qtd: c.linha.qtd, total: c.r.total, foto: c.p.foto })) })); } catch { /* sem sessão: o obrigado fica sem resumo */ }
    enviado = true;
  });
  // Quem volta do WhatsApp (este separador esteve escondido) passa ao obrigado, onde o carrinho se esvazia.
  // Só ao voltar: se a página saísse logo, um browser que abre o WhatsApp no mesmo separador perdia a mensagem.
  const irObrigado = () => { if (enviado) { enviado = false; location.assign(`${BASE}/obrigado/`); } };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') irObrigado(); });
  addEventListener('pageshow', (e) => { if (e.persisted) irObrigado(); });
}

// ── Obrigado: o resumo do que seguiu pelo WhatsApp, a mensagem para abrir outra vez e o carrinho vazio ──
const obrigado = $('[data-obrigado]');
if (obrigado) {
  try {
    const u = JSON.parse(sessionStorage.getItem('cc:ultima') || 'null');
    if (u) {
      if (!u.limpo) { gravarCarrinho([]); u.limpo = true; sessionStorage.setItem('cc:ultima', JSON.stringify(u)); }
      $('[data-nome-obrigado]').textContent = u.nome ? `, ${u.nome.trim().split(/\s+/)[0]}` : '';
      if (/^https:\/\/wa\.me\/\d+\?text=/.test(u.wa || '')) { $('[data-abrir-whatsapp]').href = u.wa; $('[data-reabrir]').hidden = false; }
      const r = $('[data-resumo-obrigado]');
      r.innerHTML = `${u.linhas.map((l) => `<div class="linha" style="grid-template-columns:56px minmax(0,1fr) auto"><div class="linha__foto" style="width:56px;height:70px">${l.foto ? `<img src="${esc(l.foto)}" alt="" width="56" height="70">` : ''}</div><div><p class="linha__nome">${esc(l.nome)}</p><p class="linha__resumo">${l.resumo.map(esc).join(' · ')}${l.resumo.length ? ' · ' : ''}Quantidade: ${l.qtd}</p></div><p class="linha__preco">${euro(l.total)}</p></div>`).join('')}<dl class="contas"><div class="contas__total"><dt>Total <small>com IVA</small></dt><dd>${euro(u.total)}</dd></div></dl>`;
      r.hidden = false;
    }
  } catch { /* sem resumo */ }
}

// ── Lembranças: o pedido de orçamento vai pelo WhatsApp, já escrito ──
const pedido = $('[data-pedido]');
if (pedido) {
  for (const l of $$('[data-ocasiao]')) l.addEventListener('click', () => { const sel = $('#p-ocasiao'); if (sel) sel.value = l.dataset.ocasiao; });
  pedido.addEventListener('submit', async (e) => {
    e.preventDefault();
    let ok = true;
    for (const c of $$('[required]', pedido)) {
      const vazio = !String(c.value).trim();
      const campo = c.closest('.campo');
      campo.classList.toggle('campo--erro', vazio);
      const er = $('.campo__erro', campo);
      if (er) er.hidden = !vazio;
      if (vazio && ok) { c.focus(); ok = false; }
    }
    if (!ok) return;
    const d = Object.fromEntries(new FormData(pedido));
    const data = d.data ? new Date(d.data + 'T12:00').toLocaleDateString('pt-PT') : '';
    const linhas = ['Olá! Gostava de pedir um orçamento de lembranças.', `• Ocasião: ${d.ocasiao}`, data && `• Data: ${data}`, `• Quantidade: ${d.qtd}`, d.nomes && `• Personalização: ${d.nomes}`, d.ideia && `• Ideia: ${d.ideia}`, `O meu nome é ${d.nome}.`].filter(Boolean);
    const cat = await catalogo().catch(() => null);
    const numero = cat?.whatsapp || '351938142706';
    location.href = `https://wa.me/${numero}?text=${encodeURIComponent(linhas.join('\n'))}`;
  });
}

// ── Entradas ao descer: só o que está abaixo do ecrã quando a página abre; uma fila que desliza entra inteira ──
const ALVOS = '.seccao .cabeca, .categoria, .cartao, .aroma-destaque, .pilulas, .mosaico, .sobre-inicio, .garantias, .galeria-ocasiao, .pedido, .como-usar, .perguntas, .fila-aromas, .grelha-aromas .aroma, .factos';
if (!menosMovimento() && 'IntersectionObserver' in window) {
  const alvos = $$(ALVOS).filter((el) => !el.parentElement.closest(ALVOS) && el.getBoundingClientRect().top >= innerHeight && el.getBoundingClientRect().width > 0);
  const io = new IntersectionObserver((entradas) => {
    let k = 0;
    for (const en of entradas) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      el.style.setProperty('--d', String(Math.min(k++, 5) * 0.08));
      el.classList.add('revelado');
      el.addEventListener('animationend', () => { el.classList.remove('revelar', 'revelado'); el.style.removeProperty('--d'); }, { once: true });
      io.unobserve(el);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of alvos) { el.classList.add('revelar'); io.observe(el); }
}

contarCarrinho();
desenharTudo();

/* ——— assinatura-r-digital 1.4.0: vem de ~/Websites/_ferramentas/assinatura-r-digital; atualiza-se com o instalar.mjs de lá ——— */
/* No iPhone, por trás da barra do Safari vê-se a página até ao fundo do ecrã; por baixo do fim dela, só a cor de fundo da página: a faixa parecia cortada.
   Ao chegar devagar, o fundo da página passa a ser o da faixa, e a cor de sempre fica por cima dele, numa imagem lisa: à vista não muda nada, e por baixo
   da faixa a cor segue. Mas o Safari mostra o fundo em tudo o que ainda não pintou, e mudá-lo obriga-o a pintar tudo: num impulso, o ecrã ficava escuro 0,1 s.
   Por isso, num impulso até ao fim, e com a página parada nele, a cor vem de uma tira fixa de 12 px, que o Safari estica até ao fundo do ecrã.
   Nos outros programas do iPhone, e com ele deitado, em que os lados também mostram o fundo, há só a tira, que entra quando a faixa a tapa. Por baixo da
   faixa vai mais um bocado da mesma cor, que só se vê no ressalto. Num rodapé em cartão não faz nada.
   Em todos os aparelhos, o <html> tem a classe assinatura-rd-rodape enquanto o rodapé está no ecrã, e assinatura-rd-vista enquanto está a faixa: com a
   primeira sai a barra de compra, com a segunda desviam-se os botões. O ponto e vírgula do princípio separa-o do que o site tiver antes. */
;(function () {
  var html = document.documentElement, body = document.body, faixa = document.querySelector('.assinatura-rd'), rodape, safari, tira, cauda, cimo, pagina = '', escrito, fechada = false, posta = false, dentro = false,
    suja = false, olhou = -1e3, prazo = 0, vez, desce = false, calmo = true, pressa = 0, sobe = 0, toques, andou, dedo, passos = [[0, 0]], seguidas = 0, impulso = 0, partida = 0, tocou = 0, entrada = 0, vem, calma;
  if (!faixa || !window.IntersectionObserver) return;
  rodape = faixa.closest('footer') || faixa;
  function diz(quem, classe) { new IntersectionObserver(function (es) { html.classList.toggle(classe, es[es.length - 1].isIntersecting); }).observe(quem); }
  diz(faixa, 'assinatura-rd-vista');
  if (!window.CSS || !CSS.supports('-webkit-touch-callout', 'none')) return diz(rodape, 'assinatura-rd-rodape'); // no iPhone é o ver() que a põe
  safari = /iPhone.+Version\/(2[6-9]|[3-9]\d)\./.test(navigator.userAgent); // o Safari com a barra por cima da página: desde o iOS 26
  // a cor de um elemento tal como se vê: o véu dele por cima do que tiver atrás
  function cor(e) {
    var soma = [0, 0, 0], falta = 1, c, n, k, i;
    for (; falta > .001; e = e && e.parentElement) {
      c = e === body && pagina || (e ? getComputedStyle(e).backgroundColor : 'rgb(255, 255, 255)');
      n = (c.match(/[\d.]+(?:e-?\d+)?/g) || []).map(Number); k = /^rgb/.test(c) ? 1 : /^color\(srgb /.test(c) ? 255 : 0;
      if (!k || n.length < 3) return '';
      if (n.length < 4) n[3] = 1;
      for (i = 0; i < 3; i++) soma[i] += n[i] * k * n[3] * falta;
      falta *= 1 - n[3];
    }
    return 'rgb(' + soma.map(Math.round).join(', ') + ')';
  }
  // o que está preso a uma altura do ecrã, de lado a lado: é a meio dela que o Safari lê
  function largo(e) { return e.offsetWidth >= innerWidth * .9; }
  function preso(e) { return largo(e) && /fixed|sticky/.test(getComputedStyle(e).position); }
  function presoEm(y) { for (var e = document.elementFromPoint(innerWidth / 2, y); e; e = e.parentElement) if (e !== tira && preso(e)) return e; }
  // A faixa da hora é ele que a pinta, com a cor do que estiver preso no cimo. Mas se essa cor for meio transparente, ou se houver desfoque, entra nela a do
  // fundo da página: enquanto essa for a da faixa, uma peça que não se vê, por cima do cabeçalho, dá-lhe a cor que lá estava. Por baixo de um menu aberto, não.
  // Num cabeçalho sem cor nenhuma ele não a pinta (vê-se a página a passar), e a peça não entra
  function doCimo() {
    var e = document.elementFromPoint(innerWidth / 2, 4), z = 'auto', turva, c, s;
    if (!presoEm(4)) e = [].find.call(document.querySelectorAll('header'), function (h) { var r = h.getBoundingClientRect(); return preso(h) && r.top < 4 && r.bottom > 4; }); // não se deixa tocar
    for (;; e = e.parentElement) {
      if (!e || e === body) return;
      s = getComputedStyle(e);
      if ((s.backdropFilter || s.webkitBackdropFilter || 'none') !== 'none') turva = true;
      else if (!c && largo(e) && !/, 0\)$/.test(s.backgroundColor)) c = e;
      if ((turva || c) && preso(e)) break;
    }
    if (!turva && /^rgb\(/.test(getComputedStyle(c).backgroundColor)) return;
    cimo.style.backgroundColor = cor(turva ? body : c);
    for (; e; e = e.parentElement) if ((s = getComputedStyle(e).zIndex) !== 'auto') z = s;
    cimo.style.zIndex = z; cimo.style.display = 'block';
  }
  // Por baixo do fim da página o Safari mostra a cor do <body> por cima da do <html>, e às imagens não liga: por isso a cor de sempre passa a imagem, no
  // <html>, que fica atrás de tudo
  function fundo(c) {
    var i = getComputedStyle(html).backgroundImage, d = c && cor(body), h = html.style, b = body.style;
    if (!c === !pagina || c && !d) return;
    cimo.style.display = 'none';
    if (c) { doCimo(); escrito = [h.backgroundColor, h.backgroundImage, b.backgroundColor]; }
    pagina = d;
    h.backgroundColor = c || escrito[0]; b.backgroundColor = c ? 'transparent' : escrito[2];
    h.backgroundImage = c ? (i === 'none' ? '' : i + ', ') + 'linear-gradient(' + d + ', ' + d + ')' : escrito[1];
  }
  // A tira entra na página e sai dela (display), e não só da vista: o Safari só torna a ler o que está fixo na borda de baixo quando uma peça fixa entra ou sai
  function por(c) {
    tira.style.display = 'none';
    if (!c) return;
    tira.getBoundingClientRect(); tira.style.backgroundColor = c; tira.style.display = 'block';
  }
  function presa() { return !!presoEm(innerHeight - 4); }
  // Uma barra de compra ou um aviso que saem a deslizar continuam a existir, e o Safari guardava a cor deles por trás da barra dele. Com o sítio livre, e fora
  // do ressalto (onde não lê), a tira entra um instante com a cor do que lá está a passar e sai: ele larga a cor, e torna a ver-se a página. Se ela for a
  // caminho do fim num impulso, espera: a tira vai entrar para ficar, e faz o mesmo
  function larga() {
    cancelAnimationFrame(vez); if (!posta) por(''); prazo = performance.now() + 2000;
    vez = requestAnimationFrame(function tenta() {
      if (!dentro || posta) return;
      if (presa() || pressa > 4 && entrada < 1 / 0 || scrollY > html.scrollHeight - innerHeight + .5) { if (performance.now() < prazo) vez = requestAnimationFrame(tenta); return; }
      por(cor([faixa, rodape].filter(function (e) { return e.getBoundingClientRect().top < innerHeight + 30; })[0] || body));
      vez = requestAnimationFrame(function () { if (posta) return; por(''); suja = presa(); if (suja) vez = requestAnimationFrame(tenta); });
    });
  }
  // De pé, no Safari, de onde vem a cor: 1 do fundo da página, 2 da tira, 0 de lado nenhum. Até 4 px por ms é o fundo, que só muda com o rodapé a entrar (ou
  // um pouco antes, se ele for baixo): o que aparece por pintar enquanto o Safari pinta tudo outra vez já é o rodapé, e não a página clara
  function sitio(falta, vista, ressalta) {
    var ja = posta ? 2 : pagina ? 1 : 0, livre = scrollY > 0 || !scrollY && (calmo || desce); // em cima, ao puxar a página para baixo, também se vê o fundo
    if (ressalta) return ja || 1; // aqui o Safari não lê a tira: não se troca nada
    if (calmo) return falta > 160 ? 0 : falta > 1 && livre ? 1 : 2;
    if (desce) return ja || (pressa > 4 ? performance.now() > entrada ? 2 : 0 : vista || falta < pressa * 150 + 130 ? 1 : 0);
    // a subir devagar, já é o fundo; num impulso, é a tira até o fim da página sair de trás da barra
    return !ja || falta > 160 ? 0 : livre && sobe < (posta ? .5 : 2) ? 1 : falta < 120 ? 2 : 0;
  }
  function ver() {
    var f = faixa.getBoundingClientRect(), topo = rodape.getBoundingClientRect().top, alto = html.scrollHeight, dePe = safari && innerHeight > innerWidth, t = performance.now(), tapada = f.top <= innerHeight - 11.5, c,
      fecha = f.bottom + scrollY >= alto - 1 && f.width >= html.clientWidth - 1, // a faixa tem de fechar a página, de lado a lado
      lugar = !fecha ? 0 : dePe ? sitio(f.bottom - innerHeight, topo - pressa * 40 < innerHeight, scrollY > alto - innerHeight + .5) : tapada ? 2 : 0, quer = lugar > 1,
      entra = dePe && quer || topo - pressa * 120 < innerHeight && (dentro || !dePe || pressa <= 4 || entrada === 1 / 0); // com a tira a caminho, é quando ela entrar
    if (safari && !suja && (entra !== dentro || t - olhou > 250)) { olhou = t; suja = presa(); }
    if (entra !== dentro) { // já, e não quando o observador avisar: a barra de compra tem de largar o sítio antes de o Safari ler
      html.classList.toggle('assinatura-rd-rodape', dentro = entra);
      if (suja && entra) larga();
    }
    c = fecha ? cor(faixa) : '';
    fundo(lugar === 1 ? c : '');
    if (fecha !== fechada || quer !== posta) { cauda.style.color = c; cauda.style.display = c ? 'block' : 'none'; } // a cauda está sempre posta: a meio de um impulso, o Safari já não a mostrava a tempo
    fechada = fecha;
    if (quer === posta) return;
    posta = quer; por(quer ? c : '');
    if (safari && !quer) { suja = presa(); if (suja && dentro) larga(); }
  }
  function peca(nome, onde) { var e = document.createElement('i'); e.className = 'assinatura-rd__' + nome; e.setAttribute('aria-hidden', 'true'); e.style.display = 'none'; return onde.appendChild(e); }
  tira = peca('tira', faixa); cauda = peca('cauda', faixa); cimo = peca('cimo', body);
  new IntersectionObserver(ver, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }).observe(rodape);
  addEventListener('resize', ver);
  // Num impulso forte, o Safari só diz por onde vai a página de 100 em 100 ms, ou menos vezes ainda: a primeira notícia já vinha do fim. Por isso conta-se com a
  // pressa e faz-se a conta às horas: um impulso a tantos px por ms ainda anda 499 vezes isso, sempre a abrandar. A tira entra com o rodapé, mas nunca mais de
  // 0,2 s nem menos de 0,11 s antes de a página chegar ao fim. Se afinal ela parar antes, volta tudo atrás; acabado de largar o dedo espera-se mais, que com o
  // telemóvel ocupado ela pode demorar a mexer-se
  function corre(v, largou) {
    var t = performance.now(), x, fim;
    function hora(d) { return d <= 0 ? t : d < x ? t + Math.log(x / (x - d)) * 499 : 1 / 0; } // a que horas já terá andado d px
    calmo = false; pressa = Math.max(0, Math.min(v, 12)); sobe = Math.max(0, -v); x = pressa * 499; fim = hora(faixa.getBoundingClientRect().bottom - innerHeight);
    entrada = Math.max(fim - 200, Math.min(fim - 110, hora(rodape.getBoundingClientRect().top - innerHeight)));
    ver(); clearTimeout(vem); clearTimeout(calma);
    if (entrada > t && entrada < t + 300) vem = setTimeout(ver, entrada - t + 5); // mais do que isto sem notícias é a página que ainda não arrancou
    calma = setTimeout(function () { clearTimeout(vem); calmo = true; pressa = sobe = 0; ver(); }, Math.abs(v) > 1 ? largou ? 1000 : 400 : 200);
  }
  // Sem dedo há pouco tempo, é a própria página que anda: ao deslizar, com um link do menu, avisa a cada desenho; um salto de uma vez só não tem pressa.
  // A pressa mede-se em 60 ms, ou na última notícia se vier de mais longe: entre duas seguidas, um atraso do telemóvel fazia-a parecer metade, ou o dobro.
  // Depois de um impulso do dedo há uma conta mais segura, que não depende das horas: por cada 499 px andados perdeu 1 px por ms. Vale a maior das duas
  addEventListener('scroll', function () {
    var t = performance.now(), u = passos[passos.length - 1], d = scrollY - u[1], w = impulso - (scrollY - partida) / 499, a, v;
    passos = passos.filter(function (x) { return x === u || t - x[0] < 60 && (u[1] - x[1]) * d > 0; }).concat([[t, scrollY]]);
    a = passos[0]; v = (scrollY - a[1]) / Math.max(16, Math.min(t - a[0], calmo ? 100 : 400)); // parada, não se sabe quando arrancou
    if (d && !toques && u[1] >= 0 && u[1] <= html.scrollHeight - innerHeight) desce = d > 0; // o regresso de um ressalto não conta
    if (!toques && t - Math.max(u[0], tocou) > 1500) dedo = false;
    seguidas = t - u[0] < 40 ? seguidas + 1 : 0;
    if (d && (dedo || seguidas > 1)) corre(w * impulso > 0 && w / v > 1 ? w : v); else ver();
  }, { passive: true });
  if (safari) ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (nome, i) {
    addEventListener(nome, function (e) {
      var y = i < 2 ? e.touches[0].clientY : 0, d, a; // o clientY, que é a posição do dedo no ecrã: o pageY e o screenY andam com a página
      if (i < 1) { toques = []; andou = false; dedo = true; impulso = 0; }
      if (i < 2) {
        toques = (toques || []).concat([[e.timeStamp, y]]).slice(-6); d = toques[0][1] - y;
        if (Math.abs(d) <= 10) return; // um dedo a tremer
        andou = true; desce = d > 0;
      }
      a = (toques || []).filter(function (x) { return e.timeStamp - x[0] < 100; }); if (i > 1) toques = null; tocou = performance.now(); partida = scrollY;
      dedo = i < 2 || i < 3 && andou; // um toque num link não é impulso: o salto que se segue é da própria página
      impulso = dedo && a[1] ? (a[0][1] - a[a.length - 1][1]) / Math.max(16, e.timeStamp - a[0][0]) : 0;
      if (andou) corre(impulso, i > 1);
    }, { passive: true });
  });
  // acabou de sair o que estava fixo por cima: o Safari tem de tornar a ler
  addEventListener('transitionend', function (e) {
    var q = e.target;
    if (q.nodeType !== 1 || getComputedStyle(q).position !== 'fixed') return;
    if (posta) por(cor(faixa));
    else if (safari && q.offsetWidth >= innerWidth * .9 && q.getBoundingClientRect().top > innerHeight / 2) { suja = true; larga(); }
  });
})();
/* ——— fim da assinatura-r-digital ——— */
