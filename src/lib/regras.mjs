/* AS REGRAS DOS DADOS DA C'CANDLES, NUM SÓ SÍTIO.
 *
 * Quem as lê: o gerador do site (src/build.mjs), o carrinho no browser (assets/js/site.js recebe uma cópia
 * em assets/js/regras.mjs), o PAINEL (o projeto c-candles-painel: uma cópia byte a byte, no browser e no Worker) e,
 * quando houver, o Worker dos pagamentos. Por isso é um ES module puro: nenhum import, nada de node:*, fs, process
 * ou require.
 *
 * O preço de uma linha do carrinho NUNCA vem do browser: refaz-se aqui a partir do produto e da escolha
 * (o índice de cada opção, o aroma, o texto). A forma veio das lojas da Franja Kids e da LF Mobile.
 *
 * Um produto (content/produtos/<slug>.json; o slug é o fim do endereço, /produtos/<slug>/, e não muda):
 *   nome, categoria, colecoes[], preco (euros) | sobConsulta: true (+ precoDesde?, euros), frase, fotos[], destaque,
 *   ordem, publicado, limitada?, peso?, detalhes[]?,
 *   opcoes?: [{ id, nome, valores: [{ nome, suplemento (euros), aroma?: true, foto? }] }]   (uma escolha de cada;
 *            `aroma: true` faz aparecer a escolha do aroma só com esse valor; `foto` leva a galeria a essa fotografia)
 *   aromas?: [id…]      o aroma escolhe-se (sempre, ou só quando o valor escolhido tem aroma: true)
 *   aroma?: id          o aroma é fixo (as velas)
 *   personalizacao?: { rotulo, ajuda, obrigatoria, max }
 *
 * O catálogo (content/catalogo.json), com ids que nunca mudam (estão nos endereços e nos carrinhos):
 *   categorias [{ id, nome, frase, foto }]
 *   colecoes   [{ id, nome, etiqueta, tema, limitada, frase, foto, fotos[] }]   (a capa mostra as 3 primeiras)
 *   aromas     [{ id, nome, colecao, cor (#RRGGBB), frase, piramide { saida[], coracao[], fundo[] } | notas[], foto?,
 *                 disponivel?: false }]   («disponivel: false»: o aroma sai das escolhas e da página dos aromas sem
 *                 se apagar — um aroma que acabou e pode voltar)
 *   ocasioes   [{ id, nome, frase, fotos[] }]   (as lembranças; mostram-se as 3 primeiras fotografias)
 *
 * A loja (content/loja.json), o que o site lê: nome, descricao, localidade, instagram, whatsapp (só algarismos, com o
 * indicativo), entrega { prazo, gratisAPartirDe, zonas [{ id, nome, portes }], porConfirmar }, pagamentos { meios },
 * empresa { nome, nif, morada, email }.
 *
 * As fotografias: media/fotos/<nome>.jpg, cada uma com a descrição em content/fotos.json ({ alt, foco, origem }).
 *
 * O PAINEL usa estas regras tal e quais: os mesmos problemas, e o ecrã do painel onde cada um se corrige (ecraDe).
 */

export const FICHEIROS = Object.freeze({ loja: 'content/loja.json', catalogo: 'content/catalogo.json', fotos: 'content/fotos.json' });
export const PASTAS = Object.freeze({ produtos: 'content/produtos', fotos: 'media/fotos' });
export const LIMITES = Object.freeze({ quantidade: [1, 50], texto: 120 });
/* A cor de um aroma vai para um atributo style: só #RRGGBB. */
export const COR = /^#[0-9A-Fa-f]{6}$/;
/* O id de uma opção vai para um atributo (name="op-<id>"): minúsculas, algarismos e hífens. */
export const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const centimos = (v) => Math.round(Number(v) * 100);
const eObjecto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const texto = (v) => typeof v === 'string' && v.trim().length > 0;

export const noSite = (p) => eObjecto(p) && p.publicado !== false;
export const compravel = (p) => noSite(p) && !p.sobConsulta && typeof p.preco === 'number' && Number.isFinite(p.preco) && p.preco > 0;
/** Um aroma que está à venda (sem «disponivel: false»). */
export const disponivel = (a) => eObjecto(a) && a.disponivel !== false;

/** As opções de um produto, já limpas (suplementos em cêntimos). */
export function opcoesDe(p) {
  return (Array.isArray(p?.opcoes) ? p.opcoes : []).filter((o) => eObjecto(o) && Array.isArray(o.valores) && o.valores.length)
    .map((o) => ({ id: String(o.id), nome: String(o.nome), valores: o.valores.map((v) => ({ nome: String(v.nome), suplemento: centimos(v.suplemento || 0), aroma: v.aroma === true })) }));
}

/** O aroma escolhe-se? 'sempre' | 'se-wax' (só quando o valor escolhido o pede) | null */
export function modoDoAroma(p) {
  if (!Array.isArray(p?.aromas) || !p.aromas.length) return null;
  return opcoesDe(p).some((o) => o.valores.some((v) => v.aroma)) ? 'se-wax' : 'sempre';
}

/** O preço mais baixo (o «desde») e se há variação, em cêntimos. */
export function precoBase(p) {
  if (!compravel(p)) return null;
  const base = centimos(p.preco);
  const variaveis = opcoesDe(p).some((o) => o.valores.some((v) => v.suplemento > 0));
  return { base, desde: variaveis };
}

/**
 * Confere uma escolha e devolve o preço unitário.
 * escolha = { opcoes: { <id>: <índice> }, aroma: <id>, texto: <string> }
 * aromasDoCatalogo: os aromas do catálogo (um que não esteja disponível não se escolhe)
 * → { ok: true, unitario (cêntimos), resumo: [linhas legíveis] } | { ok: false, erro, campo }
 */
export function conferirEscolha(p, escolha = {}, aromasDoCatalogo = []) {
  if (!compravel(p)) return { ok: false, erro: 'Este produto não se compra no site.', campo: null };
  const e = eObjecto(escolha) ? escolha : {};
  let unitario = centimos(p.preco);
  const resumo = [];
  let pedeAroma = modoDoAroma(p) === 'sempre';
  for (const o of opcoesDe(p)) {
    const i = Number(e.opcoes?.[o.id] ?? 0);
    if (!Number.isInteger(i) || i < 0 || i >= o.valores.length) return { ok: false, erro: `Escolhe uma opção em «${o.nome}».`, campo: o.id };
    const v = o.valores[i];
    unitario += v.suplemento;
    if (o.valores.length > 1) resumo.push(`${o.nome}: ${v.nome}`);
    if (v.aroma) pedeAroma = true;
  }
  if (pedeAroma) {
    const a = String(e.aroma || '');
    if (!a) return { ok: false, erro: 'Escolhe o aroma.', campo: 'aroma' };
    if (!p.aromas.includes(a)) return { ok: false, erro: 'Esse aroma não existe para este produto.', campo: 'aroma' };
    const lista = Array.isArray(aromasDoCatalogo) ? aromasDoCatalogo : [];
    if (lista.length && !lista.some((x) => x?.id === a && disponivel(x))) return { ok: false, erro: 'Esse aroma já não está disponível.', campo: 'aroma' };
    const nome = lista.find((x) => x?.id === a)?.nome || a;
    resumo.push(`Aroma: ${nome}`);
  }
  const pers = p.personalizacao;
  if (eObjecto(pers)) {
    const t = String(e.texto ?? '').replace(/\s+/g, ' ').trim();
    if (pers.obrigatoria && !t) return { ok: false, erro: `Escreve ${String(pers.rotulo).toLowerCase()}.`, campo: 'texto' };
    if (t.length > Math.min(pers.max || LIMITES.texto, LIMITES.texto)) return { ok: false, erro: 'O texto é comprido demais.', campo: 'texto' };
    if (t) resumo.push(`${pers.rotulo}: ${t}`);
  }
  return { ok: true, unitario, resumo };
}

/** Os portes de uma zona (cêntimos), com os portes grátis a partir de um valor. null = por confirmar. */
export function portesDe(loja, zonaId, subtotal) {
  const z = (loja?.entrega?.zonas || []).find((x) => x.id === zonaId);
  if (!z || typeof z.portes !== 'number') return null;
  const gratis = loja.entrega.gratisAPartirDe;
  if (typeof gratis === 'number' && subtotal >= centimos(gratis) && zonaId !== 'mao') return 0;
  return centimos(z.portes);
}

/** Uma linha do carrinho recalculada: { ok, unitario, total, resumo } */
export function linhaDoCarrinho(p, linha, aromas) {
  const q = Number(linha?.qtd);
  if (!Number.isInteger(q) || q < LIMITES.quantidade[0] || q > LIMITES.quantidade[1]) return { ok: false, erro: 'Quantidade inválida.' };
  const r = conferirEscolha(p, linha, aromas);
  return r.ok ? { ...r, qtd: q, total: r.unitario * q } : r;
}

/* O ecrã do painel onde se corrige cada problema (pelo princípio da chave). */
export const ECRAS = Object.freeze({
  loja: 'Dados da loja', catalogo: 'Categorias e coleções', categoria: 'Categorias e coleções', colecao: 'Categorias e coleções',
  aroma: 'Aromas', ocasiao: 'Ocasiões', produto: 'Produtos', foto: 'Produtos',
});
export const ecraDe = (chave) => ECRAS[String(chave ?? '').split(':')[0]] ?? '';

/* O QUE A LEI PEDE EM PRODUÇÃO (o --producao do gerador): a identificação de quem vende e os portes confirmados. Fora
   de produção, o que falta aparece no site «[por confirmar: …]». O painel usa-o quando o site constrói em produção
   (SITE_PRODUCAO), para não gravar o que pararia a publicação. */
export function problemasDeProducao(loja) {
  const out = [];
  const add = (chave, mensagem) => out.push({ classe: 'bloqueia', chave, mensagem, ecra: ecraDe(chave) });
  const falta = ['nome', 'nif', 'morada', 'email'].filter((k) => !texto(loja?.empresa?.[k]));
  if (falta.length) add('loja:legal', 'Dados da loja: faltam os dados legais (' + falta.join(', ') + ').');
  if (loja?.entrega?.porConfirmar) add('loja:entrega:porConfirmar', 'Dados da loja: os portes têm de estar confirmados.');
  return out;
}

/* ── Problemas do conteúdo (o gerador pára com os que bloqueiam e esconde os produtos que não se podem mostrar;
 *    o painel avisa e o Worker recusa só os problemas NOVOS que bloqueiam) ──
 * `ficheiros` (opcional; o gerador e o painel dão-no) é o que há em media/fotos/: { fotos: [nomes, sem .jpg] }. Com
 * ele confere-se também que cada fotografia usada existe e que cada uma tem descrição. */
export function problemas({ loja, catalogo, produtos, fotos, ficheiros = null }) {
  const lista = [];
  const add = (classe, chave, mensagem) => lista.push({ classe, chave, mensagem, ecra: ecraDe(chave) });
  const naPasta = eObjecto(ficheiros) && Array.isArray(ficheiros.fotos) ? new Set(ficheiros.fotos) : null;
  const temFoto = (f) => typeof f === 'string' && Boolean(fotos?.[f]) && (!naPasta || naPasta.has(f));
  const listaDeTextos = (l) => Array.isArray(l) && l.length > 0 && l.every(texto);

  // A loja
  if (!eObjecto(loja) || !loja.nome) add('bloqueia', 'loja', 'Falta o nome da loja.');
  if (eObjecto(loja)) {
    if (!/^[1-9][0-9]{8,14}$/.test(String(loja.whatsapp ?? ''))) add('bloqueia', 'loja:whatsapp', 'Dados da loja: o WhatsApp tem de ser um número de telemóvel.');
    if (!/^[A-Za-z0-9._]{1,30}$/.test(String(loja.instagram ?? ''))) add('bloqueia', 'loja:instagram', 'Dados da loja: o Instagram tem de ser o nome da conta, sem espaços.');
    const ent = eObjecto(loja.entrega) ? loja.entrega : {};
    if (!texto(ent.prazo)) add('bloqueia', 'loja:entrega:prazo', 'Dados da loja: falta o prazo de envio.');
    if (!Array.isArray(ent.zonas) || !ent.zonas.length) add('bloqueia', 'loja:entrega', 'Dados da loja: faltam os portes.');
    for (const z of Array.isArray(ent.zonas) ? ent.zonas : []) {
      if (z?.id === 'mao') continue;
      if (!(typeof z?.portes === 'number' && Number.isFinite(z.portes) && z.portes > 0)) add('bloqueia', `loja:entrega:${z?.id}`, `Dados da loja: faltam os portes para ${z?.nome || z?.id}.`);
    }
    if (ent.gratisAPartirDe != null && !(typeof ent.gratisAPartirDe === 'number' && ent.gratisAPartirDe > 0)) add('bloqueia', 'loja:entrega:gratis', 'Dados da loja: os portes grátis têm de começar num valor em euros.');
    if (!Array.isArray(loja.pagamentos?.meios) || !loja.pagamentos.meios.length) add('bloqueia', 'loja:pagamentos', 'Dados da loja: faltam os meios de pagamento.');
    const email = loja.empresa?.email;
    if (email != null && email !== '' && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(String(email))) add('bloqueia', 'loja:empresa:email', 'Dados da loja: o email não parece um email.');
  }

  // As fotografias (com o que há na pasta): cada uma tem descrição (o scripts/imagens.py pára sem ela)
  if (naPasta) for (const n of naPasta) if (!texto(fotos?.[n]?.alt)) add('bloqueia', `foto:${n}:alt`, `A fotografia «${n}» não tem descrição.`);

  // O catálogo
  if (!eObjecto(catalogo) || !Array.isArray(catalogo.categorias)) add('bloqueia', 'catalogo', 'O catálogo não tem categorias.');
  for (const c of catalogo?.categorias || []) {
    if (!texto(c?.nome)) add('bloqueia', `categoria:${c?.id}:nome`, `Uma categoria (${c?.id}) não tem nome.`);
    if (!temFoto(c?.foto)) add('bloqueia', `categoria:${c?.id}:foto`, `A categoria «${c?.nome || c?.id}» não tem fotografia.`);
  }
  const cols = new Set((catalogo?.colecoes || []).map((c) => c?.id));
  for (const c of catalogo?.colecoes || []) {
    if (!texto(c?.nome)) add('bloqueia', `colecao:${c?.id}:nome`, `Uma coleção (${c?.id}) não tem nome.`);
    if (!texto(c?.etiqueta)) add('bloqueia', `colecao:${c?.id}:etiqueta`, `A coleção «${c?.nome || c?.id}» não tem etiqueta.`);
    if (!Array.isArray(c?.fotos) || !c.fotos.length || !c.fotos.slice(0, 3).every(temFoto)) add('bloqueia', `colecao:${c?.id}:fotos`, `A coleção «${c?.nome || c?.id}» precisa de fotografias que existam.`);
  }
  const vistos = new Set();
  for (const a of catalogo?.aromas || []) {
    if (!eObjecto(a) || !ID.test(String(a.id ?? ''))) { add('bloqueia', 'aroma:id', 'Um aroma não tem identificador.'); continue; }
    if (vistos.has(a.id)) add('bloqueia', `aroma:${a.id}:repetido`, `O aroma «${a.id}» aparece duas vezes.`);
    vistos.add(a.id);
    const nome = texto(a.nome) ? a.nome : a.id;
    if (!texto(a.nome)) add('bloqueia', `aroma:${a.id}:nome`, `Um aroma (${a.id}) não tem nome.`);
    if (!COR.test(String(a.cor ?? ''))) add('bloqueia', `aroma:${a.id}:cor`, `O aroma «${nome}» não tem cor.`);
    if (!cols.has(a.colecao)) add('bloqueia', `aroma:${a.id}:colecao`, `O aroma «${nome}» não está numa coleção.`);
    const pir = a.piramide;
    const notasCertas = pir != null ? eObjecto(pir) && ['saida', 'coracao', 'fundo'].every((k) => listaDeTextos(pir[k])) : listaDeTextos(a.notas);
    if (!notasCertas) add('bloqueia', `aroma:${a.id}:notas`, `O aroma «${nome}» precisa das notas${pir != null ? ' de saída, de coração e de fundo' : ''}.`);
    if (a.foto != null && a.foto !== '' && !temFoto(a.foto)) add('bloqueia', `aroma:${a.id}:foto`, `O aroma «${nome}» usa uma fotografia que não existe.`);
  }
  for (const o of catalogo?.ocasioes || []) {
    if (!texto(o?.nome)) add('bloqueia', `ocasiao:${o?.id}:nome`, `Uma ocasião (${o?.id}) não tem nome.`);
    if (!Array.isArray(o?.fotos) || !o.fotos.slice(0, 3).every(temFoto)) add('bloqueia', `ocasiao:${o?.id}:fotos`, `A ocasião «${o?.nome || o?.id}» usa uma fotografia que não existe.`);
  }

  // Os produtos
  const cats = new Set((catalogo?.categorias || []).map((c) => c.id));
  const aromas = new Map((catalogo?.aromas || []).filter(eObjecto).map((a) => [a.id, a]));
  for (const [slug, p] of Object.entries(produtos || {})) {
    if (!eObjecto(p)) { add('bloqueia', `produto:${slug}`, `O produto «${slug}» não se lê.`); continue; }
    if (!p.nome) add('neutraliza', `produto:${slug}:nome`, `O produto «${slug}» não tem nome.`);
    if (!cats.has(p.categoria)) add('neutraliza', `produto:${slug}:categoria`, `«${p.nome}» está numa categoria que não existe (${p.categoria}).`);
    for (const c of p.colecoes || []) if (!cols.has(c)) add('avisa', `produto:${slug}:colecao`, `«${p.nome}» está numa coleção que não existe (${c}).`);
    if (!p.sobConsulta && !compravel({ ...p, publicado: true })) add('neutraliza', `produto:${slug}:preco`, `«${p.nome}» não tem preço nem está «sob consulta».`);
    if (p.sobConsulta && p.precoDesde != null && !(typeof p.precoDesde === 'number' && Number.isFinite(p.precoDesde) && p.precoDesde > 0)) add('neutraliza', `produto:${slug}:precoDesde`, `«${p.nome}»: o «desde» tem de ser um preço.`);
    if (!Array.isArray(p.fotos) || !p.fotos.length) add('neutraliza', `produto:${slug}:fotos`, `«${p.nome}» não tem fotografias.`);
    for (const f of p.fotos || []) if (!temFoto(f)) add('neutraliza', `produto:${slug}:foto`, `«${p.nome}» usa a fotografia «${f}», que não existe.`);
    for (const a of [...(p.aromas || []), ...(p.aroma ? [p.aroma] : [])]) if (!aromas.has(a)) add('neutraliza', `produto:${slug}:aroma`, `«${p.nome}» usa o aroma «${a}», que não existe.`);
    const modo = modoDoAroma(p);
    if (modo && (p.aromas || []).every((a) => aromas.has(a)) && !p.aromas.some((a) => disponivel(aromas.get(a)))) {
      if (modo === 'sempre') add('neutraliza', `produto:${slug}:aromas`, `«${p.nome}» não tem nenhum aroma disponível.`);
      else add('avisa', `produto:${slug}:aromas`, `«${p.nome}»: nenhum dos aromas está disponível.`);
    }
    if (p.detalhes != null && !(Array.isArray(p.detalhes) && p.detalhes.every((d) => typeof d === 'string'))) add('neutraliza', `produto:${slug}:detalhes`, `«${p.nome}»: os detalhes não se lêem.`);
    const ids = new Set();
    for (const o of Array.isArray(p.opcoes) ? p.opcoes : []) {
      if (!eObjecto(o) || !ID.test(String(o.id ?? '')) || ids.has(o.id)) { add('bloqueia', `produto:${slug}:opcao`, `«${p.nome}»: uma opção não tem identificador.`); continue; }
      ids.add(o.id);
      for (const v of Array.isArray(o.valores) ? o.valores : []) {
        if (typeof v?.foto === 'string' && v.foto && !(p.fotos || []).includes(v.foto)) add('avisa', `produto:${slug}:opcao-foto`, `«${p.nome}»: a escolha «${v.nome}» mostra uma fotografia que já não está no produto.`);
      }
    }
  }
  return lista;
}
