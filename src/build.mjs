// Gera o site em _site/:  node src/build.mjs [--base=/c-candles] [--site=https://…] [--producao]
// Antes: python3 scripts/imagens.py (as fotografias em versões web, com cache).
// O conteúdo está em content/ (loja, catálogo, produtos, fotografias; o painel edita-o) e as regras em
// src/lib/regras.mjs: um problema que «bloqueia» pára o build; um que «neutraliza» esconde só aquele produto; um que
// «avisa» só se escreve. No GitHub Actions, cada problema vai também como anotação (::error / ::warning): é o que o
// painel lê para dizer porque é que a publicação parou (o site publicado fica como estava).
import { mkdirSync, rmSync, writeFileSync, cpSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { procurarFrasesProibidas } from '../legal-comum/index.mjs';
import * as R from './lib/regras.mjs';
import { RAIZ, BASE, SITE_URL, PRODUCAO, PREVIA, lerTexto, absoluto, url, carregarFotos, FOTOS, fotoPequena, fotoMedia } from './util.mjs';
import { pagina, VERSAO } from './layout.mjs';
import * as P from './paginas.mjs';
import { paginasDeTexto } from './textos.mjs';
import { VERIFICACOES } from './seo.mjs';

const SAIDA = RAIZ + '_site/';
const ler = (f) => JSON.parse(lerTexto(f));

const NO_CI = process.env.GITHUB_ACTIONS === 'true';
const escaparDados = (t) => String(t).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escaparPropriedade = (t) => escaparDados(t).replace(/:/g, '%3A').replace(/,/g, '%2C');
function anotar(nivel, t) {
  if (!NO_CI) return;
  const m = /^([^:]{3,80}?): (.+)$/s.exec(String(t));
  console.log(m ? `::${nivel} title=${escaparPropriedade(m[1])}::${escaparDados(m[2])}` : `::${nivel}::${escaparDados(t)}`);
}
function parar(titulo, erros, { tecnico = false } = {}) {
  console.error(`${titulo}\n` + erros.map((e) => ' - ' + e).join('\n'));
  for (const e of [...new Set(erros)].slice(0, 10)) anotar('error', tecnico ? `${e} (Não se corrige no painel.)` : e);
  process.exit(1);
}

// ── O conteúdo ──
const loja = ler(R.FICHEIROS.loja);
const catalogo = ler(R.FICHEIROS.catalogo);
const fotos = ler(R.FICHEIROS.fotos);
const produtos = Object.fromEntries(readdirSync(RAIZ + R.PASTAS.produtos).filter((f) => f.endsWith('.json')).sort()
  .map((f) => [f.slice(0, -5), { slug: f.slice(0, -5), ...ler(`${R.PASTAS.produtos}/${f}`) }]));

// ── As regras ──
// Com o que há em media/fotos/: as regras conferem também que cada fotografia usada existe e tem descrição (sem isto, o
// gerador parava a meio, sem dizer porquê ao painel).
const ficheiros = { fotos: (existsSync(RAIZ + R.PASTAS.fotos) ? readdirSync(RAIZ + R.PASTAS.fotos) : []).filter((f) => /\.jpg$/i.test(f)).map((f) => f.replace(/\.jpg$/i, '')) };
const problemas = R.problemas({ loja, catalogo, produtos, fotos, ficheiros });
for (const p of problemas) console.log(`  ${p.classe === 'avisa' ? '!' : '×'} ${p.mensagem}`);
const bloqueiam = problemas.filter((p) => p.classe === 'bloqueia');
if (bloqueiam.length) parar(`A publicação parou: ${bloqueiam.length === 1 ? 'um problema' : `${bloqueiam.length} problemas`} no conteúdo.`, bloqueiam.map((p) => p.mensagem));
for (const p of problemas.filter((x) => x.classe !== 'bloqueia')) anotar('warning', p.mensagem);
const escondidos = new Set(problemas.filter((p) => p.classe === 'neutraliza').map((p) => p.chave.split(':')[1]));
if (PRODUCAO) {
  const erros = R.problemasDeProducao(loja).map((p) => p.mensagem);
  if (erros.length) parar('Em produção, a lei pede estes dados:', erros);
}

// ── As fotografias (python3 scripts/imagens.py) ──
if (!process.argv.includes('--sem-imagens') && !existsSync(RAIZ + '.cache/imagens/manifesto.json')) execFileSync('python3', [RAIZ + 'scripts/imagens.py'], { stdio: 'inherit' });
carregarFotos(fotos);

const lista = Object.values(produtos).filter((p) => R.noSite(p) && !escondidos.has(p.slug)).sort((a, b) => (a.ordem ?? 500) - (b.ordem ?? 500));
const visiveis = Object.fromEntries(lista.map((p) => [p.slug, p]));
catalogo._velas = new Set(lista.filter((p) => p.categoria === 'velas').map((p) => p.slug));
catalogo._produtos = visiveis;   // os preços que as páginas dos aromas mostram (a snapbar, os wax melts, as velas)
for (const p of lista) {
  const ar = p.aroma && catalogo.aromas.find((x) => x.id === p.aroma);
  if (ar) p._notas = (ar.piramide ? [...ar.piramide.saida, ...ar.piramide.coracao, ...ar.piramide.fundo] : ar.notas).slice(0, 3);
}
// Os aromas com «disponivel: false» saem das escolhas, da página dos aromas e do catálogo do browser; o aroma fixo de uma
// vela continua a ler-se (catalogo._todosAromas).
catalogo._todosAromas = catalogo.aromas;
catalogo.aromas = catalogo.aromas.filter(R.disponivel);
const aVenda = new Set(catalogo.aromas.map((a) => a.id));
for (const p of lista) if (Array.isArray(p.aromas)) p._aromas = p.aromas.filter((id) => aVenda.has(id));
const d = { loja, catalogo, produtos: visiveis, lista };

// ── A saída ──
rmSync(SAIDA, { recursive: true, force: true });
mkdirSync(SAIDA + 'assets', { recursive: true });
for (const pasta of ['css', 'js', 'fontes', 'marca']) cpSync(RAIZ + 'assets/' + pasta, SAIDA + 'assets/' + pasta, { recursive: true });
cpSync(RAIZ + 'src/lib/regras.mjs', SAIDA + 'assets/js/regras.mjs');
mkdirSync(SAIDA + 'assets/img', { recursive: true });
const manifesto = JSON.parse(readFileSync(RAIZ + '.cache/imagens/manifesto.json', 'utf8')).fotos;
for (const [nome, f] of Object.entries(manifesto)) {
  if (!FOTOS[nome]) continue;
  const ficheiros = [...f.larguras.flatMap((w) => f.formatos.map((fmt) => `${nome}-${f.resumo}-${w}.${fmt}`)), `${nome}-${f.resumo}-${f.jpg}.jpg`];
  for (const x of ficheiros) cpSync(RAIZ + '.cache/imagens/' + x, SAIDA + 'assets/img/' + x);
}
// As miniaturas do painel (o projeto c-candles-painel), com nomes que não mudam (nenhuma página as usa):
//   assets/painel/fotos/<nome>.webp      a miniatura (320 px no lado maior)
//   assets/painel/grandes/<nome>.webp    a grande (1024 px: a janela de cada fotografia)
for (const pasta of ['fotos', 'grandes']) mkdirSync(SAIDA + 'assets/painel/' + pasta, { recursive: true });
for (const [nome, f] of Object.entries(manifesto)) {
  if (!FOTOS[nome] || !Array.isArray(f.painel)) continue;
  for (const x of f.painel) {
    const destino = x.startsWith('miniatura-') ? `fotos/${x.slice('miniatura-'.length)}` : x.startsWith('grande-') ? `grandes/${x.slice('grande-'.length)}` : null;
    if (destino) cpSync(RAIZ + '.cache/imagens/' + x, SAIDA + 'assets/painel/' + destino);
  }
}

// A versão de cada ficheiro (o GitHub Pages guarda tudo 10 minutos em cache: o «?v=» muda com o conteúdo)
const resumo = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 10);
VERSAO.css = resumo(RAIZ + 'assets/css/site.css');
VERSAO.js = createHash('sha256').update(readFileSync(RAIZ + 'assets/js/site.js')).update(readFileSync(RAIZ + 'src/lib/regras.mjs')).digest('hex').slice(0, 10);
// o site.js importa as regras com o mesmo «?v=»
writeFileSync(SAIDA + 'assets/js/site.js', readFileSync(RAIZ + 'assets/js/site.js', 'utf8').replace("from './regras.mjs'", `from './regras.mjs?v=${VERSAO.js}'`));

// O catálogo que o browser lê (o carrinho recalcula tudo com as regras: o preço nunca vem da página)
const dadosBrowser = {
  versao: VERSAO.js,
  produtos: Object.fromEntries(lista.map((p) => [p.slug, {
    nome: p.nome, preco: p.preco ?? null, sobConsulta: !!p.sobConsulta, publicado: true, categoria: p.categoria,
    opcoes: p.opcoes || [], aromas: p.aromas || [], aroma: p.aroma || null, personalizacao: p.personalizacao || null,
    foto: fotoPequena(p.fotos[0]), url: url(`/produtos/${p.slug}/`),
  }])),
  aromas: catalogo.aromas.map((a) => ({ id: a.id, nome: a.nome, cor: a.cor, colecao: a.colecao, frase: a.frase, piramide: a.piramide || null, notas: a.notas || null, foto: a.foto ? fotoMedia(a.foto) : null, fotoNome: a.foto || null })),
  entrega: loja.entrega, whatsapp: loja.whatsapp,
  // a fotografia da snapbar que aparece na ficha dos queimadores quando se escolhe «Snapbar» (se o aroma não tiver a sua)
  fotoSnapbar: (() => { const s = lista.find((p) => p.slug === 'snapbar'); return s ? fotoMedia(s.fotos[0]) : null; })(),
};
mkdirSync(SAIDA + 'assets/dados', { recursive: true });
writeFileSync(SAIDA + 'assets/dados/catalogo.json', JSON.stringify(dadosBrowser));

// ── As páginas ──
const paginas = [
  P.inicio(d), P.loja(d), ...catalogo.categorias.map((c) => P.loja(d, c.id)),
  P.colecao(d, 'natal-2026'), P.colecao(d, 'outono-2026'), P.aromas(d), P.lembrancas(d),
  ...lista.map((p) => P.produto(d, p)),
  P.carrinho(d), P.finalizar(d), P.obrigado(d), P.sobre(d), P.ajuda(d), ...paginasDeTexto(loja), P.naoEncontrada(d),
];
const frases = [];
for (const pg of paginas) {
  const html = pagina(d, pg);
  const destino = pg.caminho.endsWith('.html') ? SAIDA + pg.caminho.slice(1) : SAIDA + pg.caminho.slice(1) + 'index.html';
  mkdirSync(destino.replace(/[^/]+$/, ''), { recursive: true });
  writeFileSync(destino, html);
  for (const f of procurarFrasesProibidas(html)) frases.push(`${pg.caminho}: ${f.frase || f}`);
}
if (frases.length) parar('Frases proibidas (legal-comum):', frases, { tecnico: true });

// ── robots.txt e sitemap (só as páginas de destino; as legais ficam de fora, com noindex) ──
const indexaveis = paginas.filter((p) => p.indexar !== false && !p.caminho.endsWith('.html'));
writeFileSync(SAIDA + 'robots.txt', PREVIA ? 'User-agent: *\nAllow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${absoluto('/sitemap.xml')}\n`);
// O <lastmod> sai do git, nunca do relógio: a última mudança dos ficheiros de que a página sai (o que entra em todas e,
// numa ficha, o ficheiro do produto; nas outras, todos os produtos, que aparecem nas listas). Com a hora, para duas
// publicações no mesmo dia não terem a mesma data. Sem o histórico do git (um zip, uma cópia de ensaio) fica sem data.
// No CI, o checkout traz o histórico todo (fetch-depth: 0): numa cópia rasa, todas teriam a data do último commit.
const COMUNS = ['src', 'assets/css', 'assets/js', 'assets/marca', 'content/loja.json', 'content/catalogo.json', 'content/fotos.json'];
const dataDoGit = (caminhos) => {
  try { return execFileSync('git', ['log', '-1', '--format=%cI', '--', ...caminhos], { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
};
const dataDasListas = dataDoGit([...COMUNS, R.PASTAS.produtos]);
const lastmod = (p) => {
  const ficha = /^\/produtos\/([^/]+)\/$/.exec(p.caminho);
  const d = ficha ? dataDoGit([...COMUNS, `${R.PASTAS.produtos}/${ficha[1]}.json`]) : dataDasListas;
  return /^\d{4}-\d\d-\d\dT/.test(d) ? `<lastmod>${d}</lastmod>` : '';
};
writeFileSync(SAIDA + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexaveis.map((p) => `<url><loc>${absoluto(p.caminho)}</loc>${lastmod(p)}</url>`).join('\n')}\n</urlset>\n`);
// Em produção: as provas de que o domínio é da loja, para o Bing Webmaster e para o IndexNow (scripts/indexnow.mjs).
if (PRODUCAO) {
  writeFileSync(SAIDA + 'BingSiteAuth.xml', `<?xml version="1.0"?>\n<users>\n\t<user>${VERIFICACOES.bing}</user>\n</users>\n`);
  writeFileSync(SAIDA + `${VERIFICACOES.indexnow}.txt`, VERIFICACOES.indexnow);
}
writeFileSync(SAIDA + '.nojekyll', '');

console.log(`site: ${paginas.length} páginas (${lista.length} produtos) em _site/${BASE ? ` com base ${BASE}` : ''}${PREVIA ? ', pré-visualização (noindex)' : ''}`);
